import { assertEquals } from "jsr:@std/assert@1";
import {
  criarRepositorio,
  diagnosticar,
  enviarMensagem,
  notificarPendentes,
  salvarGrupoNoZapp,
  verificarSecretInterno,
} from "./index.ts";
import type {
  AvisoJaTentado,
  ColaboradorSemConta,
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
  gruposGravados: Record<string, unknown>[];
  descartes: { ids: string[]; motivo: string }[];
}

function stubRepo(opcoes: {
  perfis?: Perfil[];
  grupos?: Grupo[];
  notificacoes?: NotificacaoPendente[];
  /** Grupo do departamento do colaborador (sem telefone, e' o destino do aviso). */
  grupoDoColaborador?: Grupo | null;
  /** Colaborador do DP que ainda nao tem conta no Task Gifts. */
  colaboradoresSemConta?: ColaboradorSemConta[];
  grupoDoDepartamento?: Grupo | null;
  /** Tentativas do mesmo aviso ainda dentro do intervalo de repeticao. */
  tentativasRecentes?: AvisoJaTentado[];
  registro?: Registro;
}): Repositorio {
  const perfis = opcoes.perfis ?? [];
  const grupos = opcoes.grupos ?? [];
  const semConta = opcoes.colaboradoresSemConta ?? [];
  let contador = 0;
  return {
    perfilPorId: (id) => Promise.resolve(perfis.find((p) => p.id === id) ?? null),
    grupoPorId: (id) => Promise.resolve(grupos.find((g) => g.id === id) ?? null),
    grupoDoColaborador: () =>
      Promise.resolve(opcoes.grupoDoColaborador ?? grupos.find((g) => g.ativo) ?? null),
    colaboradorSemContaPorId: (id) =>
      Promise.resolve(semConta.find((c) => c.id === id) ?? null),
    colaboradorSemContaPorEmail: (email) => {
      const alvo = email.trim().toLowerCase();
      return Promise.resolve(
        semConta.find((c) => c.email.toLowerCase() === alvo) ?? null,
      );
    },
    grupoDoDepartamento: () => Promise.resolve(opcoes.grupoDoDepartamento ?? null),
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
    tentativasRecentes: () => Promise.resolve(opcoes.tentativasRecentes ?? []),
    descartarNotificacoes: (ids, motivo) => {
      opcoes.registro?.descartes.push({ ids, motivo });
      return Promise.resolve();
    },
    papeisDoUsuario: () => Promise.resolve([]),
    salvarGrupo: (grupo) => {
      opcoes.registro?.gruposGravados.push({ ...grupo });
      return Promise.resolve({ ok: true, id: grupo.id ?? "grupo-novo", erro: null });
    },
    excluirGrupo: () => Promise.resolve(),
  };
}

const ENVIO_URL = "https://zapp.test/functions/v1/external-send-message";

function depsCom(
  repo: Repositorio,
  fetcher: (url: string, init: RequestInit) => Promise<Response>,
  envioSecret: string | null = "segredo-externo-de-teste-1234",
): ZappDeps {
  return { repo, fetcher, envioUrl: ENVIO_URL, envioSecret };
}

function aceito(ref = "ref-1"): Response {
  return new Response(
    JSON.stringify({ ok: true, delivered: 1, results: [{ ref, status: "sent" }] }),
    { status: 200 },
  );
}

const grupoAtivo: Grupo = {
  id: "grupo-1",
  nome: "Comercial",
  group_key: "comercial",
  jid: "5511999999999-1600000000@g.us",
  ativo: true,
  departamento_id: null,
};

const perfilComTelefone: Perfil = {
  id: "perfil-1",
  display_name: "Ana",
  phone: "(11) 91234-5678",
  email: "ana@promo.test",
};

const perfilSemTelefone: Perfil = {
  id: "perfil-2",
  display_name: "Bruno",
  phone: null,
  email: null,
};

const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };

const semConta: ColaboradorSemConta = {
  id: "sem-conta-1",
  nome: "Maria Oliveira",
  email: "maria.oliveira@promobrindes.com.br",
  telefone_e164: null,
  departamento_id: "depto-comercial",
  opt_out_grupo: false,
  ativo: true,
};

const perfilSoEmail: Perfil = {
  id: "perfil-3",
  display_name: "Carla",
  phone: null,
  email: "Carla@Promo.Test",
};

Deno.test("enviarMensagem: grupo inativo nao chama o Zapp", async () => {
  const chamadas: string[] = [];
  const repo = stubRepo({ grupos: [{ ...grupoAtivo, ativo: false }] });
  const resultado = await enviarMensagem(
    depsCom(repo, (url) => {
      chamadas.push(url);
      return Promise.resolve(aceito());
    }),
    { canal: "grupo", texto: "Bom dia", grupoId: "grupo-1" },
  );
  assertEquals(resultado.status, "falhou");
  assertEquals(chamadas.length, 0);
});

Deno.test("enviarMensagem: grupo vai para a porta unica com group_keys", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ grupos: [grupoAtivo], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito("comercial"));
    }),
    { canal: "grupo", texto: "Bom dia, equipe", grupoId: "grupo-1" },
  );
  assertEquals(resultado.status, "enviado");
  assertEquals(registro.linhas[0].destino, "5511999999999-1600000000@g.us");
  assertEquals(registro.chamadas[0].url, ENVIO_URL);
  const cabecalhos = registro.chamadas[0].init.headers as Record<string, string>;
  assertEquals(cabecalhos["x-cron-secret"], "segredo-externo-de-teste-1234");
  const corpo = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(corpo.project, "promo_gifts");
  assertEquals(corpo.action, "send");
  assertEquals(corpo.audience, "group");
  assertEquals(corpo.group_keys, ["comercial"]);
  assertEquals(corpo.request_id, "msg-1");
  assertEquals(registro.atualizacoes[0].patch.status, "enviado");
  assertEquals(registro.atualizacoes[0].patch.id_externo, "comercial");
});

