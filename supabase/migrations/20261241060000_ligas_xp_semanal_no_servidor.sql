-- =============================================================================
-- XP da liga creditado so pelo servidor
-- -----------------------------------------------------------------------------
-- `leaguesService.addWeeklyXP` fazia read-modify-write no browser:
--   SELECT weekly_xp, week_start FROM user_leagues WHERE user_id = ...
--   UPDATE user_leagues SET weekly_xp = <valor lido> + xp WHERE user_id = ...
-- Nao existe policy de UPDATE em `user_leagues` (20261228140000:1333-1335 so
-- tem SELECT, ALL-para-admin e INSERT do proprio usuario) e nao existe GRANT
-- UPDATE para authenticated (a lista de grants de 20261228140000:1423-1530 nao
-- inclui user_leagues). O PostgREST devolve 0 linhas sem erro, o servico nao
-- olha o resultado e `profilesService.addXp` engole com `.catch(() => {})`.
--
-- Consequencia medida em producao (2026-12-09, projeto eidsaqymojyuhprobfpn):
-- `user_leagues` tem 2 linhas e NENHUMA com weekly_xp > 0, mesmo com usuarios
-- ganhando XP todo dia. O ranking semanal de /ligas nunca refletiu a semana e
-- `addWeeklyXP` nunca funcionou — falha silenciosa, nao ausencia de chamada.
--
-- Aqui o credito passa a ser uma funcao atomica:
--   * valida sessao, dono do credito e sinal de p_xp;
--   * credita no ciclo corrente (`week_start` = segunda da semana em
--     America/Sao_Paulo, a mesma regra de `src/lib/semanaLiga.ts`);
--   * `week_start` anterior ao ciclo zera o contador (XP de semana passada nao
--     soma no ranking desta);
--   * `week_start` nulo (linha antiga) mantem a soma simples, como antes;
--   * devolve a linha atualizada; nenhuma linha = usuario sem vinculo de liga,
--     e o chamador inicializa e tenta de novo (mesmo fluxo de hoje).
-- Idempotente: CREATE OR REPLACE + REVOKE/GRANT.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.add_league_weekly_xp(
  p_user_id uuid,
  p_xp integer
)
RETURNS TABLE (
  weekly_xp integer,
  week_start date
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_semana date := date_trunc(
    'week',
    (now() AT TIME ZONE 'America/Sao_Paulo')::date
  )::date;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'add_league_weekly_xp: sessao expirada';
  END IF;

  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'add_league_weekly_xp: p_user_id obrigatorio';
  END IF;

  IF auth.uid() <> p_user_id AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'add_league_weekly_xp: so o proprio usuario ou admin';
  END IF;

  IF p_xp IS NULL OR p_xp <= 0 THEN
    RAISE EXCEPTION 'add_league_weekly_xp: p_xp deve ser positivo';
  END IF;

  RETURN QUERY
  UPDATE public.user_leagues ul
     SET weekly_xp = CASE
           WHEN ul.week_start IS NOT NULL AND ul.week_start < v_semana THEN p_xp
           ELSE COALESCE(ul.weekly_xp, 0) + p_xp
         END,
         week_start = CASE
           WHEN ul.week_start IS NOT NULL AND ul.week_start < v_semana THEN v_semana
           ELSE ul.week_start
         END
   WHERE ul.user_id = p_user_id
  RETURNING ul.weekly_xp, ul.week_start;
END;
$$;

REVOKE ALL ON FUNCTION public.add_league_weekly_xp(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_league_weekly_xp(uuid, integer) TO authenticated;

COMMENT ON FUNCTION public.add_league_weekly_xp(uuid, integer) IS
  'Credita XP no ciclo semanal da liga de forma atomica. Substitui o read-modify-write do cliente em user_leagues, que a RLS negava em silencio.';
