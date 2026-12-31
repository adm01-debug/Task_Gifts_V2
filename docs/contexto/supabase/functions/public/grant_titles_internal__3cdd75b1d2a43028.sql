CREATE OR REPLACE FUNCTION public._grant_titles_internal(p_user uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_nivel integer;
  v_conquistas integer;
  v_entregues integer := 0;
begin
  if p_user is null then
    return 0;
  end if;
  select coalesce(pr.level,1) into v_nivel from public.profiles pr where pr.id = p_user;
  select count(*)::int into v_conquistas from public.user_achievements ua where ua.user_id = p_user;
  with novos as (
    insert into public.user_titles (user_id, title_id)
    select p_user, ct.id
      from public.custom_titles ct
     where coalesce(ct.is_active, true)
       and ct.unlock_type in ('level', 'achievement', 'purchase')
       and (
             (ct.unlock_type = 'level' and (ct.unlock_requirement ->> 'level') is not null and v_nivel >= (ct.unlock_requirement ->> 'level')::int)
          or (ct.unlock_type = 'achievement' and (ct.unlock_requirement ->> 'count') is not null and v_conquistas >= (ct.unlock_requirement ->> 'count')::int)
          or (ct.unlock_type = 'purchase' and exists (select 1 from public.shop_purchases sp where sp.user_id = p_user and sp.status in ('pending','approved','delivered')))
           )
       and (not coalesce(ct.is_limited, false) or ct.max_holders is null or (select count(*) from public.user_titles ut where ut.title_id = ct.id) < ct.max_holders)
       and not exists (select 1 from public.user_titles ut where ut.user_id = p_user and ut.title_id = ct.id)
    on conflict (user_id, title_id) do nothing
    returning title_id
  )
  insert into public.notifications (user_id, title, message, type)
  select p_user, 'Novo titulo', 'Voce desbloqueou ' || ct.name || '.', 'achievement'
    from novos n join public.custom_titles ct on ct.id = n.title_id;
  get diagnostics v_entregues = row_count;
  return v_entregues;
end;
$function$
