CREATE OR REPLACE FUNCTION public.complete_trail_module(p_module_id uuid, p_score integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_trail uuid;
  v_linha public.module_progress;
  v_xp integer := 0;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select tm.trail_id into v_trail from public.trail_modules tm where tm.id = p_module_id;
  if v_trail is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_module');
  end if;
  if not exists (
    select 1 from public.trail_enrollments te
     where te.user_id = v_user and te.trail_id = v_trail
  ) then
    return jsonb_build_object('success', false, 'reason', 'not_enrolled');
  end if;

  select * into v_linha
    from public.module_progress mp
   where mp.user_id = v_user and mp.module_id = p_module_id
   order by mp.started_at
   limit 1;

  if v_linha.id is null then
    insert into public.module_progress (user_id, module_id, attempts)
    values (v_user, p_module_id, 1)
    returning * into v_linha;
  end if;

  -- Nao sincroniza a matricula aqui: quem fecha a trilha e
  -- `sync_trail_progress(100)`, chamada pelo front ao atualizar o progresso.
  -- Sincronizar aqui marcaria `completed_at` cedo e o front pularia auditoria,
  -- missao, conquistas e certificado (que ele so roda quando conclui agora).
  if v_linha.completed_at is not null then
    return jsonb_build_object(
      'success', true,
      'already', true,
      'progress', to_jsonb(v_linha),
      'xp', 0
    );
  end if;

  update public.module_progress
     set completed_at = now(),
         score = greatest(0, least(100, coalesce(p_score, score)))
   where id = v_linha.id
  returning * into v_linha;

  -- O XP do modulo vem de `trail_modules.xp_reward`, nunca do chamador.
  select amount into v_xp from public.add_xp(v_user, 'trail', p_module_id::text, 0);

  return jsonb_build_object(
    'success', true,
    'already', false,
    'progress', to_jsonb(v_linha),
    'xp', coalesce(v_xp, 0)
  );
end $function$
