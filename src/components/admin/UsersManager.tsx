import { useState, useMemo, useCallback, useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import { Users, Search, Filter, Building2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AllSelectItem } from "@/components/ui/all-select-item";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useProfiles } from "@/hooks/useProfiles";
import { useDepartments } from "@/hooks/useDepartments";
import { type AppRole } from "@/hooks/useRBAC";
import { useDebounce } from "@/hooks/useDebounce";
import { useFuseSearch, SEARCH_PRESETS } from "@/hooks/useFuseSearch";
import {
  useAllUserRoles, useAssignRole, useRemoveRole, useAssignDepartment,
  useRemoveDepartmentMember, useAllTeamMembers, useBulkAssignRole,
  useBulkRemoveRole, useBulkAssignDepartment, useBulkRemoveFromDepartments,
  type BulkActionResult,
} from "@/hooks/useAdminUsers";
import {
  roleConfig, AssignRoleDialog, AssignDeptDialog, RemoveRoleConfirm,
  BulkAssignRoleDialog, BulkAssignDeptDialog, BulkRemoveRoleConfirm, BulkRemoveDeptsConfirm,
} from "./users";
import { UserRow } from "./users/UserRow";
import { BulkActionsBar } from "./users/BulkActionsBar";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious,
} from "@/components/ui/pagination";

const ITEMS_PER_PAGE = 10;
/** Etapa 152: teto por lote para uma falha não derrubar uma alteração de 500 pessoas. */
export const LIMITE_POR_LOTE = 200;

