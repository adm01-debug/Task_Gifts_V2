CREATE OR REPLACE FUNCTION public.weekly_challenges_settle_vencidos()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid;
  v_apurados integer := 0;
BEGIN
  FOR v_id IN
    SELECT wc.id
      FROM public.weekly_challenges wc
     WHERE wc.status = 'active'
       AND wc.week_end < (now() AT TIME ZONE 'America/Sao_Paulo')::date
     ORDER BY wc.week_end
  LOOP
    BEGIN
      PERFORM public.weekly_challenge_settle(v_id);
      v_apurados := v_apurados + 1;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'apuracao do duelo semanal % falhou: %', v_id, SQLERRM;
    END;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'settled', v_apurados);
END;
$function$
