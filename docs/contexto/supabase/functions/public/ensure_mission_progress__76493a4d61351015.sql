CREATE OR REPLACE FUNCTION public.ensure_mission_progress(p_user_id uuid, p_mission_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_chamador uuid := auth.uid();
  v_missao public.department_missions;
  v_ini date;
  v_fim date;
  v_linha public.user_mission_progress;
begin
  if v_chamador is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select * into v_missao from public.department_missions m where m.id = p_mission_id;
  if v_missao.id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_mission');
  end if;

  -- Progresso de outro usuario so nas metricas em que um colega dispara o fato
  -- (kudos, quest). Fora isso, ninguem escreve progresso alheio.
  if p_user_id <> v_chamador and v_missao.metric_key not in ('kudos_given', 'kudos_received', 'quest_completed') then
    return jsonb_build_object('success', false, 'reason', 'forbidden_user');
  end if;

  select mp.period_start, mp.period_end into v_ini, v_fim
    from public.mission_period(v_missao.frequency::text) mp;

  select * into v_linha
    from public.user_mission_progress ump
   where ump.user_id = p_user_id
     and ump.mission_id = p_mission_id
     and ump.period_start = v_ini;

  if v_linha.id is null then
    insert into public.user_mission_progress (user_id, mission_id, period_start, period_end, current_value)
    values (p_user_id, p_mission_id, v_ini, v_fim, 0)
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $function$
