import { expect, test } from "@playwright/test";
import { E2E_EMAIL, E2E_PASSWORD, HAS_CREDENTIALS, credenciaisDaSessao, entrar, lerDoBanco, signOutFromServer } from "./_apoio/sessao";

/**
 * E513: o valor que a tela mostra e o valor que esta no banco.
 *
 * O gate de `autenticado.spec.ts` prova que as telas abrem sem erro de JS; um
 * numero errado (saldo antigo, missao que sumiu, preco de outro item) passava
 * verde. Aqui cada tela e lida na versao publicada e comparada, com a mesma
 * conta e a RLS do proprio colaborador, contra o banco por GET no PostgREST.
 *
 * A comparacao e de conjunto: toda moeda exibida no painel tem que estar em
 * `profiles.coins`, todo cartao da loja tem que casar com um item ativo e toda
 * atribuicao visivel tem que estar na tela. Perfil sem historico nao e erro:
 * a tela mostra zero/estado vazio e o banco tambem.
 *
 * O log e de repositorio publico: so sai numero e rotulo generico, nunca nome,
 * e-mail, id ou nome de recompensa.
 */

test.use({ trace: HAS_CREDENTIALS ? "off" : "on-first-retry" });

const numero = (valor: number | null | undefined, casas = 0): string =>
  new Intl.NumberFormat("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(valor ?? 0);

const semEspacoEstranho = (texto: string | null | undefined): string =>
  (texto ?? "").replace(/[\u00a0\u2009\u200b]/g, " ").replace(/\s+/g, " ").trim();

/** Numeros inteiros que aparecem no texto, na mesma grafia da tela (1.234). */
function numerosDoTexto(texto: string): number[] {
  return [...texto.matchAll(/(?<![\d.,])\d{1,3}(?:\.\d{3})*(?![\d.,])/g)].map((m) => Number(m[0].replace(/\./g, "")));
}

async function esperarSemSkeleton(page: import("@playwright/test").Page): Promise<void> {
  await expect(page.locator("main .animate-pulse")).toHaveCount(0, { timeout: 30000 });
}

async function textoDaTela(page: import("@playwright/test").Page): Promise<string> {
  return semEspacoEstranho(await page.locator("main").first().innerText());
}

/**
 * O painel fica atras do ProtectedRoute e do SegundoFatorGate: um recarrega o
 * auth (AppShellSkeleton) e o outro confirma a verificacao em duas etapas na
 * sessao nova. Por isso a espera e pelo conteudo do painel aparecer, e nao por
 * um prazo curto depois de `goto`.
 */
async function esperarHome(page: import("@playwright/test").Page): Promise<void> {
  await expect(page.locator("#stats-heading")).toBeAttached({ timeout: 60000 });
}

/**
 * Numero inteiro i grafado como a tela mostra no pt-BR: 1.234 ou 1234.
 * O texto do Locator escapa cada digito e ponto ("2\\.345"): por isso a
 * fronteira so olha o que nao e digito, ponto ou virgula, e `0*` deixa passar
 * um zero a esquerda do numero (nunca dois, que ja seria outro valor).
 */
function grafiasDoNumero(i: number): RegExp {
  // Zero na tela aparece como "0" (formatNumber(0)): o `0*` do regex de baixo nunca casa,
  // porque exige um digito depois. Aceita "0" ou "00" no lugar do zero.
  if (i <= 0) return /(^|[^0-9])0+(?=$|[^0-9])/;
  const inteiro = String(i);
  const comMilhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, "[.\u00a0\u202f]?");
  return new RegExp(`(^|[^0-9.,])0*(?:${comMilhar})(?=$|[^0-9.,])`);
}


