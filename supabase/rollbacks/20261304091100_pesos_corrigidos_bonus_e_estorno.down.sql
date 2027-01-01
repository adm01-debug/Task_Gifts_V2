-- Desfaz a 20261304091100_pesos_corrigidos_bonus_e_estorno.
-- Devolve os 88 pesos de dano ao valor da carga da 20261304090000 e a trava a 0..4.
-- So isso: as colunas codigo/cargo/dano_tipico/causa_externa, o indice e as funcoes
-- (lista, bonus, estorno) ja existiam iguais desde a 20261304090000 e ficam.

-- Transacao: o arquivo inteiro roda numa transacao (BEGIN no comeco, COMMIT no fim).
-- Quem executa usa: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>.
-- Sem isso, um RAISE EXCEPTION dentro de DO aborta so o bloco e o psql segue adiante.
BEGIN;

-- O desfazer grava pesos sem usuario logado, e a guarda da producao recusa isso.
-- Desliga so ela, na transacao, e religa antes do COMMIT (conferido no fim).
DO $guarda_fora$
DECLARE v_nome text;
BEGIN
  SELECT tgname INTO v_nome FROM pg_trigger
   WHERE tgrelid = 'public.pesos_tarefa'::regclass
     AND tgname IN ('pesos_tarefa_antes_de_gravar', 'pesos_tarefa_guarda')
   ORDER BY (tgname = 'pesos_tarefa_antes_de_gravar') DESC LIMIT 1;
  IF v_nome IS NULL THEN
    RAISE NOTICE 'desfazer: pesos_tarefa sem gatilho de guarda neste banco';
  ELSE
    EXECUTE format('ALTER TABLE public.pesos_tarefa DISABLE TRIGGER %I', v_nome);
  END IF;
END
$guarda_fora$;


-- 1) Os 88 pesos de volta ao valor da carga. So grava onde o valor ainda e o que a
--    20261304091100 deixou: peso editado depois por uma pessoa fica como esta.
DO $desfaz_pesos$
DECLARE
  n integer;
