/**
 * zapp-mensagens - toda mensagem para colaborador da Promo Brindes sai daqui.
 *
 * Regra de negocio (dono, 14/12/2026): mensagens aos colaboradores - contato
 * individual ou grupo de trabalho - saem pelo Zapp Web V2. Nao existe caminho
 * alternativo: a porta unica de envio do ecossistema e a edge
 * `external-send-message` do Zapp (`tnnnlkbymytvtqngbbqh`), autenticada por
 * `x-cron-secret`. Ela e a dona dos grupos (`external_groups`) e dos
 * colaboradores (`external_collaborators`) do projeto `promo_gifts`.
 *
 * O front nunca fala com o Zapp: o segredo fica em secret desta edge. A edge
 * resolve o destino (telefone do colaborador, ou `group_key` do grupo), registra
 * o pedido em `zapp_mensagens` e devolve o resultado - sem esse registro o
 * "enviou e nao chegou" fica invisivel.
 *
 * Acoes:
 *   enviar              - envio avulso pelo painel (admin/gestor)
 *   diagnosticar        - prova credencial e catalogo do Zapp (`action: list`)
 *   grupo_salvar        - grava o grupo no Zapp (`upsert_group`) e espelha aqui
 *   grupo_excluir       - desativa o grupo no Zapp e remove o espelho local
 *   notificar_pendentes - varre `notifications` sem envio e avisa por WhatsApp;
 *                         roda por cron com o secret interno
 *
 * Sem `EXTERNAL_SEND_SECRET`/`ZAPP_ENVIO_URL` a edge responde 503 e registra
 * `zapp_indisponivel` - nunca finge sucesso. Sem o segredo de cron do Zapp, o
 * `ZAPP_ENVIO_TOKEN` cobre a mesma porta pelo `Authorization: Bearer`.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  corsHeaders,
  errorResponse,
  verifyUser,
} from "../_shared/security.ts";
import {
  resolverDestino,
  textoDaNotificacao,
  type CanalZapp,
} from "../_shared/zapp-mensagens.ts";
import {
  buildValidationError,
  validateBody,
  validationErrorResponse,
} from "../_shared/validation.ts";
import { ZappMensagensRequestSchema } from "../_shared/contracts/zapp-mensagens.ts";

/** Porta unica de envio do ecossistema (edge `external-send-message` do Zapp). */
const ZAPP_ENVIO_PADRAO =
  "https://tnnnlkbymytvtqngbbqh.supabase.co/functions/v1/external-send-message";
/** Projeto do Zapp que representa a Promo Brindes (`parseProject` do Zapp). */
const ZAPP_PROJETO = "promo_gifts";

/**
 * Projeto do Zapp usado no envio. Sai no momento da chamada, nao no import: com
 * `ZAPP_PROJETO` fixo, um projeto novo no Zapp so era alcancado redeployando a
 * edge â€” e a credencial por sistema (`external_project_keys`) esta amarrada ao
 * slug do projeto, entao slug errado volta 401 mesmo com a chave certa.
 */
function projetoConfigurado(): string {
  return (Deno.env.get("ZAPP_PROJETO") ?? "").trim() || ZAPP_PROJETO;
}
/**
 * Avisos enviados por rodada do cron. Cada aviso custa ~6,6 s (medido em
 * producao em 2026-12-16: 7 avisos em 46,7 s), porque toda entrega paga
 * consultas de perfil e a chamada a porta do Zapp; com 25, uma rodada passava
 * de 2 min e o `net.http_post` do job estourava o teto de 5 s e matava a
 * chamada no meio (73 timeouts em 6 h, nenhum aviso entregue). Com 3 a rodada
 * fecha em ~20 s, dentro do timeout que o agendamento declara.
 */
const LIMITE_NOTIFICACOES = 3;
/**
 * Janela de avisos que o cron enxerga. Sem ela, os avisos mais recentes
 * ficavam presos em `falhou` e ocupavam todas as rodadas: aviso novo
 * nunca chegava a ser tentado. Uma semana cobre ferias e feriado.
 */
const JANELA_DAS_NOTIFICACOES_HORAS = 24 * 7;
/**
 * Intervalo minimo entre duas tentativas do mesmo aviso. Falha do canal
 * (`Zapp respondeu 400`, telefone ausente) nao melhora em 5 minutos, entao
 * repetir a cada rodada so ocupava a fila: o aviso novo ficava de fora e o
 * erro se repetia sem o administrador conseguir corrigir a causa.
 */
const INTERVALO_REPETICAO_MINUTOS = 60;
/**
 * Depois de quantas tentativas que sairam do servidor o aviso para de voltar.
 * Sem isso, o mesmo `falhou` reaparecia a cada hora pelo resto da janela: tres
 * avisos antigos de `ti@promobrindes.com.br` (30/11 a 08/12) ocupavam o lote
 * inteiro a cada rodada e nenhum aviso novo passava.
 */
const TENTATIVAS_ANTES_DE_ESGOTAR = 3;
/**
 * Quantos avisos em `falhou` o mesmo destinatario pode acumular antes do
 * excedente ser encerrado sem nova tentativa. Tres cobrem o que ele perdeu e
 * nao deixam um destinatario quebrado monopolizar a fila.
 */
const AVISOS_POR_DESTINATARIO = 3;

export interface Perfil {
  /** `profiles.id` E' o id do usuario do Supabase Auth (FK para `auth.users`). */
  id: string;
  display_name: string | null;
  phone: string | null;
  email: string | null;
}

export interface Grupo {
  id: string;
  nome: string;
  /** Chave do grupo no Zapp (`external_groups.group_key`): e o destino real. */
  group_key: string;
  jid: string;
  ativo: boolean;
  departamento_id: string | null;
}

export interface NotificacaoPendente {
  id: string;
  user_id: string;
  title: string;
  message: string | null;
  created_at?: string;
}

export interface ColaboradorSemConta {
  id: string;
  nome: string;
  email: string;
  telefone_e164: string | null;
  departamento_id: string;
  opt_out_grupo: boolean;
  ativo: boolean;
}

export interface LinhaLog {
  canal: CanalZapp;
  destino: string;
  destino_nome: string | null;
  texto: string;
  grupo_id: string | null;
  usuario_id: string | null;
  solicitante_id: string | null;
  notificacao_id: string | null;
  /** Preenchido quando o aviso foi para alguem sem conta no Task Gifts. */
  colaborador_sem_conta_id?: string | null;
  // sem_destino e gravado de imediato quando o colaborador nao tem telefone.
  status: "pendente" | "sem_destino";
  erro?: string | null;
  /** `false` = parou antes do Zapp; a fila nao repete sozinha. */
  saiu_do_servidor?: boolean;
}

