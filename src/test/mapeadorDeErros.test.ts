import { describe, it, expect } from "vitest";
import { getErrorMessage } from "@/lib/errorMessages";

describe("Mapeador central de PostgrestError (Anexo B, B3)", () => {
  it("violação de RLS vira mensagem de permissão em PT-BR", () => {
    const erro = { code: "42501", message: 'new row violates row-level security policy for table "quest_assignments"' };
    expect(getErrorMessage(erro)).toBe("Você não tem permissão para esta ação.");
  });

  it("PGRST116 vira registro não encontrado em vez de texto cru do Postgres", () => {
    const erro = { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" };
    expect(getErrorMessage(erro)).toBe("Registro não encontrado.");
    expect(getErrorMessage("PGRST116")).toBe("Registro não encontrado.");
  });

  it("violação de unicidade continua virando registro já existente", () => {
    const erro = { code: "23505", message: 'duplicate key value violates unique constraint "trail_enrollments_user_id_trail_id_key"' };
    expect(getErrorMessage(erro)).toBe("Este registro já existe.");
  });
});
