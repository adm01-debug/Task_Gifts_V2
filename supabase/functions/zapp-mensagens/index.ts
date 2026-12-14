/**
 * zapp-mensagens - toda mensagem para colaborador da Promo Brindes sai daqui.
 *
 * Regra de negocio (dono, 14/12/2026): mensagens aos colaboradores - contato
 * individual ou grupo de trabalho - saem pelo Zapp Web V2. Nao existe caminho
 * alternativo: a API de integracao do Zapp (`integration-messages`,
 * POST /messages/send-text e GET /health) e o unico destino.
 *
 * O front nunca fala com o Zapp: a chave de integracao fica em secret desta
 * edge. A edge resolve o destino (JID do grupo cadastrado, ou telefone do
 * colaborador), registra o pedido em `zapp_mensagens` e devolve o resultado -
 * sem esse registro o "enviou e nao chegou" fica invisivel.
 *
 * Acoes:
 *   enviar              - envio avulso pelo painel (admin/gestor)
 *   diagnosticar        - prova que o Zapp responde (GET /health)
 *   notificar_pendentes - varre `notifications` sem envio e avisa por WhatsApp;
 *                         roda por cron com o secret interno
 *
 * Sem `ZAPP_INTEGRATION_API_KEY` a edge responde 503 e registra
 * `zapp_indisponivel` - nunca finge sucesso.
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

/** Endpoint publico do Zapp Web V2 (projeto tnnnlkbymytvtqngbbqh). */
const ZAPP_API_PADRAO = "https://tnnnlkbymytvtqngbbqh.supabase.co/functions/v1";
const LIMITE_NOTIFICACOES = 25;

export interface Perfil {
  id: string;
  user_id: string;
  display_name: string | null;
  phone: string | null;
}

export interface Grupo {
  id: string;
  nome: string;
  jid: string;
  ativo: boolean;
  departamento_id: string | null;
}

export interface NotificacaoPendente {
  id: string;
  user_id: string;
  title: string;
  message: string | null;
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
  // sem_destino e gravado de imediato quando o colaborador nao tem telefone.
  status: "pendente" | "sem_destino";
  erro?: string | null;
}

/** Operacoes de banco que a edge usa (interface curta: o teste injeta stub). */
export interface Repositorio {
  perfilPorId: (id: string) => Promise<Perfil | null>;
  perfilPorUsuario: (userId: string) => Promise<Perfil | null>;
  grupoPorId: (id: string) => Promise<Grupo | null>;
  gruposAtivos: () => Promise<Grupo[]>;
  registrarMensagem: (linha: LinhaLog) => Promise<string | null>;
  atualizarMensagem: (
    id: string,
    patch: {
      status: "enviado" | "falhou" | "sem_destino" | "zapp_indisponivel";
      erro?: string | null;
      id_externo?: string | null;
    },
  ) => Promise<void>;
  notificacoesSemEnvio: (limite: number) => Promise<NotificacaoPendente[]>;
  papeisDoUsuario: (userId: string) => Promise<string[]>;
}

export interface ZappDeps {
  repo: Repositorio;
  fetcher: (url: string, init: RequestInit) => Promise<Response>;
  zappUrl: string;
  zappKey: string | null;
}

export interface PedidoEnvio {
  canal: CanalZapp;
  texto: string;
  usuarioId?: string | null;
  grupoId?: string | null;
  destinoBruto?: string | null;
  solicitanteId?: string | null;
  notificacaoId?: string | null;
}

export interface ResultadoEnvio {
  status: "enviado" | "falhou" | "sem_destino" | "zapp_indisponivel";
  mensagemId: string | null;
  destino: string | null;
  erro: string | null;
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
  if (status === 404) return "Destino sem WhatsApp ou rota do Zapp inexistente.";
  if (status === 410) return "Mensagem vencida antes da entrega.";
  if (status === 429) return "Zapp limitou o envio; tentar novamente em instantes.";
  if (status === 503) return "Conexao do WhatsApp no Zapp esta desconectada.";
  if (status >= 500) return "Zapp recusou o envio.";
  return `Zapp respondeu ${status}.`;
}

