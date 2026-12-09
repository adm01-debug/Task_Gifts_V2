CREATE OR REPLACE FUNCTION public.initialize_avatar_defaults()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_qtd integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;

  WITH inseridos AS (
    INSERT INTO public.user_avatar_items (user_id, item_id)
    SELECT v_user, ai.id
      FROM public.avatar_items ai
     WHERE ai.unlock_type = 'default'
    ON CONFLICT DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO v_qtd FROM inseridos;

  RETURN COALESCE(v_qtd, 0);
END;
$function$
