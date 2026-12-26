-- Metas da semana: fonte de verdade no servidor.
--
-- O componente `ui/weekly-goals-tracker.tsx` existia desde os primeiros commits
-- e nunca teve quem o alimentasse: nao havia tabela, hook nem RPC de metas
-- semanais. Em vez de inventar dados no cliente (que qualquer usuario alteraria
-- no console), o progresso e' derivado do que o servidor ja registra:
--   * XP, missoes concluidas, kudos, duelos e tarefas externas  -> economy_grants
--   * sequencia de dias ativos                                    -> profiles.streak
--
-- As metas (alvo e recompensa) sao fixas no servidor; o progresso e' sempre
-- recalculado a partir dos creditos reais da semana corrente no fuso do produto.

CREATE OR REPLACE FUNCTION public.get_weekly_goals()
RETURNS TABLE (
  id text,
  title text,
  description text,
  target integer,
  current integer,
  unit text,
  category text,
  xp_reward integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_semana date := date_trunc(
    'week',
    (now() AT TIME ZONE 'America/Sao_Paulo')::date
  )::date;
  v_inicio timestamptz := (v_semana::timestamp) AT TIME ZONE 'America/Sao_Paulo';
  v_uid uuid := auth.uid();
  v_xp integer;
  v_missoes integer;
  v_sociais integer;
  v_sequencia integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'get_weekly_goals: sessao expirada';
  END IF;

  SELECT COALESCE(SUM(g.amount), 0)::integer
    INTO v_xp
    FROM public.economy_grants g
   WHERE g.user_id = v_uid
     AND g.credit = 'xp'
     AND g.created_at >= v_inicio;

  -- Missoes: cada credito de XP vem de uma atribuicao unica (UNIQUE por source_id).
  SELECT COUNT(*)::integer
    INTO v_missoes
    FROM public.economy_grants g
   WHERE g.user_id = v_uid
     AND g.credit = 'xp'
     AND g.kind IN ('quest', 'seasonal', 'external_task')
     AND g.created_at >= v_inicio;

  -- Social: kudos recebidos e duelos vencidos contam como interacao da semana.
  SELECT COUNT(*)::integer
    INTO v_sociais
    FROM public.economy_grants g
   WHERE g.user_id = v_uid
     AND g.credit = 'xp'
     AND g.kind IN ('kudos', 'duel', 'celebration', 'mentoring_part')
     AND g.created_at >= v_inicio;

  SELECT COALESCE(p.streak, 0)
    INTO v_sequencia
    FROM public.profiles p
   WHERE p.id = v_uid;

  RETURN QUERY VALUES
    ('semanal_xp', 'Ganhar XP', 'Some o XP conquistado em missoes, desafios e bonus.',
      2000, v_xp, 'XP', 'xp', 150),
    ('semanal_missoes', 'Concluir missoes', 'Missoes e tarefas entregues nesta semana.',
      10, v_missoes, 'missoes', 'quests', 120),
    ('semanal_social', 'Interagir com o time', 'Kudos, duelos e reconhecimentos da semana.',
      5, v_sociais, 'interacoes', 'social', 80),
    ('semanal_constancia', 'Manter a ofensiva', 'Dias seguidos ativo na plataforma.',
      5, COALESCE(v_sequencia, 0), 'dias', 'attendance', 100);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_weekly_goals() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_weekly_goals() TO authenticated;

COMMENT ON FUNCTION public.get_weekly_goals() IS
  'Metas da semana com progresso derivado de economy_grants e profiles.streak (fuso America/Sao_Paulo).';