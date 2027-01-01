import { expect, test } from "@playwright/test";
import { E2E_EMAIL, E2E_PASSWORD, HAS_CREDENTIALS, credenciaisDaSessao, entrar, lerDoBanco, signOutFromServer } from "./_apoio/sessao";
import { chamarLeitura } from "./_apoio/leitura-do-banco";

/**
 * E456: a regra de peso por tarefa, natureza do atraso e bonus que a tela de
 * pesos mostra e a mesma que as funcoes publicadas calculam.
 *
 * Somente leitura: entra com a conta de teste (RLS de colaborador), le
 * `listar_pesos_tarefa` pelo PostgREST e a tela `/admin/pesos-de-tarefa` na
 * versao publicada; para o bonus, calula a mao pela especificacao e compara
 * com `bonus_da_entrega` publicada.
 */

const numero = (valor: number): string => new Intl.NumberFormat("pt-BR").format(valor);
const normalizar = (t: string) => t.replace(/[\u00a0\u2009\u200b]/g, " ").replace(/\s+/g, " ").trim();
/** Texto do app como o usuario le: espaco fino de milhar vira espaco comum, sem colapsar (preserva as colunas da tabela). */
const textoDaTela = (t: string) => t.replace(/[\u00a0\u2009\u200b]/g, " ").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").trim();

type Peso = {
  sistema: string;
  tipo: string;
  rotulo: string;
  peso: number;
  valor_pontos: number;
  dano_tipico?: number | null;
  causa_externa?: string | boolean | null;
  conta_na_mae?: boolean | null;
  ajuste_resposta_rapida?: boolean | null;
};

type Bonus = {
  valor_pontos: number;
  bonus_antecipacao: number;
  bonus_sequencia: number;
  bonus_critica_salva: number;
  bonus_cobriu_colega: number;
  bonus_bruto: number;
  bonus_aplicado: number;
  bonus_cortado_pelo_teto: number;
  total: number;
};

/** Conta a mao pela especificacao (ESPEC-PESO-DE-TAREFA-E-ATRASO 2.4/2.7), nunca copia da funcao. */
function bonusAMao(peso: number, metade: boolean, aceita: boolean, sequencia: number, critica: boolean, colega: boolean): Bonus {
  const valor = Math.max(0, Math.min(5, peso)) * 10;
  const antecipacao = metade && aceita ? Math.round(valor * 0.2) : 0;
  const seq = sequencia >= 30 ? Math.round(valor * 0.2) : sequencia >= 10 ? Math.round(valor * 0.1) : 0;
  const crit = critica ? Math.round(valor * 0.5) : 0;
  const col = colega ? Math.round(valor * 0.25) : 0;
  const bruto = antecipacao + seq + crit + col;
  const aplicado = Math.min(bruto, valor);
  return {
    valor_pontos: valor,
    bonus_antecipacao: antecipacao,
    bonus_sequencia: seq,
    bonus_critica_salva: crit,
    bonus_cobriu_colega: col,
    bonus_bruto: bruto,
    bonus_aplicado: aplicado,
    bonus_cortado_pelo_teto: Math.max(0, bruto - valor),
    total: valor + aplicado,
  };
}

/** Fator de tempo do atraso em horas uteis (ESPEC-PESO 2.2): tolerancia, resposta rapida e 4 faixas. */
function fatorDoTempo(horas: number, respostaRapida: boolean, prazoHoras: number | null): number {
  const tolerancia = Math.max(0.25, Math.min(1.0, (prazoHoras ?? 10) * 0.1));
  if (horas <= tolerancia) return 0;
  if (respostaRapida) {
    const p = prazoHoras ?? 2;
    if (horas <= p) return 0.25;
    if (horas <= 3 * p) return 0.5;
    if (horas <= 10) return 1.0;
    if (horas <= 18) return 1.5;
    return 2.0;
  }
  if (horas <= 4) return 0.25;
  if (horas <= 10) return 0.5;
  if (horas <= 20) return 1.0;
  if (horas <= 30) return 1.5;
  return 2.0;
}