/** Operacoes de banco que a edge usa (interface curta: o teste injeta stub). */
export interface Repositorio {
  perfilPorId: (id: string) => Promise<Perfil | null>;
  grupoPorId: (id: string) => Promise<Grupo | null>;
  /**
   * Grupo de trabalho do departamento do colaborador (sempre ativo e fora do
   * opt-out). Sem telefone no perfil e' o unico canal que entrega o aviso.
   */
  grupoDoColaborador: (usuarioId: string) => Promise<Grupo | null>;
  /**
   * Colaborador do Departamento Pessoal que ainda nao tem conta no Task Gifts.
   * O aviso vai ao telefone dele; sem telefone, ao grupo do departamento.
   */
  colaboradorSemContaPorId: (id: string) => Promise<ColaboradorSemConta | null>;
  /**
   * De-para pelo e-mail: o aviso nasce ligado a conta (`notifications.user_id`),
   * mas a pessoa pode nao ter telefone no perfil e o cadastro do Departamento
   * Pessoal e' que tem o celular e o departamento.
   */
  colaboradorSemContaPorEmail: (email: string) => Promise<ColaboradorSemConta | null>;
  /** Grupo ativo do departamento, ja fora do opt-out do colaborador sem conta. */
  grupoDoDepartamento: (departamentoId: string) => Promise<Grupo | null>;
  gruposAtivos: () => Promise<Grupo[]>;
  registrarMensagem: (linha: LinhaLog) => Promise<string | null>;
  atualizarMensagem: (
    id: string,
    patch: {
      status: "pendente" | "enviado" | "falhou" | "sem_destino" | "zapp_indisponivel";
      erro?: string | null;
      id_externo?: string | null;
      /**
       * `false` = o envio parou antes de chamar o Zapp. Sem isso, toda `falhou`
       * parecia recusa do canal e voltava a fila, batendo no Zapp de novo.
       */
      saiu_do_servidor?: boolean;
      /** Troca o destino da linha quando o individual caiu e o grupo entregou. */
      canal?: CanalZapp;
      destino?: string;
      grupo_id?: string | null;
    },
  ) => Promise<void>;
  notificacoesSemEnvio: (limite: number, horas?: number) => Promise<NotificacaoPendente[]>;
  /** Tentativas do mesmo aviso ainda dentro do intervalo de repeticao. */
  tentativasRecentes: (ids: string[], minutos: number) => Promise<AvisoJaTentado[]>;
  /** Marca como `falhou` os avisos cujo destinatario nao existe mais aqui. */
  descartarNotificacoes: (ids: string[], motivo: string) => Promise<void>;
  papeisDoUsuario: (userId: string) => Promise<string[]>;
  salvarGrupo: (grupo: {
    id: string | null;
    nome: string;
    group_key: string;
    jid: string;
    departamento_id: string | null;
    ativo: boolean;
    observacao: string | null;
  }) => Promise<ResultadoGrupo>;
  excluirGrupo: (id: string) => Promise<void>;
}

export interface ZappDeps {
  repo: Repositorio;
  fetcher: (url: string, init: RequestInit) => Promise<Response>;
  /** URL completa de `external-send-message` no Zapp. */
  envioUrl: string;
  /** Chave do projeto `promo_gifts` no Zapp (header `x-cron-secret`, hash em
   *  `external_project_keys`). Unica credencial que a porta publicada aceita. */
  envioSecret: string | null;
  /** Slug do projeto no Zapp (`external_projects` / `external_groups.project`).
   *  A porta resolve grupo e colaboradores por este nome; errado = sem destino. */
  envioProjeto?: string | null;
}

/** Ha credencial para falar com a porta do Zapp? Sem nenhuma, nunca se finge envio. */
function temCredencialDeEnvio(deps: ZappDeps): boolean {
  return Boolean(deps.envioSecret);
}

export interface PedidoEnvio {
  canal: CanalZapp;
  texto: string;
  usuarioId?: string | null;
  /** Id em `colaboradores_sem_conta` (quem ainda nao tem conta aqui). */
  semContaId?: string | null;
  grupoId?: string | null;
  destinoBruto?: string | null;
  solicitanteId?: string | null;
  notificacaoId?: string | null;
}

export interface ResultadoEnvio {
  status: "enviado" | "falhou" | "sem_destino" | "zapp_indisponivel" | "ja_tentado";
  mensagemId: string | null;
  destino: string | null;
  erro: string | null;
  /** `true` quando o aviso individual saiu pelo grupo do departamento. */
  viaGrupo?: boolean;
}

/**
 * Aviso do mesmo destinatario ja tentado ha menos de uma hora.
 * Repetir a cada rodada gastava o lote de tres e nada novo passava.
 */
export interface AvisoJaTentado {
  notificacao_id: string;
  status: string;
  destino_nome: string | null;
  erro: string | null;
  /** `false` = parou antes do Zapp (cadastro); nao volta sozinho na fila. */
  saiu_do_servidor?: boolean | null;
  created_at: string | null;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Traduz a resposta do Zapp sem repassar corpo cru (nao vaza destino nem chave). */
function erroDoZapp(status: number): string {
  if (status === 401) return "Credencial da integracao do Zapp recusada.";
  if (status === 403) return "Integracao do Zapp sem permissao para este projeto.";
  if (status === 404) return "Porta de envio do Zapp inexistente.";
  if (status === 429) return "Zapp limitou o envio; tentar novamente em instantes.";
  if (status === 503) return "Canal do Zapp nao configurado ou WhatsApp desconectado.";
  if (status >= 500) return "Zapp recusou o envio.";
  return `Zapp respondeu ${status}.`;
}

/**
 * Chama `external-send-message` com o corpo da acao. A porta (versao publicada,
 * lida do bundle em 2026-12-21) tem UM gate: `x-cron-secret` com o hash em
 * `external_project_keys` ou o `EXTERNAL_SEND_SECRET` do Zapp. O
 * `Authorization: Bearer` nao existe nela - manter esse cabecalho junto de um
 * `x-cron-secret` invalido so servia para o 401 parecer falta de token.
 */
function chamarEnvio(
  deps: ZappDeps,
  corpo: Record<string, unknown>,
): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (deps.envioSecret) headers["x-cron-secret"] = deps.envioSecret;
  return deps.fetcher(deps.envioUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({ project: deps.envioProjeto ?? projetoConfigurado(), ...corpo }),
  });
}

/**
 * Recusas da porta Zapp para um destinatario individual. Medido em 2026-12-21:
 * o espelho `external_collaborators` de producao nao tem numero nenhum do
 * projeto `promo_gifts` e a busca por `dp_colaborador_id` quebra (coluna ainda
 * nao existe la); o telefone avulso e recusado por desenho. Quando isso
 * acontece, o grupo do departamento e o destino que entrega.
 */
const RECUSAS_DE_DESTINATARIO = new Set([
  "colaborador_desconhecido",
  "colaborador_sem_whatsapp",
  "telefone_nao_aceito",
  "destinatario_invalido",
]);

function recusaDeDestinatario(motivo: string | null): boolean {
  if (!motivo) return false;
  const texto = motivo.toLowerCase();
  for (const codigo of RECUSAS_DE_DESTINATARIO) {
    if (texto.includes(codigo)) return true;
  }
  return texto.includes("nenhum destinatario resolvido");
}

interface RespostaEnvio {
  ok: boolean;
  status: number;
  motivo: string | null;
  erro: string | null;
  idExterno: string | null;
}

/** Interpreta a resposta de `send` sem repassar o corpo cru. */
async function interpretarRespostaEnvio(resposta: Response): Promise<RespostaEnvio> {
  if (!resposta.ok) {
    const detalhe = await resposta.text().catch(() => "");
    const motivo = motivoDoZapp(detalhe);
    return {
      ok: false,
      status: resposta.status,
      motivo,
      erro: `${erroDoZapp(resposta.status)}${motivo ? ` ${motivo}` : ""}`.trim(),
      idExterno: null,
    };
  }
  const body = await resposta.json().catch(() => ({})) as {
    results?: ResultadoDestino[];
  };
  const linha = Array.isArray(body?.results) ? body.results[0] : undefined;
  const aceito = linha?.status === "sent" || linha?.status === "duplicate";
  if (aceito) {
    return {
      ok: true,
      status: resposta.status,
      motivo: null,
      erro: null,
      idExterno: typeof linha?.ref === "string" ? linha.ref : null,
    };
  }
  const motivo = linha?.error_code ?? null;
  return {
    ok: false,
    status: resposta.status,
    motivo,
    erro: motivo
      ? `Zapp recusou o envio (${motivo}).`
      : "Zapp nao entregou a mensagem para este destino.",
    idExterno: null,
  };
}

