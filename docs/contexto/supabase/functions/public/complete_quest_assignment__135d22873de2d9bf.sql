CREATE OR REPLACE FUNCTION public.complete_quest_assignment(p_assignment_id uuid)
 RETURNS TABLE(assignment_id uuid, quest_id uuid, user_id uuid, xp integer, level integer, coins integer, already boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user UUID;
  v_quest UUID;
  v_xp INTEGER;
  v_level INTEGER;
  v_coins INTEGER;
  v_already BOOLEAN;
BEGIN
  UPDATE public.quest_assignments qa
     SET completed_at = COALESCE(qa.completed_at, now())
   WHERE qa.id = p_assignment_id
     AND qa.user_id = auth.uid()
   RETURNING qa.user_id, qa.quest_id INTO v_user, v_quest;

  IF v_user IS NULL THEN
    RAISE EXCEPTION 'atribuicao de quest nao encontrada';
  END IF;

  SELECT c.xp, c.level, c.coins, c.already
    INTO v_xp, v_level, v_coins, v_already
    FROM public.economy_credit(v_user, 'quest', p_assignment_id::text, 'xp') c;

  SELECT c.coins INTO v_coins
    FROM public.economy_credit(v_user, 'quest', p_assignment_id::text, 'coins') c;

  RETURN QUERY SELECT p_assignment_id, v_quest, v_user, v_xp, v_level, COALESCE(v_coins, 0), COALESCE(v_already, FALSE);
END;
$function$