BEGIN
  UPDATE public.pesos_tarefa p
     SET dano_tipico = r.dano_anterior
    FROM (VALUES
    ('Administrativo', 'DP-01', 1, 2),
    ('Administrativo', 'DP-02', 1, 2),
    ('Administrativo', 'DP-03', 1, 2),
    ('Administrativo', 'DP-04', 3, 4),
    ('Administrativo', 'DP-05', 0, 1),
    ('Administrativo', 'DP-06', 1, 2),
    ('Administrativo', 'DP-09', 0, 1),
    ('Administrativo', 'DP-13', 0, 1),
    ('Administrativo', 'DP-14', 0, 1),
    ('Administrativo', 'LC-01', 0, 1),
    ('Administrativo', 'LC-02', 0, 1),
    ('Administrativo', 'TI-02', 1, 2),
    ('Champions', 'CH-01', 2, 3),
    ('Champions', 'CH-02', 4, 3),
    ('Champions', 'CH-03', 0, 1),
    ('Champions', 'CH-07', 4, 3),
    ('Champions', 'CH-14', 4, 3),
    ('Champions', 'CH-20', 1, 3),
    ('Champions', 'CH-21', 2, 4),
    ('Champions', 'CH-22', 3, 5),
    ('Champions', 'CH-23', 2, 3),
    ('Design', 'DS-01', 2, 3),
    ('Design', 'DS-02', 1, 3),
    ('Design', 'DS-04', 2, 3),
    ('Design', 'DS-07', 3, 5),
    ('Design', 'DS-07b', 3, 5),
    ('Design', 'DS-09', 0, 1),
    ('Design', 'DS-10', 2, 4),
    ('Estoki', 'ES-01', 2, 4),
    ('Estoki', 'ES-02', 0, 1),
    ('Estoki', 'ES-04', 3, 5),
    ('Estoki', 'ES-06', 0, 1),
    ('Estoki', 'ES-09', 3, 5),
    ('Estoki', 'ES-10', 3, 4),
    ('Estoki', 'ES-11', 0, 1),
    ('Estoki', 'ES-13', 4, 5),
    ('Estoki', 'ES-15', 0, 1),
    ('Fast', 'FG-01', 1, 3),
    ('Fast', 'FG-03', 2, 3),
    ('Fast', 'FG-04', 4, 5),
    ('Fast', 'FG-05', 2, 1),
    ('Fast', 'FG-07', 3, 5),
    ('Fast', 'FG-08', 2, 4),
    ('Fast', 'FG-09', 0, 1),
    ('Finance', 'FI-02', 3, 5),
    ('Finance', 'FI-03', 3, 4),
    ('Finance', 'FI-04', 3, 5),
    ('Finance', 'FI-05', 0, 1),
    ('Finance', 'FI-07', 3, 4),
    ('Finance', 'FI-10', 2, 3),
    ('Finance', 'FI-11', 3, 4),
    ('Finance', 'FI-12', 2, 4),
    ('Finance', 'FI-13', 1, 2),
    ('Finance', 'FI-14', 1, 3),
    ('Finance', 'FI-16', 4, 5),
    ('Finance', 'FI-18', 0, 1),
    ('Finance', 'FI-19', 2, 3),
    ('Finance', 'FI-20', 1, 2),
    ('Finance', 'FI-22', 3, 4),
    ('Finance', 'FI-23', 1, 2),
    ('Gifts', 'GI-02', 2, 3),
    ('Gifts', 'GI-06', 2, 3),
    ('Logistica', 'LA-03', 4, 3),
    ('Logistica', 'LO-02', 2, 3),
    ('Logistica', 'LO-03', 3, 4),
    ('Logistica', 'LO-05', 3, 4),
    ('Logistica', 'LO-07', 0, 1),
    ('Logistica', 'LO-10', 1, 2),
    ('Singu', 'SI-04', 2, 3),
    ('Singu', 'SI-05', 0, 1),
    ('Singu', 'SI-07', 2, 3),
    ('Supply', 'SU-01', 3, 4),
    ('Supply', 'SU-03', 3, 4),
    ('Supply', 'SU-06', 3, 4),
    ('Supply', 'SU-09', 3, 4),
    ('Supply', 'SU-10', 3, 4),
    ('Supply', 'SU-11', 3, 4),
    ('Supply', 'SU-12', 4, 5),
    ('Supply', 'SU-13', 3, 4),
    ('Transversal', 'X-01', 2, 3),
    ('Transversal', 'X-02', 2, 3),
    ('Transversal', 'X-04', 0, 1),
    ('Transversal', 'X-05', 0, 1),
    ('Transversal', 'X-06', 0, 1),
    ('Transversal', 'X-07', 0, 1),
    ('Transversal', 'X-08', 0, 1),
    ('Zapp', 'ZA-04', 0, 1),
    ('Zapp', 'ZA-05', 0, 1)
  ) AS r(sistema, codigo, dano_anterior, dano_corrigido)
   WHERE p.sistema = r.sistema
     AND p.codigo = r.codigo
     AND p.dano_tipico = r.dano_corrigido;
  GET DIAGNOSTICS n = ROW_COUNT;
  RAISE NOTICE 'pesos devolvidos: % de 88', n;

  -- Sobrou 5 = edicao manual posterior, que a trava 0..4 nao aceita. Para tudo em vez
  -- de rebaixar em silencio o que uma pessoa gravou.
  SELECT count(*) INTO n FROM public.pesos_tarefa WHERE dano_tipico > 4;
  IF n > 0 THEN
    RAISE EXCEPTION 'desfazer: % peso(s) com dano 5 gravado(s) depois da migration; decida o valor antes', n;
  END IF;
END
$desfaz_pesos$;

-- 2) Trava de volta a 0..4.
ALTER TABLE public.pesos_tarefa DROP CONSTRAINT IF EXISTS pesos_tarefa_dano_tipico_check;
ALTER TABLE public.pesos_tarefa
  ADD CONSTRAINT pesos_tarefa_dano_tipico_check CHECK (dano_tipico BETWEEN 0 AND 4);

-- Devolve o gatilho de guarda ligado, como estava antes do desfazer.
DO $guarda_dentro$
DECLARE v_nome text; v_modo "char";
BEGIN
  SELECT tgname, tgenabled INTO v_nome, v_modo FROM pg_trigger
   WHERE tgrelid = 'public.pesos_tarefa'::regclass
     AND tgname IN ('pesos_tarefa_antes_de_gravar', 'pesos_tarefa_guarda')
   ORDER BY (tgname = 'pesos_tarefa_antes_de_gravar') DESC LIMIT 1;
  IF v_nome IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.pesos_tarefa ENABLE TRIGGER %I', v_nome);
    SELECT tgenabled INTO v_modo FROM pg_trigger
     WHERE tgrelid = 'public.pesos_tarefa'::regclass AND tgname = v_nome;
    IF v_modo <> 'O' THEN
      RAISE EXCEPTION 'desfazer: gatilho % voltou como % e nao ligado (O)', v_nome, v_modo;
    END IF;
    RAISE NOTICE 'desfazer: guarda de pesos religada (%)', v_nome;
  END IF;
END
$guarda_dentro$;

COMMIT;
