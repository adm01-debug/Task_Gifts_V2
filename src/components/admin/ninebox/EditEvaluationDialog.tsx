import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useUpdateNineBoxEvaluation } from "@/hooks/useNineBox";
import { BOX_LABELS } from "@/services/nineBoxService";

interface EditEvaluationDialogProps {
  evaluation: {
    id: string;
    performance_score: number;
    potential_score: number;
    performance_notes: string | null;
    potential_notes: string | null;
  };
  personName: string;
  onClose: () => void;
}

const posicaoDoBox = (performance: number, potential: number) =>
  (potential <= 33 ? 0 : potential <= 66 ? 1 : 2) * 3 +
  (performance <= 33 ? 0 : performance <= 66 ? 1 : 2) +
  1;

/** Revisão de uma avaliação ja registrada: `useUpdateNineBoxEvaluation` existia sem nenhuma tela. */
export function EditEvaluationDialog({ evaluation, personName, onClose }: EditEvaluationDialogProps) {
  const [performance, setPerformance] = useState([evaluation.performance_score]);
  const [potential, setPotential] = useState([evaluation.potential_score]);
  const [performanceNotes, setPerformanceNotes] = useState(evaluation.performance_notes ?? "");
  const [potentialNotes, setPotentialNotes] = useState(evaluation.potential_notes ?? "");

  const atualizar = useUpdateNineBoxEvaluation();
  const box = posicaoDoBox(performance[0], potential[0]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    atualizar.mutate(
      {
        id: evaluation.id,
        performance_score: performance[0],
        potential_score: potential[0],
        performance_notes: performanceNotes || null,
        potential_notes: potentialNotes || null,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Revisar avaliação</DialogTitle>
        <DialogDescription>
          {personName} passa para a posição <strong>{BOX_LABELS[box]?.name ?? box}</strong>
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-5 mt-4">
        <div className="space-y-2">
          <Label id="revisao-desempenho">Desempenho: {performance[0]}%</Label>
          <Slider aria-labelledby="revisao-desempenho" value={performance} onValueChange={setPerformance} max={100} step={1} />
        </div>

        <div className="space-y-2">
          <Label id="revisao-potencial">Potencial: {potential[0]}%</Label>
          <Slider aria-labelledby="revisao-potencial" value={potential} onValueChange={setPotential} max={100} step={1} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="performance-notes">Observações de desempenho</Label>
          <Textarea
            id="performance-notes"
            value={performanceNotes}
            onChange={(e) => setPerformanceNotes(e.target.value)}
            rows={2}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="potential-notes">Observações de potencial</Label>
          <Textarea
            id="potential-notes"
            value={potentialNotes}
            onChange={(e) => setPotentialNotes(e.target.value)}
            rows={2}
          />
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={atualizar.isPending}>Salvar revisão</Button>
        </DialogFooter>
      </form>
    </>
  );
}
