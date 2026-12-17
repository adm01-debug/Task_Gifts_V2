import { describe, expect, it } from "vitest";
import { mensagemDeErroDeMutation } from "@/lib/erroDeMutation";
import type { Mutation } from "@tanstack/react-query";

// Etapa 86: mutation sem onError proprio precisa avisar o usuario na falha.
type M = Pick<Mutation<unknown, unknown, unknown, unknown>, "options">;

const semOnError = { options: {} } as M;
const comOnError = { options: { onError: () => {} } } as M;

describe("etapa 86: aviso global de falha de mutation", () => {
  it("mutation sem onError recebe mensagem", () => {
    expect(mensagemDeErroDeMutation({ status: 500 }, semOnError)).toContain("servidor");
  });

  it("sessao vencida explica que precisa entrar de novo", () => {
    expect(mensagemDeErroDeMutation({ status: 401 }, semOnError)).toContain("sessão expirou");
  });

  it("RLS negando (42501) vira falta de permissao", () => {
    expect(mensagemDeErroDeMutation({ code: "42501" }, semOnError)).toContain("permissão");
  });

  it("falha de rede pede para verificar a conexao", () => {
    expect(mensagemDeErroDeMutation({ name: "TypeError", message: "Failed to fetch" }, semOnError)).toContain("conexão");
  });

  it("mutation com onError proprio nao ganha segundo aviso", () => {
    expect(mensagemDeErroDeMutation({ status: 500 }, comOnError)).toBeNull();
  });

  it("erro desconhecido cai em mensagem generica, nunca em texto vazio", () => {
    expect(mensagemDeErroDeMutation(undefined, semOnError)).toBeTruthy();
  });
});
