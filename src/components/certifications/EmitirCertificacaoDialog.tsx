import { useState } from "react";
import { Award } from "lucide-react";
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
import { useCertifications, useIssueCertification, useTeamCertificationStatus } from "@/hooks/useCertifications";

interface MembroDoTime {
  userId: string;
  displayName: string;
}

interface EmitirCertificacaoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  membros?: MembroDoTime[];
  /** Colaborador pré-selecionado (atalho do botão "Emitir" de cada linha). */
  membroInicial?: string;
}

/**
 * Emissão manual de certificação pelo gestor. `useIssueCertification` existia
 * com a mutation pronta e nenhum consumidor: um treinamento presencial ou
 * externo só entrava no banco por script.
 */
export const EmitirCertificacaoDialog = ({
  open,
  onOpenChange,
  membros,
  membroInicial,
}: EmitirCertificacaoDialogProps) => {
  const { data: statusDoTime = [] } = useTeamCertificationStatus();
  const { data: certificacoes = [] } = useCertifications();
  const emitir = useIssueCertification();

  const [userId, setUserId] = useState(membroInicial ?? "");
  const [certificationId, setCertificationId] = useState("");

  const listaDeMembros: MembroDoTime[] = membros ?? statusDoTime.map((m) => ({ userId: m.userId, displayName: m.displayName }));
  const podeEmitir = !!userId && !!certificationId && !emitir.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(aberto) => {
        if (!aberto) {
          setUserId(membroInicial ?? "");
          setCertificationId("");
        }
        onOpenChange(aberto);
      }}
    >
      <DialogContent size="md" className="sm:">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Award className="w-5 h-5 text-primary" />
            Emitir certificação
          </DialogTitle>
          <DialogDescription>
            Registra a conclusão de um treinamento presencial ou externo para um colaborador do time.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="emitir-cert-colaborador">Colaborador</Label>
            <Select value={userId} onValueChange={setUserId}>
              <SelectTrigger id="emitir-cert-colaborador">
                <SelectValue placeholder="Escolha quem concluiu" />
              </SelectTrigger>
              <SelectContent>
                {listaDeMembros.map((membro) => (
                  <SelectItem key={membro.userId} value={membro.userId}>
                    {membro.displayName || "Colaborador sem nome"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {listaDeMembros.length === 0 && (
              <p className="text-xs text-muted-foreground">Nenhum colaborador na equipe.</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="emitir-cert-certificacao">Certificação</Label>
            <Select value={certificationId} onValueChange={setCertificationId}>
              <SelectTrigger id="emitir-cert-certificacao">
                <SelectValue placeholder="Escolha a certificação" />
              </SelectTrigger>
              <SelectContent>
                {certificacoes.map((certificacao) => (
                  <SelectItem key={certificacao.id} value={certificacao.id}>
                    {certificacao.name}
                    {certificacao.is_mandatory ? " (obrigatória)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={emitir.isPending}>
            Cancelar
          </Button>
          <Button
            onClick={() => emitir.mutate({ userId, certificationId }, { onSuccess: () => onOpenChange(false) })}
            disabled={!podeEmitir}
          >
            {emitir.isPending ? "Emitindo…" : "Emitir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
