/**
 * Manifesto unico de rotas: rotulo, pai e nivel de cada tela.
 *
 * Fonte unica para breadcrumb, botao Voltar, titulo de aba e sugestao de link
 * quebrado. Rota nova em App.tsx sem entrada aqui quebra o teste de contrato
 * (src/test/manifestoRotas.test.ts), entao os dois nunca divergem.
 */
import type { LucideIcon } from "lucide-react";
import {
  ArchiveRestore,
  Database,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Brain,
  Building2,
  Calendar,
  Dice5,
  FileText,
  Gamepad2,
  Gift,
  Gavel,
  Grid3x3,
  HelpCircle,
  Home,
  KeyRound,
  Layers,
  ListTodo,
  Map,
  MessageCircle,
  RefreshCw,
  Scale,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Target,
  Ticket,
  TrendingUp,
  Trophy,
  User,
  Users,
  Zap,
} from "lucide-react";

/** tab = aba principal; section = tela interna; detail = item especifico. */
export type NivelRota = "tab" | "section" | "detail";

export interface RotaManifesto {
  label: string;
  /** Rota pai. Rotas dinamicas (ex.: :id) declaram o pai em formato estatico. */
  parent: string | null;
  nivel: NivelRota;
  icon?: LucideIcon;
  group?: string;
  /** Rotulo do Voltar quando difere do padrao "Voltar para {label do pai}". */
  backLabel?: string;
  /** Nome generico usado enquanto o titulo real nao e registrado pela pagina. */
  placeholder?: string;
  /**
   * Aviso curto acima do titulo, no formato "Categoria: ação" (ex.: "Reliability:
   * webhooks"). Não é um segundo nome da tela: o título e a busca seguem usando
   * `label`, e o aviso é o mesmo em toda tela irmã.
   */
  trail?: string;
  /**
   * Nome curto no menu (Loja, Ponto). Fica so no menu; titulo, breadcrumb e
   * busca usam `label`, para a tela ter um nome so.
   */
  shortLabel?: string;
  /** O item aparece na barra inferior do celular. */
  bottomNav?: boolean;
  /** Sinonimos aceitos na busca (nome antigo, apelido, tema). */
  keywords?: string[];
  /**
   * Papel minimo para a rota aparecer nos menus e abrir. Ausente = qualquer
   * pessoa logada. Uma unica fonte para o ProtectedRoute da rota e para os itens
   * de menu (sidebar e barra "Mais").
   */
  minRole?: "admin" | "manager";
}