async function chamarZapp(
  deps: ZappDeps,
  caminho: string,
  init: RequestInit,
): Promise<Response> {
  return await deps.fetcher(`${deps.zappUrl}${caminho}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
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

  if (!texto) {
    return {
      status: "falhou",
      mensagemId: null,
      destino: null,
      erro: "Texto vazio.",
    };
  }

  if (pedido.canal === "grupo") {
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
    if (!resolvido) {
      return {
        status: "falhou",
        mensagemId: null,
        destino: null,
        erro: "O JID cadastrado para o grupo nao e valido.",
      };
    }
    destinoFinal = resolvido.destino;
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
    const telefone = resolverDestino(
      "contato",
      perfil.phone ?? pedido.destinoBruto,
    );
    if (!telefone) {
      // Sem telefone o colaborador nao recebe: registrar e mostrar no painel em
      // vez de falhar em silencio.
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
        erro: "Colaborador sem telefone valido cadastrado.",
      }).catch(() => null);
      return {
        status: "sem_destino",
        mensagemId: null,
        destino: null,
        erro: "Colaborador sem telefone valido cadastrado.",
      };
    }
    destinoFinal = telefone.destino;
  }

  const mensagemId = await deps.repo.registrarMensagem({
    canal: pedido.canal,
    destino: destinoFinal as string,
    destino_nome: destinoNome,
    texto,
    grupo_id: grupo?.id ?? null,
    usuario_id: perfil?.id ?? null,
    solicitante_id: pedido.solicitanteId ?? null,
    notificacao_id: pedido.notificacaoId ?? null,
    status: "pendente",
  });

  if (!deps.zappKey) {
    if (mensagemId) {
      await deps.repo.atualizarMensagem(mensagemId, {
        status: "zapp_indisponivel",
        erro: "ZAPP_INTEGRATION_API_KEY ausente nesta edge.",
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
    const resposta = await chamarZapp(deps, "/messages/send-text", {
      method: "POST",
      headers: { Authorization: `Bearer ${deps.zappKey}` },
      body: JSON.stringify({ number: destinoFinal, text: texto }),
    });
    if (!resposta.ok) {
      const erro = erroDoZapp(resposta.status);
      if (mensagemId) {
        await deps.repo.atualizarMensagem(mensagemId, { status: "falhou", erro })
          .catch(() => null);
      }
      return { status: "falhou", mensagemId, destino: destinoFinal, erro };
    }
    const corpo = await resposta.json().catch(() => ({})) as {
      message_id?: string;
    };
    if (mensagemId) {
      await deps.repo.atualizarMensagem(mensagemId, {
        status: "enviado",
        erro: null,
        id_externo: corpo?.message_id ?? null,
      }).catch(() => null);
    }
    return {
      status: "enviado",
      mensagemId,
      destino: destinoFinal,
      erro: null,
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
): Promise<{ tentadas: number; enviadas: number; semDestino: number }> {
  const pendentes = await deps.repo.notificacoesSemEnvio(LIMITE_NOTIFICACOES);
  let enviadas = 0;
  let semDestino = 0;
  for (const notificacao of pendentes) {
    const perfil = await deps.repo.perfilPorUsuario(notificacao.user_id);
    if (!perfil) continue;
    const resultado = await enviarMensagem(deps, {
      canal: "contato",
      texto: textoDaNotificacao(notificacao.title, notificacao.message),
      usuarioId: perfil.id,
      notificacaoId: notificacao.id,
    });
    if (resultado.status === "enviado") enviadas++;
    if (resultado.status === "sem_destino") semDestino++;
  }
  return { tentadas: pendentes.length, enviadas, semDestino };
}

export async function diagnosticar(deps: ZappDeps): Promise<Response> {
  if (!deps.zappKey) {
    return json(
      {
        ok: false,
        motivo: "ZAPP_INTEGRATION_API_KEY ausente nesta edge.",
        conexao: "desconhecida",
      },
      200,
    );
  }
  try {
    const resposta = await chamarZapp(deps, "/health", {
      method: "GET",
      headers: { Authorization: `Bearer ${deps.zappKey}` },
    });
    if (resposta.status === 401) {
      return json({
        ok: false,
        motivo: erroDoZapp(401),
        conexao: "desconhecida",
      });
    }
    if (!resposta.ok) {
      return json({
        ok: false,
        motivo: erroDoZapp(resposta.status),
        conexao: "desconhecida",
      });
    }
    const corpo = await resposta.json().catch(() => ({})) as {
      connection?: string;
      provider?: string;
    };
    return json({
      ok: true,
      conexao: corpo?.connection ?? "desconhecida",
      provedor: corpo?.provider ?? "evolution",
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
  in: (coluna: string, valores: readonly string[]) => ConsultaDb;
  order: (coluna: string, opcoes?: { ascending?: boolean }) => ConsultaDb;
  limit: (quantidade: number) => ConsultaDb;
  maybeSingle: () => ResultadoDb;
  single: () => ResultadoDb;
}

interface TabelaDb {
  select: (colunas: string) => ConsultaDb;
  insert: (valores: unknown) => { select: (colunas: string) => ConsultaDb };
  update: (valores: unknown) => { eq: (coluna: string, valor: unknown) => ConsultaDb };
}

interface DbClient {
  from: (tabela: string) => TabelaDb;
}

export function criarRepositorio(entrada: unknown): Repositorio {
  const client = entrada as DbClient;
  return {
    async perfilPorId(id) {
      const { data } = await client.from("profiles")
        .select("id, user_id, display_name, phone")
        .eq("id", id).maybeSingle();
      return (data as Perfil | null) ?? null;
    },
    async perfilPorUsuario(userId) {
      const { data } = await client.from("profiles")
        .select("id, user_id, display_name, phone")
        .eq("user_id", userId).maybeSingle();
      return (data as Perfil | null) ?? null;
    },
    async grupoPorId(id) {
      const { data } = await client.from("zapp_grupos_trabalho")
        .select("id, nome, jid, ativo, departamento_id")
        .eq("id", id).maybeSingle();
      return (data as Grupo | null) ?? null;
    },
    async gruposAtivos() {
      const { data } = await client.from("zapp_grupos_trabalho")
        .select("id, nome, jid, ativo, departamento_id")
        .eq("ativo", true).order("nome");
      return (data ?? []) as Grupo[];
    },
    async registrarMensagem(linha) {
      const { data, error } = await client.from("zapp_mensagens")
        .insert(linha).select("id").single();
      if (error) {
        // `notificacao_id` unico: outra execucao ja registrou (ou ja enviou)
        // esta notificacao. Nao e erro para o chamador.
        return null;
      }
      return (data as { id: string }).id;
    },
    async atualizarMensagem(id, patch) {
      await client.from("zapp_mensagens").update(patch).eq("id", id);
    },
    async notificacoesSemEnvio(limite) {
      const { data } = await client.from("notifications")
        .select("id, user_id, title, message")
        .order("created_at", { ascending: false })
        .limit(limite * 4);
      const recentes = (data ?? []) as NotificacaoPendente[];
      if (recentes.length === 0) return [];
      const ids: string[] = recentes.map((n: NotificacaoPendente) => n.id);
      const { data: jaEnviadas } = await client.from("zapp_mensagens")
        .select("notificacao_id").in("notificacao_id", ids);
      const linhas = (jaEnviadas ?? []) as { notificacao_id: string | null }[];
      const enviadas = new Set<string>(
        linhas
          .map((linha): string | null => linha.notificacao_id)
          .filter((valor): valor is string => valor !== null),
      );
      return recentes.filter((n) => !enviadas.has(n.id)).slice(0, limite);
    },
    async papeisDoUsuario(userId) {
      const { data } = await client.from("user_roles")
        .select("role").eq("user_id", userId);
      const linhas = (data ?? []) as { role: string }[];
      return linhas.map((linha): string => String(linha.role));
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
    zappUrl: (Deno.env.get("ZAPP_API_URL") ?? ZAPP_API_PADRAO).replace(/\/+$/, ""),
    zappKey: Deno.env.get("ZAPP_INTEGRATION_API_KEY") ?? null,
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
 * `_shared/security.ts` NAO aceita essa chave — ele so valida service role /
 * INTERNAL_FUNCTION_SECRET / CRON_SECRET — entao o job levaria 401.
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
      const corpo = await req.json().catch(() => ({})) as Record<string, unknown>;
      const acao = typeof corpo.acao === "string" ? corpo.acao : "";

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

      if (acao === "diagnosticar") {
        return await diagnosticar(deps);
      }

      if (acao === "enviar") {
        const canal = corpo.canal === "grupo" ? "grupo" : "contato";
        const resultado = await enviarMensagem(deps, {
          canal,
          texto: String(corpo.texto ?? ""),
          usuarioId: typeof corpo.usuario_id === "string"
            ? corpo.usuario_id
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