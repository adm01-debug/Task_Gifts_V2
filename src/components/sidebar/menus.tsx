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
  User,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { rotuloDoMenu, routeManifest } from "@/lib/routes";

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
    title: "Meu progresso",
    icon: LayoutDashboard,
    defaultOpen: true,
    items: [
      { icon: Home, label: rotuloDoMenu("/"), path: "/" },
      { icon: TrendingUp, label: rotuloDoMenu("/estatisticas"), path: "/estatisticas" },
      { icon: Trophy, label: rotuloDoMenu("/conquistas"), path: "/conquistas" },
    ],
  },
  {
    title: "Objetivos",
    icon: Target,
    defaultOpen: true,
    items: [
      { icon: Target, label: rotuloDoMenu("/goals"), path: "/goals" },
      { icon: ClipboardCheck, label: rotuloDoMenu("/checkins"), path: "/checkins" },
      { icon: Clock, label: rotuloDoMenu("/ponto"), path: "/ponto" },
    ],
  },
  {
    title: "Aprendizado",
    icon: GraduationCap,
    defaultOpen: false,
    items: [
      { icon: BookOpen, label: rotuloDoMenu("/trails"), path: "/trails" },
      { icon: Gamepad2, label: rotuloDoMenu("/quiz"), path: "/quiz" },
      { icon: Heart, label: rotuloDoMenu("/mentoria"), path: "/mentoria" },
    ],
  },
  {
    title: "Competição",
    icon: Sparkles,
    defaultOpen: false,
    items: [
      { icon: Award, label: rotuloDoMenu("/leagues"), path: "/leagues" },
      { icon: Swords, label: rotuloDoMenu("/duelos"), path: "/duelos" },
      { icon: Dices, label: rotuloDoMenu("/roleta"), path: "/roleta" },
      { icon: Gift, label: rotuloDoMenu("/raspadinha"), path: "/raspadinha" },
      { icon: Layers, label: rotuloDoMenu("/album"), path: "/album" },
      { icon: Zap, label: rotuloDoMenu("/relampago"), path: "/relampago" },
      { icon: Grid3X3, label: rotuloDoMenu("/bingo"), path: "/bingo" },
      { icon: Brain, label: rotuloDoMenu("/memoria"), path: "/memoria" },
      { icon: ListOrdered, label: rotuloDoMenu("/sequencia"), path: "/sequencia" },
      { icon: Dices, label: rotuloDoMenu("/tabuleiro"), path: "/tabuleiro" },
      { icon: Swords, label: rotuloDoMenu("/torneios"), path: "/torneios" },
      {
        icon: Flag,
        label: "Guerra de departamentos",
        path: "/guerra-departamentos",
      },
      { icon: Gavel, label: rotuloDoMenu("/leilao"), path: "/leilao" },
      { icon: Rocket, label: rotuloDoMenu("/campanhas"), path: "/campanhas" },
            { icon: TrendingUp, label: rotuloDoMenu("/previsoes"), path: "/previsoes" },
            { icon: Swords, label: rotuloDoMenu("/chefao"), path: "/chefao" },
            { icon: HelpCircle, label: rotuloDoMenu("/pergunta-do-dia"), path: "/pergunta-do-dia" },
    ],
  },
  {
    title: "Comunicação",
    icon: Users,
    defaultOpen: false,
    items: [
      { icon: Activity, label: rotuloDoMenu("/engajamento"), path: "/engajamento" },
      {
        icon: MessageSquare,
        label: "Canal de opiniões",
        path: "/engajamento/opinioes",
      },
      { icon: BarChart3, label: rotuloDoMenu("/surveys"), path: "/surveys" },
      { icon: Gauge, label: rotuloDoMenu("/clima"), path: "/clima" },
      { icon: MessageSquare, label: rotuloDoMenu("/feedback"), path: "/feedback" },
      { icon: Megaphone, label: rotuloDoMenu("/announcements"), path: "/announcements" },
    ],
  },
  {
    title: "Recompensas",
    icon: ShoppingBag,
    defaultOpen: false,
    items: [{ icon: ShoppingBag, label: rotuloDoMenu("/loja"), path: "/loja" }],
  },
];


/**
 * Itens do menu "Mais" do celular (etapa 148). Mesmo papel de `navCategories`:
 * a visibilidade vem do `minRole` do manifesto, nunca de lista propria.
 */
export const itensDoMenuMais: ItemMenu[] = [
  { icon: Gamepad2, label: rotuloDoMenu("/quiz"), path: "/quiz", color: "text-warning" },
  { icon: BarChart3, label: rotuloDoMenu("/estatisticas"), path: "/estatisticas", color: "text-blue-500" },
  { icon: MessageSquare, label: rotuloDoMenu("/feed"), path: "/feed", color: "text-success" },
  { icon: BookOpen, label: rotuloDoMenu("/trails"), path: "/trails", color: "text-primary" },
  { icon: Swords, label: rotuloDoMenu("/duelos"), path: "/duelos", color: "text-destructive" },
  { icon: Clock, label: rotuloDoMenu("/ponto"), path: "/ponto", color: "text-sky-500" },
  { icon: User, label: rotuloDoMenu("/profile"), path: "/profile", color: "text-slate-500" },
  { icon: Sparkles, label: rotuloDoMenu("/conquistas"), path: "/conquistas", color: "text-warning-strong" },
  { icon: Megaphone, label: rotuloDoMenu("/announcements"), path: "/announcements", color: "text-pink-500" },
  { icon: Settings, label: rotuloDoMenu("/admin"), path: "/admin", color: "text-slate-500" },
  { icon: HelpCircle, label: rotuloDoMenu("/surveys"), path: "/surveys", color: "text-cyan-500" },
];

/** Itens do "Mais" que o papel de quem esta logado pode abrir. */
export function itensDoMenuMaisPara(papeis: PapeisDoUsuario): ItemMenu[] {
  return filtrarPorPapel([{ items: itensDoMenuMais }], papeis)[0]?.items ?? [];
}

/** Categorias do menu lateral ja filtradas pelo papel de quem esta logado. */
export function categoriasDoMenu(papeis: PapeisDoUsuario): CategoriaMenu[] {
  return filtrarPorPapel(navCategories, papeis);
}
