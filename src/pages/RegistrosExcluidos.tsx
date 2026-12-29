import { useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArchiveRestore } from "lucide-react";
import { toast } from "sonner";
import { BackLink } from "@/components/navigation/BackLink";
import { comRegiaoPrincipal } from "@/components/navigation/comRegiaoPrincipal";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SkeletonList } from "@/components/ui/skeleton";
import { registrosExcluidosService, TAMANHO_PAGINA_EXCLUIDOS } from "@/services/registrosExcluidosService";

/** `sales_campaigns` vira `Sales campaigns`: o nome da tabela identifica a origem. */
const nomeDaOrigem = (tabela: string) => {
  const texto = tabela.replace(/_/g, " ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

/** Tudo o que foi excluído continua guardado: aqui se vê quem excluiu e se restaura. */
function RegistrosExcluidos() {
  const queryClient = useQueryClient();
  const [tabela, setTabela] = useState("");
  const filtro = tabela.trim().toLowerCase().replace(/\s+/g, "_");

  const lista = useInfiniteQuery({
    queryKey: ["registros-excluidos", filtro],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => registrosExcluidosService.listar(filtro || undefined, pageParam),
    getNextPageParam: (pagina) =>
      pagina.length === TAMANHO_PAGINA_EXCLUIDOS ? pagina[pagina.length - 1].id : undefined,
  });

  const restaurar = useMutation({
    mutationFn: (id: number) => registrosExcluidosService.restaurar(id),
    onSuccess: (quantidade) => {
      void queryClient.invalidateQueries();
      toast.success(quantidade > 1 ? `Restaurado com ${quantidade - 1} itens vinculados` : "Registro restaurado");
    },
    onError: (e) => {
      console.error("[registrosExcluidos] restauração falhou", e);
      toast.error("Não foi possível restaurar. Tente de novo em instantes.");
    },
  });

  const registros = lista.data?.pages.flat() ?? [];

  return (
    <div className="p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col items-start gap-1">
          <BackLink to="/admin" label="Administração" />
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ArchiveRestore className="w-7 h-7 text-primary" aria-hidden />
            Registros excluídos
          </h1>
          <p className="text-sm text-muted-foreground">
            Nada é apagado de verdade: veja quem excluiu, quando, e restaure se precisar
          </p>
        </div>

        <div className="max-w-sm space-y-1">
          <Label htmlFor="excluidos-origem">Origem</Label>
          <Input
            id="excluidos-origem"
            value={tabela}
            onChange={(e) => setTabela(e.target.value)}
            placeholder="Ex.: sales campaigns"
          />
        </div>

        {lista.isLoading ? (
          <Card>
            <CardContent className="p-8" aria-busy="true" aria-label="Carregando registros excluídos">
              <SkeletonList items={4} />
            </CardContent>
          </Card>
        ) : lista.isError ? (
          <ErrorState
            compact
            title="Não foi possível carregar os registros excluídos"
            onRetry={() => void lista.refetch()}
          />
        ) : registros.length === 0 ? (
          <EmptyState compact title="Nenhum registro excluído" description="As exclusões do sistema aparecem aqui." />
        ) : (
          <Card>
            <CardContent className="p-0">
              <ul className="divide-y divide-border">
                {registros.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {nomeDaOrigem(r.tabela)}
                        {r.rotulo ? `: ${r.rotulo}` : ""}
                        {r.em_cascata && (
                          <Badge variant="outline" className="ml-2">
                            junto com o principal
                          </Badge>
                        )}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {r.excluido_por_nome}, em {new Date(r.excluido_em).toLocaleString("pt-BR")}
                      </p>
                    </div>
                    {r.restaurado_em ? (
                      <Badge variant="secondary">Restaurado</Badge>
                    ) : r.restauravel ? (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant="outline" disabled={restaurar.isPending}>
                            Restaurar
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Restaurar {r.rotulo || "este registro"}?</AlertDialogTitle>
                            <AlertDialogDescription>
                              O registro volta às telas junto com os itens que saíram com ele.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => restaurar.mutate(r.id)}>
                              Confirmar restauração
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    ) : (
                      <span className="text-xs text-muted-foreground">Credencial: cadastre uma nova</span>
                    )}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {lista.hasNextPage && (
          <div className="flex justify-center">
            <Button variant="outline" onClick={() => void lista.fetchNextPage()} disabled={lista.isFetchingNextPage}>
              {lista.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default comRegiaoPrincipal(RegistrosExcluidos);
