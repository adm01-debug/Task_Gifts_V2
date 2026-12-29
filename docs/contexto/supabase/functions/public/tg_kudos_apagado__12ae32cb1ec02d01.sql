CREATE OR REPLACE FUNCTION public.tg_kudos_apagado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_xp integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Só um id que já teve XP estornado casa aqui: elogio restaurado.
    UPDATE public.economy_grants g
       SET revoked_at = NULL, revoke_reason = NULL
     WHERE g.user_id = NEW.to_user_id
       AND g.kind = 'kudos'
       AND g.source_id = NEW.id::text
       AND g.credit = 'xp'
       AND g.revoked_at IS NOT NULL
       AND g.amount > 0
    RETURNING g.amount INTO v_xp;

    IF v_xp IS NOT NULL THEN
      UPDATE public.profiles pr SET xp = pr.xp + v_xp WHERE pr.id = NEW.to_user_id;
    END IF;

    RETURN NULL;
  END IF;

  INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount, created_at)
  VALUES (OLD.from_user_id, 'kudos_apagado', OLD.to_user_id::text || ':' || OLD.id::text, 'xp', 0, OLD.created_at)
  ON CONFLICT (user_id, kind, source_id, credit) DO NOTHING;

  -- Estorno por lançamento: `amount` fica como prova do que foi pago.
  UPDATE public.economy_grants g
     SET revoked_at = now(), revoke_reason = 'kudos_apagado'
   WHERE g.user_id = OLD.to_user_id
     AND g.kind = 'kudos'
     AND g.source_id = OLD.id::text
     AND g.credit = 'xp'
     AND g.revoked_at IS NULL
     AND g.amount > 0
  RETURNING g.amount INTO v_xp;

  IF v_xp IS NOT NULL THEN
    UPDATE public.profiles pr
       SET xp = GREATEST(0, pr.xp - v_xp)
     WHERE pr.id = OLD.to_user_id;
  END IF;

  RETURN NULL;
END;
$function$
