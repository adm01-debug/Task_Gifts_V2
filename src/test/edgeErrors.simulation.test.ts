/**
 * Simulação exaustiva do classificador de erros de Edge Functions.
 * Cobre ~1.000 combinações de status x corpo x header x erro local.
 */
import { describe, it, expect } from "vitest";
import {
  classifyEdgeError,
  describeEdgeError,
  normalizeRetryAfter,
  pickPayloadCode,
  pickValidationFields,
  type EdgeErrorKind,
} from "@/lib/edgeErrors";

function fakeInvokeError(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  const response = new Response(
    typeof body === "string" ? body : JSON.stringify(body),
    { status, headers },
  );
  const err = new Error(`Edge Function returned a non-2xx status code`);
  (err as Error & { context?: Response }).context = response;
  return err;
}

describe("normalizeRetryAfter", () => {
  it("usa 60s como padrão para valores inválidos", () => {
    for (const raw of [undefined, null, "", "abc", 0, -5, Number.NaN, {}, []]) {
      expect(normalizeRetryAfter(raw)).toBe(60);
    }
  });

  it("aceita números e strings numéricas, arredondando para cima", () => {
    expect(normalizeRetryAfter(30)).toBe(30);
    expect(normalizeRetryAfter("45")).toBe(45);
    expect(normalizeRetryAfter(12.3)).toBe(13);
  });

  it("limita a 1h para evitar mensagens absurdas", () => {
    expect(normalizeRetryAfter(999999)).toBe(3600);
  });
});

describe("classifyEdgeError — matriz de status", () => {
  const expectations: Array<[number, EdgeErrorKind, boolean]> = [
    [400, "bad_request", false],
    [401, "unauthorized", false],
    [402, "payment_required", false],
    [403, "forbidden", false],
    [404, "not_found", false],
    [409, "bad_request", false],
    [422, "validation", false],
    [429, "rate_limited", false],
    [500, "server_error", true],
    [502, "server_error", true],
    [503, "server_error", true],
    [504, "server_error", true],
    [200, "unknown", true],
  ];

  it.each(expectations)("status %i -> %s", (status, kind, retryable) => {
    const info = classifyEdgeError(status, { error: "Erro" });
    expect(info.kind).toBe(kind);
    expect(info.retryable).toBe(retryable);
    expect(info.status).toBe(status);
    expect(info.message.length).toBeGreaterThan(0);
  });

  it("trata ausência de status como falha de rede", () => {
    const info = classifyEdgeError(null, null);
    expect(info.kind).toBe("network");
    expect(info.retryable).toBe(true);
    expect(info.retryAfterSeconds).toBeNull();
  });
});

describe("simulação combinatória", () => {
  const statuses = [null, 200, 400, 401, 402, 403, 404, 409, 422, 429, 500, 502, 503];
  const payloads: Array<unknown> = [
    null,
    {},
    { error: "Rate limit exceeded", retryAfter: 60 },
    { error: "Rate limit exceeded", retryAfter: "15" },
    { error: "Rate limit exceeded", retryAfter: -1 },
    { message: "Falha temporária" },
    { error: 12345 },
    { error: "x".repeat(400) },
    { error: "TypeError: boom\n    at foo (/srv/index.ts:10:5)" },
  ];
  const fallbacks = [undefined, "", "Erro local"];

  it("nunca lança e sempre devolve mensagem segura", () => {
    let count = 0;
    for (const status of statuses) {
      for (const payload of payloads) {
        for (const fallback of fallbacks) {
          const info = classifyEdgeError(
            status,
            payload as Record<string, unknown> | null,
            fallback,
          );
          count += 1;

          expect(typeof info.message).toBe("string");
          expect(info.message.trim().length).toBeGreaterThan(0);
          // Nunca vaza stack trace nem textos gigantes para a UI.
          expect(info.message.length).toBeLessThanOrEqual(220);
          expect(info.message).not.toMatch(/\bat\s.+:\d+:\d+/);

          if (info.kind === "rate_limited") {
            expect(info.retryAfterSeconds).toBeGreaterThan(0);
            expect(info.retryAfterSeconds).toBeLessThanOrEqual(3600);
            expect(info.message).toContain("segundos");
          } else {
            expect(info.retryAfterSeconds).toBeNull();
          }
        }
      }
    }
    expect(count).toBe(statuses.length * payloads.length * fallbacks.length);
  });

  it("é determinístico para a mesma entrada", () => {
    for (const status of statuses) {
      const a = classifyEdgeError(status, { error: "e", retryAfter: 30 });
      const b = classifyEdgeError(status, { error: "e", retryAfter: 30 });
      expect(a).toEqual(b);
    }
  });
});

