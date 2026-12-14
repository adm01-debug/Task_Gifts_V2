import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertTriangle, CheckCircle2, ChevronDown, Clock, ListTodo, Plus, Gavel } from "lucide-react";
import { TaskScore } from "@/services/positionsService";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/ui/empty-state";

type StatusConclusao = "on_time" | "late" | "rejected" | "rework";

const STATUS_APARENCIA: Record<string, { rotulo: string; classe: string }> = {
  pending: { rotulo: "Pendente", classe: "bg-muted text-muted-foreground" },
  on_time: { rotulo: "No prazo", classe: "bg-success/10 text-success" },
  late: { rotulo: "Com atraso", classe: "bg-warning/10 text-warning-strong" },
  rework: { rotulo: "Retrabalho", classe: "bg-warning/10 text-warning-strong" },
  rejected: { rotulo: "Rejeitada", classe: "bg-destructive/10 text-destructive" },
};

const FILTROS = [
  { valor: "todas", rotulo: "Todas" },
  { valor: "pending", rotulo: "Pendentes" },
  { valor: "atrasadas", rotulo: "Atrasadas" },
  { valor: "concluidas", rotulo: "Concluídas" },
] as const;

const ACOES_CONCLUSAO: Array<{ status: StatusConclusao; rotulo: string; destrutiva: boolean }> = [
  { status: "on_time", rotulo: "Concluir no prazo", destrutiva: false },
  { status: "late", rotulo: "Concluir com atraso", destrutiva: false },
  { status: "rework", rotulo: "Devolver para retrabalho", destrutiva: true },
  { status: "rejected", rotulo: "Rejeitar", destrutiva: true },
];

function formatarDataHora(iso: string | null): string {
  if (!iso) return "Sem prazo";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}

function horasDeAtraso(prazo: string, agora: number): number {
  return Math.max(0, Math.round((agora - new Date(prazo).getTime()) / 3600000));
}