Deno.test("enviarMensagem: colaborador sem telefone nem e-mail vira sem_destino com registro", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilSemTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, () => {
      registro.chamadas.push({ url: "nao-deveria", init: {} });
      return Promise.resolve(aceito());
    }),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-2" },
  );
  assertEquals(resultado.status, "sem_destino");
  assertEquals(registro.linhas.length, 1);
  assertEquals(registro.linhas[0].destino, "-");
  assertEquals(registro.chamadas.length, 0);
});

Deno.test("enviarMensagem: perfil sem cadastro no DP envia pelo e-mail do perfil", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.status, "enviado");
  assertEquals(resultado.destino, "ana@promo.test");
  // Telefone de perfil nunca esta no espelho do Zapp e a porta recusa telefone
  // avulso (`telefone_nao_aceito`); o destino individual e o e-mail.
  assertEquals(registro.chamadas.length, 1);
  const corpo = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(corpo.audience, "collaborator");
  assertEquals(corpo.recipients, [{ email: "ana@promo.test" }]);
  assertEquals(registro.linhas[0].destino, "ana@promo.test");
});

Deno.test("enviarMensagem: e-mail do perfil vai direto no send, sem upsert no Zapp", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilSoEmail], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-3" },
  );
  assertEquals(resultado.status, "enviado");
  // A porta publicada nao tem `upsert_collaborator` (respondia
  // `action desconhecida`); o unico envio e o `send`.
  assertEquals(registro.chamadas.length, 1);
  const corpo = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(corpo.action, "send");
  assertEquals(corpo.recipients, [{ email: "carla@promo.test" }]);
});

Deno.test("enviarMensagem: recusa do Zapp guarda o motivo e marca saiu_do_servidor", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilSoEmail], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(
        new Response(
          JSON.stringify({ error: "email pertence a outro projeto" }),
          { status: 400 },
        ),
      );
    }),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-3" },
  );
  assertEquals(resultado.status, "falhou");
  assertEquals(resultado.erro, "Zapp respondeu 400. email pertence a outro projeto");
  assertEquals(registro.atualizacoes[0].patch.saiu_do_servidor, true);
  assertEquals(registro.chamadas.length, 1);
});

Deno.test("enviarMensagem: recusa sem corpo do Zapp continua dizendo so o HTTP", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilSoEmail], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, () => Promise.resolve(new Response("", { status: 400 }))),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-3" },
  );
  assertEquals(resultado.status, "falhou");
  assertEquals(resultado.erro, "Zapp respondeu 400.");
});

Deno.test("enviarMensagem: sem segredo de cron nao envia nem manda Authorization", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }, null),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  // A porta publicada (lida em 2026-12-21) tem UM gate, `x-cron-secret`;
  // `Authorization: Bearer` nao existe nela, entao sem o segredo nao ha envio.
  assertEquals(resultado.status, "zapp_indisponivel");
  assertEquals(registro.chamadas.length, 0);
  assertEquals(registro.atualizacoes[0].patch.status, "zapp_indisponivel");
});

Deno.test("enviarMensagem: Zapp recusando o e-mail do perfil vira falhou com motivo", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilSoEmail], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(new Response(JSON.stringify({ error: "email invalido" }), { status: 400 }));
    }),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-3" },
  );
  assertEquals(resultado.status, "falhou");
  assertEquals(resultado.erro?.includes("email invalido"), true);
  assertEquals(registro.chamadas.length, 1);
  assertEquals(registro.atualizacoes[0].patch.status, "falhou");
  assertEquals(registro.atualizacoes[0].patch.saiu_do_servidor, true);
});

Deno.test("enviarMensagem: recusa do individual cai no grupo do departamento e registra como grupo", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const perfilDaMaria: Perfil = {
    id: "perfil-3",
    display_name: "Maria (conta)",
    phone: null,
    email: semConta.email,
  };
  const repo = stubRepo({
    perfis: [perfilDaMaria],
    colaboradoresSemConta: [{ ...semConta, telefone_e164: "+5511990001001" }],
    grupoDoDepartamento: grupoAtivo,
    registro,
  });
  let chamada = 0;
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      chamada++;
      if (chamada === 1) {
        // Espelho de producao sem `dp_colaborador_id`: a porta nao acha o id.
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ok: false,
              delivered: 0,
              results: [{ ref: "x", status: "failed", error_code: "colaborador_desconhecido" }],
            }),
            { status: 400 },
          ),
        );
      }
      return Promise.resolve(aceito("comercial"));
    }),
    { canal: "contato", texto: "Aviso", usuarioId: "perfil-3" },
  );
  assertEquals(resultado.status, "enviado");
  assertEquals(resultado.viaGrupo, true);
  assertEquals(resultado.destino, grupoAtivo.jid);
  assertEquals(registro.chamadas.length, 2);
  const primeiro = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(primeiro.audience, "collaborator");
  assertEquals(primeiro.recipients, [{ collaborator_id: semConta.id }]);
  assertEquals(primeiro.request_id, "msg-1");
  const segundo = JSON.parse(String(registro.chamadas[1].init.body));
  assertEquals(segundo.audience, "group");
  assertEquals(segundo.group_keys, [grupoAtivo.group_key]);
  assertEquals(segundo.request_id, "msg-1");
  // A linha nasce contato (CHECK de coerencia) e e trocada para grupo junto
  // com destino/grupo_id; o status final e' enviado.
  assertEquals(registro.atualizacoes[0].patch.canal, "grupo");
  assertEquals(registro.atualizacoes[0].patch.destino, grupoAtivo.jid);
  assertEquals(registro.atualizacoes[0].patch.grupo_id, grupoAtivo.id);
  assertEquals(registro.atualizacoes[1].patch.status, "enviado");
});

