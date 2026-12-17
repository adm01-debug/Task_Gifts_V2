import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useCreateTrail } from "@/hooks/useTrails";
import { useDepartments } from "@/hooks/useDepartments";
import { learningTrailSchema } from "@/lib/validations";
import { useRBAC } from "@/hooks/useRBAC";

const SEM_DEPARTAMENTO = "nenhum";

interface Campos {
  title: string;
  description: string;
  estimated_hours: string;
  xp_reward: string;
  coin_reward: string;
  department_id: string;
}

const vazio: Campos = {
  title: "",
  description: "",
  estimated_hours: "",
  xp_reward: "100",
  coin_reward: "10",
  department_id: SEM_DEPARTAMENTO,
};

const paraNumero = (valor: string): number | undefined => {
  if (!valor.trim()) return undefined;
  const n = Number(valor.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Criação manual de trilha. O `AICourseBuilderDialog` gera trilha a partir de
 * documento; este cobre a autoria direta, que só existia via service.
 */
export function TrailFormDialog() {
  const { isAdmin, isManager } = useRBAC();
  const [open, setOpen] = useState(false);
  const [campos, setCampos] = useState<Campos>(vazio);
  const { data: departments } = useDepartments();
  const criar = useCreateTrail();

  if (!isAdmin && !isManager) return null;

  const alterar = (patch: Partial<Campos>) => setCampos((prev) => ({ ...prev, ...patch }));

  const salvar = async () => {
    const numeros = {
      estimated_hours: paraNumero(campos.estimated_hours),
      xp_reward: paraNumero(campos.xp_reward),
      coin_reward: paraNumero(campos.coin_reward),
    };
    const parsed = learningTrailSchema.safeParse({
      title: campos.title,
      description: campos.description || null,
      ...numeros,
      status: "draft",
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Dados inválidos");
      return;
    }
    try {
      await criar.mutateAsync({
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        ...numeros,
        status: parsed.data.status,
        department_id: campos.department_id === SEM_DEPARTAMENTO ? null : campos.department_id,
      });
      setCampos(vazio);
      setOpen(false);
    } catch {
      // o hook já emite o toast de erro
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Plus className="h-4 w-4" />Nova trilha
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova trilha</DialogTitle>
          <DialogDescription>A trilha nasce como rascunho e só aparece para os times depois de publicada.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="trail-title">Título</Label>
            <Input id="trail-title" value={campos.title} onChange={(e) => alterar({ title: e.target.value })} placeholder="Ex: Onboarding comercial" maxLength={100} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="trail-description">Descrição (opcional)</Label>
            <Textarea id="trail-description" value={campos.description} onChange={(e) => alterar({ description: e.target.value })} rows={2} maxLength={1000} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="trail-hours">Horas estimadas</Label>
              <Input id="trail-hours" inputMode="decimal" value={campos.estimated_hours} onChange={(e) => alterar({ estimated_hours: e.target.value })} placeholder="2" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="trail-department">Departamento</Label>
              <Select value={campos.department_id} onValueChange={(v) => alterar({ department_id: v })}>
                <SelectTrigger id="trail-department"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_DEPARTAMENTO}>Todos os departamentos</SelectItem>
                  {(departments ?? []).map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="trail-xp">XP da recompensa</Label>
              <Input id="trail-xp" inputMode="numeric" value={campos.xp_reward} onChange={(e) => alterar({ xp_reward: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="trail-coins">Moedas da recompensa</Label>
              <Input id="trail-coins" inputMode="numeric" value={campos.coin_reward} onChange={(e) => alterar({ coin_reward: e.target.value })} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={criar.isPending}>Cancelar</Button>
          <Button onClick={salvar} disabled={criar.isPending}>
            {criar.isPending ? "Criando…" : "Criar trilha"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}