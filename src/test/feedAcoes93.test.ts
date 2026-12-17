import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = (caminho: string) =>
  readFileSync(resolve(process.cwd(), caminho), "utf-8");

describe("Ações do feed alcançáveis no toque e no teclado (etapa 93)", () => {
  const pagina = fonte("src/pages/SocialFeed.tsx");

  it("o item do feed usa as reações persistidas, não botões decorativos", () => {
    expect(pagina).toContain("<ActivityReactions");
    expect(pagina).toContain("reacoesPorAtividade[activity.id]");
    expect(pagina).toContain("useActivityReactions(activityIds)");
  });

  it("comentar abre os comentários da atividade, com a contagem real", () => {
    expect(pagina).toContain("<ActivityComments");
    expect(pagina).toContain("onToggle={() => alternarComentarios(activity.id)}");
    expect(pagina).toContain("commentCount={comentariosPorAtividade[activity.id] || 0}");
    expect(pagina).toContain("useCommentsCounts(activityIds)");
  });

  it("não sobrou botão de curtir com estado local que não gravava nada", () => {
    expect(pagina).not.toContain("likedItems");
    expect(pagina).not.toContain("handleLike");
  });

  it("não sobrou ícone de ação sem handler (MessageCircle/Sparkles ornamentais)", () => {
    expect(pagina).not.toMatch(/<button(?![^>]*onClick)[^>]*>\s*<(MessageCircle|Sparkles)/s);
  });

  it("nenhum bloco de ação do feed depende de hover para aparecer", () => {
    // `opacity-0` sem variante de foco/toque esconde o controle de quem usa dedo ou teclado.
    const escondidos = pagina.match(/opacity-0(?![\w-])/g) ?? [];
    expect(escondidos).toHaveLength(0);
  });

  it("a barra de ações do item não ficou solta: o container do tempo continua fechado", () => {
    // o mapa de atividades precisa renderizar os dois componentes dentro do item
    const item = pagina.slice(pagina.indexOf("<ItemDoFeed"), pagina.indexOf("</ItemDoFeed>"));
    expect(item.indexOf("<ActivityReactions")).toBeGreaterThan(-1);
    expect(item.indexOf("<ActivityComments")).toBeGreaterThan(-1);
  });
});
