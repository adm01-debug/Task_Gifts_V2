import { type CredenciaisDaSessao, lerDoBanco } from "./sessao";

/**
 * Ferramenta de leitura: usa a sessao de um colaborador comum, entra no
 * Supabase e le o banco com a RLS dele. Nao grava, nao chama RPC que muda
 * estado. Uso (a partir do diretorio do repositorio):
 *
 *   bun tests/e2e/_apoio/leitura-do-banco.ts listar_pesos_tarefa '["Task_Gifts_V2"]'
 */
export async function chamarLeitura<T>(
  credenciais: CredenciaisDaSessao,
  funcao: string,
  argumentos: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(`${credenciais.url}/rest/v1/rpc/${funcao}`, {
    method: "POST",
    headers: {
      apikey: credenciais.anonKey,
      authorization: `Bearer ${credenciais.accessToken}`,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(argumentos),
  });
  if (!res.ok) throw new Error(`chamarLeitura ${funcao}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function entrarPorSenha(
  email: string,
  senha: string,
  url: string,
  anonKey: string,
): Promise<CredenciaisDaSessao> {
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: anonKey, "content-type": "application/json" },
    body: JSON.stringify({ email, password: senha }),
  });
  if (!res.ok) throw new Error(`entrarPorSenha: HTTP ${res.status}`);
  const corpo = (await res.json()) as { access_token?: string; user?: { id?: string } };
  if (!corpo.access_token || !corpo.user?.id) throw new Error("entrarPorSenha: resposta sem access_token/user");
  return { idDoUsuario: corpo.user.id, url, accessToken: corpo.access_token, anonKey };
}

export async function sair(credenciais: CredenciaisDaSessao): Promise<void> {
  const res = await fetch(`${credenciais.url}/auth/v1/logout`, {
    method: "POST",
    headers: { apikey: credenciais.anonKey, authorization: `Bearer ${credenciais.accessToken}` },
  });
  if (res.status !== 204 && res.status !== 200) {
    throw new Error(`sair: logout respondeu HTTP ${res.status}`);
  }
}

if (process.argv[1] && process.argv[1].endsWith("leitura-do-banco.ts")) {
  const [funcao, json] = process.argv.slice(2);
  const url = process.env.E2E_SUPABASE_URL ?? "";
  const anonKey = process.env.E2E_SUPABASE_ANON_KEY ?? "";
  const email = process.env.E2E_EMAIL ?? "";
  const senha = process.env.E2E_PASSWORD ?? "";
  if (!funcao || !url || !anonKey || !email || !senha) {
    console.error("uso: E2E_EMAIL=... E2E_PASSWORD=... E2E_SUPABASE_URL=... E2E_SUPABASE_ANON_KEY=... bun leitura-do-banco.ts <funcao> '<json>'");
    process.exit(2);
  }
  const argumentos = JSON.parse(json ?? "{}") as Record<string, unknown>;
  const credenciais = await entrarPorSenha(email, senha, url, anonKey);
  try {
    const resposta = await chamarLeitura<unknown>(credenciais, funcao, argumentos);
    console.log(JSON.stringify(resposta, null, 1));
  } finally {
    await sair(credenciais);
  }
}
