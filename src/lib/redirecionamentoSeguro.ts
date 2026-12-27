/**
 * Destino seguro para o `?redirect=` do login.
 *
 * `ProtectedRoute` monta `/auth?redirect=<caminho atual>` e o `Auth` navega
 * para esse valor depois do login. Sem validação, qualquer um pode mandar um
 * link `/auth?redirect=https://site-falso.com` que, após o login legítimo,
 * joga o usuário para fora do app — com a sessão recém-criada e a confiança
 * de quem acabou de digitar a senha (open redirect, OWASP A01).
 *
 * Regras, nesta ordem:
 *  - vazio ou ausente → "/";
 *  - precisa começar com UMA barra ("//site.com" é protocol-relative, o
 *    navegador trata como host externo);
 *  - nada de "\" (o Chrome normaliza "/\site.com" para "//site.com");
 *  - nada de ":" antes da primeira "/" (javascript:, data:);
 *  - as próprias rotas de autenticação são recusadas, senão o usuário volta
 *    para a tela de login em loop.
 */
const ROTAS_DE_AUTENTICACAO = ["/auth", "/forgot-password", "/reset-password"];

/**
 * O caminho decodificado, se ele for um destino interno seguro; `null` se não.
 *
 * As mesmas regras valem para o `?redirect=` do login e para a `data.url` de
 * uma notificação (`src/lib/notificationUrl.ts`), que vem de jsonb gravado por
 * trigger/edge function — por isso o predicado mora aqui e não é duplicado.
 */
export function caminhoInternoSeguro(valor: string | null | undefined): string | null {
  if (!valor) return null;

  let bruto: string;
  try {
    bruto = decodeURIComponent(valor);
  } catch {
    return null;
  }

  const limpo = bruto.trim();
  if (!limpo.startsWith("/")) return null;
  if (limpo.startsWith("//")) return null;
  if (limpo.includes("\\")) return null;
  if (limpo.includes("\n") || limpo.includes("\r")) return null;

  const caminho = limpo.split(/[?#]/)[0];
  if (caminho.includes(":")) return null;
  if (ROTAS_DE_AUTENTICACAO.includes(caminho.replace(/\/$/, ""))) return null;

  return limpo;
}

export function destinoSeguro(valor: string | null | undefined, padrao = "/"): string {
  return caminhoInternoSeguro(valor) ?? padrao;
}

/**
 * Chave em sessionStorage que guarda o destino de deep link através do login
 * com Google: o OAuth volta para `window.location.origin`, sem a query
 * `?redirect=`. O `Auth` grava antes de sair e o `ProtectedRoute` consome na
 * volta em "/", já com sessão.
 */
export const CHAVE_DESTINO_POS_LOGIN = "postLoginRedirect";

/** Depois disso o destino é sobra de uma tentativa abandonada. */
export const VALIDADE_DESTINO_MS = 10 * 60_000;

export function guardarDestinoOAuth(destino: string | null): void {
  try {
    if (!destino || destino === "/") sessionStorage.removeItem(CHAVE_DESTINO_POS_LOGIN);
    else sessionStorage.setItem(CHAVE_DESTINO_POS_LOGIN, JSON.stringify({ p: destino, t: Date.now() }));
  } catch {
    /* sessionStorage indisponível: cai no destino padrão */
  }
}

/** Só lê (seguro durante o render); quem usar chama `guardarDestinoOAuth(null)`. */
export function lerDestinoOAuth(): string | null {
  try {
    const bruto = sessionStorage.getItem(CHAVE_DESTINO_POS_LOGIN);
    if (!bruto) return null;
    const { p, t } = JSON.parse(bruto) as { p?: string; t?: number };
    if (typeof t !== "number" || Date.now() - t > VALIDADE_DESTINO_MS) return null;
    return caminhoInternoSeguro(p);
  } catch {
    return null;
  }
}

/**
 * Destino do login por `?redirect=`. Não toca no destino do OAuth: o `App`
 * chama isto no render de qualquer rota, e consumir aqui apagava o deep link
 * antes de alguém usá-lo.
 */
export function destinoPosLogin(search: string, padrao = "/"): string {
  return destinoSeguro(new URLSearchParams(search).get("redirect"), padrao);
}

/**
 * Link de redefinicao entregue pelo gestor: /reset-password?token=<uuid>.
 * Depois de trocar a senha a pessoa volta para onde estava indo.
 */
export function destinoAposRedefinirSenha(search: string, padrao = "/"): string {
  return destinoSeguro(new URLSearchParams(search).get("redirect"), padrao);
}

/**
 * `/reset-password` expulsa para "/" quem já está autenticado — menos quando a
 * URL traz `?token=`, o link de redefinição aprovado pelo gestor. Sem essa
 * exceção, uma sessão viva em outra aba descartava o token sem aviso.
 *
 * O `hash` importa: o link "esqueci minha senha" do Supabase volta como
 * `#access_token=…&type=recovery` e cria sessão na hora, então `user` fica
 * verdadeiro antes da página renderizar. Olhar só o `search` expulsava quem
 * clicou no e-mail para o dashboard, sem nunca trocar a senha. O fluxo PKCE
 * equivalente chega como `?code=`, aceito pelo mesmo motivo.
 */
export function deveRedirecionarDaRedefinicao(autenticado: boolean, search: string, hash = ""): boolean {
  if (!autenticado) return false;
  const parametros = new URLSearchParams(search);
  if (parametros.has("token") || parametros.has("code")) return false;
  const doHash = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  if (doHash.get("type") === "recovery" || doHash.has("access_token")) return false;
  return true;
}
