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

export function destinoSeguro(valor: string | null | undefined, padrao = "/"): string {
  if (!valor) return padrao;

  let bruto = valor;
  try {
    bruto = decodeURIComponent(valor);
  } catch {
    return padrao;
  }

  const limpo = bruto.trim();
  if (!limpo.startsWith("/")) return padrao;
  if (limpo.startsWith("//")) return padrao;
  if (limpo.includes("\\")) return padrao;
  if (limpo.includes("\n") || limpo.includes("\r")) return padrao;

  const caminho = limpo.split(/[?#]/)[0];
  if (caminho.includes(":")) return padrao;
  if (ROTAS_DE_AUTENTICACAO.includes(caminho.replace(/\/$/, ""))) return padrao;

  return limpo;
}