function valorParaInputLocal(data: Date): string {
  const local = new Date(data.getTime() - data.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

interface TaskExecutionTabProps {
  taskScores: TaskScore[];
  profiles: Array<{ id: string; display_name: string | null; email: string | null }>;
  taskTemplates: Array<{ id: string; title: string; deadline_hours: number | null }>;
  onAssign: (data: {
    user_id: string;
    title: string;
    task_template_id?: string;
    deadline_at?: string | null;
  }) => Promise<void>;
  onComplete: (data: { id: string; status: StatusConclusao }) => Promise<void>;
  onApplyPenalty?: (data: {
    userId: string;
    taskScoreId: string;
    penaltyType: string;
    xpDeducted: number;
    coinsDeducted: number;
    reason: string;
  }) => Promise<void>;
  isAssigning: boolean;
  isCompleting: boolean;
  isApplyingPenalty?: boolean;
}

export function TaskExecutionTab({
  taskScores,
  profiles,
  taskTemplates,
  onAssign,
  onComplete,
  onApplyPenalty,
  isAssigning,
  isCompleting,
  isApplyingPenalty = false,
}: TaskExecutionTabProps) {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["valor"]>("todas");
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ user_id: "", template_id: "", title: "", deadline: "" });
  const [confirmacao, setConfirmacao] = useState<{ id: string; status: StatusConclusao; titulo: string } | null>(null);
  const [penalidade, setPenalidade] = useState<{ taskScoreId: string; userId: string; titulo: string } | null>(null);
  const [formPenalidade, setFormPenalidade] = useState({
    penalty_type: "late",
    xp: "10",
    coins: "0",
    reason: "",
  });

  const agora = useState(() => Date.now())[0];
  const pendentes = taskScores.filter((t) => t.status === "pending");
  const atrasadas = pendentes.filter((t) => t.deadline_at && new Date(t.deadline_at).getTime() < agora);
  const concluidas = taskScores.filter((t) => t.status !== "pending");
  const xpCreditado = concluidas.reduce((total, t) => total + (t.xp_earned || 0), 0);

  const visiveis = useMemo(() => {
    if (filtro === "pending") return pendentes;
    if (filtro === "atrasadas") return atrasadas;
    if (filtro === "concluidas") return concluidas;
    return taskScores;
  }, [filtro, taskScores, pendentes, atrasadas, concluidas]);

  const nomeDaPessoa = (userId: string) => {
    const perfil = profiles.find((p) => p.id === userId);
    return perfil?.display_name || perfil?.email || "Colaborador";
  };

  const aoEscolherTemplate = (templateId: string) => {
    if (templateId === "nenhum") {
      setForm((atual) => ({ ...atual, template_id: "", title: "", deadline: "" }));
      return;
    }
    const template = taskTemplates.find((t) => t.id === templateId);
    const horas = template?.deadline_hours || 24;
    const prazo = new Date(Date.now() + horas * 3600000);
    setForm((atual) => ({
      ...atual,
      template_id: templateId,
      title: template?.title || atual.title,
      deadline: valorParaInputLocal(prazo),
    }));
  };

  const enviar = async () => {
    if (!form.user_id || !form.title.trim()) return;
    await onAssign({
      user_id: form.user_id,
      title: form.title.trim(),
      task_template_id: form.template_id || undefined,
      deadline_at: form.deadline ? new Date(form.deadline).toISOString() : null,
    });
    setIsOpen(false);
    setForm({ user_id: "", template_id: "", title: "", deadline: "" });
  };

  const concluir = async (id: string, status: StatusConclusao) => {
    const tarefa = taskScores.find((t) => t.id === id);
    const acao = ACOES_CONCLUSAO.find((a) => a.status === status);
    if (acao?.destrutiva) {
      setConfirmacao({ id, status, titulo: tarefa?.title || "tarefa" });
      return;
    }
    await onComplete({ id, status });
  };

  const resumos = [
    { rotulo: "Pendentes", valor: pendentes.length, icone: ListTodo, cor: "text-primary" },
    { rotulo: "Atrasadas", valor: atrasadas.length, icone: AlertTriangle, cor: "text-destructive" },
    { rotulo: "Concluídas", valor: concluidas.length, icone: CheckCircle2, cor: "text-success" },
    { rotulo: "XP creditado", valor: xpCreditado, icone: Clock, cor: "text-primary" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {resumos.map((resumo) => (
          <Card key={resumo.rotulo}>
            <CardContent className="flex items-center gap-3 p-4">
              <resumo.icone className={`h-5 w-5 ${resumo.cor}`} />
              <div>
                <p className="text-xl font-semibold">{resumo.valor}</p>
                <p className="text-xs text-muted-foreground">{resumo.rotulo}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg">Tarefas do time</CardTitle>
              <CardDescription>
                Atribua as tarefas padrão dos cargos e registre a entrega: o XP e as moedas são creditados na hora,
                com desconto automático em caso de atraso, retrabalho ou rejeição.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Select value={filtro} onValueChange={(valor) => setFiltro(valor as (typeof FILTROS)[number]["valor"])}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FILTROS.map((opcao) => (
                    <SelectItem key={opcao.valor} value={opcao.valor}>{opcao.rotulo}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Atribuir tarefa
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Atribuir tarefa</DialogTitle>
                    <DialogDescription>
                      Escolha um template do cargo para herdar prazo e recompensa, ou digite uma tarefa avulsa.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="tarefa-colaborador">Colaborador</Label>
                      <Select
                        value={form.user_id}
                        onValueChange={(valor) => setForm((atual) => ({ ...atual, user_id: valor }))}
                      >
                        <SelectTrigger id="tarefa-colaborador">
                          <SelectValue placeholder="Selecione a pessoa" />
                        </SelectTrigger>
                        <SelectContent>
                          {profiles.map((perfil) => (
                            <SelectItem key={perfil.id} value={perfil.id}>
                              {perfil.display_name || perfil.email || perfil.id}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tarefa-template">Template do cargo</Label>
                      <Select value={form.template_id || "nenhum"} onValueChange={aoEscolherTemplate}>
                        <SelectTrigger id="tarefa-template">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="nenhum">Sem template (tarefa avulsa)</SelectItem>
                          {taskTemplates.map((template) => (
                            <SelectItem key={template.id} value={template.id}>{template.title}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tarefa-titulo">Título</Label>
                      <Input
                        id="tarefa-titulo"
                        value={form.title}
                        onChange={(evento) => setForm((atual) => ({ ...atual, title: evento.target.value }))}
                        placeholder="Ex.: Relatório semanal de vendas"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tarefa-prazo">Prazo</Label>
                      <Input
                        id="tarefa-prazo"
                        type="datetime-local"
                        value={form.deadline}
                        onChange={(evento) => setForm((atual) => ({ ...atual, deadline: evento.target.value }))}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsOpen(false)}>Cancelar</Button>
                    <Button onClick={enviar} disabled={isAssigning || !form.user_id || !form.title.trim()}>
                      {isAssigning ? "Atribuindo..." : "Atribuir"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {visiveis.length === 0 ? (
            <EmptyState
              variant={filtro === "todas" ? "no-data" : "no-results"}
              icon={ListTodo}
              title={filtro === "todas" ? "Nenhuma tarefa atribuída" : "Nenhuma tarefa neste filtro"}
              description={
                filtro === "todas"
                  ? 'Use "Atribuir tarefa" para começar a acompanhar o prazo e o XP do colaborador.'
                  : "Troque o filtro para ver as demais tarefas."
              }
              compact
            />
          ) : (
            <ScrollArea className="h-[420px]">
              <div className="space-y-3 pr-3">
                {visiveis.map((tarefa, indice) => {
                  const aparencia = STATUS_APARENCIA[tarefa.status] || STATUS_APARENCIA.pending;
                  const emAtraso = tarefa.status === "pending" && tarefa.deadline_at && new Date(tarefa.deadline_at).getTime() < agora;
                  return (
                    <motion.div
                      key={tarefa.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: indice * 0.03 }}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/50 p-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{tarefa.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {nomeDaPessoa(tarefa.user_id)} · {formatarDataHora(tarefa.deadline_at)}
                          {emAtraso && tarefa.deadline_at ? ` · ${horasDeAtraso(tarefa.deadline_at, agora)}h de atraso` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {tarefa.status !== "pending" && (
                          <span className="text-xs text-muted-foreground">
                            {tarefa.xp_earned > 0 ? `+${tarefa.xp_earned} XP` : ""}
                            {tarefa.xp_penalty > 0 ? ` -${tarefa.xp_penalty} XP` : ""}
                          </span>
                        )}
                        <Badge className={aparencia.classe}>{aparencia.rotulo}</Badge>
                        {onApplyPenalty && (
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Aplicar penalidade em ${tarefa.title}`}
                            onClick={() => {
                              setPenalidade({ taskScoreId: tarefa.id, userId: tarefa.user_id, titulo: tarefa.title });
                              setFormPenalidade({ penalty_type: "late", xp: "10", coins: "0", reason: "" });
                            }}
                          >
                            <Gavel className="h-4 w-4" />
                          </Button>
                        )}
                        {tarefa.status === "pending" && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button size="sm" variant="outline" disabled={isCompleting}>
                                Concluir
                                <ChevronDown className="ml-1 h-3 w-3" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Registrar entrega</DropdownMenuLabel>
                              {ACOES_CONCLUSAO.map((acao) => (
                                <DropdownMenuItem
                                  key={acao.status}
                                  className={acao.destrutiva ? "text-destructive" : undefined}
                                  onClick={() => { void concluir(tarefa.id, acao.status); }}
                                >
                                  {acao.rotulo}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
      <Dialog open={!!penalidade} onOpenChange={(aberto) => { if (!aberto) setPenalidade(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aplicar penalidade</DialogTitle>
            <DialogDescription>
              Desconta XP/moedas de {penalidade ? nomeDaPessoa(penalidade.userId) : "colaborador"} na tarefa
              {" "}&quot;{penalidade?.titulo}&quot; e fica registrado no histórico.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="penalidade-tipo">Motivo da regra</Label>
              <Select
                value={formPenalidade.penalty_type}
                onValueChange={(valor) => setFormPenalidade((atual) => ({ ...atual, penalty_type: valor }))}
              >
                <SelectTrigger id="penalidade-tipo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="late">Atraso</SelectItem>
                  <SelectItem value="rework">Retrabalho</SelectItem>
                  <SelectItem value="incomplete">Incompleto</SelectItem>
                  <SelectItem value="quality">Qualidade</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="penalidade-xp">XP a descontar</Label>
                <Input
                  id="penalidade-xp"
                  type="number"
                  min={0}
                  value={formPenalidade.xp}
                  onChange={(evento) => setFormPenalidade((atual) => ({ ...atual, xp: evento.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="penalidade-moedas">Moedas a descontar</Label>
                <Input
                  id="penalidade-moedas"
                  type="number"
                  min={0}
                  value={formPenalidade.coins}
                  onChange={(evento) => setFormPenalidade((atual) => ({ ...atual, coins: evento.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="penalidade-motivo">Observação para o histórico</Label>
              <Input
                id="penalidade-motivo"
                value={formPenalidade.reason}
                onChange={(evento) => setFormPenalidade((atual) => ({ ...atual, reason: evento.target.value }))}
                placeholder="Ex.: entregou sem revisar o anexo"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPenalidade(null)}>Cancelar</Button>
            <Button
              variant="destructive"
              disabled={isApplyingPenalty || Number(formPenalidade.xp) <= 0 && Number(formPenalidade.coins) <= 0}
              onClick={() => {
                if (!penalidade || !onApplyPenalty) return;
                const alvo = penalidade;
                void onApplyPenalty({
                  userId: alvo.userId,
                  taskScoreId: alvo.taskScoreId,
                  penaltyType: formPenalidade.penalty_type,
                  xpDeducted: Math.max(0, Number(formPenalidade.xp) || 0),
                  coinsDeducted: Math.max(0, Number(formPenalidade.coins) || 0),
                  reason: formPenalidade.reason.trim() || `Penalidade manual: ${formPenalidade.penalty_type}`,
                }).then(() => setPenalidade(null));
              }}
            >
              {isApplyingPenalty ? "Aplicando..." : "Aplicar penalidade"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!confirmacao}
        onOpenChange={(aberto) => { if (!aberto) setConfirmacao(null); }}
        variant="danger"
        title={confirmacao?.status === "rejected" ? `Rejeitar "${confirmacao?.titulo}"?` : `Devolver "${confirmacao?.titulo}" para retrabalho?`}
        description="A pessoa perde XP agora e a tarefa fica registrada como penalidade no histórico dela. Não dá para desfazer."
        confirmText={confirmacao?.status === "rejected" ? "Rejeitar tarefa" : "Devolver"}
        cancelText="Manter"
        loading={isCompleting}
        loadingText="Registrando..."
        onConfirm={() => {
          if (!confirmacao) return;
          const alvo = confirmacao;
          setConfirmacao(null);
          void onComplete({ id: alvo.id, status: alvo.status });
        }}
        onCancel={() => setConfirmacao(null)}
      />
    </div>
  );
}