/**
 * Reduz a resposta do Zapp a uma frase curta para `zapp_mensagens.erro`. A porta
 * responde `{ "error": "..." }` (recusa) ou `{ "ok": false, "message": "..." }`;
 * qualquer outra forma fica sem motivo, e o erro volta a ser so o HTTP.
 */
function motivoDoZapp(corpo: string): string | null {
  if (!corpo.trim()) return null;
  let dados: Record<string, unknown>;
  try {
    dados = JSON.parse(corpo) as Record<string, unknown>;
  } catch {
    return corpo.trim().slice(0, 160);
  }
  for (const chave of ["error", "message", "motivo", "detail", "error_message"]) {
    const valor = dados[chave];
    if (typeof valor === "string" && valor.trim()) return valor.trim().slice(0, 160);
  }
  // Recusa por destinatario: `{ ok: false, results: [{ ref, status: "failed", error_code }] }`.
  // Medido em 2026-12-17: o envio por telefone voltou 400 com `error_code` dentro
  // de `results`, sem nenhuma chave de topo, e o registro ficou "Zapp respondeu 400."
  // com o motivo cortado no meio do JSON.
  const linhas = Array.isArray(dados.results) ? dados.results : [];
  for (const linha of linhas) {
    if (!linha || typeof linha !== "object") continue;
    const item = linha as Record<string, unknown>;
    for (const chave of ["error_code", "error", "message", "detail"]) {
      const valor = item[chave];
      if (typeof valor === "string" && valor.trim()) return valor.trim().slice(0, 160);
    }
  }
  // Resposta longa sem nenhuma chave conhecida: uma frase curta ainda aponta o
  // caminho, e o registro nao guarda o JSON inteiro cortado no meio.
  return corpo.replace(/\s+/g, " ").trim().slice(0, 160);
}

/** Status por destinatario devolvido por `external-send-message`. */
interface ResultadoDestino {
  ref?: string;
  status?: string;
  error_code?: string | null;
}

/**
 * Envia uma mensagem e registra o resultado. Nunca lanca: o chamador recebe o
 * status para mostrar ao administrador - falha de WhatsApp nao pode derrubar a
 * tela nem sumir sem registro.
 */
