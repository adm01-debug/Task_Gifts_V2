CREATE OR REPLACE FUNCTION public.pulse_mantem_anonimato()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF OLD.is_anonymous AND NOT NEW.is_anonymous
     AND EXISTS (SELECT 1 FROM public.pulse_responses r WHERE r.survey_id = OLD.id) THEN
    RAISE EXCEPTION 'Esta pesquisa já tem respostas anônimas e não pode virar identificada'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$