export const routeManifest: Record<string, RotaManifesto> = {
  "/": { label: "Início", parent: null, nivel: "tab", icon: Home, group: "principal" },

  // Perfil e usuario
  "/profile": { label: "Perfil", parent: "/", nivel: "tab", icon: User, group: "usuario" },
  "/notificacoes": { label: "Notificações", keywords: ["avisos", "sino", "historico"], parent: "/", nivel: "section", icon: Bell, group: "usuario" },
  "/estatisticas": { label: "Estatísticas", parent: "/", nivel: "section", icon: BarChart3, group: "usuario" },

  // Gamificacao
  "/conquistas": { label: "Conquistas", parent: "/", nivel: "tab", icon: Trophy, group: "gamificacao" },
  "/leagues": { label: "Ligas", bottomNav: true, parent: "/", nivel: "tab", icon: Award, group: "gamificacao" },
  "/duelos": { label: "Duelos", parent: "/", nivel: "tab", icon: Swords, group: "gamificacao" },
  "/chefao": { label: "Chefão", parent: "/", nivel: "tab", icon: Swords, group: "gamificacao" },
  "/pergunta-do-dia": { label: "Pergunta do dia", parent: "/", nivel: "tab", icon: HelpCircle, group: "gamificacao" },
  "/pergunta-do-dia/admin": { label: "Administrar pergunta do dia", parent: "/pergunta-do-dia", nivel: "section", icon: Settings, group: "gamificacao", minRole: "admin" },
  "/previsoes": { label: "Previsões", parent: "/", nivel: "tab", icon: TrendingUp, group: "gamificacao" },
  "/previsoes/admin": { label: "Administrar previsões", parent: "/previsoes", nivel: "section", icon: Settings, group: "gamificacao", minRole: "admin" },
  "/loja": { label: "Loja", shortLabel: "Loja", keywords: ["marketplace", "recompensas", "comprar", "coins"], bottomNav: true, parent: "/", nivel: "tab", icon: Gift, group: "gamificacao" },
  "/loja/admin": { label: "Administrar loja", parent: "/loja", nivel: "section", icon: Settings, group: "gamificacao", minRole: "admin" },

  // Jogos e eventos
  "/roleta": { label: "Roleta da sorte", parent: "/", nivel: "tab", icon: Dice5, group: "gamificacao" },
  "/roleta/admin": { label: "Administrar roleta", parent: "/roleta", nivel: "section", icon: Settings, group: "gamificacao", minRole: "admin" },
  "/missoes/admin": { label: "Missões de departamento", parent: "/minhas-missoes", nivel: "section", icon: Target, group: "gamificacao", minRole: "admin" },
  "/leilao": { label: "Leilão", parent: "/", nivel: "tab", icon: Gavel, group: "gamificacao" },
  "/leilao/admin": { label: "Administrar leilão", parent: "/leilao", nivel: "section", icon: Settings, group: "gamificacao", minRole: "admin" },
  "/raspadinha": { label: "Raspadinha", parent: "/", nivel: "tab", icon: Ticket, group: "gamificacao" },
  "/album": { label: "Álbum de figurinhas", parent: "/", nivel: "tab", icon: Layers, group: "gamificacao" },
  "/relampago": { label: "Quiz relâmpago", parent: "/", nivel: "tab", icon: Zap, group: "gamificacao" },
  "/bingo": { label: "Bingo", parent: "/", nivel: "tab", icon: Grid3x3, group: "gamificacao" },
  "/memoria": { label: "Jogo da memória", parent: "/", nivel: "tab", icon: Brain, group: "gamificacao" },
  "/memoria/admin": { label: "Administrar cartas da memória", parent: "/memoria", nivel: "section", icon: Settings, group: "gamificacao", minRole: "admin" },
  "/sequencia": { label: "Jogo da sequência", parent: "/", nivel: "tab", icon: Gamepad2, group: "gamificacao" },
  "/sequencia/admin": { label: "Administrar sequências", parent: "/sequencia", nivel: "section", icon: Settings, group: "gamificacao", minRole: "admin" },
  "/tabuleiro": { label: "Tabuleiro", parent: "/", nivel: "tab", icon: Map, group: "gamificacao" },
  "/tabuleiro/admin": { label: "Administrar tabuleiro", parent: "/tabuleiro", nivel: "section", icon: Settings, group: "gamificacao", minRole: "admin" },
  "/torneios": { label: "Torneios", parent: "/", nivel: "tab", icon: Trophy, group: "gamificacao" },
  "/guerra-departamentos": { label: "Guerra de departamentos", parent: "/", nivel: "tab", icon: Swords, group: "gamificacao" },
  "/eventos/:eventId": { label: "Evento", parent: "/", nivel: "detail", icon: Sparkles, group: "gamificacao", placeholder: "Evento" },

  // Desenvolvimento
  "/goals": { label: "Metas", shortLabel: "Metas", keywords: ["okr", "objetivos"], bottomNav: true, parent: "/", nivel: "tab", icon: Target, group: "desenvolvimento" },
  "/minhas-missoes": { label: "Minhas missões", shortLabel: "Missões", keywords: ["quest", "quests", "missao", "missões", "desafios", "atribuidas"], parent: "/", nivel: "tab", icon: Swords, group: "desenvolvimento" },
  "/minhas-tarefas": { label: "Minhas tarefas", shortLabel: "Tarefas", keywords: ["tarefa", "tarefas", "task", "tasks", "prazo", "penalidade", "penalidades"], parent: "/", nivel: "tab", icon: ListTodo, group: "desenvolvimento" },
  "/trails": { label: "Trilhas", keywords: ["cursos", "aprendizado", "learning"], parent: "/", nivel: "tab", icon: BookOpen, group: "desenvolvimento" },
  "/trails/:id": { label: "Trilha", parent: "/trails", nivel: "detail", icon: BookOpen, group: "desenvolvimento", placeholder: "Detalhes da trilha" },
  "/mentoria": { label: "Mentoria", parent: "/", nivel: "tab", icon: Users, group: "desenvolvimento" },
  "/quiz": { label: "Quiz diário", shortLabel: "Quiz", keywords: ["perguntas", "game", "quiz diario"], bottomNav: true, parent: "/", nivel: "tab", icon: Brain, group: "desenvolvimento" },
  "/quiz/admin": { label: "Administrar quiz", parent: "/quiz", nivel: "section", icon: Settings, group: "desenvolvimento", minRole: "manager" },
  "/verificar": { label: "Validar certificado", parent: "/", nivel: "section", icon: Shield, group: "desenvolvimento" },
  "/verificar/:code": { label: "Certificado", parent: "/", nivel: "detail", icon: Shield, group: "desenvolvimento", placeholder: "Certificado" },

  // Engajamento
  "/feed": { label: "Feed social", shortLabel: "Social", keywords: ["social", "feed"], bottomNav: true, parent: "/", nivel: "tab", icon: MessageCircle, group: "engajamento" },
  "/announcements": { label: "Anuncios", parent: "/", nivel: "section", icon: Bell, group: "engajamento" },
  "/feedback": { label: "Feedback", parent: "/", nivel: "section", icon: FileText, group: "engajamento" },
  "/surveys": { label: "Pesquisas", parent: "/", nivel: "section", icon: FileText, group: "engajamento" },
  "/checkins": { label: "Check-ins", parent: "/", nivel: "section", icon: Calendar, group: "engajamento", minRole: "manager" },
  "/pdi": { label: "PDI", parent: "/", nivel: "section", icon: Target, group: "desenvolvimento" },
  "/competencias/admin": { label: "Competencias", parent: "/pdi", nivel: "section", icon: Target, group: "desenvolvimento", minRole: "admin" },
  "/engajamento": { label: "Engajamento", parent: "/", nivel: "tab", icon: TrendingUp, group: "engajamento" },
  "/engajamento/diagnostico": { label: "Diagnostico de clima", parent: "/engajamento", nivel: "section", icon: BarChart3, group: "engajamento", minRole: "manager" },
  "/engajamento/opinioes": { label: "Opiniões", parent: "/engajamento", nivel: "section", icon: MessageCircle, group: "engajamento" },
  "/engajamento/nr1": { label: "Riscos psicossociais (NR-1)", parent: "/engajamento", nivel: "section", icon: BarChart3, group: "engajamento", minRole: "manager" },
  "/planos-acao": { label: "Planos de ação", parent: "/engajamento/diagnostico", nivel: "section", icon: FileText, group: "engajamento", minRole: "manager" },
  "/clima": { label: "Pesquisas de clima", parent: "/", nivel: "tab", icon: Sparkles, group: "engajamento" },
  "/clima/admin": { label: "Gestao do clima", parent: "/clima", nivel: "section", icon: Settings, group: "engajamento", minRole: "manager" },

  // Operacoes
  "/ponto": { label: "Ponto", shortLabel: "Ponto", keywords: ["registro de ponto", "registro", "jornada", "horas"], parent: "/", nivel: "tab", icon: Calendar, group: "operacoes" },

  // Analytics e BI
  "/analytics": { label: "Analytics", parent: "/", nivel: "tab", icon: TrendingUp, group: "analytics", minRole: "admin" },
  "/reports": { label: "Relatórios", parent: "/", nivel: "tab", icon: BarChart3, group: "analytics", minRole: "manager" },
  "/bi": { label: "Business Intelligence", parent: "/", nivel: "tab", icon: TrendingUp, group: "analytics", minRole: "manager" },
  "/executivo": { label: "Dashboard executivo", parent: "/", nivel: "tab", icon: BarChart3, group: "analytics", minRole: "admin" },

  // Campanhas de vendas
  "/campanhas": { label: "Campanhas", parent: "/", nivel: "tab", icon: Ticket, group: "analytics" },
  "/campanhas/historico": { label: "Historico", parent: "/campanhas", nivel: "section", icon: FileText, group: "analytics" },
  "/campanhas/equipes": { label: "Equipes", parent: "/campanhas", nivel: "section", icon: Users, group: "analytics" },
  "/campanhas/:id": { label: "Campanha", parent: "/campanhas", nivel: "detail", icon: Ticket, group: "analytics", placeholder: "Detalhes da campanha" },
  "/campanhas/:id/ranking-equipes": { label: "Ranking de equipes", parent: "/campanhas/:id", nivel: "detail", icon: Trophy, group: "analytics" },

  // Administracao
  "/admin": { label: "Painel admin", parent: "/", nivel: "tab", icon: Settings, group: "admin", minRole: "admin" },
  "/admin/permissions": { label: "Permissões", parent: "/admin", nivel: "section", icon: Shield, group: "admin", minRole: "admin" , trail: "Segurança: permissões" },
  "/admin/api-keys": { label: "Chaves de API", parent: "/admin", nivel: "section", icon: Shield, group: "admin", minRole: "admin" , trail: "Segurança: chaves de API" },
  "/admin/chaves-360": { label: "Chaves da porta 360", parent: "/admin", nivel: "section", icon: KeyRound, group: "admin", minRole: "admin" , trail: "Integrações: chaves da porta 360" },
  "/admin/atributos-demograficos": { label: "Atributos demograficos", parent: "/admin", nivel: "section", icon: Users, group: "admin", minRole: "manager" },
  "/admin/telemetria": { label: "Telemetria", parent: "/admin", nivel: "section", icon: BarChart3, group: "admin", minRole: "admin" , trail: "Confiabilidade: telemetria" },
  "/admin/saude-navegacao": { label: "Saúde da navegação", parent: "/admin", nivel: "section", icon: BarChart3, group: "admin", minRole: "admin" , trail: "Navegação: saúde" },
  "/admin/webhooks": { label: "Integrações", parent: "/admin", nivel: "section", icon: Zap, group: "admin", minRole: "admin" , trail: "Integrações: assinaturas" },
  "/admin/webhooks/new": { label: "Nova assinatura", parent: "/admin/webhooks", nivel: "detail", icon: Zap, group: "admin", minRole: "admin" , trail: "Integrações: nova assinatura" },
  "/admin/webhooks/executive": { label: "Painel executivo", parent: "/admin/webhooks", nivel: "detail", icon: BarChart3, group: "admin", minRole: "admin" , trail: "Integrações: painel executivo" },
  "/admin/webhooks/:id": { label: "Assinatura", parent: "/admin/webhooks", nivel: "detail", icon: Zap, group: "admin", placeholder: "Detalhes da assinatura", minRole: "admin" , trail: "Integrações: assinatura" },
  "/manager": { label: "Painel gestor", parent: "/", nivel: "tab", icon: Building2, group: "admin", minRole: "manager" },
  "/quest-builder": { label: "Criar missão", parent: "/manager", nivel: "section", icon: Zap, group: "admin", minRole: "manager" },
  "/admin/registros-excluidos": { label: "Registros excluídos", parent: "/admin", nivel: "section", icon: ArchiveRestore, group: "admin", minRole: "admin" },
  "/admin/pesos-de-tarefa": { label: "Peso das tarefas", parent: "/admin", nivel: "section", icon: Scale, group: "admin", minRole: "manager", keywords: ["peso", "pontuacao", "atraso", "natureza", "dano"] },
  "/admin/liberacoes-de-banco": { label: "Liberações de banco", parent: "/admin", nivel: "section", icon: Database, group: "admin", minRole: "admin" },
  "/audit": { label: "Logs de auditoria", parent: "/admin", nivel: "section", icon: FileText, group: "admin", minRole: "admin" , trail: "Segurança: auditoria" },
  "/security": { label: "Segurança", parent: "/", nivel: "tab", icon: Shield, group: "admin", minRole: "admin" },
  "/security-dashboard": { label: "Segurança", parent: "/security", nivel: "detail", icon: Shield, group: "admin", minRole: "admin" },
  "/admin/security-runbook": { label: "Runbook de seguranca", parent: "/admin", nivel: "section", icon: BookOpen, group: "admin", minRole: "admin" , trail: "Confiabilidade: runbooks" },
  "/admin/runbook/:type": { label: "Runbook", parent: "/admin/security-runbook", nivel: "detail", icon: BookOpen, group: "admin", placeholder: "Runbook", minRole: "admin" , trail: "Confiabilidade: runbook" },
  "/admin/burn-rate": { label: "Burn Rate", parent: "/admin", nivel: "section", icon: TrendingUp, group: "admin", minRole: "admin" , trail: "Error budget: taxa de queima" },
  "/admin/reliability": { label: "Confiabilidade", parent: "/admin", nivel: "section", icon: Shield, group: "admin", minRole: "admin" , trail: "Confiabilidade: visão geral" },
  "/admin/error-budget": { label: "Orcamento de erro", parent: "/admin", nivel: "section", icon: TrendingUp, group: "admin", minRole: "admin" , trail: "Error budget: orçamento" },
  "/admin/incident-metrics": { label: "Metricas de incidentes", parent: "/admin", nivel: "section", icon: BarChart3, group: "admin", minRole: "admin" , trail: "Incidentes: métricas" },
  "/admin/postmortems": { label: "Postmortems", parent: "/admin", nivel: "section", icon: FileText, group: "admin", minRole: "admin" , trail: "Incidentes: postmortems" },
  "/admin/security-digests": { label: "Resumos de seguranca", parent: "/admin", nivel: "section", icon: FileText, group: "admin", minRole: "admin" , trail: "Confiabilidade: resumos" },
  "/admin/executive-report": { label: "Relatorio executivo SRE", parent: "/admin", nivel: "section", icon: BarChart3, group: "admin", minRole: "admin" , trail: "Confiabilidade: relatório executivo" },

  // Autenticacao (sem casca de navegacao)
  "/auth": { label: "Entrar", parent: null, nivel: "section", icon: User, group: "principal" },
  "/forgot-password": { label: "Recuperar senha", parent: "/auth", nivel: "detail", icon: RefreshCw, group: "principal" },
  "/reset-password": { label: "Redefinir senha", parent: "/auth", nivel: "detail", icon: RefreshCw, group: "principal" },
};

