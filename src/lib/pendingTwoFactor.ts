/**
 * Estado do login que está esperando o segundo fator.
 *
 * Por que fora do componente: `supabase.auth.signInWithPassword` cria a sessão
 * ANTES de o app saber se o usuário tem 2FA. Nesse intervalo `user` fica
 * preenchido, o guard de `src/App.tsx` troca `/auth` por `<Navigate to="/">` e
 * o `Auth` é DESMONTADO — levando junto o `pendingUserId` e o `view` que o
 * fluxo de 2FA acabou de definir. Depois vem o `signOut`, `user` volta a null
 * e um `Auth` novo monta do zero: a tela do código nunca aparece e o usuário
 * cai de volta no formulário de senha.
 *
 * Guardado em memória do módulo (não em storage): sobrevive ao remonte do
 * componente e morre junto com a aba. Nada aqui vai para disco.
 */
export interface LoginPendente {
  userId: string;
  email: string;
  senha: string;
}

let verificando = false;
let pendente: LoginPendente | null = null;

/** Marca que uma verificação de 2FA pode estar a caminho (antes do login). */
export function iniciarVerificacao(): void {
  verificando = true;
}

/** O login autenticou e exige segundo fator. */
export function marcarPendente(dados: LoginPendente): void {
  pendente = dados;
  verificando = true;
}

/** Fluxo encerrado: aprovado, cancelado ou sem 2FA. */
export function limparPendencia(): void {
  verificando = false;
  pendente = null;
}

export function loginPendente(): LoginPendente | null {
  return pendente;
}

/**
 * `true` enquanto o app não pode tratar a sessão como login concluído — isto é,
 * entre o início do login e a conclusão (ou dispensa) do segundo fator.
 */
export function aguardandoSegundoFator(): boolean {
  return verificando || pendente !== null;
}
