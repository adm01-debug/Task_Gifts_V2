import { supabase } from "@/integrations/supabase/client";
import { logger } from "./loggingService";
import type { AppRole } from "@/hooks/useRBAC";

export interface Permission {
  id: string;
  key: string;
  name: string;
  description: string | null;
  module: string;
  category: string | null;
  is_system: boolean;
}

export interface Role {
  id: string;
  key: string;
  name: string;
  description: string | null;
  level: number;
  is_system: boolean;
}

export interface RolePermission {
  role_id: string;
  permission_id: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export interface UserRoleWithProfile extends UserRole {
  profiles: {
    display_name: string | null;
    email: string | null;
  } | null;
}

export const rbacService = {
  // ===== ADMIN LISTINGS =====

  async getUsersWithRoles(): Promise<Array<{
    id: string;
    display_name: string | null;
    email: string | null;
    user_roles: Array<{ id: string; role: AppRole; created_at: string }>;
  }>> {
    try {
      // `user_roles.user_id` referencia `auth.users`, nao `profiles`: o embed
      // `user_roles (...)` responde PGRST200 e a lista voltava vazia. Duas
      // consultas + merge, mesmo padrao de `getAllUserRoles`.
      const { data: profiles, error } = await supabase
        .from("profiles")
              .select("id, display_name")
        .order("display_name");
      if (error) throw error;

            // E-mail saiu do SELECT de `profiles` (LGPD): o diretorio de gestao vem
            // da RPC admin_profile_directory, que exige admin/gestor.
            const { data: directory } = await supabase.rpc("admin_profile_directory");
            const emailById = new Map((directory ?? []).map((entry) => [entry.id, entry.email]));

      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("id, user_id, role, created_at");
      if (rolesError) throw rolesError;

      const rolesByUser = new Map<string, Array<{ id: string; role: AppRole; created_at: string }>>();
      for (const role of roles ?? []) {
        const list = rolesByUser.get(role.user_id) ?? [];
        list.push({ id: role.id, role: role.role as AppRole, created_at: role.created_at });
        rolesByUser.set(role.user_id, list);
      }

      return (profiles ?? []).map((profile) => ({
        id: profile.id,
        display_name: profile.display_name,
        email: emailById.get(profile.id) ?? null,
        user_roles: rolesByUser.get(profile.id) ?? [],
      }));
    } catch (error) {
      logger.apiError("getUsersWithRoles", error, "RBACService");
      return [];
    }
  },

  // ===== PERMISSIONS =====
  
  async getPermissions(): Promise<Permission[]> {
    try {
      const { data, error } = await supabase
        .from("permissions")
        .select("*")
        .order("module", { ascending: true })
        .order("name", { ascending: true });

      if (error) throw error;
      return (data ?? []) as Permission[];
    } catch (error) {
      logger.apiError("getPermissions", error, "RBACService");
      return [];
    }
  },

  async getPermissionsByModule(module: string): Promise<Permission[]> {
    const { data, error } = await supabase
      .from("permissions")
      .select("*")
      .eq("module", module)
      .order("name", { ascending: true });

    if (error) throw error;
    return (data ?? []) as Permission[];
  },

  async createPermission(permission: Omit<Permission, "id">): Promise<Permission> {
    const { data, error } = await supabase
      .from("permissions")
      .insert(permission)
      .select()
      .single();

    if (error) throw error;
    return data as Permission;
  },

  async updatePermission(id: string, updates: Partial<Permission>): Promise<Permission> {
    const { data, error } = await supabase
      .from("permissions")
      .update(updates)
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Permissão não encontrada ou sem permissão para alterar.");
    return data as Permission;
  },

  async deletePermission(id: string): Promise<void> {
    const { error } = await supabase
      .from("permissions")
      .delete()
      .eq("id", id);

    if (error) throw error;
  },

  // ===== ROLES =====
  
  async getRoles(): Promise<Role[]> {
    const { data, error } = await supabase
      .from("roles")
      .select("*")
      .order("level", { ascending: false });

    if (error) throw error;
    return (data ?? []) as Role[];
  },

  async getRoleByKey(key: string): Promise<Role | null> {
    const { data, error } = await supabase
      .from("roles")
      .select("*")
      .eq("key", key)
      .maybeSingle();

    if (error) throw error;
    return data as Role | null;
  },

  async createRole(role: Omit<Role, "id">): Promise<Role> {
    const { data, error } = await supabase
      .from("roles")
      .insert(role)
      .select()
      .single();

    if (error) throw error;
    return data as Role;
  },

  async updateRole(id: string, updates: Partial<Role>): Promise<Role> {
    const { data, error } = await supabase
      .from("roles")
      .update(updates)
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Papel não encontrado ou sem permissão para alterar.");
    return data as Role;
  },

  async deleteRole(id: string): Promise<void> {
    const { error } = await supabase
      .from("roles")
      .delete()
      .eq("id", id);

    if (error) throw error;
  },

  // ===== ROLE PERMISSIONS =====
  
  async getRolePermissions(roleId: string): Promise<Permission[]> {
    const { data, error } = await supabase
      .from("role_permissions")
      .select(`
        permission_id,
        permissions:permission_id (*)
      `)
      .eq("role_id", roleId);

    if (error) throw error;
     type RolePermissionRow = { permissions: Permission | Permission[] | null };
     return (data || []).flatMap((rp) => {
       const p = (rp as RolePermissionRow).permissions;
       if (!p) return [];
       return Array.isArray(p) ? p : [p];
     });
  },

  /**
   * Matriz completa role x permissao em UMA consulta (a tela de matriz fazia
   * `getRolePermissions` dentro de um `for` — uma request por papel).
   */
  async getRolePermissionsMatrix(): Promise<Record<string, Set<string>>> {
    const { data, error } = await supabase
      .from("role_permissions")
      .select("role_id, permission_id");

    if (error) throw error;
    const matrix: Record<string, Set<string>> = {};
    for (const row of (data ?? []) as { role_id: string; permission_id: string }[]) {
      (matrix[row.role_id] ??= new Set<string>()).add(row.permission_id);
    }
    return matrix;
  },

  async assignPermissionToRole(roleId: string, permissionId: string): Promise<void> {
    const { error } = await supabase
      .from("role_permissions")
      .insert({ role_id: roleId, permission_id: permissionId });

    if (error) throw error;
  },

  async removePermissionFromRole(roleId: string, permissionId: string): Promise<void> {
    const { error } = await supabase
      .from("role_permissions")
      .delete()
      .eq("role_id", roleId)
      .eq("permission_id", permissionId);

    if (error) throw error;
  },

  async setRolePermissions(roleId: string, permissionIds: string[]): Promise<void> {
    // RPC atômica: DELETE + INSERT dentro de uma transação SQL.
    // Antes era um par DELETE/INSERT separado — se o INSERT falhasse, o papel
    // ficava sem permissão alguma (janela entre as duas operações).
    const { error } = await supabase.rpc("rbac_set_role_permissions", {
      p_role_id: roleId,
      p_permission_ids: permissionIds,
    });
    if (error) throw error;
  },

  // ===== USER ROLES =====
  
  async getUserRoles(userId: string): Promise<UserRole[]> {
    const { data, error } = await supabase
      .from("user_roles")
      .select("*")
      .eq("user_id", userId);

    if (error) throw error;
    return (data ?? []) as UserRole[];
  },

  async getAllUserRoles(): Promise<UserRoleWithProfile[]> {
    // Get user roles first
    const { data: userRoles, error: rolesError } = await supabase
      .from("user_roles")
      .select("*");

    if (rolesError) throw rolesError;

    // Get profile data separately
    const userIds = [...new Set(userRoles?.map(r => r.user_id) || [])];
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", userIds);

    if (profilesError) throw profilesError;

    // `email` saiu do SELECT de `profiles` (LGPD): vem do diretório de gestão.
    const { data: directory } = await supabase.rpc("admin_profile_directory");
    const emailById = new Map((directory ?? []).map((entry) => [entry.id, entry.email]));

    // Map profiles to roles
    const profileMap = new Map(
      (profiles ?? []).map((p) => [p.id, { id: p.id, display_name: p.display_name, email: emailById.get(p.id) ?? null }]),
    );
    
    return (userRoles || []).map(role => ({
      ...role,
      profiles: profileMap.get(role.user_id) || null,
    })) as UserRoleWithProfile[];
  },

  async assignRoleToUser(userId: string, role: AppRole): Promise<UserRole> {
    const { data, error } = await supabase
      .from("user_roles")
      .insert({ user_id: userId, role })
      .select()
      .single();

    if (error) throw error;
    return data as UserRole;
  },

  async removeRoleFromUser(userId: string, role: AppRole): Promise<void> {
    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .eq("role", role);

    if (error) throw error;
  },

  async setUserRoles(userId: string, roles: AppRole[]): Promise<void> {
    // RPC atômica: DELETE + INSERT dentro de uma transação SQL.
    // Antes era um par DELETE/INSERT separado — se o INSERT falhasse após o
    // DELETE bem-sucedido, o usuário perderia todos os papéis (janela de lockout).
    const { error } = await supabase.rpc("rbac_set_user_roles", {
      p_user_id: userId,
      p_roles: roles,
    });
    if (error) throw error;
  },

  // ===== USER PERMISSIONS (computed) =====
  
  async getUserPermissions(userId: string): Promise<string[]> {
    try {
      // Get user's roles
      const userRoles = await this.getUserRoles(userId);
      const roleKeys = userRoles.map(r => r.role);

      if (roleKeys.length === 0) return [];

      // Get role IDs from roles table
      const { data: rolesData, error: rolesError } = await supabase
        .from("roles")
        .select("id")
        .in("key", roleKeys);

      if (rolesError) throw rolesError;
      const roleIds = (rolesData || []).map(r => r.id);

      if (roleIds.length === 0) return [];

      // Get permissions for those roles
      const { data: permissionsData, error: permissionsError } = await supabase
        .from("role_permissions")
        .select(`
          permissions:permission_id (key)
        `)
        .in("role_id", roleIds);

      if (permissionsError) throw permissionsError;

      // Extract unique permission keys
      type PermRow = { permissions: { key: string } | { key: string }[] | null };
      const permissionKeys = new Set<string>();
      (permissionsData || []).forEach((rp) => {
        const perms = (rp as PermRow).permissions;
        if (!perms) return;
        const arr = Array.isArray(perms) ? perms : [perms];
        arr.forEach((p) => p?.key && permissionKeys.add(p.key));
      });

      return Array.from(permissionKeys);
    } catch (error) {
      logger.apiError("getUserPermissions", error, "RBACService");
      return [];
    }
  },

  async checkUserPermission(userId: string, permissionKey: string): Promise<boolean> {
    const permissions = await this.getUserPermissions(userId);
    return permissions.includes("admin.full") || permissions.includes(permissionKey);
  },
};
