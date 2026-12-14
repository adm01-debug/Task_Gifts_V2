CREATE OR REPLACE FUNCTION public.activate_power_up(_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user  uuid := auth.uid();
  v_pu    public.power_ups;
  v_ativo public.user_power_ups;
  v_coins integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'sessao ausente' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_pu
    FROM public.power_ups pu
   WHERE pu.slug = _slug AND pu.is_active;

  IF v_pu.id IS NULL THEN
    RAISE EXCEPTION 'power-up indisponivel' USING ERRCODE = '22023';
  END IF;

  -- Serializa as ativacoes do mesmo usuario dentro da transacao.
  PERFORM pg_advisory_xact_lock(hashtext('power_up:' || v_user::text));

  SELECT * INTO v_ativo
    FROM public.user_power_ups up
   WHERE up.user_id = v_user AND up.expires_at > now()
   ORDER BY up.expires_at DESC
   LIMIT 1;

  IF v_ativo.id IS NOT NULL THEN
    RAISE EXCEPTION 'ja existe power-up ativo'
      USING ERRCODE = '22023', HINT = 'aguarde o power-up atual expirar';
  END IF;

  UPDATE public.profiles AS pr
     SET coins = pr.coins - v_pu.cost_coins
   WHERE pr.id = v_user AND pr.coins >= v_pu.cost_coins
   RETURNING pr.coins INTO v_coins;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'moedas insuficientes' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.user_power_ups (user_id, power_up_id, multiplier, cost_coins, expires_at)
  VALUES (v_user, v_pu.id, v_pu.multiplier, v_pu.cost_coins,
          now() + make_interval(mins => v_pu.duration_minutes))
  RETURNING * INTO v_ativo;

  RETURN jsonb_build_object(
    'power_up',   to_jsonb(v_pu),
    'activated_at', v_ativo.activated_at,
    'expires_at',   v_ativo.expires_at,
    'multiplier',   v_ativo.multiplier,
    'coins',        v_coins
  );
END;
$function$
