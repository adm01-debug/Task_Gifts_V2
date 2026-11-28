// Edge function temporária para migração de banco.
// Cole em: Cloud > Edge Functions > migrate-helper > View code
// Após a migração, remova esta função.
import { validateQuery } from "../_shared/validation.ts";
import { MigrateHelperQuerySchema } from "../_shared/contracts/migrate-helper.ts";
import postgres from "https://deno.land/x/postgres@v0.19.3/mod.ts";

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
    if (action === "sql") {
      // Executor de SQL do runbook de migracao. Existe porque o banco so'
      // responde por IPv6 e nem o runner do GitHub nem a estacao de trabalho
      // tem rota para ele; esta funcao roda dentro da rede do Supabase.
      // Sem `action=credentials`: ela devolvia service_role e DB URL em texto
      // puro para quem tivesse uma chave que estava commitada.
      const body = await req.json().catch(() => ({}));
      const sql = typeof body?.sql === "string" ? body.sql : "";
      if (!sql.trim()) return new Response(JSON.stringify({ error: "sql_vazio" }), { status: 422, headers: { ...cors, "Content-Type": "application/json" } });
      if (sql.length > 200_000) return new Response(JSON.stringify({ error: "sql_grande_demais" }), { status: 413, headers: { ...cors, "Content-Type": "application/json" } });

      const dbUrl = Deno.env.get("SUPABASE_DB_URL");
      if (!dbUrl) return new Response(JSON.stringify({ error: "sem_db_url" }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });

      const client = postgres.createClient({ connection: { connectionString: dbUrl } });
      try {
        await client.connect();
        // simpleQuery aceita varios comandos (uma migration inteira) e devolve um resultado por comando.
        const parts = await client.queryArray(sql);
        const saida = Array.isArray(parts) ? parts.flat().filter(Boolean) : [parts];
        return new Response(JSON.stringify({ ok: true, resultados: saida.length }), { headers: { ...cors, "Content-Type": "application/json" } });
      } finally {
        await client.end().catch(() => {});
      }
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