CREATE OR REPLACE FUNCTION public.fechar_ciclo_ligas(p_week date DEFAULT NULL::date)
 RETURNS TABLE(promovidos integer, rebaixados integer, semana date)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_semana      date := COALESCE(
    p_week,
    date_trunc('week', (now() AT TIME ZONE 'America/Sao_Paulo')::date - 7)::date
  );
  v_semana_nova date := GREATEST(
    v_semana + 7,
    date_trunc('week', (now() AT TIME ZONE 'America/Sao_Paulo')::date)::date
  );
  v_pro integer := 0;
  v_dem integer := 0;
  r record;
BEGIN
  -- Cron chega aqui com auth.uid() NULL; pela interface, so' admin.
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'fechar_ciclo_ligas: apenas admin';
  END IF;

  FOR r IN
    WITH ciclo AS (
      SELECT ul.user_id,
             ul.league_id,
             ul.weekly_xp,
             l.tier,
             l.promotion_slots,
             l.demotion_slots,
             row_number() OVER (
               PARTITION BY ul.league_id
               ORDER BY ul.weekly_xp DESC, ul.created_at ASC, ul.user_id ASC
             ) AS posicao,
             count(*) OVER (PARTITION BY ul.league_id) AS total
        FROM public.user_leagues ul
        JOIN public.leagues l ON l.id = ul.league_id
       WHERE ul.week_start <= v_semana
    )
    SELECT c.*,
           proximo.id            AS proximo_id,
           proximo.min_xp_weekly AS proximo_min_xp,
           anterior.id           AS anterior_id
      FROM ciclo c
      LEFT JOIN public.leagues proximo  ON proximo.tier  = c.tier + 1
      LEFT JOIN public.leagues anterior ON anterior.tier = c.tier - 1
  LOOP
    IF r.posicao <= r.promotion_slots
       AND r.proximo_id IS NOT NULL
       AND r.weekly_xp > 0
       AND r.weekly_xp >= COALESCE(r.proximo_min_xp, 0) THEN
      UPDATE public.user_leagues
         SET league_id       = r.proximo_id,
             weekly_xp       = 0,
             week_start      = v_semana_nova,
             rank_in_league  = r.posicao,
             promoted_at     = now(),
             demoted_at      = NULL
       WHERE user_id = r.user_id;

      INSERT INTO public.league_history
        (user_id, from_league_id, to_league_id, change_type, weekly_xp, week_date)
      VALUES
        (r.user_id, r.league_id, r.proximo_id, 'promotion', r.weekly_xp, v_semana);

      v_pro := v_pro + 1;

    ELSIF r.demotion_slots > 0
          AND r.anterior_id IS NOT NULL
          AND r.total > r.demotion_slots
          AND r.posicao > r.total - r.demotion_slots THEN
      UPDATE public.user_leagues
         SET league_id       = r.anterior_id,
             weekly_xp       = 0,
             week_start      = v_semana_nova,
             rank_in_league  = r.posicao,
             demoted_at      = now(),
             promoted_at     = NULL
       WHERE user_id = r.user_id;

      INSERT INTO public.league_history
        (user_id, from_league_id, to_league_id, change_type, weekly_xp, week_date)
      VALUES
        (r.user_id, r.league_id, r.anterior_id, 'demotion', r.weekly_xp, v_semana);

      v_dem := v_dem + 1;

    ELSE
      -- Meio de tabela: so' fecha o ciclo e reinicia o contador.
      UPDATE public.user_leagues
         SET weekly_xp      = 0,
             week_start     = v_semana_nova,
             rank_in_league = r.posicao
       WHERE user_id = r.user_id;
    END IF;
  END LOOP;

  promovidos := v_pro;
  rebaixados := v_dem;
  semana     := v_semana;
  RETURN NEXT;
END;
$function$
