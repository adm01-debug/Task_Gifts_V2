-- -----------------------------------------------------------------------------
-- Ranking departamental por periodo
--
-- A tabela public.department_rankings existe desde 20251213 (rank_position,
-- metrics, UNIQUE por periodo) mas nasceu SEM escritor: nenhuma funcao, cron ou
-- edge function jamais gravou uma linha. Os hooks useDepartmentRankings /
-- useAllRankings liam uma tabela permanentemente vazia, e o painel do dashboard
-- mostrava um ranking "acumulado" derivado de profiles, no qual o seletor de
-- departamento e o alternador semanal/mensal nao mudavam nada.
--
-- Esta funcao calcula o ranking na leitura, a partir do extrato real de XP
-- (public.economy_grants) dentro da semana/mes corrente, por equipe
-- (public.team_members). Sem escrita, sem cron: os numeros nunca ficam presos a
-- um snapshot desatualizado.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_department_rankings(
  p_department_id UUID DEFAULT NULL,
  p_period_type TEXT DEFAULT 'weekly'
)
RETURNS TABLE (
  user_id UUID,
  department_id UUID,
  period_start DATE,
  period_end DATE,
  total_score INTEGER,
  rank_position INTEGER,
  metrics JSONB
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hoje DATE;
  v_inicio DATE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Ranking exige usuario autenticado' USING ERRCODE = '42501';
  END IF;

  IF p_period_type NOT IN ('weekly', 'monthly') THEN
    RAISE EXCEPTION 'Periodo invalido: %', p_period_type USING ERRCODE = '22023';
  END IF;

  v_hoje := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_inicio := CASE p_period_type
    WHEN 'monthly' THEN date_trunc('month', v_hoje)::date
    ELSE v_hoje - (EXTRACT(ISODOW FROM v_hoje)::int - 1)
  END;

  RETURN QUERY
  WITH membros AS (
    SELECT DISTINCT tm.department_id, tm.user_id
    FROM public.team_members tm
    WHERE p_department_id IS NULL OR tm.department_id = p_department_id
  ),
  pontos AS (
    SELECT m.department_id,
           m.user_id,
           COALESCE(SUM(g.amount), 0)::int AS xp_periodo
    FROM membros m
    LEFT JOIN public.economy_grants g
      ON g.user_id = m.user_id
     AND g.credit = 'xp'
     AND (g.created_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN v_inicio AND v_hoje
    GROUP BY m.department_id, m.user_id
  )
  SELECT p.user_id,
         p.department_id,
         v_inicio,
         v_hoje,
         p.xp_periodo,
         row_number() OVER (PARTITION BY p.department_id ORDER BY p.xp_periodo DESC, p.user_id),
         jsonb_build_object('xp', p.xp_periodo)
  FROM pontos p
  WHERE p.xp_periodo > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.get_department_rankings(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_department_rankings(UUID, TEXT) TO authenticated;
