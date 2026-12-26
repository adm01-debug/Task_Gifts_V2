import { describe, it, expect } from "vitest";

import { navCategories, itensDoMenuMais } from "@/components/sidebar/menus";
import { routeManifest } from "@/lib/routes";

/**
 * Duas telas prontas e sem nenhuma porta de entrada.
 *
 * `/minhas-missoes` e `/minhas-tarefas` existiam só como rota (`App.tsx`), lazy
 * import, mapa de chunks e manifesto. Nenhum `<Link to>`, nenhum `navigate`,
 * nenhum item de menu: não estavam em `navCategories` nem em `itensDoMenuMais`,
 * e o manifesto não as marca como `bottomNav`. Quem recebia uma quest atribuída
 * pelo gestor, ou uma tarefa com prazo e penalidade de XP, só chegava lá pela
 * busca global ou sabendo a URL.
 *
 * Este teste trava a porta de entrada: se alguém tirar o item do menu, a tela
 * volta a ficar inalcançável e o teste quebra.
 */

const caminhosDoMenuLateral = navCategories.flatMap((categoria) =>
  categoria.items.map((item) => item.path),
);
const caminhosDoMenuMais = itensDoMenuMais.map((item) => item.path);

describe.each(["/minhas-missoes", "/minhas-tarefas"])("%s tem entrada na interface", (caminho) => {
  it("está no menu lateral", () => {
    expect(caminhosDoMenuLateral).toContain(caminho);
  });

  it('está no menu "Mais" do celular', () => {
    // No celular o menu lateral não aparece; sem isto a tela seguiria
    // inalcançável justamente para quem mais usa o app pelo telefone.
    expect(caminhosDoMenuMais).toContain(caminho);
  });

  it("o item do menu usa o rótulo e o ícone do manifesto", () => {
    const noManifesto = routeManifest[caminho];
    expect(noManifesto).toBeDefined();

    const item = navCategories
      .flatMap((categoria) => categoria.items)
      .find((candidato) => candidato.path === caminho);
    expect(item).toBeDefined();
    expect(item?.icon).toBe(noManifesto.icon);
    expect(item?.label).toBe(noManifesto.shortLabel ?? noManifesto.label);
  });
});