Deno.test("enviarMensagem: sem secret do Zapp nao envia e registra zapp_indisponivel", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, () => {
      registro.chamadas.push({ url: "nao-deveria", init: {} });
      return Promise.resolve(aceito());
    }, null),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.status, "zapp_indisponivel");
  assertEquals(registro.chamadas.length, 0);
  assertEquals(registro.atualizacoes[0].patch.status, "zapp_indisponivel");
});

Deno.test("enviarMensagem: 401 do Zapp vira falhou com motivo legivel", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, () => Promise.resolve(new Response("{}", { status: 401 }))),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.status, "falhou");
  assertEquals(resultado.erro?.includes("Credencial"), true);
  assertEquals(registro.atualizacoes[0].patch.status, "falhou");
});

Deno.test("enviarMensagem: 400 do Zapp guarda o motivo da recusa", async () => {
  // Producao (15/12/2026): 24 avisos ficaram so com "Zapp respondeu 400." e
  // ninguem sabia qual era a recusa, o que travava a correcao.
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(
      repo,
      () => Promise.resolve(
        new Response(JSON.stringify({ error: "nenhum destinatario resolvido" }), { status: 400 }),
      ),
    ),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.status, "falhou");
  assertEquals(resultado.erro?.includes("nenhum destinatario resolvido"), true);
  assertEquals(
    String(registro.atualizacoes[0].patch.erro).includes("nenhum destinatario resolvido"),
    true,
  );
});

Deno.test("enviarMensagem: recusa por destinatario guarda o error_code de results", async () => {
  // Medido em 2026-12-17: envio por telefone voltou 400 com o motivo dentro de
  // `results[0].error_code`; o registro guardava o JSON cru cortado em 200
  // caracteres e a causa ficava ilegivel.
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(
      repo,
      () => Promise.resolve(
        new Response(
          JSON.stringify({
            ok: false,
            project: "promo_gifts",
            delivered: 0,
            failed: 1,
            results: [{ ref: "abc", status: "failed", error_code: "telefone_nao_aceito" }],
          }),
          { status: 400 },
        ),
      ),
    ),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.status, "falhou");
  assertEquals(resultado.erro?.includes("telefone_nao_aceito"), true);
  assertEquals(String(registro.atualizacoes[0].patch.erro).includes("telefone_nao_aceito"), true);
});

Deno.test("enviarMensagem: destinatario recusado pelo Zapp vira falhou com error_code", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            ok: false,
            results: [{ ref: "5511912345678", status: "failed", error_code: "not_on_whatsapp" }],
          }),
          { status: 200 },
        ),
      )),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.status, "falhou");
  assertEquals(resultado.erro?.includes("not_on_whatsapp"), true);
  assertEquals(registro.atualizacoes[0].patch.status, "falhou");
});

Deno.test("enviarMensagem: reenvio barrado pelo Zapp conta como enviado", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(
    depsCom(repo, () =>
      Promise.resolve(
        new Response(
          JSON.stringify({ ok: true, results: [{ ref: "x", status: "duplicate" }] }),
          { status: 200 },
        ),
      )),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.status, "enviado");
});

Deno.test("enviarMensagem: texto vazio nao toca no banco nem no Zapp", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  const resultado = await enviarMensagem(depsCom(repo, () => {
    registro.chamadas.push({ url: "nao-deveria", init: {} });
    return Promise.resolve(aceito());
  }), { canal: "contato", texto: "   ", usuarioId: "perfil-1" });
  assertEquals(resultado.status, "falhou");
  assertEquals(registro.linhas.length, 0);
  assertEquals(registro.chamadas.length, 0);
});

Deno.test("notificarPendentes: envia com negrito e conta quem ficou sem destino", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({
    perfis: [perfilComTelefone, perfilSemTelefone],
    registro,
    notificacoes: [
      { id: "n-1", user_id: "perfil-1", title: "Meta batida", message: "120% da meta." },
      { id: "n-2", user_id: "perfil-2", title: "Aviso", message: "Reuniao as 9h." },
    ],
  });
  const resumo = await notificarPendentes(
    depsCom(repo, (_url, init) => {
      registro.chamadas.push({ url: _url, init });
      return Promise.resolve(aceito());
    }),
  );
  assertEquals(resumo.tentadas, 2);
  assertEquals(resumo.enviadas, 1);
  assertEquals(resumo.semDestino, 1);
  const corpo = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(corpo.text, "*Meta batida*\n\n120% da meta.");
  assertEquals(registro.linhas.some((l) => l.notificacao_id === "n-1"), true);
});

