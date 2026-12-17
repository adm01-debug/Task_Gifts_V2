-- =============================================================================
-- Uma batida de ponto por pessoa por dia (America/Sao_Paulo)
-- -----------------------------------------------------------------------------
-- attendance_records não tem nenhuma restrição de unicidade: a única trava
-- contra bater o ponto duas vezes é a UI (e, desde a PR do fuso, uma consulta
-- no serviço). Duas abas, dois cliques ou uma repetição de requisição criam
-- duas linhas no mesmo dia — e aí getTodayRecord devolvia PGRST116 e a tela de
-- ponto quebrava, além de o streak poder ser recalculado em cima do registro
-- errado.
--
-- O índice usa a data no fuso de São Paulo. `timezone('America/Sao_Paulo', ts)`
-- é IMMUTABLE quando o argumento é timestamptz (a forma `ts AT TIME ZONE zona`
-- com zona variável NÃO é, e falha no CREATE INDEX).
--
-- Seguro de aplicar: se já existirem duplicatas, o índice não é criado e a
-- migration avisa quais usuários/dias precisam de limpeza — nunca apaga dado.
-- Rodar de novo depois da limpeza cria o índice.
-- =============================================================================

DO $ponto$
DECLARE
  v_duplicatas integer;
  v_exemplo text;
BEGIN
  IF to_regclass('public.attendance_records') IS NULL THEN
    RAISE NOTICE 'attendance_records nao existe; nada a fazer';
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_indexes
     WHERE schemaname = 'public' AND indexname = 'attendance_records_usuario_dia_uniq'
  ) THEN
    RAISE NOTICE 'indice ja existe; nada a fazer';
    RETURN;
  END IF;

  SELECT count(*), min(amostra)
    INTO v_duplicatas, v_exemplo
    FROM (
      SELECT user_id::text || ' em ' || (timezone('America/Sao_Paulo', check_in))::date::text AS amostra
        FROM public.attendance_records
       GROUP BY user_id, (timezone('America/Sao_Paulo', check_in))::date
      HAVING count(*) > 1
    ) AS d;

  IF v_duplicatas > 0 THEN
    RAISE WARNING 'indice NAO criado: % par(es) usuario/dia com mais de uma batida (ex.: %). Limpe as duplicatas e rode esta migration de novo.',
      v_duplicatas, v_exemplo;
    RETURN;
  END IF;

  CREATE UNIQUE INDEX attendance_records_usuario_dia_uniq
      ON public.attendance_records (user_id, (timezone('America/Sao_Paulo', check_in)::date));

  RAISE NOTICE 'indice attendance_records_usuario_dia_uniq criado';
END
$ponto$;
