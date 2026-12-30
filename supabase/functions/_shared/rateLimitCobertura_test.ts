// Cobertura da guarda de rate limit: toda Edge Function chamada pelo navegador
// precisa passar por `aplicarLimiteDeTaxa`, o unico caminho que grava em
// `rate_limit_logs`. Sem isso, ligar/desligar uma regra em `rate_limit_rules`
// nao muda comportamento nenhum e o painel de logs do administrador fica zerado.
// Roda no CI pelo workflow deno.yml (job "Tipos e testes das Edge Functions").
import { assertStringIncludes } from "https://deno.land/std@0.168.0/testing/asserts.ts";

// Funcoes chamadas por `invokeEdgeSafe` no front. `passkey-auth` fica de fora:
// usa o limitador Upstash proprio (`_shared/rate-limit.ts`) por acao e por
// credencial, que nao grava em `rate_limit_logs`.
const FUNCOES_COM_LIMITE = [
  "admin-alerts",
  "ai-coach",
  "ai-course-builder",
  "churn-prediction",
  "competency-alerts",
  "generate-quiz-questions",
  "indicadores-360",
  "reward-approval-review",
  "send-campaign-push",
  "trail-recommendations",
  "verify-ip",
  "webhook-ping",
];

for (const nome of FUNCOES_COM_LIMITE) {
  Deno.test(`${nome} aplica o limite de taxa do banco`, async () => {
    const fonte = await Deno.readTextFile(new URL(`../${nome}/index.ts`, import.meta.url));
    assertStringIncludes(fonte, "aplicarLimiteDeTaxa(");
    assertStringIncludes(fonte, `"${nome}"`);
  });
}