/** Rotulo de grupo (usado no breadcrumb opcional). */
export const groupLabels: Record<string, string> = {
  principal: "Principal",
  usuario: "Usuario",
  gamificacao: "Gamificação",
  desenvolvimento: "Desenvolvimento",
  engajamento: "Engajamento",
  operacoes: "Operações",
  analytics: "Analytics",
  admin: "Administracao",
};

/** Suffixo do titulo da aba do navegador (unico ponto de troca da marca). */
export let MARCA_APP = "Task Gifts";

/** Marca branca: troca o sufixo do titulo da aba para TODAS as telas. */
export function definirMarcaApp(marca: string | null | undefined) {
  const limpa = marca?.trim();
  if (limpa) MARCA_APP = limpa;
}

/** Converte rota declarada com parametros (":id") em regex de comparacao. */
function comoRegex(padrao: string): RegExp {
  const corpo = padrao
    .split("/")
    .filter(Boolean)
    .map((parte) => (parte.startsWith(":") ? "[^/]+" : parte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("/");
  return new RegExp(`^/${corpo}/?$`);
}

/**
 * Entrada do manifesto que atende o caminho real.
 * Prioridade: rota estatica exata, depois a dinamica mais especifica.
 */
export function encontrarRota(pathname: string): { padrao: string; rota: RotaManifesto } | null {
  const caminho = pathname.replace(/\/+$/, "") || "/";
  const estatica = routeManifest[caminho];
  if (estatica) return { padrao: caminho, rota: estatica };

  let melhor: { padrao: string; rota: RotaManifesto } | null = null;
  for (const [padrao, rota] of Object.entries(routeManifest)) {
    if (!padrao.includes(":")) continue;
    if (!comoRegex(padrao).test(caminho)) continue;
    if (!melhor || padrao.length > melhor.padrao.length) melhor = { padrao, rota };
  }
  return melhor;
}

/** Substitui os parametros da rota pai pelos valores reais do caminho. */
export function caminhoDoPai(_padrao: string, pai: string | null, pathname: string): string | null {
  if (!pai) return null;
  if (!pai.includes(":")) return pai;
  const valores = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  const partesDoPai = pai.split("/").filter(Boolean);
  const preenchido = partesDoPai.map((parte, i) => (parte.startsWith(":") ? valores[i] ?? parte : parte));
  return "/" + preenchido.join("/");
}

/**
 * `true` quando o caminho tem um segmento que nao esta declarado no manifesto
 * (/loja/historico). Um link assim nunca existe em App.tsx: e 404.
 */
export function caminhoDesconhecido(pathname: string): boolean {
  const partes = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  if (partes.length <= 1) return false;
  for (let i = 1; i <= partes.length; i++) {
    const prefixo = "/" + partes.slice(0, i).join("/");
    if (routeManifest[prefixo]) continue;
    // Pode ser um parametro (/trails/abc em /trails/:id).
    const casaParametro = Object.keys(routeManifest).some((padrao) => {
      const segmentos = padrao.split("/");
      if (segmentos.length < i + 1) return false;
      return comoRegex("/" + segmentos.slice(1, i + 1).join("/")).test(prefixo);
    });
    if (!casaParametro) return true;
  }
  return false;
}

/**
 * Titulo da aba para um caminho. Especifico primeiro (`Trilhas | Task Gifts`):
 * e o que diferencia as abas e aparece na lista do Voltar longo.
 *
 * `tituloRegistrado` e o nome real que a pagina de detalhe escreveu no
 * breadcrumb (nome da campanha, da trilha). Sem entrada no manifesto a tela e
 * desconhecida (404) e recebe o titulo padrao.
 */
export function tituloDaRota(pathname: string, tituloRegistrado?: string | null): string {
  // Link quebrado (segmento inexistente) nunca herda rotulo nem titulo
  // registrado: o 404 diz que a tela nao existe.
  if (caminhoDesconhecido(pathname)) return `${MARCA_APP} - Gamificação Corporativa`;
  const encontrada = encontrarRota(pathname);
  const registrado = tituloRegistrado?.trim();
  if (!encontrada) return registrado ? `${registrado} | ${MARCA_APP}` : `${MARCA_APP} - Gamificação Corporativa`;
  const rotulo = registrado || encontrada.rota.label;
  return `${rotulo} | ${MARCA_APP}`;
}

/** Rotulo curto do menu; sem ele o menu usa o nome completo da tela. */
export function rotuloDoMenu(path: string): string {
  const rota = encontrarRota(path)?.rota;
  return rota?.shortLabel ?? rota?.label ?? path;
}

/**
 * Itens que a barra inferior do celular mostra. A ordem e a da declaracao do
 * manifesto, a mesma do menu lateral.
 */
export function rotasDaBarraInferior(): { path: string; label: string; icon?: LucideIcon }[] {
  return Object.entries(routeManifest)
    .filter(([, rota]) => rota.bottomNav)
    .map(([path, rota]) => ({ path, label: rota.shortLabel ?? rota.label, icon: rota.icon }));
}
