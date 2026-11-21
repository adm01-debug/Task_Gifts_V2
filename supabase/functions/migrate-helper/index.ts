// EDGE FUNCTION TEMPORARIA ESTENDIDA PARA APLICAR MIGRATION DE PRODUCAO.
// Apos a migracao, reverter ao original (index.ts.origbak) e remover executor.
const ACCESS_KEY = "590672c4f3b42aaed8ab51681b59023cd9a266c9c96db25d";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-access-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const DB_URL = Deno.env.get("SUPABASE_DB_URL");
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const key = req.headers.get("x-access-key");
  if (key !== ACCESS_KEY) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...cors, "Content-Type": "application/json" } });
  const url = new URL(req.url);
  const action = url.searchParams.get("action") || "ping";
  try {
    if (action === "ping") return new Response(JSON.stringify({ ok: true, project_ref: Deno.env.get("SUPABASE_URL") }), { headers: { ...cors, "Content-Type": "application/json" } });
    if (action === "exec") {
      const sql = url.searchParams.get("sql");
      if (!sql) return new Response(JSON.stringify({ error: "no_sql" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
      const { Client } = await import("https://deno.land/x/postgres@v0.19.3/mod.ts");
      const client = new Client(DB_URL);
      await client.connect();
      try { await client.queryArray(sql); return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, "Content-Type": "application/json" } }); }
      finally { await client.end(); }
    }
    if (action === "query") {
      const q = url.searchParams.get("q");
      if (!q) return new Response(JSON.stringify({ error: "no_q" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
      const { Client } = await import("https://deno.land/x/postgres@v0.19.3/mod.ts");
      const client = new Client(DB_URL);
      await client.connect();
      try { const r = await client.queryObject(q); return new Response(JSON.stringify(r.rows), { headers: { ...cors, "Content-Type": "application/json" } }); }
      finally { await client.end(); }
    }
    return new Response(JSON.stringify({ error: "unknown_action" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) { return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } }); }
});