Deno.test("notificarPendentes: aviso da conta cai no telefone do cadastro do DP", async () => {
  const semRegistro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const perfilDaMaria: Perfil = {
    id: "perfil-3",
    display_name: "Maria (conta)",
    phone: null,
    email: semConta.email,
  };
  const repo = stubRepo({
    perfis: [perfilDaMaria],
    colaboradoresSemConta: [{ ...semConta, nome: "Maria do DP", telefone_e164: "+5511990001001" }],
    registro: semRegistro,
    notificacoes: [{ id: "n-1", user_id: "perfil-3", title: "Meta", message: "Aviso." }],
  });
  const resumo = await notificarPendentes(
    depsCom(repo, (url, init) => {
      semRegistro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
  );
  // A conta nao tem telefone; quem tem celular e' o cadastro do DP, achado pelo e-mail.
  assertEquals(resumo.enviadas, 1);
  assertEquals(semRegistro.linhas[0].canal, "contato");
  assertEquals(semRegistro.linhas[0].destino, "5511990001001");
  assertEquals(semRegistro.linhas[0].destino_nome, "Maria (conta)");
  const corpo = JSON.parse(String(semRegistro.chamadas[0].init.body));
  // Destino e' o id do espelho: a porta recusa telefone que nao esta no cadastro
  // do Zapp (`telefone_nao_aceito`), o que deixava o aviso falhando em serie.
  assertEquals(corpo.recipients, [{ collaborator_id: semConta.id }]);
});

Deno.test("notificarPendentes: conta sem telefone no DP cai no grupo do departamento", async () => {
  const semRegistro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const perfilDaMaria: Perfil = {
    id: "perfil-3",
    display_name: "Maria (conta)",
    phone: null,
    email: semConta.email,
  };
  const repo = stubRepo({
    perfis: [perfilDaMaria],
    colaboradoresSemConta: [{ ...semConta, telefone_e164: null }],
    grupoDoDepartamento: grupoAtivo,
    registro: semRegistro,
    notificacoes: [{ id: "n-1", user_id: "perfil-3", title: "Meta", message: "Aviso." }],
  });
  const resumo = await notificarPendentes(
    depsCom(repo, (url, init) => {
      semRegistro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
  );
  assertEquals(resumo.enviadas, 1);
  assertEquals(semRegistro.linhas[0].canal, "grupo");
  assertEquals(semRegistro.linhas[0].grupo_id, grupoAtivo.id);
  const corpo = JSON.parse(String(semRegistro.chamadas[0].init.body));
  assertEquals(corpo.audience, "group");
});

Deno.test("enviarMensagem: perfil so com e-mail cai no grupo do departamento do DP", async () => {
  const semRegistro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({
    perfis: [{ ...perfilSoEmail, email: semConta.email }],
    colaboradoresSemConta: [{ ...semConta, telefone_e164: null }],
    grupoDoDepartamento: grupoAtivo,
    registro: semRegistro,
  });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      semRegistro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
    { canal: "contato", texto: "Ola", usuarioId: perfilSoEmail.id },
  );
  assertEquals(resultado.status, "enviado");
  assertEquals(semRegistro.linhas[0].canal, "grupo");
  assertEquals(semRegistro.linhas[0].grupo_id, grupoAtivo.id);
  const corpo = JSON.parse(String(semRegistro.chamadas[0].init.body));
  assertEquals(corpo.audience, "group");
  assertEquals(corpo.group_keys, [grupoAtivo.group_key]);
});

Deno.test("notificarPendentes: conta fora do cadastro do DP continua sem destino", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({
    perfis: [perfilSemTelefone],
    colaboradoresSemConta: [semConta],
    registro,
    notificacoes: [{ id: "n-1", user_id: "perfil-2", title: "Aviso", message: "Sem cadastro." }],
  });
  const resumo = await notificarPendentes(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
  );
  assertEquals(resumo.enviadas, 0);
  assertEquals(resumo.semDestino, 1);
});

Deno.test("notificarPendentes: aviso ja tentado nao ocupa a vaga do lote", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({
    perfis: [perfilComTelefone],
    registro,
    tentativasRecentes: [{
      notificacao_id: "n-espera",
      status: "pendente",
      destino_nome: "Comercial",
      erro: "Erro 400 do Zapp",
      created_at: new Date().toISOString(),
    }],
    notificacoes: [
      { id: "n-espera", user_id: "perfil-1", title: "Aviso", message: "Ja tentado." },
      { id: "n-1", user_id: "perfil-1", title: "Meta", message: "Aviso novo." },
    ],
  });
  const resumo = await notificarPendentes(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
  );
  assertEquals(resumo.tentadas, 2);
  assertEquals(resumo.emEspera, 1);
  assertEquals(resumo.enviadas, 1);
  assertEquals(resumo.semDestino, 0);
  assertEquals(registro.chamadas.length, 1);
  assertEquals(JSON.parse(String(registro.chamadas[0].init.body)).text, "*Meta*\n\nAviso novo.");
});

Deno.test("notificarPendentes: usuario que nao existe mais sai da fila", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({
    perfis: [perfilComTelefone],
    registro,
    notificacoes: [
      { id: "n-orfa", user_id: "usuario-apagado", title: "Aviso", message: "Sem perfil." },
      { id: "n-1", user_id: "perfil-1", title: "Meta", message: "Aviso." },
    ],
  });
  const resumo = await notificarPendentes(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
  );
  assertEquals(registro.descartes.length, 1);
  assertEquals(registro.descartes[0].ids, ["n-orfa"]);
  assertEquals(resumo.enviadas, 1);
});

Deno.test("notificarPendentes: telefone escrito no aviso nao vira destino", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const aviso = {
    id: "n-1",
    user_id: "perfil-9",
    title: "Meta",
    message: "Aviso.",
    data: { phone: "+5511900000000" },
  };
  const repo = stubRepo({
    perfis: [{ id: "perfil-9", display_name: "Sem contato", phone: null, email: null }],
    registro,
    notificacoes: [aviso],
  });
  const resumo = await notificarPendentes(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
  );
  assertEquals(resumo.enviadas, 0);
  assertEquals(registro.chamadas.length, 0);
});

Deno.test("diagnosticar: sem secret responde ok=false sem chamar o Zapp", async () => {
  const repo = stubRepo({});
  let chamou = false;
  const resposta = await diagnosticar(
    depsCom(repo, () => {
      chamou = true;
      return Promise.resolve(new Response("{}", { status: 200 }));
    }, null),
  );
  const corpo = await resposta.json();
  assertEquals(corpo.ok, false);
  assertEquals(corpo.conexao, "desconhecida");
  assertEquals(chamou, false);
});

Deno.test("diagnosticar: catalogo do Zapp prova credencial e conta destinos", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ registro });
  const resposta = await diagnosticar(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(
        new Response(
          JSON.stringify({
            ok: true,
            project: "promo_gifts",
            collaborators: [{ email: "a@b.c" }],
            groups: [{ group_key: "comercial" }, { group_key: "logistica" }],
          }),
          { status: 200 },
        ),
      );
    }),
  );
  const corpo = await resposta.json();
  assertEquals(corpo.ok, true);
  assertEquals(corpo.conexao, "conectada");
  assertEquals(corpo.provedor, "zapp");
  assertEquals(corpo.colaboradores, 1);
  assertEquals(corpo.grupos, 2);
  const enviado = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(enviado.action, "list");
  assertEquals(enviado.project, "promo_gifts");
});