export async function enviarMensagem(
  deps: ZappDeps,
  pedido: PedidoEnvio,
): Promise<ResultadoEnvio> {
  const texto = pedido.texto.trim();
  let destinoFinal: string | null = null;
  let destinoNome: string | null = null;
  let perfil: Perfil | null = null;
  let grupo: Grupo | null = null;
  /** Grupo que entrega quando a porta recusa o destinatario individual. */
  let grupoFallback: Grupo | null = null;
  let chaveGrupoFallback: string | null = null;

  if (!texto) {
    return {
      status: "falhou",
      mensagemId: null,
      destino: null,
      erro: "Texto vazio.",
    };
  }

  let chaveGrupo: string | null = null;
  /** Aviso individual entregue pelo grupo do departamento (sem telefone). */
  let viaGrupo = false;
  /** Preenchido quando o destino e' alguem sem conta no Task Gifts. */
  let colaboradorSemContaId: string | null = null;

  if (pedido.semContaId) {
    // Quem ainda nao tem conta aqui nao aparece em `profiles`: vem da tabela de
    // colaboradores do Departamento Pessoal. O proprio id identifica a pessoa,
    // nao existe ambiguidade com perfil.
    const semConta = await deps.repo.colaboradorSemContaPorId(pedido.semContaId);
    if (!semConta || !semConta.ativo) {
      return {
        status: "falhou",
        mensagemId: null,
        destino: null,
        erro: "Colaborador sem conta inexistente.",
      };
    }
    colaboradorSemContaId = semConta.id;
    destinoNome = semConta.nome;
    // A porta do Zapp so entrega para quem esta no espelho do DP: o envio
    // individual vai pelo id do cadastro (`collaborator_id`). O grupo do
    // departamento e o que entrega hoje (o espelho de producao nao tem numero
    // nenhum) e cobre a recusa do individual.
    const email = (semConta.email ?? "").trim().toLowerCase();
    const telefone = resolverDestino("contato", semConta.telefone_e164);
    if (!semConta.opt_out_grupo) {
      const grupoDoDepto = await deps.repo.grupoDoDepartamento(semConta.departamento_id);
      const chave = grupoDoDepto
        ? resolverDestino("grupo", grupoDoDepto.jid)
        : null;
      if (grupoDoDepto && chave && grupoDoDepto.group_key) {
        grupoFallback = grupoDoDepto;
        chaveGrupoFallback = grupoDoDepto.group_key;
      }
    }
    // Com telefone no cadastro do DP tenta o individual; sem ele o grupo do
    // departamento entrega direto; sem grupo resta o individual pelo id/e-mail.
    if (telefone) {
      destinoFinal = telefone.destino;
    } else if (grupoFallback !== null && chaveGrupoFallback !== null) {
      const chave = resolverDestino("grupo", grupoFallback.jid);
      if (chave) {
        grupo = grupoFallback;
        chaveGrupo = chaveGrupoFallback;
        destinoFinal = chave.destino;
        viaGrupo = true;
      }
    }
    if (!destinoFinal && email) destinoFinal = email;

    if (!destinoFinal) {
      const motivo = semConta.opt_out_grupo
        ? "Colaborador pediu para nao receber no grupo do departamento e nao tem telefone nem e-mail no cadastro."
        : "Colaborador sem telefone e sem e-mail no cadastro e departamento sem grupo de trabalho ativo no Zapp.";
      await deps.repo.registrarMensagem({
        canal: "contato",
        destino: "-",
        destino_nome: destinoNome,
        texto,
        grupo_id: null,
        usuario_id: null,
        colaborador_sem_conta_id: colaboradorSemContaId,
        solicitante_id: pedido.solicitanteId ?? null,
        notificacao_id: pedido.notificacaoId ?? null,
        status: "sem_destino",
        erro: motivo,
        saiu_do_servidor: false,
      }).catch(() => null);
      return { status: "sem_destino", mensagemId: null, destino: null, erro: motivo };
    }
  } else if (pedido.canal === "grupo") {
    grupo = pedido.grupoId ? await deps.repo.grupoPorId(pedido.grupoId) : null;
    if (!grupo || !grupo.ativo) {
      return {
        status: "falhou",
        mensagemId: null,
        destino: null,
        erro: "Grupo de trabalho inexistente ou inativo.",
      };
    }
    const resolvido = resolverDestino("grupo", grupo.jid);
    if (!resolvido || !grupo.group_key) {
      return {
        status: "falhou",
        mensagemId: null,
        destino: null,
        erro: "O endereco cadastrado para o grupo nao e valido.",
      };
    }
    destinoFinal = resolvido.destino;
    chaveGrupo = grupo.group_key;
    destinoNome = grupo.nome;
  } else {
    perfil = pedido.usuarioId
      ? await deps.repo.perfilPorId(pedido.usuarioId)
      : null;
    if (!perfil) {
      return {
        status: "falhou",
        mensagemId: null,
        destino: null,
        erro: "Colaborador inexistente.",
      };
    }
    destinoNome = perfil.display_name;
    const email = perfil.email?.trim().toLowerCase() ?? null;
    // O cadastro do DP e quem guarda departamento e e-mail: `team_members` so
    // existe para quem tem conta, entao o perfil sozinho nao alcanca o grupo
    // do departamento de quem chegou agora.
    const doDepartamento = email
      ? await deps.repo.colaboradorSemContaPorEmail(email).catch(() => null)
      : null;
    const cadastro = doDepartamento && doDepartamento.ativo ? doDepartamento : null;
    if (cadastro) colaboradorSemContaId = cadastro.id;
    // Grupo do departamento (pelo cadastro do DP) ou grupo do proprio
    // colaborador: entrega hoje e fallback do destino individual.
    if (cadastro && !cadastro.opt_out_grupo) {
      const doCadastro = await deps.repo.grupoDoDepartamento(cadastro.departamento_id);
      const chaveCadastro = doCadastro
        ? resolverDestino("grupo", doCadastro.jid)
        : null;
      if (doCadastro && chaveCadastro && doCadastro.group_key) {
        grupoFallback = doCadastro;
        chaveGrupoFallback = doCadastro.group_key;
      }
    }
    if (grupoFallback === null) {
      const doColaborador = await deps.repo.grupoDoColaborador(perfil.id);
      const chave = doColaborador ? resolverDestino("grupo", doColaborador.jid) : null;
      if (doColaborador && chave && doColaborador.group_key) {
        grupoFallback = doColaborador;
        chaveGrupoFallback = doColaborador.group_key;
      }
    }
    // Com telefone no cadastro do DP tenta o individual pelo id do cadastro;
    // sem ele o grupo do departamento/colaborador entrega direto; sem grupo
    // resta o individual pelo e-mail do perfil (a porta busca no espelho por
    // e-mail ou id do DP). Telefone de perfil nunca esta no espelho do Zapp e
    // volta `telefone_nao_aceito` - nao e tentado.
    const telefoneCadastro = cadastro
      ? resolverDestino("contato", cadastro.telefone_e164)
      : null;
    if (telefoneCadastro) {
      destinoFinal = telefoneCadastro.destino;
    } else if (grupoFallback !== null && chaveGrupoFallback !== null) {
      const chave = resolverDestino("grupo", grupoFallback.jid);
      if (chave) {
        grupo = grupoFallback;
        chaveGrupo = chaveGrupoFallback;
        destinoFinal = chave.destino;
        viaGrupo = true;
      }
    }
    if (!destinoFinal && email && email.includes("@")) destinoFinal = email;

    if (!destinoFinal) {
      const motivo = "Colaborador sem telefone, sem e-mail e sem grupo de trabalho no departamento.";
      await deps.repo.registrarMensagem({
        canal: "contato",
        destino: "-",
        destino_nome: destinoNome,
        texto,
        grupo_id: null,
        usuario_id: perfil.id,
        solicitante_id: pedido.solicitanteId ?? null,
        notificacao_id: pedido.notificacaoId ?? null,
        status: "sem_destino",
        erro: motivo,
        saiu_do_servidor: false,
      }).catch(() => null);
      return {
        status: "sem_destino",
        mensagemId: null,
        destino: null,
        erro: motivo,
      };
    }
  }

  // Aviso individual que saiu pelo grupo e' logado como `grupo`: a coluna
  // `destino` passa a ser o JID, e o CHECK `zapp_mensagens_destino_coerente`
  // recusa JID em linha de canal `contato` (perderia o registro e o dedupe).
  const canalLog = pedido.canal === "grupo" || viaGrupo ? "grupo" : "contato";
  const mensagemId = await deps.repo.registrarMensagem({
    canal: canalLog,
    destino: destinoFinal as string,
    destino_nome: destinoNome,
    texto,
    grupo_id: grupo?.id ?? null,
    usuario_id: perfil?.id ?? null,
    colaborador_sem_conta_id: colaboradorSemContaId,
    solicitante_id: pedido.solicitanteId ?? null,
    notificacao_id: pedido.notificacaoId ?? null,
    status: "pendente",
  });

  // Sem registro nao ha dedupe: o cron veria o aviso como novo e o reenviaria a
  // cada rodada. Falha de gravacao para aqui, antes de chegar ao WhatsApp.
  if (!mensagemId) {
    return {
      status: "falhou",
      mensagemId: null,
      destino: destinoFinal,
      erro: "O aviso nao foi registrado e por isso nao foi enviado.",
    };
  }

  if (!temCredencialDeEnvio(deps)) {
    if (mensagemId) {
      await deps.repo.atualizarMensagem(mensagemId, {
        status: "zapp_indisponivel",
        erro: "Integracao com o Zapp sem credencial nesta edge.",
      }).catch(() => null);
    }
    return {
      status: "zapp_indisponivel",
      mensagemId,
      destino: destinoFinal,
      erro: "Integracao com o Zapp sem credencial configurada.",
    };
  }

  try {
    const requestId = mensagemId ?? crypto.randomUUID();
    const corpo: Record<string, unknown> = {
      action: "send",
      audience: pedido.canal === "grupo" || viaGrupo ? "group" : "collaborator",
      text: texto,
      // Idempotencia no Zapp: o mesmo pedido nao vira duas mensagens.
      request_id: requestId,
    };
    if (pedido.canal === "grupo" || viaGrupo) {
      corpo.group_keys = [chaveGrupo];
    } else if (colaboradorSemContaId) {
      // A porta do Zapp so entrega para quem esta no espelho do DP. Telefone
      // avulso volta `telefone_nao_aceito` e e-mail fora do espelho volta
      // `colaborador_desconhecido`; o id do cadastro do DP e o destino
      // individual, e o grupo do departamento cobre a recusa.
      corpo.recipients = [{ collaborator_id: colaboradorSemContaId }];
    } else {
      corpo.recipients = [{ email: destinoFinal }];
    }

    let resultado = await interpretarRespostaEnvio(await chamarEnvio(deps, corpo));
    let destinoEntregue = destinoFinal as string;

    // O espelho de producao nao tem numero nenhum e a busca por
    // `dp_colaborador_id` falha (coluna ausente): a recusa do individual nao
    // pode esconder o grupo do departamento, que a porta entrega.
    if (
      !resultado.ok && !viaGrupo && pedido.canal !== "grupo" &&
      recusaDeDestinatario(resultado.motivo) &&
      grupoFallback !== null && chaveGrupoFallback !== null
    ) {
      const chave = resolverDestino("grupo", grupoFallback.jid);
      if (chave) {
        const recusaIndividual = resultado.erro ?? "Zapp recusou o destinatario.";
        const peloGrupo = await interpretarRespostaEnvio(
          await chamarEnvio(deps, {
            action: "send",
            audience: "group",
            text: texto,
            request_id: requestId,
            group_keys: [chaveGrupoFallback],
          }),
        );
        if (peloGrupo.ok) {
          resultado = peloGrupo;
          destinoEntregue = chave.destino;
          viaGrupo = true;
          if (mensagemId) {
            // A linha passa a ser do grupo: o CHECK de coerencia recusa JID em
            // linha `contato`, entao canal, destino e grupo mudam juntos.
            await deps.repo.atualizarMensagem(mensagemId, {
              status: "pendente",
              canal: "grupo",
              destino: chave.destino,
              grupo_id: grupoFallback.id,
            }).catch(() => null);
          }
        } else {
          resultado = {
            ...peloGrupo,
            erro:
              `${recusaIndividual} Nao entregue pelo grupo: ${peloGrupo.erro ?? "sem motivo"}`.slice(0, 300),
          };
        }
      }
    }

    if (!resultado.ok) {
      const erro = (resultado.erro ?? "Zapp recusou o envio.").slice(0, 300);
      if (mensagemId) {
        await deps.repo.atualizarMensagem(mensagemId, {
          status: "falhou",
          erro,
          saiu_do_servidor: true,
        }).catch(() => null);
      }
      return { status: "falhou", mensagemId, destino: destinoFinal, erro };
    }

    if (mensagemId) {
      await deps.repo.atualizarMensagem(mensagemId, {
        status: "enviado",
        erro: null,
        saiu_do_servidor: true,
        id_externo: resultado.idExterno,
      }).catch(() => null);
    }
    return {
      status: "enviado",
      mensagemId,
      destino: destinoEntregue,
      erro: null,
      ...(viaGrupo ? { viaGrupo: true } : {}),
    };
  } catch (erro) {
    const textoErro = erro instanceof Error ? erro.message : "Falha de rede.";
    if (mensagemId) {
      await deps.repo.atualizarMensagem(mensagemId, {
        status: "zapp_indisponivel",
        erro: textoErro.slice(0, 300),
      }).catch(() => null);
    }
    return {
      status: "zapp_indisponivel",
      mensagemId,
      destino: destinoFinal,
      erro: textoErro.slice(0, 300),
    };
  }
}

