import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { zappMensagensService } from "@/services/zappMensagensService";
import { getErrorMessage } from "@/lib/errorMessages";

/**
 * O colaborador decide se o aviso dele pode cair no grupo de trabalho do
 * departamento quando nao houver telefone cadastrado. Sem este controle o
 * opt-out (`colaborador_grupo_suprimento`) existia no banco e nao tinha como
 * ser exercido por ninguem.
 */
export function AvisoNoGrupoCard() {
  const queryClient = useQueryClient();
  const optOut = useQuery({
    queryKey: ["zapp-opt-out-grupo"],
    queryFn: () => zappMensagensService.meuOptOutDoGrupo(),
  });

  const alternar = useMutation({
    mutationFn: (suprimir: boolean) => zappMensagensService.definirOptOutDoGrupo(suprimir),
    onSuccess: (_dados, suprimir) => {
      toast.success(
        suprimir
          ? "Pronto: seus avisos não vão mais para o grupo do departamento."
          : "Pronto: seus avisos podem voltar a ir para o grupo do departamento.",
      );
      queryClient.invalidateQueries({ queryKey: ["zapp-opt-out-grupo"] });
    },
    onError: (erro: unknown) =>
      toast.error(erro instanceof Error ? getErrorMessage(erro) : "Não foi possível salvar sua escolha."),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageCircle className="h-5 w-5" />
          Avisos no WhatsApp
        </CardTitle>
        <CardDescription>
          Quando você não tem telefone cadastrado, seus avisos da empresa chegam pelo
          grupo de trabalho do seu departamento, no WhatsApp.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {optOut.isLoading ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="aviso-no-grupo" className="text-sm font-medium">
                Receber avisos no grupo do departamento
              </Label>
              <p className="text-xs text-muted-foreground">
                Desligado, você deixa de receber esses avisos. As notificações dentro
                do sistema continuam iguais.
              </p>
            </div>
            <Switch
              id="aviso-no-grupo"
              checked={!optOut.data}
              disabled={alternar.isPending || optOut.isError}
              onCheckedChange={(ligado) => alternar.mutate(!ligado)}
              aria-label="Receber avisos no grupo do departamento"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