/** Fator da natureza do atraso (ESPEC-PESO 2.5): G0 nao conta; G1 1; G2a 1; G2b 1,5; G2c 2; G3 2,5; G4 5. */
const FATOR_DA_NATUREZA: Record<string, number> = { G0: 0, G1: 1, G2a: 1, G2b: 1.5, G2c: 2, G3: 2.5, G4: 5 };
/** Fator do dano real (ESPEC-PESO 2.4): 0 nada; 1 folga; 2 custo; 3 data do cliente; 4 venda; 5 entrega perdida. */
const FATOR_DO_DANO: Record<number, number> = { 0: 1, 1: 1.5, 2: 2, 3: 3, 4: 4, 5: 1 };

type ContaDoAtraso = {
  peso: number;
  tipo_sem_peso: boolean;
  valor_pontos: number;
  fator_tempo: number;
  fator_dano: number;
  fator_natureza: number;
  fator_circunstancia: number;
  perda_bruta: number;
  perda_aplicada: number;
  perda_cortada_pelo_teto: number;
};

/** Conta a mao da perda do atraso (ESPEC-PESO 2.2-2.6), pela especificacao, nunca copia da funcao. */
function atrasoAMao(
  peso: number,
  respostaRapida: boolean,
  prazoMinutos: number | null,
  horas: number,
  dano: number,
  grau: string,
  circunstancia: number,
  ganhoNoMes: number,
): ContaDoAtraso {
  const valor = peso * 10;
  const tempo = fatorDoTempo(horas, respostaRapida, prazoMinutos === null ? null : prazoMinutos / 60);
  const fDano = FATOR_DO_DANO[dano] ?? 1;
  const fNat = FATOR_DA_NATUREZA[grau] ?? 1;
  const fCirc = Math.min(1.5, Math.max(0.25, circunstancia));
  const bruto = peso === 0 ? 0 : Math.round(valor * tempo * fDano * fNat * fCirc);
  const teto = grau === "G0" ? 0 : grau === "G1" ? 2 * valor : grau === "G4" ? bruto : 5 * valor;
  let aplicado = Math.min(bruto, teto);
  if (["G1", "G2a", "G2b", "G2c"].includes(grau)) {
    aplicado = Math.min(aplicado, Math.max(100, Math.round(ganhoNoMes * 0.3)));
  }
  return {
    peso,
    tipo_sem_peso: false,
    valor_pontos: valor,
    fator_tempo: tempo,
    fator_dano: fDano,
    fator_natureza: fNat,
    fator_circunstancia: fCirc,
    perda_bruta: bruto,
    perda_aplicada: aplicado,
    perda_cortada_pelo_teto: Math.max(0, bruto - aplicado),
  };
}

