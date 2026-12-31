import { useState } from "react";
import { Bell } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useEnviarAlertasDeCompetencia } from "@/hooks/useCompetencyAlerts";
import { useRBAC } from "@/hooks/useRBAC";

/** Só admin: a edge `competency-alerts` recusa a análise de todos para os demais papéis. */
export function EnviarAlertasDeCompetencia() {
  const { isAdmin } = useRBAC();
  const [confirmando, setConfirmando] = useState(false);
  const enviar = useEnviarAlertasDeCompetencia();

  if (!isAdmin) return null;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setConfirmando(true)} disabled={enviar.isPending}>
        <Bell className="w-4 h-4 mr-2" />
        Enviar alertas
      </Button>
      <ConfirmDialog
        open={confirmando}
        onOpenChange={setConfirmando}
        title="Enviar alertas de competência?"
        description="Todos os colaboradores da empresa serão analisados. Quem tiver gap recebe um aviso no app, no máximo um por dia."
        confirmText="Enviar alertas"
        variant="default"
        loading={enviar.isPending}
        loadingText="Enviando…"
        onConfirm={() => enviar.mutate(undefined, { onSettled: () => setConfirmando(false) })}
      />
    </>
  );
}
