 import { memo, ReactNode, useCallback, useEffect, useRef, useState } from "react";
 import { useIsMobile } from "@/hooks/use-mobile";
import { useLocation } from "react-router-dom";

import { atualizarAnuncioDeRota } from "@/lib/anuncioDeRota";
import { encontrarRota } from "@/lib/routes";
import { PageTitleContext } from "@/lib/pageTitle";
import { GlobalBreadcrumbs } from "./GlobalBreadcrumbs";
import { CopiarLink } from "./CopiarLink";
import { BackLink } from "./BackLink";
import { MobileHeader } from "../MobileHeader";
import { cn } from "@/lib/utils";
import { mainNavItems } from "../mobile/MobileBottomNav";
import { PageContainer } from "@/components/navigation/PageContainer";
import { LARGURAS_DA_PAGINA } from "@/lib/larguraDaPagina";
import { ScreenFeedback } from "./ScreenFeedback";
 import { PullToRefresh } from "../mobile/PullToRefresh";
import { BotaoAtualizar } from "./BotaoAtualizar";
import { BotaoDeAjuda } from "@/components/onboarding/BotaoDeAjuda";
 import { useQueryClient } from "@tanstack/react-query";
 import { useHapticFeedback } from "@/hooks/useHaptics";

interface PageShellProps {
  children: ReactNode;
  /** Page title displayed in header and for accessibility */
  title: string;
  /** Subtitle displayed under the title */
  subtitle?: string;
  /** Icon displayed next to title in header */
  icon?: React.ReactNode;
  /** Additional class for the content wrapper */
  className?: string;
  /** Override fallback path for back button */
  backFallback?: string;
  /** Path for back button */
  backPath?: string;
  /** Hide the back button */
  hideBackButton?: boolean;
  /** Hide breadcrumbs */
  hideBreadcrumbs?: boolean;
  /** Hide the entire header section */
  hideHeader?: boolean;
  /** Voltar da propria tela (ex.: fechar um visualizador aberto por URL). */
  onBack?: () => void;
  /**
   * `compact`: titulo menor e espaco vertical curto, para telas densas
   * (tabelas e logs de admin) verem mais linhas.
   */
  density?: "default" | "compact";
  /**
   * Largura maxima do conteudo (E078). `larga` para telas de trabalho
   * (painel de admin, diagnostico); `padrao` (7xl, 1280px) para o resto.
   */
  largura?: keyof typeof LARGURAS_DA_PAGINA;
  /** A tela ja traz o proprio espaco lateral: o PageShell nao soma o dele (E073). */
  margemPropria?: boolean;
}

/**
 * PageShell - Consistent page wrapper for all level 2+ pages
 * 
 * Provides:
 * - Desktop back button (auto-hidden on root)
 * - Breadcrumbs navigation
 * - Focus management on mount
 * - Consistent padding
 */

// Espaco da barra inferior fixa. O `MobileBottomNav` e `fixed bottom-0 ... z-30`
// com `min-h-[4.25rem]` e `paddingBottom: max(env(safe-area-inset-bottom), 4px)`
// (MobileBottomNav.tsx:251-256), entao ele cobre os ultimos ~68 px de toda tela
// de celular. Nenhuma das telas montadas aqui reservava esse espaco: o fim do
// conteudo ficava embaixo da barra (o botao de enviar de um formulario longo,
// por exemplo).
//
// So CSS, nunca `isMobile`: o padding gated por JS so entra depois do primeiro
// render e faz a pagina inteira pular (etapa 55, ver o comentario em
// Index.tsx:153). O `md:` zera exatamente onde a barra deixa de ser montada —
// `MOBILE_BREAKPOINT` e 768 px (use-mobile.tsx:4), o mesmo valor do `md` do
// Tailwind. As telas de login nao passam pelo PageShell, entao nao ganham
// padding a toa.
//
// As telas que ja colocam o proprio `pb-*` continuam corretas; nelas o espaco
// soma. Tirar esse padding duplicado tela a tela e um PR proprio, com cada
// layout conferido.
const ESPACO_DA_BARRA_INFERIOR =
  "[padding-bottom:calc(4.25rem+max(env(safe-area-inset-bottom,0px),4px))] md:[padding-bottom:0px]";

