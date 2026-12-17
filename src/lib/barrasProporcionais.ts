export function larguraDaBarra(count: number, maxCount: number): string {
  if (maxCount <= 0) return "0%";
  return `${(count / maxCount) * 100}%`;
}

export function maiorContagem(itens: Array<{ count: number }>): number {
  return itens.reduce((maior, item) => Math.max(maior, item.count), 0);
}