Deno.test("chamarEnvio: usa o slug do projeto configurado e manda so o x-cron-secret", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilComTelefone], registro });
  await enviarMensagem(
    {
      ...depsCom(repo, (url, init) => {
        registro.chamadas.push({ url, init });
        return Promise.resolve(aceito());
      }, "segredo-externo-de-teste-1234"),
      envioProjeto: "promo_champions",
    },
    {
      canal: "contato",
      texto: "aviso",
      usuarioId: perfilComTelefone.id,
      solicitanteId: null,
    },
  );
  const chamada = registro.chamadas[0];
  const corpo = JSON.parse(String(chamada.init.body));
  const headers = chamada.init.headers as Record<string, string>;
  assertEquals(corpo.project, "promo_champions");
  // A porta publicada nao le Authorization (Bearer ignorado); so o segredo.
  assertEquals("Authorization" in headers, false);
  assertEquals(headers["x-cron-secret"], "segredo-externo-de-teste-1234");
});

Deno.test("salvarGrupoNoZapp: grava no Zapp antes de espelhar aqui", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ registro });
  const resultado = await salvarGrupoNoZapp(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }),
    {
      nome: "Comercial",
      groupKey: "comercial",
      jid: "5511999999999-1600000000@g.us",
      departamentoId: null,
    },
  );
  assertEquals(resultado.ok, true);
  const corpo = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(corpo.action, "upsert_group");
  assertEquals(corpo.group_key, "comercial");
  assertEquals(corpo.display_name, "Comercial");
  assertEquals(corpo.wa_jid, "5511999999999-1600000000@g.us");
  assertEquals(registro.gruposGravados.length, 1);
  assertEquals(registro.gruposGravados[0].group_key, "comercial");
});

Deno.test("salvarGrupoNoZapp: JID invalido nao chega ao Zapp", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ registro });
  const resultado = await salvarGrupoNoZapp(
    depsCom(repo, () => {
      registro.chamadas.push({ url: "nao-deveria", init: {} });
      return Promise.resolve(new Response("{}", { status: 200 }));
    }),
    { nome: "Comercial", groupKey: "comercial", jid: "12345" },
  );
  assertEquals(resultado.ok, false);
  assertEquals(registro.chamadas.length, 0);
  assertEquals(registro.gruposGravados.length, 0);
});

Deno.test("salvarGrupoNoZapp: Zapp recusou = nada gravado aqui", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ registro });
  const resultado = await salvarGrupoNoZapp(
    depsCom(repo, () => Promise.resolve(new Response("{}", { status: 401 }))),
    { nome: "Comercial", groupKey: "comercial", jid: "5511999999999-1600000000@g.us" },
  );
  assertEquals(resultado.ok, false);
  assertEquals(registro.gruposGravados.length, 0);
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

Deno.test("notificacoesSemEnvio: aviso nunca tentado passa na frente dos velhos em falhou", async () => {
  // Producao (15/12/2026): 25 avisos em `falhou` ocupavam todas as rodadas do
  // cron, e o aviso novo nunca chegava a ser tentado.
  const notificacoes = [
    { id: "n-velho-1", user_id: "perfil-1", title: "a", message: null, created_at: "2026-12-15" },
    { id: "n-velho-2", user_id: "perfil-1", title: "b", message: null, created_at: "2026-12-14" },
    { id: "n-novo", user_id: "perfil-1", title: "c", message: null, created_at: "2026-12-13" },
  ];
  const jaTentadas = [
    { notificacao_id: "n-velho-1", status: "falhou", created_at: "2026-12-15T00:00:00Z" },
    { notificacao_id: "n-velho-2", status: "falhou", created_at: "2026-12-14T00:00:00Z" },
  ];
  const consultas = (nome: string) => ({
    select: () => consultas(nome),
    gte: () => consultas(nome),
    gt: () => consultas(nome),
    in: () => Promise.resolve({ data: jaTentadas, error: null }),
    order: () => consultas(nome),
    limit: () => Promise.resolve({
      data: nome === "notifications" ? notificacoes : jaTentadas,
      error: null,
    }),
  });
  const repo = criarRepositorio({ from: (nome: string) => consultas(nome) } as never);
  const pendentes = await repo.notificacoesSemEnvio(2);
  assertEquals(pendentes.map((n: NotificacaoPendente) => n.id), ["n-novo", "n-velho-1"]);
});

Deno.test("notificacoesSemEnvio: falha recente nao volta na rodada seguinte", async () => {
  // Producao (15/12/2026): o mesmo aviso falhava a cada 5 minutos e enchia a
  // fila; falha de canal nao melhora em minutos, entao so repete depois de 1h.
  const agora = Date.now();
  const notificacoes = [
    { id: "n-recente", user_id: "perfil-1", title: "a", message: null, created_at: "2026-12-15" },
    { id: "n-antiga", user_id: "perfil-1", title: "b", message: null, created_at: "2026-12-14" },
  ];
  const jaTentadas = [
    {
      notificacao_id: "n-recente",
      status: "falhou",
      created_at: new Date(agora - 5 * 60_000).toISOString(),
    },
    {
      notificacao_id: "n-antiga",
      status: "falhou",
      created_at: new Date(agora - 90 * 60_000).toISOString(),
    },
  ];
  const consultas = (nome: string) => ({
    select: () => consultas(nome),
    gte: () => consultas(nome),
    gt: () => consultas(nome),
    in: () => Promise.resolve({ data: jaTentadas, error: null }),
    order: () => consultas(nome),
    limit: () => Promise.resolve({
      data: nome === "notifications" ? notificacoes : jaTentadas,
      error: null,
    }),
  });
  const repo = criarRepositorio({ from: (nome: string) => consultas(nome) } as never);
  const pendentes = await repo.notificacoesSemEnvio(5);
  assertEquals(pendentes.map((n: NotificacaoPendente) => n.id), ["n-antiga"]);
});

