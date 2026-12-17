interface DadosDaConta {
  is2FAEnabled: boolean;
  hasPasskeys: boolean;
  trustedDevices: number;
  unresolvedAlerts: number | null;
  failedLogins: number | null;
}

export const PESOS_DA_PONTUACAO = {
  base: 30,
  mfa: 25,
  passkeys: 20,
  dispositivosConfiados: 2,
  dispositivosConfiadosMaximo: 10,
  semAlertasAbertos: 10,
  semFalhasDeLogin: 5,
} as const;

/**
 * `null` significa "ainda nao sei" (dado nao carregado) e nao pontua,
 * em vez de assumir que nao ha alerta nem falha de login.
 * A base de 30 e a unica parte que nao depende de um controle: ela e
 * documentada na tela como "conta ativa". Todo o resto e o que o usuario
 * configurou ou o que os registros de seguranca mostram.
 */
export function calcularPontuacaoSeguranca({
  is2FAEnabled,
  hasPasskeys,
  trustedDevices,
  unresolvedAlerts,
  failedLogins,
}: DadosDaConta): number {
  let pontos = PESOS_DA_PONTUACAO.base;
  if (is2FAEnabled) pontos += PESOS_DA_PONTUACAO.mfa;
  if (hasPasskeys) pontos += PESOS_DA_PONTUACAO.passkeys;
  pontos += Math.min(
    Math.max(trustedDevices, 0) * PESOS_DA_PONTUACAO.dispositivosConfiados,
    PESOS_DA_PONTUACAO.dispositivosConfiadosMaximo,
  );
  if (unresolvedAlerts === 0) pontos += PESOS_DA_PONTUACAO.semAlertasAbertos;
  if (failedLogins === 0) pontos += PESOS_DA_PONTUACAO.semFalhasDeLogin;
  return Math.max(0, Math.min(pontos, 100));
}
