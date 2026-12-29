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
  v_ini timestamptz;
  v_fim timestamptz;
  v_fatos integer;
  v_novo integer;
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

    v_ini := v_linha.period_start::timestamp at time zone 'America/Sao_Paulo';
    v_fim := (v_linha.period_end + 1)::timestamp at time zone 'America/Sao_Paulo';

    -- Só métrica com fato gravado pelo servidor avança; as demais ficam paradas.
    case v_missao.metric_key
      when 'kudos_given' then
        select count(*) into v_fatos from public.kudos k
         where k.from_user_id = p_user_id and k.created_at >= v_ini and k.created_at < v_fim;
      when 'kudos_received' then
        select count(*) into v_fatos from public.kudos k
         where k.to_user_id = p_user_id and k.created_at >= v_ini and k.created_at < v_fim;
      when 'daily_checkin', 'punctual_checkin' then
        select count(*) into v_fatos from public.attendance_records a
         where a.user_id = p_user_id and a.check_in >= v_ini and a.check_in < v_fim
           and (v_missao.metric_key = 'daily_checkin' or a.is_punctual);
      when 'module_completed', 'training_completed' then
        select count(distinct mp.module_id) into v_fatos from public.module_progress mp
         where mp.user_id = p_user_id and mp.completed_at >= v_ini and mp.completed_at < v_fim;
      when 'trail_completed' then
        select count(*) into v_fatos from public.trail_enrollments te
         where te.user_id = p_user_id and te.completed_at >= v_ini and te.completed_at < v_fim;
      when 'quest_completed' then
        select count(*) into v_fatos from public.quest_assignments qa
         where qa.user_id = p_user_id and qa.completed_at >= v_ini and qa.completed_at < v_fim;
      else
        v_fatos := 0;
    end case;

    -- Nunca reduz o progresso já gravado.
    v_novo := greatest(coalesce(v_linha.current_value, 0), least(v_missao.target_value, v_fatos));

    update public.user_mission_progress
       set current_value = v_novo,
           completed_at = case
             when v_novo >= v_missao.target_value then now()
             else completed_at
           end
     where id = v_linha.id
       and completed_at is null;

    v_afetados := v_afetados + 1;
  end loop;

  return jsonb_build_object('success', true, 'updated', v_afetados);
end $function$
