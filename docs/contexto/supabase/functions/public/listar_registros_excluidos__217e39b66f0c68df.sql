CREATE OR REPLACE FUNCTION public.listar_registros_excluidos(p_tabela text DEFAULT NULL::text, p_antes_de bigint DEFAULT NULL::bigint, p_limite integer DEFAULT 50)
 RETURNS TABLE(id bigint, tabela text, registro_id text, rotulo text, excluido_em timestamp with time zone, excluido_por_nome text, em_cascata boolean, restauravel boolean, restaurado_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  c_anonimas CONSTANT text[] := ARRAY['opinions','opinion_supports','opinion_responses','enps_responses',
    'pulse_responses','climate_survey_responses','climate_question_answers','climate_pillar_scores',
    'engagement_answers','mood_entries','user_demographic_values','feedback_responses','feedback_evaluations'];
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Sem permissão para ver registros excluídos' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT r.id, r.tabela,
         CASE WHEN r.tabela = ANY (c_anonimas) THEN NULL ELSE r.registro_id END,
         CASE WHEN r.tabela = ANY (c_anonimas) THEN ''
              ELSE left(COALESCE(r.dados->>'display_name', r.dados->>'name', r.dados->>'title', ''), 120) END,
         r.excluido_em,
         CASE WHEN r.tabela = ANY (c_anonimas) THEN 'Anônimo'
              WHEN r.excluido_por IS NULL THEN 'Rotina do sistema'
              ELSE COALESCE((SELECT p.display_name FROM public.profiles p WHERE p.id = r.excluido_por)::text, 'Usuário removido') END,
         COALESCE((r.origem->>'cascata')::boolean, false),
         NOT r.sem_conteudo AND r.restaurado_em IS NULL,
         r.restaurado_em
    FROM public.registros_excluidos r
   WHERE (p_tabela IS NULL OR r.tabela = p_tabela)
     AND (p_antes_de IS NULL OR r.id < p_antes_de)
   ORDER BY r.id DESC
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 50), 1), 100);
END $function$
