import type { ReactNode } from "react";

/**
 * Invólucro único dos gráficos: o desenho (SVG) não diz os valores a quem usa
 * leitor de tela. Dá nome ao gráfico, um resumo (role="img") e a tabela com os
 * dados, tudo fora da tela. O `contents` não cria caixa: o layout não muda.
 * O desenho fica fora do role="img" para seguir navegável pelo teclado.
 */
interface GraficoAcessivelProps {
  /** O mesmo título que o cartão mostra acima do gráfico. */
  titulo: string;
  dados: readonly object[] | null | undefined;
  /** Chave do item que dá nome à linha (eixo X ou categoria). */
  rotulo: string;
  series: { chave: string; nome: string }[];
  /** Resumo próprio, no lugar do automático (ex.: mapas de calor). */
  resumo?: string;
  /** O gráfico. */
  children: ReactNode;
}

function texto(valor: unknown): string {
  if (valor === null || valor === undefined) return "sem dados";
  return typeof valor === "number" ? valor.toLocaleString("pt-BR") : String(valor);
}

/**
 * Quantos itens há e, por série numérica, onde estão o menor e o maior valor.
 * Série de texto (ex.: horários) entra com todos os valores.
 */
function resumir(
  itens: readonly Record<string, unknown>[],
  rotulo: string,
  series: GraficoAcessivelProps["series"],
): string {
  if (!itens.length) return "Sem dados.";
  const partes = [itens.length === 1 ? "1 item" : `${itens.length} itens`];
  for (const { chave, nome } of series) {
    const numeros = itens.filter((item) => typeof item[chave] === "number");
    const ponto = (item: Record<string, unknown>) => `${texto(item[chave])} em ${texto(item[rotulo])}`;
    if (!numeros.length) {
      const textos = itens.filter((item) => typeof item[chave] === "string");
      if (textos.length) partes.push(`${nome}: ${textos.map(ponto).join(", ")}`);
      continue;
    }
    const ordem = [...numeros].sort((a, b) => (a[chave] as number) - (b[chave] as number));
    partes.push(`${nome}: mínimo ${ponto(ordem[0])}, máximo ${ponto(ordem[ordem.length - 1])}`);
  }
  return `${partes.join(". ")}.`;
}

type TabelaProps = Pick<GraficoAcessivelProps, "titulo" | "dados" | "rotulo" | "series">;

/** A tabela do invólucro. Sozinha, só nos gráficos ainda pendentes de entrar nele. */
export function DadosDoGrafico({ titulo, dados, rotulo, series }: TabelaProps) {
  if (!dados?.length) return null;
  return (
    <div className="sr-only">
      <table>
        <caption>Dados do gráfico: {titulo}</caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            {series.map((serie) => <th key={serie.chave} scope="col">{serie.nome}</th>)}
          </tr>
        </thead>
        <tbody>
          {(dados as readonly Record<string, unknown>[]).map((item, linha) => (
            <tr key={linha}>
              <th scope="row">{texto(item[rotulo])}</th>
              {series.map((serie) => <td key={serie.chave}>{texto(item[serie.chave])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function GraficoAcessivel({ titulo, dados, rotulo, series, resumo, children }: GraficoAcessivelProps) {
  const itens = (dados ?? []) as readonly Record<string, unknown>[];
  return (
    <figure aria-label={titulo} className="contents">
      <span role="img" aria-label={`Gráfico: ${titulo}. ${resumo ?? resumir(itens, rotulo, series)}`} className="sr-only" />
      {children}
      <DadosDoGrafico titulo={titulo} dados={dados} rotulo={rotulo} series={series} />
    </figure>
  );
}
