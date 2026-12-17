/**
 * Catalogo dos niveis de gamificacao.
 *
 * A tabela `public.level_configs` guarda nome, cor, icone e premio de cada nivel
 * (20 linhas, `theme_id` nulo). O calculo do nivel continua sendo do servidor:
 * `economy_credit` grava `level = floor(xp / 1000) + 1` (ver `src/lib/levels.ts`).
 * O `xp_required` da tabela **nao** alimenta esse calculo.
 *
 * Este catalogo e a copia de seguranca dos nomes/cores para quando a consulta
 * falhar ou ainda nao tiver respondido: a tela nunca fica sem rotulo.
 */

export interface NivelInfo {
  level: number;
  name: string;
  icon: string;
  color: string;
}

export const NIVEIS_PADRAO: readonly NivelInfo[] = [
  { level: 1, name: "Iniciante", icon: "", color: "#94a3b8" },
  { level: 2, name: "Aprendiz", icon: "", color: "#6366f1" },
  { level: 3, name: "Explorador", icon: "", color: "#8b5cf6" },
  { level: 4, name: "Colaborador", icon: "", color: "#0ea5e9" },
  { level: 5, name: "Especialista", icon: "", color: "#10b981" },
  { level: 6, name: "Sênior", icon: "", color: "#f59e0b" },
  { level: 7, name: "Líder", icon: "", color: "#ef4444" },
  { level: 8, name: "Expert", icon: "", color: "#06b6d4" },
  { level: 9, name: "Mestre", icon: "", color: "#8b5cf6" },
  { level: 10, name: "Campeão", icon: "", color: "#f59e0b" },
  { level: 11, name: "Visionário", icon: "", color: "#10b981" },
  { level: 12, name: "Inovador", icon: "", color: "#6366f1" },
  { level: 13, name: "Estrategista", icon: "", color: "#ec4899" },
  { level: 14, name: "Mentor", icon: "", color: "#8b5cf6" },
  { level: 15, name: "Diretor", icon: "", color: "#0ea5e9" },
  { level: 16, name: "Embaixador", icon: "", color: "#f59e0b" },
  { level: 17, name: "Lenda", icon: "", color: "#ef4444" },
  { level: 18, name: "Elite", icon: "", color: "#06b6d4" },
  { level: 19, name: "Herói", icon: "", color: "#8b5cf6" },
  { level: 20, name: "Lendário", icon: "", color: "#f59e0b" },
];

const COR_PADRAO = "#6366f1";

/**
 * Rotulo de um nivel. Acima do ultimo nivel configurado o nome vira
 * "Nível N" em vez de repetir "Lendário", para nao mentir sobre o patamar.
 */
export function nivelInfo(
  level: number,
  catalogo: readonly NivelInfo[] = NIVEIS_PADRAO
): NivelInfo {
  const n = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  const achado = catalogo.find((c) => c.level === n);
  if (achado) return achado;
  return { level: n, name: `Nível ${n}`, icon: "", color: COR_PADRAO };
}
