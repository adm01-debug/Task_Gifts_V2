import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { badgeVariants } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserCog, X } from "lucide-react";
import { toast } from "sonner";
import { rbacService } from "@/services/rbacService";
import type { AppRole } from "@/hooks/useRBAC";
import { useAuth } from "@/hooks/useAuth";
import { useFuseSearch, SEARCH_PRESETS } from "@/hooks/useFuseSearch";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { showUndoToast } from "@/components/UndoToast";
import { Spinner } from "@/components/ui/spinner";

interface UserWithRoles {
  id: string;
  display_name: string | null;
  email: string | null;
  user_roles: Array<{ id: string; role: AppRole; created_at: string }>;
}

export function UserRolesTab({ searchTerm }: { searchTerm: string }) {
  const queryClient = useQueryClient();
  const { user: usuarioAtual } = useAuth();
  const [remocaoPendente, setRemocaoPendente] = useState<{ userId: string; role: AppRole; nome: string; atuais: AppRole[] } | null>(null);

  const { data: users = [], isLoading: usersLoading } = useQuery<UserWithRoles[]>({
    queryKey: ["rbac-users-with-roles"],
    queryFn: () => rbacService.getUsersWithRoles() as Promise<UserWithRoles[]>,
  });

  // A RPC `rbac_set_user_roles` recusa quem nao e admin e aplica DELETE+INSERT
  // numa transacao. Antes o INSERT/DELETE iam direto na tabela: a unica defesa
  // era a policy "Admins can manage all roles", e um erro no meio deixava o
  // usuario sem papel nenhum.
  const alterarPapeis = async (userId: string, roles: AppRole[]) => {
    await rbacService.setUserRoles(userId, roles);
    queryClient.invalidateQueries({ queryKey: ["rbac-users-with-roles"] });
  };

  const assignMutation = useMutation({
    mutationFn: ({ userId, role, atuais }: { userId: string; role: AppRole; atuais: AppRole[] }) =>
      alterarPapeis(userId, [...new Set([...atuais, role])]),
    onSuccess: () => toast.success("Perfil de acesso atribuído"),
    onError: () => toast.error("Não foi possível atribuir o perfil de acesso"),
  });

  const removeMutation = useMutation({
    mutationFn: ({ userId, role, atuais }: { userId: string; role: AppRole; atuais: AppRole[] }) =>
      alterarPapeis(userId, atuais.filter((r) => r !== role)),
    onError: () => toast.error("Não foi possível remover o cargo de acesso"),
  });

  const searchResults = useFuseSearch(users, ['display_name', 'email'], searchTerm, { ...SEARCH_PRESETS.loose, limit: 50 });
  const filteredUsers = searchResults.map(r => r.item);
  const admins = users.filter((u) => u.user_roles?.some((r) => r.role === "admin"));

  // Papel e acesso: remover sem rede de seguranca deixava o admin sem acesso
  // proprio (ou o sistema sem nenhum admin) por um clique errado no chip.
  const pedirRemocao = (user: UserWithRoles, role: AppRole, atuais: AppRole[]) => {
    const nome = user.display_name ?? "usuário sem nome";
    if (user.id === usuarioAtual?.id) {
      toast.error(`Você não pode remover o seu próprio cargo de acesso. Peça a outra pessoa administradora.`);
      return;
    }
    if (role === "admin" && admins.length <= 1) {
      toast.error("Este é o único admin. Promova outra pessoa antes de remover.");
      return;
    }
    if (role === "admin") {
      setRemocaoPendente({ userId: user.id, role, nome, atuais });
      return;
    }
    confirmarRemocao(user.id, role, nome, atuais);
  };

  const confirmarRemocao = (userId: string, role: AppRole, nome: string, atuais: AppRole[]) => {
    const vars = { userId, role, atuais };
    removeMutation.mutate(vars, {
      onSuccess: () => {
        showUndoToast({
          message: `Cargo de acesso ${role} removido de ${nome}`,
          onUndo: async () => { await assignMutation.mutateAsync(vars); },
        });
        if (role === "admin") toast.warning(`${nome} não é mais admin.`);
      },
    });
  };

  if (usersLoading) {
    return <div className="flex items-center justify-center py-12"><Spinner className="h-8 w-8 text-muted-foreground" /></div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usuários e perfis de acesso</CardTitle>
        <CardDescription>Gerencie os cargos de acesso de cada usuário</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader><TableRow><TableHead>Usuário</TableHead><TableHead>Email</TableHead><TableHead>Perfis de acesso</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
          <TableBody>
            {filteredUsers.map((user) => {
              interface UserRoleItem { role: string }
              const userRoles = user.user_roles?.map((r: UserRoleItem) => r.role) || [];
              return (
                <TableRow key={user.id}>
                  <TableCell className="font-medium"><div className="flex items-center gap-2"><UserCog className="h-4 w-4 text-muted-foreground" />{user.display_name || "Sem nome"}</div></TableCell>
                  <TableCell className="text-muted-foreground">{user.email}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {userRoles.length > 0 ? userRoles.map((role: string) => (
                        <button
                          key={role}
                          type="button"
                          className={badgeVariants({ variant: role === "admin" ? "default" : "secondary" })}
                          aria-label={`Remover papel ${role} de ${user.display_name || user.email || "usuário sem nome"}`}
                          title={`Remover papel ${role}`}
                          disabled={removeMutation.isPending}
                          onClick={() => pedirRemocao(user, role as AppRole, userRoles as AppRole[])}
                        >
                          {role}<X className="h-3 w-3 ml-1" />
                        </button>
                      )) : <span className="text-xs text-muted-foreground">Sem cargos de acesso</span>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Select onValueChange={(role) => assignMutation.mutate({ userId: user.id, role: role as AppRole, atuais: userRoles as AppRole[] })}>
                      <SelectTrigger className="w-full sm:w-[140px]"><SelectValue placeholder="Adicionar..." /></SelectTrigger>
                      <SelectContent>
                        {(["admin", "manager", "employee"] as AppRole[]).filter(role => !userRoles.includes(role)).map((role) => (
                          <SelectItem key={role} value={role}>{role}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
      <ConfirmDialog
        open={remocaoPendente !== null}
        onOpenChange={(aberto) => { if (!aberto) setRemocaoPendente(null); }}
        variant="danger"
        title="Remover papel admin"
        description={remocaoPendente ? `${remocaoPendente.nome} perde acesso total ao painel administrativo. Você pode desfazer em alguns segundos.` : ""}
        confirmText="Remover admin"
        onConfirm={() => {
          if (remocaoPendente) confirmarRemocao(remocaoPendente.userId, remocaoPendente.role, remocaoPendente.nome, remocaoPendente.atuais);
          setRemocaoPendente(null);
        }}
      />
    </Card>
  );
}
