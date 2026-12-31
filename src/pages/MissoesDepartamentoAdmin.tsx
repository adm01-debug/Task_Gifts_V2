import { useMemo, useState } from "react";
import { Pencil, Plus, Power, Target, Trash2, X } from "lucide-react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageShell } from "@/components/navigation";
import { PageContainer } from "@/components/navigation/PageContainer";
import { SEOHead } from "@/components/SEOHead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useDepartments } from "@/hooks/useDepartments";
import {
  useCreateMission,
  useDeleteMission,
  useMissionsForAdmin,
  useUpdateMission,
} from "@/hooks/useMissions";
import type { DepartmentMission, MissionAdminInput } from "@/services/missionsService";

const METRICAS = [
  { valor: "tasks_completed", rotulo: "Tarefas concluídas" },
  { valor: "attendance_punctual", rotulo: "Presenca pontual" },
  { valor: "kudos_sent", rotulo: "Elogios enviados" },
  { valor: "modules_completed", rotulo: "Módulos concluídos" },
] as const;

const FREQUENCIAS = [
  { valor: "daily", rotulo: "Diaria" },
  { valor: "weekly", rotulo: "Semanal" },
  { valor: "monthly", rotulo: "Mensal" },
] as const;

const FORMULARIO_VAZIO: MissionAdminInput = {
  title: "",
  description: "",
  department_id: null,
  frequency: "daily",
  metric_key: "tasks_completed",
  target_value: 1,
  xp_reward: 50,
  coin_reward: 10,
  icon: "🎯",
  order_index: 0,
  is_active: true,
};

function rotuloMetrica(chave: string) {
  return METRICAS.find((m) => m.valor === chave)?.rotulo ?? chave;
}

