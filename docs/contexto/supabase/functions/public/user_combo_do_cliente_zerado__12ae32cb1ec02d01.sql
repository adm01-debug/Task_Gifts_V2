CREATE OR REPLACE FUNCTION public.user_combo_do_cliente_zerado()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.actions_count := 0;
    NEW.current_multiplier := 1.0;
    NEW.max_multiplier_reached := 1.0;
    NEW.total_bonus_xp := 0;
  END IF;
  RETURN NEW;
END;
$function$