/**
 * Notificacao interna vira mensagem de WhatsApp uma unica vez.
 * A unique index em `notificacao_id` e a garantia: duas execucoes do cron nao
 * duplicam o que o colaborador recebe.
 */
export async function notificarPendentes(
  deps: ZappDeps,
): Promise<{ tentadas: number; enviadas: number; semDestino: number; emEspera: number }> {
  const pendentes = await deps.repo.notificacoesSemEnvio(LIMITE_NOTIFICACOES);
  // Aviso ja tentado ha menos de uma hora sai do lote antes de ocupar vaga: o
  // cron de 5 min pegava sempre os mesmos tres, nada saia e nada contava como
  // sem destino.
  const recentes = await deps.repo
    .tentativasRecentes(
      pendentes.map((notificacao) => notificacao.id),
      INTERVALO_REPETICAO_MINUTOS,
    )
    .catch(() => [] as AvisoJaTentado[]);
  const emEsperaPorAviso = new Map(recentes.map((linha) => [linha.notificacao_id, linha]));
  let enviadas = 0;
  let semDestino = 0;
  let emEspera = 0;
  const semPerfil: string[] = [];
  for (const notificacao of pendentes) {
    const espera = emEsperaPorAviso.get(notificacao.id);
    if (espera) {
      emEspera++;
      continue;
    }
    const perfil = await deps.repo.perfilPorId(notificacao.user_id);
    // Aviso para usuario que nao existe mais nunca teria destino e ocuparia uma
    // vaga do lote em toda rodada: encerra a linha de uma vez.
    if (!perfil) {
      semPerfil.push(notificacao.id);
      continue;
    }
    const resultado = await enviarMensagem(deps, {
      canal: "contato",
      texto: textoDaNotificacao(notificacao.title, notificacao.message),
      usuarioId: perfil.id,
      notificacaoId: notificacao.id,
    });
    if (resultado.status === "enviado") enviadas++;
    if (resultado.status === "sem_destino") semDestino++;
    // Ja tentado e ainda dentro do intervalo de repeticao: nao saiu, mas
    // tambem nao e' caso de "sem destino". Contar separado impede o resumo de
    // dizer "zero sem destino" enquanto nada chega ao colaborador.
    if (resultado.status === "ja_tentado") emEspera++;
  }
  if (semPerfil.length > 0) {
    await deps.repo.descartarNotificacoes(
      semPerfil,
      "Destinatario do aviso nao existe mais: notificacao orfa.",
    ).catch(() => null);
  }
  return { tentadas: pendentes.length, enviadas, semDestino, emEspera };
}

export async function diagnosticar(deps: ZappDeps): Promise<Response> {
  if (!temCredencialDeEnvio(deps)) {
    return json(
      {
        ok: false,
        motivo: "Integracao com o Zapp sem credencial nesta edge.",
        conexao: "desconhecida",
      },
      200,
    );
  }
  try {
    // `action: list` prova credencial e catalogo na mesma chamada: se o segredo
    // estiver errado o Zapp devolve 401 antes de responder qualquer destino.
    const resposta = await chamarEnvio(deps, { action: "list" });
    if (!resposta.ok) {
      return json({
        ok: false,
        motivo: erroDoZapp(resposta.status),
        conexao: "desconhecida",
      });
    }
    const corpo = await resposta.json().catch(() => ({})) as {
      ok?: unknown;
      collaborators?: unknown[];
      groups?: unknown[];
    };
    // `ok: false` com HTTP 200 existe na porta: "nenhum destinatario resolvido"
    // volta como lote vazio. Chamar isso de "conectada" mascarou o canal quebrado
    // durante todo o diagnostico de 2026-12-15.
    if (corpo?.ok === false) {
      return json({
        ok: false,
        motivo: "O Zapp respondeu, mas sem catalogo para este projeto.",
        conexao: "inconsistente",
      });
    }
    const colaboradores = Array.isArray(corpo?.collaborators)
      ? corpo.collaborators.length
      : 0;
    const grupos = Array.isArray(corpo?.groups) ? corpo.groups.length : 0;
    return json({
      ok: true,
      conexao: "conectada",
      provedor: "zapp",
      projeto: deps.envioProjeto ?? projetoConfigurado(),
      colaboradores,
      grupos,
      // Sem grupo de trabalho cadastrado nenhum aviso de departamento sai: o
      // painel precisa dizer isso em vez de mostrar "conectada" e falhar depois.
      aviso: grupos === 0
        ? "Nenhum grupo de trabalho ativo no Zapp para este projeto."
        : null,
    });
  } catch (erro) {
    return json({
      ok: false,
      motivo: erro instanceof Error
        ? erro.message.slice(0, 200)
        : "Falha de rede.",
      conexao: "desconhecida",
    });
  }
}

export interface GrupoParaSalvar {
  id?: string | null;
  nome: string;
  groupKey: string;
  jid: string;
  departamentoId?: string | null;
  ativo?: boolean;
  observacao?: string | null;
}

export interface ResultadoGrupo {
  ok: boolean;
  id: string | null;
  erro: string | null;
}

/**
 * Grupo de trabalho vive no Zapp (`external_groups`): gravar so aqui deixaria
 * a tela mostrando um grupo que o envio nao conhece. Grava la primeiro e so
 * entao espelha aqui, para o painel nunca apontar para um grupo inexistente.
 */
export async function salvarGrupoNoZapp(
  deps: ZappDeps,
  grupo: GrupoParaSalvar,
): Promise<ResultadoGrupo> {
  const nome = grupo.nome.trim();
  if (nome.length < 2) {
    return { ok: false, id: null, erro: "Nome do grupo muito curto." };
  }
  if (!grupo.groupKey.trim()) {
    return { ok: false, id: null, erro: "Chave do grupo no Zapp obrigatoria." };
  }
  if (!/^[0-9]{10,25}(-[0-9]{1,25})?@g\.us$/.test(grupo.jid.trim())) {
    return { ok: false, id: null, erro: "O JID do grupo deve terminar em @g.us." };
  }
  if (!temCredencialDeEnvio(deps)) {
    return { ok: false, id: null, erro: "Integracao com o Zapp sem credencial." };
  }
  try {
    const resposta = await chamarEnvio(deps, {
      action: "upsert_group",
      group_key: grupo.groupKey.trim(),
      display_name: nome,
      wa_jid: grupo.jid.trim(),
      active: grupo.ativo !== false,
    });
    if (!resposta.ok) {
      return { ok: false, id: null, erro: erroDoZapp(resposta.status) };
    }
    return await deps.repo.salvarGrupo({
      id: grupo.id ?? null,
      nome,
      group_key: grupo.groupKey.trim(),
      jid: grupo.jid.trim(),
      departamento_id: grupo.departamentoId ?? null,
      ativo: grupo.ativo !== false,
      observacao: grupo.observacao ?? null,
    });
  } catch (erro) {
    return {
      ok: false,
      id: null,
      erro: erro instanceof Error ? erro.message.slice(0, 200) : "Falha de rede.",
    };
  }
}

