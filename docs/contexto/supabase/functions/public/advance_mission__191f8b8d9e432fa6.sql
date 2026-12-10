CREATE OR REPLACE FUNCTION public.advance_mission(p_user_id uuid, p_metric_key text, p_increment integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_chamador uuid := auth.uid();
  v_missao public.department_missions;
  v_aberto jsonb;
  v_linha public.user_mission_progress;
  v_afetados integer := 0;
begin
  if v_chamador is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_increment is null or p_increment <= 0 then
    return jsonb_build_object('success', false, 'reason', 'invalid_increment');
  end if;
  if p_user_id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_user');
  end if;

  for v_missao in
    select * from public.department_missions m
     where m.metric_key = p_metric_key
       and m.is_active
  loop
    -- Reaproveita a mesma guarda de `ensure_mission_progress`.
    if p_user_id <> v_chamador and v_missao.metric_key not in ('kudos_given', 'kudos_received', 'quest_completed') then
      return jsonb_build_object('success', false, 'reason', 'forbidden_user');
    end if;

    v_aberto := public.ensure_mission_progress(p_user_id, v_missao.id);
    if not (v_aberto->>'success')::boolean then
      return v_aberto;
    end if;

    select * into v_linha
      from public.user_mission_progress ump
     where ump.id = (v_aberto->'progress'->>'id')::uuid;

    if v_linha.completed_at is not null then
      continue;
    end if;

    update public.user_mission_progress
       set current_value = least(v_missao.target_value, coalesce(current_value, 0) + p_increment),
           completed_at = case
             when coalesce(current_value, 0) + p_increment >= v_missao.target_value then now()
             else completed_at
           end
     where id = v_linha.id;

    v_afetados := v_afetados + 1;
  end loop;

  return jsonb_build_object('success', true, 'updated', v_afetados);
end $function$
