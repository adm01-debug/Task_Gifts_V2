CREATE OR REPLACE FUNCTION public.claim_seasonal_reward(p_challenge_id uuid)
 RETURNS TABLE(challenge_id uuid, xp integer, level integer, coins integer, already boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user UUID;
  v_xp INTEGER;
  v_level INTEGER;
  v_coins INTEGER;
  v_already BOOLEAN;
BEGIN
  UPDATE public.user_seasonal_progress usp
     SET claimed = TRUE,
         completed_at = COALESCE(usp.completed_at, now()),
         updated_at = now()
   WHERE usp.challenge_id = p_challenge_id
     AND usp.user_id = auth.uid()
   RETURNING usp.user_id INTO v_user;

  IF v_user IS NULL THEN
    RAISE EXCEPTION 'progresso do desafio nao encontrado';
  END IF;

  SELECT c.xp, c.level, c.coins, c.already
    INTO v_xp, v_level, v_coins, v_already
    FROM public.economy_credit(v_user, 'seasonal', p_challenge_id::text, 'xp') c;

  SELECT c.coins INTO v_coins
    FROM public.economy_credit(v_user, 'seasonal', p_challenge_id::text, 'coins') c;

  RETURN QUERY SELECT p_challenge_id, v_xp, v_level, COALESCE(v_coins, 0), COALESCE(v_already, FALSE);
END;
$function$
