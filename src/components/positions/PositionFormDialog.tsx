import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface PositionFormData {
  name: string;
  description: string;
  department_id: string;
  level: number;
  is_active: boolean;
}

interface PositionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: PositionFormData;
  onFormChange: (form: PositionFormData) => void;
  onSave: () => void;
  isEditing: boolean;
  isSaving: boolean;
  departments: Array<{ id: string; name: string }>;
}

export function PositionFormDialog({ open, onOpenChange, form, onFormChange, onSave, isEditing, isSaving, departments }: PositionFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar Cargo" : "Novo cargo"}</DialogTitle>
          <DialogDescription>Configure o cargo e suas características</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div><Label htmlFor="position-form-dialog-1">Nome do Cargo *</Label><Input id="position-form-dialog-1" value={form.name} onChange={(e) => onFormChange({ ...form, name: e.target.value })} placeholder="Ex: analista de Vendas" /></div>
          <div><Label htmlFor="position-form-dialog-2">Descrição</Label><Textarea id="position-form-dialog-2" value={form.description} onChange={(e) => onFormChange({ ...form, description: e.target.value })} placeholder="Responsabilidades do cargo..." /></div>
          <div>
            <Label htmlFor="position-form-dialog-3">Departamento</Label>
            <Select value={form.department_id} onValueChange={(v) => onFormChange({ ...form, department_id: v })}>
              <SelectTrigger id="position-form-dialog-3"><SelectValue placeholder="Selecione (opcional)" /></SelectTrigger>
              <SelectContent>{departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label htmlFor="position-form-dialog-4">Nível hierárquico</Label><Input id="position-form-dialog-4" type="number" min={1} max={10} value={form.level} onChange={(e) => onFormChange({ ...form, level: parseInt(e.target.value) || 1 })} /></div>
          <div className="flex items-center gap-2"><Switch aria-label="Cargo ativo" checked={form.is_active} onCheckedChange={(c) => onFormChange({ ...form, is_active: c })} /><span className="text-sm font-medium leading-none">Cargo ativo</span></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={onSave} disabled={isSaving}>{isEditing ? "Salvar" : "Criar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