export function UsersManager() {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [filterDepartment, setFilterDepartment] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [roleDialogUser, setRoleDialogUser] = useState<string | null>(null);
  const [deptDialogUser, setDeptDialogUser] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<AppRole>("employee");
  const [selectedDept, setSelectedDept] = useState<string>("");
  const [removeRoleConfirm, setRemoveRoleConfirm] = useState<{ userId: string; role: AppRole } | null>(null);
  const [removingDeptMemberId, setRemovingDeptMemberId] = useState<string | null>(null);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [bulkRoleDialog, setBulkRoleDialog] = useState(false);
  const [bulkDeptDialog, setBulkDeptDialog] = useState(false);
  const [bulkRole, setBulkRole] = useState<AppRole>("employee");
  const [bulkDept, setBulkDept] = useState<string>("");
  const [bulkRemoveRoleConfirm, setBulkRemoveRoleConfirm] = useState<AppRole | null>(null);
  const [bulkRemoveDeptsConfirm, setBulkRemoveDeptsConfirm] = useState(false);

  const { data: profiles, isLoading: profilesLoading } = useProfiles();
  const { data: departments } = useDepartments();
  const { data: allRoles } = useAllUserRoles();
  const { data: allTeamMembers } = useAllTeamMembers();
  const assignRole = useAssignRole();
  const removeRole = useRemoveRole();
  const assignDepartment = useAssignDepartment();
  const removeDepartmentMember = useRemoveDepartmentMember();
  const bulkAssignRole = useBulkAssignRole();
  const bulkRemoveRole = useBulkRemoveRole();
  const bulkAssignDepartment = useBulkAssignDepartment();
  const bulkRemoveFromDepartments = useBulkRemoveFromDepartments();

  const userRolesMap = useMemo(() => {
    const map = new Map<string, AppRole[]>();
    allRoles?.forEach((r) => {
      const existing = map.get(r.user_id) || [];
      existing.push(r.role);
      map.set(r.user_id, existing);
    });
    return map;
  }, [allRoles]);

  const userDeptMap = useMemo(() => {
    const map = new Map<string, { id: string; name: string; isManager: boolean }[]>();
    allTeamMembers?.forEach((tm) => {
      const dept = departments?.find((d) => d.id === tm.department_id);
      if (dept) {
        const existing = map.get(tm.user_id) || [];
        existing.push({ id: tm.id, name: dept.name, isManager: tm.is_manager });
        map.set(tm.user_id, existing);
      }
    });
    return map;
  }, [allTeamMembers, departments]);

  const searchResults = useFuseSearch(profiles || [], ['display_name', 'email'], debouncedSearchQuery, { ...SEARCH_PRESETS.loose, limit: 100 });
  const filteredUsers = searchResults.map(r => r.item).filter((user) => {
    const userRoles = userRolesMap.get(user.id) || [];
    const matchesRole = filterRole === "all" || userRoles.includes(filterRole as AppRole);
    const userDepts = userDeptMap.get(user.id) || [];
    const matchesDept = filterDepartment === "all" || userDepts.some((d) => d.name === filterDepartment);
    return matchesRole && matchesDept;
  });

  const hasActiveFilters = debouncedSearchQuery.trim() !== "" || filterRole !== "all" || filterDepartment !== "all";
  const handleClearFilters = () => { setSearchQuery(""); setFilterRole("all"); setFilterDepartment("all"); setCurrentPage(1); };

  // Mudar filtro descarta seleção que o admin não enxerga mais (etapa 152).
  // Só os filtros são dependência: reexecutar a cada render da lista travava a tela.
  const idsDaListaFiltrada = filteredUsers.map((u) => u.id).join(",");
  useEffect(() => {
    const ids = new Set(idsDaListaFiltrada ? idsDaListaFiltrada.split(",") : []);
    setSelectedUsers((prev) => prev.filter((id) => ids.has(id)));
  }, [debouncedSearchQuery, filterRole, filterDepartment, idsDaListaFiltrada]);

  const totalPages = Math.ceil(filteredUsers.length / ITEMS_PER_PAGE);
  const paginatedUsers = filteredUsers.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const idsDaPagina = paginatedUsers.map((u) => u.id);
  const idsSelecionadosNaPagina = idsDaPagina.filter((id) => selectedUsers.includes(id));
  const paginaTodaSelecionada = idsDaPagina.length > 0 && idsSelecionadosNaPagina.length === idsDaPagina.length;
  const paginaParcial = idsSelecionadosNaPagina.length > 0 && !paginaTodaSelecionada;
  const filtroInteiroSelecionado =
    filteredUsers.length > 0 && filteredUsers.every((u) => selectedUsers.includes(u.id));

  const handleSelectAll = useCallback(() => {
    setSelectedUsers((prev) => {
      const marcados = idsDaPagina.filter((id) => prev.includes(id));
      return marcados.length === idsDaPagina.length
        ? prev.filter((id) => !idsDaPagina.includes(id))
        : [...new Set([...prev, ...idsDaPagina])];
    });
  }, [idsDaPagina]);

  const selecionarFiltroInteiro = useCallback(() => {
    if (filteredUsers.length > LIMITE_POR_LOTE) {
      toast.warning(
        `Selecione no máximo ${LIMITE_POR_LOTE} por lote. Estreite o filtro para caber.`,
      );
      return;
    }
    setSelectedUsers(filteredUsers.map((u) => u.id));
  }, [filteredUsers]);

  const handleSelectUser = useCallback((userId: string) => {
    setSelectedUsers((prev) => prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]);
  }, []);

  // Etapa 153: lote com falha parcial mantém os falhos selecionados e oferece reenvio.
  const [falhasDoLote, setFalhasDoLote] = useState<{ id: string; reason: string }[]>([]);

  const relatarLote = (result: BulkActionResult, acao: string) => {
    const { successful, failed, skipped, failedIds } = result;
    const extras = skipped > 0 ? ` ${skipped} já estava${skipped === 1 ? "" : "m"} assim.` : "";
    if (failed === 0) {
      toast.success(`${acao}: ${successful} de ${result.total}.${extras}`);
      setFalhasDoLote([]);
      setSelectedUsers([]);
      return;
    }
    toast.warning(`${acao}: ${successful} de ${result.total}.${extras}`, {
      description: `${failed} não receberam${failed === 1 ? "" : "am"} a alteração. Ajuste a seleção e use "Tentar só os que falharam".`,
      duration: 8000,
    });
    setFalhasDoLote(failedIds);
    setSelectedUsers(failedIds.map((f) => f.id));
  };

  const handleAssignRole = useCallback(async () => {
    if (!roleDialogUser) return;
    try {
      await assignRole.mutateAsync({ userId: roleDialogUser, role: selectedRole });
      toast.success("Perfil de acesso atribuído");
      setRoleDialogUser(null);
    } catch { toast.error("Não foi possível atribuir o perfil de acesso"); }
  }, [roleDialogUser, selectedRole, assignRole]);

  const handleRemoveRole = useCallback(async () => {
    if (!removeRoleConfirm) return;
    try {
      await removeRole.mutateAsync(removeRoleConfirm);
      toast.success("Perfil de acesso removido");
      setRemoveRoleConfirm(null);
    } catch { toast.error("Não foi possível remover o cargo de acesso"); }
  }, [removeRoleConfirm, removeRole]);

  const handleAssignDepartment = useCallback(async () => {
    if (!deptDialogUser || !selectedDept) return;
    try {
      await assignDepartment.mutateAsync({ userId: deptDialogUser, departmentId: selectedDept });
      toast.success("Usuário adicionado ao departamento");
      setDeptDialogUser(null);
      setSelectedDept("");
    } catch { toast.error("Erro ao adicionar ao departamento"); }
  }, [deptDialogUser, selectedDept, assignDepartment]);

  const handleRemoveDepartmentMember = useCallback(async (memberId: string) => {
    setRemovingDeptMemberId(memberId);
    try {
      await removeDepartmentMember.mutateAsync(memberId);
      toast.success("Removido do departamento");
    } catch { toast.error("Erro ao remover do departamento"); }
    finally { setRemovingDeptMemberId(null); }
  }, [removeDepartmentMember]);

  if (profilesLoading) {
    return (
      <Card className="border-border/50">
        <CardContent className="p-6 space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (<Skeleton key={i} className="h-16 w-full" />))}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <Card className="border-border/50">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Buscar por nome ou email..." value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} className="pl-10" />
            </div>
            <Select value={filterRole} onValueChange={(v) => { setFilterRole(v); setCurrentPage(1); }}>
              <SelectTrigger className="w-full sm:w-[150px]"><Filter className="w-4 h-4 mr-2" /><SelectValue placeholder="Cargo de acesso" /></SelectTrigger>
              <SelectContent>
                <AllSelectItem label="Todos os cargos de acesso" />
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="manager">Gestor</SelectItem>
                <SelectItem value="employee">Colaborador</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterDepartment} onValueChange={(v) => { setFilterDepartment(v); setCurrentPage(1); }}>
              <SelectTrigger className="w-full sm:w-[180px]"><Building2 className="w-4 h-4 mr-2" /><SelectValue placeholder="Departamento" /></SelectTrigger>
              <SelectContent>
                <AllSelectItem label="Todos os deptos" />
                {departments?.map((dept) => (<SelectItem key={dept.id} value={dept.name}>{dept.name}</SelectItem>))}
              </SelectContent>
            </Select>
            <Badge variant="secondary" className="py-2">{filteredUsers.length} usuário{filteredUsers.length !== 1 ? "s" : ""}</Badge>
          </div>
        </CardContent>
      </Card>

      {idsSelecionadosNaPagina.length > 0 && !filtroInteiroSelecionado && filteredUsers.length > idsSelecionadosNaPagina.length && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>
            Selecionados {idsSelecionadosNaPagina.length} desta página · {selectedUsers.length} no total.
          </span>
          <Button variant="link" size="sm" className="h-auto p-0" onClick={selecionarFiltroInteiro}>
            Selecionar os {filteredUsers.length} que batem com o filtro
          </Button>
        </div>
      )}

      {falhasDoLote.length > 0 && (
        <div role="alert" className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
          <p className="font-medium text-foreground">
            {falhasDoLote.length} alteração(ões) falharam — só elas seguem selecionadas.
          </p>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {falhasDoLote.slice(0, 5).map((falha) => {
              const pessoa = (profiles || []).find((p) => p.id === falha.id);
              return (
                <li key={falha.id}>
                  {pessoa?.display_name || pessoa?.email || falha.id}: {falha.reason}
                </li>
              );
            })}
          </ul>
          <Button variant="link" size="sm" className="mt-1 h-auto p-0" onClick={() => setFalhasDoLote([])}>
            Fechar
          </Button>
        </div>
      )}

      {selectedUsers.length > LIMITE_POR_LOTE && (
        <p role="alert" className="text-sm text-destructive">
          {selectedUsers.length} selecionados excede o limite de {LIMITE_POR_LOTE} por lote. Reduza a seleção.
        </p>
      )}

      {selectedUsers.length > 0 && (
        <BulkActionsBar
          selectedCount={selectedUsers.length}
          limite={LIMITE_POR_LOTE}
          onClear={() => setSelectedUsers([])}
          onBulkAssignRole={() => setBulkRoleDialog(true)}
          onBulkAssignDept={() => setBulkDeptDialog(true)}
          onBulkRemoveRole={(role) => setBulkRemoveRoleConfirm(role)}
          onBulkRemoveDepts={() => setBulkRemoveDeptsConfirm(true)}
          isPendingAssignRole={bulkAssignRole.isPending}
          isPendingAssignDept={bulkAssignDepartment.isPending}
          isPendingRemoveRole={bulkRemoveRole.isPending}
          isPendingRemoveDepts={bulkRemoveFromDepartments.isPending}
        />
      )}

      <Card className="border-border/50">
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center gap-2"><Users className="w-5 h-5" />Usuários</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="grid grid-cols-12 gap-4 p-4 border-b border-border bg-muted/30 text-sm font-medium text-muted-foreground">
            <div className="col-span-1 flex items-center">
              <Checkbox
                checked={paginaTodaSelecionada ? true : paginaParcial ? "indeterminate" : false}
                onCheckedChange={handleSelectAll}
                aria-label="Selecionar página"
              />
            </div>
            <div className="col-span-3">Usuário</div>
            <div className="col-span-2">Perfis de acesso</div>
            <div className="col-span-2">Departamentos</div>
            <div className="col-span-2">Stats</div>
            <div className="col-span-2 text-right">Ações</div>
          </div>
          <AnimatePresence mode="popLayout">
            {paginatedUsers.map((user, index) => {
              const userToRow = {
                id: user.id,
                display_name: user.display_name,
                email: user.email || "",
                avatar_url: user.avatar_url,
                level: user.level,
                streak: user.streak || 0,
                coins: user.coins
              };
              return (
                <UserRow
                  key={user.id}
                  user={userToRow}
                  index={index}
                  isSelected={selectedUsers.includes(user.id)}
                  onSelect={handleSelectUser}
                  userRoles={userRolesMap.get(user.id) || []}
                  userDepts={userDeptMap.get(user.id) || []}
                  onAssignRole={(id) => { setRoleDialogUser(id); setSelectedRole("employee"); }}
                  onAssignDept={(id) => { setDeptDialogUser(id); setSelectedDept(""); }}
                  onRemoveRole={(userId, role) => setRemoveRoleConfirm({ userId, role })}
                  onRemoveDeptMember={handleRemoveDepartmentMember}
                  removingDeptMemberId={removingDeptMemberId}
                />
              );
            })}
          </AnimatePresence>
          {paginatedUsers.length === 0 && (
            hasActiveFilters ? (
              <EmptyState
                variant="no-results"
                title="Nenhum colaborador com esses filtros"
                description="Ajuste a busca, o perfil ou o departamento para ver mais pessoas."
                action={{ label: "Limpar filtros", onClick: handleClearFilters }}
              />
            ) : (
              <EmptyState
                icon={Users}
                title="Nenhum colaborador ainda"
                description="Os colaboradores aparecem aqui assim que fizerem o primeiro acesso."
              />
            )
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Página {currentPage} de {totalPages}</p>
          <Pagination className="mx-0 w-auto justify-end">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  aria-disabled={currentPage === 1}
                  className={currentPage === 1 ? "pointer-events-none opacity-50" : undefined}
                  onClick={(e) => { e.preventDefault(); setCurrentPage((p) => Math.max(1, p - 1)); }}
                />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext
                  href="#"
                  aria-disabled={currentPage === totalPages}
                  className={currentPage === totalPages ? "pointer-events-none opacity-50" : undefined}
                  onClick={(e) => { e.preventDefault(); setCurrentPage((p) => Math.min(totalPages, p + 1)); }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}

      <AssignRoleDialog open={!!roleDialogUser} onClose={() => setRoleDialogUser(null)} selectedRole={selectedRole} onRoleChange={setSelectedRole} onAssign={handleAssignRole} isPending={assignRole.isPending} />
      <AssignDeptDialog open={!!deptDialogUser} onClose={() => setDeptDialogUser(null)} selectedDept={selectedDept} onDeptChange={setSelectedDept} departments={departments || []} onAssign={handleAssignDepartment} isPending={assignDepartment.isPending} />
      <RemoveRoleConfirm open={!!removeRoleConfirm} onClose={() => setRemoveRoleConfirm(null)} role={removeRoleConfirm?.role || null} onConfirm={handleRemoveRole} />
      <BulkAssignRoleDialog open={bulkRoleDialog} onClose={() => setBulkRoleDialog(false)} selectedCount={selectedUsers.length} role={bulkRole} onRoleChange={setBulkRole} onAssign={async () => { try { const result = await bulkAssignRole.mutateAsync({ userIds: selectedUsers, role: bulkRole }); setBulkRoleDialog(false); relatarLote(result, "Perfil de acesso atribuído"); } catch { toast.error("Não foi possível atribuir os perfis de acesso"); } }} isPending={bulkAssignRole.isPending} />
      <BulkAssignDeptDialog open={bulkDeptDialog} onClose={() => setBulkDeptDialog(false)} selectedCount={selectedUsers.length} dept={bulkDept} onDeptChange={setBulkDept} departments={departments || []} onAssign={async () => { try { const result = await bulkAssignDepartment.mutateAsync({ userIds: selectedUsers, departmentId: bulkDept }); setBulkDeptDialog(false); setBulkDept(""); relatarLote(result, "Adicionados ao departamento"); } catch { toast.error("Erro ao adicionar ao departamento"); } }} isPending={bulkAssignDepartment.isPending} />
      <BulkRemoveRoleConfirm open={!!bulkRemoveRoleConfirm} onClose={() => setBulkRemoveRoleConfirm(null)} role={bulkRemoveRoleConfirm} selectedCount={selectedUsers.length} onConfirm={async () => { if (!bulkRemoveRoleConfirm) return; try { const result = await bulkRemoveRole.mutateAsync({ userIds: selectedUsers, role: bulkRemoveRoleConfirm }); setBulkRemoveRoleConfirm(null); relatarLote(result, "Perfil de acesso removido"); } catch { toast.error("Não foi possível remover os perfis de acesso"); } }} />
      <BulkRemoveDeptsConfirm open={bulkRemoveDeptsConfirm} onClose={setBulkRemoveDeptsConfirm} selectedCount={selectedUsers.length} onConfirm={async () => { try { const result = await bulkRemoveFromDepartments.mutateAsync(selectedUsers); setBulkRemoveDeptsConfirm(false); relatarLote(result, "Removidos dos departamentos"); } catch { toast.error("Erro ao remover dos departamentos"); } }} />
    </div>
  );
}
