import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { securityService, type RateLimitRule } from "@/services/securityService";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { 
  Shield, Plus, Pencil, Trash2, Save
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ConfirmDialog";


export function RateLimitRulesPanel() {
  const queryClient = useQueryClient();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RateLimitRule | null>(null);
  // Etapa 120: apagar a regra de limite deixa o endpoint exposto ate alguem recriar.
  const [excluirRegra, setExcluirRegra] = useState<RateLimitRule | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    endpoint_pattern: "",
    requests_per_minute: 60,
    requests_per_hour: 1000,
    block_duration_minutes: 15,
    applies_to_authenticated: true,
    applies_to_anonymous: true,
  });

  const { data: rules, isLoading } = useQuery({
    queryKey: ["rate-limit-rules"],
    queryFn: securityService.getRateLimitRules,
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) => 
      securityService.toggleRateLimitRule(id, is_active),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rate-limit-rules"] });
    },
  });

  const saveMutation = useMutation({
    mutationFn: (data: Partial<RateLimitRule>) => securityService.saveRateLimitRule(data),
    onSuccess: () => {
      toast.success(editingRule ? "Regra atualizada" : "Regra criada");
      queryClient.invalidateQueries({ queryKey: ["rate-limit-rules"] });
      setIsAddDialogOpen(false);
      setEditingRule(null);
      resetForm();
    },
    onError: () => {
      toast.error("Erro ao salvar regra");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: securityService.deleteRateLimitRule,
    onSuccess: () => {
      toast.success("Regra excluída");
      queryClient.invalidateQueries({ queryKey: ["rate-limit-rules"] });
    },
    onError: () => {
      toast.error("Erro ao excluir regra");
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      endpoint_pattern: "",
      requests_per_minute: 60,
      requests_per_hour: 1000,
      block_duration_minutes: 15,
      applies_to_authenticated: true,
      applies_to_anonymous: true,
    });
  };

  const openEditDialog = (rule: RateLimitRule) => {
    setEditingRule(rule);
    setFormData({
      name: rule.name,
      endpoint_pattern: rule.endpoint_pattern,
      requests_per_minute: rule.requests_per_minute,
      requests_per_hour: rule.requests_per_hour,
      block_duration_minutes: rule.block_duration_minutes,
      applies_to_authenticated: rule.applies_to_authenticated,
      applies_to_anonymous: rule.applies_to_anonymous,
    });
    setIsAddDialogOpen(true);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Regras de rate limiting
          </CardTitle>
          <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
            setIsAddDialogOpen(open);
            if (!open) {
              setEditingRule(null);
              resetForm();
            }
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Nova regra
              </Button>
            </DialogTrigger>
            <DialogContent size="md">
              <DialogHeader>
                <DialogTitle>{editingRule ? "Editar Regra" : "Nova regra"}</DialogTitle>
                <DialogDescription>
                  Configure os limites de requisições
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div>
                  <Label htmlFor="rate-limit-rules-panel-1">Nome</Label>
                  <Input id="rate-limit-rules-panel-1"
                    placeholder="Ex: aPI Geral"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="rate-limit-rules-panel-2">Padrão do endereço</Label>
                  <Input id="rate-limit-rules-panel-2"
                    placeholder="Ex: /api/*"
                    value={formData.endpoint_pattern}
                    onChange={(e) => setFormData({ ...formData, endpoint_pattern: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="rate-limit-rules-panel-3">Requisições/min</Label>
                    <Input id="rate-limit-rules-panel-3"
                      type="number"
                      value={formData.requests_per_minute}
                      onChange={(e) => setFormData({ ...formData, requests_per_minute: parseInt(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="rate-limit-rules-panel-4">Requisições/hora</Label>
                    <Input id="rate-limit-rules-panel-4"
                      type="number"
                      value={formData.requests_per_hour}
                      onChange={(e) => setFormData({ ...formData, requests_per_hour: parseInt(e.target.value) })}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="rate-limit-rules-panel-5">Duração do bloqueio (min)</Label>
                  <Input id="rate-limit-rules-panel-5"
                    type="number"
                    value={formData.block_duration_minutes}
                    onChange={(e) => setFormData({ ...formData, block_duration_minutes: parseInt(e.target.value) })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium leading-none">Aplicar a autenticados</span>
                  <Switch
                    checked={formData.applies_to_authenticated}
                    onCheckedChange={(checked) => setFormData({ ...formData, applies_to_authenticated: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium leading-none">Aplicar a anônimos</span>
                  <Switch
                    checked={formData.applies_to_anonymous}
                    onCheckedChange={(checked) => setFormData({ ...formData, applies_to_anonymous: checked })}
                  />
                </div>
                <Button
                  className="w-full"
                  onClick={() => saveMutation.mutate(editingRule ? { ...formData, id: editingRule.id } : formData)}
                  disabled={saveMutation.isPending || !formData.name || !formData.endpoint_pattern}
                >
                  {saveMutation.isPending ? (
                    <Spinner className="w-4 h-4" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Salvar
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ativo</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Endereço de rede</TableHead>
                <TableHead>Limites</TableHead>
                <TableHead>Bloqueio</TableHead>
                <TableHead>Aplica a</TableHead>
                <TableHead className="w-[100px]">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules?.map((rule) => (
                <TableRow key={rule.id}>
                  <TableCell>
                    <Switch
                      checked={rule.is_active}
                      onCheckedChange={(checked) => toggleMutation.mutate({ id: rule.id, is_active: checked })}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{rule.name}</TableCell>
                  <TableCell>
                    <code className="bg-muted px-2 py-1 rounded text-sm">{rule.endpoint_pattern}</code>
                  </TableCell>
                  <TableCell className="text-sm">
                    {rule.requests_per_minute}/min, {rule.requests_per_hour}/hora
                  </TableCell>
                  <TableCell>{rule.block_duration_minutes} min</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {rule.applies_to_authenticated && <Badge variant="outline">Auth</Badge>}
                      {rule.applies_to_anonymous && <Badge variant="secondary">Anon</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" aria-label="Editar regra" onClick={() => openEditDialog(rule)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setExcluirRegra(rule)}
                        aria-label="Excluir regra"
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <ConfirmDialog
        open={!!excluirRegra}
        onOpenChange={(aberto) => { if (!aberto) setExcluirRegra(null); }}
        variant="danger"
        title="Excluir esta regra de limite?"
        description="Sem a regra, o acesso a esta rota deixa de ser limitado. Em vez de excluir, use o interruptor para suspender temporariamente. O administrador pode restaurar em Registros excluídos."
        confirmText="Excluir regra"
        cancelText="Manter"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (!excluirRegra) return;
          deleteMutation.mutate(excluirRegra.id, { onSettled: () => setExcluirRegra(null) });
        }}
        onCancel={() => setExcluirRegra(null)}
      />
    </Card>
  );
}
