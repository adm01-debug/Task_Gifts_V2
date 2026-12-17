import { cn } from "@/lib/utils";

/**
 * Esqueleto neutro de carregamento (etapa 59): cabeçalho + miolo, sem coluna
 * lateral — só `/` e `/perfil` têm sidebar, então desenhar a coluna em todas as
 * rotas criaria um salto de layout exatamente onde ela não existe.
 *
 * `aria-hidden` nas formas + texto só para leitor de tela: antes nenhum dos
 * loaders anunciava nada e a pessoa ficava no silêncio.
 *
 * Aparece só depois de 150 ms e fica pelo menos 400 ms (etapa 70), via
 * `IndicadorAtrasado`.
 */
export function AppShellSkeleton({ className, linhas = 3 }: { className?: string; linhas?: number }) {
  return (
    // `id="main-content"` + `data-esqueleto`: o Skip Links ("Ir para conteúdo
    // principal") precisa de alvo também durante a carga; o marcador permite ao
    // PageTransition saber que ainda é esqueleto e não roubar o foco de um nó
    // que vai desaparecer quando o chunk chegar.
    <main
      id="main-content"
      data-esqueleto="true"
      tabIndex={-1}
      aria-busy="true"
      className={cn("min-h-dvh bg-background focus:outline-none", className)}
    >
      <p className="sr-only" role="status" aria-live="polite" aria-label="Carregando a página">
        Carregando…
      </p>
      <div aria-hidden="true" className="px-4 pt-6 pb-4 space-y-3">
        <div className="h-3 w-24 rounded-full bg-muted" />
        <div className="h-8 w-52 max-w-[70%] rounded-lg bg-muted" />
        <div className="h-3 w-56 max-w-full rounded-full bg-muted/70" />
      </div>
      <div aria-hidden="true" className="px-4 space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-muted/60" />
          ))}
        </div>
        {Array.from({ length: linhas }).map((_, i) => (
          <div key={i} className="h-16 rounded-xl bg-muted/50" style={{ opacity: 1 - i * 0.15 }} />
        ))}
      </div>
    </main>
  );
}