export default function MissoesDepartamentoAdmin() {
  const { data: departamentos = [] } = useDepartments();
  const { data: missoes = [], isLoading } = useMissionsForAdmin();
  const criar = useCreateMission();
  const atualizar = useUpdateMission();
  const excluir = useDeleteMission();

  const [formulario, setFormulario] = useState<MissionAdminInput | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [paraExcluir, setParaExcluir] = useState<DepartmentMission | null>(null);

  const nomeDepartamento = useMemo(() => {
    const mapa = new Map(departamentos.map((d) => [d.id, d.name]));
    return (id: string | null) => (id ? mapa.get(id) ?? "Departamento removido" : "Todos os departamentos");
  }, [departamentos]);

  const porDepartamento = useMemo(() => {
    const grupos = new Map<string, DepartmentMission[]>();
    for (const missao of missoes) {
      const chave = missao.department_id ?? "geral";
      const lista = grupos.get(chave) ?? [];
      lista.push(missao);
      grupos.set(chave, lista);
    }
    return [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [missoes]);

  const salvando = criar.isPending || atualizar.isPending;

  function abrirCriacao() {
    setEditandoId(null);
    setFormulario({ ...FORMULARIO_VAZIO });
  }

  function abrirEdicao(missao: DepartmentMission) {
    setEditandoId(missao.id);
    setFormulario({
      title: missao.title,
      description: missao.description ?? "",
      department_id: missao.department_id,
      frequency: missao.frequency,
      metric_key: missao.metric_key,
      target_value: missao.target_value,
      xp_reward: missao.xp_reward,
      coin_reward: missao.coin_reward,
      icon: missao.icon,
      order_index: missao.order_index,
      is_active: missao.is_active,
    });
  }

  function fecharFormulario() {
    setFormulario(null);
    setEditandoId(null);
  }

  function salvar() {
    if (!formulario) return;
    if (!formulario.title.trim()) return;

    const payload: MissionAdminInput = {
      ...formulario,
      title: formulario.title.trim(),
      description: formulario.description?.trim() ? formulario.description.trim() : null,
      target_value: Math.max(1, Number(formulario.target_value) || 1),
      xp_reward: Math.max(0, Number(formulario.xp_reward) || 0),
      coin_reward: Math.max(0, Number(formulario.coin_reward) || 0),
      order_index: Number(formulario.order_index) || 0,
    };

    if (editandoId) {
      atualizar.mutate({ id: editandoId, input: payload }, { onSuccess: fecharFormulario });
      return;
    }
    criar.mutate(payload, { onSuccess: fecharFormulario });
  }

  function alternarAtiva(missao: DepartmentMission) {
    atualizar.mutate({ id: missao.id, input: { is_active: !missao.is_active } });
  }

  function confirmarExclusao() {
    if (!paraExcluir) return;
    excluir.mutate(paraExcluir.id, { onSuccess: () => setParaExcluir(null) });
  }

  return (
    <>
      <SEOHead title="Missões de departamento" description="Cadastro das missões que aparecem no painel do colaborador." />
      <PageShell
        margemPropria
        title="Missões de departamento"
        subtitle="Estas missões alimentam o bloco de missões diárias do colaborador, com XP e moedas creditados no servidor."
        icon={<Target className="h-5 w-5" />}
        backFallback="/manager"
      >
        <PageContainer className="space-y-4 px-4 md:px-6 xl:px-8">
        <div className="flex items-center justify-between gap-3">
          <p className="text-caption text-muted-foreground">
            {missoes.length === 0
              ? "Nenhuma missão cadastrada"
              : `${missoes.length} missão(ões) · ${missoes.filter((m) => m.is_active).length} ativa(s)`}
          </p>
          <Button onClick={abrirCriacao}>
            <Plus className="mr-2 h-4 w-4" />
            Nova missão
          </Button>
        </div>

        {formulario && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-body">
                {editandoId ? "Editar missão" : "Nova missão"}
              </CardTitle>
              <Button variant="ghost" size="icon" onClick={fecharFormulario} aria-label="Fechar formulário">
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-[80px_1fr]">
                <div className="space-y-2">
                  <Label htmlFor="missao-icone">Ícone</Label>
                  <Input
                    id="missao-icone"
                    value={formulario.icon}
                    maxLength={4}
                    onChange={(e) => setFormulario({ ...formulario, icon: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="missao-titulo">Título</Label>
                  <Input
                    id="missao-titulo"
                    value={formulario.title}
                    placeholder="Conclua 3 tarefas hoje"
                    onChange={(e) => setFormulario({ ...formulario, title: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="missao-descricao">Descrição</Label>
                <Textarea
                  id="missao-descricao"
                  value={formulario.description ?? ""}
                  rows={2}
                  placeholder="O que o colaborador precisa fazer"
                  onChange={(e) => setFormulario({ ...formulario, description: e.target.value })}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="missao-departamento">Departamento</Label>
                  <Select
                    value={formulario.department_id ?? "geral"}
                    onValueChange={(v) =>
                      setFormulario({ ...formulario, department_id: v === "geral" ? null : v })
                    }
                  >
                    <SelectTrigger id="missao-departamento">
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="geral">Todos os departamentos</SelectItem>
                      {departamentos.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="missao-frequencia">Frequencia</Label>
                  <Select
                    value={formulario.frequency}
                    onValueChange={(v) =>
                      setFormulario({ ...formulario, frequency: v as MissionAdminInput["frequency"] })
                    }
                  >
                    <SelectTrigger id="missao-frequencia">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FREQUENCIAS.map((f) => (
                        <SelectItem key={f.valor} value={f.valor}>
                          {f.rotulo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="missao-metrica">Metrica que conta</Label>
                  <Select
                    value={formulario.metric_key}
                    onValueChange={(v) => setFormulario({ ...formulario, metric_key: v })}
                  >
                    <SelectTrigger id="missao-metrica">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {METRICAS.map((m) => (
                        <SelectItem key={m.valor} value={m.valor}>
                          {m.rotulo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-2">
                  <Label htmlFor="missao-meta">Meta</Label>
                  <Input
                    id="missao-meta"
                    type="number"
                    min={1}
                    value={formulario.target_value}
                    onChange={(e) => setFormulario({ ...formulario, target_value: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="missao-xp">XP</Label>
                  <Input
                    id="missao-xp"
                    type="number"
                    min={0}
                    value={formulario.xp_reward}
                    onChange={(e) => setFormulario({ ...formulario, xp_reward: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="missao-moedas">Moedas</Label>
                  <Input
                    id="missao-moedas"
                    type="number"
                    min={0}
                    value={formulario.coin_reward}
                    onChange={(e) => setFormulario({ ...formulario, coin_reward: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="missao-ordem">Ordem</Label>
                  <Input
                    id="missao-ordem"
                    type="number"
                    value={formulario.order_index}
                    onChange={(e) => setFormulario({ ...formulario, order_index: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Switch
                  id="missao-ativa"
                  checked={formulario.is_active}
                  onCheckedChange={(v) => setFormulario({ ...formulario, is_active: v })}
                />
                <Label htmlFor="missao-ativa">Ativa (aparece para o colaborador)</Label>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={fecharFormulario} disabled={salvando}>
                  Cancelar
                </Button>
                <Button onClick={salvar} disabled={salvando || !formulario.title.trim()}>
                  {salvando && <Spinner className="mr-2 h-4 w-4" />}
                  {editandoId ? "Salvar alterações" : "Criar missão"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner className="h-6 w-6" />
          </div>
        ) : missoes.length === 0 ? (
          <EmptyState
            icon={Target}
            title="Nenhuma missão cadastrada"
            description="Sem missões ativas o bloco de missões diárias do colaborador fica vazio. Crie a primeira para ligar a gamificação."
            action={{ label: "Nova missão", onClick: abrirCriacao }}
          />
        ) : (
          <div className="space-y-4">
            {porDepartamento.map(([chave, lista]) => (
              <div key={chave} className="space-y-2">
                <h3 className="text-caption font-medium text-muted-foreground">
                  {nomeDepartamento(lista[0]?.department_id ?? null)}
                </h3>
                <div className="grid grid-cols-1 gap-2">
                  {lista.map((missao) => (
                    <Card key={missao.id} className={missao.is_active ? "min-w-0" : "min-w-0 opacity-60"}>
                      <CardContent className="flex flex-wrap items-start gap-3 px-4 py-3 sm:flex-nowrap sm:items-center">
                        <span className="text-title leading-none" aria-hidden>
                          {missao.icon}
                        </span>
                        <div className="min-w-0 flex-1 basis-48 space-y-1.5">
                          <p className="line-clamp-2 text-bloco font-semibold">{missao.title}</p>
                          {missao.description && (
                            <p className="line-clamp-2 text-caption text-muted-foreground">{missao.description}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={missao.is_active ? "default" : "secondary"}>
                              {missao.is_active ? "Ativa" : "Inativa"}
                            </Badge>
                            <Badge variant="outline">
                              {FREQUENCIAS.find((f) => f.valor === missao.frequency)?.rotulo ?? missao.frequency}
                            </Badge>
                            <Badge variant="outline">{rotuloMetrica(missao.metric_key)}</Badge>
                            <span className="text-caption text-muted-foreground">
                              meta {missao.target_value.toLocaleString("pt-BR")} · +
                              {missao.xp_reward.toLocaleString("pt-BR")} XP · +
                              {missao.coin_reward.toLocaleString("pt-BR")} moedas
                            </span>
                          </div>
                        </div>
                        <div className="ml-auto flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => alternarAtiva(missao)}
                            aria-label={missao.is_active ? "Desativar missão" : "Ativar missão"}
                            title={missao.is_active ? "Desativar" : "Ativar"}
                          >
                            <Power className={missao.is_active ? "h-4 w-4 text-success" : "h-4 w-4"} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => abrirEdicao(missao)}
                            aria-label="Editar missão"
                            title="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setParaExcluir(missao)}
                            aria-label="Excluir missão"
                            title="Excluir"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <ConfirmDialog
          open={paraExcluir !== null}
          onOpenChange={(aberto) => {
            if (!aberto) setParaExcluir(null);
          }}
          title="Excluir missão"
          description={
            paraExcluir
              ? `A missão "${paraExcluir.title}" e o histórico de progresso ligado a ela serão removidos. Se quiser apenas esconder, desative.`
              : ""
          }
          confirmText="Excluir"
          loadingText="Excluindo..."
          loading={excluir.isPending}
          variant="danger"
          onConfirm={confirmarExclusao}
        />
        </PageContainer>
      </PageShell>
    </>
  );
}
