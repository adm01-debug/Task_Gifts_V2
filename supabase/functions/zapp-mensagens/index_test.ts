import { assertEquals } from "jsr:@std/assert@1";
import { diagnosticar, enviarMensagem, notificarPendentes, verificarSecretInterno } from "./index.ts";
import type {
  Grupo,
  LinhaLog,
  NotificacaoPendente,
  Perfil,
  Repositorio,
  ZappDeps,
} from "./index.ts";

interface Registro {
  linhas: LinhaLog[];
  atualizacoes: { id: string; patch: Record<string, unknown> }[];
  chamadas: { url: string; init: RequestInit }[];
}

function stubRepo(opcoes: {
  perfis?: Perfil[];
  grupos?: Grupo[];
  notificacoes?: NotificacaoPendente[];
  registro?: Registro;
}): Repositorio {
  const perfis = opcoes.perfis ?? [];
  const grupos = opcoes.grupos ?? [];
  let contador = 0;
  return {
    perfilPorId: (id) => Promise.resolve(perfis.find((p) => p.id === id) ?? null),
    perfilPorUsuario: (userId) =>
      Promise.resolve(perfis.find((p) => p.user_id === userId) ?? null),
    grupoPorId: (id) => Promise.resolve(grupos.find((g) => g.id === id) ?? null),
    gruposAtivos: () => Promise.resolve(grupos.filter((g) => g.ativo)),
    registrarMensagem: (linha) => {
      opcoes.registro?.linhas.push(linha);
      contador += 1;
      return Promise.resolve(`msg-${contador}`);
    },
    atualizarMensagem: (id, patch) => {
      opcoes.registro?.atualizacoes.push({ id, patch: { ...patch } });
      return Promise.resolve();
    },
    notificacoesSemEnvio: (limite) =>
      Promise.resolve((opcoes.notificacoes ?? []).slice(0, limite)),
    papeisDoUsuario: () => Promise.resolve([]),
  };
}

function depsCom(
  repo: Repositorio,
  fetcher: (url: string, init: RequestInit) => Promise<Response>,
  zappKey: string | null = "chave-de-teste",
): ZappDeps {
  return { repo, fetcher, zappUrl: "https://zapp.test/functions/v1", zappKey };
}

const grupoAtivo: Grupo = {
  id: "grupo-1",
  nome: "Comercial",
  jid: "5511999999999-1600000000@g.us",
  ativo: true,
  departamento_id: null,
};

const perfilComTelefone: Perfil = {
  id: "perfil-1",
  user_id: "auth-1",
  display_name: "Ana",
  phone: "(11) 91234-5678",
};

const perfilSemTelefone: Perfil = {
  id: "perfil-2",
  user_id: "auth-2",
  display_name: "Bruno",
  phone: null,
};

Deno.test("enviarMensagem: grupo inativo nao chama o Zapp", async () => {
  const chamadas: string[] = [];
  const repo = stubRepo({ grupos: [{ ...grupoAtivo, ativo: false }] });
  const resultado = await enviarMensagem(
    depsCom(repo, (url) => {
      chamadas.push(url);
      return Promise.resolve(new Response("{}", { status: 202 }));
    }),
    { canal: "grupo", texto: "Bom dia", grupoId: "grupo-1" },
  );
  assertEquals(resultado.status, "falhou");
  assertEquals(chamadas.length, 0);
});

Deno.test("enviarMensagem: grupo envia no JID e marca enviado", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [] };
  const repo = stubRepo({ grupos: [grupoAtivo], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(
        new Response(JSON.stringify({ message_id: "ZAP1" }), { status: 202 }),
      );
    }),
    { canal: "grupo", texto: "Bom dia, equipe", grupoId: "grupo-1" },
  );
  assertEquals(resultado.status, "enviado");
  assertEquals(registro.linhas[0].destino, "5511999999999-1600000000@g.us");
  assertEquals(registro.chamadas[0].url, "https://zapp.test/functions/v1/messages/send-text");
  const corpo = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(corpo.number, "5511999999999-1600000000@g.us");
  assertEquals(registro.atualizacoes[0].patch.status, "enviado");
  assertEquals(registro.atualizacoes[0].patch.id_externo, "ZAP1");
});

Deno.test("enviarMensagem: colaborador sem telefone vira sem_destino com registro", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [] };
  const repo = stubRepo({ perfis: [perfilSemTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, () => {
      registro.chamadas.push({ url: "nao-deveria", init: {} });
      return Promise.resolve(new Response("{}", { status: 202 }));
    }),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-2" },
  );
  assertEquals(resultado.status, "sem_destino");
  assertEquals(registro.linhas.length, 1);
  assertEquals(registro.chamadas.length, 0);
});

Deno.test("enviarMensagem: telefone mascarado do RH vira DDI + DDD + numero", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(new Response("{}", { status: 202 }));
    }),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.destino, "5511912345678");
  assertEquals(resultado.status, "enviado");
});

