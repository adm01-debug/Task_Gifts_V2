import { routeManifest } from "@/lib/routes";

function distancia(a: string, b: string): number {
  const linha = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = linha[0];
    linha[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const salvo = linha[j];
      linha[j] = Math.min(linha[j] + 1, linha[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = salvo;
    }
  }
  return linha[b.length];
}

const limparCaminho = (v: string) => v.replace(/^\/+|\/+$/g, "").toLowerCase();

/** Curto demais e qualquer link "parece": /loja aceita no maximo 1 edicao. */
const toleranciaDoCaminho = (candidato: string) => Math.max(1, Math.floor(candidato.length / 4));

/**
 * Sugere a rota existente mais parecida com a digitada, para transformar um link
 * quebrado (e-mail antigo, push, /loja-admin no lugar de /loja/admin) em caminho.
 */
export function rotaSemelhante(caminho: string): { path: string; label: string } | null {
  return rotasSemelhantes(caminho, 1)[0] ?? null;
}

/**
 * Ate `limite` rotas parecidas, da mais para a menos parecida. O 404 mostra
 * duas ou tres opcoes: o link quebrado pode nao ter um unico destino obvio.
 */
/**
 * Endereco antigo que ainda tem casa fixa, sem depender de "parecido": links
 * de e-mail, push e atalho salvo antes do rebatismo da rota. Mantém o 404
 * raro para quem clica num link velho.
 */
export const ALIASES_ANTIGOS: Record<string, string> = {
  "/loja-admin": "/loja/admin",
  "/resgates": "/loja",
};

/** Caminho para onde um endereco antigo deve ir, se houver. */
export function aliasAntigo(caminho: string): string | null {
  const limpo = caminho.replace(/\/+$/, "").toLowerCase();
  const destino = ALIASES_ANTIGOS[limpo];
  return destino && destino !== limpo ? destino : null;
}

export function rotasSemelhantes(caminho: string, limite = 3): { path: string; label: string }[] {
  const alvo = limparCaminho(caminho);
  if (!alvo) return [];
  // Link com trecho a mais (/loja/historico): a tela de cima e a melhor aposta
  // antes de qualquer semelhanca de texto, que em caminho longo nunca acerta.
  const partes = alvo.split("/").filter(Boolean);
  for (let i = partes.length - 1; i >= 1; i--) {
    const prefixo = "/" + partes.slice(0, i).join("/");
    const declarada = routeManifest[prefixo];
    if (declarada && !prefixo.includes(":")) {
      return [{ path: prefixo, label: declarada.label }];
    }
  }

  const aprovados: { path: string; label: string; score: number }[] = [];
  for (const [path, config] of Object.entries(routeManifest)) {
    // Tela de detalhe exige um id real: sugerir /trails/:id manda para um link quebrado.
    if (path === "/" || path.includes(":")) continue;
    const candidato = limparCaminho(path);
    let comparavel = candidato;
    let score: number;
    if (candidato.replace(/[-/]/g, "") === alvo.replace(/[-/]/g, "")) {
      score = 0; // /loja-admin versus /loja/admin
    } else {
      // Compara sem o parametro de detalhe: /verificar/abc -> /verificar.
      const semParametro = limparCaminho(path.replace(/\/:\w+/g, ""));
      comparavel = semParametro;
      score = distancia(alvo, semParametro);
      // /loja/historico -> /loja: sufixo digitado a mais ainda aponta para a tela certa.
      if (semParametro.includes(alvo) || alvo.includes(semParametro)) score = Math.min(score, 3);
      else if (alvo.startsWith(semParametro + "/")) score = Math.min(score, 2);
    }
    if (score <= toleranciaDoCaminho(comparavel)) aprovados.push({ path, label: config.label, score });
  }
  return aprovados
    .sort((x, y) => x.score - y.score || x.path.length - y.path.length)
    .slice(0, Math.max(1, limite))
    .map(({ path, label }) => ({ path, label }));
}
