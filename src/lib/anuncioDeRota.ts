/**
 * Regiao viva unica da troca de rota (WCAG 2.2 4.1.3).
 *
 * O nó é persistente: quem cria/remove o `role="status"` a cada anúncio deixa
 * vários leitores de tela em silêncio, porque o nó nasce já com o texto. Aqui
 * ele existe desde o primeiro quadro e só o conteúdo muda.
 *
 * Quem avisa o título é quem sabe o título: PageShell (title), SEOHead (as
 * páginas fora do shell) e BreadcrumbLabel (nome real de trilha/campanha).
 * Assim não há timer nem `querySelector("h1")` caçando o título da tela.
 */
const ID_DA_REGIAO = "route-announcer";

let tituloConhecido = "";
let atraso: ReturnType<typeof setTimeout> | undefined;

function escrever(mensagem: string) {
  const regiao = document.getElementById(ID_DA_REGIAO);
  if (!regiao) return;
  if (regiao.textContent === mensagem) return;
  regiao.textContent = mensagem;
}

/** Anuncia o título da tela atual. Silêncio é melhor que anunciar a rota anterior. */
export function atualizarAnuncioDeRota(titulo: string | null | undefined) {
  const limpo = (titulo ?? "").trim();
  // Placeholder do PageShell ou título vazio: não anuncia nada.
  if (!limpo || limpo === "Página") return;
  // Reanuncia o mesmo título quando a rota mudou (ex.: voltar para a home).
  if (limpo === tituloConhecido && document.getElementById(ID_DA_REGIAO)?.textContent) return;
  tituloConhecido = limpo;
  escrever(`Página: ${limpo}`);
}

/**
 * Após uma troca de rota: anuncia o título registrado para ela (ou o
 * `document.title`, que o useRouteTitle já escreveu) e reanuncia quando o
 * título real de um detalhe chega depois (trilhas/:id, campanhas).
 */
export function anunciarRota(_pathname: string) {
  if (typeof window === "undefined") return;
  const regiao = document.getElementById(ID_DA_REGIAO);
  // Limpa para o mesmo título de outra rota voltar a ser anunciado.
  if (regiao) regiao.textContent = "";

  const anunciar = () => {
    const titulo = document.title.trim();
    if (titulo && titulo !== "Task Gifts") {
      atualizarAnuncioDeRota(titulo);
      return;
    }
    const heading = document.querySelector<HTMLElement>("#main-content h1, main h1");
    atualizarAnuncioDeRota(heading?.textContent ?? "");
  };

  // O título dinâmico (nome da trilha/campanha) carrega junto com a tela.
  clearTimeout(atraso);
  atraso = setTimeout(() => {
    anunciar();
    atraso = setTimeout(anunciar, 900);
  }, 120);
}

/**
 * Clique que troca a rota sem clicar num link (botão "Ver perfil", "Abrir
 * trilha"): o foco fica no botão que sumiu e a nova tela não é anunciada.
 * Só age quando a rota muda de fato, em navegação de verdade.
 */
export function navegacaoPorClique(evento: globalThis.MouseEvent) {
  if (typeof window === "undefined") return;
  const alvo = evento.target as HTMLElement | null;
  if (!alvo?.closest("a[href], button, [role='button']")) return;
  const antes = window.location.pathname + window.location.search;
  setTimeout(() => {
    const agora = window.location.pathname + window.location.search;
    if (agora === antes) return;
    const principal = document.getElementById("main-content");
    const ativo = document.activeElement as HTMLElement | null;
    const emDialogo = !!ativo?.closest('[role="dialog"], [role="alertdialog"]');
    if (principal && !emDialogo) principal.focus({ preventScroll: true });
    anunciarRota(window.location.pathname);
  }, 0);
}
