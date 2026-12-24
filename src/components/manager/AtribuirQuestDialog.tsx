import { useState } from "react";
import { UserPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useProfiles, useProfilesPublic } from "@/hooks/useProfiles";
import { useAssignQuest, useQuestAssignments } from "@/hooks/useQuests";
import type { Quest } from "@/services/questsService";

interface AtribuirQuestDialogProps {
  quest: Quest | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Atribuição de quest a um colaborador. `useAssignQuest` existia com a mutation
 * pronta (insert + notificação) e nenhum consumidor: só dava para atribuir por
 * script, e o colaborador nunca recebia a missão.
 */
export function AtribuirQuestDialog({ quest, open, onOpenChange }: AtribuirQuestDialogProps) {
  const { data: perfis = [], isLoading: carregandoPerfis } = useProfiles({ enabled: open });
  const { data: atribuicoes = [] } = useQuestAssignments(quest?.id ?? "");
  const atribuir = useAssignQuest();
  const [userId, setUserId] = useState("");

  const idsAtribuidos = new Set(atribuicoes.map((a) => a.user_id));
  const disponiveis = perfis.filter((p) => !idsAtribuidos.has(p.id));
  const { data: nomes = [] } = useProfilesPublic(atribuicoes.map((a) => a.user_id));
  const nomePorId = new Map(nomes.map((n) => [n.id, n.display_name ?? "Sem nome"]));

  return (
    <Dialog
      open={open}
      onOpenChange={(aberto) => {
        if (!aberto) setUserId("");
        onOpenChange(aberto);
      }}
    >
      <DialogContent size="md" className="sm:">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" aria-hidden />
            Atribuir participante
          </DialogTitle>
          <DialogDescription>
            {quest ? `Quem receber "${quest.title}" é avisado no sino e encontra a missão em Minhas missões.` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="quest-participante">Colaborador</Label>
            <Select value={userId} onValueChange={setUserId} disabled={carregandoPerfis || disponiveis.length === 0}>
              <SelectTrigger id="quest-participante" aria-label="Colaborador que recebe a missão">
                <SelectValue placeholder={carregandoPerfis ? "Carregando…" : disponiveis.length === 0 ? "Todos já participam" : "Escolha uma pessoa"} />
              </SelectTrigger>
              <SelectContent>
                {disponiveis.map((perfil) => (
                  <SelectItem key={perfil.id} value={perfil.id}>
                    {perfil.display_name ?? "Sem nome"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Users className="h-4 w-4" aria-hidden />
              Já participam ({atribuicoes.length})
            </p>
            {atribuicoes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ninguém recebeu esta missão ainda.</p>
            ) : (
              <ul className="space-y-1">
                {atribuicoes.map((atribuicao) => (
                  <li key={atribuicao.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate text-foreground">{nomePorId.get(atribuicao.user_id) ?? "Sem nome"}</span>
                    {atribuicao.completed_at ? (
                      <Badge className="bg-success/15 text-success">Concluída</Badge>
                    ) : (
                      <Badge variant="outline">Etapa {atribuicao.current_step + 1}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          <Button
            className="gap-2"
            disabled={!quest || !userId || atribuir.isPending}
            onClick={() => {
              if (!quest || !userId) return;
              atribuir.mutate({ questId: quest.id, userId }, { onSuccess: () => setUserId("") });
            }}
          >
            <UserPlus className="h-4 w-4" aria-hidden />
            {atribuir.isPending ? "Atribuindo…" : "Atribuir missão"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
