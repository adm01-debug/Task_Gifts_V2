CREATE OR REPLACE FUNCTION public.direct_duels_guarda_cliente()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.challenger_id is distinct from v_uid then
      raise exception 'so o proprio usuario desafia' using errcode = '42501';
    end if;
    if new.opponent_id is null or new.opponent_id = new.challenger_id then
      raise exception 'oponente invalido' using errcode = '22023';
    end if;
    if new.duration_hours is null or new.duration_hours not between 1 and 168 then
      raise exception 'duracao do duelo fora de 1 a 168 horas' using errcode = '22023';
    end if;
    -- Mesmos valores dos defaults da tabela: o prêmio não vem do cliente.
    new.status := 'pending';
    new.winner_id := null;
    new.xp_reward := 150;
    new.coin_reward := 75;
    new.challenger_xp_gained := 0;
    new.opponent_xp_gained := 0;
    new.starts_at := null;
    new.ends_at := null;
    select coalesce(pp.xp, 0) into new.challenger_xp_start
      from public.profiles_public pp where pp.id = new.challenger_id;
    select coalesce(pp.xp, 0) into new.opponent_xp_start
      from public.profiles_public pp where pp.id = new.opponent_id;
    new.challenger_xp_start := coalesce(new.challenger_xp_start, 0);
    new.opponent_xp_start := coalesce(new.opponent_xp_start, 0);
    return new;
  end if;

  -- UPDATE: participantes, prêmio, vencedor e duração não mudam pelo app.
  new.id := old.id;
  new.challenger_id := old.challenger_id;
  new.opponent_id := old.opponent_id;
  new.xp_reward := old.xp_reward;
  new.coin_reward := old.coin_reward;
  new.winner_id := old.winner_id;
  new.duration_hours := old.duration_hours;
  new.created_at := old.created_at;

  if new.status is distinct from old.status then
    if old.status = 'pending' and new.status = 'active' then
      if v_uid is distinct from old.opponent_id then
        raise exception 'so o oponente aceita o duelo' using errcode = '42501';
      end if;
      new.starts_at := now();
      new.ends_at := now() + make_interval(hours => old.duration_hours);
      select coalesce(pp.xp, 0) into new.challenger_xp_start
        from public.profiles_public pp where pp.id = old.challenger_id;
      select coalesce(pp.xp, 0) into new.opponent_xp_start
        from public.profiles_public pp where pp.id = old.opponent_id;
      new.challenger_xp_start := coalesce(new.challenger_xp_start, 0);
      new.opponent_xp_start := coalesce(new.opponent_xp_start, 0);
      new.challenger_xp_gained := 0;
      new.opponent_xp_gained := 0;
      return new;
    elsif old.status = 'pending' and new.status in ('declined', 'cancelled') then
      null;
    elsif old.status in ('declined', 'cancelled') and new.status = 'pending' then
      null;
    else
      raise exception 'mudanca de status % -> % so pelo servidor', old.status, new.status
        using errcode = '42501';
    end if;
  end if;

  new.challenger_xp_start := old.challenger_xp_start;
  new.opponent_xp_start := old.opponent_xp_start;
  new.starts_at := old.starts_at;
  new.ends_at := old.ends_at;
  return new;
end $function$
