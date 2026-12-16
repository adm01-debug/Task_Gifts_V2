CREATE OR REPLACE FUNCTION public.avancar_desafio_do_usuario(p_user uuid, p_type text, p_increment integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_linha public.user_challenges;
  v_xp integer := 0;
  v_coins integer := 0;
  v_antigo integer := 0;
  v_concluiu boolean := false;
begin
  if p_user is null or p_type is null or coalesce(p_increment, 0) <= 0 then
    return jsonb_build_object('success', false, 'reason', 'parametros_invalidos');
  end if;

  select * into v_linha
    from public.user_challenges uc
   where uc.user_id = p_user
     and uc.type = p_type
     and uc.is_active
     and uc.expires_at > now()
     and coalesce(uc.current, 0) < uc.target
   order by uc.created_at, uc.id
   limit 1;

  if v_linha.id is null then
    return jsonb_build_object('success', true, 'challenge', null, 'completed', false);
  end if;

  v_antigo := coalesce(v_linha.current, 0);

  update public.user_challenges
     set current = least(target, coalesce(current, 0) + p_increment),
         completed_at = case
           when coalesce(current, 0) + p_increment >= target and completed_at is null then now()
           else completed_at
         end,
         completed_by = case
           when coalesce(current, 0) + p_increment >= target and completed_at is null then auth.uid()
           else completed_by
         end,
         is_active = case
           when coalesce(current, 0) + p_increment >= target then false
           else is_active
         end
   where id = v_linha.id
  returning * into v_linha;

  v_concluiu := v_linha.completed_at is not null and v_antigo < v_linha.target;

  if v_concluiu then
    -- Credito idempotente (`economy_grants`). Se a economia falhar, o desafio
    -- continua concluido e o proximo evento tenta o credito de novo, em vez de
    -- abortar o INSERT do usuario.
    begin
      select amount into v_xp from public.add_xp(p_user, 'challenge', v_linha.id::text, 0);
      select coins into v_coins from public.add_coins(p_user, 'challenge', v_linha.id::text);
    exception when others then
      raise warning 'desafio %: premio nao creditado (%)', v_linha.id, sqlerrm;
      v_xp := 0;
      v_coins := 0;
    end;
  end if;

  return jsonb_build_object(
    'success', true,
    'challenge', to_jsonb(v_linha),
    'completed', v_linha.completed_at is not null,
    'xp', coalesce(v_xp, 0),
    'coins', coalesce(v_coins, 0)
  );
end;
$function$
