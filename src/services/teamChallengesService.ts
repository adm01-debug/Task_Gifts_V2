import { supabase } from "@/integrations/supabase/client";
import { logger } from "./loggingService";
import { usuarioDaSessao } from "@/lib/authSessao";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

/** Contribuição individual de um membro dentro do desafio da equipe. */
export interface ContribuicaoDeMembro {
  user_id: string;
  nome: string;
  avatar: string | null;
  contribuicao: number;
  posicao: number;
  isMe: boolean;
}

/**
 * Desafio colaborativo de uma equipe de campanha, pronto para a UI.
 *
 * O progresso coletivo (`atual`) vem de `campaign_teams`, recalculado no
 * servidor por `recalc_campaign_teams_impl`; a contribuição de cada membro vem
 * de `campaign_participants.progress`, a mesma fonte que alimenta o ranking.
 */
export interface DesafioEmEquipe {
  id: string;
  campanhaId: string;
  titulo: string;
  descricao: string;
  tipo: "collaborative" | "competitive";
  iconKey: string;
  alvo: number;
  atual: number;
  unidade: string;
  xpRecompensa: number;
  moedasRecompensa: number;
  prazo: Date;
  membros: ContribuicaoDeMembro[];
  minhaContribuicao: number;
  nomeDaEquipe: string;
  corDaEquipe: string | null;
  rankDaEquipe: number | null;
  totalDeEquipes: number;
}

export interface CampanhaResumo {
  id: string;
  name: string;
  description: string | null;
  metric_key: string | null;
  metric_unit: string | null;
  xp_reward: number | null;
  coin_reward: number | null;
  end_date: string;
  status: string;
}

export interface EquipeResumo {
  id: string;
  campaign_id: string;
  name: string;
  color: string | null;
  target_team: number | null;
  progress: number | null;
  rank_position: number | null;
}

export interface EntradaDosDesafios {
  userId: string;
  vinculos: { team_id: string; campaign_id: string }[];
  campanhas: CampanhaResumo[];
  equipes: EquipeResumo[];
  membros: { team_id: string; user_id: string }[];
  progressos: { campaign_id: string; user_id: string; progress: number | null }[];
  perfis: { id: string; display_name: string | null; avatar_url: string | null }[];
}

function unicos(valores: string[]): string[] {
  return Array.from(new Set(valores.filter(Boolean)));
}

function iconeDaMetrica(metricKey: string | null): string {
  const chave = (metricKey ?? "").toLowerCase();
  if (/xp|ponto|score/.test(chave)) return "zap";
  if (/venda|receita|revenue|faturamento|valor/.test(chave)) return "flame";
  if (/lead|cliente|prospect|contato/.test(chave)) return "users";
  return "target";
}

/** Data de hoje em `YYYY-MM-DD` (mesmo formato de `sales_campaigns.end_date`). */
function hojeIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Monta os desafios a partir dos dados já carregados. Função pura: sem rede,
 * testável isoladamente.
 */
export function montarDesafios(entrada: EntradaDosDesafios): DesafioEmEquipe[] {
  const hoje = hojeIso();
  const campanhasVisiveis = new Map(
    entrada.campanhas
      .filter((c) => c.status === "active" && c.end_date >= hoje)
      .map((c) => [c.id, c]),
  );
  const equipesPorCampanha = new Map<string, EquipeResumo[]>();
  for (const equipe of entrada.equipes) {
    const lista = equipesPorCampanha.get(equipe.campaign_id) ?? [];
    lista.push(equipe);
    equipesPorCampanha.set(equipe.campaign_id, lista);
  }
  const progressoPorChave = new Map(
    entrada.progressos.map((p) => [`${p.campaign_id}:${p.user_id}`, Number(p.progress ?? 0)]),
  );
  const perfilPorId = new Map(entrada.perfis.map((p) => [p.id, p]));

  const desafios: DesafioEmEquipe[] = [];
  const campanhasUsadas = new Set<string>();

  for (const vinculo of entrada.vinculos) {
    if (campanhasUsadas.has(vinculo.campaign_id)) continue;
    const campanha = campanhasVisiveis.get(vinculo.campaign_id);
    if (!campanha) continue;
    const equipe = entrada.equipes.find((e) => e.id === vinculo.team_id);
    if (!equipe) continue;

    const membros = entrada.membros
      .filter((m) => m.team_id === equipe.id)
      .map((m) => {
        const perfil = perfilPorId.get(m.user_id);
        return {
          user_id: m.user_id,
          nome: perfil?.display_name?.trim() || "Colaborador",
          avatar: perfil?.avatar_url ?? null,
          contribuicao: progressoPorChave.get(`${campanha.id}:${m.user_id}`) ?? 0,
          isMe: m.user_id === entrada.userId,
        };
      })
      .sort((a, b) => b.contribuicao - a.contribuicao || a.nome.localeCompare(b.nome))
      .map((m, indice) => ({ ...m, posicao: indice + 1 }));

    campanhasUsadas.add(vinculo.campaign_id);
    desafios.push({
      id: equipe.id,
      campanhaId: campanha.id,
      titulo: campanha.name,
      descricao: campanha.description ?? "",
      tipo: Number(equipe.target_team ?? 0) > 0 ? "collaborative" : "competitive",
      iconKey: iconeDaMetrica(campanha.metric_key),
      alvo: Number(equipe.target_team ?? 0),
      atual: Number(equipe.progress ?? 0),
      unidade: campanha.metric_unit || campanha.metric_key || "un",
      xpRecompensa: Number(campanha.xp_reward ?? 0),
      moedasRecompensa: Number(campanha.coin_reward ?? 0),
      prazo: new Date(`${campanha.end_date}T23:59:59`),
      membros,
      minhaContribuicao: membros.find((m) => m.isMe)?.contribuicao ?? 0,
      nomeDaEquipe: equipe.name,
      corDaEquipe: equipe.color ?? null,
      rankDaEquipe: equipe.rank_position ?? null,
      totalDeEquipes: (equipesPorCampanha.get(campanha.id) ?? []).length,
    });
  }

  return desafios.sort((a, b) => a.prazo.getTime() - b.prazo.getTime());
}

