/**
 * Etapa 173: registro unico de destinos (telas) e acoes da busca.
 *
 * Telas vem do manifesto de rotas (`routeManifest`), que ja' guarda rotulo,
 * nivel e papel minimo — assim uma rota nova aparece na busca sem tocar aqui.
 * Acoes e sinonimos ficam neste arquivo. A busca oculta o que o papel nao abre
 * (`rotaLiberadaPara`), a mesma regra do menu lateral.
 */
import { routeManifest } from "@/lib/routes";
import type { PapeisDoUsuario } from "@/components/sidebar/menus";
import { rotaLiberadaPara } from "@/components/sidebar/menus";

export type PapelMinimo = "admin" | "manager" | undefined;

export interface DestinoDaBusca {
  id: string;
  label: string;
  route: string;
  /** Sinonimos em PT-BR digitados por quem procura. */
  keywords: string[];
  minRole: PapelMinimo;
}

export interface AcaoDaBusca {
  id: string;
  label: string;
  icon: string;
  route: string;
  keywords: string[];
  minRole: PapelMinimo;
}

/** Sinonimos dos destinos que o manifesto nao descreve sozinho. */
export const SINONIMOS_DE_TELAS: Record<string, string[]> = {
  "/": ["inicio", "home", "painel", "tela inicial"],
  "/ponto": ["check-in", "frequencia", "bater ponto", "marcar ponto", "jornada"],
  "/feed": ["kudos", "reconhecimento", "mural", "timeline"],
  "/conquistas": ["medalhas", "emblemas", "badges", "achievements"],
  "/estatisticas": ["minhas estatisticas", "progresso", "xp", "nivel"],
  "/duelos": ["desafiar", "oponente", "duelo"],
  "/leagues": ["ligas", "ranking", "classificacao"],
  "/goals": ["metas", "okr", "objetivos"],
  "/pdi": ["plano de desenvolvimento", "desenvolvimento individual"],
  "/mentoria": ["mentor", "mentoria"],
  "/engajamento": ["clima", "engajamento", "pesquisa de clima"],
  "/planos-acao": ["plano de acao", "5w2h", "acao corretiva"],
  "/reports": ["relatorio", "relatorios", "indicadores"],
  "/bi": ["business intelligence", "bi", "dashboards"],
  "/executivo": ["relatorio executivo", "diretoria", "c-level"],
  "/admin/executive-report": ["relatorio executivo", "relatorio mensal sre", "sre"],
  "/analytics": ["analitico", "tempo real", "metricas"],
  "/admin/registros-excluidos": ["lixeira", "excluidos", "restaurar"],
  "/admin/liberacoes-de-banco": ["liberacao", "banco", "migration", "ddl", "auditoria de banco"],
  "/admin/pesos-de-tarefa": ["peso", "pesos", "pontuacao", "atraso", "bonus", "estorno"],
  "/audit": ["trilha de auditoria", "logs", "auditoria"],
  "/admin": ["administracao", "admin", "painel admin"],
  "/manager": ["gestor", "gestao", "painel gestor"],
  "/quiz": ["quiz", "perguntas", "trivia"],
  "/trails": ["trilhas", "cursos", "aprendizado", "treinamentos"],
  "/loja": ["loja", "recompensas", "resgatar", "comprar", "marketplace"],
  "/roleta": ["roleta", "sorte", "giro"],
  "/leilao": ["leilao", "lances"],
  "/raspadinha": ["raspadinha", "premio"],
  "/album": ["album", "figurinhas", "cartas"],
  "/torneios": ["torneio", "campeonato"],
  "/guerra-departamentos": ["guerra", "departamentos"],
  "/chefao": ["chefao", "boss", "batalha"],
  "/surveys": ["pesquisas", "questionarios"],
  "/announcements": ["comunicados", "avisos"],
  "/feedback": ["feedback", "sugestoes"],
  "/checkins": ["check-ins", "reuniao 1:1"],
  "/engajamento/opinioes": ["canal de opiniao", "denuncia", "sugestao"],
  "/engajamento/nr1": ["nr-1", "riscos psicossociais"],
  "/engajamento/diagnostico": ["diagnostico", "pesquisa"],
  "/clima": ["clima", "pesquisa de clima"],
  "/pergunta-do-dia": ["aposta", "pergunta do dia"],
  "/memoria": ["jogo da memoria"],
  "/sequencia": ["sequencia", "memoria visual"],
  "/tabuleiro": ["tabuleiro", "trilha de tabuleiro"],
  "/relampago": ["quiz relampago"],
  "/bingo": ["bingo"],
  "/eventos": ["eventos", "sazonal"],
  "/previsoes": ["previsoes", "mercado de previsao"],
  "/profile": ["perfil", "minha conta", "meus dados"],
};