Deno.test("notificacoesSemEnvio: falha que nem chegou ao Zapp nao volta na fila", async () => {
  // Producao (15/12/2026): seis avisos velhos em `falhou` com "Zapp respondeu
  // 400." voltavam a cada hora, batiam no Zapp e falhavam de novo - o cadastro
  // nunca muda sozinho, e a correcao chega como aviso novo.
  const agora = Date.now();
  const notificacoes = [
    { id: "n-cadastro", user_id: "perfil-1", title: "a", message: null, created_at: "2026-12-15" },
    { id: "n-rede", user_id: "perfil-1", title: "b", message: null, created_at: "2026-12-14" },
    { id: "n-historico", user_id: "perfil-1", title: "c", message: null, created_at: "2026-12-13" },
  ];
  const velha = new Date(agora - 180 * 60_000).toISOString();
  const recente = new Date(agora - 10 * 60_000).toISOString();
  const jaTentadas = [
    { notificacao_id: "n-cadastro", status: "falhou", saiu_do_servidor: false, created_at: velha },
    // Criado ha 3 h, mas tentado de novo ha 10 min: a repeticao conta da ultima
    // tentativa, senao o intervalo minimo de uma hora seria furado.
    {
      notificacao_id: "n-rede",
      status: "falhou",
      saiu_do_servidor: true,
      created_at: velha,
      updated_at: recente,
    },
    { notificacao_id: "n-historico", status: "falhou", saiu_do_servidor: null, created_at: velha },
  ];
  const consultas = (nome: string) => ({
    select: () => consultas(nome),
    gte: () => consultas(nome),
    gt: () => consultas(nome),
    in: () => Promise.resolve({ data: jaTentadas, error: null }),
    order: () => consultas(nome),
    limit: () => Promise.resolve({
      data: nome === "notifications" ? notificacoes : jaTentadas,
      error: null,
    }),
  });
  const repo = criarRepositorio({ from: (nome: string) => consultas(nome) } as never);
  const pendentes = await repo.notificacoesSemEnvio(5);
  // `n-historico` (NULL) continua repetivel: linha antiga nao pode perder a
  // unica chance de entrega por causa da coluna nova. `n-rede` sai porque a
  // ultima tentativa foi ha 10 min (`updated_at`), nao ha 3 h (`created_at`).
  assertEquals(pendentes.map((n: NotificacaoPendente) => n.id), ["n-historico"]);
});

Deno.test("notificacoesSemEnvio: destinatario quebrado nao acumula avisos na fila", async () => {
  // Producao (17/12/2026): tres avisos de `ti@promobrindes.com.br` (30/11 a
  // 08/12) voltavam toda vez que a janela abria e ocupavam as tres vagas do
  // lote. Ate tres avisos do mesmo destino valem nova tentativa; do quarto em
  // diante nao ha o que fazer e o aviso novo precisa passar.
  const agora = Date.now();
  const velha = new Date(agora - 180 * 60_000).toISOString();
  const destinos = [
    "ti@promobrindes.com.br",
    "ti@promobrindes.com.br",
    "ti@promobrindes.com.br",
    "ti@promobrindes.com.br",
    "ti@promobrindes.com.br",
    "novo@promobrindes.com.br",
  ];
  const notificacoes = destinos.map((_, indice) => ({
    id: `n-${indice}`,
    user_id: "perfil-1",
    title: "a",
    message: null,
    created_at: "2026-12-14",
  }));
  const jaTentadas = destinos.map((destino, indice) => {
    const linha = {
      notificacao_id: `n-${indice}`,
      status: "falhou",
      saiu_do_servidor: true,
      destino,
      created_at: velha,
    };
    // `.in()` do PostgREST responde uma linha por notificacao: o mesmo objeto
    // repetido faria o `Set` de ids tentados enxergar so um aviso.
    return { ...linha };
  });
  const consultas = (nome: string) => ({
    select: () => consultas(nome),
    gte: () => consultas(nome),
    gt: () => consultas(nome),
    in: () => Promise.resolve({ data: jaTentadas, error: null }),
    order: () => consultas(nome),
    limit: () => Promise.resolve({
      data: nome === "notifications" ? notificacoes : jaTentadas,
      error: null,
    }),
  });
  const repo = criarRepositorio({ from: (nome: string) => consultas(nome) } as never);
  const pendentes = await repo.notificacoesSemEnvio(10);
  // Os tres primeiros de `ti@` continuam elegiveis; o quarto e o quinto saem, e
  // o aviso de outro destinatario nunca fica de fora por causa deles.
  assertEquals(
    pendentes.map((n: NotificacaoPendente) => n.id).sort(),
    // A varredura marca como excedente do fim para o inicio: os tres ultimos
    // avisos do destinatario (n-2, n-3, n-4) ficam, os primeiros saem.
    ["n-2", "n-3", "n-4", "n-5"],
  );
});

Deno.test("enviarMensagem: sem destino nenhum nao chega ao Zapp e nao volta na fila", async () => {
  // O e-mail do colaborador precisa existir no Zapp: sem isso ele responde 400 e
  // a mensagem nunca sai. Antes, a linha ficava `falhou` igual a uma recusa do
  // canal e a fila reenviava a cada hora, sempre com o mesmo 400.
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  // Perfil sem telefone e sem e-mail, cadastro do DP sem telefone e sem grupo:
  // nao ha destino nenhum, e o registro sai como `sem_destino` sem chamar o Zapp.
  const semTelefone: Perfil = { id: "perfil-sem-telefone", display_name: "Ana", phone: null, email: "" };
  const cadastroSemTelefone: ColaboradorSemConta = {
    id: "dp-1",
    nome: "Ana",
    email: "",
    telefone_e164: null,
    departamento_id: "depto-sem-grupo",
    opt_out_grupo: true,
    ativo: true,
  };
  const repo = stubRepo({
    perfis: [semTelefone],
    colaboradoresSemConta: [cadastroSemTelefone],
    grupoDoColaborador: null,
    registro,
  });
  const deps = depsCom(repo, () => Promise.resolve(new Response("nada", { status: 500 })));
  const resultado = await enviarMensagem(deps, {
    canal: "contato",
    usuarioId: semTelefone.id,
    texto: "oi",
  } as never);
  assertEquals(resultado.status, "sem_destino");
  assertEquals(registro.linhas.length, 1);
  // Nenhuma mensagem saiu: a linha nasce sem a marca do servidor.
  assertEquals(
    (registro.linhas[0] as { saiu_do_servidor?: boolean }).saiu_do_servidor,
    false,
  );
});

