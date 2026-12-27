/**
 * Alternativa textual de um gráfico: o desenho (SVG) não diz os valores a quem
 * usa leitor de tela. A tabela fica fora da tela e não muda o layout.
 */
interface DadosDoGraficoProps {
  /** O mesmo título que o cartão mostra acima do gráfico. */
  titulo: string;
  dados: readonly object[] | null | undefined;
  /** Chave do item que dá nome à linha (eixo X ou categoria). */
  rotulo: string;
  series: { chave: string; nome: string }[];
}

function texto(valor: unknown): string {
  if (valor === null || valor === undefined) return "sem dados";
  return typeof valor === "number" ? valor.toLocaleString("pt-BR") : String(valor);
}

export function DadosDoGrafico({ titulo, dados, rotulo, series }: DadosDoGraficoProps) {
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
