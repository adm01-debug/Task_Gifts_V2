import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/navigation";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { getErrorMessage } from "@/lib/errorMessages";
import {
  TAMANHO_MINIMO_CHAVE,
  cadastrarChaveIndicadores360,
  chaveRevogada,
  chaveVencida,
  definirChaveIndicadores360Ativa,
  gerarChaveIndicadores360,
  listarChavesIndicadores360,
  revogarChaveIndicadores360,
  type ChaveIndicadores360Resumo,
} from "@/services/chavesIndicadores360Service";

function formatarData(valor: string | null): string {
  if (!valor) return "nunca";
  return new Date(valor).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export default function ChavesIndicadores360() {
  const queryClient = useQueryClient();
  const [nome, setNome] = useState("");
  const [empresaId, setEmpresaId] = useState("");
  const [expiraEm, setExpiraEm] = useState("");
  // A chave só aparece uma vez: quem cadastra precisa copiá-la e levar para o
  // cofre do Promo 360 antes de sair da tela.
  const [recemCriada, setRecemCriada] = useState<{ nome: string; chave: string } | null>(null);
  const [revogar, setRevogar] = useState<ChaveIndicadores360Resumo | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["indicadores-360-chaves"],
    queryFn: listarChavesIndicadores360,
    staleTime: 30_000,
  });
  const chaves = data || [];
  const invalidar = () => queryClient.invalidateQueries({ queryKey: ["indicadores-360-chaves"] });

  const criar = useMutation({
    mutationFn: async () => {
      const chave = gerarChaveIndicadores360();
      await cadastrarChaveIndicadores360({
        nome,
        chave,
        empresaId: empresaId || null,
        expiraEm: expiraEm ? new Date(expiraEm).toISOString() : null,
      });
      return { nome: nome.trim(), chave };
    },
    onSuccess: (criada) => {
      invalidar();
      setRecemCriada(criada);
      setNome("");
      setEmpresaId("");
      setExpiraEm("");
      toast.success("Chave criada. Copie e guarde no cofre do Promo 360.");
    },
    onError: (err: unknown) =>
      toast.error(err instanceof Error ? getErrorMessage(err) : "Falha ao criar a chave."),
  });

  const alternar = useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) => definirChaveIndicadores360Ativa(id, ativo),
    onSuccess: () => {
      invalidar();
      toast.success("Situação da chave atualizada.");
    },
    onError: (err: unknown) =>
      toast.error(err instanceof Error ? getErrorMessage(err) : "Falha ao alterar a chave."),
  });

  const revogarMutation = useMutation({
    mutationFn: (id: string) => revogarChaveIndicadores360(id),
    onSuccess: () => {
      invalidar();
      setRevogar(null);
      toast.success("Chave revogada. O Promo 360 perde o acesso.");
    },
    onError: (err: unknown) =>
      toast.error(err instanceof Error ? getErrorMessage(err) : "Falha ao revogar a chave."),
  });

  const copiar = async () => {
    if (!recemCriada) return;
    try {
      await navigator.clipboard.writeText(recemCriada.chave);
      toast.success("Chave copiada.");
    } catch {
      toast.error("O navegador não deixou copiar. Selecione o texto e copie manualmente.");
    }
  };

  const formularioValido = nome.trim().length > 0 && !criar.isPending;

  return (
    <PageShell
      margemPropria
      title="Chaves da porta 360"
      subtitle="Quem pode ler os números do Gifts pelo Promo 360 — o segredo fica só como hash"
      icon={<KeyRound className="h-6 w-6" />}
      backFallback="/admin"
    >
      <div className="mx-auto max-w-7xl space-y-6 p-4 pb-24 md:p-6 lg:p-8">
        {recemCriada && (
          <Alert>
            <KeyRound className="h-4 w-4" />
            <AlertTitle>Chave de “{recemCriada.nome}” — aparece só agora</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                Copie e entregue ao responsável do Promo 360 por canal seguro. Depois de sair desta
                tela o valor não é mostrado de novo; se perder, revogue e crie outra.
              </p>
              <code className="block break-all rounded bg-muted p-2 text-xs">{recemCriada.chave}</code>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={copiar}>
                  <Copy className="mr-2 h-4 w-4" /> Copiar chave
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRecemCriada(null)}>
                  Já guardei
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Nova chave</CardTitle>
            <CardDescription>
              O sistema sorteia o segredo com {TAMANHO_MINIMO_CHAVE * 2} caracteres. Deixe a validade
              em branco para uma chave sem prazo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-4 md:grid-cols-4 md:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                if (formularioValido) criar.mutate();
              }}
            >
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="chave-nome">Nome</Label>
                <Input
                  id="chave-nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Promo 360 — produção"
                  maxLength={120}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="chave-empresa">Empresa (opcional)</Label>
                <Input
                  id="chave-empresa"
                  value={empresaId}
                  onChange={(e) => setEmpresaId(e.target.value)}
                  placeholder="só se for uma empresa"
                  maxLength={80}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="chave-expira">Vale até (opcional)</Label>
                <Input
                  id="chave-expira"
                  type="date"
                  value={expiraEm}
                  onChange={(e) => setExpiraEm(e.target.value)}
                />
              </div>
              <div className="md:col-span-4">
                <Button type="submit" disabled={!formularioValido}>
                  <Plus className="mr-2 h-4 w-4" />
                  {criar.isPending ? "Criando…" : "Criar chave"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Chaves cadastradas</CardTitle>
            <CardDescription>
              Desligar suspende o acesso na hora e mantém o cadastro. Revogar encerra a chave para
              sempre — o segredo nunca é mostrado de novo, então quem precisa voltar gera outra.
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
                  Não foi possível listar as chaves da porta 360. Tente novamente.
                </AlertDescription>
              </Alert>
            )}

            {!isLoading && !error && chaves.length === 0 && (
              <EmptyState
                compact
                icon={KeyRound}
                title="Nenhuma chave cadastrada"
                description="Sem chave cadastrada a porta indicadores-360 recusa toda chamada."
              />
            )}

            {!isLoading && !error && chaves.length > 0 && (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Empresa</TableHead>
                      <TableHead>Criada</TableHead>
                      <TableHead>Vale até</TableHead>
                      <TableHead>Último acesso</TableHead>
                      <TableHead>Ativa</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {chaves.map((chave) => {
                      const vencida = chaveVencida(chave);
                      const revogada = chaveRevogada(chave);
                      return (
                        <TableRow key={chave.id}>
                          <TableCell className="font-medium">
                            {chave.nome}
                            {revogada && (
                              <Badge variant="destructive" className="ml-2">
                                revogada
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {chave.empresa_id || "todas"}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatarData(chave.criado_em)}
                          </TableCell>
                          <TableCell>
                            {chave.expira_em ? (
                              <Badge variant={vencida ? "destructive" : "outline"}>
                                {formatarData(chave.expira_em)}
                              </Badge>
                            ) : (
                              <span className="text-sm text-muted-foreground">sem prazo</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatarData(chave.ultimo_acesso_em)}
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={chave.ativo}
                              aria-label={`Ativar chave ${chave.nome}`}
                              onCheckedChange={(ativo) => alternar.mutate({ id: chave.id, ativo })}
                              disabled={alternar.isPending || revogada}
                              title={revogada ? "Chave revogada não volta a funcionar" : undefined}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setRevogar(chave)}
                              disabled={revogada}
                              aria-label={`Revogar chave ${chave.nome}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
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
        open={revogar !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setRevogar(null);
        }}
        title="Revogar esta chave?"
        description={
          revogar
            ? `“${revogar.nome}” para de funcionar imediatamente e o Promo 360 perde o acesso até receber outra chave. A revogação não tem volta.`
            : ""
        }
        confirmText="Revogar"
        loadingText="Revogando…"
        variant="danger"
        loading={revogarMutation.isPending}
        onConfirm={() => {
          if (revogar) revogarMutation.mutate(revogar.id);
        }}
      />
    </PageShell>
  );
}
