CREATE OR REPLACE FUNCTION public.unlock_achievement_secure(p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user    uuid := auth.uid();
  v_ach     public.achievements%ROWTYPE;
  v_cond    boolean;
  v_ja      boolean;
  v_nova    public.user_achievements%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'sessao expirada';
  END IF;

  SELECT * INTO v_ach FROM public.achievements a WHERE a.key = p_key;

  IF v_ach.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'unknown_achievement');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.user_achievements ua
     WHERE ua.user_id = v_user AND ua.achievement_id = v_ach.id
  ) THEN
    RETURN jsonb_build_object('success', false, 'alreadyUnlocked', true, 'reason', 'already_unlocked');
  END IF;

  v_cond := public.achievement_condition_met(v_user, p_key);

  IF NOT v_cond THEN
    RETURN jsonb_build_object('success', false, 'reason', 'condition_not_met');
  END IF;

  INSERT INTO public.user_achievements (user_id, achievement_id)
  VALUES (v_user, v_ach.id)
  RETURNING * INTO v_nova;

  IF COALESCE(v_ach.xp_reward, 0) > 0 THEN
    PERFORM public.add_xp(v_user, 'achiev', p_key);
  END IF;

  IF COALESCE(v_ach.coin_reward, 0) > 0 THEN
    PERFORM public.add_coins(v_user, 'achiev', p_key);
  END IF;

  INSERT INTO public.notifications (user_id, title, message, type, data)
  VALUES (
    v_user,
    '🏆 Conquista desbloqueada!',
    format('Você desbloqueou "%s"! +%s XP, +%s moedas',
           v_ach.name, COALESCE(v_ach.xp_reward, 0), COALESCE(v_ach.coin_reward, 0)),
    'achievement_unlocked',
    jsonb_build_object('achievementKey', p_key, 'achievementName', v_ach.name)
  );

  RETURN jsonb_build_object(
    'success', true,
    'achievement', to_jsonb(v_ach),
    'unlocked_at', v_nova.unlocked_at
  );
END;
$function$