/** Acoes: o que a pessoa quer FAZER, nao onde ir. Prefixo `>` filtra so' elas. */
export const ACOES_DA_BUSCA: AcaoDaBusca[] = [
  { id: "acao-ponto", label: "Bater ponto", icon: "⏱️", route: "/ponto", keywords: ["registrar ponto", "check-in", "entrada", "saida", "frequencia"], minRole: undefined },
  { id: "acao-kudos", label: "Enviar kudos", icon: "👏", route: "/feed", keywords: ["reconhecer", "elogiar", "agradecer", "kudos"], minRole: undefined },
  { id: "acao-resgatar", label: "Resgatar recompensa", icon: "🎁", route: "/loja", keywords: ["loja", "trocar moedas", "comprar", "resgate"], minRole: undefined },
  { id: "acao-perfil", label: "Editar meu perfil", icon: "👤", route: "/profile", keywords: ["dados pessoais", "foto", "avatar"], minRole: undefined },
  { id: "acao-quiz", label: "Responder quiz do dia", icon: "🎯", route: "/quiz", keywords: ["quiz", "perguntas", "ganhar xp"], minRole: undefined },
  { id: "acao-trilha", label: "Continuar uma trilha", icon: "📚", route: "/trails", keywords: ["curso", "aula", "aprender"], minRole: undefined },
  { id: "acao-metas", label: "Atualizar minhas metas", icon: "🎯", route: "/goals", keywords: ["okr", "objetivo", "progresso"], minRole: undefined },
  { id: "acao-pdi", label: "Abrir meu PDI", icon: "🧭", route: "/pdi", keywords: ["desenvolvimento", "carreira"], minRole: undefined },
  { id: "acao-relatorio", label: "Gerar relatorio da equipe", icon: "📊", route: "/reports", keywords: ["relatorio", "indicadores", "gestao"], minRole: "manager" },
  { id: "acao-criar-missao", label: "Criar missao", icon: "⚡", route: "/quest-builder", keywords: ["quest", "missao", "desafio"], minRole: "manager" },
  { id: "acao-loja-admin", label: "Administrar loja", icon: "⚙️", route: "/loja/admin", keywords: ["recompensas", "estoque", "admin"], minRole: "admin" },
];

export interface RecompensaBuscavel {
  id: string;
  name: string;
  price_coins: number;
  category?: string | null;
}

/** Monta a lista de telas visiveis para o papel de quem busca. */
export function destinosVisiveis(papeis: PapeisDoUsuario): DestinoDaBusca[] {
  return Object.entries(routeManifest)
    .filter(([rota, dados]) => !rota.includes(":") && dados.nivel !== "detail")
    .filter(([, dados]) => rotaLiberadaPara(dados.minRole, papeis))
    .map(([rota, dados]) => ({
      id: `tela:${rota}`,
      label: dados.label,
      route: rota,
      keywords: [...(dados.keywords ?? []), ...(SINONIMOS_DE_TELAS[rota] ?? [])],
      minRole: dados.minRole,
    }));
}

export function acoesVisiveis(papeis: PapeisDoUsuario): AcaoDaBusca[] {
  return ACOES_DA_BUSCA.filter((acao) => rotaLiberadaPara(acao.minRole, papeis));
}

/**
 * Le os prefixos opcionais do termo digitado.
 * `>` acoes · `@` pessoas · `#` trilhas · `$` loja/recompensas.
 * Sem prefixo = busca em tudo.
 */
export type EscopoDaBusca = "tudo" | "acoes" | "pessoas" | "trilhas" | "loja";

export function lerEscopo(termo: string): { escopo: EscopoDaBusca; termo: string } {
  const semEspacos = termo.replace(/^\s+/, "");
  const mapa: Record<string, EscopoDaBusca> = { ">": "acoes", "@": "pessoas", "#": "trilhas", "$": "loja" };
  const prefixo = semEspacos[0];
  if (prefixo && mapa[prefixo]) return { escopo: mapa[prefixo], termo: semEspacos.slice(1).trim() };
  return { escopo: "tudo", termo };
}

/** Sugestoes do estado vazio — o que vale a pena procurar. */
export const SUGESTOES_DO_VAZIO = [
  { rotulo: "Bater ponto", exemplo: ">ponto" },
  { rotulo: "Enviar kudos", exemplo: ">kudos" },
  { rotulo: "Uma pessoa", exemplo: "@ana" },
  { rotulo: "Uma trilha", exemplo: "#onboarding" },
];