/** Desativa no Zapp e remove o espelho: grupo fora do Zapp nao recebe nada. */
export async function excluirGrupoNoZapp(
  deps: ZappDeps,
  grupoId: string,
): Promise<ResultadoGrupo> {
  const grupo = await deps.repo.grupoPorId(grupoId);
  if (!grupo) {
    return { ok: false, id: null, erro: "Grupo inexistente." };
  }
  if (!temCredencialDeEnvio(deps)) {
    return { ok: false, id: null, erro: "Integracao com o Zapp sem credencial." };
  }
  try {
    const resposta = await chamarEnvio(deps, {
      action: "upsert_group",
      group_key: grupo.group_key,
      display_name: grupo.nome,
      wa_jid: grupo.jid,
      active: false,
    });
    if (!resposta.ok) {
      return { ok: false, id: null, erro: erroDoZapp(resposta.status) };
    }
    await deps.repo.excluirGrupo(grupoId);
    return { ok: true, id: grupoId, erro: null };
  } catch (erro) {
    return {
      ok: false,
      id: null,
      erro: erro instanceof Error ? erro.message.slice(0, 200) : "Falha de rede.",
    };
  }
}
// ---------------------------------------------------------------------------
// Camada HTTP: autorizacao, repositorio Supabase e roteamento das acoes.
// ---------------------------------------------------------------------------

/**
 * Recorte do client Supabase que este arquivo usa. O builder real e encadeavel
 * e "thenable"; declarar so os passos usados evita depender do schema gerado
 * (que aqui vem vazio) e mantem o teste com stub possivel.
 */
interface ResultadoDb {
  data: unknown;
  error: unknown;
}

interface ConsultaDb extends PromiseLike<ResultadoDb> {
  eq: (coluna: string, valor: unknown) => ConsultaDb;
  gte: (coluna: string, valor: unknown) => ConsultaDb;
  gt: (coluna: string, valor: unknown) => ConsultaDb;
  in: (coluna: string, valores: readonly string[]) => ConsultaDb;
  ilike: (coluna: string, padrao: string) => ConsultaDb;
  order: (coluna: string, opcoes?: { ascending?: boolean }) => ConsultaDb;
  limit: (quantidade: number) => ConsultaDb;
  select: (colunas: string) => ConsultaDb;
  maybeSingle: () => ResultadoDb;
  single: () => ResultadoDb;
}

interface TabelaDb {
  select: (colunas: string) => ConsultaDb;
  insert: (valores: unknown) => {
    select: (colunas: string) => ConsultaDb;
    then: PromiseLike<ResultadoDb>["then"];
  };
  upsert: (
    valores: unknown,
    opcoes?: { onConflict?: string },
  ) => { select: (colunas: string) => ConsultaDb };
  update: (
    valores: unknown,
  ) => { eq: (coluna: string, valor: unknown) => ConsultaDb };
  delete: () => { eq: (coluna: string, valor: unknown) => PromiseLike<ResultadoDb> };
}

interface DbClient {
  from: (tabela: string) => TabelaDb;
}