Deno.test("enviarMensagem: sem chave do Zapp nao envia e registra zapp_indisponivel", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, () => {
      registro.chamadas.push({ url: "nao-deveria", init: {} });
      return Promise.resolve(new Response("{}", { status: 202 }));
    }, null),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.status, "zapp_indisponivel");
  assertEquals(registro.chamadas.length, 0);
  assertEquals(registro.atualizacoes[0].patch.status, "zapp_indisponivel");
});

Deno.test("enviarMensagem: 401 do Zapp vira falhou com motivo legivel", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, () => Promise.resolve(new Response("{}", { status: 401 }))),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.status, "falhou");
  assertEquals(resultado.erro?.includes("Credencial"), true);
  assertEquals(registro.atualizacoes[0].patch.status, "falhou");
});

Deno.test("enviarMensagem: texto vazio nao toca no banco nem no Zapp", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(depsCom(repo, () => {
    registro.chamadas.push({ url: "nao-deveria", init: {} });
    return Promise.resolve(new Response("{}", { status: 202 }));
  }), { canal: "contato", texto: "   ", usuarioId: "perfil-1" });
  assertEquals(resultado.status, "falhou");
  assertEquals(registro.linhas.length, 0);
  assertEquals(registro.chamadas.length, 0);
});

Deno.test("notificarPendentes: envia com negrito e conta quem ficou sem destino", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [] };
  const repo = stubRepo({
    perfis: [perfilComTelefone, perfilSemTelefone],
    registro,
    notificacoes: [
      { id: "n-1", user_id: "auth-1", title: "Meta batida", message: "120% da meta." },
      { id: "n-2", user_id: "auth-2", title: "Aviso", message: "Reuniao as 9h." },
    ],
  });
  const resumo = await notificarPendentes(
    depsCom(repo, (_url, init) => {
      registro.chamadas.push({ url: _url, init });
      return Promise.resolve(new Response("{}", { status: 202 }));
    }),
  );
  assertEquals(resumo.tentadas, 2);
  assertEquals(resumo.enviadas, 1);
  assertEquals(resumo.semDestino, 1);
  const corpo = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(corpo.text, "*Meta batida*\n\n120% da meta.");
  assertEquals(registro.linhas.some((l) => l.notificacao_id === "n-1"), true);
});

Deno.test("diagnosticar: sem chave responde ok=false sem chamar o Zapp", async () => {
  const repo = stubRepo({});
  const resposta = await diagnosticar(
    depsCom(repo, () => Promise.resolve(new Response("{}", { status: 200 })), null),
  );
  const corpo = await resposta.json();
  assertEquals(corpo.ok, false);
  assertEquals(corpo.conexao, "desconhecida");
});

Deno.test("diagnosticar: health connected devolve conexao do Zapp", async () => {
  const repo = stubRepo({});
  const resposta = await diagnosticar(
    depsCom(repo, () =>
      Promise.resolve(
        new Response(JSON.stringify({ connection: "connected", provider: "evolution" }), {
          status: 200,
        }),
      )),
  );
  const corpo = await resposta.json();
  assertEquals(corpo.ok, true);
  assertEquals(corpo.conexao, "connected");
  assertEquals(corpo.provedor, "evolution");
});

// O cron do pg_cron manda `x-internal-secret` com o valor de
// `_internal.dispatch_config.cron_secret`; sem esta verificacao o job levava 401.
Deno.test("verificarSecretInterno: aceita o cron_secret configurado", () => {
  Deno.env.set("ZAPP_MENSAGENS_CRON_SECRET", "segredo-do-cron-1234567890");
  const req = new Request("http://x", { headers: { "x-internal-secret": "segredo-do-cron-1234567890" } });
  assertEquals(verificarSecretInterno(req), true);
});

Deno.test("verificarSecretInterno: recusa valor errado, vazio ou sem header", () => {
  Deno.env.set("ZAPP_MENSAGENS_CRON_SECRET", "segredo-do-cron-1234567890");
  assertEquals(
    verificarSecretInterno(new Request("http://x", { headers: { "x-internal-secret": "outro" } })),
    false,
  );
  assertEquals(verificarSecretInterno(new Request("http://x")), false);
});

Deno.test("verificarSecretInterno: sem secret configurado no ambiente recusa tudo", () => {
  Deno.env.delete("ZAPP_MENSAGENS_CRON_SECRET");
  Deno.env.delete("INTERNAL_FUNCTION_SECRET");
  Deno.env.delete("CRON_SECRET");
  Deno.env.delete("SUPABASE_SERVICE_ROLE_KEY");
  const req = new Request("http://x", { headers: { "x-internal-secret": "qualquer" } });
  assertEquals(verificarSecretInterno(req), false);
});