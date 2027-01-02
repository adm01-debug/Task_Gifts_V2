-- E456 (3a parte): o rito da natureza do atraso.
--
-- Antes: o gestor escolhia o grau num clique e `classificar_atraso_da_tarefa`
-- gravava a perda na hora. G3/G4 (repeticao e intencional) e G2b/G2c dependem de
-- a pessoa ser ouvida; G3/G4 dependem de uma segunda pessoa que nunca e o proprio
-- gestor. Nada disso existia: sem proposta, prazo, manifestacao, confirmacao nem
-- contestacao.
--
-- Agora o atraso passa por (prazos em dias uteis, na regra de pontos):
--   proposta      o sistema nunca passa de G1 sozinho. So o gestor, com motivo e
--                 evidencia, propoe grau diferente.
--   ouvida        a pessoa ve o mesmo dossie e tem 2 dias uteis para escrever a
--                 versao dela e anexar evidencia.
--   confirmacao   G3/G4 so valem com a segunda pessoa (RH/DP ou direcao), nunca
--                 o proprio gestor. Reincidencia exige responder se ha causa de
--                 processo: se ha, o grau volta a G1 e nasce melhoria.
--   decidido      a perda nasce como simulacao (vale_de_verdade = false).
--   contestacao   5 dias uteis para a pessoa; outra pessoa (RH/DP) julga em 3.
--                 Sem resposta no prazo vale a favor da pessoa, com estorno.
--
-- Nada e apagado: cada passo fica na linha do atraso e no extrato.
--
-- Desfazer: supabase/rollbacks/20261305160000_rito_da_natureza_do_atraso.down.sql

BEGIN;

-- 1) Colunas do rito
ALTER TABLE public.atraso_pendente_do_gestor
  ADD COLUMN IF NOT EXISTS etapa_do_rito text NOT NULL DEFAULT 'decidido',
  ADD COLUMN IF NOT EXISTS gestor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS nome_da_pessoa text,
  ADD COLUMN IF NOT EXISTS simulado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS valor_perda integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS proposta_grau text,
  ADD COLUMN IF NOT EXISTS proposta_motivo text,
  ADD COLUMN IF NOT EXISTS proposta_evidencia text,
  ADD COLUMN IF NOT EXISTS proposto_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS proposto_em timestamptz,
  ADD COLUMN IF NOT EXISTS ouvir_ate timestamptz,
  ADD COLUMN IF NOT EXISTS manifestacao text,
  ADD COLUMN IF NOT EXISTS manifestacao_evidencia text,
  ADD COLUMN IF NOT EXISTS manifestado_em timestamptz,
  ADD COLUMN IF NOT EXISTS sem_manifestacao boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ha_causa_de_processo boolean,
  ADD COLUMN IF NOT EXISTS causa_de_processo_texto text,
  ADD COLUMN IF NOT EXISTS melhoria_id uuid,
  ADD COLUMN IF NOT EXISTS confirmado_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS confirmado_em timestamptz,
  ADD COLUMN IF NOT EXISTS confirmacao_texto text,
  ADD COLUMN IF NOT EXISTS contrapor_ate timestamptz,
  ADD COLUMN IF NOT EXISTS contestacao_texto text,
  ADD COLUMN IF NOT EXISTS contestacao_evidencia text,
  ADD COLUMN IF NOT EXISTS contestado_em timestamptz,
  ADD COLUMN IF NOT EXISTS julgar_ate timestamptz,
  ADD COLUMN IF NOT EXISTS julgado_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS julgado_em timestamptz,
  ADD COLUMN IF NOT EXISTS contestacao_resultado text,
  ADD COLUMN IF NOT EXISTS contestacao_motivo text,
  ADD COLUMN IF NOT EXISTS decidido_por_rito uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.atraso_pendente_do_gestor
  DROP CONSTRAINT IF EXISTS atraso_pendente_do_gestor_etapa_ck;
ALTER TABLE public.atraso_pendente_do_gestor
  ADD CONSTRAINT atraso_pendente_do_gestor_etapa_ck
  CHECK (etapa_do_rito IN ('proposta', 'ouvida', 'confirmacao', 'decidido', 'contestado', 'encerrado'));

ALTER TABLE public.atraso_pendente_do_gestor
  DROP CONSTRAINT IF EXISTS atraso_pendente_do_gestor_resultado_ck;
ALTER TABLE public.atraso_pendente_do_gestor
  ADD CONSTRAINT atraso_pendente_do_gestor_resultado_ck
  CHECK (contestacao_resultado IS NULL OR contestacao_resultado IN ('aceita', 'recusada', 'automatica'));

UPDATE public.atraso_pendente_do_gestor a
   SET decidido_por_rito = a.decidido_por
 WHERE a.decidido_em IS NOT NULL
   AND a.decidido_por_rito IS NULL;

CREATE INDEX IF NOT EXISTS atraso_pendente_do_gestor_contestar_idx
  ON public.atraso_pendente_do_gestor (user_id, contrapor_ate)
  WHERE etapa_do_rito = 'decidido';

CREATE INDEX IF NOT EXISTS atraso_pendente_do_gestor_julgar_idx
  ON public.atraso_pendente_do_gestor (julgar_ate)
  WHERE etapa_do_rito = 'contestado';

CREATE INDEX IF NOT EXISTS atraso_pendente_do_gestor_rito_idx
  ON public.atraso_pendente_do_gestor (etapa_do_rito, classificar_ate)
  WHERE etapa_do_rito IN ('proposta', 'ouvida', 'confirmacao');

COMMENT ON COLUMN public.atraso_pendente_do_gestor.etapa_do_rito IS
  'E456: proposta -> ouvida -> confirmacao -> decidido -> contestado -> encerrado.';
COMMENT ON COLUMN public.atraso_pendente_do_gestor.ha_causa_de_processo IS
  'E456: na reincidencia e obrigatorio responder. Sim => volta a G1 e nasce melhoria de processo.';
COMMENT ON COLUMN public.atraso_pendente_do_gestor.contrapor_ate IS
  'E456: prazo (5 dias uteis) para a pessoa contestar; sem julgamento no prazo, estorno automatico.';

-- 2) Tarefa que o rito abre (treinamento, acompanhamento, processo)
CREATE TABLE IF NOT EXISTS public.rito_da_natureza_melhoria (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  atraso_id     uuid REFERENCES public.atraso_pendente_do_gestor(id) ON DELETE SET NULL,
  sistema       text NOT NULL,
  tipo          text NOT NULL,
  user_id       uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  gestor_id     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  destino       text NOT NULL CHECK (destino IN ('treinamento', 'acompanhamento', 'processo')),
  motivo        text NOT NULL,
  vence_em      timestamptz NOT NULL DEFAULT (now() + interval '5 days'),
  feito_em      timestamptz,
  feito_por     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  criado_em     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rito_da_natureza_melhoria_aberta_idx
  ON public.rito_da_natureza_melhoria (destino, vence_em)
  WHERE feito_em IS NULL;

ALTER TABLE public.rito_da_natureza_melhoria ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rito_melhoria_gestor ON public.rito_da_natureza_melhoria;
CREATE POLICY rito_melhoria_gestor
  ON public.rito_da_natureza_melhoria FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'manager')
    OR public.has_role(auth.uid(), 'rh')
    OR user_id = auth.uid()
  );

REVOKE ALL ON public.rito_da_natureza_melhoria FROM PUBLIC, anon;
GRANT SELECT ON public.rito_da_natureza_melhoria TO authenticated;
GRANT ALL ON public.rito_da_natureza_melhoria TO service_role;

CREATE OR REPLACE FUNCTION public.melhorias_do_rito_para_mim()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', m.id, 'destino', m.destino, 'motivo', m.motivo,
           'sistema', m.sistema, 'tipo', m.tipo,
           'vence_em', m.vence_em, 'feito_em', m.feito_em) ORDER BY m.vence_em), '[]'::jsonb)
    FROM public.rito_da_natureza_melhoria m
   WHERE m.feito_em IS NULL
     AND auth.uid() IS NOT NULL
     AND (m.user_id = auth.uid() OR m.gestor_id = auth.uid() OR m.feito_por = auth.uid()
          OR (m.destino = 'processo' AND public.has_role(auth.uid(), 'admin'))
          OR public.has_role(auth.uid(), 'rh'));
$fn$;

CREATE OR REPLACE FUNCTION public.concluir_melhoria_do_rito(p_id uuid, p_como text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')
    OR public.has_role(auth.uid(), 'rh')) THEN
    RAISE EXCEPTION 'somente gestor, RH ou direcao conclui' USING ERRCODE = '42501';
  END IF;
  UPDATE public.rito_da_natureza_melhoria
     SET feito_em = now(), feito_por = auth.uid(),
         motivo = motivo || CASE WHEN NULLIF(btrim(COALESCE(p_como, '')), '') IS NULL THEN ''
                                 ELSE ' | ' || btrim(p_como) END
   WHERE id = p_id AND feito_em IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'melhoria nao encontrada ou ja concluida' USING ERRCODE = 'P0002';
  END IF;
  RETURN jsonb_build_object('id', p_id, 'feito', true);
END;
$fn$;