export function criarRepositorio(entrada: unknown): Repositorio {
  const client = entrada as DbClient;
  return {
    async perfilPorId(id) {
      // `public.profiles` nao tem a coluna `user_id`: a chave primaria JA E' o id
      // do auth.users. Pedir `user_id` aqui fazia o PostgREST responder 400 e o
      // perfil chegava nulo em toda chamada, sem erro visivel.
      const { data } = await client.from("profiles")
        .select("id, display_name, phone, email")
        .eq("id", id).maybeSingle();
      return (data as Perfil | null) ?? null;
    },
    async grupoPorId(id) {
      const { data } = await client.from("zapp_grupos_trabalho")
        .select("id, nome, group_key, jid, ativo, departamento_id")
        .eq("id", id).maybeSingle();
      return (data as Grupo | null) ?? null;
    },
    /**
     * O departamento do colaborador sai de `team_members` e o grupo de
     * `zapp_grupos_trabalho`; o opt-out (`colaborador_grupo_suprimento`) e' lido
     * antes para o colaborador que recusou o aviso coletivo nao receber nada do
     * grupo. Duas leituras simples em vez de RPC: o stub do teste continua curto.
     */
    async grupoDoColaborador(usuarioId) {
      const { data: suprimido } = await client.from("colaborador_grupo_suprimento")
        .select("usuario_id").eq("usuario_id", usuarioId).maybeSingle();
      if (suprimido) return null;
      const { data: vinculos } = await client.from("team_members")
        .select("department_id").eq("user_id", usuarioId);
      const departamentos = ((vinculos ?? []) as { department_id: string | null }[])
        .map((v) => v.department_id)
        .filter((id): id is string => Boolean(id));
      for (const departamento of departamentos) {
        const { data } = await client.from("zapp_grupos_trabalho")
          .select("id, nome, group_key, jid, ativo, departamento_id")
          .eq("departamento_id", departamento)
          .eq("ativo", true)
          .order("nome")
          .limit(1)
          .maybeSingle();
        if (data) return data as Grupo;
      }
      return null;
    },
    async colaboradorSemContaPorId(id) {
      const { data } = await client.from("colaboradores_sem_conta")
        .select("id, nome, email, telefone_e164, departamento_id, opt_out_grupo, ativo")
        .eq("id", id).maybeSingle();
      return (data as ColaboradorSemConta | null) ?? null;
    },
    async colaboradorSemContaPorEmail(email) {
      const alvo = email.trim().toLowerCase();
      if (!alvo) return null;
      const { data } = await client.from("colaboradores_sem_conta")
        .select("id, nome, email, telefone_e164, departamento_id, opt_out_grupo, ativo")
        .ilike("email", alvo).maybeSingle();
      return (data as ColaboradorSemConta | null) ?? null;
    },
    async grupoDoDepartamento(departamentoId) {
      const { data } = await client.from("zapp_grupos_trabalho")
        .select("id, nome, group_key, jid, ativo, departamento_id")
        .eq("departamento_id", departamentoId)
        .eq("ativo", true)
        .order("nome")
        .limit(1)
        .maybeSingle();
      return (data as Grupo | null) ?? null;
    },
    async gruposAtivos() {
      const { data } = await client.from("zapp_grupos_trabalho")
        .select("id, nome, group_key, jid, ativo, departamento_id")
        .eq("ativo", true).order("nome");
      return (data ?? []) as Grupo[];
    },
    async registrarMensagem(linha) {
      const { data, error } = await client.from("zapp_mensagens")
        .insert(linha).select("id").single();
      if (error) {
        // `notificacao_id` unico (indice parcial): a notificacao ja tem linha -
        // tentativa anterior que ficou `sem_destino`/`falhou` ou execucao
        // concorrente do cron. Reaproveita a mesma linha em vez de perder o
        // resultado do novo envio: o id volta igual, entao o `request_id` do
        // Zapp tambem e' o mesmo e ele nao entrega duas vezes.
        if (!linha.notificacao_id) return null;
        // A linha reaproveitada guarda o resultado da tentativa nova, nao o da
        // anterior: sem zerar a marca, um aviso que falhou sem chegar ao Zapp
        // (`saiu_do_servidor: false`) ficava travado para sempre. `created_at`
        // vira "ultima tentativa": e' ele que libera a repeticao, e sem isso a
        // segunda chance de um erro transitorio do canal nunca chegava.
        const { data: existente } = await client.from("zapp_mensagens")
          .update({
            destino: linha.destino,
            destino_nome: linha.destino_nome,
            canal: linha.canal,
            grupo_id: linha.grupo_id,
            texto: linha.texto,
            status: linha.status,
            erro: linha.erro ?? null,
            saiu_do_servidor: linha.saiu_do_servidor ?? null,
            created_at: new Date().toISOString(),
          })
          .eq("notificacao_id", linha.notificacao_id)
          .select("id").maybeSingle();
        return existente ? String((existente as { id: string }).id) : null;
      }
      return (data as { id: string }).id;
    },
    async atualizarMensagem(id, patch) {
      await client.from("zapp_mensagens").update(patch).eq("id", id);
    },
    async notificacoesSemEnvio(limite, horas = JANELA_DAS_NOTIFICACOES_HORAS) {
      const desde = new Date(Date.now() - horas * 3600_000).toISOString();
      const { data } = await client.from("notifications")
        .select("id, user_id, title, message, created_at")
        .gt("created_at", desde)
        .order("created_at", { ascending: false })
        .limit(limite * 4);
      const recentes = (data ?? []) as NotificacaoPendente[];
      if (recentes.length === 0) return [];
      const ids: string[] = recentes.map((n: NotificacaoPendente) => n.id);
      // So `enviado` encerra o aviso. Linha `sem_destino`/`falhou` continua
      // pendente de proposito: quando o colaborador ganha telefone (ou o Zapp
      // volta), a proxima rodada do cron entrega - antes, a primeira tentativa
      // virava uma linha e o aviso nunca mais era tentado.
      const { data: jaEnviadas } = await client.from("zapp_mensagens")
        .select("notificacao_id, status, saiu_do_servidor, destino, created_at, updated_at")
        .in("notificacao_id", ids);
      const linhas = (jaEnviadas ?? []) as {
        notificacao_id: string | null;
        status: string;
        saiu_do_servidor?: boolean | null;
        destino?: string | null;
        created_at: string | null;
        updated_at?: string | null;
      }[];
      const enviadas = new Set<string>(
        linhas
          .filter((linha) => linha.status === "enviado")
          .map((linha): string | null => linha.notificacao_id)
          .filter((valor): valor is string => valor !== null),
      );
      // Uma tentativa so e' repetida depois do intervalo minimo: sem isso os
      // mesmos 25 avisos em `falhou` voltavam a cada 5 minutos, gastavam
      // mensagens e nao deixavam o aviso novo passar.
      const desdeRepeticao = new Date(Date.now() - INTERVALO_REPETICAO_MINUTOS * 60_000)
        .toISOString();
      // `sem_destino`/telefone-e-mail ausente nao melhoram sozinhos: o mesmo
      // colaborador sem cadastro voltava a fila a cada hora, batia no Zapp e virava
      // `falhou` para sempre (producao 15/12/2026: seis avisos em 400 por hora).
      // `falhou` que nunca saiu do servidor (`saiu_do_servidor: false`) e' o mesmo
      // caso: so volta quando alguem corrige o cadastro, e a correcao chega como
      // aviso novo. Repeticao fica para quem de fato saiu e o recibo ficou pendente.
      const soComCadastro = new Set(["sem_destino", "telefone_ausente", "email_ausente"]);
      const repetivel = new Set<string>(
        linhas
          .filter((linha) =>
            linha.notificacao_id !== null && linha.status !== "enviado" &&
            !soComCadastro.has(linha.status) &&
            linha.saiu_do_servidor !== false &&
            ((linha.updated_at ?? linha.created_at) ?? "") <= desdeRepeticao
          )
          .map((linha): string => linha.notificacao_id as string),
      );
      const jaTentadas = new Set<string>(
        linhas
          .map((linha): string | null => linha.notificacao_id)
          .filter((valor): valor is string => valor !== null),
      );
      // Aviso que nunca chegou ao Zapp vai na frente: sem isso, avisos velhos
      // em `falhou` ocupam todas as rodadas e o aviso novo espera a fila
      // antiga andar.
      const pendentes = recentes.filter((n) => !enviadas.has(n.id));
      const novas = pendentes.filter((n) => !jaTentadas.has(n.id));
      const repetidas = pendentes.filter((n) => repetivel.has(n.id));
      // Destinatario quebrado nao ocupa o lote para sempre: tres avisos com o
      // mesmo `destino` em `falhou` e o que ele precisa saber; do quarto em
      // diante nao ha cadastro novo que justifique (a tabela e' append-only por
      // `notificacao_id`, entao cada aviso tem no maximo uma linha).
      const porDestino = new Map<string, number>();
      for (const linha of linhas) {
        const chave = linha.notificacao_id === null ? null : (linha.destino ?? "").trim().toLowerCase();
        if (!chave || linha.status === "enviado") continue;
        porDestino.set(chave, (porDestino.get(chave) ?? 0) + 1);
      }
      const excedentes = new Set<string>();
      for (const linha of linhas) {
        if (linha.notificacao_id === null || linha.status !== "falhou" || linha.saiu_do_servidor === false) continue;
        const chave = (linha.destino ?? "").trim().toLowerCase();
        if (!chave) continue;
        const contagem = porDestino.get(chave) ?? 0;
        porDestino.set(chave, contagem - 1);
        if (contagem > AVISOS_POR_DESTINATARIO) excedentes.add(linha.notificacao_id);
      }
      const cabe = (notificacao: NotificacaoPendente) => !excedentes.has(notificacao.id);
      return [...novas.filter(cabe), ...repetidas.filter(cabe)].slice(0, limite);
    },
    async tentativasRecentes(ids, minutos) {
      if (ids.length === 0) return [];
      const desde = new Date(Date.now() - minutos * 60_000).toISOString();
      const { data } = await client.from("zapp_mensagens")
        .select("notificacao_id, status, destino_nome, erro, saiu_do_servidor, created_at, updated_at")
        .in("notificacao_id", ids)
        .gt("updated_at", desde)
        .order("created_at", { ascending: false });
      // `sem_destino` fica fora: repetir a cada rodada com o mesmo cadastro nao
      // muda nada e so ocupa o lote (o colaborador precisa de telefone ou de um
      // grupo no departamento). `falhou` fica: pode ter sido erro transitorio do
      // canal e o aviso precisa de nova chance depois do intervalo minimo.
      return ((data ?? []) as AvisoJaTentado[]).filter((linha) =>
        linha.notificacao_id !== null && linha.status !== "enviado" &&
        linha.status !== "sem_destino"
      );
    },
    async descartarNotificacoes(ids, motivo) {
      if (ids.length === 0) return;
      // Aviso cujo destinatario nao existe mais ocupava uma vaga do lote a cada
      // rodada e nunca saia da fila: `notifications.user_id` nao tem FK, entao
      // apagar o usuario deixava a notificacao apontando para o vazio.
      const agora = new Date().toISOString();
      const { data } = await client.from("zapp_mensagens")
        .select("id").in("notificacao_id", ids);
      const existentes = (data ?? []) as { id: string }[];
      if (existentes.length > 0) {
        for (const linha of existentes) {
          await client.from("zapp_mensagens")
            .update({ status: "falhou", erro: motivo, updated_at: agora })
            .eq("id", linha.id);
        }
        return;
      }
      const { error } = await client.from("zapp_mensagens").insert(
        ids.map((id) => ({
          canal: "contato",
          destino: "-",
          destino_nome: null,
          texto: "(destinatario inexistente)",
          grupo_id: null,
          usuario_id: null,
          solicitante_id: null,
          notificacao_id: id,
          // O CHECK `zapp_mensagens_destino_coerente` so aceita `destino = '-'`
          // com `sem_destino`: gravar `falhou` aqui fazia o insert ser recusado
          // em silencio e o aviso orfao voltava em toda rodada, para sempre.
          status: "sem_destino",
          erro: motivo,
          created_at: agora,
          updated_at: agora,
        })),
      );
      // O erro do insert nao lancava excecao: um CHECK recusando a linha deixava
      // o aviso orfao voltando em toda rodada sem nenhum sinal no resumo.
      if (error) {
        const detalhe = (error as { message?: string }).message ?? "erro sem mensagem";
        throw new Error(`Nao foi possivel encerrar o aviso orfao: ${detalhe}`);
      }
    },
    async papeisDoUsuario(userId) {
      const { data } = await client.from("user_roles")
        .select("role").eq("user_id", userId);
      const linhas = (data ?? []) as { role: string }[];
      return linhas.map((linha): string => String(linha.role));
    },
    async salvarGrupo(grupo) {
      const campos = {
        nome: grupo.nome,
        group_key: grupo.group_key,
        jid: grupo.jid,
        departamento_id: grupo.departamento_id,
        ativo: grupo.ativo,
        observacao: grupo.observacao,
        updated_at: new Date().toISOString(),
      };
      const { data, error } = grupo.id
        ? await client.from("zapp_grupos_trabalho").update(campos)
          .eq("id", grupo.id).select("id").single()
        : await client.from("zapp_grupos_trabalho").insert(campos)
          .select("id").single();
      if (error) {
        return { ok: false, id: null, erro: "Nao foi possivel gravar o grupo." };
      }
      return { ok: true, id: String((data as { id: string }).id), erro: null };
    },
    async excluirGrupo(id) {
      await client.from("zapp_grupos_trabalho").delete().eq("id", id);
    },
  };
}