/** Desafios ativos das equipes às quais o usuário logado pertence. */
export async function buscarMeusDesafios(): Promise<DesafioEmEquipe[]> {
  try {
    const usuario = await usuarioDaSessao();
    if (!usuario) return [];

    const { data: vinculos, error: erroVinculos } = await db
      .from("campaign_team_members")
      .select("team_id, campaign_id")
      .eq("user_id", usuario.id);
    if (erroVinculos) throw erroVinculos;

    const idsDeCampanha = unicos(((vinculos ?? []) as { campaign_id: string }[]).map((v) => v.campaign_id));
    if (idsDeCampanha.length === 0) return [];

    const { data: campanhas, error: erroCampanhas } = await db
      .from("sales_campaigns")
      .select("id, name, description, metric_key, metric_unit, xp_reward, coin_reward, end_date, status")
      .in("id", idsDeCampanha);
    if (erroCampanhas) throw erroCampanhas;

    const hoje = hojeIso();
    const idsAtivas = unicos(
      ((campanhas ?? []) as CampanhaResumo[])
        .filter((c) => c.status === "active" && c.end_date >= hoje)
        .map((c) => c.id),
    );
    if (idsAtivas.length === 0) return [];

    const { data: equipes, error: erroEquipes } = await db
      .from("campaign_teams")
      .select("id, campaign_id, name, color, target_team, progress, rank_position")
      .in("campaign_id", idsAtivas);
    if (erroEquipes) throw erroEquipes;

    const idsDeEquipe = unicos(((equipes ?? []) as EquipeResumo[]).map((e) => e.id));
    if (idsDeEquipe.length === 0) return [];

    const { data: membros, error: erroMembros } = await db
      .from("campaign_team_members")
      .select("team_id, user_id")
      .in("team_id", idsDeEquipe);
    if (erroMembros) throw erroMembros;

    const { data: progressos, error: erroProgressos } = await db
      .from("campaign_participants")
      .select("campaign_id, user_id, progress")
      .in("campaign_id", idsAtivas);
    if (erroProgressos) throw erroProgressos;

    const idsDeUsuario = unicos(((membros ?? []) as { user_id: string }[]).map((m) => m.user_id));
    const { data: perfis, error: erroPerfis } = await db
      .from("profiles")
      .select("id, display_name, avatar_url")
      .in("id", idsDeUsuario);
    if (erroPerfis) throw erroPerfis;

    return montarDesafios({
      userId: usuario.id,
      vinculos: (vinculos ?? []) as { team_id: string; campaign_id: string }[],
      campanhas: (campanhas ?? []) as CampanhaResumo[],
      equipes: (equipes ?? []) as EquipeResumo[],
      membros: (membros ?? []) as { team_id: string; user_id: string }[],
      progressos: (progressos ?? []) as { campaign_id: string; user_id: string; progress: number | null }[],
      perfis: (perfis ?? []) as { id: string; display_name: string | null; avatar_url: string | null }[],
    });
  } catch (erro) {
    logger.apiError("listar desafios de equipe", erro, "teamChallengesService");
    throw erro instanceof Error ? erro : new Error("Não foi possível carregar os desafios em equipe.");
  }
}
