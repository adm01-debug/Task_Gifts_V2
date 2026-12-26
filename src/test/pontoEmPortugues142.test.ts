import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");
const arquivos = [
  "src/pages/Attendance.tsx",
  "src/components/AttendanceModule.tsx",
  "src/components/AttendanceCalendar.tsx",
  "src/hooks/useAttendance.ts",
];

describe("E142 — Ponto fala em entrada e saída", () => {
  const pagina = ler("src/pages/Attendance.tsx");
  const modulo = ler("src/components/AttendanceModule.tsx");
  const calendario = ler("src/components/AttendanceCalendar.tsx");
  const hook = ler("src/hooks/useAttendance.ts");

  it("os botões do ponto dizem Registrar entrada e Registrar saída", () => {
    expect(pagina).toContain('"Registrar entrada"');
    expect(pagina).toContain('"Registrar saída"');
    expect(modulo).toContain("'Registrar entrada'");
    expect(modulo).toContain("'Registrar saída'");
  });

  it("o aviso de saída usa a mesma palavra do registro", () => {
    expect(pagina).toContain("A saída fica disponível depois da entrada de hoje.");
    expect(pagina).toContain("A saída fica disponível quando você sair.");
    expect(pagina).not.toContain("O check-out");
  });

  it("o calendário marca o dia pendente como Aguardando entrada", () => {
    expect(calendario).toContain("'Aguardando entrada'");
    expect(calendario).not.toContain("Aguardando check-in");
  });

  it("o ranking e o cartão falam em sequência", () => {
    expect(modulo).toContain("Maiores sequências");
    expect(modulo).toContain("Sequência de pontualidade");
    expect(pagina).toContain("Sequência de pontualidade");
  });

  it("os avisos do ponto não usam a palavra streak", () => {
    expect(hook).toContain("Sequência:");
    expect(hook).toContain("Entrada registrada às");
    expect(hook).toContain("Saída registrada às");
    // identificadores da API (attendanceKeys.streak) podem ficar; texto de tela, não.
    expect(hook).not.toMatch(/(streak|Streak) (de|pontual)/);
    expect(hook).not.toContain(" Streak:");
  });

  it("nenhum dos 4 arquivos mantém o rótulo antigo", () => {
    for (const arquivo of arquivos) {
      const texto = ler(arquivo);
      expect(texto).not.toMatch(/"Check-(in|out)"|\(Check-(in|out)\)|Top streaks|Aguardando check-in/);
    }
  });
});
