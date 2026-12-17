-- Fechamento semanal do ciclo de ligas: quem sobe e quem desce.
--
-- Medido em producao (projeto eidsaqymojyuhprobfpn) em 2026-12-09:
--   * public.user_leagues: 2 linhas, 0 com weekly_xp > 0;
--   * public.league_history: 2 linhas, todas `initial` - nunca houve
--     `promotion` nem `demotion`;
--   * public.leagues: 6 tiers, promotion_slots de 15 (Bronze) a 0 (Mestre) e
--     demotion_slots de 0 (Bronze) a 5 (Mestre);
--   * cron.job: nenhum job de liga.
--
-- Ou seja: `promotion_slots` e `demotion_slots` sao editaveis em /admin/ligas,
-- aparecem em /ligas, e NENHUM codigo os aplica. Ninguem sobe, ninguem desce,
-- `promoted_at`/`demoted_at` nunca sao preenchidos, `rank_in_league` nunca e'
-- escrito e o historico so tem o cadastro inicial. O usuario fica no tier de
-- entrada para sempre.
--
-- Este arquivo faz duas coisas (idempotente, reaplicavel):
--   1) `public.fechar_ciclo_ligas(p_week)`: por liga, ranqueia igual ao front
--      (weekly_xp DESC, created_at ASC, user_id ASC), promove os
--      `promotion_slots` primeiros, rebaixa os `demotion_slots` ultimos, grava
--      `league_history` (`promotion`/`demotion`), preenche promoted_at /
--      demoted_at / rank_in_league (posicao final do ciclo) e zera `weekly_xp`.
--   2) job pg_cron `liga-fechamento-semanal` (segunda 07:00 UTC = 04:00 BRT,
--      antes do expediente). `cron.schedule` faz upsert por nome, entao
--      reaplicar nao duplica job.
--
-- Regras:
--   * o ciclo fechado e' sempre a semana ANTERIOR (segunda a domingo, fuso
--     America/Sao_Paulo), que e' o `week_start` que addWeeklyXP grava;
--   * promove quem esta entre os `promotion_slots` primeiros, tem XP > 0 no
--     ciclo e atinge o `min_xp_weekly` da liga de DESTINO - e' o limiar de
--     entrada dela, a mesma meta que `src/lib/ligaBarra.ts` mostra na barra;
--   * rebaixa quem esta entre os `demotion_slots` ultimos, desde que nao tenha
--     sido promovido na mesma virada, exista liga abaixo e a liga tenha mais
--     gente que vagas de rebaixamento (senao duas pessoas numa liga com dez
--     vagas desceriam todos);
--   * Bronze nao rebaixa e Mestre nao promove: os dois casos caem nas
--     condicoes (`demotion_slots = 0`, sem liga acima), sem excecao no codigo;
--   * idempotencia: depois de fechar, `week_start` passa a ser a semana
--     corrente; rodar de novo no mesmo dia nao encontra mais nenhuma linha com
--     `week_start` anterior ao ciclo fechado. Nao apaga nada.

CREATE OR REPLACE FUNCTION public.fechar_ciclo_ligas(
  p_week date DEFAULT NULL
)
RETURNS TABLE (promovidos integer, rebaixados integer, semana date)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
$function$;

COMMENT ON FUNCTION public.fechar_ciclo_ligas(date) IS
  'Fecha o ciclo semanal de ligas: aplica promotion_slots/demotion_slots, grava league_history, preenche promoted_at/demoted_at/rank_in_league e zera weekly_xp. Idempotente por week_start. Job cron liga-fechamento-semanal.';

REVOKE ALL ON FUNCTION public.fechar_ciclo_ligas(date) FROM PUBLIC, anon, authenticated;

SELECT cron.schedule('liga-fechamento-semanal', '0 7 * * 1',
                     $$SELECT public.fechar_ciclo_ligas();$$);
