import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, KeyRound, RotateCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreateApiKeyDialog } from "@/components/admin/CreateApiKeyDialog";
import { IssuedCredentialDialog } from "@/components/admin/IssuedCredentialDialog";
import {
  ROTATION_MAX_AGE_DAYS,
  deleteApiKey,
  keysNeedingRotation,
  listApiKeys,
  rotateApiSecret,
  setApiKeyActive,
  type ExternalApiKeySummary,
  type IssuedApiCredential,
} from "@/services/apiKeysService";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { getErrorMessage } from "@/lib/errorMessages";

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export default function ApiKeysAdmin() {
  const queryClient = useQueryClient();
  const [issued, setIssued] = useState<IssuedApiCredential | null>(null);
  // Revogar e rotacionar derrubam a integracao na hora e nao tem volta: cada um pede confirmacao.
  const [revogar, setRevogar] = useState<ExternalApiKeySummary | null>(null);
  const [rotacionar, setRotacionar] = useState<ExternalApiKeySummary | null>(null);

  const { data, isLoading, error } = useQuery<ExternalApiKeySummary[]>({
    queryKey: ["external-api-keys"],
    queryFn: listApiKeys,
    staleTime: 30_000,
  });

  const keys = useMemo(() => data || [], [data]);
  const stale = useMemo(() => keysNeedingRotation(keys), [keys]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["external-api-keys"] });

  const rotateMutation = useMutation({
    mutationFn: (id: string) => rotateApiSecret(id),
    onSuccess: (credential) => {
      invalidate();
      setIssued(credential);
      toast.success("Segredo rotacionado. atualize a integração.");
    },
    onError: (err: unknown) =>
      toast.error(err instanceof Error ? getErrorMessage(err) : "Falha ao rotacionar o segredo."),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setApiKeyActive(id, active),
    onSuccess: () => {
      invalidate();
      toast.success("Status atualizado.");
    },
    onError: (err: unknown) =>
      toast.error(err instanceof Error ? getErrorMessage(err) : "Falha ao atualizar o status."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteApiKey(id),
    onSuccess: () => {
      invalidate();
      toast.success("Chave removida.");
    },
    onError: (err: unknown) =>
      toast.error(err instanceof Error ? getErrorMessage(err) : "Falha ao remover a chave."),
  });

  return (
    <PageShell
      margemPropria
      title="Chaves de API"
      subtitle="Credenciais de integrações externas — segredos armazenados apenas como hash"
      icon={<KeyRound className="h-6 w-6" />}
      backFallback="/admin"
    >
      <div className="mx-auto max-w-7xl space-y-6 p-4 pb-24 md:p-6 lg:p-8">
        <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <CreateApiKeyDialog onIssued={setIssued} />
        </header>

        {stale.length > 0 && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Rotação pendente</AlertTitle>
            <AlertDescription>
              {stale.length} chave(s) ativa(s) sem rotação há {ROTATION_MAX_AGE_DAYS} dias ou mais:{" "}
              {/* Lista curta: com muitas chaves o aviso virava um paredão de
                  nomes e empurrava a tabela para fora da tela. O title guarda
                  a lista completa. */}
              <span title={stale.map((k) => k.name).join(", ")} className="break-words">
                {stale.slice(0, 3).map((k) => k.name).join(", ")}
                {stale.length > 3 ? ` e mais ${stale.length - 3}` : ""}.
              </span>
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Chaves cadastradas</CardTitle>
            <CardDescription>
              O segredo é exibido uma única vez, na criação ou na rotação.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading && (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={`sk-${i}`} className="h-12 w-full" />
                ))}
              </div>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Erro ao carregar</AlertTitle>
                <AlertDescription>
                  Não foi possível listar as chaves de API. Tente novamente.
                </AlertDescription>
              </Alert>
            )}

            {!isLoading && !error && keys.length === 0 && (
              <EmptyState
                compact
                icon={KeyRound}
                title="Nenhuma chave de API ainda"
                description="Crie uma chave para integrar sistemas externos ao seu ambiente."
              />
            )}

            {!isLoading && !error && keys.length > 0 && (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Identificador</TableHead>
                      <TableHead>Permissões</TableHead>
                      <TableHead>Último uso</TableHead>
                      <TableHead>Rotação</TableHead>
                      <TableHead>Ativa</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {keys.map((key) => {
                      const overdue = key.days_since_rotation >= ROTATION_MAX_AGE_DAYS;
                      return (
                        <TableRow key={key.id}>
                          <TableCell className="font-medium">
                            {key.name}
                            {key.description && (
                              <p className="text-xs text-muted-foreground">{key.description}</p>
                            )}
                          </TableCell>
                          <TableCell>
                            <code className="text-xs">{key.api_key}</code>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {key.permissions.map((permission) => (
                                <Badge key={permission} variant="secondary">
                                  {permission}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDate(key.last_used_at)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={overdue ? "destructive" : "outline"}>
                              {key.days_since_rotation}d
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={key.is_active}
                              aria-label={`Ativar chave ${key.name}`}
                              disabled={toggleMutation.isPending}
                              onCheckedChange={(checked) =>
                                toggleMutation.mutate({ id: key.id, active: checked })
                              }
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={rotateMutation.isPending}
                                onClick={() => setRotacionar(key)}
                              >
                                <RotateCw className="mr-1 h-4 w-4" />
                                Rotacionar
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Remover chave ${key.name}`}
                                disabled={deleteMutation.isPending}
                                onClick={() => setRevogar(key)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={!!revogar}
        onOpenChange={(aberto) => { if (!aberto) setRevogar(null); }}
        variant="danger"
        title={`Revogar a chave "${revogar?.name ?? ""}"?`}
        description={`Integrações que usam esta chave param de funcionar imediatamente e o segredo não pode ser recuperado. Último uso: ${formatDate(revogar?.last_used_at ?? null)}. Para suspender temporariamente, use o interruptor "Ativa" na linha da chave.`}
        confirmText="Revogar chave"
        cancelText="Manter chave"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (revogar) deleteMutation.mutate(revogar.id);
          setRevogar(null);
        }}
      />

      <ConfirmDialog
        open={!!rotacionar}
        onOpenChange={(aberto) => { if (!aberto) setRotacionar(null); }}
        variant="warning"
        title={`Rotacionar o segredo de "${rotacionar?.name ?? ""}"?`}
        description="O segredo atual deixa de valer na hora. A integração só volta a funcionar depois que você atualizar o segredo com o valor novo, que aparece uma única vez."
        confirmText="Rotacionar segredo"
        cancelText="Cancelar"
        loading={rotateMutation.isPending}
        onConfirm={() => {
          if (rotacionar) rotateMutation.mutate(rotacionar.id);
          setRotacionar(null);
        }}
      />

      <IssuedCredentialDialog credential={issued} onClose={() => setIssued(null)} />
    </PageShell>
  );
}
