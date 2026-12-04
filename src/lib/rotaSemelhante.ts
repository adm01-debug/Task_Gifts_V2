import { routeConfig } from "@/components/navigation/GlobalBreadcrumbs";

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

/**
 * Sugere a rota existente mais parecida com a digitada, para transformar um link
 * quebrado (e-mail antigo, push, /loja-admin no lugar de /loja/admin) em caminho.
 */
export function rotaSemelhante(caminho: string): { path: string; label: string } | null {
  const alvo = limparCaminho(caminho);
  if (!alvo) return null;

  let melhor: { path: string; label: string; score: number } | null = null;
  for (const [path, config] of Object.entries(routeConfig)) {
    if (path === "/") continue;
    const candidato = limparCaminho(path);
    let score: number;
    if (candidato.replace(/[-/]/g, "") === alvo.replace(/[-/]/g, "")) {
      score = 0; // /loja-admin versus /loja/admin
    } else {
      score = distancia(alvo, candidato);
      if (candidato.includes(alvo) || alvo.includes(candidato)) score = Math.min(score, 3);
    }
    const limite = Math.max(1, Math.floor(candidato.length / 4));
    if (score <= limite && (!melhor || score < melhor.score)) {
      melhor = { path, label: config.label, score };
    }
  }
  return melhor ? { path: melhor.path, label: melhor.label } : null;
}
