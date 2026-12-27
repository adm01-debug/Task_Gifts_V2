import { useMemo, useState } from "react";
import { Pencil, Plus, Power, Target, Trash2, X } from "lucide-react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageShell } from "@/components/navigation";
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
  useCompetenciesForAdmin,
  useCreateCompetency,
  useDeleteCompetency,
  useUpdateCompetency,
} from "@/hooks/useDevelopmentPlans";
import type { Competency } from "@/services/developmentPlanService";

interface FormularioCompetencia {
  name: string;
  description: string;
  category: string;
  department_id: string | null;
  is_active: boolean;
}

const FORMULARIO_VAZIO: FormularioCompetencia = {
  name: "",
  description: "",
  category: "",
  department_id: null,
  is_active: true,
};

export default function CompetenciasAdmin() {
  const { data: departamentos = [] } = useDepartments();
  const { data: competencias = [], isLoading } = useCompetenciesForAdmin();
  const criar = useCreateCompetency();
  const atualizar = useUpdateCompetency();
  const excluir = useDeleteCompetency();

  const [formulario, setFormulario] = useState<FormularioCompetencia | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [paraExcluir, setParaExcluir] = useState<Competency | null>(null);

  const nomeDepartamento = useMemo(() => {
    const mapa = new Map(departamentos.map((d) => [d.id, d.name]));
    return (id: string | null) => (id ? mapa.get(id) ?? "Departamento removido" : "Todos os departamentos");
  }, [departamentos]);

  const porDepartamento = useMemo(() => {
    const grupos = new Map<string, Competency[]>();
    for (const competencia of competencias) {
      const chave = competencia.department_id ?? "geral";
      const lista = grupos.get(chave) ?? [];
      lista.push(competencia);
      grupos.set(chave, lista);
    }
    return [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [competencias]);

  const salvando = criar.isPending || atualizar.isPending;

  function abrirCriacao() {
    setEditandoId(null);
    setFormulario({ ...FORMULARIO_VAZIO });
  }

  function abrirEdicao(competencia: Competency) {
    setEditandoId(competencia.id);
    setFormulario({
      name: competencia.name,
      description: competencia.description ?? "",
      category: competencia.category ?? "",
      department_id: competencia.department_id,
      is_active: competencia.is_active,
    });
  }

  function fecharFormulario() {
    setFormulario(null);
    setEditandoId(null);
  }

  function salvar() {
    if (!formulario) return;
    if (!formulario.name.trim()) return;

    const dados = {
      name: formulario.name.trim(),
      description: formulario.description.trim() || undefined,
      category: formulario.category.trim() || undefined,
      department_id: formulario.department_id ?? undefined,
      is_active: formulario.is_active,
    };

    if (editandoId) {
      atualizar.mutate(
        {
          id: editandoId,
          updates: {
            name: dados.name,
            description: dados.description,
            category: dados.category,
            department_id: dados.department_id,
            is_active: dados.is_active,
          },
        },
        { onSuccess: fecharFormulario },
      );
      return;
    }
    criar.mutate(
      { name: dados.name, description: dados.description, category: dados.category, department_id: dados.department_id },
      { onSuccess: fecharFormulario },
    );
  }

  function alternarAtiva(competencia: Competency) {
    atualizar.mutate({ id: competencia.id, updates: { is_active: !competencia.is_active } });
  }

  function confirmarExclusao() {
    if (!paraExcluir) return;
    excluir.mutate(paraExcluir.id, { onSuccess: () => setParaExcluir(null) });
  }

  return (
    <>
      <SEOHead
        title="Competências"
        description="Cadastro das competências usadas no PDI, no radar de competências e nos cargos."
      />
      <PageShell
        title="Competências"
        subtitle="Estas competências alimentam o PDI, o radar do colaborador e os requisitos por cargo."
        icon={<Target className="h-5 w-5" />}
        backFallback="/pdi"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-caption text-muted-foreground">
            {competencias.length === 0
              ? "Nenhuma competência cadastrada"
              : `${competencias.length} competência(s) · ${competencias.filter((c) => c.is_active).length} ativa(s)`}
          </p>
          <Button onClick={abrirCriacao} size="sm">
            <Plus className="mr-2 h-4 w-4" />
            Nova competência
          </Button>
        </div>

        {formulario && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-body">
                {editandoId ? "Editar competência" : "Nova competência"}
              </CardTitle>
              <Button variant="ghost" size="icon" onClick={fecharFormulario} aria-label="Fechar formulario">
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="competencia-nome">Nome</Label>
                  <Input
                    id="competencia-nome"
                    value={formulario.name}
                    placeholder="Comunicacao assertiva"
                    onChange={(e) => setFormulario({ ...formulario, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="competencia-categoria">Categoria</Label>
                  <Input
                    id="competencia-categoria"
                    value={formulario.category}
                    placeholder="Comportamental, Tecnica..."
                    onChange={(e) => setFormulario({ ...formulario, category: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="competencia-descricao">Descrição</Label>
                <Textarea
                  id="competencia-descricao"
                  value={formulario.description}
                  rows={2}
                  placeholder="O que se espera de quem domina esta competência"
                  onChange={(e) => setFormulario({ ...formulario, description: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="competencia-departamento">Departamento</Label>
                <Select
                  value={formulario.department_id ?? "geral"}
                  onValueChange={(v) =>
                    setFormulario({ ...formulario, department_id: v === "geral" ? null : v })
                  }
                >
                  <SelectTrigger id="competencia-departamento">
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

              <div className="flex items-center gap-3">
                <Switch
                  id="competencia-ativa"
                  checked={formulario.is_active}
                  onCheckedChange={(v) => setFormulario({ ...formulario, is_active: v })}
                />
                <Label htmlFor="competencia-ativa">Ativa (aparece nas listas do PDI e do radar)</Label>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={fecharFormulario} disabled={salvando}>
                  Cancelar
                </Button>
                <Button onClick={salvar} disabled={salvando || !formulario.name.trim()}>
                  {salvando && <Spinner className="mr-2 h-4 w-4" />}
                  {editandoId ? "Salvar alterações" : "Criar competência"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner className="h-6 w-6" />
          </div>
        ) : competencias.length === 0 ? (
          <EmptyState
            icon={Target}
            title="Nenhuma competência cadastrada"
            description="Sem competências o PDI não consegue ligar uma ação a uma competência e o radar fica vazio. Crie a primeira."
            action={{ label: "Nova competência", onClick: abrirCriacao }}
          />
        ) : (
          <div className="space-y-6">
            {porDepartamento.map(([chave, lista]) => (
              <div key={chave} className="space-y-2">
                <h3 className="text-caption font-semibold uppercase tracking-wider text-muted-foreground">
                  {nomeDepartamento(lista[0]?.department_id ?? null)}
                </h3>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {lista.map((competencia) => (
                    <Card key={competencia.id} className={competencia.is_active ? "" : "opacity-60"}>
                      <CardContent className="flex items-start gap-3 p-4">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p className="truncate text-body font-bold">{competencia.name}</p>
                          {competencia.description && (
                            <p className="line-clamp-2 text-caption text-muted-foreground">
                              {competencia.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={competencia.is_active ? "default" : "secondary"}>
                              {competencia.is_active ? "Ativa" : "Inativa"}
                            </Badge>
                            {competencia.category && <Badge variant="outline">{competencia.category}</Badge>}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => alternarAtiva(competencia)}
                            aria-label={competencia.is_active ? "Desativar competência" : "Ativar competência"}
                            title={competencia.is_active ? "Desativar" : "Ativar"}
                          >
                            <Power className={competencia.is_active ? "h-4 w-4 text-success" : "h-4 w-4"} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => abrirEdicao(competencia)}
                            aria-label="Editar competência"
                            title="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setParaExcluir(competencia)}
                            aria-label="Excluir competência"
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
          title="Excluir competência"
          description={
            paraExcluir
              ? `A competência "${paraExcluir.name}" deixa de aparecer no PDI, no radar e nos cargos. Ações e cargos que ja apontam para ela podem ficar sem referencias. Se quiser apenas esconder, desative.`
              : ""
          }
          confirmText="Excluir"
          loadingText="Excluindo..."
          loading={excluir.isPending}
          variant="danger"
          onConfirm={confirmarExclusao}
        />
      </PageShell>
    </>
  );
}
