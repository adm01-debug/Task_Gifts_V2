/**
 * Dia-calendário em America/Sao_Paulo.
 *
 * O app roda num fuso UTC-3 e o banco guarda timestamptz em UTC. Calcular o dia
 * com `new Date().toISOString().split("T")[0]` entrega o dia UTC: das 21h às 24h
 * locais isso já é o dia seguinte, então "hoje" fica errado por 3 horas todo dia.
 */
const FORMATADOR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });

/** `2026-12-02` no fuso de São Paulo, independente do fuso da máquina. */
export function diaLocal(quando: Date = new Date()): string {
  return FORMATADOR.format(quando);
}

/**
 * Soma dias ao calendário antes de formatar. Somar 24h ao instante erra na
 * virada com horário de verão, quando o dia local tem 23h ou 25h.
 */
function deslocarDia(quando: Date, dias: number): string {
  return FORMATADOR.format(new Date(quando.getTime() + dias * 12 * 60 * 60 * 1000));
}

/** O dia seguinte a `quando`, no mesmo formato. */
export function diaSeguinte(quando: Date = new Date()): string {
  return deslocarDia(quando, 2);
}

/** O dia anterior a `quando`, no mesmo formato. */
export function diaAnterior(quando: Date = new Date()): string {
  return deslocarDia(quando, -2);
}

/**
 * Início do dia local como instante absoluto, para comparar com timestamptz.
 * O offset vai explícito: sem ele o Postgres interpreta no fuso da conexão.
 */
export function inicioDoDia(dia: string): string {
  return `${dia}T00:00:00-03:00`;
}

/**
 * Quanto falta para a virada do dia em São Paulo, já formatado (`5H 09M` / `47M`).
 * As missões diárias zeram nessa virada, não na meia-noite do relógio do
 * aparelho: quem acessa de outro fuso via o contador do próprio fuso e achava
 * que ainda tinha o dia inteiro.
 */
export function tempoAteViradaDoDia(agora: Date = new Date()): string {
  const virada = new Date(inicioDoDia(diaSeguinte(agora))).getTime();
  const minutos = Math.max(0, Math.round((virada - agora.getTime()) / 60000));
  const horas = Math.floor(minutos / 60);
  return horas > 0 ? `${horas}H ${String(minutos % 60).padStart(2, "0")}M` : `${minutos}M`;
}
