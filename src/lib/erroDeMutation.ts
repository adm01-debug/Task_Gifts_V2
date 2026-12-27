/**
 * Erro de mutation por tela (etapa 194 do plano de UX).
 *
 * Um unico `MutationCache` no `QueryClient` cobre os 316 call sites de
 * `useMutation(` sem tocar em nenhum deles: o callback global observa a falha e
 * o `onError` local continua rodando o seu toast (o cache NAO substitui o local).
 *
 * Decisoes que a revisao do plano exigiu:
 *
 * - So `MutationCache`. `QueryCache` ficou de fora: query dispara em refetch de
 *   background e nos curtos-circuitos de allowlist/404, e com retry multiplica
 *   eventos — ruido sem valor de UX. (O `QueryCache.onError` de `Providers`
 *   nao manda nada ao Sentry: so trata sessao expirada e avisa refetch falho.)
 * - A rota vem de `window.location.pathname`: o `queryClient` e criado em
 *   escopo de modulo, onde nao existe `useLocation`.
 * - O sink e o Sentry que ja esta inicializado (`captureMessage` + tags, igual a
 *   `tagFailure()` de `src/lib/requestId.ts`). Sem `VITE_SENTRY_DSN` nada e
 *   enviado — e isso e esperado, nao um bug.
 * - Classificacao reaproveita `classifyEdgeError` (`src/lib/edgeErrors.ts`):
 *   a borda `auth_expired` sai de 401, nao de um `if` novo.
 * - Nunca manda `message`, `details` nem `user_id`: so codigo, status,
 *   categoria e a rota em forma de padrao. O repo e publico.
 * - `mutationKey` tem 0 ocorrencias no repo, entao a chave cai em "anon" por
 *   padrao; a melhoria (chave nas ~10 mutations de negocio) e fase 2.
 */

import * as Sentry from "@sentry/react";
import type { Mutation } from "@tanstack/react-query";
import { classifyEdgeError, type EdgeErrorKind } from "@/lib/edgeErrors";
import { padraoDaRota } from "@/lib/trackEventos";

/** Categoria do erro. `auth_expired` e sessao vencida — nao e bug, e deslogar. */
export type CategoriaDeErro =
  | "auth_expired"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "payment_required"
  | "validation"
  | "bad_request"
  | "server_error"
  | "network"
  | "bug";

export type ErroDeMutation = {
  chave: string;
  rota: string;
  categoria: CategoriaDeErro;
  /** Codigo curto do erro (Postgrest code, `err.code` ou `err.name`). */
  codigo: string | null;
  status: number | null;
};

/** Lê status HTTP de um erro do supabase-js / fetch / Error qualquer. */
function statusDoErro(erro: unknown): number | null {
  const candidato =
    (erro as { status?: unknown; statusCode?: unknown; context?: unknown } | null) ?? null;
  // `FunctionsHttpError` nao tem `status`: o Response fica em `error.context`
  // (ver src/lib/edgeErrors.ts). Sem este ramo, TODO erro de edge chegava com
  // status null e caia em "bug", inclusive os 422 de validacao.
  const doContexto = (candidato?.context as { status?: unknown } | null)?.status;
  const bruto = candidato?.status ?? candidato?.statusCode ?? doContexto;
  return typeof bruto === "number" ? bruto : null;
}

/** Codigo curto: `PostgrestError.code` (ex.: 42501) ou `Error.name`. */
function codigoDoErro(erro: unknown): string | null {
  const candidato = (erro as { code?: unknown; name?: unknown } | null) ?? null;
  const codigo = candidato?.code;
  if (typeof codigo === "string" && codigo) return codigo;
  const nome = candidato?.name;
  if (typeof nome === "string" && nome && nome !== "Error") return nome;
  return null;
}

/** Erro de transporte: fetch falhou, offline, DNS. Nao veio resposta HTTP. */
function ehFalhaDeRede(erro: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const nome = (erro as { name?: unknown } | null)?.name;
  return nome === "TypeError";
}

function categoriaDe(kind: EdgeErrorKind, status: number | null, erro: unknown): CategoriaDeErro {
  if (status === null) {
    // `classifyEdgeError(null, …)` marca tudo como `network`; so aceito esse
    // veredito quando o erro realmente e de transporte (TypeError/fetch).
    return kind === "network" && ehFalhaDeRede(erro) ? "network" : "bug";
  }
  if (status === 401 || kind === "unauthorized") return "auth_expired";
  if (status === 403 || kind === "forbidden") return "forbidden";
  if (kind === "not_found") return "not_found";
  if (kind === "rate_limited") return "rate_limited";
  if (kind === "payment_required") return "payment_required";
  if (kind === "validation") return "validation";
  if (kind === "bad_request") return "bad_request";
  if (kind === "server_error") return "server_error";
  if (kind === "network") return "network";
  return "bug";
}