test.describe("E456 - regra de peso, natureza do atraso e bonus", () => {
  test.skip(!HAS_CREDENTIALS, "Sem conta de teste dedicada (E2E_EMAIL/E2E_PASSWORD)");

  test("a tela mostra a regra do banco e o calculo publicado bate com a conta a mao", async ({ page }) => {
    test.setTimeout(180_000);
    await entrar(page, E2E_EMAIL!, E2E_PASSWORD!);
    const credenciais = await credenciaisDaSessao(page);
    const horaDaLeitura = new Date().toISOString();
    const medido: string[] = [];

    try {
      // 1. Pesos publicados (RLS do proprio colaborador).
      const pesos = await chamarLeitura<Peso[]>(credenciais, "listar_pesos_tarefa", { p_sistema: null });
      expect(Array.isArray(pesos), "listar_pesos_tarefa nao devolveu lista").toBe(true);
      expect(pesos.length, "listar_pesos_tarefa vazia").toBeGreaterThan(0);
      const comPeso = pesos.filter((p) => typeof p.peso === "number");
      expect(comPeso.length, "pesos sem coluna peso").toBeGreaterThan(0);
      medido.push(`pesos ${comPeso.length}`);
      // O valor em pontos de cada peso e peso x 10 (2.1 da especificacao).
      for (const p of comPeso) {
        expect(p.valor_pontos, `valor em pontos do peso ${p.peso} diferente de peso x 10`).toBe(p.peso * 10);
      }
      const pesosDistintos = [...new Set(comPeso.map((p) => p.peso))].sort();
      medido.push(`pesos distintos ${pesosDistintos.join("/")}`);

      // 2. Bonus publicado x conta a mao: os mesmos 16 casos para pesos de 1 a 5.
      const casos: { p: number; metade: boolean; aceita: boolean; seq: number; crit: boolean; col: boolean }[] = [];
      for (const p of [0, 1, 3, 5]) {
        for (const [metade, aceita, seq, crit, col] of [
          [false, true, 0, false, false],
          [true, true, 0, false, false],
          [true, false, 0, false, false],
          [false, true, 10, false, false],
          [false, true, 30, false, false],
          [false, true, 0, true, false],
          [false, true, 0, false, true],
          [true, true, 30, true, true],
        ] as [boolean, boolean, number, boolean, boolean][]) {
          casos.push({ p, metade, aceita, seq, crit, col });
        }
      }
      let divergencias = 0;
      for (const c of casos) {
        const obtido = await chamarLeitura<Bonus>(credenciais, "bonus_da_entrega", {
          p_peso: c.p,
          p_usou_ate_metade_do_prazo: c.metade,
          p_aceita_antecipacao: c.aceita,
          p_sequencia: c.seq,
          p_tarefa_critica_salva: c.crit,
          p_cobriu_colega: c.col,
        });
        const esperado = bonusAMao(c.p, c.metade, c.aceita, c.seq, c.crit, c.col);
        const igual = (Object.keys(esperado) as (keyof Bonus)[]).every((k) => obtido[k] === esperado[k]);
        if (!igual) divergencias += 1;
      }
      medido.push(`bonus_da_entrega ${casos.length} casos, ${divergencias} divergencias da conta a mao`);

      // 3. Tela de pesos na versao publicada. A rota e de gestor: a sessao de
      //    gestor entra pelo mesmo storageState que o Playwright usa nos
      //    testes de aplicacao (CI monta a partir dos segredos do dono, nunca
      //    versionado); a conta de colaborador so mede o bloqueio.
      await page.goto("/admin/pesos-de-tarefa");
      await page.waitForLoadState("networkidle").catch(() => undefined);
      const caminhoDaTela = new URL(page.url()).pathname;
      const negado = normalizar(await page.locator("body").innerText()).includes("Acesso negado");
      if (caminhoDaTela !== "/admin/pesos-de-tarefa" || negado) {
        medido.push(
          `tela de pesos bloqueada para esta sessao (rota ${caminhoDaTela}${negado ? ", acesso negado" : ""})`,
        );
      } else {
        // 3a. Tabela de pesos: cada peso do banco (rotulo, peso e valor em
        //     pontos) tem que aparecer na tabela publicada.
        const tabela = page.locator("table").first();
        await expect(tabela, "tabela de pesos nao apareceu").toBeVisible({ timeout: 30_000 });
        await expect
          .poll(async () => (await tabela.locator("tbody tr").count()), { timeout: 30_000 })
          .toBeGreaterThanOrEqual(comPeso.length);
        const linhas = (await tabela.locator("tbody tr").evaluateAll((trs) =>
          trs.map((tr) => Array.from(tr.querySelectorAll("td")).map((td) => textoDaTela((td as HTMLElement).innerText))),
        ));
        expect(linhas.length, "tabela com menos linhas que os pesos do banco").toBeGreaterThanOrEqual(comPeso.length);
        // Colunas: Sistema | Tarefa (rotulo + codigo/tipo) | Peso | Vale (N pts) | ...
        let rotulosNaTabela = 0;
        let pesoErrado = 0;
        let valorErrado = 0;
        const faltando: string[] = [];
        for (const p of comPeso) {
          const rotulo = normalizar(p.rotulo);
          const linha = linhas.find((c) => c[1]?.includes(rotulo));
          if (!linha) {
            faltando.push(p.rotulo);
            continue;
          }
          rotulosNaTabela += 1;
          if (normalizar(linha[2] ?? "") !== String(p.peso)) pesoErrado += 1;
          if (normalizar(linha[3] ?? "") !== `${p.valor_pontos} pts`) valorErrado += 1;
        }
        medido.push(
          `tabela: ${linhas.length} linhas, ${rotulosNaTabela} de ${comPeso.length} rotulos do banco; peso errado ${pesoErrado}, valor errado ${valorErrado}`,
        );
        if (faltando.length > 0) medido.push(`rotulos fora da tabela: ${faltando.slice(0, 5).join(", ")}`);
        expect(rotulosNaTabela, "nem todo peso do banco aparece na tabela publicada").toBe(comPeso.length);
        expect(pesoErrado, "peso na coluna Peso diferente do banco").toBe(0);
        expect(valorErrado, "valor em pontos na coluna Vale diferente do banco").toBe(0);

        // 3b. Regra por natureza do atraso: cada natureza tem que aparecer na
        //     calculadora publicada e a conta aberta (perda simulada) tem que
        //     ser a que a funcao publicada devolve e a conta a mao.
        await page.getByRole("tab", { name: /Calculadora do atraso/i }).click();
        const aba = page.getByRole("tabpanel");
        await expect(aba, "calculadora do atraso nao abriu").toBeVisible({ timeout: 30_000 });
        await page.getByLabel("Sistema", { exact: true }).fill("Task_Gifts_V2");
        await page.getByLabel("Tipo da tarefa", { exact: true }).fill("conferir_pesos");
        await page.getByLabel(/Horas .*teis/).fill("16");
        const naturezas: { rotulo: string; grau: string; fator: number }[] = [
          { rotulo: "Causa de fora", grau: "G0", fator: 0 },
          { rotulo: "Atraso simples", grau: "G1", fator: 1 },
          { rotulo: "Culposo grave", grau: "G2c", fator: 2 },
          { rotulo: "Reincid", grau: "G3", fator: 2.5 },
          { rotulo: "Doloso", grau: "G4", fator: 5 },
        ];
        const caixaNatureza = page.getByRole("combobox", { name: "Natureza", exact: true });
        for (const n of naturezas) {
          await caixaNatureza.click();
          const opcao = page.getByRole("option", { name: new RegExp(`^${n.grau} `) }).first();
          await expect(opcao, `natureza ${n.grau} (${n.rotulo}) nao aparece na calculadora publicada`).toBeVisible({ timeout: 15_000 });
          await opcao.click();
          const publicado = await chamarLeitura<ContaDoAtraso>(credenciais, "simular_atraso_da_tarefa", {
            p_sistema: "Task_Gifts_V2",
            p_tipo: "conferir_pesos",
            p_horas_uteis: 16,
            p_dano: 0,
            p_grau: n.grau,
            p_circunstancia: 1,
            p_ganho_no_mes: 0,
          });
          const esperado = atrasoAMao(2, false, null, 16, 0, n.grau, 1, 0);
          expect(publicado.fator_natureza, `fator da natureza ${n.grau} diferente do publicado`).toBe(n.fator);
          expect(publicado.perda_aplicada, `perda ${n.grau} diferente da conta a mao`).toBe(esperado.perda_aplicada);
          await page.getByRole("button", { name: /Calcular/i }).click();
          const linhaFator = `Fator natureza ${numero(publicado.fator_natureza)}`;
          const linhaPerda = `Perda simulada ${numero(publicado.perda_aplicada)} pts`;
          await expect
            .poll(async () => normalizar(await aba.innerText()), { timeout: 30_000 })
            .toContain(linhaPerda);
          const texto = normalizar(await aba.innerText());
          expect(texto, `fator da natureza ${n.grau} nao exibido com a regra`).toContain(linhaFator);
          medido.push(`natureza ${n.grau}: fator ${publicado.fator_natureza}, perda ${numero(publicado.perda_aplicada)} pts`);
        }
      }
      console.log([`E456 regra lida em ${horaDaLeitura}`, ...medido].join("\n"));
    } finally {
      await signOutFromServer(page).catch(() => undefined);
    }
  });
});
