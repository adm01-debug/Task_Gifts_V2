import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { translations } from "@/i18n/translations";
import { traduzirCategoriaDoMenu, traduzirRotuloDoMenu } from "@/i18n/rotasDoMenu";
import { categoriasDoMenu, itensDoMenuMaisPara } from "@/components/sidebar/menus";
import { I18nProvider } from "@/hooks/useI18n";
import { LanguageSelector } from "@/components/LanguageSelector";
import { useI18n } from "@/hooks/useI18n";

const colaborador = { isAdmin: false, isManager: false };

describe("Traducao do menu (etapa 165)", () => {
  it("troca para en-US os rotulos de Sidebar, Painel e Loja", () => {
    const en = translations["en-US"];
    const categorias = categoriasDoMenu(colaborador, { t: en, locale: "en-US" });
    const rotulos = categorias.flatMap((c) => c.items.map((i) => i.label));

    expect(rotulos).toContain("Dashboard"); // "/" era "Painel"
    expect(rotulos).toContain("Shop"); // "/loja" era "Loja"
    expect(categorias.map((c) => c.title)).toContain("My progress");
    // nenhum item ficou com o rotulo portugues de uma rota que tem chave
    expect(rotulos).not.toContain("Painel");
    expect(rotulos).not.toContain("Loja");
  });

  it("es-ES traduz e mantem a mesma quantidade de itens", () => {
    const semTraducao = categoriasDoMenu(colaborador).flatMap((c) => c.items);
    const es = categoriasDoMenu(colaborador, { t: translations["es-ES"], locale: "es-ES" }).flatMap((c) => c.items);
    expect(es.length).toBe(semTraducao.length);
    expect(es.map((i) => i.label)).toContain("Tienda");
  });

  it("rota sem chave no dicionario mantem o rotulo do manifesto", () => {
    const pt = translations["pt-BR"];
    expect(traduzirRotuloDoMenu("/raspadinha", "Raspadinha", pt, "en-US")).toBe("Raspadinha");
    expect(traduzirCategoriaDoMenu("Categoria nova", pt, "en-US")).toBe("Categoria nova");
  });

  it("barra 'Mais' do celular tambem traduz", () => {
    const rotulos = itensDoMenuMaisPara(colaborador, { t: translations["en-US"], locale: "en-US" }).map((i) => i.label);
    expect(rotulos).toContain("Statistics");
    expect(rotulos).toContain("Profile");
  });

  it("sem dicionario devolve os rotulos em portugues (comportamento antigo)", () => {
    const rotulos = categoriasDoMenu(colaborador).flatMap((c) => c.items.map((i) => i.label));
    expect(rotulos).toContain("Dashboard");
  });

  it("pt-BR mantem exatamente o texto do manifesto (zero regressao visual)", () => {
    const pt = categoriasDoMenu(colaborador, { t: translations["pt-BR"], locale: "pt-BR" });
    const semTraducao = categoriasDoMenu(colaborador);
    expect(pt).toEqual(semTraducao);
    // "Painel admin" e o rotulo revisado do manifesto; o dicionario diz "Administracao"
    const admin = pt.flatMap((c) => c.items).find((i) => i.path === "/admin");
    expect(admin?.label).toBe(semTraducao.flatMap((c) => c.items).find((i) => i.path === "/admin")?.label);
  });
});

describe("Seletor de idioma propaga pelo contexto (etapa 165)", () => {
  function Sonda() {
    const { locale, t } = useI18n();
    return <span data-testid="sonda">{`${locale}:${t.navigation.shop}`}</span>;
  }

  it("usa o locale do provider, nao um estado isolado", () => {
    function Ponte() {
      const valor = useI18n();
      return (
        <I18nProvider value={valor}>
          <LanguageSelector compact={false} />
          <Sonda />
        </I18nProvider>
      );
    }
    render(<Ponte />);
    // Sem interacao: o que importa e nao lancar "must be used within an
    // I18nProvider", que era o que acontecia com useI18nContext fora de contexto.
    expect(screen.getByTestId("sonda").textContent).toMatch(/^pt-BR:/);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });
});
