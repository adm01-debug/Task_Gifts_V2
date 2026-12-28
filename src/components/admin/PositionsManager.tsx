import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Edit, Trash2, Briefcase, ListTodo, Users, Building2, ClipboardCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { usePositions, useActivePositions, useCreatePosition, useUpdatePosition, useDeletePosition, useTaskTemplates, useCreateTaskTemplate, useUpdateTaskTemplate, useDeleteTaskTemplate, useUserPositions, useAssignUserPosition, useRemoveUserPosition, useTaskScores, useCreateTaskScore, useCompleteTaskScore, useApplyPenalty } from "@/hooks/usePositions";
import { useDepartments } from "@/hooks/useDepartments";
import { useProfiles } from "@/hooks/useProfiles";
import { useAuth } from "@/hooks/useAuth";
import { Position, PositionTaskTemplate } from "@/services/positionsService";
import { PositionFormDialog } from "@/components/positions/PositionFormDialog";
import { TaskTemplateFormDialog } from "@/components/positions/TaskTemplateFormDialog";
import { AssignmentsTab } from "@/components/admin/positions/AssignmentsTab";
import { TaskExecutionTab } from "@/components/admin/positions/TaskExecutionTab";
import { ConfirmDialog } from "@/components/ConfirmDialog";

/**
 * Defaults de recompensa de um template de tarefa. Ficam num lugar so para o
 * formulario de criacao, o reset apos salvar e o botao "novo template" nao
 * divergirem entre si.
 */
const TEMPLATE_FORM_PADRAO = {
  position_id: "",
  title: "",
  description: "",
  frequency: "daily",
  priority: "medium",
  expected_duration_minutes: 60,
  xp_reward: 50,
  coin_reward: 25,
  xp_penalty_late: 25,
  xp_penalty_rework: 50,
  deadline_hours: 24,
  is_active: true,
};

