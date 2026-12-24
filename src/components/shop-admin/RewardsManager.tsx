import { useState, useCallback, forwardRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Pencil, Copy, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useAdminRewards,
  useCreateReward,
  useUpdateReward,
  useDeleteReward,
} from "@/hooks/useShop";
import { shopService, type ShopReward } from "@/services/shopService";
import { RewardFormDialog, type RewardFormData } from "./RewardFormDialog";
import { toast } from "sonner";

export const RewardsManager = forwardRef<HTMLDivElement>(function RewardsManager(_, ref) {
  const { data: rewards, isLoading } = useAdminRewards();
  const createMutation = useCreateReward();
  const updateMutation = useUpdateReward();
  const deleteMutation = useDeleteReward();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingReward, setEditingReward] = useState<ShopReward | null>(null);
  const [duplicando, setDuplicando] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<ShopReward | null>(null);
  const [deletingRewardIds, setDeletingRewardIds] = useState<Set<string>>(new Set());

  const handleCreate = useCallback(() => {
    setEditingReward(null);
    setDuplicando(false);
    setDialogOpen(true);
  }, []);

  const handleEdit = useCallback((reward: ShopReward) => {
    setEditingReward(reward);
    setDuplicando(false);
    setDialogOpen(true);
  }, []);

  // Etapa 151: copia sem id, abrindo o formulario preenchido com " (cópia)".
  const handleDuplicate = useCallback((reward: ShopReward) => {
    setEditingReward(reward);
    setDuplicando(true);
    setDialogOpen(true);
  }, []);

  const handleSave = useCallback((data: RewardFormData, options?: { keepOpen?: boolean }) => {
    // "Salvar e criar outro" so faz sentido criando; em edicao mantem o comportamento de sempre.
    const copiando = !!editingReward && duplicando;
    const manterAberto = !!options?.keepOpen && (!editingReward || copiando);
    if (editingReward && !copiando) {
      updateMutation.mutate(
        { id: editingReward.id, updates: data },
        { onSuccess: () => setDialogOpen(false) }
      );
    } else {
      createMutation.mutate(data, {
        onSuccess: () => {
          if (manterAberto) {
            toast.success("Recompensa criada. Continue com a próxima.");
            // Uma copia salva nao pode ser salva de novo: vira "nova recompensa".
            setDuplicando(false);
            setEditingReward(null);
          } else {
            setDialogOpen(false);
          }
        },
      });
    }
  }, [editingReward, duplicando, updateMutation, createMutation]);

  const handleDelete = useCallback(() => {
    if (deleteConfirm) {
      setDeletingRewardIds(prev => new Set(prev).add(deleteConfirm.id));
      deleteMutation.mutate(deleteConfirm.id, {
        onSettled: () => {
          setDeletingRewardIds(prev => {
            const next = new Set(prev);
            next.delete(deleteConfirm.id);
            return next;
          });
          setDeleteConfirm(null);
        },
      });
    }
  }, [deleteConfirm, deleteMutation]);

  if (isLoading) {
    return <div ref={ref} className="text-center py-8">Carregando recompensas...</div>;
  }

  return (
    <div ref={ref} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          Recompensas ({rewards?.length || 0})
        </h2>
        <Button onClick={handleCreate}>
          <Plus className="w-4 h-4 mr-2" />
          Nova recompensa
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3">
        <AnimatePresence mode="popLayout">
          {rewards?.map((reward, index) => {
            const rarityConfig = shopService.getRarityConfig(reward.rarity);
            const categoryConfig = shopService.getCategoryConfig(reward.category);

            return (
              <motion.div
                key={reward.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ delay: index * 0.02 }}
              >
                <Card
                  className={`${
                    !reward.is_active ? "opacity-60" : ""
                  } border-l-4 ${rarityConfig.borderColor}`}
                >
                  <CardContent className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center text-xl ${
                            reward.rarity === "legendary"
                              ? "bg-warning/10"
                              : reward.rarity === "epic"
                              ? "bg-purple-100 dark:bg-purple-900/30"
                              : reward.rarity === "rare"
                              ? "bg-blue-100 dark:bg-blue-900/30"
                              : "bg-muted"
                          }`}
                        >
                          {categoryConfig.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="line-clamp-2 font-medium">{reward.name}</span>
                            <Badge
                              variant="outline"
                              className={`text-xs ${rarityConfig.textColor}`}
                            >
                              {rarityConfig.label}
                            </Badge>
                            {!reward.is_active && (
                              <Badge variant="secondary" className="text-xs">
                                Inativo
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              🪙 {reward.price_coins}
                            </span>
                            <span>
                              {reward.stock === null
                                ? "∞ estoque"
                                : `${reward.stock} restantes`}
                            </span>
                            <span>{categoryConfig.label}</span>
                          </div>
                        </div>
                      </div>

                      <div className="ml-auto flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(reward)}
                          aria-label="Editar recompensa"
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDuplicate(reward)}
                          aria-label="Duplicar recompensa"
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteConfirm(reward)}
                          aria-label="Excluir recompensa"
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      <RewardFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingReward={editingReward}
        duplicando={duplicando}
        onSave={handleSave}
        isSaving={createMutation.isPending || updateMutation.isPending}
      />

      <AlertDialog
        open={!!deleteConfirm}
        onOpenChange={() => setDeleteConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{deleteConfirm?.name}"? Esta ação
              não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive"
              onClick={handleDelete}
              disabled={deletingRewardIds.has(deleteConfirm?.id || '')}
              
            >
              {deletingRewardIds.has(deleteConfirm?.id || '') ? "Excluindo…" : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
});
