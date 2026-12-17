CREATE OR REPLACE FUNCTION public.add_coins(p_user_id uuid, p_kind text, p_source_id text)
 RETURNS TABLE(id uuid, coins integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  IF auth.uid() IS DISTINCT FROM p_user_id
     AND p_kind NOT IN ('kudos', 'weekly', 'challenge') THEN
    RAISE EXCEPTION 'add_coins so credita na propria economia'
      USING HINT = 'use o evento de kudos para o remetente creditar terceiro';
  END IF;

  RETURN QUERY
    SELECT c.id, c.coins
      FROM public.economy_credit(p_user_id, p_kind, p_source_id, 'coins') c;
end;
$function$
