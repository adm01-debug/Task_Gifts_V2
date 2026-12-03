CREATE OR REPLACE FUNCTION public.attendance_check_out()
 RETURNS attendance_records
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_registro public.attendance_records;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sessao obrigatoria' USING ERRCODE = '28000';
  END IF;

  UPDATE public.attendance_records r
     SET check_out = now()
   WHERE r.id = (
           SELECT i.id
             FROM public.attendance_records i
            WHERE i.user_id = v_uid
              AND (i.check_in AT TIME ZONE 'America/Sao_Paulo')::date = v_hoje
              AND i.check_out IS NULL
            ORDER BY i.check_in DESC
            LIMIT 1)
  RETURNING * INTO v_registro;

  RETURN v_registro;
END;
$function$
