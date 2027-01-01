import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";

export type Department = Tables<"departments">;
export type DepartmentInsert = TablesInsert<"departments">;
export type DepartmentUpdate = TablesUpdate<"departments">;
export type TeamMember = Tables<"team_members">;

export interface DepartmentWithMembers extends Department {
  team_members: TeamMember[];
}

export const DEPARTAMENTO_VEM_DO_DP =
  "Departamentos são cadastrados pelo Departamento Pessoal. Fale com o DP para criar, alterar ou excluir.";

export const departmentsService = {
  async getAll(): Promise<Department[]> {
    const { data, error } = await supabase
      .from("departments")
      .select("*")
      .order("name", { ascending: true });
    
    if (error) throw error;
    return data ?? [];
  },

  async getById(id: string): Promise<Department | null> {
    const { data, error } = await supabase
      .from("departments")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async getWithMembers(id: string): Promise<DepartmentWithMembers | null> {
    const { data, error } = await supabase
      .from("departments")
      .select("*, team_members(*)")
      .eq("id", id)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  // E237: departamentos sao do Departamento Pessoal. A tela so consulta e o
  // banco recusa escrita da aplicacao (20261306090000); estas portas ficam
  // fechadas com a mesma mensagem para nao existir caminho pela metade.
  async create(_department: DepartmentInsert): Promise<Department> {
    throw new Error(DEPARTAMENTO_VEM_DO_DP);
  },

  async update(_id: string, _updates: DepartmentUpdate): Promise<Department> {
    throw new Error(DEPARTAMENTO_VEM_DO_DP);
  },

  async delete(_id: string): Promise<void> {
    throw new Error(DEPARTAMENTO_VEM_DO_DP);
  },

  // Team Members
  async getTeamMembers(departmentId: string): Promise<TeamMember[]> {
    const { data, error } = await supabase
      .from("team_members")
      .select("*")
      .eq("department_id", departmentId);
    
    if (error) throw error;
    return data ?? [];
  },

  async addTeamMember(departmentId: string, userId: string, isManager = false): Promise<TeamMember> {
    const { data, error } = await supabase
      .from("team_members")
      .insert({ 
        department_id: departmentId, 
        user_id: userId, 
        is_manager: isManager 
      })
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async removeTeamMember(memberId: string): Promise<void> {
    const { error } = await supabase
      .from("team_members")
      .delete()
      .eq("id", memberId);
    
    if (error) throw error;
  },

  async setManager(memberId: string, isManager: boolean): Promise<TeamMember> {
    const { data, error } = await supabase
      .from("team_members")
      .update({ is_manager: isManager })
      .eq("id", memberId)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },
};