Deno.test("registrarMensagem: linha reaproveitada guarda o resultado novo e libera a repeticao", async () => {
  // Aviso que falhou sem chegar ao Zapp fica com `saiu_do_servidor: false`. A
  // tentativa seguinte reaproveita a mesma linha (indice unico por aviso) e
  // precisa apagar a marca: senao o aviso nunca mais e' tentado, nem quando o
  // canal volta. `created_at` tambem e' renovado, porque e' ele que libera a
  // repeticao depois do intervalo minimo.
  const capturado: Record<string, unknown> = {};
  const repo = criarRepositorio({
    from: () => ({
      insert: () => ({
        select: () => ({
          single: () => Promise.resolve({ data: null, error: { code: "23505" } }),
        }),
      }),
      update: (patch: Record<string, unknown>) => {
        Object.assign(capturado, patch);
        return {
          eq: () => ({
            select: () => ({
              maybeSingle: () => Promise.resolve({ data: { id: "m-1" }, error: null }),
            }),
          }),
        };
      },
    }),
  } as never);
  const id = await repo.registrarMensagem({
    canal: "contato",
    destino: "+5511999999999",
    destino_nome: "Ana",
    texto: "oi",
    usuario_id: "perfil-1",
    grupo_id: null,
    solicitante_id: null,
    status: "pendente",
    notificacao_id: "n-1",
  });
  assertEquals(id, "m-1");
  assertEquals(capturado.saiu_do_servidor, null);
  assertEquals(typeof capturado.created_at, "string");
});

Deno.test("descartarNotificacoes: aviso orfao e gravado com destino coerente com o status", async () => {
  // O CHECK `zapp_mensagens_destino_coerente` so aceita `destino = '-'` com
  // `sem_destino`. Producao (16/12/2026): o aviso do usuario apagado
  // `6f278788-62be-4349-b3ed-87a920f823d7` voltava em toda rodada porque o
  // insert usava `falhou` e era recusado sem erro visivel.
  let inserido: Record<string, unknown> | null = null;
  const inserir = (linhas: Record<string, unknown>[]) => {
    inserido = linhas[0] as Record<string, unknown>;
    return Promise.resolve({ data: null, error: null });
  };
  const repo = criarRepositorio({
    from: () => ({
      select: () => ({
        in: () => Promise.resolve({ data: [], error: null }),
      }),
      insert: inserir,
    }),
  } as never);
  await repo.descartarNotificacoes(["n-orfa"], "Destinatario inexistente.");
  const linha = inserido as Record<string, unknown> | null;
  assertEquals(linha?.destino, "-");
  assertEquals(linha?.status, "sem_destino");
  assertEquals(linha?.notificacao_id, "n-orfa");
});

Deno.test("verificarSecretInterno: sem secret configurado no ambiente recusa tudo", () => {
  Deno.env.delete("ZAPP_MENSAGENS_CRON_SECRET");
  Deno.env.delete("INTERNAL_FUNCTION_SECRET");
  Deno.env.delete("CRON_SECRET");
  Deno.env.delete("SUPABASE_SERVICE_ROLE_KEY");
  const req = new Request("http://x", { headers: { "x-internal-secret": "qualquer" } });
  assertEquals(verificarSecretInterno(req), false);
});

Deno.test("enviarMensagem: sem telefone o aviso vai ao grupo do departamento", async () => {
  const repo = stubRepo({
    perfis: [perfilSemTelefone],
    grupoDoColaborador: grupoAtivo,
    registro,
  });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
    { canal: "contato", texto: "Aviso", usuarioId: "perfil-2" },
  );
  assertEquals(resultado.status, "enviado");
  assertEquals(resultado.viaGrupo, true);
  assertEquals(resultado.destino, grupoAtivo.jid);
  assertEquals(registro.linhas[0].grupo_id, grupoAtivo.id);
  // Logar como `contato` com o JID no destino violaria o CHECK
  // `zapp_mensagens_destino_coerente` e perderia o registro (e o dedupe).
  assertEquals(registro.linhas[0].canal, "grupo");
  const corpo = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(corpo.audience, "group");
  assertEquals(corpo.group_keys, [grupoAtivo.group_key]);
  assertEquals(corpo.recipients, undefined);
});

Deno.test("enviarMensagem: colaborador sem conta recebe no telefone do DP", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({
    colaboradoresSemConta: [{ ...semConta, telefone_e164: "5511990001003" }],
    grupoDoDepartamento: grupoAtivo,
    registro,
  });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
    { canal: "contato", texto: "Aviso", semContaId: semConta.id },
  );
  assertEquals(resultado.status, "enviado");
  assertEquals(resultado.destino, "5511990001003");
  assertEquals(resultado.viaGrupo, undefined);
  assertEquals(registro.linhas[0].colaborador_sem_conta_id, semConta.id);
  assertEquals(registro.linhas[0].usuario_id, null);
  assertEquals(registro.linhas[0].canal, "contato");
});

