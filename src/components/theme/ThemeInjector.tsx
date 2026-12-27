import { useEffect } from "react";
import { useUrlDoArquivo } from "@/hooks/useArquivoDaOrganizacao";
import { useOrganization } from "@/hooks/useOrganization";
import { definirMarcaApp } from "@/lib/routes";
import { hexToHslString } from "@/utils/colorContrast";

function apply(varName: string, value: string | null) {
  if (!value) {
    document.documentElement.style.removeProperty(varName);
    return;
  }
  const hsl = value.startsWith("#") ? hexToHslString(value) : value;
  if (hsl) document.documentElement.style.setProperty(varName, hsl);
}

export function ThemeInjector() {
  const { data: org } = useOrganization();
  // `favicon_url` guarda o caminho no bucket privado: precisa assinar (etapa 34).
  const favicon = useUrlDoArquivo(org?.favicon_url);

  useEffect(() => {
    if (!org) return;
    // Marca branca: o mesmo sufixo do titulo da aba de todas as telas.
    definirMarcaApp(org.name);
    apply("--primary", org.primary_color);
    apply("--secondary", org.secondary_color);
    apply("--accent", org.accent_color);

    if (favicon) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = favicon;
    }
    // O título por rota é do SEOHead/useSEO. Sobrescrever aqui com o nome da
    // organização apagava o título de TODAS as páginas (a aba só dizia o nome
    // da empresa, sem indicar a tela). A marca branca fica no favicon e na UI.
  }, [org, favicon]);

  return null;
}