import { useState } from "react";
import { motion } from "framer-motion";
import { MessageSquare, Plus, Edit2, Trash2, Save, X, Users, Calendar } from "lucide-react";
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
import { useFeedback360 } from "@/hooks/useFeedback360";
import { useFormTelemetry } from "@/hooks/useFormTelemetry";
import type { FeedbackCycle } from "@/services/feedbackService";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";

const emptyCycleForm = {
  name: "",
  description: "",
  cycle_type: "360" as "360" | "manager" | "peer" | "self",
  starts_at: "",
  ends_at: "",
};

export function FeedbackCycleManager() {
  const { allCycles: cycles, isLoading, createCycle, updateCycle, deleteCycle, startCycle } = useFeedback360();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(emptyCycleForm);

  const closeDialog = () => {
    setIsDialogOpen(false);
    setEditingId(null);
    setFormData(emptyCycleForm);
  };

  const rascunhoSujo =
    formData.name.trim() !== "" ||
    formData.description.trim() !== "" ||
    formData.starts_at !== "" ||
    formData.ends_at !== "";
  const telemetria = useFormTelemetry("feedback_cycle", {
    dirty: rascunhoSujo,
    ativo: isDialogOpen,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    telemetria.iniciar("name");
    if (!formData.name.trim() || !formData.starts_at || !formData.ends_at) {
      telemetria.falhou(
        !formData.name.trim() ? "name" : !formData.starts_at ? "starts_at" : "ends_at",
      );
      return;
    }
    const payload = {
      name: formData.name,
      description: formData.description,
      cycle_type: formData.cycle_type,
      starts_at: formData.starts_at,
      ends_at: formData.ends_at,
    };

    if (editingId) {
      updateCycle({ cycleId: editingId, cycle: payload });
    } else {
      createCycle({ ...payload, questions: [] });
    }
    telemetria.enviado();
    closeDialog();
  };

  const handleEdit = (cycle: FeedbackCycle) => {
    setEditingId(cycle.id);
    setFormData({
      name: cycle.name,
      description: cycle.description ?? "",
      cycle_type: cycle.cycle_type,
      starts_at: cycle.starts_at.slice(0, 10),
      ends_at: cycle.ends_at.slice(0, 10),
    });
    setIsDialogOpen(true);
  };

  const [excluirCiclo, setExcluirCiclo] = useState<FeedbackCycle | null>(null);
  const handleDelete = (cycle: FeedbackCycle) => setExcluirCiclo(cycle);

  const handleStart = (cycle: FeedbackCycle) => {
    if (cycle.status !== "draft") return;
    startCycle(cycle.id);
  };

  const statusColors: Record<string, string> = {
    draft: "bg-gray-500/10 text-gray-500",
    active: "bg-success/10 text-success",
    review: "bg-warning/10 text-warning-strong",
    completed: "bg-blue-500/10 text-blue-500",
  };

  const statusLabels: Record<string, string> = {
    draft: "Rascunho",
    active: "Ativo",
    review: "Em Revisão",
    completed: "Concluído",
  };

  if (isLoading) {
    return (
      <Card className="animate-pulse">
        <CardContent className="p-8">
          <div className="h-40 bg-muted rounded-lg" />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">Ciclos de Feedback 360°</h2>
            <p className="text-muted-foreground">Gerencie avaliações 360° e feedbacks</p>
          </div>
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              if (!open) closeDialog();
              else setIsDialogOpen(true);
            }}
          >
            <DialogTrigger asChild>
              <Button className="gap-2" onClick={() => setEditingId(null)}>
                <Plus className="w-4 h-4" />
                Novo ciclo
              </Button>
            </DialogTrigger>
            <DialogContent aria-describedby={undefined}>
              <DialogHeader>
                <DialogTitle>{editingId ? "Editar Ciclo de Feedback" : "Novo ciclo de Feedback"}</DialogTitle>
              </DialogHeader>
              <form
                onSubmit={handleSubmit}
                onFocus={() => telemetria.iniciar("name")}
                className="space-y-4"
              >
                <div>
                  <Label htmlFor="name">Nome do ciclo</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Ex: avaliação Anual 2024"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="description">Descrição</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Descreva o objetivo deste ciclo..."
                  />
                </div>
                <div>
                  <Label htmlFor="cycle_type">Tipo de avaliação</Label>
                  <Select
                    value={formData.cycle_type}
                    onValueChange={(value: "360" | "manager" | "peer" | "self") => setFormData({ ...formData, cycle_type: value })}
                  >
                    <SelectTrigger id="cycle_type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="360">360° Completo</SelectItem>
                      <SelectItem value="manager">Avaliação do gestor</SelectItem>
                      <SelectItem value="peer">Apenas pares</SelectItem>
                      <SelectItem value="self">Auto-avaliação</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="starts_at">Data de início</Label>
                    <Input
                      id="starts_at"
                      type="date"
                      value={formData.starts_at}
                      onChange={(e) => setFormData({ ...formData, starts_at: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="ends_at">Data de término</Label>
                    <Input
                      id="ends_at"
                      type="date"
                      value={formData.ends_at}
                      onChange={(e) => setFormData({ ...formData, ends_at: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={closeDialog}>
                    <X className="w-4 h-4 mr-2" />
                    Cancelar
                  </Button>
                  <Button type="submit">
                    <Save className="w-4 h-4 mr-2" />
                    {editingId ? "Salvar" : "Criar ciclo"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {cycles.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <MessageSquare className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">Nenhum ciclo de feedback</h3>
              <p className="text-muted-foreground mb-4">Crie seu primeiro ciclo de avaliação 360°</p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Criar ciclo
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {cycles.map((cycle, index) => (
              <motion.div
                key={cycle.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="hover:border-primary/40 transition-colors">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <CardTitle className="text-base">{cycle.name}</CardTitle>
                          <Badge className={statusColors[cycle.status]} variant="secondary">
                            {statusLabels[cycle.status]}
                          </Badge>
                        </div>
                        <CardDescription>{cycle.description}</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 text-sm text-muted-foreground mb-3">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        <span>
                          {format(new Date(cycle.starts_at), "dd/MM/yyyy", { locale: ptBR })} - {" "}
                          {format(new Date(cycle.ends_at), "dd/MM/yyyy", { locale: ptBR })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        <span>Tipo: {cycle.cycle_type}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-1">
                      {cycle.status === "draft" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleStart(cycle)}
                          title="Iniciar ciclo"
                        >
                          Iniciar
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Editar ciclo ${cycle.name}`}
                        onClick={() => handleEdit(cycle)}
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Excluir ciclo ${cycle.name}`}
                        onClick={() => handleDelete(cycle)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>


        <ConfirmDialog
          open={!!excluirCiclo}
          onOpenChange={(aberto) => { if (!aberto) setExcluirCiclo(null); }}
          variant="danger"
          title={`Excluir o ciclo "${excluirCiclo?.name ?? ""}"?`}
          description="As solicitações de feedback deste ciclo também são removidas. Não dá para desfazer."
          confirmText="Excluir ciclo"
          cancelText="Manter"
          onConfirm={() => {
            if (!excluirCiclo) return;
            deleteCycle(excluirCiclo.id);
            setExcluirCiclo(null);
          }}
          onCancel={() => setExcluirCiclo(null)}
        />
    </>
  );
}
