/**
 * Estrutura dos menus (lateral e barra "Mais"), visivel por papel.
 *
 * Titulo, icone e ordem do item ficam aqui; quem decide se a pessoa enxerga o
 * item e o manifesto de rotas (`minRole` em src/lib/routes.ts), para menu e
 * rota nunca discordarem.
 */
import {
  LayoutDashboard,
  Home,
  TrendingUp,
  Trophy,
  Target,
  ClipboardCheck,
  Clock,
  GraduationCap,
  BookOpen,
  Gamepad2,
  Heart,
  Sparkles,
  Award,
  Swords,
  Dices,
  Gift,
  Layers,
  Zap,
  Grid3X3,
  Brain,
  ListOrdered,
  Flag,
  Gavel,
  Rocket,
  HelpCircle,
  Users,
  Activity,
  MessageSquare,
  BarChart3,
  Gauge,
  Megaphone,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";
import { routeManifest } from "@/lib/routes";

export interface ItemMenu {
  icon: LucideIcon;
  label: string;
  path: string;
  color?: string;
}

export interface CategoriaMenu {
  title: string;
  icon: LucideIcon;
  defaultOpen: boolean;
  items: ItemMenu[];
}

/** Papeis efetivos de quem esta vendo o menu. */
export interface PapeisDoUsuario {
  isAdmin: boolean;
  isManager: boolean;
}

/** A pessoa tem o papel minimo que a rota declara no manifesto? */
export function rotaLiberadaPara(papelMinimo: string | undefined, papeis: PapeisDoUsuario): boolean {
  if (!papelMinimo || papelMinimo === "employee") return true;
  if (papelMinimo === "admin") return papeis.isAdmin;
  if (papelMinimo === "manager") return papeis.isManager || papeis.isAdmin;
  return true;
}

/** Remove itens (e categorias que ficariam vazias) que o papel nao pode abrir. */
export function filtrarPorPapel<T extends { items: { path: string }[] }>(
  categorias: readonly T[],
  papeis: PapeisDoUsuario,
): T[] {
  return categorias
    .map((categoria) => ({
      ...categoria,
      items: categoria.items.filter((item) =>
        rotaLiberadaPara(routeManifest[item.path]?.minRole, papeis),
      ),
    }))
    .filter((categoria) => categoria.items.length > 0);
}

// Navigation structure with categories
export const navCategories = [
  {
    title: "Meu Progresso",
    icon: LayoutDashboard,
    defaultOpen: true,
    items: [
      { icon: Home, label: "Dashboard", path: "/" },
      { icon: TrendingUp, label: "Estatísticas", path: "/estatisticas" },
      { icon: Trophy, label: "Conquistas", path: "/conquistas" },
    ],
  },
  {
    title: "Objetivos",
    icon: Target,
    defaultOpen: true,
    items: [
      { icon: Target, label: "Metas & OKRs", path: "/goals" },
      { icon: ClipboardCheck, label: "Check-ins 1:1", path: "/checkins" },
      { icon: Clock, label: "Ponto", path: "/ponto" },
    ],
  },
  {
    title: "Aprendizado",
    icon: GraduationCap,
    defaultOpen: false,
    items: [
      { icon: BookOpen, label: "Trilhas", path: "/trails" },
      { icon: Gamepad2, label: "Quiz Diário", path: "/quiz" },
      { icon: Heart, label: "Mentoria", path: "/mentoria" },
    ],
  },
  {
    title: "Competição",
    icon: Sparkles,
    defaultOpen: false,
    items: [
      { icon: Award, label: "Ligas", path: "/leagues" },
      { icon: Swords, label: "Duelos", path: "/duelos" },
      { icon: Dices, label: "Roleta da Sorte", path: "/roleta" },
      { icon: Gift, label: "Raspadinha", path: "/raspadinha" },
      { icon: Layers, label: "Álbum de Cartas", path: "/album" },
      { icon: Zap, label: "V ou F Relâmpago", path: "/relampago" },
      { icon: Grid3X3, label: "Bingo de Missões", path: "/bingo" },
      { icon: Brain, label: "Jogo da Memória", path: "/memoria" },
      { icon: ListOrdered, label: "Ordene a Sequência", path: "/sequencia" },
      { icon: Dices, label: "Trilha Tabuleiro", path: "/tabuleiro" },
      { icon: Swords, label: "Torneio Mata-Mata", path: "/torneios" },
      {
        icon: Flag,
        label: "Guerra de Departamentos",
        path: "/guerra-departamentos",
      },
      { icon: Gavel, label: "Leilão de Recompensas", path: "/leilao" },
      { icon: Rocket, label: "Campanhas", path: "/campanhas" },
            { icon: TrendingUp, label: "Previsões", path: "/previsoes" },
            { icon: Swords, label: "Chefão", path: "/chefao" },
            { icon: HelpCircle, label: "Pergunta do Dia", path: "/pergunta-do-dia" },
    ],
  },
  {
    title: "Comunicação",
    icon: Users,
    defaultOpen: false,
    items: [
      { icon: Activity, label: "Engajamento", path: "/engajamento" },
      {
        icon: MessageSquare,
        label: "Canal de Opiniões",
        path: "/engajamento/opinioes",
      },
      { icon: BarChart3, label: "Pulse Surveys", path: "/surveys" },
      { icon: Gauge, label: "Pesquisa de Clima", path: "/clima" },
      { icon: MessageSquare, label: "Feedback 360°", path: "/feedback" },
      { icon: Megaphone, label: "Anúncios", path: "/announcements" },
    ],
  },
  {
    title: "Recompensas",
    icon: ShoppingBag,
    defaultOpen: false,
    items: [{ icon: ShoppingBag, label: "Loja", path: "/loja" }],
  },
];


/** Categorias do menu lateral ja filtradas pelo papel de quem esta logado. */
export function categoriasDoMenu(papeis: PapeisDoUsuario): CategoriaMenu[] {
  return filtrarPorPapel(navCategories, papeis);
}
