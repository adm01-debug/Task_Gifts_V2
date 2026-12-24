import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = readFileSync(
  resolve(__dirname, "../components/AttendanceCalendar.tsx"),
  "utf8",
);

describe("calendário de ponto ao tamanho do conteúdo (E095)", () => {
  it("não usa célula quadrada nem opacidade para dia de outro mês", () => {
    expect(fonte).not.toContain("aspect-square");
    expect(fonte).not.toContain("opacity-30");
    expect(fonte).toContain("h-11 md:h-14");
    expect(fonte).toContain('!isCurrentMonth && "text-muted-foreground"');
  });

  it("troca o emoji do cabeçalho pelo ícone CalendarDays", () => {
    expect(fonte).not.toContain("📅");
    expect(fonte).toContain("CalendarDays");
    expect(fonte).toContain('<CalendarDays className="h-5 w-5');
  });

  it("fala em singular quando há um único dia pontual", () => {
    expect(fonte).toContain('"dia pontual" : "dias pontuais"');
  });
});