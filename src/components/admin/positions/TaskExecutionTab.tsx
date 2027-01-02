import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTarefasPontuadasDoTime } from "@/hooks/useTarefasPontuadas";
import { PontosPorTarefa } from "@/components/tasks/PontosPorTarefa";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle, CheckCircle2, Clock, ListTodo, Gavel } from "lucide-react";
import { TaskScore } from "@/services/positionsService";
import { EmptyState } from "@/components/ui/empty-state";

type AparenciaDeSelo = { rotulo: string; variante: "success" | "warning" | "danger" | "neutral" };

const STATUS_APARENCIA: Record<string, AparenciaDeSelo> = {
  pending: { rotulo: "Pendente", variante: "neutral" },
  on_time: { rotulo: "No prazo", variante: "success" },
  late: { rotulo: "Com atraso", variante: "warning" },
  rework: { rotulo: "Retrabalho", variante: "warning" },
  rejected: { rotulo: "Rejeitada", variante: "danger" },
};

const FILTROS = [
  { valor: "todas", rotulo: "Todas" },
  { valor: "pending", rotulo: "Pendentes" },
  { valor: "atrasadas", rotulo: "Atrasadas" },
  { valor: "concluidas", rotulo: "Concluídas" },
] as const;

function formatarDataHora(iso: string | null): string {
  if (!iso) return "Sem prazo";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}

function horasDeAtraso(prazo: string, agora: number): number {
  return Math.max(0, Math.round((agora - new Date(prazo).getTime()) / 3600000));
}

interface TaskExecutionTabProps {
  taskScores: TaskScore[];
  profiles: Array<{ id: string; display_name: string | null; email: string | null }>;
  onApplyPenalty?: (data: {
    userId: string;
    taskScoreId: string;
    penaltyType: string;
    xpDeducted: number;
    coinsDeducted: number;
    reason: string;
  }) => Promise<void>;
  isApplyingPenalty?: boolean;
}

export function TaskExecutionTab({
  taskScores,
  profiles,
  onApplyPenalty,
  isApplyingPenalty = false,
}: TaskExecutionTabProps) {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["valor"]>("todas");
  const [penalidade, setPenalidade] = useState<{ taskScoreId: string; userId: string; titulo: string } | null>(null);
  const [formPenalidade, setFormPenalidade] = useState({
    penalty_type: "late",
    xp: "10",
    coins: "0",
    reason: "",
  });

  const pontos = useTarefasPontuadasDoTime();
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

      <PontosPorTarefa
        itens={pontos.data ?? []}
        carregando={pontos.isLoading}
        erro={pontos.isError}
        aoTentarDeNovo={() => void pontos.refetch()}
        nomeDaPessoa={(userId) => (userId ? nomeDaPessoa(userId) : "Sem vínculo")}
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg">Tarefas do time</CardTitle>
              <CardDescription>
                As tarefas são criadas e concluídas no sistema de origem. Aqui ficam o histórico e os pontos.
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
                  ? "Não há histórico de tarefas do cargo."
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
                        <Badge variant={aparencia.variante}>{aparencia.rotulo}</Badge>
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
    </div>
  );
}