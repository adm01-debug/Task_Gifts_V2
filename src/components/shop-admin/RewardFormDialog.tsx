import { useEffect, useState } from "react";
import { useFormTelemetry } from "@/hooks/useFormTelemetry";
import { useDirtyDialog } from "@/hooks/useUnsavedChanges";
import { useGuardaDeSaida } from "@/hooks/useGuardaDeSaida";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  type ShopReward,
  type RewardCategory,
  type RewardRarity,
  type CreateRewardInput,
} from "@/services/shopService";

export type RewardFormData = CreateRewardInput;

export const emptyFormData: RewardFormData = {
  name: "",
  description: "",
  category: "product",
  price_coins: 100,
  stock: null,
  rarity: "common",
  is_active: true,
  image_url: "",
};

interface RewardFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingReward: ShopReward | null;
  /** Etapa 151: true quando o dialogo foi aberto como copia de outra recompensa. */
  duplicando?: boolean;
  onSave: (data: RewardFormData, options?: { keepOpen?: boolean }) => void;
  isSaving: boolean;
}

function dadosDaRecompensa(reward: ShopReward): RewardFormData {
  return {
    name: reward.name,
    description: reward.description || "",
    category: reward.category,
    price_coins: reward.price_coins,
    stock: reward.stock,
    rarity: reward.rarity,
    is_active: reward.is_active,
    image_url: reward.image_url || "",
  } as RewardFormData;
}

/** Copia os campos repetiveis e deixa nome/estoque para o admin decidir. */
export function dadosDaCopia(reward: ShopReward): RewardFormData {
  return { ...dadosDaRecompensa(reward), name: `${reward.name} (cópia)`, stock: null };
}

export function RewardFormDialog({
  open,
  onOpenChange,
  editingReward,
  duplicando = false,
  onSave,
  isSaving,
}: RewardFormDialogProps) {
  const [formData, setFormData] = useState<RewardFormData>(() =>
    editingReward ? (duplicando ? dadosDaCopia(editingReward) : dadosDaRecompensa(editingReward)) : emptyFormData
  );
  // Como o formulario abriu: so e "alteracao" o que difere disto.
  const [inicial, setInicial] = useState(formData);

  // O dialogo fica montado o tempo todo em RewardsManager (`:215`, sem `key`),
  // entao o useState acima so rodava na primeira montagem: "Editar" abria com
  // o formulario vazio e salvar sobrescrevia a recompensa com os defaults.
  useEffect(() => {
    if (!open) return;
    const dados = editingReward
      ? (duplicando ? dadosDaCopia(editingReward) : dadosDaRecompensa(editingReward))
      : emptyFormData;
    setFormData(dados);
    setInicial(dados);
  }, [open, editingReward, duplicando]);

  // Etapas 20/40: Esc, clique fora, Cancelar e Voltar perguntam antes de descartar.
  const alterado = open && JSON.stringify(formData) !== JSON.stringify(inicial);
  const { onOpenChange: aoFechar, confirmDialog: avisoDeDescarte } = useDirtyDialog(alterado, {
    close: () => onOpenChange(false),
  });
  const avisoDeSaida = useGuardaDeSaida(alterado, () => onOpenChange(false));

  const rascunhoSujo = Boolean(
    formData.name?.trim() || formData.description?.trim(),
  );
  const telemetria = useFormTelemetry("shop_reward", {
    dirty: rascunhoSujo,
    ativo: open,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    telemetria.iniciar("name");
    telemetria.enviado();
    onSave(formData);
  };

  const handleSalvarECriarOutro = () => {
    if (isSaving) return;
    onSave(formData, { keepOpen: true });
  };

  return (
    <>
    <Dialog open={open} onOpenChange={aoFechar}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {editingReward ? "Editar Recompensa" : duplicando ? "Duplicar recompensa" : "Nova recompensa"}
          </DialogTitle>
          <DialogDescription>
            Preencha os dados da recompensa
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          onFocus={() => telemetria.iniciar("name")}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Textarea
              id="description"
              value={formData.description || ""}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              rows={2}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="reward-form-dialog-1">Categoria</Label>
              <Select
                value={formData.category}
                onValueChange={(v) =>
                  setFormData({ ...formData, category: v as RewardCategory })
                }
              >
                <SelectTrigger id="reward-form-dialog-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="product">🎁 Produto</SelectItem>
                  <SelectItem value="benefit">🌟 Benefício</SelectItem>
                  <SelectItem value="experience">🎯 Experiência</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reward-form-dialog-2">Raridade</Label>
              <Select
                value={formData.rarity}
                onValueChange={(v) =>
                  setFormData({ ...formData, rarity: v as RewardRarity })
                }
              >
                <SelectTrigger id="reward-form-dialog-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="common">Comum</SelectItem>
                  <SelectItem value="rare">Raro</SelectItem>
                  <SelectItem value="epic">Épico</SelectItem>
                  <SelectItem value="legendary">Lendário</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="price">Preço (moedas)</Label>
              <Input
                id="price"
                type="number"
                min={1}
                value={formData.price_coins}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    price_coins: parseInt(e.target.value) || 0,
                  })
                }
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="stock">Estoque (vazio = ilimitado)</Label>
              <Input
                id="stock"
                type="number"
                min={0}
                value={formData.stock ?? ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    stock: e.target.value ? parseInt(e.target.value) : null,
                  })
                }
                placeholder="Ilimitado"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="image">URL da Imagem (opcional)</Label>
            <Input
              id="image"
              type="url"
              value={formData.image_url || ""}
              onChange={(e) =>
                setFormData({ ...formData, image_url: e.target.value })
              }
              placeholder="https://..."
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="active">Ativo na loja</Label>
            <Switch
              id="active"
              checked={formData.is_active}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, is_active: checked })
              }
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => aoFechar(false)}
            >
              Cancelar
            </Button>
            <Button variant="outline" type="button" disabled={isSaving} onClick={handleSalvarECriarOutro}>
              Salvar e criar outro
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    {avisoDeDescarte}
    {avisoDeSaida}
    </>
  );
}