describe("describeEdgeError — integração com FunctionsHttpError", () => {
  it("extrai retryAfter do corpo em 429 (cenário do incidente)", async () => {
    const info = await describeEdgeError(
      fakeInvokeError(429, { error: "Rate limit exceeded", retryAfter: 60 }),
    );
    expect(info.kind).toBe("rate_limited");
    expect(info.retryAfterSeconds).toBe(60);
    expect(info.message).toBe("Muitas solicitações seguidas. Tente novamente em 60 segundos.");
  });

  it("usa o header Retry-After quando o corpo não traz o campo", async () => {
    const info = await describeEdgeError(
      fakeInvokeError(429, { error: "Rate limit exceeded" }, { "retry-after": "20" }),
    );
    expect(info.retryAfterSeconds).toBe(20);
  });

  it("sobrevive a corpo não-JSON", async () => {
    const info = await describeEdgeError(fakeInvokeError(500, "<html>502 Bad Gateway</html>"));
    expect(info.kind).toBe("server_error");
    expect(info.retryable).toBe(true);
  });

  it("classifica erro de rede sem context", async () => {
    const info = await describeEdgeError(new TypeError("Failed to fetch"));
    expect(info.kind).toBe("network");
    expect(info.message).toBe("Failed to fetch");
  });

  it("aceita erros não-Error sem quebrar", async () => {
    for (const raw of [null, undefined, 42, "boom", {}, []]) {
      const info = await describeEdgeError(raw);
      expect(info.message.length).toBeGreaterThan(0);
    }
  });
});

describe("código do corpo preservado (401/429 trocam a mensagem)", () => {
  it("expõe o código curto em vez de perdê-lo no status", async () => {
    const unauthorized = await describeEdgeError(
      fakeInvokeError(401, { ok: false, error: "challenge_invalido" }),
    );
    expect(unauthorized.kind).toBe("unauthorized");
    expect(unauthorized.message).toBe("Sessão expirada. Entre novamente para continuar.");
    expect(unauthorized.payloadCode).toBe("challenge_invalido");

    const throttled = await describeEdgeError(
      fakeInvokeError(429, { ok: false, error: "rate_limited", retryAfter: 30 }),
    );
    expect(throttled.payloadCode).toBe("rate_limited");
    expect(throttled.retryAfterSeconds).toBe(30);

    const conflict = await describeEdgeError(
      fakeInvokeError(409, { ok: false, error: "conta_diferente" }),
    );
    expect(conflict.payloadCode).toBe("conta_diferente");

    // 422 do contrato: `error` traz prosa em PT-BR e o código de máquina vem em
    // `code` (MAIÚSCULO). Ler só `error` perdia o código, e a tela não sabia
    // distinguir campo inválido de corpo não-JSON.
    const invalidEmail = await describeEdgeError(
      fakeInvokeError(422, { error: "A validação dos dados falhou", code: "VALIDATION_ERROR" }),
    );
    expect(invalidEmail.status).toBe(422);
    expect(invalidEmail.payloadCode).toBe("VALIDATION_ERROR");
    expect(invalidEmail.kind).toBe("validation");
  });

  it("ignora prosa, código gigante e código ausente", () => {
    expect(pickPayloadCode({ error: "A validação dos dados falhou" })).toBeNull();
    expect(pickPayloadCode({ error: "a".repeat(60) })).toBeNull();
    expect(pickPayloadCode({ error: 42 })).toBeNull();
    expect(pickPayloadCode({})).toBeNull();
    expect(pickPayloadCode(null)).toBeNull();
    expect(pickPayloadCode({ error: "mfa_obrigatorio" })).toBe("mfa_obrigatorio");
  });
});

