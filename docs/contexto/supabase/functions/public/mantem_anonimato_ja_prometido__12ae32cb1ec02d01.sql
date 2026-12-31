CREATE OR REPLACE FUNCTION public.mantem_anonimato_ja_prometido()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF NOT (OLD.is_anonymous AND NOT NEW.is_anonymous) THEN
    RETURN NEW;
  END IF;
  -- Pesquisa sem resposta ainda pode mudar; opiniao ja nasce enviada.
  IF TG_TABLE_NAME = 'enps_surveys'
     AND NOT EXISTS (SELECT 1 FROM public.enps_responses r WHERE r.survey_id = OLD.id) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'O que foi respondido como anônimo não pode virar identificado' USING ERRCODE = '42501';
END;
$function$
