/**
 * Vocabulario unico de gamificacao (etapa 85). Texto de tela sai daqui; ao
 * mudar um termo, mude tambem docs/agentes/regras-dominio.md.
 */
export const TERMS = {
  appName: "Task Gifts",
  tagline: "Gamifique o seu trabalho",
  currency: "moedas",
  currencyPlural: "moedas",
  xp: "XP",
  quest: "missao",
  role: "perfil de acesso",
  streak: "sequencia",
  kudos: "kudos",
} as const;

export type Term = keyof typeof TERMS;