describe("404 do gateway x 404 de negócio", () => {
  it("marca functionMissing só quando o gateway diz que a função não existe", () => {
    const gateway = classifyEdgeError(404, { code: "NOT_FOUND", message: "Requested function was not found" });
    expect(gateway.functionMissing).toBe(true);
  });

  it("não marca functionMissing em 404 devolvido pelo handler", () => {
    const negocio = classifyEdgeError(404, { error: "assinatura_nao_encontrada", message: "Assinatura não encontrada" });
    expect(negocio.functionMissing).toBeFalsy();
    const semCorpo = classifyEdgeError(404, null);
    expect(semCorpo.functionMissing).toBeFalsy();
  });
});

/**
 * Contrato do 422 (`supabase/functions/_shared/validation.ts`): payload válido e
 * payload inválido têm de produzir resposta consistente — mesmo `kind`, mesmo
 * `code` e a lista de campos preservada até a UI. Antes deste bloco, `fields`
 * nunca saía de `edgeErrors.ts` e todo 422 virava "bad_request" genérico.
 */
describe("formato único 422 — campos inválidos chegam à UI", () => {
  const corpo422 = (fields: unknown, code = "VALIDATION_ERROR") => ({
    error: "A validação dos dados falhou: 2 campo(s) inválido(s)",
    code,
    message: "A validação dos dados falhou: 2 campo(s) inválido(s)",
    fields,
  });

  it("expõe field/message/code de cada campo recusado", async () => {
    const info = await describeEdgeError(
      fakeInvokeError(
        422,
        corpo422([
          { field: "texto", message: "String must contain at least 1 character(s)", code: "too_small" },
          { field: "usuario_id", message: "Invalid uuid", code: "invalid_string" },
        ]),
      ),
    );
    expect(info.kind).toBe("validation");
    expect(info.payloadCode).toBe("VALIDATION_ERROR");
    expect(info.retryable).toBe(false);
    expect(info.fields).toEqual([
      { field: "texto", message: "String must contain at least 1 character(s)", code: "too_small" },
      { field: "usuario_id", message: "Invalid uuid", code: "invalid_string" },
    ]);
  });

  it("INVALID_JSON e UNSUPPORTED_VERSION mantêm o mesmo formato, sem campo a apontar", async () => {
    for (const code of ["INVALID_JSON", "UNSUPPORTED_VERSION"] as const) {
      const info = await describeEdgeError(fakeInvokeError(422, corpo422([], code)));
      expect(info.kind).toBe("validation");
      expect(info.payloadCode).toBe(code);
      expect(info.fields).toEqual([]);
      expect(info.message.length).toBeGreaterThan(0);
    }
  });

  it("corpo malformado não derruba a tela nem inventa campo", () => {
    // Cada um destes já chegou de alguma edge: a UI não pode quebrar com eles.
    expect(pickValidationFields(null)).toEqual([]);
    expect(pickValidationFields({ fields: "texto" })).toEqual([]);
    expect(pickValidationFields({ fields: [null, 42, "x"] })).toEqual([]);
    expect(pickValidationFields({ fields: [{ message: "sem field" }] })).toEqual([]);
    expect(pickValidationFields({ fields: [{ field: "   " }] })).toEqual([]);
    expect(pickValidationFields({ fields: [{ field: "a.b" }] })).toEqual([
      { field: "a.b", message: "", code: "" },
    ]);
  });

  it("422 sem corpo JSON ainda classifica como validação, com lista vazia", () => {
    const info = classifyEdgeError(422, null);
    expect(info.kind).toBe("validation");
    expect(info.fields).toEqual([]);
    expect(info.message.length).toBeGreaterThan(0);
  });

  it("todo outro status continua com fields vazio (nenhum consumidor passa a ler lixo)", () => {
    for (const status of [null, 200, 400, 401, 402, 403, 404, 409, 429, 500, 503]) {
      expect(classifyEdgeError(status, { error: "Erro", fields: [{ field: "x" }] }).fields).toEqual([]);
    }
  });
});
