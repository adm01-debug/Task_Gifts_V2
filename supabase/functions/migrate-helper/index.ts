// Edge function temporária para migração de banco.
// Cole em: Cloud > Edge Functions > migrate-helper > View code
// Após a migração, remova esta função.
import { validateQuery } from "../_shared/validation.ts";
import { MigrateHelperQuerySchema } from "../_shared/contracts/migrate-helper.ts";

// Chave vem de secret do Supabase (MIGRATE_HELPER_KEY), nunca do repositório.
const ACCESS_KEY = Deno.env.get("MIGRATE_HELPER_KEY") ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-access-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const key = req.headers.get("x-access-key");
  if (!ACCESS_KEY || key !== ACCESS_KEY) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...cors, "Content-Type": "application/json" } });

  const query = validateQuery(new URL(req.url), MigrateHelperQuerySchema, { headers: cors });
  if (!query.ok) return query.response;
  const { action } = query.data;

  try {
    if (action === "ping") {
      return new Response(JSON.stringify({ ok: true, project_ref: Deno.env.get("SUPABASE_URL") }), { headers: { ...cors, "Content-Type": "application/json" } });
    }
    if (action === "credentials") {
      // Removido: devolvia service_role e SUPABASE_DB_URL em texto puro para
      // qualquer portador de uma chave que estava no repositório. Ver PR do
      // vazamento; use o painel do Supabase ou o secret no GitHub.
      return new Response(JSON.stringify({ error: "acao_removida" }), { status: 410, headers: { ...cors, "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ error: "unknown_action" }), { status: 422, headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});