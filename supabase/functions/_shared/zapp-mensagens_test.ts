import { assertEquals } from "jsr:@std/assert@1";
import {
  normalizarTelefone,
  resolverDestino,
  textoDaNotificacao,
} from "./zapp-mensagens.ts";

Deno.test("normalizarTelefone: mascara do RH vira DDI + DDD + numero", () => {
  assertEquals(normalizarTelefone("(11) 91234-5678"), "5511912345678");
  assertEquals(normalizarTelefone("11 91234-5678"), "5511912345678");
  assertEquals(normalizarTelefone("+55 11 91234-5678"), "5511912345678");
});

Deno.test("normalizarTelefone: numero que ja tem DDI nao ganha outro", () => {
  assertEquals(normalizarTelefone("5511912345678"), "5511912345678");
});

Deno.test("normalizarTelefone: curto/longo demais ou vazio devolve null", () => {
  assertEquals(normalizarTelefone("1234"), null);
  assertEquals(normalizarTelefone(""), null);
  assertEquals(normalizarTelefone("   "), null);
  assertEquals(normalizarTelefone(null), null);
  assertEquals(normalizarTelefone(undefined), null);
  assertEquals(normalizarTelefone("123456789012345678"), null);
});

Deno.test("resolverDestino: grupo exige JID e entrega o JID sem alterar", () => {
  const jid = "5511999999999-1600000000@g.us";
  assertEquals(resolverDestino("grupo", jid), { canal: "grupo", destino: jid });
  assertEquals(resolverDestino("grupo", "5511999999999"), null);
  assertEquals(resolverDestino("grupo", "grupo-comercial"), null);
  assertEquals(resolverDestino("grupo", null), null);
});

Deno.test("resolverDestino: contato normaliza telefone", () => {
  assertEquals(resolverDestino("contato", "(11) 91234-5678"), {
    canal: "contato",
    destino: "5511912345678",
  });
  assertEquals(resolverDestino("contato", "5511999999999@g.us"), null);
  assertEquals(resolverDestino("email", "5511999999999"), null);
});

Deno.test("textoDaNotificacao: titulo em negrito + mensagem", () => {
  assertEquals(
    textoDaNotificacao("Meta batida", "Você fechou o mês com 120% da meta."),
    "*Meta batida*\n\nVocê fechou o mês com 120% da meta.",
  );
  assertEquals(textoDaNotificacao("", "  só a mensagem  "), "só a mensagem");
  assertEquals(textoDaNotificacao(null, null), "");
});

Deno.test("textoDaNotificacao: corta em 4096 sem quebrar caractere", () => {
  const texto = textoDaNotificacao("Aviso", "á".repeat(5000));
  const pontos = Array.from(texto);
  assertEquals(pontos.length, 4096);
  assertEquals(texto.endsWith("..."), true);
});