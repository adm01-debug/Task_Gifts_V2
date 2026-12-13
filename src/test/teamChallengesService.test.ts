import { beforeEach, describe, expect, it, vi } from "vitest";
import { buscarMeusDesafios, montarDesafios } from "@/services/teamChallengesService";
import type { EntradaDosDesafios } from "@/services/teamChallengesService";

const usuarioLogado = "11111111-1111-1111-1111-111111111111";
const colega = "22222222-2222-2222-2222-222222222222";

const db = vi.hoisted(() => {
  const state: any = { porTabela: new Map<string, any>(), calls: [] as any[] };
  const resposta = (t: string) => state.porTabela.get(t) ?? { data: [], error: null };

  const make = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit", "insert", "update"]) {
      b[op] = (...a: any[]) => {
        state.calls.push({ op, args: a, tabela });
        return b;
      };
    }
    b.maybeSingle = () => Promise.resolve(resposta(tabela));
    b.then = (ok: any, err: any) => Promise.resolve(resposta(tabela)).then(ok, err);
    return b;
  };

  return {
    state,
    from: (t: string) => make(t),
    rpc: () => Promise.resolve({ data: null, error: null }),
    definir: (t: string, r: any) => state.porTabela.set(t, r),
  };
});

const sessao = vi.hoisted(() => ({ usuario: null as any }));
const espiao = vi.hoisted(() => ({ apiError: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.from, rpc: db.rpc, auth: { getSession: vi.fn() } },
}));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: espiao.apiError } }));
vi.mock("@/lib/authSessao", () => ({ usuarioDaSessao: () => Promise.resolve(sessao.usuario) }));

