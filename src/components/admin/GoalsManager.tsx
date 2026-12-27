import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Target, Plus, Edit2, Trash2, Save, X, Copy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { showUndoToast } from "@/components/UndoToast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useFormTelemetry } from "@/hooks/useFormTelemetry";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import { getErrorMessage } from "@/lib/errorMessages";

const CHAVE_TEMPLATES = ["goal_templates"] as const;

interface GoalTemplate {
  id: string;
  title: string;
  description: string;
  goal_type: "personal" | "team" | "company";
  priority: "low" | "medium" | "high";
  xp_reward: number;
  coin_reward: number;
}

export function GoalsManager() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<GoalTemplate>>({});
  const [editingId, setEditingId] = useState<string | null>(null);

  const { data: templates = [], isLoading } = useQuery<GoalTemplate[]>({
    queryKey: CHAVE_TEMPLATES,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("goal_templates")
        .select("id, title, description, goal_type, priority, xp_reward, coin_reward")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data as unknown as GoalTemplate[]) || [];
    },
  });

  const upsertMutation = useMutation({
    mutationFn: async (tmpl: Partial<GoalTemplate> & { id?: string }) => {
      if (tmpl.id) {
        const { error } = await supabase
          .from("goal_templates")
          .update({
            title: tmpl.title,
            description: tmpl.description,
            goal_type: tmpl.goal_type,
            priority: tmpl.priority,
            xp_reward: tmpl.xp_reward,
            coin_reward: tmpl.coin_reward,
          })
          .eq("id", tmpl.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("goal_templates")
          .insert({
            title: tmpl.title ?? "Novo template",
            description: tmpl.description,
            goal_type: tmpl.goal_type || "personal",
            priority: tmpl.priority || "medium",
            xp_reward: tmpl.xp_reward ?? 100,
            coin_reward: tmpl.coin_reward ?? 50,
            created_by: user?.id,
          });
        if (error) throw error;
      }
    },
    onSuccess: (_, variables) => {
      toast.success(variables.id ? "Template atualizado!" : "Template criado!");
      qc.invalidateQueries({ queryKey: CHAVE_TEMPLATES });
    },
    onError: (e) => toast.error(`Erro: ${getErrorMessage(e)}`),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("goal_templates")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    // O aviso com "Desfazer" ja confirma a acao; aqui so trata falha.
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHAVE_TEMPLATES });
    },
    onError: (e) => {
      toast.error(`Erro ao remover: ${getErrorMessage(e)}`);
      // Falhou no banco: devolve o card para a lista.
      qc.invalidateQueries({ queryKey: CHAVE_TEMPLATES });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: async (tmpl: GoalTemplate) => {
      const { error } = await supabase
        .from("goal_templates")
        .insert({
          title: `${tmpl.title} (Cópia)`,
          description: tmpl.description,
          goal_type: tmpl.goal_type,
          priority: tmpl.priority,
          xp_reward: tmpl.xp_reward,
          coin_reward: tmpl.coin_reward,
          created_by: user?.id,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Template duplicado!");
      qc.invalidateQueries({ queryKey: CHAVE_TEMPLATES });
    },
    onError: (e) => toast.error(`Erro ao duplicar: ${getErrorMessage(e)}`),
  });

  const rascunhoSujo = Object.values(formData).some(
    (valor) => valor !== undefined && valor !== null && valor !== "",
  );
  const telemetria = useFormTelemetry("goals_manager", {
    dirty: rascunhoSujo,
    ativo: isDialogOpen,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    telemetria.iniciar("title");
    const titulo = (formData.title ?? "").trim();
    if (!editingId && !titulo) {
      telemetria.falhou("title");
      toast.error("Informe o título do template.");
      return;
    }
    telemetria.enviado();
    upsertMutation.mutate({ ...formData, title: titulo || undefined, id: editingId ?? undefined });
    setIsDialogOpen(false);
    setFormData({});
    setEditingId(null);
  };

  const handleEdit = (template: GoalTemplate) => {
    setFormData(template);
    setEditingId(template.id);
    setIsDialogOpen(true);
  };

  // Etapa 71: a lixeira fica ao lado de Duplicar numa grade densa — apagar na
  // hora e irreversivel. O card some na hora (cache), aparece "Desfazer" por
  // 6 s e a exclusao so vai ao banco quando o prazo termina ou ao sair da tela.
  const pendencia = useRef<{ id: string; template: GoalTemplate } | null>(null);

  const executarExclusao = useCallback(
    (id: string) => {
      deleteMutation.mutate(id);
    },
    [deleteMutation],
  );

  const _confirmarPendente = useCallback(() => {
    const p = pendencia.current;
    if (!p) return;
    pendencia.current = null;
    executarExclusao(p.id);
  }, [executarExclusao]);

  const restaurar = useCallback((template: GoalTemplate) => {
    pendencia.current = null;
    qc.setQueryData<GoalTemplate[]>(CHAVE_TEMPLATES, (atual = []) =>
      atual.some((t) => t.id === template.id) ? atual : [...atual, template],
    );
  }, [qc]);

  useEffect(() => {
    // Sair da aba Metas antes dos 6 s: aplica a exclusao pendente.
    return () => {
      const p = pendencia.current;
      if (!p) return;
      pendencia.current = null;
      executarExclusao(p.id);
    };
  }, [executarExclusao]);

  const handleDelete = (template: GoalTemplate) => {
    const anterior = qc.getQueryData<GoalTemplate[]>(CHAVE_TEMPLATES);
    qc.setQueryData<GoalTemplate[]>(CHAVE_TEMPLATES, (atual = []) => atual.filter((t) => t.id !== template.id));
    pendencia.current = { id: template.id, template };

    showUndoToast({
      message: `Template "${template.title}" removido`,
      duration: 6000,
      onUndo: async () => {
        restaurar(template);
        await qc.invalidateQueries({ queryKey: CHAVE_TEMPLATES });
        if (!qc.getQueryData(CHAVE_TEMPLATES) && anterior) qc.setQueryData(CHAVE_TEMPLATES, anterior);
      },
    });
  };

  const handleDuplicate = (template: GoalTemplate) => {
    duplicateMutation.mutate(template);
  };

  const priorityColors = {
    low: "bg-blue-500/10 text-blue-500",
    medium: "bg-warning/10 text-warning-strong",
    high: "bg-destructive/10 text-destructive",
  };

  const typeColors = {
    personal: "bg-purple-500/10 text-purple-500",
    team: "bg-success/10 text-success",
    company: "bg-warning/10 text-warning-strong",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Target className="w-6 h-6 text-primary" />
            Gestão de templates de metas
          </h2>
          <p className="text-muted-foreground mt-1">
            Configure templates reutilizáveis para metas de performance
          </p>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={(o) => { setIsDialogOpen(o); if (!o) { setFormData({}); setEditingId(null); } }}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              Novo template
            </Button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} size="md">
            <DialogHeader>
              <DialogTitle>
                {editingId ? "Editar Template" : "Novo template de Meta"}
              </DialogTitle>
            </DialogHeader>
            <form
              onSubmit={handleSubmit}
              onFocus={() => telemetria.iniciar("title")}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label htmlFor="title">Título</Label>
                <Input
                  id="title"
                  value={formData.title || ""}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Nome da meta"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Descrição</Label>
                <Textarea
                  id="description"
                  value={formData.description || ""}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Descreva o objetivo desta meta..."
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="goals-manager-1">Tipo</Label>
                  <Select
                    value={formData.goal_type || "personal"}
                    onValueChange={(v) => setFormData({ ...formData, goal_type: v as GoalTemplate["goal_type"] })}
                  >
                    <SelectTrigger id="goals-manager-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="personal">Pessoal</SelectItem>
                      <SelectItem value="team">Equipe</SelectItem>
                      <SelectItem value="company">Empresa</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="goals-manager-2">Prioridade</Label>
                  <Select
                    value={formData.priority || "medium"}
                    onValueChange={(v) => setFormData({ ...formData, priority: v as GoalTemplate["priority"] })}
                  >
                    <SelectTrigger id="goals-manager-2">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Baixa</SelectItem>
                      <SelectItem value="medium">Média</SelectItem>
                      <SelectItem value="high">Alta</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="xp_reward">Recompensa XP</Label>
                  <Input
                    id="xp_reward"
                    type="number"
                    min="0"
                    value={formData.xp_reward || 100}
                    onChange={(e) => setFormData({ ...formData, xp_reward: parseInt(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="coin_reward">Recompensa moedas</Label>
                  <Input
                    id="coin_reward"
                    type="number"
                    min="0"
                    value={formData.coin_reward || 50}
                    onChange={(e) => setFormData({ ...formData, coin_reward: parseInt(e.target.value) })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => { setIsDialogOpen(false); setFormData({}); setEditingId(null); }}>
                  <X className="w-4 h-4 mr-1" />
                  Cancelar
                </Button>
                <Button type="submit" disabled={upsertMutation.isPending}>
                  {upsertMutation.isPending ? <Spinner className="w-4 h-4" /> : <Save className="w-4 h-4 mr-1" />}
                  {editingId ? "Salvar" : "Criar"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center p-12 text-muted-foreground gap-2">
          <Spinner className="w-5 h-5" />
          Carregando templates...
        </div>
      ) : templates.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={Target}
              title="Nenhum template de meta ainda"
              description="Use Novo template para definir as metas que o time vai acompanhar."
              action={{ label: "Criar primeiro template", onClick: () => { setFormData({}); setEditingId(null); setIsDialogOpen(true); } }}
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template, index) => (
            <motion.div
              key={template.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="h-full hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base leading-tight">{template.title}</CardTitle>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Editar ${template.title}`} onClick={() => handleEdit(template)}>
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Duplicar ${template.title}`} onClick={() => handleDuplicate(template)} disabled={duplicateMutation.isPending}>
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      {/* Separada das demais: miss-clique aqui apagaria o template. */}
                      <div className="ml-2 pl-2 border-l border-border/60">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          aria-label={`Excluir ${template.title}`}
                          onClick={() => handleDelete(template)}
                          disabled={deleteMutation.isPending}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    <Badge className={`text-xs ${priorityColors[template.priority]}`}>
                      {template.priority === "low" ? "Baixa" : template.priority === "medium" ? "Média" : "Alta"}
                    </Badge>
                    <Badge className={`text-xs ${typeColors[template.goal_type]}`}>
                      {template.goal_type === "personal" ? "Pessoal" : template.goal_type === "team" ? "Equipe" : "Empresa"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  {template.description && (
                    <CardDescription className="text-xs mb-3 line-clamp-2">{template.description}</CardDescription>
                  )}
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>⚡ {template.xp_reward} XP</span>
                    <span>🪙 {template.coin_reward} moedas</span>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}