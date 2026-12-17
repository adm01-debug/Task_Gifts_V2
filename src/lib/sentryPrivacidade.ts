/**
 * Tira segredo de URL antes de ela sair do navegador para o Sentry.
 *
 * O link de redefinicao de senha e' `/reset-password?token=<uuid>`
 * (`src/pages/ResetPassword.tsx:73`) e o retorno do e-mail de recuperacao traz
 * `access_token` no hash (`src/pages/ResetPassword.tsx:92`). Os dois entram em
 * `event.request.url` e nos breadcrumbs de navegacao: um erro qualquer nessa
 * tela manda o token de reset para o Sentry, e `reset_password_with_token` e'
 * executavel por `anon` — quem tiver acesso ao projeto do Sentry redefine a
 * senha do colaborador enquanto o token valer.
 *
 * Query e hash vao embora por inteiro. Nao da' para confiar numa lista de
 * nomes proibidos: basta um parametro novo com segredo para o vazamento
 * voltar. Caminho e origem bastam para saber em que tela o erro aconteceu.
 */
export function urlSemSegredo(valor: unknown): string | undefined {
  if (typeof valor !== "string" || valor.trim() === "") return undefined;
  const cru = valor.trim();

  try {
    // A base cobre URL relativa ("/reset-password?token=x"), que o construtor
    // sozinho recusa. O host sintetico nunca aparece no resultado relativo.
    const absoluta = /^[a-z][a-z0-9+.-]*:/i.test(cru);
    const url = new URL(cru, absoluta ? undefined : "https://placeholder.invalid");
    url.search = "";
    url.hash = "";
    return absoluta ? url.toString() : `${url.pathname}`;
  } catch {
    // Nao e' URL reconhecivel: devolve so' o que vem antes de "?" e "#", para
    // nunca deixar passar o que estava depois.
    return cru.split(/[?#]/)[0];
  }
}

/** Nomes de parametro que nunca devem chegar ao Sentry (defesa em camadas). */
export const PARAMETROS_SECRETOS = [
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "code",
  "email",
  "password",
] as const;
