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
