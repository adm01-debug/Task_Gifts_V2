import { useCallback } from "react";

/**
 * Baixa um modelo CSV de importa??o, para o usu?rio preencher e enviar de volta.
 * Modelo em branco ? entrada de dado, n?o exporta??o de relat?rio.
 */

function salvarCsv(nome: string, conteudo: string): void {
  const blob = new Blob([`\ufeff${conteudo}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = nome;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function baixarCsv(nome: string, conteudo: string): void {
  salvarCsv(nome, conteudo);
}

/** Hook com o baixador de modelo, para n?o recriar a l?gica em cada tela. */
export function useBaixarModelo() {
  return useCallback((nome: string, conteudo: string) => salvarCsv(nome, conteudo), []);
}

/** Alias usado pelos di?logos de importa??o. */
export function baixarModelo(nome: string, conteudo: string): void {
  salvarCsv(nome, conteudo);
}