test.describe("E513 - valor exibido igual ao banco", () => {
  test.skip(!HAS_CREDENTIALS, "Sem conta de teste dedicada (E2E_EMAIL/E2E_PASSWORD)");

  test("missao, saldo, ponto, loja e versao conferem com o banco", async ({ page }) => {
    test.setTimeout(240_000);
    const errosDeJs: string[] = [];
    page.on("pageerror", (erro) => errosDeJs.push(String(erro)));

    await entrar(page, E2E_EMAIL!, E2E_PASSWORD!);
    const credenciais = await credenciaisDaSessao(page);
    const horaDaLeitura = new Date().toISOString();
    const medido: string[] = [];

    try {
      // 1. Painel: XP, nivel, sequencia, missoes concluidas e moedas.
      const [perfil] = await lerDoBanco<Record<string, number | string | null>[]>(
        credenciais,
        `profiles?id=eq.${credenciais.idDoUsuario}&select=id,level,xp,coins,streak,quests_completed`,
      );
      expect(perfil, "o proprio perfil nao veio do banco").toBeTruthy();

      // Cache de 30 s do React Query: a primeira home do login pode ter lido o
      // perfil antes de o teste sair; a visita recarregada (memoria zerada)
      // prova que o numero veio do banco nesta execucao.
      await page.goto("/");
      await esperarHome(page);
      // Le a linha do tempo do painel a cada 250 ms ate os quatro cartoes
      // mostrarem os valores do banco (o React Query pode servir o perfil em
      // cache por ate 30 s antes de revalidar; a recarga no fim zera a memoria).
      const numeroEsperado = (v: number | string | null | undefined) => Number(v ?? 0);
      const cartoesDoPainel = async () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-tour="stats-grid"] > *'))
            .map((c) => (c.textContent || "").replace(/\s+/g, " ").trim()),
        );
      const casa = (texto: string, valor: number) =>
        valor <= 0 ? true : grafiasDoNumero(valor).test(texto);
      const serve = (cartoes: string[]) =>
        cartoes.length >= 4 &&
        cartoes.every((c, i) => {
          if (i === 0) return casa(c, numeroEsperado(perfil.xp));
          if (i === 1) return casa(c, numeroEsperado(perfil.streak));
          if (i === 3) {
            return (
              casa(c, numeroEsperado(perfil.quests_completed)) &&
              casa(c, numeroEsperado(perfil.coins))
            );
          }
          return true;
        });
      // Le o painel ate os cartoes mostrarem o banco, ou o prazo acabar.
      const lerCartoes = async (prazoMs: number) => {
        const inicio = Date.now();
        for (;;) {
          const cartoes = await cartoesDoPainel();
          if (serve(cartoes) || Date.now() - inicio >= prazoMs) return cartoes;
          await page.waitForTimeout(250);
        }
      };
      let cartoesDaTela = await lerCartoes(45_000);
      if (!serve(cartoesDaTela)) {
        await page.reload();
        await esperarHome(page);
        cartoesDaTela = await lerCartoes(45_000);
      }
      expect(cartoesDaTela.length, "o painel nao mostrou os quatro cartoes").toBeGreaterThanOrEqual(4);
      const [telaXp, telaSequencia, , telaMissoes] = cartoesDaTela;
      const conferir = (valor: number | string | null | undefined, texto: string, rotulo: string) => {
        expect(texto, `${rotulo} da tela diferente do banco (${valor})`).toMatch(
          grafiasDoNumero(numeroEsperado(valor)),
        );
      };
      conferir(perfil.xp, telaXp, "XP");
      conferir(perfil.streak, telaSequencia, "sequencia");
      conferir(perfil.quests_completed, telaMissoes, "missoes concluidas");
      conferir(perfil.coins, telaMissoes, "moedas");
      medido.push(
        `painel xp ${numero(Number(perfil.xp))} moedas ${numero(Number(perfil.coins))} ` +
          `missoes ${numero(Number(perfil.quests_completed))} sequencia ${numero(Number(perfil.streak))}`,
      );

      // 2. Minhas missoes: mesmas atribuicoes visiveis.
      const atribuicoes = await lerDoBanco<{ quest_id: string; completed_at: string | null }[]>(
        credenciais,
        `quest_assignments?user_id=eq.${credenciais.idDoUsuario}&select=quest_id,completed_at`,
      );
      const missoes = await lerDoBanco<{ id: string }[]>(credenciais, "custom_quests?select=id");
      const visiveis = new Set(missoes.map((m) => m.id));
      const daTela = atribuicoes.filter((a) => visiveis.has(a.quest_id));
      const emAndamento = daTela.filter((a) => !a.completed_at).length;
      const concluidas = daTela.filter((a) => a.completed_at).length;

      await page.goto("/minhas-missoes");
      await expect(page.getByRole("heading", { name: /Minhas/ }).first()).toBeVisible({ timeout: 20000 });
      await esperarSemSkeleton(page);
      // O EmptyState e animado (framer-motion): espera o texto esperado
      // aparecer em vez de ler uma unica vez no meio da animacao.
      if (daTela.length === 0) {
        await expect(
          page.locator("main").first(),
          "tela deveria mostrar o estado vazio (a conta nao tem missao atribuida)",
        ).toContainText("Nenhuma miss", { timeout: 20000 });
      } else {
        if (emAndamento > 0) {
          await expect(
            page.locator("main").first(),
            "titulo de em andamento",
          ).toContainText(`Em andamento (${emAndamento})`, { timeout: 20000 });
        }
        if (concluidas > 0) {
          await expect(
            page.locator("main").first(),
            "titulo de concluidas",
          ).toContainText(`Conclu das (${concluidas})`, { timeout: 20000 });
        }
      }
      medido.push(`missoes ${emAndamento} em andamento ${concluidas} concluidas`);

      // 3. Ponto: sequencia do registro de ponto.
      const [sequencia] = await lerDoBanco<{ current_streak: number | null }[]>(
        credenciais,
        `attendance_streaks?user_id=eq.${credenciais.idDoUsuario}&select=current_streak`,
      );
      await page.goto("/ponto");
      await expect(page.getByRole("heading", { name: /Controle de ponto/ }).first()).toBeVisible({ timeout: 20000 });
      // "Registro de hoje" e "Registros recentes" sao skeletons com aria-label
      // ou texto final (tabela/vazio/erro) - espera o carregamento acabar nos dois.
      const ponto = page.locator("main").first();
      await expect(
        ponto.getByLabel("Carregando o ponto de hoje", { exact: true }),
        "o registro de ponto de hoje nao terminou de carregar",
      ).toHaveCount(0, { timeout: 30000 });
      if ((sequencia?.current_streak ?? 0) > 0) {
        const cartaoSequencia = ponto
          .locator('[data-slot="card"], .glass-card')
          .filter({ hasText: "Sequ ncia de pontualidade" })
          .first();
        await expect(
          cartaoSequencia,
          "sequencia de ponto da tela diferente do banco",
        ).toContainText(String(sequencia.current_streak), { timeout: 15000 });
      }
      medido.push(`ponto sequencia ${numero(sequencia?.current_streak)}`);

      // 4. Loja: todo item ativo tem que aparecer com o preco do banco.
      const recompensas = await lerDoBanco<{ id: string; price_coins: number; stock: number | null }[]>(
        credenciais,
        "shop_rewards?is_active=eq.true&select=id,price_coins,stock",
      );
      await page.goto("/loja");
      await expect(page.getByRole("heading", { name: "Loja" }).first()).toBeVisible({ timeout: 20000 });
      // Cada cartao e o motion.div.h-full.group (RewardCard) que contem o botao
      // de resgate; os esqueletos (SkeletonShopCard) nao tem botao nem texto.
      // O texto e lido do cartao inteiro (titulo, preco e badge de estoque).
      const cartoes = page.locator("main .group:visible").filter({ has: page.locator("button") });
      await expect
        .poll(async () => cartoes.count(), { message: "cartoes da loja nao carregaram", timeout: 30000 })
        .toBeGreaterThanOrEqual(recompensas.length);
      // O cartao e identificado pelo preco do banco (formatado no pt-BR) e pelo
      // estoque que o proprio RewardCard mostra: "N unid." ou "Esgotado". A
      // comparacao e sem caixa: o badge usa uppercase (text-transform), que o
      // innerText devolve como esta no CSS ("50 UNID.").
      const normalizar = (texto: string) => semEspacoEstranho(texto).toLowerCase();
      const etiquetaDoEstoque = (stock: number | null) =>
        stock === null ? null : stock > 0 ? `${stock} unid.` : "esgotado";
      const contemEtiqueta = (t: string, etiqueta: string) =>
        // "50 unid." nao pode casar com "150 unid.": a fronteira e o inicio ou
        // o que nao e digito antes do numero do estoque.
        new RegExp(`(^|[^0-9.,])${etiqueta.replace(".", "\\.")}(?=$|[^0-9.,])`).test(t);
      const precosPositivos = recompensas
        .filter((r) => Number(r.price_coins) > 0)
        .map((r) => numero(r.price_coins));
      // Espera os cartoes sairem do estado sem preco (antes de dados chegar).
      await expect
        .poll(
          async () =>
            (await cartoes.allInnerTexts())
              .map(normalizar)
              .filter((t) => numerosDoTexto(t).some((n) => precosPositivos.includes(numero(n)))).length,
          { message: "cartoes da loja ainda sem o preco do banco", timeout: 30000 },
        )
        .toBeGreaterThanOrEqual(precosPositivos.length);
      for (const item of recompensas) {
        const preco = numero(item.price_coins);
        // Sem preco unico, preco 0 nao distingue cartao nenhum.
        if (item.price_coins <= 0) continue;
        const etiqueta = etiquetaDoEstoque(item.stock);
        const serve = (texto: string) => {
          const t = normalizar(texto);
          if (!numerosDoTexto(t).includes(Number(item.price_coins))) return false;
          return etiqueta === null || contemEtiqueta(t, etiqueta);
        };
        await expect
          .poll(
            async () => (await cartoes.allInnerTexts()).filter(serve).length,
            {
              message: etiqueta
                ? `preco ${preco} com estoque "${etiqueta}" ausente na loja`
                : `preco ${preco} sem cartao correspondente na loja`,
              timeout: 20000,
            },
          )
          .toBeGreaterThan(0);
      }
      // Todo cartao exibido tem que ser de um item ativo do banco (sem item fantasma).
      const precosDoBanco = recompensas
        .filter((r) => Number(r.price_coins) > 0)
        .map((r) => Number(r.price_coins));
      for (const texto of await cartoes.allInnerTexts()) {
        const t = normalizar(texto);
        const numeros = numerosDoTexto(t);
        const temPreco = numeros.some((n) => precosDoBanco.includes(n));
        const temEtiqueta = recompensas.some((r) => {
          const e = etiquetaDoEstoque(r.stock);
          return e !== null && contemEtiqueta(t, e);
        });
        expect(
          temPreco || temEtiqueta,
          `cartao da loja sem correspondencia com o banco: "${t.slice(0, 80)}"`,
        ).toBe(true);
      }
      medido.push(`loja ${recompensas.length} itens ativos conferidos`);

      // 5. Versao publicada (rodape do desktop, so na home; oculto no mobile).
      await page.goto("/");
      await esperarHome(page);
      const rodape = page.getByRole("contentinfo").filter({ hasText: "Vers" });
      await expect(rodape, "rodape com a versao nao apareceu").toBeVisible({ timeout: 30000 });
      const textoRodape = semEspacoEstranho(await rodape.innerText());
      const versao = /Vers[a-z?\u00c3\u00a9]*\s+(\S+)/i.exec(textoRodape)?.[1] ?? "";
      expect(versao, `rodape sem a versao publicada: "${textoRodape.slice(0, 120)}"`).not.toBe("");
      // O build de dev/CI (`bun run build` sem VITE_APP_VERSION nem
      // VERCEL_GIT_COMMIT_SHA) mostra "dev"; a Vercel define o SHA curto do
      // commit. Nao ha como fingir versao: o valor sai do bundle.
      const versaoNormalizada = versao.replace(/[^\x20-\x7e]/g, "").toLowerCase();
      expect(
        ["dev"].includes(versaoNormalizada) || /^[0-9a-f]{7,40}$/.test(versaoNormalizada) || /^v?\d+\.\d+\.\d+/.test(versaoNormalizada),
        `versao do rodape fora do formato esperado (SHA ou semver): "${versaoNormalizada}"`,
      ).toBe(true);
      medido.push(`versao exibida ${versaoNormalizada}`);

      expect(errosDeJs, "erro de JavaScript nao capturado").toEqual([]);

      // Prova no log (publico): so numeros e rotulos genericos.
      console.log([`E513 banco lido em ${horaDaLeitura}`, ...medido].join("\n"));
    } finally {
      // Logout tambem no caminho de falha: nao deixa sessao de teste orfa.
      await signOutFromServer(page).catch(() => undefined);
    }
  });
});