/**
 * Rotulos traduziveis do menu lateral e da barra "Mais".
 *
 * O manifesto de rotas (`src/lib/routes.ts`) guarda o rotulo em portugues, que
 * e a fonte unica de texto de menu. Aqui fica apenas o mapa rota -> chave do
 * dicionario: sem ele o dicionario de `src/i18n/translations.ts` nunca era
 * consultado e o seletor de idioma do rodape nao mudava nada na tela.
 *
 * Rota sem chave cai no rotulo do manifesto, entao nenhum menu some ou fica
 * vazio enquanto a traducao de uma tela nova nao for escrita.
 */
import { defaultLocale, type SupportedLocale, type Translations } from "./translations";

type ChaveDeNavegacao = Exclude<keyof Translations["navigation"], "categories">;
type ChaveDeCategoria = keyof Translations["navigation"]["categories"];

const CHAVE_POR_ROTA: Record<string, ChaveDeNavegacao> = {
  "/": "dashboard",
  "/profile": "profile",
  "/conquistas": "achievements",
  "/goals": "goals",
  "/leagues": "leagues",
  "/trails": "trails",
  "/quiz": "quiz",
  "/loja": "shop",
  "/feed": "socialFeed",
  "/announcements": "announcements",
  "/admin": "admin",
  "/configuracoes": "settings",
  "/duelos": "duels",
  "/estatisticas": "statistics",
  "/mentoria": "mentorship",
  "/checkins": "checkins",
  "/surveys": "surveys",
  "/ponto": "attendance",
  "/feedback": "feedback",
};

const CHAVE_POR_CATEGORIA: Record<string, ChaveDeCategoria> = {
  "Meu progresso": "myProgress",
  Objetivos: "goals",
  Aprendizado: "learning",
  Competição: "competition",
  Comunicação: "communication",
  Recompensas: "rewards",
};

/**
 * Rotulo da rota no idioma pedido.
 *
 * Em pt-BR devolve `padrao` (o rotulo do manifesto) de proposito: o texto
 * portugues ja estava escrito e revisado ali, e troca-lo pelo do dicionario
 * mudaria a tela de quem usa o app hoje ("Painel admin" viraria
 * "Administracao"). Nos demais locales traduz, com `padrao` como reserva
 * quando a rota ainda nao tem chave.
 */
export function traduzirRotuloDoMenu(
  path: string,
  padrao: string,
  t: Translations,
  locale: SupportedLocale,
): string {
  if (locale === defaultLocale) return padrao;
  const chave = CHAVE_POR_ROTA[path];
  return chave ? t.navigation[chave] : padrao;
}

/** Titulo da categoria no idioma pedido; o proprio titulo em pt-BR ou sem chave. */
export function traduzirCategoriaDoMenu(
  titulo: string,
  t: Translations,
  locale: SupportedLocale,
): string {
  if (locale === defaultLocale) return titulo;
  const chave = CHAVE_POR_CATEGORIA[titulo];
  return chave ? t.navigation.categories[chave] : titulo;
}
