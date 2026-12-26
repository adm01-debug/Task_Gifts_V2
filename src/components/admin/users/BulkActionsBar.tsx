import { motion } from "framer-motion";
import { Shield, Building2, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type AppRole } from "@/hooks/useRBAC";

interface BulkActionsBarProps {
  selectedCount: number;
  limite?: number;
  onClear: () => void;
  onBulkAssignRole: () => void;
  onBulkAssignDept: () => void;
  isPendingAssignRole: boolean;
  isPendingAssignDept: boolean;
}

export function BulkActionsBar({
  selectedCount,
  limite,
  onClear,
  onBulkAssignRole,
  onBulkAssignDept,
  isPendingAssignRole,
  isPendingAssignDept,
}: BulkActionsBarProps) {
  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="p-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium" aria-live="polite">
              {selectedCount} selecionado{selectedCount > 1 ? "s" : ""}
              {limite !== undefined ? ` de no máximo ${limite} por lote` : ""}
            </span>
            <div className="h-4 w-px bg-border" />
            <Button variant="outline" size="sm" onClick={onBulkAssignRole} disabled={isPendingAssignRole}>
              <Shield className="w-4 h-4 mr-2" />
              Atribuir perfil de acesso
            </Button>
            <Button variant="outline" size="sm" onClick={onBulkAssignDept} disabled={isPendingAssignDept}>
              <Building2 className="w-4 h-4 mr-2" />
              Adicionar a depto
            </Button>
            <div className="h-4 w-px bg-border" />
            <div className="flex-1" />
            <Button variant="ghost" size="sm" onClick={onClear}>Limpar seleção</Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
