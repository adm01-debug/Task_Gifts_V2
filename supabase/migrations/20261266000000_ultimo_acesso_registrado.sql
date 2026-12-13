-- 20261266000000 — Último acesso do usuário gravado no servidor.
--
-- Causa: `profiles.last_access_at` existe desde a migration 20260711192652 e é
-- lida por três telas — `ManagerDashboard.tsx:84`, `PersonalStats.tsx:96` e
-- `manager/ManagerComponents.tsx:178` — mas NENHUMA camada escreve nela:
-- medido em produção, 0 de 8 perfis têm valor. Resultado: a UI de "último
-- acesso" mostra vazio para todo mundo e o KPI de adesão do relatório de
-- engajamento não tinha fonte real (contava linhas de ponto, somando a mesma
-- pessoa uma vez por dia).
--
-- Correção: RPC autenticada que grava `now()` do SERVIDOR (o cliente não
-- escolhe a data) e só reescreve depois de 5 minutos, para não gerar um UPDATE
-- por navegação. Um UPDATE direto em `profiles` já é permitido pela policy
-- `Users can update own profile`, mas aí a data viria do relógio do aparelho.

CREATE OR REPLACE FUNCTION public.registrar_meu_acesso()
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_ultimo TIMESTAMPTZ;
BEGIN
    IF v_uid IS NULL THEN
        RETURN NULL;
    END IF;

    UPDATE public.profiles
       SET last_access_at = now()
     WHERE id = v_uid
       AND (last_access_at IS NULL
            OR last_access_at < now() - INTERVAL '5 minutes')
    RETURNING last_access_at INTO v_ultimo;

    -- Dentro da janela de 5 min o UPDATE não toca a linha: devolve o valor
    -- vigente para a tela continuar exibindo a data correta.
    IF v_ultimo IS NULL THEN
        SELECT last_access_at INTO v_ultimo FROM public.profiles WHERE id = v_uid;
    END IF;

    RETURN v_ultimo;
END;
$$;

COMMENT ON FUNCTION public.registrar_meu_acesso() IS
    'Grava profiles.last_access_at = now() do servidor para a sessão atual, no '
    'máximo uma vez a cada 5 minutos. Alimenta "último acesso" no painel do '
    'gestor e o KPI de adesão do relatório de engajamento.';

-- ALTER DEFAULT PRIVILEGES concede EXECUTE a anon em toda função nova, então o
-- REVOKE precisa ser explícito (verificado: `anon` recebia EXECUTE antes).
REVOKE EXECUTE ON FUNCTION public.registrar_meu_acesso() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_meu_acesso() TO authenticated;

-- Backfill: `auth.users.last_sign_in_at` é a única fonte histórica confiável.
UPDATE public.profiles p
   SET last_access_at = u.last_sign_in_at
  FROM auth.users u
 WHERE u.id = p.id
   AND p.last_access_at IS NULL
   AND u.last_sign_in_at IS NOT NULL;

INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
VALUES ('20261266000000', 'ultimo_acesso_registrado', ARRAY[]::text[])
ON CONFLICT (version) DO NOTHING;
