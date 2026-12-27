-- =============================================================================
-- Missão e elogio: o banco decide, o cliente não declara
-- -----------------------------------------------------------------------------
-- 1) advance_mission aceitava qualquer p_increment (999 concluía a missão sem a
--    atividade). O progresso passa a ser contado nas tabelas de fato, dentro do
--    período da missão; p_increment é ignorado e repetir a chamada não soma.
-- 2) Apagar o elogio zerava o limite (5/dia, 2/semana por par) e deixava o XP no
--    destinatário. Cada exclusão agora deixa uma marca que continua contando no
--    limite e estorna o XP pago. give_kudos também serializa os envios do mesmo
--    remetente, que passavam do limite quando simultâneos. Se o elogio voltar
--    com o mesmo id (registros excluídos), o XP volta e ele conta uma vez só.
-- 3) give_kudos creditava 0 XP: trocava auth.uid() pelo destinatário, e
--    economy_reward_source('kudos') só devolve o kudo ao próprio remetente.
-- 4) add_xp aceitava p_bonus do cliente ao creditar terceiro.
--
-- give_kudos passa a exigir o segundo fator de quem envia (quem não ativou o
-- 2FA não muda): o crédito e a marca do "Desfazer" gravam em economy_grants,
-- protegida pela mesma guarda. Sem isso o envio passava com 0 XP e não dava
-- para desfazer. Esta definição substitui a de give_kudos anterior; uma outra
-- migration que redefina a função precisa partir deste corpo.
--
-- Idempotente. Não altera dado existente. Assinaturas e retornos iguais: o front
-- publicado funciona antes e depois de aplicar.
--
-- A marca do elogio apagado fica em economy_grants (kind 'kudos_apagado',
-- user_id = remetente, source_id = '<destinatário>:<kudo>', amount 0). Ela não
-- tem revoked_at, então economy_credit nunca a reabre nem a sobrescreve.
-- =============================================================================

-- 1) Progresso de missão derivado do fato -------------------------------------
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
end $function$;

