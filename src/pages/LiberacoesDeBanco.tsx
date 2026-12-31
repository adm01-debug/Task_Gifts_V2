import { useInfiniteQuery } from "@tanstack/react-query";
import { Database, ExternalLink, ShieldCheck } from "lucide-react";
import { BackLink } from "@/components/navigation/BackLink";
import { comRegiaoPrincipal } from "@/components/navigation/comRegiaoPrincipal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import {
  liberacoesDeBancoService,
  TAMANHO_PAGINA_LIBERACOES,
  type LiberacaoDeBanco,
} from "@/services/liberacoesDeBancoService";

const REPOSITORIO = "https://github.com/adm01-debug/Task_Gifts_V2";

const ambienteRotulo: Record<LiberacaoDeBanco["ambiente"], string> = {
  producao: "Produção",
  homologacao: "Homologação",
  local: "Local",
};

const curto = (sha: string) => sha.slice(0, 7);

/**
 * Registro permanente de liberações de banco.
 *
 * Cada mudança de estrutura em produção fica aqui com PR, commit, motivo e
 * evidência — as mesmas informações que antes existiam só na descrição de um
 * status de commit e desapareciam depois do merge.
 */
function LiberacoesDeBanco() {
  const lista = useInfiniteQuery({
    queryKey: ["liberacoes-de-banco"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => liberacoesDeBancoService.listar(pageParam),
    getNextPageParam: (pagina) =>
      pagina.length === TAMANHO_PAGINA_LIBERACOES
        ? pagina[pagina.length - 1].criado_em
        : undefined,
  });

  const liberacoes = lista.data?.pages.flat() ?? [];

  return (
    <div className="p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col items-start gap-1">
          <BackLink to="/admin" label="Administração" />
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Database className="w-7 h-7 text-primary" aria-hidden />
            Liberações de banco
          </h1>
          <p className="text-sm text-muted-foreground">
            Quem liberou cada mudança de estrutura em produção, quando e com qual prova
          </p>
        </div>

        {lista.isLoading ? (
          <Card>
            <CardContent className="p-8" aria-busy="true" aria-label="Carregando liberações de banco">
              <SkeletonList items={4} />
            </CardContent>
          </Card>
        ) : lista.isError ? (
          <ErrorState
            compact
            title="Não foi possível carregar as liberações de banco"
            onRetry={() => void lista.refetch()}
          />
        ) : liberacoes.length === 0 ? (
          <EmptyState
            compact
            title="Nenhuma liberação registrada"
            description="As liberações de banco aparecem aqui conforme forem registradas."
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <ul className="divide-y divide-border">
                {liberacoes.map((l) => (
                  <li key={l.id} className="space-y-2 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden />
                      <p className="font-medium">PR #{l.pr_numero}</p>
                      <Badge variant={l.ambiente === "producao" ? "default" : "secondary"}>
                        {ambienteRotulo[l.ambiente]}
                      </Badge>
                      <a
                        className="inline-flex items-center gap-1 text-xs text-primary underline-offset-2 hover:underline"
                        href={`${REPOSITORIO}/pull/${l.pr_numero}`}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        <code>{curto(l.commit_sha)}</code>
                        <ExternalLink className="w-3 h-3" aria-hidden />
                      </a>
                    </div>
                    <p className="text-sm">{l.motivo}</p>
                    <p className="text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Prova:</span> {l.evidencia}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {l.autor}, em {new Date(l.criado_em).toLocaleString("pt-BR")}
                    </p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {lista.hasNextPage && (
          <div className="flex justify-center">
            <Button
              variant="outline"
              onClick={() => void lista.fetchNextPage()}
              disabled={lista.isFetchingNextPage}
            >
              {lista.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default comRegiaoPrincipal(LiberacoesDeBanco);