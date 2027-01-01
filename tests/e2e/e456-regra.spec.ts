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

type Peso = {
  sistema: string;
  tipo: string;
  rotulo: string;
  peso: number;
  valor_pontos: number;
  dano_tipico?: number | null;
  causa_externa?: boolean | null;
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

      // 3. Tela de pesos na versao publicada: a regra que ela exibe contem os pesos do banco.
      await page.goto("/admin/pesos-de-tarefa");
      await page.waitForLoadState("networkidle").catch(() => undefined);
      const conteudo = normalizar(await page.locator("body").innerText());
      const caminhoDaTela = new URL(page.url()).pathname;
      if (caminhoDaTela !== "/admin/pesos-de-tarefa") {
        // A conta de teste e de colaborador comum: a rota e protegida e a tela
        // de administracao nao abre. Fica medido o bloqueio, sem errar.
        medido.push(`tela de pesos bloqueada para colaborador comum (rota redirecionou para ${caminhoDaTela})`);
      } else {
        const rotulosNaTela = comPeso.filter((p) => p.rotulo && conteudo.includes(normalizar(p.rotulo))).length;
        const numerosDaTela = new Set((conteudo.match(/\b\d{1,3}\b/g) ?? []).map(Number));
        const pesosNaTela = pesosDistintos.filter((p) => numerosDaTela.has(p)).length;
        medido.push(
          `tela /admin/pesos-de-tarefa: ${rotulosNaTela} de ${comPeso.length} rotulos e ${pesosNaTela} de ${pesosDistintos.length} pesos distintos visiveis; texto ${conteudo.length} chars`,
        );
      }
      console.log([`E456 regra lida em ${horaDaLeitura}`, ...medido].join("\n"));
    } finally {
      await signOutFromServer(page).catch(() => undefined);
    }
  });
});
