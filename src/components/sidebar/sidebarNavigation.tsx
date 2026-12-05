/**
 * Politica unica de historico da navegacao (etapa 35 do plano de UX).
 *
 * - Trocar de area (item da barra inferior ou da lateral) = replace: a
 *   sequencia de abas tocadas nao vira pilha de Voltar.
 * - Tocar no item que ja esta ativo = nao navega; so volta ao topo da tela.
 * - Selecionar item de lista e abrir detalhe = push (use navigate normal).
 * - Entrar/sair da conta = replace (nunca voltar ao formulario de login).
 */
import { comportamentoDeRolagem } from "@/lib/motionPreference";

export type NavegarPolitica = (path: string, opcoes?: { replace?: boolean }) => void;

/** Executa a navegacao respeitando as regras acima. */
export function navegarComoAba(navegar: NavegarPolitica, path: string, atual: string): void {
  if (path === atual) {
    window.scrollTo({ top: 0, behavior: comportamentoDeRolagem() });
    return;
  }
  navegar(path, { replace: true });
}

/** Gestos que o proprio navegador resolve (nova aba, nova janela, download). */
export function cliqueDeNovaAba(evento: React.MouseEvent<HTMLAnchorElement>): boolean {
  return (
    evento.ctrlKey ||
    evento.metaKey ||
    evento.shiftKey ||
    evento.altKey ||
    (evento.button ?? 0) !== 0
  );
}

/**
 * Clique num item de menu que agora e link (<a href>, etapa 146): o padrao do
 * navegador ja abre em nova aba (Ctrl/Cmd/Shift, botao do meio, target) e o
 * react-router por baixo so precisa da decisao de historico no clique comum.
 * Sem Router montado (teste/render isolado) o link segue como link de verdade.
 */
/**
 * Clique simples num item de menu: decide historico (replace) ou volta ao topo
 * quando o item ja e o atual. Chamado no clique de um <Link> (etapa 146), em que
 * o react-router ja cuida do href e dos gestos de nova aba.
 */
export function prepararCliqueEmItemDeMenu(
  path: string,
  atual: string,
  navegar: NavegarPolitica,
): void {
  if (path !== atual) navegar(path, { replace: true });
  else window.scrollTo({ top: 0, behavior: comportamentoDeRolagem() });
}
