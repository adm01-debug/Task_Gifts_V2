/**
 * Regras de célula da importação de Perguntas do dia.
 *
 * A agenda deixou de ser exportada como arquivo (E183: nenhuma tela exporta
 * relatório); o que sobra aqui é o que a importação precisa — desfazer o
 * apóstrofo defensivo que arquivos de fora trazem antes de `=`, `+`, `-`, `@`,
 * TAB ou CR, para que o texto original seja comparado e gravado.
 */

const RISKY_PREFIX = /^[=+\-@\t\r]/;

/** Remove o apóstrofo defensivo aplicado em células de arquivo. */
export function sanitizeExportedCell(value: string): string {
  const raw = String(value ?? "");
  return raw.startsWith("'") && RISKY_PREFIX.test(raw.slice(1)) ? raw.slice(1) : raw;
}