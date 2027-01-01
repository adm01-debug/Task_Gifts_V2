/**
 * Destino de navegacao de uma notificacao.
 *
 * A fonte da rota e' `data.url` (ou `data.deep_link`, o nome antigo que a
 * RPC do relatorio executivo usa). Varios tipos antigos gravaram apenas o
 * payload de negocio, entao o clique no painel nao fazia nada; o mapa abaixo
 * cobre esses tipos com a pagina que exibe o assunto.
 *
 * `data` e' jsonb gravado por trigger e edge function, e conforme a RLS de
 * `notifications` pode nao ser so' o servidor que escreve. Antes, `data.url`
 * ia direto para o clique e o NotificationCenter abria qualquer `http(s)://`
 * em aba nova: uma notificacao forjada ("seu premio chegou") levava a um site
 * de phishing a partir de uma tela de confianca. Agora so' caminho interno
 * passa; URL absoluta e' aceita apenas se o host for o proprio app, e ai' vira
 * caminho relativo. Valor recusado cai no mapa por tipo, entao a notificacao
 * continua clicavel em vez de ficar morta.
 */
import { caminhoInternoSeguro } from "@/lib/redirecionamentoSeguro";

export const ROTA_POR_TIPO: Record<string, string> = {
  // O cartao do desafio semanal e a posicao no ranking global vivem no painel
  // inicial (DashboardRightColumn / DashboardHeader); nao ha pagina propria.
  challenge: "/",
  leaderboard: "/",
  rank_up: "/",
  rank_down: "/",
  // O radar de competencias esta no perfil; o PDI guarda o plano de acao.
  competency_gap: "/profile",
  development_tip: "/profile",
  competency_celebration: "/profile",
  achievement: "/conquistas",
  // Tipos gravados pelo servidor ao liberar conquista e badge.
  achievement_unlocked: "/conquistas",
  badge_unlocked: "/conquistas",
  // Kudos sao publicados no feed social; a notificacao de reconhecimento antes
  // caia em `null` e o clique nao fazia nada.
  kudos: "/feed",
  duel: "/duelos",
  level_up: "/estatisticas",
  xp: "/estatisticas",
  quest: "/minhas-missoes",
  auction: "/leilao",
  campaign_enrolled: "/campanhas",
  campaign_progress: "/campanhas",
  campaign_milestone: "/campanhas",
  campaign_completed: "/campanhas",
  campaign_closed: "/campanhas",
  campaign_team_award: "/campanhas",
  campaign_team_award_reverted: "/campanhas",
  // O job de clima emite `survey_reminder` sem url; `data.pesquisa` diz qual e' a pesquisa.
  survey_reminder: "/clima",
  climate_survey_reminder: "/clima",
  engagement_survey_reminder: "/engajamento",
  pdi_action_due: "/pdi",
  push_optin_aviso: "/profile",
  executive_report: "/admin/executive-report",
  security: "/security",
  security_weekly_digest: "/admin/security-digests",
  security_digest: "/admin/security-digests",
};

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() !== "" ? valor : null;
}

/**
 * O destino gravado em `data`, se for seguro navegar para ele.
 *
 * Caminho interno passa pelas regras de `caminhoInternoSeguro`. URL absoluta
 * so' passa quando aponta para o proprio app (producao ou preview), e volta
 * como caminho — assim o clique navega dentro da SPA em vez de recarregar.
 */
function destinoConfiavel(valor: unknown): string | null {
  const cru = texto(valor);
  if (!cru) return null;

  const interno = caminhoInternoSeguro(cru);
  if (interno) return interno;

  if (!/^https?:\/\//i.test(cru.trim())) return null;
  // `window` nao existe no SSR nem no vitest de node; sem ele nao ha host
  // proprio com que comparar, entao a URL absoluta e' recusada.
  if (typeof window === "undefined") return null;
  try {
    const alvo = new URL(cru.trim());
    if (alvo.host !== window.location.host) return null;
    return caminhoInternoSeguro(`${alvo.pathname}${alvo.search}${alvo.hash}`);
  } catch {
    return null;
  }
}

export function resolveNotificationUrl(
  type: string,
  data?: Record<string, unknown> | null,
): string | null {
  const explicita = destinoConfiavel(data?.url);
  if (explicita) return explicita;

  // Resgate da loja chega como `achievement`: o historico de compras explica o
  // aviso melhor que a lista de emblemas.
  if (type === "achievement" && texto(data?.purchase_id)) return "/loja";

  // A tela do relatorio executivo le ?report=<id>; sem o parametro ela abre o
  // mes mais recente, que nao e' o mes do aviso.
  if (type === "executive_report") {
    const reportId = texto(data?.report_id);
    if (reportId) return `/admin/executive-report?report=${encodeURIComponent(reportId)}`;
  }

  if (type === "survey_reminder" && data?.pesquisa === "engajamento") return "/engajamento";

  const destino = destinoConfiavel(data?.deep_link) ?? ROTA_POR_TIPO[type] ?? null;
  return destino ? comDestaque(destino, type, data) : null;
}

/**
 * Etapa 174: `?highlight=<tipo>:<id>` leva a pagina direto ao item.
 *
 * Sem o parametro, o aviso de "desbloqueou o emblema X" abria a grade inteira
 * de emblemas sem pista de qual motivou o aviso. Tipos que pagam (XP, nivel,
 * rank) ou nao identificam uma linha ficam so' na pagina.
 */
const CHAVE_DO_ID_POR_TIPO: Record<string, string[]> = {
  achievement: ["achievement_id", "achievementId"],
  achievement_unlocked: ["achievement_id", "achievementKey"],
  badge_unlocked: ["achievement_id", "achievementKey"],
  quest: ["quest_id", "questId"],
  duel: ["duel_id", "duelId"],
  kudos: ["kudos_id", "kudosId"],
};

export function comDestaque(destino: string, type: string, data?: Record<string, unknown> | null): string {
  const chaves = CHAVE_DO_ID_POR_TIPO[type];
  if (!chaves) return destino;
  const id = chaves.map((chave) => texto(data?.[chave])).find(Boolean);
  if (!id) return destino;
  const separador = destino.includes("?") ? "&" : "?";
  const tipo = type === "achievement_unlocked" || type === "badge_unlocked" ? "achievement" : type;
  return `${destino}${separador}highlight=${encodeURIComponent(tipo)}:${encodeURIComponent(id)}`;
}