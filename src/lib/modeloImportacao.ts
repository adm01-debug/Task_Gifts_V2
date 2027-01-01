import { useCallback } from "react";

/**
 * Baixa um modelo CSV de importação, para o usuário preencher e enviar de volta.
 * Modelo em branco é entrada de dado, não exportação de relatório.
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

/** Hook com o baixador de modelo, para não recriar a lógica em cada tela. */
export function useBaixarModelo() {
  return useCallback((nome: string, conteudo: string) => salvarCsv(nome, conteudo), []);
}

/** Alias usado pelos diálogos de importação. */
export function baixarModelo(nome: string, conteudo: string): void {
  salvarCsv(nome, conteudo);
}