function base(overrides: Partial<EntradaDosDesafios> = {}): EntradaDosDesafios {
  return {
    userId: usuarioLogado,
    vinculos: [{ team_id: "t1", campaign_id: "c1" }],
    campanhas: [
      {
        id: "c1",
        name: "Campanha de Vendas",
        description: "Meta coletiva do trimestre",
        metric_key: "vendas",
        metric_unit: "un",
        xp_reward: 500,
        coin_reward: 120,
        end_date: "2999-12-31",
        status: "active",
      },
    ],
    equipes: [
      {
        id: "t1",
        campaign_id: "c1",
        name: "Falcões",
        color: "#f00",
        target_team: 1000,
        progress: 400,
        rank_position: 2,
      },
      {
        id: "t2",
        campaign_id: "c1",
        name: "Tigres",
        color: null,
        target_team: 1000,
        progress: 600,
        rank_position: 1,
      },
    ],
    membros: [
      { team_id: "t1", user_id: usuarioLogado },
      { team_id: "t1", user_id: colega },
      { team_id: "t2", user_id: "33333333-3333-3333-3333-333333333333" },
    ],
    progressos: [
      { campaign_id: "c1", user_id: usuarioLogado, progress: 150 },
      { campaign_id: "c1", user_id: colega, progress: 250 },
    ],
    perfis: [
      { id: usuarioLogado, display_name: "Ana", avatar_url: "a.png" },
      { id: colega, display_name: "Bruno", avatar_url: null },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  db.state.porTabela.clear();
  db.state.calls.length = 0;
  espiao.apiError.mockClear();
  sessao.usuario = { id: usuarioLogado };
});

describe("montarDesafios", () => {
  it("usa o progresso da equipe e ordena a contribuição dos membros", () => {
    const [desafio] = montarDesafios(base());

    expect(desafio.atual).toBe(400);
    expect(desafio.alvo).toBe(1000);
    expect(desafio.nomeDaEquipe).toBe("Falcões");
    expect(desafio.totalDeEquipes).toBe(2);
    expect(desafio.rankDaEquipe).toBe(2);
    expect(desafio.unidade).toBe("un");
    expect(desafio.xpRecompensa).toBe(500);
    expect(desafio.moedasRecompensa).toBe(120);
    expect(desafio.tipo).toBe("collaborative");
    expect(desafio.membros.map((m) => [m.nome, m.contribuicao, m.posicao])).toEqual([
      ["Bruno", 250, 1],
      ["Ana", 150, 2],
    ]);
    expect(desafio.minhaContribuicao).toBe(150);
    expect(desafio.membros.find((m) => m.isMe)?.nome).toBe("Ana");
  });

  it("ignora campanha concluída, pausada ou fora da vigência", () => {
    const campanhas = [
      { ...base().campanhas[0], id: "c1", status: "completed" },
      { ...base().campanhas[0], id: "c2", status: "paused" },
      { ...base().campanhas[0], id: "c3", end_date: "2000-01-01" },
    ];
    const desafios = montarDesafios(
      base({
        campanhas,
        vinculos: campanhas.map((c) => ({ team_id: "t1", campaign_id: c.id })),
      }),
    );
    expect(desafios).toEqual([]);
  });

  it("não duplica o desafio quando o usuário tem vínculo repetido na campanha", () => {
    const desafios = montarDesafios(
      base({
        vinculos: [
          { team_id: "t1", campaign_id: "c1" },
          { team_id: "t1", campaign_id: "c1" },
        ],
      }),
    );
    expect(desafios).toHaveLength(1);
  });

  it("marca como competitivo quando a equipe não tem meta coletiva", () => {
    const [desafio] = montarDesafios(
      base({
        equipes: [{ ...base().equipes[0], target_team: 0 }],
      }),
    );
    expect(desafio.tipo).toBe("competitive");
    expect(desafio.alvo).toBe(0);
  });

  it("cai para metric_key e depois para 'un' quando falta a unidade", () => {
    const semUnidade = montarDesafios(
      base({ campanhas: [{ ...base().campanhas[0], metric_unit: null, metric_key: "leads" }] }),
    )[0];
    const semNada = montarDesafios(
      base({ campanhas: [{ ...base().campanhas[0], metric_unit: null, metric_key: null }] }),
    )[0];
    expect(semUnidade.unidade).toBe("leads");
    expect(semUnidade.iconKey).toBe("users");
    expect(semNada.unidade).toBe("un");
    expect(semNada.iconKey).toBe("target");
  });

  it("mostra 'Colaborador' quando o perfil não veio", () => {
    const [desafio] = montarDesafios(base({ perfis: [] }));
    expect(desafio.membros.map((m) => m.nome)).toEqual(["Colaborador", "Colaborador"]);
    expect(desafio.minhaContribuicao).toBe(150);
  });

  it("ordena os desafios pelo prazo mais próximo", () => {
    const desafios = montarDesafios(
      base({
        campanhas: [
          { ...base().campanhas[0], id: "c1", end_date: "2999-06-30" },
          { ...base().campanhas[0], id: "c2", end_date: "2999-01-31" },
        ],
        equipes: [
          { ...base().equipes[0], campaign_id: "c1" },
          { ...base().equipes[1], campaign_id: "c2" },
        ],
        vinculos: [
          { team_id: "t1", campaign_id: "c1" },
          { team_id: "t2", campaign_id: "c2" },
        ],
      }),
    );
    expect(desafios.map((d) => d.campanhaId)).toEqual(["c2", "c1"]);
  });
});

describe("buscarMeusDesafios", () => {
  it("devolve vazio quando não há sessão", async () => {
    sessao.usuario = null;
    await expect(buscarMeusDesafios()).resolves.toEqual([]);
    expect(db.state.calls).toHaveLength(0);
  });

  it("devolve vazio quando o usuário não está em nenhuma equipe", async () => {
    db.definir("campaign_team_members", { data: [], error: null });
    await expect(buscarMeusDesafios()).resolves.toEqual([]);
    expect(db.state.calls.some((c: any) => c.tabela === "campaign_team_members" && c.op === "eq")).toBe(true);
  });

  it("monta o desafio a partir das tabelas de campanha", async () => {
    db.definir("campaign_team_members", {
      data: [
        { team_id: "t1", campaign_id: "c1" },
        { team_id: "t1", user_id: usuarioLogado },
        { team_id: "t1", user_id: colega },
      ],
      error: null,
    });
    db.definir("sales_campaigns", { data: base().campanhas, error: null });
    db.definir("campaign_teams", { data: base().equipes, error: null });
    db.definir("campaign_participants", { data: base().progressos, error: null });
    db.definir("profiles", { data: base().perfis, error: null });

    const desafios = await buscarMeusDesafios();

    expect(desafios).toHaveLength(1);
    expect(desafios[0].nomeDaEquipe).toBe("Falcões");
    expect(desafios[0].membros[0].nome).toBe("Bruno");
    expect(db.state.calls.map((c: any) => c.tabela)).toContain("campaign_participants");
    expect(db.state.calls.map((c: any) => c.tabela)).toContain("profiles");
  });

  it("propaga erro de leitura em vez de esconder falha como 'sem desafios'", async () => {
    db.definir("campaign_team_members", { data: null, error: new Error("permission denied") });
    await expect(buscarMeusDesafios()).rejects.toThrow("permission denied");
    expect(espiao.apiError).toHaveBeenCalled();
  });
});