/** Chave de telemetria. Sem `mutationKey` o repo inteiro cai em "anon" (fase 2). */
export function chaveDaMutation(mutation: Mutation<unknown, unknown, unknown, unknown>): string {
  const chave = mutation.options.mutationKey;
  if (!chave || chave.length === 0) return "anon";
  return chave.map((parte) => String(parte)).join(".");
}

/**
 * Classifica o erro de uma mutation. Puro: nao envia nada, so devolve o
 * registro — o teste usa isso para asseverar sem mockar o Sentry.
 */
export function descreverErroDeMutation(
  erro: unknown,
  mutation: Pick<Mutation<unknown, unknown, unknown, unknown>, "options">,
  caminho: string,
): ErroDeMutation {
  const status = statusDoErro(erro);
  const { kind } = classifyEdgeError(status, null);
  const codigo = codigoDoErro(erro);
  const ehPg = codigo === "42501";

  return {
    chave: chaveDaMutation(mutation as Mutation<unknown, unknown, unknown, unknown>),
    rota: padraoDaRota(caminho),
    categoria: ehPg ? "forbidden" : categoriaDe(kind, status, erro),
    codigo,
    status,
  };
}

/** Texto curto para o usuario. Categorias de sessao/permissao explicam o porque. */
const TEXTO_POR_CATEGORIA: Record<CategoriaDeErro, string> = {
  auth_expired: "Sua sessão expirou. Entre novamente para concluir a ação.",
  forbidden: "Você não tem permissão para essa ação.",
  not_found: "O item não existe mais. Atualize a página.",
  rate_limited: "Muitas tentativas em pouco tempo. Aguarde um instante.",
  payment_required: "Esta ação precisa de um plano ativo.",
  validation: "Alguns campos não foram aceitos. Revise o formulário e tente de novo.",
  bad_request: "Os dados enviados não foram aceitos. Revise e tente de novo.",
  server_error: "O servidor falhou ao concluir a ação. Tente novamente.",
  network: "Sem conexão com o servidor. Verifique a rede e tente de novo.",
  bug: "Não foi possível concluir a ação. Tente novamente.",
};

/**
 * Etapa 86: mensagem do aviso global de falha de mutation.
 *
 * Devolve `null` quando a mutation declara o proprio `onError` — nesse caso o
 * toast local ja explica o erro e um segundo aviso seria ruido. E o mesmo
 * `MutationCache` da etapa 194 que chama isto, entao nenhum hook precisou mudar.
 */
export function mensagemDeErroDeMutation(
  erro: unknown,
  mutation: Pick<Mutation<unknown, unknown, unknown, unknown>, "options">,
): string | null {
  try {
    if (mutation.options.onError) return null;
    const { categoria } = descreverErroDeMutation(erro, mutation, "/");
    return TEXTO_POR_CATEGORIA[categoria] ?? TEXTO_POR_CATEGORIA.bug;
  } catch {
    return TEXTO_POR_CATEGORIA.bug;
  }
}

/** Chamado pelo `MutationCache` global. Nunca lanca. */
export function registrarErroDeMutation(
  erro: unknown,
  _variaveis: unknown,
  _contexto: unknown,
  mutation: Mutation<unknown, unknown, unknown, unknown>,
): void {
  try {
    const caminho = typeof window === "undefined" ? "/" : window.location.pathname;
    const registro = descreverErroDeMutation(erro, mutation, caminho);

    Sentry.withScope((escopo) => {
      escopo.setTag("mutation.key", registro.chave);
      escopo.setTag("mutation.route", registro.rota);
      escopo.setTag("mutation.category", registro.categoria);
      if (registro.codigo) escopo.setTag("mutation.code", registro.codigo);
      if (registro.status !== null) escopo.setTag("mutation.status", String(registro.status));
      Sentry.captureMessage(`mutation:${registro.chave}:${registro.categoria}`, "warning");
    });
  } catch {
    // Observabilidade e best-effort: nunca derruba a mutation nem o toast local.
  }
}