REVOKE ALL ON FUNCTION public.melhorias_do_rito_para_mim() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.melhorias_do_rito_para_mim() TO authenticated;
REVOKE ALL ON FUNCTION public.concluir_melhoria_do_rito(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.concluir_melhoria_do_rito(uuid, text) TO authenticated;

COMMENT ON TABLE public.rito_da_natureza_melhoria IS
  'E456: tarefa que o rito abre -- treinamento (falta de preparo), acompanhamento (repeticao) e melhoria de processo (repeticao com causa de processo).';

-- 3) Quem pode o que
CREATE OR REPLACE FUNCTION public.pode_ser_segunda_pessoa(p_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $fn$
  SELECT p_user IS NOT NULL
     AND (public.has_role(p_user, 'rh') OR public.has_role(p_user, 'admin'));
$fn$;

REVOKE ALL ON FUNCTION public.pode_ser_segunda_pessoa(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pode_ser_segunda_pessoa(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.grau_exige_ouvida(p_grau text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  SELECT COALESCE(p_grau, '') IN ('G2b', 'G2c', 'G3', 'G4');
$fn$;

CREATE OR REPLACE FUNCTION public.grau_exige_segunda_pessoa(p_grau text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  SELECT COALESCE(p_grau, '') IN ('G3', 'G4');
$fn$;

REVOKE ALL ON FUNCTION public.grau_exige_ouvida(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.grau_exige_segunda_pessoa(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grau_exige_ouvida(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.grau_exige_segunda_pessoa(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.perfil_publico(p_ids uuid[])
RETURNS TABLE (id uuid, nome text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT pr.id,
         COALESCE(NULLIF(btrim(to_jsonb(pr) ->> 'display_name'), ''),
                  NULLIF(btrim(to_jsonb(pr) ->> 'email'), ''),
                  NULLIF(btrim(to_jsonb(pr) ->> 'full_name'), ''),
                  'Pessoa da equipe')::text AS nome
    FROM public.profiles pr
   WHERE pr.id = ANY (COALESCE(p_ids, ARRAY[]::uuid[]));
$fn$;

REVOKE ALL ON FUNCTION public.perfil_publico(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perfil_publico(uuid[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.regra_de_pontos_em_vigor()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $fn$
  SELECT jsonb_build_object(
    'dias_propor', 2,
    'dias_ouvir', 2,
    'dias_contestar', 5,
    'dias_julgar', 3,
    'teto_dia_g1', 50,
    'teto_mes_percentual', 30,
    'teto_mes_minimo', 100,
    'piso_zero', true,
    'perdas_valem', false,
    'origem', 'especificacao E456 (2026-01)');
$fn$;

REVOKE ALL ON FUNCTION public.regra_de_pontos_em_vigor() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.regra_de_pontos_em_vigor() TO authenticated, service_role;

COMMENT ON FUNCTION public.regra_de_pontos_em_vigor() IS
  'E456: prazos e tetos do rito em vigor. A tela de regras passa a ler daqui; quando existir versao publicada no banco, esta funcao aponta para ela.';

-- 4) Perda do atraso pela regra vigente
CREATE OR REPLACE FUNCTION public.perda_do_atraso(p_atraso_id uuid, p_grau text DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  a public.atraso_pendente_do_gestor;
  v_grau text;
  v_sim jsonb;
BEGIN
  SELECT * INTO a FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id;
  IF a.id IS NULL THEN
    RETURN 0;
  END IF;
  v_grau := COALESCE(NULLIF(p_grau, ''), a.grau_decidido, a.proposta_grau, 'G1');
  IF v_grau = 'G0' OR COALESCE(a.peso, 0) = 0 THEN
    RETURN 0;
  END IF;
  v_sim := public.simular_atraso_da_tarefa(a.sistema, a.tipo, a.atraso_horas_uteis,
                                           a.dano::smallint, v_grau, a.circunstancia, 0);
  RETURN COALESCE((v_sim ->> 'perda_aplicada')::integer, 0);
END;
$fn$;

REVOKE ALL ON FUNCTION public.perda_do_atraso(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perda_do_atraso(uuid, text) TO authenticated, service_role;

-- 5) Lancamento da perda (um por atraso; simulacao)
CREATE OR REPLACE FUNCTION public.lancar_perda_do_atraso(
  p_atraso_id uuid,
  p_grau text,
  p_motivo text,
  p_sem_teto_do_dia boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  a public.atraso_pendente_do_gestor;
  v_sim jsonb;
  v_perda integer;
  v_bruto integer;
  v_cortado integer;
  v_teto integer;
  v_ganho integer;
  v_saldo integer;
  v_ja integer;
  v_dia integer := 0;
  v_piso integer := 0;
  v_id uuid;
  v_existe boolean;
  v_sim_id uuid;
BEGIN
  SELECT * INTO a FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id FOR UPDATE;
  IF a.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;

  IF p_grau = 'G0' OR COALESCE(a.peso, 0) = 0 THEN
    UPDATE public.extrato_pontos e
       SET pontos = 0
     WHERE e.atraso_id = a.id AND e.tipo = 'atraso' AND NOT e.vale_de_verdade;
    RETURN jsonb_build_object('perda_aplicada', 0, 'vale_de_verdade', false, 'lancamento', NULL);
  END IF;

  SELECT COALESCE(SUM(pontos), 0) INTO v_ganho
    FROM public.extrato_pontos
   WHERE user_id = a.user_id AND pontos > 0
     AND criado_em >= date_trunc('month', now());

  v_sim := public.simular_atraso_da_tarefa(a.sistema, a.tipo, a.atraso_horas_uteis,
                                           a.dano::smallint, p_grau, a.circunstancia, v_ganho);
  v_bruto := COALESCE((v_sim ->> 'perda_bruta')::integer, 0);
  v_perda := COALESCE((v_sim ->> 'perda_aplicada')::integer, 0);
  v_cortado := COALESCE((v_sim ->> 'perda_cortada_pelo_teto')::integer, 0);

  -- §2.6: perdas automaticas G1 no dia: 50 pontos por pessoa. G3/G4 passam
  -- dos tetos com a segunda pessoa; G4 nao tem teto por tarefa.
  IF p_grau = 'G1' AND NOT p_sem_teto_do_dia THEN
    v_teto := COALESCE((public.regra_de_pontos_em_vigor() ->> 'teto_dia_g1')::integer, 50);
    SELECT COALESCE(SUM(ABS(e.pontos)), 0) INTO v_ja
      FROM public.extrato_pontos e
     WHERE e.user_id = a.user_id AND e.pontos < 0 AND e.tipo = 'atraso'
       AND e.vale_de_verdade IS FALSE
       AND e.atraso_id IS DISTINCT FROM a.id
       AND e.criado_em >= date_trunc('day', now());
    v_dia := GREATEST(0, v_ja + v_perda - v_teto);
    IF v_dia > 0 THEN
      v_perda := GREATEST(0, v_perda - v_dia);
      v_cortado := v_cortado + v_dia;
    END IF;
  END IF;

  -- Piso zero: o saldo nunca fica negativo. O que passar e "perda nao
  -- aplicada (piso)" e fica registrado no cortado.
  IF p_grau <> 'G4' THEN
    SELECT COALESCE(SUM(e.pontos), 0) INTO v_saldo
      FROM public.extrato_pontos e WHERE e.user_id = a.user_id;
    v_piso := GREATEST(0, v_perda - GREATEST(0, v_saldo));
    IF v_piso > 0 THEN
      v_perda := v_perda - v_piso;
      v_cortado := v_cortado + v_piso;
    END IF;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.extrato_pontos e
     WHERE e.atraso_id = a.id AND e.tipo = 'atraso' AND NOT e.vale_de_verdade
       AND NOT EXISTS (SELECT 1 FROM public.extrato_pontos r WHERE r.estorna_id = e.id)
  ) INTO v_existe;

  IF v_perda = 0 THEN
    IF NOT v_existe THEN
      INSERT INTO public.extrato_pontos (
        user_id, tipo, pontos, atraso_id, pontos_brutos, pontos_cortados_pelo_teto,
        vale_de_verdade, explicacao, conta_aberta)
      VALUES (
        a.user_id, 'atraso', 0, a.id, v_bruto, v_cortado, false,
        'Atraso de ' || round(a.atraso_horas_uteis, 1) || ' hora(s) util(eis) em '
          || a.titulo || ' (' || p_grau || '). Simulacao: ' || COALESCE(p_motivo, 'sem motivo'),
        v_sim || jsonb_build_object('grau', p_grau, 'etapa', 'rito'))
      RETURNING id INTO v_sim_id;
    ELSE
      UPDATE public.extrato_pontos e
         SET pontos = 0, pontos_brutos = v_bruto, pontos_cortados_pelo_teto = v_cortado,
             conta_aberta = v_sim || jsonb_build_object('grau', p_grau, 'etapa', 'rito'),
             explicacao = 'Atraso de ' || round(a.atraso_horas_uteis, 1) || ' hora(s) util(eis) em '
               || a.titulo || ' (' || p_grau || '). Simulacao: ' || COALESCE(p_motivo, 'sem motivo')
       WHERE e.atraso_id = a.id AND e.tipo = 'atraso' AND NOT e.vale_de_verdade
         AND NOT EXISTS (SELECT 1 FROM public.extrato_pontos r WHERE r.estorna_id = e.id);
    END IF;
    RETURN jsonb_build_object('perda_aplicada', 0, 'perda_bruta', v_bruto,
                              'perda_cortada', v_cortado, 'vale_de_verdade', false, 'lancamento', NULL);
  END IF;

  -- O extrato e so de acrescimo: a perda simulada nasce como lancamento de correcao
  -- (estorna_id) e uma nova decisao estorna a anterior em vez de reescreve-la.
  INSERT INTO public.extrato_pontos (
    user_id, tipo, pontos, atraso_id, estorna_id, pontos_brutos, pontos_cortados_pelo_teto,
    vale_de_verdade, explicacao, conta_aberta)
  SELECT a.user_id, 'atraso', -v_perda, a.id, e.id, v_bruto, v_cortado, false,
         'Atraso de ' || round(a.atraso_horas_uteis, 1) || ' hora(s) util(eis) em '
           || a.titulo || ' (' || p_grau || '). Simulacao: ' || COALESCE(p_motivo, 'sem motivo'),
         v_sim || jsonb_build_object('grau', p_grau, 'etapa', 'rito')
    FROM (SELECT 1) AS um
    LEFT JOIN LATERAL (
      SELECT x.id FROM public.extrato_pontos x
       WHERE x.atraso_id = a.id AND x.tipo = 'atraso' AND NOT x.vale_de_verdade
       ORDER BY x.criado_em DESC LIMIT 1
    ) e ON true
  RETURNING id INTO v_id;

  RETURN jsonb_build_object(
    'lancamento', v_id, 'perda_aplicada', v_perda, 'perda_bruta', v_bruto,
    'perda_cortada', v_cortado, 'cortado_pelo_dia', v_dia, 'cortado_pelo_piso', v_piso,
    'vale_de_verdade', false, 'simulado', v_sim);
END;
$fn$;

-- O atraso e uma reserva do gestor que ainda pode ser decidida como G0 (sem perda):
-- o lancamento de simulacao nasce com zero ponto e e zerado por UPDATE; nada e apagado.
CREATE OR REPLACE FUNCTION public.extrato_pontos_imutavel()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.tipo = 'atraso' AND NOT OLD.vale_de_verdade AND OLD.pontos <= 0
     AND NEW.user_id = OLD.user_id AND NEW.tipo = OLD.tipo
     AND NEW.atraso_id IS NOT DISTINCT FROM OLD.atraso_id
     AND NEW.estorna_id IS NOT DISTINCT FROM OLD.estorna_id
     AND NOT NEW.vale_de_verdade AND NEW.pontos <= 0 THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'extrato de pontos nao se altera: registre um lancamento de correcao (estorna_id)'
    USING ERRCODE = '42501';
END;
$fn$;

REVOKE ALL ON FUNCTION public.lancar_perda_do_atraso(uuid, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lancar_perda_do_atraso(uuid, text, text, boolean) TO service_role;

-- 6) Abrir o atraso: nasce em proposta, nunca decidido pelo sistema
CREATE OR REPLACE FUNCTION public.abrir_atraso_do_gestor(
  p_sistema text,
  p_tipo text,
  p_tarefa_dono_id uuid,
  p_user_id uuid,
  p_titulo text,
  p_horas_uteis numeric,
  p_dano smallint DEFAULT 0,
  p_origem text DEFAULT 'medido'
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_peso public.pesos_tarefa;
  v_peso_pts integer;
  v_tempo numeric;
  v_id uuid;
  v_etapa text;
  v_grau text;
  v_dias integer;
BEGIN
  IF p_sistema IS NULL OR p_tipo IS NULL OR p_user_id IS NULL OR p_tarefa_dono_id IS NULL THEN
    RAISE EXCEPTION 'E456: sistema, tipo, tarefa e pessoa sao obrigatorios' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_peso FROM public.pesos_tarefa p
   WHERE p.sistema = p_sistema AND p.tipo = p_tipo LIMIT 1;

  v_peso_pts := COALESCE(public.peso_do_caso(v_peso), 2);
  v_tempo := COALESCE(public.atraso_do_dia_util(GREATEST(COALESCE(p_horas_uteis, 0), 0),
                                                COALESCE(v_peso.ajuste_resposta_rapida, false),
                                                COALESCE(v_peso.prazo_minutos, 480) / 60.0), 0);
  v_grau := CASE WHEN COALESCE(p_origem, 'medido') = 'causa_externa' THEN 'G0' ELSE 'G1' END;
  v_dias := GREATEST(0, LEAST(30, COALESCE((public.regra_de_pontos_em_vigor() ->> 'dias_propor')::integer, 2)));

  INSERT INTO public.atraso_pendente_do_gestor AS a (
    sistema, tipo, tarefa_dono_id, user_id, titulo, peso_tarefa_id, peso,
    valor_pontos, atraso_horas_uteis, dias_uteis_atraso, fator_tempo, dano,
    natureza, circunstancia, origem_atraso, grau_proposto, grau_decidido,
    classificar_ate, etapa_do_rito
  ) VALUES (
    p_sistema, p_tipo, p_tarefa_dono_id, p_user_id, COALESCE(NULLIF(p_titulo, ''), p_tipo),
    v_peso.id, v_peso_pts, v_peso_pts * 10,
    GREATEST(COALESCE(p_horas_uteis, 0), 0),
    GREATEST(0, ROUND(GREATEST(COALESCE(p_horas_uteis, 0), 0) / 8.0))::integer,
    v_tempo, LEAST(4, GREATEST(0, COALESCE(p_dano, 0)))::smallint,
    0, 1, COALESCE(p_origem, 'medido'), v_grau, NULL,
    now() + make_interval(days => v_dias), 'proposta'
  )
  ON CONFLICT (sistema, tarefa_dono_id) WHERE tarefa_dono_id IS NOT NULL DO UPDATE
    SET atraso_horas_uteis = GREATEST(a.atraso_horas_uteis, EXCLUDED.atraso_horas_uteis),
        dias_uteis_atraso  = GREATEST(a.dias_uteis_atraso, EXCLUDED.dias_uteis_atraso),
        fator_tempo        = GREATEST(a.fator_tempo, EXCLUDED.fator_tempo),
        dano               = GREATEST(a.dano, EXCLUDED.dano),
        origem_atraso      = CASE WHEN a.origem_atraso = 'medido' THEN EXCLUDED.origem_atraso
                                  ELSE a.origem_atraso END
  RETURNING a.id, a.etapa_do_rito INTO v_id, v_etapa;

  -- Causa externa e causa de fora: zero perda, nada a ouvir.
  IF v_grau = 'G0' THEN
    UPDATE public.atraso_pendente_do_gestor
       SET etapa_do_rito = 'decidido', grau_decidido = 'G0', natureza = 0,
           decidido_em = now(), sem_manifestacao = true,
           motivo = 'causa de fora: fornecedor, transportadora, cliente ou sistema parado'
     WHERE id = v_id;
  END IF;

  RETURN jsonb_build_object(
    'id', v_id, 'etapa', CASE WHEN v_grau = 'G0' THEN 'decidido' ELSE v_etapa END,
    'peso', v_peso_pts, 'valor_pontos', v_peso_pts * 10, 'grau_proposto', v_grau,
    'perda_valendo', false);
END;
$fn$;

REVOKE ALL ON FUNCTION public.abrir_atraso_do_gestor(text, text, uuid, uuid, text, numeric, smallint, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.abrir_atraso_do_gestor(text, text, uuid, uuid, text, numeric, smallint, text)
  TO service_role;

COMMENT ON FUNCTION public.abrir_atraso_do_gestor(text, text, uuid, uuid, text, numeric, smallint, text) IS
  'E456: abre (ou atualiza) o dossie do atraso. Nasce em proposta com G1; causa externa cai em G0 na hora.';

COMMIT;
BEGIN;

-- 7) Dossie: o mesmo documento para o gestor e para a pessoa
CREATE OR REPLACE FUNCTION public.dossie_do_atraso(p_atraso_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  a public.atraso_pendente_do_gestor;
  v_nomes jsonb := '{}'::jsonb;
  v_tarefa jsonb;
  v_anteriores integer := 0;
  v_abertas integer := 0;
  v_vencidas integer := 0;
  v_sete integer := 0;
  v_pontos integer := 0;
  v_pode_ver boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para ver o dossie' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO a FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id;
  IF a.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;

  v_pode_ver := a.user_id = v_uid
    OR public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'rh')
    OR public.has_role(v_uid, 'manager')
    OR a.gestor_id = v_uid OR a.proposto_por = v_uid OR a.decidido_por = v_uid;
  IF NOT v_pode_ver THEN
    RAISE EXCEPTION 'voce nao tem permissao para ver este dossie' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(jsonb_object_agg(p.id::text, p.nome), '{}'::jsonb) INTO v_nomes
    FROM public.perfil_publico(ARRAY[a.user_id, a.gestor_id, a.proposto_por,
                                     a.confirmado_por, a.julgado_por]::uuid[]) p;

  -- A tarefa do kit ja vem sem a descricao: o dossie nao repete o texto livre.
  SELECT to_jsonb(t) - ARRAY['descricao', 'description'] INTO v_tarefa
    FROM public.external_tasks t
   WHERE t.external_id = a.tarefa_dono_id::text
     AND t.external_system = a.sistema
   LIMIT 1;

  SELECT COUNT(*) INTO v_anteriores
    FROM public.atraso_pendente_do_gestor x
   WHERE x.user_id = a.user_id AND x.id <> a.id
     AND x.criado_em >= now() - interval '7 days'
     AND x.origem_atraso = 'medido';

  SELECT COUNT(*) FILTER (WHERE t.completed_at IS NULL) INTO v_abertas
    FROM public.external_tasks t
   WHERE t.user_id = a.user_id;
  SELECT COUNT(*) FILTER (WHERE t.completed_at IS NULL AND t.deadline_at < now()) INTO v_vencidas
    FROM public.external_tasks t
   WHERE t.user_id = a.user_id;
  SELECT COUNT(*) INTO v_sete
    FROM public.external_tasks t
   WHERE t.user_id = a.user_id AND t.completed_at >= now() - interval '7 days';

  SELECT COALESCE(SUM(e.pontos), 0) INTO v_pontos
    FROM public.extrato_pontos e
   WHERE e.user_id = a.user_id AND e.criado_em >= now() - interval '90 days';

  RETURN jsonb_build_object(
    'atraso', jsonb_build_object(
      'id', a.id, 'sistema', a.sistema, 'tipo', a.tipo, 'titulo', a.titulo,
      'user_id', a.user_id, 'gestor_id', a.gestor_id, 'peso', a.peso,
      'valor_pontos', a.valor_pontos, 'atraso_horas_uteis', a.atraso_horas_uteis,
      'dias_uteis_atraso', a.dias_uteis_atraso, 'fator_tempo', a.fator_tempo,
      'dano', a.dano, 'natureza', a.natureza, 'origem_atraso', a.origem_atraso,
      'grau_proposto', a.grau_proposto, 'grau_decidido', a.grau_decidido,
      'motivo', a.motivo, 'etapa', a.etapa_do_rito,
      'proposta_grau', a.proposta_grau, 'proposta_motivo', a.proposta_motivo,
      'proposta_evidencia', a.proposta_evidencia, 'proposto_por', a.proposto_por,
      'proposto_em', a.proposto_em, 'ouvir_ate', a.ouvir_ate,
      'manifestacao', a.manifestacao, 'manifestacao_evidencia', a.manifestacao_evidencia,
      'manifestado_em', a.manifestado_em, 'sem_manifestacao', a.sem_manifestacao,
      'ha_causa_de_processo', a.ha_causa_de_processo,
      'causa_de_processo_texto', a.causa_de_processo_texto,
      'confirmado_por', a.confirmado_por, 'confirmado_em', a.confirmado_em,
      'confirmacao_texto', a.confirmacao_texto, 'contrapor_ate', a.contrapor_ate,
      'contestacao_texto', a.contestacao_texto, 'contestacao_evidencia', a.contestacao_evidencia,
      'contestado_em', a.contestado_em, 'julgar_ate', a.julgar_ate,
      'julgado_por', a.julgado_por, 'julgado_em', a.julgado_em,
      'contestacao_resultado', a.contestacao_resultado,
      'contestacao_motivo', a.contestacao_motivo,
      'decidido_em', a.decidido_em, 'decidido_por', a.decidido_por,
      'decidido_por_rito', a.decidido_por_rito, 'criado_em', a.criado_em),
    'pessoa', jsonb_build_object('id', a.user_id, 'nome', v_nomes ->> a.user_id::text),
    'gestor', CASE WHEN a.gestor_id IS NULL THEN NULL
                   ELSE jsonb_build_object('id', a.gestor_id, 'nome', v_nomes ->> a.gestor_id::text) END,
    'mesmo_dossie', true,
    'linha_do_tempo', jsonb_build_array(
      jsonb_build_object('etapa', 'proposta', 'quando', a.proposto_em, 'grau', a.proposta_grau, 'texto', a.proposta_motivo),
      jsonb_build_object('etapa', 'ouvida', 'quando', a.manifestado_em, 'grau', NULL, 'texto', a.manifestacao),
      jsonb_build_object('etapa', 'confirmacao', 'quando', a.confirmado_em, 'grau', NULL, 'texto', a.confirmacao_texto),
      jsonb_build_object('etapa', 'decidido', 'quando', a.decidido_em, 'grau', a.grau_decidido, 'texto', a.motivo),
      jsonb_build_object('etapa', 'contestado', 'quando', a.contestado_em, 'grau', NULL, 'texto', a.contestacao_texto),
      jsonb_build_object('etapa', 'encerrado', 'quando', a.julgado_em, 'grau', a.contestacao_resultado, 'texto', a.contestacao_motivo)
    ),
    'tarefa', v_tarefa,
    'etapas_anteriores', v_anteriores,
    'carga_da_pessoa', jsonb_build_object('abertas', v_abertas, 'vencidas', v_vencidas,
                                          'concluidas_7_dias', v_sete),
    'pontos_90_dias', v_pontos,
    'perda_simulada', public.perda_do_atraso(a.id, NULL),
    'perda_lancada', (SELECT COALESCE(SUM(e.pontos), 0) FROM public.extrato_pontos e
                       WHERE e.atraso_id = a.id AND e.tipo = 'atraso' AND NOT e.vale_de_verdade),
    'pode_propor', a.etapa_do_rito = 'proposta' AND a.decidido_em IS NULL
                   AND (public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'rh')
                        OR public.has_role(v_uid, 'manager')) AND a.user_id <> v_uid,
    'pode_manifestar', a.user_id = v_uid AND a.etapa_do_rito IN ('proposta', 'ouvida', 'confirmacao')
                       AND a.manifestado_em IS NULL,
    'pode_decidir', a.etapa_do_rito IN ('proposta', 'ouvida', 'confirmacao') AND a.decidido_em IS NULL
                    AND (public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'rh')
                         OR public.has_role(v_uid, 'manager')) AND a.user_id <> v_uid,
    'pode_confirmar', a.etapa_do_rito = 'confirmacao' AND public.pode_ser_segunda_pessoa(v_uid)
                      AND v_uid NOT IN (COALESCE(a.proposto_por, '00000000-0000-0000-0000-000000000000'::uuid),
                                        COALESCE(a.decidido_por, '00000000-0000-0000-0000-000000000000'::uuid),
                                        COALESCE(a.gestor_id, '00000000-0000-0000-0000-000000000000'::uuid)),
    'pode_contestar', a.user_id = v_uid AND a.etapa_do_rito = 'decidido'
                      AND a.contrapor_ate IS NOT NULL AND now() < a.contrapor_ate
                      AND a.grau_decidido <> 'G0',
    'pode_julgar', a.etapa_do_rito = 'contestado' AND public.pode_ser_segunda_pessoa(v_uid)
                   AND v_uid NOT IN (COALESCE(a.decidido_por, '00000000-0000-0000-0000-000000000000'::uuid),
                                     COALESCE(a.proposto_por, '00000000-0000-0000-0000-000000000000'::uuid),
                                     COALESCE(a.gestor_id, '00000000-0000-0000-0000-000000000000'::uuid)),
    'quem_fez_o_que', v_nomes);
END;
$fn$;

REVOKE ALL ON FUNCTION public.dossie_do_atraso(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dossie_do_atraso(uuid) TO authenticated, service_role;

-- 8) Proposta de grau (o gestor propoe; G0 decide na hora)
CREATE OR REPLACE FUNCTION public.propor_grau_do_atraso(
  p_atraso_id uuid,
  p_grau text,
  p_motivo text,
  p_evidencia text DEFAULT NULL,
  p_ha_causa_de_processo boolean DEFAULT NULL,
  p_causa_de_processo_texto text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  a public.atraso_pendente_do_gestor;
  v_motivo text := NULLIF(btrim(COALESCE(p_motivo, '')), '');
  v_dias integer;
  v_melhorias uuid[];
  v_melhoria uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para propor grau' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'rh')
          OR public.has_role(v_uid, 'manager')) THEN
    RAISE EXCEPTION 'somente gestor, RH ou direcao propoe grau' USING ERRCODE = '42501';
  END IF;
  IF p_grau NOT IN ('G0', 'G1', 'G2a', 'G2b', 'G2c', 'G3', 'G4') THEN
    RAISE EXCEPTION 'grau invalido: use G0, G1, G2a, G2b, G2c, G3 ou G4' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO a FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id FOR UPDATE;
  IF a.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF a.decidido_em IS NOT NULL OR a.etapa_do_rito = 'decidido' THEN
    RAISE EXCEPTION 'este atraso ja foi decidido' USING ERRCODE = '22023';
  END IF;
  IF a.user_id = v_uid AND NOT public.has_role(v_uid, 'admin') THEN
    RAISE EXCEPTION 'quem atrasou nao propoe grau sobre o proprio atraso' USING ERRCODE = '42501';
  END IF;
  IF v_motivo IS NULL THEN
    RAISE EXCEPTION 'a proposta exige motivo escrito' USING ERRCODE = '22023';
  END IF;
  IF p_grau <> 'G0' AND NULLIF(btrim(COALESCE(p_evidencia, '')), '') IS NULL THEN
    RAISE EXCEPTION 'grau diferente de G0 exige evidencia (link, documento ou fato)' USING ERRCODE = '22023';
  END IF;
  IF p_grau IN ('G3', 'G4') AND p_ha_causa_de_processo IS NULL AND a.ha_causa_de_processo IS NULL THEN
    RAISE EXCEPTION 'reincidencia e caso intencional exigem responder antes se ha causa de processo' USING ERRCODE = '22023';
  END IF;

  -- G3 com causa de processo: quem propos respondeu e a falha e do processo.
  IF p_grau = 'G3' AND COALESCE(p_ha_causa_de_processo, a.ha_causa_de_processo, false) THEN
    p_grau := 'G1';
    v_motivo := v_motivo || ' | reincidencia com causa de processo: volta a G1 e abre melhoria de processo';
    p_evidencia := COALESCE(NULLIF(btrim(COALESCE(p_causa_de_processo_texto, '')), ''), p_evidencia);
  END IF;

  UPDATE public.atraso_pendente_do_gestor
     SET gestor_id = COALESCE(a.gestor_id, v_uid),
         proposta_grau = p_grau,
         proposta_motivo = v_motivo,
         proposta_evidencia = p_evidencia,
         proposto_por = v_uid,
         proposto_em = now(),
         ha_causa_de_processo = CASE WHEN p_grau IN ('G3', 'G4')
                                     THEN COALESCE(p_ha_causa_de_processo, a.ha_causa_de_processo)
                                     ELSE a.ha_causa_de_processo END,
         causa_de_processo_texto = COALESCE(NULLIF(btrim(COALESCE(p_causa_de_processo_texto, '')), ''),
                                            a.causa_de_processo_texto)
   WHERE id = p_atraso_id;

  -- G0 (causa de fora) e decisao imediata, sem perda.
  IF p_grau = 'G0' THEN
    UPDATE public.atraso_pendente_do_gestor
       SET grau_decidido = 'G0', natureza = 0, decidido_em = now(), decidido_por = v_uid,
           decidido_por_rito = v_uid, motivo = v_motivo, etapa_do_rito = 'decidido',
           sem_manifestacao = true
     WHERE id = p_atraso_id;
    PERFORM public.lancar_perda_do_atraso(p_atraso_id, 'G0', v_motivo, false);
    RETURN jsonb_build_object('id', p_atraso_id, 'etapa', 'decidido', 'grau', 'G0',
                              'exige_ouvida', false, 'perda_aplicada', 0, 'vale_de_verdade', false);
  END IF;

  v_dias := GREATEST(0, COALESCE((public.regra_de_pontos_em_vigor() ->> 'dias_ouvir')::integer, 2));

  IF public.grau_exige_ouvida(p_grau) THEN
    UPDATE public.atraso_pendente_do_gestor
       SET etapa_do_rito = 'ouvida', ouvir_ate = now() + make_interval(days => v_dias)
     WHERE id = p_atraso_id;
  ELSE
    UPDATE public.atraso_pendente_do_gestor
       SET etapa_do_rito = 'ouvida', ouvir_ate = now() + make_interval(days => v_dias)
     WHERE id = p_atraso_id;
  END IF;

  -- G2a: falta de preparo nao vira punicao; abre treinamento.
  IF p_grau = 'G2a' THEN
    INSERT INTO public.rito_da_natureza_melhoria (atraso_id, sistema, tipo, user_id, gestor_id, destino,
                                                 motivo, vence_em)
    VALUES (p_atraso_id, a.sistema, a.tipo, a.user_id, v_uid, 'treinamento', v_motivo,
            now() + interval '5 days')
    RETURNING id INTO v_melhoria;
    UPDATE public.atraso_pendente_do_gestor SET melhoria_id = v_melhoria WHERE id = p_atraso_id;
  END IF;

  RETURN jsonb_build_object('id', p_atraso_id, 'etapa', 'ouvida', 'grau', p_grau,
                            'exige_ouvida', public.grau_exige_ouvida(p_grau),
                            'ouvir_ate', (SELECT ouvir_ate FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id),
                            'melhoria_id', (SELECT melhoria_id FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id),
                            'perda_simulada', public.perda_do_atraso(p_atraso_id, p_grau),
                            'vale_de_verdade', false);
END;
$fn$;

REVOKE ALL ON FUNCTION public.propor_grau_do_atraso(uuid, text, text, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.propor_grau_do_atraso(uuid, text, text, text, boolean, text) TO authenticated, service_role;
DROP FUNCTION IF EXISTS public.propor_grau_do_atraso(uuid, text, text, text);

-- 9) Manifestacao da pessoa ouvida (pode anexar evidencia e responder causa de processo)
CREATE OR REPLACE FUNCTION public.manifestar_no_atraso(
  p_atraso_id uuid,
  p_manifestacao text,
  p_evidencia text DEFAULT NULL,
  p_ha_causa_de_processo boolean DEFAULT NULL,
  p_causa_de_processo_texto text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  a public.atraso_pendente_do_gestor;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para se manifestar' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO a FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id FOR UPDATE;
  IF a.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF a.user_id <> v_uid THEN
    RAISE EXCEPTION 'somente a propria pessoa ouvida se manifesta' USING ERRCODE = '42501';
  END IF;
  IF a.etapa_do_rito NOT IN ('proposta', 'ouvida', 'confirmacao') THEN
    RAISE EXCEPTION 'este atraso nao esta em fase de ouvir' USING ERRCODE = '22023';
  END IF;
  IF NULLIF(btrim(COALESCE(p_manifestacao, '')), '') IS NULL THEN
    RAISE EXCEPTION 'escreva a sua versao dos fatos' USING ERRCODE = '22023';
  END IF;

  UPDATE public.atraso_pendente_do_gestor
     SET manifestacao = btrim(p_manifestacao),
         manifestacao_evidencia = NULLIF(btrim(COALESCE(p_evidencia, '')), ''),
         manifestado_em = COALESCE(manifestado_em, now()),
         sem_manifestacao = false,
         ha_causa_de_processo = COALESCE(p_ha_causa_de_processo, ha_causa_de_processo),
         causa_de_processo_texto = COALESCE(p_causa_de_processo_texto, causa_de_processo_texto),
         etapa_do_rito = CASE WHEN etapa_do_rito = 'proposta' THEN 'ouvida' ELSE etapa_do_rito END
   WHERE id = p_atraso_id;

  RETURN jsonb_build_object('id', p_atraso_id, 'manifestado', true,
                            'etapa', (SELECT etapa_do_rito FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id));
END;
$fn$;

REVOKE ALL ON FUNCTION public.manifestar_no_atraso(uuid, text, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manifestar_no_atraso(uuid, text, text, boolean, text) TO authenticated, service_role;

COMMIT;
BEGIN;

-- 10) Decidir o atraso (o gestor; G3/G4 com causa de processo e sem segunda pessoa vao para confirmacao)
CREATE OR REPLACE FUNCTION public.decidir_atraso(
  p_atraso_id uuid,
  p_grau text DEFAULT NULL,
  p_motivo text DEFAULT NULL,
  p_ha_causa_de_processo boolean DEFAULT NULL,
  p_causa_de_processo_texto text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  a public.atraso_pendente_do_gestor;
  v_grau text;
  v_motivo text;
  v_dias integer;
  v_conta jsonb;
  v_melhoria uuid;
  v_etapa text;
  v_nat smallint;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para decidir' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'rh')
          OR public.has_role(v_uid, 'manager')) THEN
    RAISE EXCEPTION 'somente gestor, RH ou direcao decide' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO a FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id FOR UPDATE;
  IF a.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF a.user_id = v_uid AND NOT public.has_role(v_uid, 'admin') THEN
    RAISE EXCEPTION 'quem atrasou nao decide o proprio atraso' USING ERRCODE = '42501';
  END IF;
  IF a.decidido_em IS NOT NULL OR a.etapa_do_rito = 'decidido' THEN
    RAISE EXCEPTION 'este atraso ja foi decidido' USING ERRCODE = '22023';
  END IF;

  v_grau := COALESCE(NULLIF(p_grau, ''), a.proposta_grau, 'G1');
  IF v_grau NOT IN ('G0', 'G1', 'G2a', 'G2b', 'G2c', 'G3', 'G4') THEN
    RAISE EXCEPTION 'grau invalido: use G0, G1, G2a, G2b, G2c, G3 ou G4' USING ERRCODE = '22023';
  END IF;
  v_motivo := COALESCE(NULLIF(btrim(COALESCE(p_motivo, '')), ''), a.proposta_motivo,
                       'decisao do gestor no rito do atraso');

  -- A pessoa precisa ser ouvida antes de G2b/G2c/G3/G4.
  IF public.grau_exige_ouvida(v_grau) THEN
    IF a.manifestado_em IS NULL
       AND (a.etapa_do_rito = 'proposta' OR a.ouvir_ate IS NULL OR now() < a.ouvir_ate) THEN
      RAISE EXCEPTION 'este grau exige ouvir a pessoa primeiro: o prazo para ela se manifestar vai ate %',
        COALESCE(to_char(a.ouvir_ate AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI'), 'o prazo')
        USING ERRCODE = '22023';
    END IF;
  END IF;

  -- G3 (reincidencia): obrigatorio responder se ha causa de processo.
  IF v_grau = 'G3' THEN
    IF COALESCE(p_ha_causa_de_processo, a.ha_causa_de_processo) IS NULL THEN
      RAISE EXCEPTION 'reincidencia exige responder se ha causa de processo' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Causa de processo: a falha e do processo, nao da pessoa. Volta a G1 e abre melhoria.
  IF v_grau = 'G3' AND COALESCE(p_ha_causa_de_processo, a.ha_causa_de_processo, false) THEN
    v_grau := 'G1';
    INSERT INTO public.rito_da_natureza_melhoria (atraso_id, sistema, tipo, user_id, gestor_id, destino,
                                                 motivo, vence_em)
    VALUES (p_atraso_id, a.sistema, a.tipo, a.user_id, COALESCE(a.gestor_id, v_uid), 'processo',
            COALESCE(NULLIF(btrim(COALESCE(p_causa_de_processo_texto, a.causa_de_processo_texto, '')), ''),
                     v_motivo),
            now() + interval '10 days')
    RETURNING id INTO v_melhoria;
    v_motivo := v_motivo || ' | reincidencia com causa de processo: volta a G1 e abre melhoria de processo';
  END IF;

  UPDATE public.atraso_pendente_do_gestor
     SET ha_causa_de_processo = COALESCE(p_ha_causa_de_processo, ha_causa_de_processo),
         causa_de_processo_texto = COALESCE(NULLIF(btrim(COALESCE(p_causa_de_processo_texto, '')), ''),
                                            causa_de_processo_texto),
         melhoria_id = COALESCE(v_melhoria, melhoria_id)
   WHERE id = p_atraso_id;

  v_dias := GREATEST(0, COALESCE((public.regra_de_pontos_em_vigor() ->> 'dias_contestar')::integer, 5));

  -- G3/G4 exigem segunda pessoa (RH/DP ou direcao), nunca o proprio gestor.
  IF public.grau_exige_segunda_pessoa(v_grau) AND NOT public.pode_ser_segunda_pessoa(v_uid) THEN
    UPDATE public.atraso_pendente_do_gestor
       SET proposta_grau = v_grau, proposta_motivo = v_motivo, proposta_evidencia = COALESCE(proposta_evidencia, p_causa_de_processo_texto),
           decidido_por = v_uid, decidido_em = NULL,
           etapa_do_rito = 'confirmacao',
           sem_manifestacao = (manifestado_em IS NULL),
           gestor_id = COALESCE(gestor_id, v_uid)
     WHERE id = p_atraso_id;
    RETURN jsonb_build_object('id', p_atraso_id, 'etapa', 'confirmacao', 'grau', v_grau,
                              'confirmacao_necessaria', true, 'decidido', false,
                              'melhoria_id', v_melhoria, 'vale_de_verdade', false);
  END IF;

  v_nat := CASE v_grau WHEN 'G0' THEN 0 WHEN 'G1' THEN 1 WHEN 'G2a' THEN 2
                       WHEN 'G2b' THEN 2 WHEN 'G2c' THEN 2 WHEN 'G3' THEN 3 ELSE 4 END;

  UPDATE public.atraso_pendente_do_gestor
     SET grau_decidido = v_grau,
         proposta_grau = COALESCE(proposta_grau, v_grau),
         natureza = v_nat,
         decidido_em = now(),
         decidido_por = COALESCE(decidido_por, v_uid),
         decidido_por_rito = v_uid,
         motivo = v_motivo,
         sem_manifestacao = (manifestado_em IS NULL),
         etapa_do_rito = 'decidido',
         contrapor_ate = CASE WHEN v_grau = 'G0' THEN NULL
                              ELSE now() + make_interval(days => v_dias) END
   WHERE id = p_atraso_id;

  v_conta := public.lancar_perda_do_atraso(p_atraso_id, v_grau, v_motivo, false);

  -- G3 confirmado por segunda pessoa abre acompanhamento.
  IF v_grau = 'G3' AND v_melhoria IS NULL THEN
    INSERT INTO public.rito_da_natureza_melhoria (atraso_id, sistema, tipo, user_id, gestor_id, destino,
                                                 motivo, vence_em)
    VALUES (p_atraso_id, a.sistema, a.tipo, a.user_id, COALESCE(a.gestor_id, v_uid), 'acompanhamento',
            v_motivo, now() + interval '5 days')
    RETURNING id INTO v_melhoria;
    UPDATE public.atraso_pendente_do_gestor SET melhoria_id = v_melhoria WHERE id = p_atraso_id;
  END IF;

  SELECT etapa_do_rito INTO v_etapa FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id;

  RETURN jsonb_build_object(
    'id', p_atraso_id, 'etapa', v_etapa, 'grau', v_grau, 'decidido', true,
    'confirmacao_necessaria', false, 'melhoria_id', v_melhoria,
    'conta', v_conta, 'perda_aplicada', v_conta -> 'perda_aplicada',
    'contrapor_ate', (SELECT contrapor_ate FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id),
    'vale_de_verdade', false);
END;
$fn$;

REVOKE ALL ON FUNCTION public.decidir_atraso(uuid, text, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decidir_atraso(uuid, text, text, boolean, text) TO authenticated, service_role;

-- 11) Segunda pessoa confirma ou recusa G3/G4
CREATE OR REPLACE FUNCTION public.confirmar_grau_do_atraso(
  p_atraso_id uuid,
  p_confirmar boolean,
  p_texto text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  a public.atraso_pendente_do_gestor;
  v_grau text;
  v_motivo text;
  v_dias integer;
  v_conta jsonb;
  v_melhoria uuid;
BEGIN
  IF NOT public.pode_ser_segunda_pessoa(v_uid) THEN
    RAISE EXCEPTION 'somente RH/DP ou direcao confirma G3/G4' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO a FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id FOR UPDATE;
  IF a.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF v_uid IN (COALESCE(a.proposto_por, '00000000-0000-0000-0000-000000000000'::uuid),
               COALESCE(a.decidido_por, '00000000-0000-0000-0000-000000000000'::uuid),
               COALESCE(a.gestor_id, '00000000-0000-0000-0000-000000000000'::uuid)) THEN
    RAISE EXCEPTION 'quem propoe ou decide nao confirma' USING ERRCODE = '42501';
  END IF;
  IF a.etapa_do_rito <> 'confirmacao' THEN
    RAISE EXCEPTION 'este atraso nao esta aguardando confirmacao' USING ERRCODE = '22023';
  END IF;

  v_dias := GREATEST(0, COALESCE((public.regra_de_pontos_em_vigor() ->> 'dias_contestar')::integer, 5));

  IF NOT COALESCE(p_confirmar, false) THEN
    v_grau := 'G1';
    v_motivo := 'confirmacao recusada pela segunda pessoa: o atraso volta para G1';
  ELSE
    v_grau := a.proposta_grau;
    v_motivo := COALESCE(a.proposta_motivo, 'confirmado pela segunda pessoa');
  END IF;

  UPDATE public.atraso_pendente_do_gestor
     SET grau_decidido = v_grau,
         natureza = CASE v_grau WHEN 'G1' THEN 1 WHEN 'G3' THEN 3 ELSE 4 END,
         confirmado_por = v_uid, confirmado_em = now(),
         confirmacao_texto = NULLIF(btrim(COALESCE(p_texto, '')), ''),
         decidido_em = COALESCE(decidido_em, now()),
         decidido_por_rito = v_uid,
         motivo = COALESCE(NULLIF(btrim(COALESCE(p_texto, '')), ''), v_motivo),
         etapa_do_rito = 'decidido',
         contrapor_ate = now() + make_interval(days => v_dias)
   WHERE id = p_atraso_id;

  -- G3/G4 homologados passam dos tetos (2a pessoa); G4 nao tem teto por tarefa.
  v_conta := public.lancar_perda_do_atraso(p_atraso_id, v_grau,
                COALESCE(NULLIF(btrim(COALESCE(p_texto, '')), ''), v_motivo), true);

  IF v_grau = 'G3' AND a.melhoria_id IS NULL THEN
    INSERT INTO public.rito_da_natureza_melhoria (atraso_id, sistema, tipo, user_id, gestor_id, destino,
                                                 motivo, vence_em)
    VALUES (p_atraso_id, a.sistema, a.tipo, a.user_id, COALESCE(a.gestor_id, v_uid), 'acompanhamento',
            COALESCE(a.proposta_motivo, 'confirmado pela segunda pessoa'), now() + interval '5 days')
    RETURNING id INTO v_melhoria;
    UPDATE public.atraso_pendente_do_gestor SET melhoria_id = v_melhoria WHERE id = p_atraso_id;
  END IF;

  RETURN jsonb_build_object('id', p_atraso_id, 'etapa', 'decidido', 'grau', v_grau,
                            'confirmado', v_grau = a.proposta_grau,
                            'conta', v_conta, 'perda_aplicada', v_conta -> 'perda_aplicada',
                            'vale_de_verdade', false);
END;
$fn$;

REVOKE ALL ON FUNCTION public.confirmar_grau_do_atraso(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirmar_grau_do_atraso(uuid, boolean, text) TO authenticated, service_role;

-- 12) Contestacao da pessoa
CREATE OR REPLACE FUNCTION public.contestar_atraso(
  p_atraso_id uuid,
  p_motivo text,
  p_evidencia text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  a public.atraso_pendente_do_gestor;
  v_dias integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para contestar' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO a FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id FOR UPDATE;
  IF a.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF a.user_id <> v_uid THEN
    RAISE EXCEPTION 'somente a propria pessoa contesta o proprio atraso' USING ERRCODE = '42501';
  END IF;
  IF NULLIF(btrim(COALESCE(p_motivo, '')), '') IS NULL THEN
    RAISE EXCEPTION 'a contestacao exige motivo escrito' USING ERRCODE = '22023';
  END IF;
  IF a.etapa_do_rito = 'contestado' THEN
    RAISE EXCEPTION 'este atraso ja foi contestado e aguarda julgamento' USING ERRCODE = '22023';
  END IF;
  IF a.etapa_do_rito <> 'decidido' THEN
    RAISE EXCEPTION 'so e possivel contestar um atraso ja decidido' USING ERRCODE = '22023';
  END IF;
  IF a.contrapor_ate IS NULL OR now() > a.contrapor_ate THEN
    RAISE EXCEPTION 'prazo para contestar encerrado (era ate %)',
      to_char(a.contrapor_ate AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI')
      USING ERRCODE = '22023';
  END IF;

  v_dias := GREATEST(0, COALESCE((public.regra_de_pontos_em_vigor() ->> 'dias_julgar')::integer, 3));

  UPDATE public.atraso_pendente_do_gestor
     SET etapa_do_rito = 'contestado',
         contestacao_texto = btrim(p_motivo),
         contestacao_evidencia = NULLIF(btrim(COALESCE(p_evidencia, '')), ''),
         contestado_em = now(),
         julgar_ate = now() + make_interval(days => v_dias),
         contestacao_resultado = NULL
   WHERE id = p_atraso_id;

  RETURN jsonb_build_object('id', p_atraso_id, 'etapa', 'contestado',
                            'julgar_ate', (SELECT julgar_ate FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id));
END;
$fn$;

REVOKE ALL ON FUNCTION public.contestar_atraso(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.contestar_atraso(uuid, text, text) TO authenticated, service_role;

-- 13) Estorno da perda (contestacao aceita ou automatica por decurso de prazo)
CREATE OR REPLACE FUNCTION public.estornar_perda_do_atraso(
  p_atraso_id uuid,
  p_motivo text,
  p_quem uuid,
  p_resultado text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  a public.atraso_pendente_do_gestor;
  v_perda public.extrato_pontos;
  v_novo uuid;
  v_txt text;
BEGIN
  IF p_resultado NOT IN ('aceita', 'automatica') THEN
    RAISE EXCEPTION 'resultado invalido: aceita ou automatica' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO a FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id FOR UPDATE;
  IF a.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_perda FROM public.extrato_pontos e
   WHERE e.atraso_id = a.id AND e.tipo = 'atraso'
     AND NOT EXISTS (SELECT 1 FROM public.extrato_pontos r WHERE r.estorna_id = e.id)
   ORDER BY e.criado_em DESC LIMIT 1;

  v_txt := CASE p_resultado
             WHEN 'aceita' THEN 'Contestacao aceita: perda do atraso estornada.'
             ELSE 'Ninguem julgou a contestacao no prazo: vale a favor da pessoa, perda estornada.'
           END;

  -- Sem perda lancada nao ha o que estornar, mas o rito fecha e a trilha fica.
  IF v_perda.id IS NOT NULL AND v_perda.pontos <> 0 THEN
    INSERT INTO public.extrato_pontos (
      user_id, tipo, pontos, atraso_id, estorna_id, pontos_brutos, pontos_cortados_pelo_teto,
      vale_de_verdade, explicacao, conta_aberta)
    VALUES (
      v_perda.user_id, 'estorno_perda', -v_perda.pontos, a.id, v_perda.id,
      -v_perda.pontos_brutos, -v_perda.pontos_cortados_pelo_teto, false,
      v_txt || COALESCE(' Motivo: ' || p_motivo, ''),
      jsonb_build_object('resultado', p_resultado, 'grau', a.grau_decidido, 'etapa', 'encerrado'))
    RETURNING id INTO v_novo;
  ELSIF a.contestado_em IS NOT NULL THEN
    INSERT INTO public.extrato_pontos (
      user_id, tipo, pontos, atraso_id, estorna_id, pontos_brutos, pontos_cortados_pelo_teto,
      vale_de_verdade, explicacao, conta_aberta)
    VALUES (
      a.user_id, 'estorno_perda', 0, a.id, NULL, 0, 0, false,
      v_txt || COALESCE(' Motivo: ' || p_motivo, '') || ' (nada a devolver: o atraso nao tinha perda lancada)',
      jsonb_build_object('resultado', p_resultado, 'grau', a.grau_decidido, 'etapa', 'encerrado',
                         'sem_perda_lancada', true))
    RETURNING id INTO v_novo;
  END IF;

  UPDATE public.atraso_pendente_do_gestor
     SET etapa_do_rito = 'encerrado',
         contestacao_resultado = p_resultado,
         contestacao_motivo = NULLIF(btrim(COALESCE(p_motivo, '')), ''),
         julgado_por = p_quem,
         julgado_em = now()
   WHERE id = p_atraso_id;

  RETURN jsonb_build_object('id', p_atraso_id, 'etapa', 'encerrado', 'resultado', p_resultado,
                            'estorno_id', v_novo, 'pontos_estornados',
                            CASE WHEN v_novo IS NULL THEN 0 ELSE -v_perda.pontos END);
END;
$fn$;

REVOKE ALL ON FUNCTION public.estornar_perda_do_atraso(uuid, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.estornar_perda_do_atraso(uuid, text, uuid, text) TO service_role;

-- 14) Julgamento da contestacao (segunda pessoa: RH/DP ou direcao)
CREATE OR REPLACE FUNCTION public.julgar_contestacao_do_atraso(
  p_atraso_id uuid,
  p_aceitar boolean,
  p_texto text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  a public.atraso_pendente_do_gestor;
  v_res jsonb;
BEGIN
  IF NOT public.pode_ser_segunda_pessoa(v_uid) THEN
    RAISE EXCEPTION 'somente RH/DP ou direcao julga contestacao' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO a FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id FOR UPDATE;
  IF a.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF v_uid IN (COALESCE(a.decidido_por, '00000000-0000-0000-0000-000000000000'::uuid),
               COALESCE(a.proposto_por, '00000000-0000-0000-0000-000000000000'::uuid),
               COALESCE(a.gestor_id, '00000000-0000-0000-0000-000000000000'::uuid)) THEN
    RAISE EXCEPTION 'quem decidiu o atraso nao julga a contestacao' USING ERRCODE = '42501';
  END IF;
  IF a.etapa_do_rito <> 'contestado' THEN
    RAISE EXCEPTION 'este atraso nao tem contestacao para julgar' USING ERRCODE = '22023';
  END IF;

  IF COALESCE(p_aceitar, false) THEN
    v_res := public.estornar_perda_do_atraso(p_atraso_id,
               COALESCE(NULLIF(btrim(COALESCE(p_texto, '')), ''), a.contestacao_texto), v_uid, 'aceita');
  ELSE
    UPDATE public.atraso_pendente_do_gestor
       SET etapa_do_rito = 'encerrado', contestacao_resultado = 'recusada',
           contestacao_motivo = COALESCE(NULLIF(btrim(COALESCE(p_texto, '')), ''), 'contestacao recusada'),
           julgado_por = v_uid, julgado_em = now()
     WHERE id = p_atraso_id;
    v_res := jsonb_build_object('id', p_atraso_id, 'etapa', 'encerrado', 'resultado', 'recusada',
                                'estorno_id', NULL, 'pontos_estornados', 0);
  END IF;

  RETURN v_res;
END;
$fn$;

REVOKE ALL ON FUNCTION public.julgar_contestacao_do_atraso(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.julgar_contestacao_do_atraso(uuid, boolean, text) TO authenticated, service_role;

COMMIT;
BEGIN;

-- 15) Filas para o gestor/RH
DROP FUNCTION IF EXISTS public.atrasos_a_classificar(integer);
CREATE OR REPLACE FUNCTION public.atrasos_a_classificar(p_limite integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_admin boolean;
  v_res jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para ver os atrasos a classificar' USING ERRCODE = '42501';
  END IF;
  v_admin := public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'rh');
  IF NOT v_admin AND NOT public.has_role(v_uid, 'manager') THEN
    RAISE EXCEPTION 'somente gestor, RH ou direcao ve os atrasos a classificar' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(jsonb_agg(x.j ORDER BY x.criado_em ASC), '[]'::jsonb) INTO v_res
    FROM (
      SELECT jsonb_build_object(
               'id', a.id, 'sistema', a.sistema, 'tipo', a.tipo, 'titulo', a.titulo,
               'user_id', a.user_id, 'gestor_id', a.gestor_id,
               'pessoa_nome', pn.nome, 'gestor_nome', pg.nome,
               'peso', a.peso, 'valor_pontos', a.valor_pontos,
               'atraso_horas_uteis', a.atraso_horas_uteis, 'dano', a.dano,
               'origem_atraso', a.origem_atraso, 'natureza', a.natureza,
               'grau_proposto', a.grau_proposto, 'grau_decidido', a.grau_decidido,
               'proposta_grau', a.proposta_grau, 'proposta_motivo', a.proposta_motivo,
               'etapa_do_rito', a.etapa_do_rito, 'classificar_ate', a.classificar_ate,
               'ouvir_ate', a.ouvir_ate, 'contrapor_ate', a.contrapor_ate,
               'criado_em', a.criado_em,
               'atrasado', (a.ouvir_ate IS NOT NULL AND a.ouvir_ate < now()),
               'sem_manifestacao', a.sem_manifestacao,
               'perda_simulada', public.perda_do_atraso(a.id, NULL)) AS j,
             a.criado_em
        FROM public.atraso_pendente_do_gestor a
        LEFT JOIN LATERAL public.perfil_publico(ARRAY[a.user_id]::uuid[]) pn ON true
        LEFT JOIN LATERAL public.perfil_publico(ARRAY[a.gestor_id]::uuid[]) pg ON true
       WHERE a.decidido_em IS NULL
         AND a.etapa_do_rito IN ('proposta', 'ouvida', 'confirmacao')
         AND a.criado_em >= now() - interval '30 days'
         AND (v_admin OR a.user_id <> v_uid)
       LIMIT GREATEST(1, LEAST(COALESCE(p_limite, 30), 100))
    ) x;
  RETURN v_res;
END;
$fn$;


REVOKE ALL ON FUNCTION public.atrasos_a_classificar(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.atrasos_a_classificar(integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.ritos_a_julgar(p_limite integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_res jsonb;
BEGIN
  IF NOT public.pode_ser_segunda_pessoa(v_uid) THEN
    RAISE EXCEPTION 'somente RH/DP ou direcao ve a fila de julgamento' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(jsonb_agg(x.j ORDER BY x.prazo ASC NULLS LAST), '[]'::jsonb) INTO v_res
    FROM (
      SELECT jsonb_build_object(
               'id', a.id, 'sistema', a.sistema, 'tipo', a.tipo, 'titulo', a.titulo,
               'user_id', a.user_id, 'etapa_do_rito', a.etapa_do_rito,
               'proposta_grau', a.proposta_grau, 'grau_decidido', a.grau_decidido,
               'proposta_motivo', a.proposta_motivo, 'manifestacao', a.manifestacao,
               'contestacao_texto', a.contestacao_texto,
               'contestacao_evidencia', a.contestacao_evidencia,
               'contestado_em', a.contestado_em, 'julgar_ate', a.julgar_ate,
               'proposto_em', a.proposto_em, 'ouvir_ate', a.ouvir_ate,
               'gestor_id', a.gestor_id, 'proposto_por', a.proposto_por,
               'decidido_por', a.decidido_por,
               'prazo', CASE WHEN a.etapa_do_rito = 'contestado' THEN a.julgar_ate ELSE a.ouvir_ate END) AS j,
             CASE WHEN a.etapa_do_rito = 'contestado' THEN a.julgar_ate ELSE a.ouvir_ate END AS prazo
        FROM public.atraso_pendente_do_gestor a
       WHERE a.etapa_do_rito IN ('contestado', 'confirmacao')
         AND NOT (v_uid IN (COALESCE(a.proposto_por, '00000000-0000-0000-0000-000000000000'::uuid),
                            COALESCE(a.decidido_por, '00000000-0000-0000-0000-000000000000'::uuid),
                            COALESCE(a.gestor_id, '00000000-0000-0000-0000-000000000000'::uuid)))
       LIMIT GREATEST(1, LEAST(COALESCE(p_limite, 30), 100))
    ) x;
  RETURN v_res;
END;
$fn$;

REVOKE ALL ON FUNCTION public.ritos_a_julgar(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ritos_a_julgar(integer) TO authenticated, service_role;

-- 16) Vencer o prazo dos ritos (cron diario)
CREATE OR REPLACE FUNCTION public.vencer_ritos_do_atraso()
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  a public.atraso_pendente_do_gestor;
  v_propostas integer := 0;
  v_ouvidas integer := 0;
  v_contestacoes integer := 0;
  v_conta jsonb;
BEGIN
  -- (1) Prazo do gestor vencido: vale G1 em definitivo, porque o sistema nunca
  -- passa de atraso simples sozinho e o gestor nao propos outro grau.
  FOR a IN
    SELECT * FROM public.atraso_pendente_do_gestor
     WHERE etapa_do_rito = 'proposta' AND decidido_em IS NULL
       AND classificar_ate < now()
     FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.atraso_pendente_do_gestor
       SET grau_decidido = 'G1', proposta_grau = COALESCE(proposta_grau, 'G1'),
           proposta_motivo = 'G1 em definitivo: o gestor nao propos grau no prazo',
           natureza = 1, decidido_em = now(), decidido_por = NULL,
           decidido_por_rito = NULL, motivo = 'G1 em definitivo: o gestor nao propos grau no prazo',
           sem_manifestacao = (manifestado_em IS NULL),
           etapa_do_rito = 'decidido',
           contrapor_ate = now() + make_interval(days => GREATEST(0, COALESCE((public.regra_de_pontos_em_vigor() ->> 'dias_contestar')::integer, 5)))
     WHERE id = a.id;
    PERFORM public.lancar_perda_do_atraso(a.id, 'G1',
      'G1 em definitivo: o gestor nao propos grau no prazo', false);
    v_propostas := v_propostas + 1;
  END LOOP;

  -- (2) Pessoa nao se manifestou no prazo: segue para decisao sem manifestacao.
  UPDATE public.atraso_pendente_do_gestor
     SET sem_manifestacao = true
   WHERE etapa_do_rito = 'ouvida' AND manifestado_em IS NULL
     AND ouvir_ate IS NOT NULL AND ouvir_ate < now();
  GET DIAGNOSTICS v_ouvidas = ROW_COUNT;

  -- (3) Contestacao sem julgamento no prazo: vale a favor da pessoa.
  FOR a IN
    SELECT * FROM public.atraso_pendente_do_gestor
     WHERE etapa_do_rito = 'contestado' AND julgar_ate IS NOT NULL AND julgar_ate < now()
     FOR UPDATE SKIP LOCKED
  LOOP
    PERFORM public.estornar_perda_do_atraso(a.id, 'ninguem julgou a contestacao no prazo',
      NULL, 'automatica');
    v_contestacoes := v_contestacoes + 1;
  END LOOP;

  RETURN jsonb_build_object('propostas_vencidas', v_propostas, 'ouvidas_sem_resposta', v_ouvidas,
                            'contestacoes_vencidas', v_contestacoes);
END;
$fn$;

REVOKE ALL ON FUNCTION public.vencer_ritos_do_atraso() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vencer_ritos_do_atraso() TO service_role;

-- 17) Estorno em cascata do ganho da tarefa (reaberta ou cancelada)
CREATE OR REPLACE FUNCTION public.estornar_da_tarefa(
  p_user_id uuid,
  p_tipo text,
  p_motivo text,
  p_cancelar_perdas boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  e public.extrato_pontos;
  v_n integer := 0;
  v_p integer := 0;
  v_pontos integer := 0;
BEGIN
  IF NULLIF(btrim(COALESCE(p_motivo, '')), '') IS NULL THEN
    p_motivo := 'estorno da tarefa';
  END IF;

  FOR e IN
    SELECT * FROM public.extrato_pontos x
     WHERE x.user_id = p_user_id
       AND x.tipo IN ('tarefa', 'bonus')
       AND x.pontos > 0
       AND x.explicacao LIKE '%' || p_tipo || '%'
       AND NOT EXISTS (SELECT 1 FROM public.extrato_pontos r WHERE r.estorna_id = x.id)
     ORDER BY x.criado_em
     FOR UPDATE
  LOOP
    INSERT INTO public.extrato_pontos (
      user_id, tipo, pontos, atraso_id, estorna_id, pontos_brutos,
      pontos_cortados_pelo_teto, vale_de_verdade, explicacao, conta_aberta)
    VALUES (
      e.user_id, 'estorno_ganho', -e.pontos, e.atraso_id, e.id, -e.pontos, 0,
      e.vale_de_verdade,
      'Estorno de ' || e.tipo || ' (' || left(COALESCE(e.explicacao, ''), 80) || '): ' || p_motivo,
      jsonb_build_object('motivo', p_motivo, 'estorna_id', e.id));
    v_n := v_n + 1;
    v_pontos := v_pontos + e.pontos;
  END LOOP;

  IF COALESCE(p_cancelar_perdas, false) THEN
    FOR e IN
      SELECT * FROM public.extrato_pontos x
       WHERE x.user_id = p_user_id AND x.tipo = 'atraso' AND x.pontos < 0
         AND x.explicacao LIKE '%' || p_tipo || '%'
         AND NOT EXISTS (SELECT 1 FROM public.extrato_pontos r WHERE r.estorna_id = x.id)
       FOR UPDATE
    LOOP
      INSERT INTO public.extrato_pontos (
        user_id, tipo, pontos, atraso_id, estorna_id, pontos_brutos,
        pontos_cortados_pelo_teto, vale_de_verdade, explicacao, conta_aberta)
      VALUES (
        e.user_id, 'estorno_perda', -e.pontos, e.atraso_id, e.id, -e.pontos_brutos,
        -e.pontos_cortados_pelo_teto, false,
        'Estorno da perda de atraso: ' || p_motivo,
        jsonb_build_object('motivo', p_motivo, 'motivo_de_fora', true));
      v_p := v_p + 1;
    END LOOP;
    UPDATE public.atraso_pendente_do_gestor
       SET etapa_do_rito = 'encerrado',
           contestacao_resultado = COALESCE(contestacao_resultado, 'aceita'),
           contestacao_motivo = COALESCE(contestacao_motivo, p_motivo),
           julgado_em = COALESCE(julgado_em, now())
     WHERE user_id = p_user_id
       AND titulo LIKE '%' || p_tipo || '%';
  END IF;

  RETURN jsonb_build_object('ganhos_estornados', v_n, 'pontos_estornados', v_pontos,
                            'perdas_estornadas', v_p);
END;
$fn$;

REVOKE ALL ON FUNCTION public.estornar_da_tarefa(uuid, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.estornar_da_tarefa(uuid, text, text, boolean) TO service_role;

-- 18) Classificar atraso pela tela do gestor: agora passa pelo rito
CREATE OR REPLACE FUNCTION public.classificar_atraso_da_tarefa(
  p_atraso_id uuid,
  p_grau text,
  p_motivo text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_res jsonb;
BEGIN
  IF p_grau NOT IN ('G0', 'G1', 'G2a', 'G2b', 'G2c', 'G3', 'G4') THEN
    RAISE EXCEPTION 'grau invalido: use G0, G1, G2a, G2b, G2c, G3 ou G4' USING ERRCODE = '22023';
  END IF;
  IF public.grau_exige_ouvida(p_grau) THEN
    v_res := public.propor_grau_do_atraso(p_atraso_id, p_grau, p_motivo,
                 'evidencia registrada pelo gestor na classificacao');
    RETURN v_res || jsonb_build_object('proposta', true, 'simulado', true);
  END IF;
  v_res := public.decidir_atraso(p_atraso_id, p_grau, p_motivo, NULL, NULL);
  RETURN v_res || jsonb_build_object('proposta', false, 'simulado', p_grau <> 'G0');
END;
$fn$;

REVOKE ALL ON FUNCTION public.classificar_atraso_da_tarefa(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.classificar_atraso_da_tarefa(uuid, text, text) TO authenticated, service_role;

COMMIT;
BEGIN;

-- 19) Meu extrato (a pessoa ve tudo o que entra e o que sai do saldo)
CREATE OR REPLACE FUNCTION public.meu_extrato_de_pontos(p_dias integer DEFAULT 60)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_dias integer := GREATEST(1, LEAST(COALESCE(p_dias, 60), 365));
  v_inicio timestamptz := now() - make_interval(days => GREATEST(1, LEAST(COALESCE(p_dias, 60), 365)));
  v_mes timestamptz := date_trunc('month', now());
  v_saldo integer := 0;
  v_ganhos integer := 0;
  v_perdas integer := 0;
  v_sim integer := 0;
  v_valendo integer := 0;
  v_itens jsonb := '[]'::jsonb;
  v_propostas integer := 0;
  v_seq integer := 0;
  v_prox_pct integer := 20;
  v_dias_para integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para ver o extrato' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(SUM(pontos), 0),
         COALESCE(SUM(pontos) FILTER (WHERE pontos > 0), 0),
         COALESCE(SUM(pontos) FILTER (WHERE pontos < 0 AND tipo IN ('atraso', 'estorno_perda')), 0),
         COALESCE(SUM(pontos) FILTER (WHERE pontos < 0 AND tipo IN ('atraso', 'estorno_perda') AND NOT COALESCE(vale_de_verdade, false)), 0),
         COALESCE(SUM(pontos) FILTER (WHERE pontos < 0 AND COALESCE(vale_de_verdade, false)), 0)
    INTO v_saldo, v_ganhos, v_perdas, v_sim, v_valendo
    FROM public.extrato_pontos
   WHERE user_id = v_uid AND criado_em >= v_inicio;

  SELECT COALESCE(jsonb_agg(x.j ORDER BY x.criado_em DESC), '[]'::jsonb) INTO v_itens
    FROM (
      SELECT jsonb_build_object(
               'id', e.id, 'tipo', e.tipo,
               'tipo_rotulo', CASE e.tipo
                 WHEN 'tarefa' THEN 'Tarefa concluida' WHEN 'bonus' THEN 'Bonus'
                 WHEN 'atraso' THEN 'Atraso' WHEN 'estorno_perda' THEN 'Estorno de perda'
                 WHEN 'estorno_ganho' THEN 'Estorno de ganho' ELSE e.tipo END,
               'pontos', e.pontos, 'vale_de_verdade', e.vale_de_verdade,
               'simulacao', NOT COALESCE(e.vale_de_verdade, false),
               'explicacao', e.explicacao, 'atraso_id', e.atraso_id,
               'criado_em', e.criado_em,
               'pode_contestar', (e.tipo = 'atraso' AND NOT COALESCE(e.vale_de_verdade, false)
                 AND EXISTS (SELECT 1 FROM public.atraso_pendente_do_gestor a
                              WHERE a.id = e.atraso_id AND a.user_id = v_uid
                                AND a.etapa_do_rito = 'decidido'
                                AND a.contrapor_ate IS NOT NULL AND now() < a.contrapor_ate
                                AND a.grau_decidido <> 'G0')),
               'contestar_ate', (SELECT a.contrapor_ate FROM public.atraso_pendente_do_gestor a
                                  WHERE a.id = e.atraso_id),
               'etapa_do_rito', (SELECT a.etapa_do_rito FROM public.atraso_pendente_do_gestor a
                                  WHERE a.id = e.atraso_id)) AS j,
             e.criado_em
        FROM public.extrato_pontos e
       WHERE e.user_id = v_uid AND e.criado_em >= v_inicio
       ORDER BY e.criado_em DESC
       LIMIT 100
    ) x;

  SELECT COUNT(*) INTO v_propostas
    FROM public.atraso_pendente_do_gestor a
   WHERE a.user_id = v_uid AND a.decidido_em IS NULL
     AND a.etapa_do_rito IN ('proposta', 'ouvida', 'confirmacao');

  -- Sequencia de entregas no prazo (o bonus de sequencia do §2.4).
  SELECT COUNT(*) INTO v_seq
    FROM public.extrato_pontos e
   WHERE e.user_id = v_uid AND e.pontos > 0 AND e.tipo IN ('tarefa', 'bonus')
     AND e.criado_em >= v_mes;

  IF v_seq >= 30 THEN v_prox_pct := NULL; v_dias_para := 0;
  ELSIF v_seq >= 10 THEN v_prox_pct := NULL; v_dias_para := 0;
  ELSE v_dias_para := GREATEST(0, 10 - v_seq); END IF;

  RETURN jsonb_build_object(
    'dias', v_dias, 'inicio', v_inicio,
    'saldo_periodo', v_saldo, 'ganhos', v_ganhos,
    'perdas_reais', v_perdas - v_sim, 'perdas_simuladas', v_sim, 'perdas_valendo', v_valendo,
    'perdas_valem', false,
    'itens', v_itens,
    'pode_contestar', EXISTS (SELECT 1 FROM public.atraso_pendente_do_gestor a
                        WHERE a.user_id = v_uid AND a.etapa_do_rito = 'decidido'
                          AND a.contrapor_ate IS NOT NULL AND now() < a.contrapor_ate
                          AND a.grau_decidido <> 'G0'),
    'propostas_pendentes', v_propostas,
    'sequencia_no_prazo', v_seq, 'proximo_bonus_em', v_dias_para, 'proximo_bonus_pct', v_prox_pct);
END;
$fn$;

-- 20) Indicadores do gestor e o mapa de onde a empresa perde
CREATE OR REPLACE FUNCTION public.indicadores_do_gestor(p_dias integer DEFAULT 90)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_dias integer := GREATEST(1, LEAST(COALESCE(p_dias, 90), 365));
  v_inicio timestamptz := now() - make_interval(days => GREATEST(1, LEAST(COALESCE(p_dias, 90), 365)));
  v_meu_total integer := 0;
  v_meu_no_prazo integer := 0;
  v_meu_ce integer := 0;
  v_meu_contestadas integer := 0;
  v_meu_aceitas integer := 0;
  v_pendentes integer := 0;
  v_media numeric;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'rh')
          OR public.has_role(v_uid, 'manager')) THEN
    RAISE EXCEPTION 'somente gestor, RH ou direcao ve os indicadores' USING ERRCODE = '42501';
  END IF;

  SELECT COUNT(*),
         COUNT(*) FILTER (WHERE a.contestacao_resultado IS NULL OR a.contestacao_resultado = 'recusada'),
         COUNT(*) FILTER (WHERE a.contestacao_resultado IS NOT NULL),
         COUNT(*) FILTER (WHERE a.contestacao_resultado = 'aceita' OR a.contestacao_resultado = 'automatica')
    INTO v_meu_total, v_meu_no_prazo, v_meu_contestadas, v_meu_aceitas
    FROM public.atraso_pendente_do_gestor a
   WHERE a.decidido_em >= v_inicio
     AND (COALESCE(a.decidido_por_rito, a.decidido_por) = v_uid OR a.gestor_id = v_uid);

  SELECT COUNT(*) INTO v_meu_ce
    FROM public.atraso_pendente_do_gestor a
   WHERE a.decidido_em >= v_inicio AND a.contestacao_resultado IN ('aceita', 'automatica')
     AND (COALESCE(a.decidido_por_rito, a.decidido_por) = v_uid OR a.gestor_id = v_uid);

  SELECT COUNT(*) INTO v_pendentes
    FROM public.atraso_pendente_do_gestor a
   WHERE a.decidido_em IS NULL AND a.etapa_do_rito IN ('proposta', 'ouvida', 'confirmacao');

  SELECT AVG(total) INTO v_media
    FROM (
      SELECT COALESCE(a.decidido_por_rito, a.decidido_por) AS gestor, COUNT(*) AS total
        FROM public.atraso_pendente_do_gestor a
       WHERE a.decidido_em >= v_inicio
       GROUP BY 1
    ) g
   WHERE g.gestor IS NOT NULL;

  RETURN jsonb_build_object(
    'dias', v_dias, 'inicio', v_inicio,
    'meus', jsonb_build_object(
      'total', v_meu_total, 'no_prazo', v_meu_no_prazo,
      'contestacoes', v_meu_contestadas, 'contestacoes_aceitas', v_meu_aceitas,
      'taxa_de_aceite', CASE WHEN v_meu_contestadas = 0 THEN NULL
                             ELSE ROUND(100.0 * v_meu_aceitas / v_meu_contestadas, 1) END),
    'media_dos_gestores', ROUND(COALESCE(v_media, 0), 1),
    'pendentes_na_fila', v_pendentes,
    'piso_zero', true);
END;
$fn$;

REVOKE ALL ON FUNCTION public.indicadores_do_gestor(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.indicadores_do_gestor(integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.onde_a_empresa_perde(p_dias integer DEFAULT 90)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_dias integer := GREATEST(1, LEAST(COALESCE(p_dias, 90), 365));
  v_inicio timestamptz := now() - make_interval(days => GREATEST(1, LEAST(COALESCE(p_dias, 90), 365)));
  v_por_etapa jsonb;
  v_por_causa jsonb;
  v_por_dano jsonb;
  v_por_grau jsonb;
  v_por_pessoa jsonb;
  v_atrasos integer := 0;
  v_decididos integer := 0;
  v_contestados integer := 0;
  v_aceitas integer := 0;
  v_tempo_medio numeric;
  v_cortadas integer := 0;
  v_automaticas integer := 0;
  v_reincidencia integer := 0;
  v_intencional integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'rh')
                           OR public.has_role(v_uid, 'manager')) THEN
    RAISE EXCEPTION 'somente gestor, RH ou direcao ve onde a empresa perde' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
           'sistema', sistema, 'tipo', tipo, 'titulo', titulo, 'ocorrencias', n,
           'horas', horas, 'origem', origem, 'perda_simulada', perda) ORDER BY perda DESC),
         jsonb_object_agg(sistema, perda)
    INTO v_por_etapa, v_por_causa
    FROM (
      SELECT a.sistema, a.tipo, a.titulo, COUNT(*) AS n,
             ROUND(COALESCE(SUM(a.atraso_horas_uteis), 0), 1) AS horas,
             mode() WITHIN GROUP (ORDER BY a.origem_atraso) AS origem,
             COALESCE(SUM(ABS(e.pontos)), 0)::integer AS perda
        FROM public.atraso_pendente_do_gestor a
        LEFT JOIN public.extrato_pontos e
          ON e.atraso_id = a.id AND e.tipo IN ('atraso', 'estorno_perda')
       WHERE a.criado_em >= v_inicio
       GROUP BY a.sistema, a.tipo, a.titulo
    ) q;

  SELECT jsonb_agg(jsonb_build_object('dano', dano, 'ocorrencias', n) ORDER BY dano)
    INTO v_por_dano
    FROM (SELECT dano, COUNT(*) AS n FROM public.atraso_pendente_do_gestor
           WHERE criado_em >= v_inicio GROUP BY dano) q;

  SELECT jsonb_agg(jsonb_build_object('grau', grau, 'ocorrencias', n) ORDER BY grau)
    INTO v_por_grau
    FROM (SELECT COALESCE(grau_decidido, grau_proposto, 'G1') AS grau, COUNT(*) AS n
            FROM public.atraso_pendente_do_gestor
           WHERE criado_em >= v_inicio GROUP BY 1) q;

  -- Primeiro plano NUNCA por pessoa: o ranking fica oculto e so por setor.
  v_por_pessoa := NULL;

  SELECT COUNT(*),
         COUNT(*) FILTER (WHERE a.decidido_em IS NOT NULL),
         COUNT(*) FILTER (WHERE a.contestado_em IS NOT NULL),
         COUNT(*) FILTER (WHERE a.contestacao_resultado IN ('aceita', 'automatica')),
         AVG(EXTRACT(EPOCH FROM (a.decidido_em - a.criado_em)) / 3600.0)
    INTO v_atrasos, v_decididos, v_contestados, v_aceitas, v_tempo_medio
    FROM public.atraso_pendente_do_gestor a
   WHERE a.criado_em >= v_inicio;

  SELECT COALESCE(SUM(e.pontos_cortados_pelo_teto), 0) INTO v_cortadas
    FROM public.extrato_pontos e
   WHERE e.tipo = 'atraso' AND e.criado_em >= v_inicio;
  SELECT COUNT(*) INTO v_automaticas
    FROM public.atraso_pendente_do_gestor a
   WHERE a.contestacao_resultado = 'automatica' AND a.contestado_em >= v_inicio;
  SELECT COUNT(*) INTO v_reincidencia
    FROM public.atraso_pendente_do_gestor a
   WHERE a.grau_decidido = 'G3' AND a.criado_em >= v_inicio;
  SELECT COUNT(*) INTO v_intencional
    FROM public.atraso_pendente_do_gestor a
   WHERE a.grau_decidido = 'G4' AND a.criado_em >= v_inicio;

  RETURN jsonb_build_object(
    'dias', v_dias, 'inicio', v_inicio,
    'por_etapa', COALESCE(v_por_etapa, '[]'::jsonb),
    'por_causa', COALESCE(v_por_causa, '{}'::jsonb),
    'por_dano', COALESCE(v_por_dano, '[]'::jsonb),
    'por_grau', COALESCE(v_por_grau, '[]'::jsonb),
    'por_pessoa', v_por_pessoa,
    'saude_do_jogo', jsonb_build_object(
      'atrasos', v_atrasos, 'decididos', v_decididos, 'contestados', v_contestados,
      'aceitas', v_aceitas,
      'taxa_contestacao', CASE WHEN v_decididos = 0 THEN 0
                               ELSE ROUND(100.0 * v_contestados / v_decididos, 1) END,
      'taxa_aceite', CASE WHEN v_contestados = 0 THEN NULL
                          ELSE ROUND(100.0 * v_aceitas / v_contestados, 1) END,
      'tempo_medio_classificacao_horas', ROUND(COALESCE(v_tempo_medio, 0), 1),
      'perdas_cortadas_pelo_teto', v_cortadas,
      'estornos_automaticos', v_automaticas,
      'reincidencia', v_reincidencia, 'intencional', v_intencional,
      'envelhecimento_dias', v_dias));
END;
$fn$;

REVOKE ALL ON FUNCTION public.onde_a_empresa_perde(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.onde_a_empresa_perde(integer) TO authenticated, service_role;

-- 21) Travas do rito no proprio banco (ninguem grava grau pelo caminho torto)
DROP POLICY IF EXISTS atraso_pendente_dono_le ON public.atraso_pendente_do_gestor;
CREATE POLICY atraso_pendente_dono_le
  ON public.atraso_pendente_do_gestor FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'manager')
    OR public.has_role(auth.uid(), 'rh')
    OR gestor_id = auth.uid()
  );

DROP POLICY IF EXISTS extrato_pontos_do_dono ON public.extrato_pontos;
CREATE POLICY extrato_pontos_do_dono
  ON public.extrato_pontos FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'rh')
  );

COMMIT;
