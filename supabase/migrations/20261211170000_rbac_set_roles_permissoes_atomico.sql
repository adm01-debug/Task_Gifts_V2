-- Migration: rbac_set_user_roles e rbac_set_role_permissions com transação atômica
--
-- Problema: rbacService.ts:332-352 e :245-265 fazem DELETE seguido de INSERT
-- em operações separadas (sem transação). Se o INSERT falhar (ex.: falha de rede
-- ou violação de constraint), o usuário fica sem papel/permissão alguma — janela
-- de lockout.
--
-- Solução: duas funções SECURITY DEFINER que rodam o par DELETE+INSERT dentro do
-- mesmo bloco PL/pgSQL, garantindo atomicidade. Autorização no servidor evita que
-- qualquer cliente (autenticado mas não admin) chame diretamente.

-- ──────────────────────────────────────────────────────────────────────────────
-- 1. rbac_set_user_roles
-- ──────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.rbac_set_user_roles(
  p_user_id UUID,
  p_roles   public.app_role[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Apenas administradores podem alterar papéis.
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Permissão negada: apenas administradores podem alterar papéis de usuário.'
      USING ERRCODE = '42501';
  END IF;

  -- Atomicamente: remove todos os papéis e reinsere os novos.
  DELETE FROM public.user_roles WHERE user_id = p_user_id;

  IF array_length(p_roles, 1) IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    SELECT p_user_id, r
    FROM unnest(p_roles) AS r;
  END IF;
END;
$$;

-- Revoga execução pública e concede só a usuários autenticados
-- (a checagem interna de papel admin é a guarda real).
REVOKE ALL ON FUNCTION public.rbac_set_user_roles(UUID, public.app_role[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rbac_set_user_roles(UUID, public.app_role[]) TO authenticated;
REVOKE ALL ON FUNCTION public.rbac_set_user_roles(UUID, public.app_role[]) FROM anon;

-- ──────────────────────────────────────────────────────────────────────────────
-- 2. rbac_set_role_permissions
-- ──────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.rbac_set_role_permissions(
  p_role_id        UUID,
  p_permission_ids UUID[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Apenas administradores podem alterar permissões de papel.
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Permissão negada: apenas administradores podem alterar permissões de papel.'
      USING ERRCODE = '42501';
  END IF;

  -- Atomicamente: remove todas as permissões e reinsere as novas.
  DELETE FROM public.role_permissions WHERE role_id = p_role_id;

  IF array_length(p_permission_ids, 1) IS NOT NULL THEN
    INSERT INTO public.role_permissions (role_id, permission_id)
    SELECT p_role_id, pid
    FROM unnest(p_permission_ids) AS pid;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.rbac_set_role_permissions(UUID, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rbac_set_role_permissions(UUID, UUID[]) TO authenticated;
REVOKE ALL ON FUNCTION public.rbac_set_role_permissions(UUID, UUID[]) FROM anon;
-- ──────────────────────────────────────────────────────────────────────────────
-- Aplicacao em producao (2026-12-12): HTTP 201 via Management API.
-- Medido em pg_proc.proacl: rbac_set_user_roles e rbac_set_role_permissions
-- ficaram com postgres, authenticated e service_role. O Supabase concede anon
-- por ALTER DEFAULT PRIVILEGES, por isso o REVOKE explicito de anon acima.
-- ──────────────────────────────────────────────────────────────────────────────
