/**
 * Formatacao unica de numeros e datas em pt-BR.
 *
 * O navegador do colaborador pode estar em en-US; sem locale fixo o mesmo
 * saldo aparece como "12,450" numa tela e "12.450" em outra. Tudo que o
 * usuario le passa por aqui.
 */
const LOCALE = "pt-BR";

const numero = new Intl.NumberFormat(LOCALE);

/** 12345.6 -> "12.345,6" */
export function formatNumber(valor: number | string | null | undefined, casas = 0): string {
  const n = typeof valor === "string" ? Number(valor.replace(",", ".")) : valor;
  if (n == null || Number.isNaN(n)) return "0";
  return casas > 0
    ? new Intl.NumberFormat(LOCALE, { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(n)
    : numero.format(n);
}

/** 1234 -> "1.234 moedas" */
export function formatCoins(quantidade: number | null | undefined): string {
  const n = quantidade ?? 0;
  return `${formatNumber(n)} ${Math.abs(n) === 1 ? "moeda" : "moedas"}`;
}

/** 15200 -> "15,2 mil" (so para cards compactos de dashboard) */
export function formatCompacto(quantidade: number | null | undefined): string {
  const n = quantidade ?? 0;
  if (Math.abs(n) < 1000) return formatNumber(n);
  return `${formatNumber(n / 1000, 1).replace(",", ",").replace(/\.0$/, "")} mil`.replace(".0 mil", " mil");
}

export type EstiloDeData = "short" | "long" | "datetime" | "time";

const data = new Intl.DateTimeFormat(LOCALE, { day: "2-digit", month: "2-digit", year: "numeric" });
const dataLonga = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", year: "numeric" });
const dataHora = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const hora = new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit" });

function paraData(valor: Date | string | number | null | undefined): Date | null {
  if (valor == null || valor === "") return null;
  const d = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "04/12/2026" | "4 de dezembro de 2026" | "04/12/2026 14:30" | "14:30" */
export function formatDate(valor: Date | string | number | null | undefined, estilo: EstiloDeData = "short"): string {
  const d = paraData(valor);
  if (!d) return "";
  switch (estilo) {
    case "long":
      return dataLonga.format(d);
    case "datetime":
      return dataHora.format(d);
    case "time":
      return hora.format(d);
    default:
      return data.format(d);
  }
}

const relativo = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });

/** "agora", "há 5 minutos", "ontem", "há 3 dias" */
export function formatRelative(valor: Date | string | number | null | undefined): string {
  const d = paraData(valor);
  if (!d) return "";
  const segundos = Math.round((d.getTime() - Date.now()) / 1000);
  const absoluto = Math.abs(segundos);
  if (absoluto < 60) return "agora";
  if (absoluto < 3600) return relativo.format(Math.round(segundos / 60), "minute");
  if (absoluto < 86400) return relativo.format(Math.round(segundos / 3600), "hour");
  if (absoluto < 2592000) return relativo.format(Math.round(segundos / 86400), "day");
  return formatDate(d);
}