export const PositionsManager = () => {
  const { user } = useAuth();
  const { data: positions = [], isLoading: _loadingPositions } = usePositions();
  const { data: cargosAtivos = [] } = useActivePositions();
  const { data: departments = [] } = useDepartments();
  const { data: taskTemplates = [] } = useTaskTemplates();
  const { data: userPositions = [] } = useUserPositions();
  const { data: profiles = [] } = useProfiles();
  const { data: taskScores = [] } = useTaskScores();
  
  const createPosition = useCreatePosition();
  const updatePosition = useUpdatePosition();
  const deletePosition = useDeletePosition();
  const createTemplate = useCreateTaskTemplate();
  const updateTemplate = useUpdateTaskTemplate();
  const deleteTemplate = useDeleteTaskTemplate();
  const assignPosition = useAssignUserPosition();
  const removeUserPosition = useRemoveUserPosition();
  const createTaskScore = useCreateTaskScore();
  const completeTaskScore = useCompleteTaskScore();
  const aplicarPenalidade = useApplyPenalty();
  
  const [activeTab, setActiveTab] = useState("positions");
  const [isPositionDialogOpen, setIsPositionDialogOpen] = useState(false);
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState<Position | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<PositionTaskTemplate | null>(null);
  
  // Form states
  // Etapa 120: excluir cargo ou template apaga em cascata (vinculos, competencias,
  // historico) e nao volta. Por isso o clique pede confirmacao com o que se perde.
  const [excluirCargo, setExcluirCargo] = useState<Position | null>(null);
  const [excluirTemplate, setExcluirTemplate] = useState<PositionTaskTemplate | null>(null);
  const [removerVinculo, setRemoverVinculo] = useState<(typeof userPositions)[number] | null>(null);
  const [positionForm, setPositionForm] = useState({ name: "", description: "", department_id: "", level: 1, is_active: true });
  const [templateForm, setTemplateForm] = useState({ ...TEMPLATE_FORM_PADRAO });
  const [assignForm, setAssignForm] = useState({ user_id: "", position_id: "", is_primary: true });

  const handleSavePosition = async () => {
    if (!positionForm.name) return;
    
    const data = {
      ...positionForm,
      department_id: positionForm.department_id || null
    };
    
    if (editingPosition) {
      await updatePosition.mutateAsync({ id: editingPosition.id, updates: data });
    } else {
      await createPosition.mutateAsync(data);
    }
    
    setIsPositionDialogOpen(false);
    setEditingPosition(null);
    setPositionForm({ name: "", description: "", department_id: "", level: 1, is_active: true });
  };

  const handleSaveTemplate = async () => {
    if (!templateForm.title || !templateForm.position_id) return;
    
    const data = {
      ...templateForm,
      created_by: user?.id
    };
    
    if (editingTemplate) {
      await updateTemplate.mutateAsync({ id: editingTemplate.id, updates: data });
    } else {
      await createTemplate.mutateAsync(data);
    }
    
    setIsTemplateDialogOpen(false);
    setEditingTemplate(null);
    setTemplateForm({
      ...TEMPLATE_FORM_PADRAO
    });
  };

  const _handleAssignPosition = async () => {
    if (!assignForm.user_id || !assignForm.position_id) return;
    
    await assignPosition.mutateAsync({ userId: assignForm.user_id, positionId: assignForm.position_id, isPrimary: assignForm.is_primary });
    setIsAssignDialogOpen(false);
    setAssignForm({ user_id: "", position_id: "", is_primary: true });
  };

  const openEditPosition = (position: Position) => {
    setEditingPosition(position);
    setPositionForm({
      name: position.name,
      description: position.description || "",
      department_id: position.department_id || "",
      level: position.level,
      is_active: position.is_active
    });
    setIsPositionDialogOpen(true);
  };

  const openEditTemplate = (template: PositionTaskTemplate) => {
    setEditingTemplate(template);
    setTemplateForm({
      position_id: template.position_id,
      title: template.title,
      description: template.description || "",
      frequency: template.frequency,
      priority: template.priority,
      expected_duration_minutes: template.expected_duration_minutes || 60,
      xp_reward: template.xp_reward,
      coin_reward: template.coin_reward,
      xp_penalty_late: template.xp_penalty_late,
      xp_penalty_rework: template.xp_penalty_rework,
      deadline_hours: template.deadline_hours || 24,
      is_active: template.is_active
    });
    setIsTemplateDialogOpen(true);
  };

  const priorityColors: Record<string, string> = {
    low: "bg-success/10 text-success",
    medium: "bg-warning/10 text-warning-strong",
    high: "bg-warning/10 text-warning-strong",
    critical: "bg-destructive/10 text-destructive"
  };

  const frequencyLabels: Record<string, string> = {
    daily: "Diária",
    weekly: "Semanal",
    monthly: "Mensal"
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Briefcase className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle>Cargos, funções e tarefas</CardTitle>
                <CardDescription>
                  Gerencie cargos da empresa e vincule tarefas rotineiras a cada função
                </CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid h-auto w-full grid-cols-2 md:grid-cols-4">
          <TabsTrigger value="positions" className="gap-2">
            <Briefcase className="h-4 w-4" />
            Cargos ({positions.length})
          </TabsTrigger>
          <TabsTrigger value="tasks" className="gap-2">
            <ListTodo className="h-4 w-4" />
            Templates ({taskTemplates.length})
          </TabsTrigger>
          <TabsTrigger value="assignments" className="gap-2">
            <Users className="h-4 w-4" />
            Vínculos ({userPositions.length})
          </TabsTrigger>
          <TabsTrigger value="execution" className="gap-2">
            <ClipboardCheck className="h-4 w-4" />
            Execução ({taskScores.length})
          </TabsTrigger>
        </TabsList>

        {/* CARGOS TAB */}
        <TabsContent value="positions" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Cargos da empresa</CardTitle>
                <Button onClick={() => { setEditingPosition(null); setPositionForm({ name: "", description: "", department_id: "", level: 1, is_active: true }); setIsPositionDialogOpen(true); }}>
                  <Plus className="h-4 w-4 mr-2" />
                  Novo cargo
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <AnimatePresence>
                  <div className="space-y-3">
                    {positions.map((position, index) => (
                      <motion.div
                        key={position.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-primary/10">
                            <Briefcase className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">{position.name}</p>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              {position.departments?.name && (
                                <span className="flex items-center gap-1">
                                  <Building2 className="h-3 w-3" />
                                  {position.departments.name}
                                </span>
                              )}
                              <span>Nível {position.level}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={position.is_active ? "default" : "secondary"}>
                            {position.is_active ? "Ativo" : "Inativo"}
                          </Badge>
                          <Button variant="ghost" size="icon" aria-label={`Editar cargo ${position.name}`} onClick={() => openEditPosition(position)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" aria-label={`Excluir cargo ${position.name}`} onClick={() => setExcluirCargo(position)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </AnimatePresence>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAREFAS TAB */}
        <TabsContent value="tasks" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Tarefas por cargo</CardTitle>
                <Dialog open={isTemplateDialogOpen} onOpenChange={setIsTemplateDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={() => { setEditingTemplate(null); setTemplateForm({ ...TEMPLATE_FORM_PADRAO }); }}>
                      <Plus className="h-4 w-4 mr-2" />
                      Nova tarefa
                    </Button>
                  </DialogTrigger>
                  <DialogContent size="lg">
                    <DialogHeader>
                      <DialogTitle>{editingTemplate ? "Editar Tarefa" : "Nova tarefa"}</DialogTitle>
                      <DialogDescription>Configure a tarefa e suas recompensas/penalidades</DialogDescription>
                    </DialogHeader>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="col-span-2">
                        <Label htmlFor="positions-manager-1">Cargo *</Label>
                        <Select value={templateForm.position_id} onValueChange={(v) => setTemplateForm({ ...templateForm, position_id: v })}>
                          <SelectTrigger id="positions-manager-1"><SelectValue placeholder="Selecione o cargo" /></SelectTrigger>
                          <SelectContent>
                            {positions.map((p) => (
                              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-2">
                        <Label htmlFor="positions-manager-2">Título da Tarefa *</Label>
                        <Input id="positions-manager-2" value={templateForm.title} onChange={(e) => setTemplateForm({ ...templateForm, title: e.target.value })} placeholder="Ex: Atualizar pipeline de vendas" />
                      </div>
                      <div className="col-span-2">
                        <Label htmlFor="positions-manager-3">Descrição</Label>
                        <Textarea id="positions-manager-3" value={templateForm.description} onChange={(e) => setTemplateForm({ ...templateForm, description: e.target.value })} placeholder="Detalhes da tarefa..." />
                      </div>
                      <div>
                        <Label htmlFor="positions-manager-4">Frequência</Label>
                        <Select value={templateForm.frequency} onValueChange={(v) => setTemplateForm({ ...templateForm, frequency: v })}>
                          <SelectTrigger id="positions-manager-4"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="daily">Diária</SelectItem>
                            <SelectItem value="weekly">Semanal</SelectItem>
                            <SelectItem value="monthly">Mensal</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="positions-manager-5">Prioridade</Label>
                        <Select value={templateForm.priority} onValueChange={(v) => setTemplateForm({ ...templateForm, priority: v })}>
                          <SelectTrigger id="positions-manager-5"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Baixa</SelectItem>
                            <SelectItem value="medium">Média</SelectItem>
                            <SelectItem value="high">Alta</SelectItem>
                            <SelectItem value="critical">Crítica</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="positions-manager-6">Prazo (horas)</Label>
                        <Input id="positions-manager-6" type="number" value={templateForm.deadline_hours} onChange={(e) => setTemplateForm({ ...templateForm, deadline_hours: parseInt(e.target.value) || 24 })} />
                      </div>
                      <div>
                        <Label htmlFor="positions-manager-7">Duração Estimada (min)</Label>
                        <Input id="positions-manager-7" type="number" value={templateForm.expected_duration_minutes} onChange={(e) => setTemplateForm({ ...templateForm, expected_duration_minutes: parseInt(e.target.value) || 60 })} />
                      </div>
                      <div>
                        <Label htmlFor="positions-manager-8">XP recompensa</Label>
                        <Input id="positions-manager-8" type="number" value={templateForm.xp_reward} onChange={(e) => setTemplateForm({ ...templateForm, xp_reward: parseInt(e.target.value) || 0 })} />
                      </div>
                      <div>
                        <Label htmlFor="positions-manager-9">Moedas recompensa</Label>
                        <Input id="positions-manager-9" type="number" value={templateForm.coin_reward} onChange={(e) => setTemplateForm({ ...templateForm, coin_reward: parseInt(e.target.value) || 0 })} />
                      </div>
                      <div>
                        <Label htmlFor="positions-manager-10">Penalidade Atraso (XP)</Label>
                        <Input id="positions-manager-10" type="number" value={templateForm.xp_penalty_late} onChange={(e) => setTemplateForm({ ...templateForm, xp_penalty_late: parseInt(e.target.value) || 0 })} />
                      </div>
                      <div>
                        <Label htmlFor="positions-manager-11">Penalidade Retrabalho (XP)</Label>
                        <Input id="positions-manager-11" type="number" value={templateForm.xp_penalty_rework} onChange={(e) => setTemplateForm({ ...templateForm, xp_penalty_rework: parseInt(e.target.value) || 0 })} />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsTemplateDialogOpen(false)}>Cancelar</Button>
                      <Button onClick={handleSaveTemplate} disabled={createTemplate.isPending || updateTemplate.isPending}>
                        {editingTemplate ? "Salvar" : "Criar"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <div className="space-y-3">
                  {taskTemplates.map((template, index) => (
                    <motion.div
                      key={template.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10">
                          <ListTodo className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{template.title}</p>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>{template.positions?.name || "Sem cargo"}</span>
                            <span>•</span>
                            <span>{frequencyLabels[template.frequency]}</span>
                            <Badge className={priorityColors[template.priority]} variant="outline">
                              {template.priority}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right text-sm">
                          <p className="text-success">+{template.xp_reward} XP / +{template.coin_reward} 🪙</p>
                          <p className="text-destructive">-{template.xp_penalty_late} atraso / -{template.xp_penalty_rework} retrab.</p>
                        </div>
                        <Button variant="ghost" size="icon" aria-label={`Editar template ${template.title}`} onClick={() => openEditTemplate(template)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Excluir template ${template.title}`} onClick={() => setExcluirTemplate(template)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assignments" className="mt-4">
          <AssignmentsTab
            userPositions={userPositions}
            positions={cargosAtivos}
            profiles={profiles}
            onAssign={async (data) => {
              await assignPosition.mutateAsync({ userId: data.user_id, positionId: data.position_id, isPrimary: data.is_primary });
            }}
            onRemove={(id) => setRemoverVinculo(userPositions.find((v) => v.id === id) ?? null)}
            isAssigning={assignPosition.isPending}
          />
        </TabsContent>
        <TabsContent value="execution" className="mt-4">
          <TaskExecutionTab
            taskScores={taskScores}
            profiles={profiles}
            taskTemplates={taskTemplates}
            onAssign={async (data) => {
              await createTaskScore.mutateAsync({
                user_id: data.user_id,
                title: data.title,
                task_template_id: data.task_template_id,
                deadline_at: data.deadline_at,
              });
            }}
            onComplete={async (data) => {
              await completeTaskScore.mutateAsync({ taskScoreId: data.id, status: data.status });
            }}
            onApplyPenalty={async (data) => {
              await aplicarPenalidade.mutateAsync({
                userId: data.userId,
                taskScoreId: data.taskScoreId,
                penaltyType: data.penaltyType,
                xpDeducted: data.xpDeducted,
                coinsDeducted: data.coinsDeducted,
                reason: data.reason,
              });
            }}
            isAssigning={createTaskScore.isPending}
            isCompleting={completeTaskScore.isPending}
            isApplyingPenalty={aplicarPenalidade.isPending}
          />
        </TabsContent>
      </Tabs>
      <PositionFormDialog
        open={isPositionDialogOpen}
        onOpenChange={(aberto) => {
          setIsPositionDialogOpen(aberto);
          if (!aberto) setEditingPosition(null);
        }}
        form={positionForm}
        onFormChange={setPositionForm}
        onSave={handleSavePosition}
        isEditing={!!editingPosition}
        isSaving={createPosition.isPending || updatePosition.isPending}
        departments={departments}
      />
      <ConfirmDialog
        open={!!excluirCargo}
        onOpenChange={(aberto) => { if (!aberto) setExcluirCargo(null); }}
        variant="danger"
        title={`Excluir o cargo "${excluirCargo?.name ?? ""}"?`}
        description={[
          `${userPositions.filter((vinculo) => vinculo.position_id === excluirCargo?.id).length} pessoa(s) ocupam este cargo hoje e ficam sem cargo.`,
          "As tarefas padrão e competências do cargo são apagadas junto. Não dá para desfazer.",
        ].join(" ")}
        confirmText="Excluir cargo"
        cancelText="Manter"
        loading={deletePosition.isPending}
        loadingText="Excluindo…"
        onConfirm={() => {
          if (!excluirCargo) return;
          deletePosition.mutate(excluirCargo.id, { onSettled: () => setExcluirCargo(null) });
        }}
        onCancel={() => setExcluirCargo(null)}
      />
      <ConfirmDialog
        open={!!removerVinculo}
        onOpenChange={(aberto) => { if (!aberto) setRemoverVinculo(null); }}
        variant="danger"
        title="Remover atribuição?"
        description={`${removerVinculo?.profiles?.display_name || removerVinculo?.profiles?.email || "Usuário"} deixa de ocupar o cargo "${removerVinculo?.positions?.name || "Cargo desconhecido"}".`}
        confirmText="Remover atribuição"
        cancelText="Manter"
        loading={removeUserPosition.isPending}
        loadingText="Removendo…"
        onConfirm={() => {
          if (!removerVinculo) return;
          removeUserPosition.mutate(removerVinculo.id);
          setRemoverVinculo(null);
        }}
      />

      <ConfirmDialog
        open={!!excluirTemplate}
        onOpenChange={(aberto) => { if (!aberto) setExcluirTemplate(null); }}
        variant="danger"
        title={`Excluir o template "${excluirTemplate?.title ?? ""}"?`}
        description="Tarefas antigas que usaram este template perdem o vinculo com ele e deixam de aparecer nos relatorios por template. Nao da para desfazer."
        confirmText="Excluir template"
        cancelText="Manter"
        loading={deleteTemplate.isPending}
        loadingText="Excluindo…"
        onConfirm={() => {
          if (!excluirTemplate) return;
          deleteTemplate.mutate(excluirTemplate.id, { onSettled: () => setExcluirTemplate(null) });
        }}
        onCancel={() => setExcluirTemplate(null)}
      />
    </div>
  );
};
