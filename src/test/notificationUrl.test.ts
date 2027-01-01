import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROTA_POR_TIPO, resolveNotificationUrl } from "@/lib/notificationUrl";

describe("resolveNotificationUrl", () => {
  it("respeita a rota que a fonte gravou", () => {
    expect(resolveNotificationUrl("engagement_survey_reminder", { url: "/engajamento" })).toBe(
      "/engajamento",
    );
    // RPC antiga do relatorio executivo grava `deep_link`, nao `url`.
    expect(resolveNotificationUrl("info", { deep_link: "/campanhas" })).toBe("/campanhas");
    // Antes este caso afirmava que uma URL externa voltava como veio
    // ("https://exemplo.test/aviso"), que e' exatamente o furo: o clique
    // abria qualquer host em aba nova. Host de fora agora e' recusado, e
    // `info` nao esta em ROTA_POR_TIPO, entao nao sobra destino.
    expect(resolveNotificationUrl("info", { url: "https://exemplo.test/aviso" })).toBeNull();
  });

  it("navega o aviso antigo que so gravou o payload de negocio", () => {
    // Estado real de producao: 18 avisos de clima e 9 de leilao sem data.url.
    expect(
      resolveNotificationUrl("climate_survey_reminder", {
        survey_id: "0b7c0d5e-0000-4000-8000-000000000000",
        balde: "2026-11-24",
      }),
    ).toBe("/clima");
    expect(resolveNotificationUrl("auction", { auctionId: "x" })).toBe("/leilao");
  });

  it("abre a tela dos avisos que o servidor grava sem url", () => {
    expect(resolveNotificationUrl("survey_reminder", { survey_id: "s1", pesquisa: "clima" })).toBe("/clima");
    expect(resolveNotificationUrl("survey_reminder", { cycle_id: "c1", pesquisa: "engajamento" })).toBe(
      "/engajamento",
    );
    expect(resolveNotificationUrl("pdi_action_due", { action_id: "a1" })).toBe("/pdi");
    expect(resolveNotificationUrl("campaign_team_award", {})).toBe("/campanhas");
    expect(resolveNotificationUrl("campaign_team_award_reverted", {})).toBe("/campanhas");
  });

  it("leva o aviso ao lugar do assunto, nao a uma pagina vizinha", () => {
    // Desafio semanal e posicao no ranking global so existem no painel inicial.
    expect(resolveNotificationUrl("challenge", { challenge_id: "c1" })).toBe("/");
    expect(resolveNotificationUrl("rank_down", { currentRank: 15 })).toBe("/");
    // O radar de competencias esta no perfil, nao no PDI.
    expect(resolveNotificationUrl("competency_gap", { gaps: [] })).toBe("/profile");
    // Resgate da loja chega como `achievement`: o historico de compras e' o destino.
    expect(resolveNotificationUrl("achievement", { purchase_id: "p1" })).toBe("/loja");
    expect(resolveNotificationUrl("achievement", { achievement: "Primeiros passos" })).toBe(
      "/conquistas",
    );
  });

  it("abre o mes do relatorio executivo anunciado, nao o mais recente", () => {
    expect(resolveNotificationUrl("executive_report", { report_id: "9f1" })).toBe(
      "/admin/executive-report?report=9f1",
    );
    expect(resolveNotificationUrl("executive_report", { deep_link: "/admin/executive-report" })).toBe(
      "/admin/executive-report",
    );
  });

  it("ignora url vazia ou sem tipo string", () => {
    expect(resolveNotificationUrl("climate_survey_reminder", { url: "   " })).toBe("/clima");
    expect(resolveNotificationUrl("auction", { url: 42 })).toBe("/leilao");
  });

  it("nao inventa destino para tipo desconhecido", () => {
    expect(resolveNotificationUrl("tipo_inexistente", { foo: 1 })).toBeNull();
    expect(resolveNotificationUrl("tipo_inexistente")).toBeNull();
  });

  it("so aponta para rotas que existem em App.tsx", () => {
    const app = readFileSync(path.resolve(process.cwd(), "src/App.tsx"), "utf8");
    const rotas = Object.values(ROTA_POR_TIPO).map((rota) => rota.split("?")[0]);
    expect(rotas.length).toBeGreaterThan(0);
    const ausentes = rotas.filter((rota) => !app.includes(`path="${rota}"`));
    expect(ausentes).toEqual([]);
  });
});
describe("resolveNotificationUrl: destino nao confiavel em data", () => {
  // `data` e' jsonb gravado por trigger/edge function; conforme a RLS de
  // `notifications`, nao necessariamente so' pelo servidor. Antes destes casos
  // o valor ia direto para window.open em aba nova.
  const EXTERNOS = [
    "https://evil.com",
    "http://evil.com/premio",
    "//evil.com",
    "https://evil.com@task-gifts-v2.vercel.app/",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "/\\evil.com",
    "/campanhas\nhttps://evil.com",
  ];

  it.each(EXTERNOS)("recusa %s em data.url e cai no mapa por tipo", (url) => {
    // `challenge` existe em ROTA_POR_TIPO: provar que o fallback entra em acao
    // e o clique continua levando a algum lugar do app.
    expect(resolveNotificationUrl("challenge", { url })).toBe("/");
  });

  it.each(EXTERNOS)("recusa %s em data.deep_link", (deep_link) => {
    expect(resolveNotificationUrl("challenge", { deep_link })).toBe("/");
  });

  it("recusa destino externo e devolve null quando o tipo nao tem rota", () => {
    expect(resolveNotificationUrl("tipo_sem_rota", { url: "https://evil.com" })).toBeNull();
  });

  it("nao devolve nada que comece com esquema ou barra dupla", () => {
    for (const tipo of ["challenge", "tipo_sem_rota"]) {
      for (const url of EXTERNOS) {
        const destino = resolveNotificationUrl(tipo, { url });
        if (destino === null) continue;
        expect(destino.startsWith("/")).toBe(true);
        expect(destino.startsWith("//")).toBe(false);
        expect(/^[a-z]+:/i.test(destino)).toBe(false);
      }
    }
  });

  it("continua aceitando o caminho interno que as migrations gravam", () => {
    expect(resolveNotificationUrl("campaign_progress", { url: "/campanhas/abc-123" })).toBe(
      "/campanhas/abc-123",
    );
    expect(resolveNotificationUrl("info", { url: "/admin/executive-report?report=7" })).toBe(
      "/admin/executive-report?report=7",
    );
  });
});

describe("NotificationCenter nao abre mais aba externa", () => {
  it("nao ha window.open no clique da notificacao", () => {
    const fonte = readFileSync(
      path.resolve(__dirname, "../components/NotificationCenter.tsx"),
      "utf8",
    );
    expect(fonte).not.toContain("window.open");
  });
});