Deno.test("enviarMensagem: colaborador sem conta e sem telefone vai ao grupo do departamento", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({
    colaboradoresSemConta: [{ ...semConta, telefone_e164: null }],
    grupoDoDepartamento: grupoAtivo,
    registro,
  });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
    { canal: "contato", texto: "Aviso", semContaId: semConta.id },
  );
  assertEquals(resultado.status, "enviado");
  assertEquals(resultado.viaGrupo, true);
  assertEquals(resultado.destino, grupoAtivo.jid);
  assertEquals(registro.linhas[0].canal, "grupo");
  assertEquals(registro.linhas[0].grupo_id, grupoAtivo.id);
  assertEquals(registro.linhas[0].colaborador_sem_conta_id, semConta.id);
});

Deno.test("enviarMensagem: colaborador sem conta que recusou o grupo recebe pelo id do cadastro", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({
    colaboradoresSemConta: [{ ...semConta, telefone_e164: null, opt_out_grupo: true }],
    grupoDoDepartamento: grupoAtivo,
    registro,
  });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
    { canal: "contato", texto: "Aviso", semContaId: semConta.id },
  );
  // Opt-out so do grupo: o individual pelo id do cadastro continua valendo.
  assertEquals(resultado.status, "enviado");
  assertEquals(resultado.viaGrupo, undefined);
  assertEquals(registro.chamadas.length, 1);
  const corpo = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(corpo.audience, "collaborator");
  assertEquals(corpo.recipients, [{ collaborator_id: semConta.id }]);
  assertEquals(registro.linhas[0].canal, "contato");
  assertEquals(registro.linhas[0].destino, semConta.email);
});

Deno.test("enviarMensagem: perfil sem cadastro no DP vai ao grupo do colaborador", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({
    perfis: [perfilComTelefone],
    grupoDoColaborador: grupoAtivo,
    registro,
  });
  const resultado = await enviarMensagem(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito("comercial"));
    }),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-1" },
  );
  assertEquals(resultado.status, "enviado");
  assertEquals(resultado.viaGrupo, true);
  assertEquals(resultado.destino, grupoAtivo.jid);
  assertEquals(registro.linhas[0].canal, "grupo");
  assertEquals(registro.linhas[0].grupo_id, grupoAtivo.id);
  const corpo = JSON.parse(String(registro.chamadas[0].init.body));
  assertEquals(corpo.audience, "group");
  assertEquals(corpo.group_keys, [grupoAtivo.group_key]);
});

Deno.test("enviarMensagem: sem telefone e sem grupo o aviso continua sem_destino", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({ perfis: [perfilSemTelefone], grupoDoColaborador: null, registro });
  const resultado = await enviarMensagem(
    depsCom(repo, () => {
      registro.chamadas.push({ url: "nao-deveria", init: {} });
      return Promise.resolve(aceito());
    }),
    { canal: "contato", texto: "Oi", usuarioId: "perfil-2" },
  );
  assertEquals(resultado.status, "sem_destino");
  assertEquals(registro.chamadas.length, 0);
  assertEquals(/grupo de trabalho/.test(String(resultado.erro)), true);
});

Deno.test("grupoDoColaborador: opt-out do colaborador derruba o grupo do departamento", async () => {
  const linhas: Record<string, unknown[]> = {
    colaborador_grupo_suprimento: [{ usuario_id: "perfil-2" }],
    team_members: [{ department_id: "dep-1" }],
    zapp_grupos_trabalho: [{ ...grupoAtivo, departamento_id: "dep-1" }],
  };
  const consultas = (tabela: string) => ({
    select: () => consultas(tabela),
    eq: () => consultas(tabela),
    order: () => consultas(tabela),
    limit: () => consultas(tabela),
    maybeSingle: () => Promise.resolve({ data: linhas[tabela]?.length ? linhas[tabela][0] : null, error: null }),
  });
  const repo = criarRepositorio({ from: (tabela: string) => consultas(tabela) } as never);
  assertEquals(await repo.grupoDoColaborador("perfil-2"), null);
});

Deno.test("grupoDoColaborador: sem opt-out devolve o grupo ativo do departamento", async () => {
  const linhas: Record<string, unknown[] | undefined> = {
    colaborador_grupo_suprimento: undefined,
    team_members: [{ department_id: "dep-1" }],
    zapp_grupos_trabalho: [{ ...grupoAtivo, departamento_id: "dep-1" }],
  };
  const consultas = (tabela: string) => ({
    select: () => consultas(tabela),
    eq: () => consultas(tabela),
    order: () => consultas(tabela),
    limit: () => consultas(tabela),
    maybeSingle: () => Promise.resolve({ data: linhas[tabela]?.length ? linhas[tabela][0] : null, error: null }),
    // Sem `limit`, o PostgREST devolve um array; o stub segue a API real.
    then: (resolver: (valor: unknown) => unknown) =>
      Promise.resolve({ data: linhas[tabela] ?? [], error: null }).then(resolver),
  });
  const repo = criarRepositorio({ from: (tabela: string) => consultas(tabela) } as never);
  const grupo = await repo.grupoDoColaborador("perfil-2");
  assertEquals(grupo?.id, grupoAtivo.id);
  assertEquals(grupo?.jid, grupoAtivo.jid);
});

Deno.test("enviarMensagem: sem registro no banco, nada sai para o WhatsApp", async () => {
  const registro: Registro = { linhas: [], atualizacoes: [], chamadas: [], gruposGravados: [], descartes: [] };
  const repo = stubRepo({
    perfis: [perfilSoEmail],
    grupoDoDepartamento: grupoAtivo,
    registro,
    notificacoes: [{ id: "n-1", user_id: perfilSoEmail.id, title: "Meta", message: "Aviso." }],
  });
  repo.registrarMensagem = () => Promise.resolve(null);
  const resumo = await notificarPendentes(
    depsCom(repo, (url, init) => {
      registro.chamadas.push({ url, init });
      return Promise.resolve(aceito());
    }),
  );
  assertEquals(resumo.enviadas, 0);
  assertEquals(registro.chamadas.length, 0);
});