-- 2 e 3) Envio: limite conta os apagados, sem corrida, e o XP é creditado -----
CREATE OR REPLACE FUNCTION public.give_kudos(p_to_user_id uuid, p_message text, p_badge_id uuid DEFAULT NULL::uuid, p_is_public boolean DEFAULT true)
 RETURNS TABLE(kudos_id uuid, enviados_hoje integer, xp_creditado integer, xp_repetido boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  -- Limites: 5 kudos por dia por remetente e 2 por semana para a mesma pessoa.
  -- Valores conservadores para conter uso em massa sem atrapalhar o uso normal;
  -- mover para configuração da organização é follow-up.
  c_limite_dia  constant integer := 5;
  c_limite_par  constant integer := 2;
  v_from  uuid := auth.uid();
  v_hoje  integer;
  v_par   integer;
  v_id    uuid;
  v_xp    integer := 0;
  v_already boolean := false;
BEGIN
  IF v_from IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  PERFORM public.two_factor_exigir_sessao_verificada();

  IF p_to_user_id IS NULL OR p_to_user_id = v_from THEN
    RAISE EXCEPTION 'destinatario invalido' USING ERRCODE = '22023';
  END IF;

  IF p_message IS NULL OR length(btrim(p_message)) < 3 THEN
    RAISE EXCEPTION 'mensagem muito curta' USING ERRCODE = '22023';
  END IF;

  IF length(p_message) > 500 THEN
    RAISE EXCEPTION 'mensagem muito longa' USING ERRCODE = '22023';
  END IF;

  -- Um envio por vez por remetente: quem espera a trava já enxerga o anterior.
  PERFORM pg_advisory_xact_lock(hashtext('give_kudos'), hashtext(v_from::text));

  -- Vivos e apagados numa consulta só (mesmo retrato do banco).
  SELECT count(*) FILTER (WHERE e.created_at >= date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'),
         count(*) FILTER (WHERE e.para = p_to_user_id::text)
    INTO v_hoje, v_par
    FROM (
      SELECT k.to_user_id::text AS para, k.created_at
        FROM public.kudos k
       WHERE k.from_user_id = v_from
      UNION ALL
      SELECT split_part(g.source_id, ':', 1), g.created_at
        FROM public.economy_grants g
       WHERE g.user_id = v_from AND g.kind = 'kudos_apagado'
         -- restaurado já conta como vivo
         AND NOT EXISTS (SELECT 1 FROM public.kudos k
                          WHERE k.id = split_part(g.source_id, ':', 2)::uuid)
    ) e
   WHERE e.created_at >= now() - interval '7 days';

  IF v_hoje >= c_limite_dia THEN
    RAISE EXCEPTION 'limite diario de kudos atingido (%)', c_limite_dia USING ERRCODE = '22023';
  END IF;

  IF v_par >= c_limite_par THEN
    RAISE EXCEPTION 'limite semanal de kudos para esta pessoa atingido (%)', c_limite_par USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.kudos (from_user_id, to_user_id, message, badge_id, is_public)
  VALUES (v_from, p_to_user_id, btrim(p_message), p_badge_id, COALESCE(p_is_public, true))
  RETURNING id INTO v_id;

  -- auth.uid() continua o remetente: é o que economy_reward_source exige para
  -- devolver o kudo, com o destinatário como dono do crédito. Se falhar, o kudo
  -- fica registrado e o XP pode ser creditado depois pelo mesmo sourceId.
  BEGIN
    SELECT c.amount, c.already INTO v_xp, v_already
      FROM public.economy_credit(p_to_user_id, 'kudos', v_id::text, 'xp', 0) c;
  EXCEPTION WHEN OTHERS THEN
    v_xp := 0;
    v_already := true;
    RAISE WARNING 'give_kudos: credito de XP falhou para o kudo %: %', v_id, SQLERRM;
  END;

  RETURN QUERY SELECT v_id, v_hoje + 1, COALESCE(v_xp, 0), COALESCE(v_already, false);
END;
$function$;

-- 2) Exclusão: marca para o limite e estorna o XP (e desfaz se ele voltar) ----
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
$function$;

REVOKE ALL ON FUNCTION public.tg_kudos_apagado() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_kudos_apagado ON public.kudos;
CREATE TRIGGER trg_kudos_apagado
  AFTER INSERT OR DELETE ON public.kudos
  FOR EACH ROW EXECUTE FUNCTION public.tg_kudos_apagado();

-- 4) Bônus informado pelo chamador só vale no crédito próprio -----------------
-- Só troca o corpo que ainda repassa p_bonus: uma add_xp mais restrita (que
-- já ignore o bônus do cliente) não é reaberta por esta migration.
DO $guarda$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc
     WHERE oid = to_regprocedure('public.add_xp(uuid,text,text,integer)')
       AND prosrc ILIKE '%coalesce(p_bonus%'
  ) THEN
    EXECUTE $ddl$
CREATE OR REPLACE FUNCTION public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer DEFAULT 0)
 RETURNS TABLE(id uuid, xp integer, level integer, amount integer, already boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  IF auth.uid() IS DISTINCT FROM p_user_id
     AND p_kind NOT IN ('kudos', 'weekly', 'challenge') THEN
    RAISE EXCEPTION 'add_xp so credita na propria economia'
      USING HINT = 'use o evento de kudos para o remetente creditar terceiro';
  END IF;

  RETURN QUERY
    SELECT c.id, c.xp, c.level, c.amount, c.already
      FROM public.economy_credit(p_user_id, p_kind, p_source_id, 'xp',
                                 CASE WHEN auth.uid() = p_user_id
                                      THEN GREATEST(COALESCE(p_bonus, 0), 0)
                                      ELSE 0
                                 END) c;
end;
$function$;
    $ddl$;
  END IF;
END
$guarda$;
