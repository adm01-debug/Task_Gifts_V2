import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { AnimatePresence } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Target, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/sonner";
import type { Quest } from "@/services/questsService";
import { useActivateQuest, useArchiveQuest, useDeleteQuest, useMyQuests } from "@/hooks/useQuests";
import { QuestStatsModal } from "./QuestStatsModal";
import { QuestCard } from "./QuestCard";
import { AtribuirQuestDialog } from "./AtribuirQuestDialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { showUndoToast } from "@/components/UndoToast";

export function QuestsList() {
  const navigate = useNavigate();
  const [statsQuest, setStatsQuest] = useState<Quest | null>(null);
  const [atribuirEm, setAtribuirEm] = useState<Quest | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "draft" | "archived">("all");
  // Busca global abre /manager?quest=<id>: a quest escolhida precisa aparecer
  // (mesmo se o filtro de status a esconderia) e ficar destacada.
  const [searchParams] = useSearchParams();
  const questDestacada = searchParams.get("quest");
  const destacadaRef = useRef<HTMLDivElement>(null);

  const { data: quests, isLoading } = useMyQuests();
  const ativarQuest = useActivateQuest();
  const arquivarQuest = useArchiveQuest();
  const deleteMutation = useDeleteQuest();

  const filteredQuests = useMemo(
    () =>
      quests?.filter(
        (q) => statusFilter === "all" || q.status === statusFilter || q.id === questDestacada,
      ) || [],
    [quests, statusFilter, questDestacada],
  );

  useEffect(() => {
    if (!questDestacada) return;
    destacadaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [questDestacada, filteredQuests]);
  const activeCount = useMemo(() => quests?.filter(q => q.status === "active").length || 0, [quests]);
  const draftCount = useMemo(() => quests?.filter(q => q.status === "draft").length || 0, [quests]);

  const handleArchive = useCallback(
    (q: Quest) =>
      arquivarQuest.mutate(q.id, {
        onSuccess: () =>
          showUndoToast({
            message: `Quest "${q.title}" arquivada`,
            undoneMessage: `Quest "${q.title}" reativada`,
            onUndo: async () => {
              await ativarQuest.mutateAsync(q.id);
            },
          }),
        onError: (error: Error) => toast({ title: "Erro", description: error.message, variant: "destructive" }),
      }),
    [arquivarQuest],
  );
  const handleActivate = useCallback(
    (q: Quest) =>
      ativarQuest.mutate(q.id, {
        onSuccess: () =>
          showUndoToast({
            message: `Quest "${q.title}" ativada`,
            undoneMessage: `Quest "${q.title}" arquivada`,
            onUndo: async () => {
              await arquivarQuest.mutateAsync(q.id);
            },
          }),
        onError: (error: Error) => toast({ title: "Erro", description: error.message, variant: "destructive" }),
      }),
    [ativarQuest],
  );
  const [excluirQuest, setExcluirQuest] = useState<Quest | null>(null);
  const handleDelete = useCallback((q: Quest) => setExcluirQuest(q), []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Quests criadas</h2>
          <p className="text-sm text-muted-foreground">{activeCount} ativas, {draftCount} rascunhos</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-border overflow-hidden">
            {(["all", "active", "draft", "archived"] as const).map((status) => (
              <button key={status} onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-sm transition-colors ${statusFilter === status ? "bg-primary text-primary-foreground dark:text-background" : "bg-transparent hover:bg-muted text-muted-foreground"}`}>
                {status === "all" ? "Todas" : status === "active" ? "Ativas" : status === "draft" ? "Rascunhos" : "Arquivadas"}
              </button>
            ))}
          </div>
          <Button onClick={() => navigate("/quest-builder")} className="gap-2">
            <Plus className="h-4 w-4" />
            Nova quest
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => <Card key={i} className="h-32 animate-pulse bg-muted/50" />)}
        </div>
      ) : filteredQuests.length === 0 ? (
        <Card>
          <EmptyState
            icon={Target}
            variant={statusFilter === "all" ? "no-data" : "no-results"}
            title={statusFilter === "all" ? "Nenhuma quest ainda" : `Nenhuma quest ${statusFilter === "active" ? "ativa" : statusFilter === "draft" ? "em rascunho" : "arquivada"}`}
            description={statusFilter === "all" ? "Crie sua primeira trilha de aprendizado com o construtor de quests." : "Troque o filtro para ver as quests de outros status."}
            action={statusFilter === "all" ? { label: "Criar missão", onClick: () => navigate("/quest-builder") } : undefined}
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {filteredQuests.map((quest, index) =>
              quest.id === questDestacada ? (
                <div
                  key={quest.id}
                  ref={destacadaRef}
                  className="rounded-xl ring-2 ring-primary/60 ring-offset-2 ring-offset-background"
                >
                  <QuestCard quest={quest} index={index} onViewStats={setStatsQuest} onArchive={handleArchive} onActivate={handleActivate} onDelete={handleDelete} onAssign={setAtribuirEm} />
                </div>
              ) : (
                <QuestCard key={quest.id} quest={quest} index={index} onViewStats={setStatsQuest} onArchive={handleArchive} onActivate={handleActivate} onDelete={handleDelete} onAssign={setAtribuirEm} />
              ),
            )}
          </AnimatePresence>
        </div>
      )}

      <QuestStatsModal quest={statsQuest} open={!!statsQuest} onClose={() => setStatsQuest(null)} />
      <AtribuirQuestDialog
        quest={atribuirEm}
        open={!!atribuirEm}
        onOpenChange={(aberto) => { if (!aberto) setAtribuirEm(null); }}
      />
      <ConfirmDialog
        open={!!excluirQuest}
        onOpenChange={(aberto) => { if (!aberto) setExcluirQuest(null); }}
        variant="danger"
        title={`Excluir a quest "${(excluirQuest?.title ?? "").slice(0, 60)}"?`}
        description="Quem já estava participando perde o progresso nesta quest. Não dá para desfazer."
        confirmText="Excluir quest"
        cancelText="Manter"
        loading={deleteMutation.isPending}
        loadingText="Excluindo…"
        onConfirm={() => {
          if (!excluirQuest) return;
          deleteMutation.mutate(excluirQuest.id, {
            onSuccess: () => toast({ title: "Quest excluída!" }),
            onError: (error: Error) => toast({ title: "Erro", description: error.message, variant: "destructive" }),
            onSettled: () => setExcluirQuest(null),
          });
        }}
        onCancel={() => setExcluirQuest(null)}
      />
    </div>
  );
}