function depsDoAmbiente(): ZappDeps {
  const client = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );
  return {
    repo: criarRepositorio(client as unknown),
    fetcher: (url, init) => fetch(url, init),
    envioUrl: Deno.env.get("ZAPP_ENVIO_URL") ?? ZAPP_ENVIO_PADRAO,
    envioSecret: Deno.env.get("EXTERNAL_SEND_SECRET") ?? null,
    // Projeto do Task Gifts no Zapp: os grupos e colaboradores ficam sob este
    // slug. Antes o envio mandava "promo" fixo e o Zapp nao conhece esse projeto,
    // entao nenhum destino era resolvido (400 medido em 2026-12-15).
    envioProjeto: Deno.env.get("ZAPP_PROJETO")?.trim() || ZAPP_PROJETO,
  };
}

function statusHttp(resultado: ResultadoEnvio): number {
  if (resultado.status === "enviado") return 200;
  if (resultado.status === "sem_destino") return 422;
  if (resultado.status === "zapp_indisponivel") return 503;
  return 502;
}

/**
 * O cron envia `x-internal-secret` = `_internal.dispatch_config.cron_secret`
 * (20261224110000_cron_internal_jobs_drift.sql). `guardInternalRequest` de
 * `_shared/security.ts` NAO aceita essa chave â€” ele so valida service role /
 * INTERNAL_FUNCTION_SECRET / CRON_SECRET â€” entao o job levaria 401.
 * Comparacao em tempo constante, percorrendo todos os segredos aceitos.
 */
export function verificarSecretInterno(req: Request): boolean {
  const recebido = (req.headers.get("x-internal-secret") ?? "").trim();
  if (!recebido) return false;
  const aceitos = [
    Deno.env.get("ZAPP_MENSAGENS_CRON_SECRET"),
    Deno.env.get("INTERNAL_FUNCTION_SECRET"),
    Deno.env.get("CRON_SECRET"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  ].filter((valor): valor is string => typeof valor === "string" && valor.length > 0);
  if (aceitos.length === 0) return false;
  const a = new TextEncoder().encode(recebido);
  let igual = false;
  for (const segredo of aceitos) {
    const b = new TextEncoder().encode(segredo);
    let diff = a.length ^ b.length;
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
    }
    if (diff === 0) igual = true;
  }
  return igual;
}

if (import.meta.main) {
  serve(async (req) => {
    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      const deps = depsDoAmbiente();
      // O corpo e lido cru aqui so para a autorizacao rodar ANTES da validacao:
      // quem nao e administracao recebe 403, nao um 422 que revela o contrato.
      const corpoCru = await req.text();

      // Cron e chamadas internas usam o secret; o painel usa a sessao do admin.
      let usuarioId: string | null = null;
      let autorizado = false;

      if (verificarSecretInterno(req)) {
        autorizado = true;
      } else {
        const usuario = await verifyUser(req);
        usuarioId = usuario.id;
        const papeis = await deps.repo.papeisDoUsuario(usuario.id);
        autorizado = papeis.includes("admin") || papeis.includes("manager");
      }

      if (!autorizado) {
        return json(
          { erro: "Somente administracao envia mensagens aos colaboradores." },
          403,
        );
      }

      // Contrato: o corpo passa a ser validado pelo MESMO schema do registro
      // (_shared/contracts/zapp-mensagens.ts) e a recusa sai no formato unico
      // 422. Antes, `req.json().catch(() => ({}))` engolia JSON invalido e a
      // chamada so morria no fim com `{erro: "Acao desconhecida."}` 400 — sem
      // `code` nem `fields`, depois de ja ter consultado papeis no banco.
      let bruto: unknown;
      try {
        bruto = corpoCru.trim() === "" ? {} : JSON.parse(corpoCru);
      } catch {
        return validationErrorResponse(
          buildValidationError({ code: "INVALID_JSON" }),
          { ...corsHeaders, "Content-Type": "application/json" },
        );
      }

      const validado = validateBody(ZappMensagensRequestSchema, bruto, {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
      if (!validado.ok) return validado.response;

      const corpo = validado.data as Record<string, unknown>;
      const acao = corpo.acao as string;

      if (acao === "diagnosticar") {
        return await diagnosticar(deps);
      }

      if (acao === "grupo_salvar" || acao === "grupo_excluir") {
        // Grupo e destino de mensagem: so a administracao mexe.
        if (!autorizado) {
          return json({ erro: "Somente administracao altera grupos." }, 403);
        }
        if (acao === "grupo_excluir") {
          const id = typeof corpo.grupo_id === "string" ? corpo.grupo_id : "";
          if (!id) return json({ erro: "Informe o grupo." }, 400);
          const resultado = await excluirGrupoNoZapp(deps, id);
          return json(resultado, resultado.ok ? 200 : 502);
        }
        const resultado = await salvarGrupoNoZapp(deps, {
          id: typeof corpo.grupo_id === "string" ? corpo.grupo_id : null,
          nome: String(corpo.nome ?? ""),
          groupKey: String(corpo.group_key ?? ""),
          jid: String(corpo.jid ?? ""),
          departamentoId: typeof corpo.departamento_id === "string"
            ? corpo.departamento_id
            : null,
          ativo: corpo.ativo !== false,
          observacao: typeof corpo.observacao === "string"
            ? corpo.observacao
            : null,
        });
        return json(resultado, resultado.ok ? 200 : 400);
      }

      if (acao === "enviar") {
        const canal = corpo.canal === "grupo" ? "grupo" : "contato";
        const resultado = await enviarMensagem(deps, {
          canal,
          texto: String(corpo.texto ?? ""),
          usuarioId: typeof corpo.usuario_id === "string"
            ? corpo.usuario_id
            : null,
          semContaId: typeof corpo.sem_conta_id === "string"
            ? corpo.sem_conta_id
            : null,
          grupoId: typeof corpo.grupo_id === "string" ? corpo.grupo_id : null,
          destinoBruto: typeof corpo.destino === "string"
            ? corpo.destino
            : null,
          solicitanteId: usuarioId,
        });
        return json(resultado, statusHttp(resultado));
      }

      if (acao === "notificar_pendentes") {
        if (usuarioId) {
          return json(
            { erro: "Esta acao roda apenas por agendamento interno." },
            403,
          );
        }
        const resumo = await notificarPendentes(deps);
        return json(resumo, 200);
      }

      return json({ erro: "Acao desconhecida." }, 400);
    } catch (erro) {
      return errorResponse(erro);
    }
  });
}