export const PageShell = memo(function PageShell({
  children,
   title = "Página",
   subtitle,
   icon,
   className,
   backFallback = "/",
   backPath,
   onBack,
   hideBackButton = false,
   hideBreadcrumbs = false,
   hideHeader = false,
   density = "default",
   largura = "padrao",
   margemPropria = false,
 }: PageShellProps) {

  // Desktop: ao rolar, o cabecalho encolhe para uma faixa de 56px com titulo e
  // acoes; no topo volta ao tamanho cheio. A tabela ganha ~150px em 768px de
  // altura. O observador acompanha uma seta invisivel de 64px no topo.
  const [compacto, setCompacto] = useState(false);
  const setaRef = useRef<HTMLDivElement | null>(null);
  const isMobile = useIsMobile();
  const location = useLocation();
  // O titulo da tela alimenta a regiao viva de rota (leitor de tela sabe
  // que a pagina mudou) assim que o PageShell monta.
  useEffect(() => {
    atualizarAnuncioDeRota(title);
  }, [title]);
  useEffect(() => {
    const seta = setaRef.current;
    if (!seta || isMobile || hideHeader || typeof IntersectionObserver === "undefined") return;
    const observador = new IntersectionObserver(([entrada]) => setCompacto(!entrada.isIntersecting), { threshold: 0 });
    observador.observe(seta);
    return () => observador.disconnect();
  }, [isMobile, hideHeader]);

  // Fora das abas o MobileHeader ja mostra Voltar (mesma regra, mesmo manifesto).
  const rotaComVoltarProprio = !mainNavItems.some((item) => item.path === location.pathname);
  // Celular: o MobileHeader mostra a trilha (nome da secao acima, ou o rotulo
  // da aba atual) em uma linha. E o unico lugar com navegacao em texto no topo.
  const rotaAtual = encontrarRota(location.pathname)?.rota;
  // A trilha vem do manifesto: no celular substitui o nome do pai (que, nas
  // telas de admin, repetia "Painel admin" em dezoito telas).
  const avisoTrilha = rotaAtual?.trail;
  const contextoMobile = rotaAtual?.parent
    ? encontrarRota(rotaAtual.parent)?.rota.label
    : rotaAtual?.label;

  // A rolagem (salvar e restaurar so no Voltar) fica no App, em um unico
  // lugar: aqui o hook desmontava a cada troca de rota e zerava o topo.

   const queryClient = useQueryClient();
   const haptic = useHapticFeedback();
 
   const handleRefresh = useCallback(async () => {
     haptic.trigger("light");
     // Só as queries ativas (as que a rota atual usa): invalidar o cache
     // inteiro refazia chamadas de outras telas sem ninguém ver o resultado,
     // gastando rede e bateria. O erro sobe para o PullToRefresh mostrar.
     await queryClient.invalidateQueries({ refetchType: "active" });
   }, [queryClient, haptic]);
 
   const content = (
     <div className={cn("min-h-dvh", ESPACO_DA_BARRA_INFERIOR, className)}>
       {!isMobile && !hideHeader && <div ref={setaRef} aria-hidden="true" className="h-px" />}
       
       {isMobile && !hideHeader && (
        <MobileHeader
          title={title}
          context={
            avisoTrilha ??
            (contextoMobile && contextoMobile !== title ? contextoMobile : undefined)
          }
          backFallback={backPath || backFallback}
          onBack={onBack}
        />
      )}
 
        {!hideHeader && (
          <header
            data-fixo={!isMobile && compacto ? "true" : undefined}
            data-compacto={!isMobile && compacto ? "true" : undefined}
            style={!isMobile && compacto ? { position: "sticky", top: 0, zIndex: 20 } : undefined}
            className={cn(
            "border-b border-border/30",
            // No celular o MobileHeader ja e o unico elemento fixo do topo; o titulo rola com o conteudo.
            isMobile
              ? "py-2 mb-2"
              : cn(
                  // `sticky` entra por estilo em runtime (o observador so roda no
                  // desktop): no celular o titulo continua rolando.
                  "bg-background/60 backdrop-blur-2xl duration-500 motion-reduce:transition-none",
                  density === "compact" ? "mb-4" : "mb-6",
                  compacto ? "py-2" : density === "compact" ? "py-4" : "py-4",
                )
          )}>
            <PageContainer>
              <div className={cn(
                "flex min-w-0 w-full flex-row items-start lg:items-center justify-between",
                isMobile ? "gap-2" : compacto ? "gap-2" : "gap-6",
              )}>
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  {!isMobile && !hideBackButton && !compacto && (
                    <BackLink to={backPath || backFallback} compacto onBack={onBack} />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col">
                    {!isMobile && !compacto && avisoTrilha && (
                      <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{avisoTrilha}</p>
                    )}
                    {!isMobile && !hideBreadcrumbs && !compacto && <GlobalBreadcrumbs className="mb-3" />}
                    {/* Celular: a trilha vira um link compacto para o nivel de cima,
                        acima do titulo. Alvo de toque do BackLink e >= 44px.
                        Fica desligado quando a tela ja tem Voltar (o MobileHeader
                        mostra um em toda rota que nao e aba; duas setas iguais
                        na mesma tela confundem). */}
                    {isMobile && !hideBreadcrumbs && !hideBackButton && !rotaComVoltarProprio && (
                      <BackLink className="mb-2 -ml-3 w-fit" />
                    )}
                    <div className={cn("flex items-center gap-4", compacto && "gap-2")}>
                      {icon && !compacto && (
                        <div
                          className={cn(
                            // Sem brilho: esta caixa aparece em toda tela de
                            // trabalho e o glow e enfeite (nao indica estado).
                            "bg-primary/10 text-primary ring-1 ring-primary/30",
                            isMobile ? "hidden" : density === "compact" ? "p-2 rounded-md" : "p-2 rounded-md",
                          )}
                        >
                          {icon}
                        </div>
                      )}
                      {/* Mobile: o h1 da tela e o do MobileHeader; um segundo
                          aqui faria o leitor de tela ouvir o titulo duas vezes. */}
                      {!isMobile && (
                        <h1
                          className={cn(
                            "font-bold tracking-tight text-foreground leading-tight",
                            compacto ? "text-xl truncate" : density === "compact" ? "text-2xl" : "text-titulo",
                          )}
                        >
                          {title}
                        </h1>
                      )}
                    </div>
                    {subtitle && !compacto && (
                      <p
                        className={cn(
                          "text-muted-foreground max-w-3xl font-medium",
                          isMobile
                            ? "mt-0 line-clamp-2 text-corpo"
                            : density === "compact"
                              ? "mt-1 text-sm leading-snug"
                              : "mt-1 text-corpo",
                        )}
                      >
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>
                {/* Link da tela com o estado atual na URL (aba, filtros, item aberto). */}
                <div className="shrink-0 self-start lg:self-center flex items-center gap-2">
                  <BotaoAtualizar onAtualizar={handleRefresh} />
                  <CopiarLink />
                  <BotaoDeAjuda />
                </div>
              </div>
            </PageContainer>
          </header>
        )}
 
       {/* Content */}
       <main id="main-content" aria-label={title} className="focus:outline-none" tabIndex={-1}>
         <PageContainer largura={largura} margem={!margemPropria}>{children}</PageContainer>
       </main>
       {/* Etapa 196: CES por rota, discreto e no rodape. */}
       <ScreenFeedback key={location.pathname} />
     </div>
   );
 
   // O App ja envolve cada rota em PageTransition; embrulhar aqui de novo
  // duplicava a animacao (0,5 s no Voltar). So o pull-to-refresh e local.
  // O titulo da tela vai para o `document.title` via useRouteTitle (App).
  const conteudoComTitulo = (
    <PageTitleContext.Provider value={title}>{content}</PageTitleContext.Provider>
  );
  return isMobile ? <PullToRefresh onRefresh={handleRefresh}>{conteudoComTitulo}</PullToRefresh> : conteudoComTitulo;
});
