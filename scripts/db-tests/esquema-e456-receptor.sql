-- Papeis e permissao vem antes: as tabelas e funcoes abaixo ja os usam. Os pesos nao
-- entram aqui: quem carrega e a migration 20261304090000, que tambem cria as colunas.
create role anon;
create role authenticated;
create role service_role;
create or replace function public.has_role(p_user uuid, p_role text) returns boolean language sql stable as $$ select true; $$;
create schema if not exists auth;
-- auth.uid() do Supabase: lê o claim da sessão. Aqui, um GUC.
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
-- has_role vem depois na ordem da producao (papeis); aqui entra antes porque a copia da
-- 20261302120000 ja o chama.
create or replace function public.has_role(p_user uuid, p_role text) returns boolean
  language sql stable as $$ select true; $$;
create table public.profiles (id uuid primary key, coins integer not null default 0);
create type public.reward_category as enum ('product','benefit','experience');
create type public.reward_rarity as enum ('common','rare','epic','legendary');
create type public.purchase_status as enum ('pending','approved','delivered','cancelled');
create table public.shop_rewards (
  id uuid primary key default gen_random_uuid(), name text not null,
  price_coins integer not null, stock integer, is_active boolean not null default true,
  category public.reward_category not null default 'product',
  rarity public.reward_rarity not null default 'common',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.shop_promotions (
  id uuid primary key default gen_random_uuid(), reward_id uuid not null references public.shop_rewards(id),
  title text not null, discount_percent integer, discount_coins integer,
  starts_at timestamptz not null default now(), ends_at timestamptz not null,
  max_claims integer, current_claims integer not null default 0, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.shop_purchases (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, reward_id uuid not null,
  quantity integer not null default 1, total_coins integer not null,
  status public.purchase_status not null default 'pending',
  risk_factors jsonb not null default '{}'::jsonb, requires_dual_approval boolean not null default false,
  created_at timestamptz not null default now());


-- --- esquema próprio da E456 (carga de pesos, bônus com teto e estorno) ---
create table if not exists public.extrato_pontos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tipo text not null,
  pontos integer not null,
  estorna_id uuid references public.extrato_pontos(id) on delete set null,
  atraso_id uuid,
  pontos_brutos integer,
  pontos_cortados_pelo_teto integer not null default 0,
  vale_de_verdade boolean not null default false,
  explicacao text not null,
  conta_aberta jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);




-- --- tarefas do kit (20251223004907): o dossie do atraso le a tarefa que atrasou ---
create table public.external_tasks (
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid,
  external_id text not null,
  external_system text not null,
  user_email text not null,
  user_id uuid,
  title text not null,
  description text,
  category text,
  priority text default 'medium',
  status text not null default 'pending',
  xp_reward integer not null default 50,
  coin_reward integer not null default 25,
  xp_penalty_late integer not null default 25,
  xp_penalty_rework integer not null default 50,
  deadline_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (external_system, external_id)
);
ALTER TABLE public.external_tasks ADD COLUMN IF NOT EXISTS tarefa_dono_id uuid, ADD COLUMN IF NOT EXISTS versao_dono integer, ADD COLUMN IF NOT EXISTS origem_tarefa text, ADD COLUMN IF NOT EXISTS assignee_user_id uuid, ADD COLUMN IF NOT EXISTS reopened_at timestamptz, ADD COLUMN IF NOT EXISTS last_event text, ADD COLUMN IF NOT EXISTS last_evento_id uuid;
-- --- base: a migration 20261302120000 inteira, copiada para o banco descartavel ---
-- E456 - peso por tarefa e por natureza do atraso, com bonus.
--
-- Especificacao: _docs/ECOSSISTEMA-COORDENACAO/TAREFAS/ESPEC-PESO-DE-TAREFA-E-ATRASO.md
-- Antes existia `tarefa_pontuacao_config` (um registro so) com valores UNICOS
-- para toda tarefa e `penalty_rules` com quatro tipos fixos. Nenhum dos dois
-- distingue o peso da tarefa nem a natureza da falha.
--
-- Esta migration entrega:
--   pesos_tarefa                  peso 1..5 por tipo, das cinco notas D,$,C,K,I
--   atraso_pendente_do_gestor     dossie do atraso e o rito da natureza G0..G4
--   extrato_pontos                extrato so de acrescimo, nada e apagado
--
-- O que NAO liga aqui: perda de ponto por atraso em producao. A especificacao
-- (§8 e decisao 5 do §9) manda comecar a perda so depois do parecer do
-- juridico/contador. Por isso todo lancamento nasce com vale_de_verdade=false:
-- calcula, grava a simulacao e NAO desconta.

CREATE TABLE IF NOT EXISTS public.pesos_tarefa (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sistema       text NOT NULL,
  tipo          text NOT NULL,
  rotulo        text NOT NULL,
  nota_data     smallint NOT NULL DEFAULT 0 CHECK (nota_data BETWEEN 0 AND 2),
  nota_dinheiro smallint NOT NULL DEFAULT 0 CHECK (nota_dinheiro BETWEEN 0 AND 2),
  nota_cliente  smallint NOT NULL DEFAULT 0 CHECK (nota_cliente BETWEEN 0 AND 2),
  nota_cascata  smallint NOT NULL DEFAULT 0 CHECK (nota_cascata BETWEEN 0 AND 2),
  nota_irreversivel smallint NOT NULL DEFAULT 0 CHECK (nota_irreversivel BETWEEN 0 AND 2),
  conta_na_mae boolean NOT NULL DEFAULT false,
  ajuste_resposta_rapida boolean NOT NULL DEFAULT false,
  aceita_bonus_antecipacao boolean NOT NULL DEFAULT true,
  pontua_por text NOT NULL DEFAULT 'pessoa' CHECK (pontua_por IN ('pessoa', 'time')),
  prazo_minutos integer CHECK (prazo_minutos IS NULL OR prazo_minutos > 0),
  vigente_de   timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid,
  UNIQUE (sistema, tipo, vigente_de)
);

COMMENT ON TABLE public.pesos_tarefa IS
  'E456: peso de 1 a 5 por tipo de tarefa (ESPEC-PESO §2.1 e §3). Vigencia por data: mudanca de regra nunca recalcula o passado.';
COMMENT ON COLUMN public.pesos_tarefa.conta_na_mae IS
  'Tarefas que contam dentro de outra (ex.: arte-final dentro do fechamento da O.S.) nao recebem peso proprio.';
COMMENT ON COLUMN public.pesos_tarefa.ajuste_resposta_rapida IS
  'Primeira resposta ao cliente vale +1 de peso (diretriz do dono sobre atendimento rapido).';

ALTER TABLE public.pesos_tarefa ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pesos_tarefa FROM PUBLIC, anon;
GRANT SELECT ON public.pesos_tarefa TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.pesos_tarefa FROM authenticated;

DROP POLICY IF EXISTS pesos_tarefa_leitura ON public.pesos_tarefa;
CREATE POLICY pesos_tarefa_leitura
  ON public.pesos_tarefa FOR SELECT TO authenticated
  USING (true);

CREATE OR REPLACE FUNCTION public.faixa_do_peso(p_soma integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  SELECT CASE
           WHEN COALESCE(p_soma, 0) BETWEEN 0 AND 1 THEN 1
           WHEN p_soma BETWEEN 2 AND 3 THEN 2
           WHEN p_soma BETWEEN 4 AND 5 THEN 3
           WHEN p_soma BETWEEN 6 AND 7 THEN 4
           WHEN p_soma >= 8 THEN 5
           ELSE 1
         END;
$fn$;

CREATE OR REPLACE FUNCTION public.peso_do_caso(p_linha public.pesos_tarefa)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  SELECT CASE
           WHEN p_linha.conta_na_mae THEN 0
           ELSE public.faixa_do_peso(
                  LEAST(10,
                    p_linha.nota_data + p_linha.nota_dinheiro + p_linha.nota_cliente
                    + p_linha.nota_cascata + p_linha.nota_irreversivel
                    + CASE WHEN p_linha.ajuste_resposta_rapida THEN 1 ELSE 0 END))
         END;
$fn$;

COMMENT ON FUNCTION public.peso_do_caso(public.pesos_tarefa) IS
  'E456: peso 1..5 calculado das cinco notas; 0 quando a tarefa conta dentro de outra.';

CREATE OR REPLACE FUNCTION public.pesos_tarefa_antes_de_gravar()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') AND NOT public.has_role(auth.uid(), 'manager') THEN
    RAISE EXCEPTION 'somente admin ou gestor cadastra peso de tarefa' USING ERRCODE = '42501';
  END IF;
  IF btrim(NEW.sistema) = '' OR btrim(NEW.tipo) = '' OR btrim(NEW.rotulo) = '' THEN
    RAISE EXCEPTION 'sistema, tipo e rotulo sao obrigatorios' USING ERRCODE = '22023';
  END IF;
  NEW.atualizado_em := now();
  NEW.atualizado_por := auth.uid();
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS pesos_tarefa_guarda ON public.pesos_tarefa;
CREATE TRIGGER pesos_tarefa_guarda
  BEFORE INSERT OR UPDATE ON public.pesos_tarefa
  FOR EACH ROW EXECUTE FUNCTION public.pesos_tarefa_antes_de_gravar();

CREATE TABLE IF NOT EXISTS public.atraso_pendente_do_gestor (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sistema        text NOT NULL,
  tipo           text NOT NULL,
  tarefa_dono_id uuid,
  user_id        uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  titulo         text,
  peso_tarefa_id uuid REFERENCES public.pesos_tarefa(id) ON DELETE SET NULL,
  peso           integer NOT NULL CHECK (peso BETWEEN 0 AND 5),
  valor_pontos   integer NOT NULL DEFAULT 0 CHECK (valor_pontos >= 0),
  atraso_horas_uteis   numeric NOT NULL DEFAULT 0 CHECK (atraso_horas_uteis >= 0),
  dias_uteis_atraso    integer NOT NULL DEFAULT 0 CHECK (dias_uteis_atraso >= 0),
  fator_tempo    numeric NOT NULL DEFAULT 0 CHECK (fator_tempo BETWEEN 0 AND 2),
  dano           smallint NOT NULL DEFAULT 0 CHECK (dano BETWEEN 0 AND 4),
  natureza       smallint NOT NULL DEFAULT 1 CHECK (natureza BETWEEN 0 AND 4),
  circunstancia  numeric NOT NULL DEFAULT 1 CHECK (circunstancia > 0),
  origem_atraso  text NOT NULL DEFAULT 'medido'
                 CHECK (origem_atraso IN ('medido', 'herdado', 'causa_externa', 'aguardando')),
  grau_proposto  text CHECK (grau_proposto IN ('G0', 'G1', 'G2a', 'G2b', 'G2c', 'G3', 'G4')),
  grau_decidido  text CHECK (grau_decidido IN ('G0', 'G1', 'G2a', 'G2b', 'G2c', 'G3', 'G4')),
  classificar_ate timestamptz NOT NULL DEFAULT (now() + interval '2 days'),
  decidido_em    timestamptz,
  decidido_por   uuid,
  motivo         text,
  criado_em      timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS atraso_pendente_do_gestor_idx
  ON public.atraso_pendente_do_gestor (sistema, tarefa_dono_id)
  WHERE tarefa_dono_id IS NOT NULL;

COMMENT ON TABLE public.atraso_pendente_do_gestor IS
  'E456: dossie de cada atraso e o rito que decide a natureza da falha (ESPEC-PESO §2.3). O sistema sozinho nunca passa de atraso simples (G1).';

ALTER TABLE public.atraso_pendente_do_gestor ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.atraso_pendente_do_gestor FROM PUBLIC, anon;
GRANT SELECT ON public.atraso_pendente_do_gestor TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.atraso_pendente_do_gestor FROM authenticated;

DROP POLICY IF EXISTS atraso_pendente_dono_le ON public.atraso_pendente_do_gestor;
CREATE POLICY atraso_pendente_dono_le
  ON public.atraso_pendente_do_gestor FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'manager')
  );

CREATE TABLE IF NOT EXISTS public.extrato_pontos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tipo           text NOT NULL,
  pontos         integer NOT NULL,
  estorna_id     uuid REFERENCES public.extrato_pontos(id) ON DELETE SET NULL,
  atraso_id      uuid REFERENCES public.atraso_pendente_do_gestor(id) ON DELETE SET NULL,
  pontos_brutos  integer,
  pontos_cortados_pelo_teto integer NOT NULL DEFAULT 0 CHECK (pontos_cortados_pelo_teto >= 0),
  vale_de_verdade boolean NOT NULL DEFAULT false,
  explicacao     text NOT NULL,
  conta_aberta   jsonb NOT NULL DEFAULT '{}'::jsonb,
  criado_em      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS extrato_pontos_user_idx
  ON public.extrato_pontos (user_id, criado_em DESC);

COMMENT ON TABLE public.extrato_pontos IS
  'E456: extrato de pontos so de acrescimo. Correcao e lancamento novo com estorna_id; nada e apagado nem alterado.';
COMMENT ON COLUMN public.extrato_pontos.vale_de_verdade IS
  'false = simulacao (nao abate saldo). So vira true quando a fase de perdas da especificacao for liberada.';

ALTER TABLE public.extrato_pontos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.extrato_pontos FROM PUBLIC, anon;
GRANT SELECT ON public.extrato_pontos TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.extrato_pontos FROM authenticated;

DROP POLICY IF EXISTS extrato_pontos_do_dono ON public.extrato_pontos;
CREATE POLICY extrato_pontos_do_dono
  ON public.extrato_pontos FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.extrato_pontos_imutavel()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  RAISE EXCEPTION 'extrato de pontos nao se altera: registre um lancamento de correcao (estorna_id)'
    USING ERRCODE = '42501';
END;
$fn$;

DROP TRIGGER IF EXISTS extrato_pontos_sem_update ON public.extrato_pontos;
CREATE TRIGGER extrato_pontos_sem_update
  BEFORE UPDATE OR DELETE ON public.extrato_pontos
  FOR EACH ROW EXECUTE FUNCTION public.extrato_pontos_imutavel();

CREATE OR REPLACE FUNCTION public.atraso_do_dia_util(
  p_horas_uteis numeric,
  p_resposta_rapida boolean DEFAULT false,
  p_prazo_horas_uteis numeric DEFAULT NULL
)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  SELECT CASE
           -- Tolerancia: ate 10% do prazo, minimo 15 min, maximo 1 h util.
           WHEN COALESCE(p_horas_uteis, 0) <= GREATEST(0.25, LEAST(1.0, COALESCE(p_prazo_horas_uteis, 10) * 0.10))
             THEN 0::numeric
           WHEN COALESCE(p_resposta_rapida, false) THEN
             CASE
               WHEN p_horas_uteis <= COALESCE(p_prazo_horas_uteis, 2) THEN 0.25
               WHEN p_horas_uteis <= 3 * COALESCE(p_prazo_horas_uteis, 2) THEN 0.5
               WHEN p_horas_uteis <= 10 THEN 1.0
               WHEN p_horas_uteis <= 18 THEN 1.5
               ELSE 2.0
             END
           ELSE
             CASE
               WHEN p_horas_uteis <= 4 THEN 0.25
               WHEN p_horas_uteis <= 10 THEN 0.5
               WHEN p_horas_uteis <= 20 THEN 1.0
               WHEN p_horas_uteis <= 30 THEN 1.5
               ELSE 2.0
             END
         END;
$fn$;

COMMENT ON FUNCTION public.atraso_do_dia_util(numeric, boolean, numeric) IS
  'E456: fator de tempo do atraso em horas uteis (ESPEC-PESO §2.2). Teto 2,0 a partir do 4o dia util.';

CREATE OR REPLACE FUNCTION public.fator_do_dano(p_dano smallint)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  SELECT CASE COALESCE(p_dano, 0)
           WHEN 0 THEN 1.0
           WHEN 1 THEN 1.5
           WHEN 2 THEN 2.0
           WHEN 3 THEN 3.0
           WHEN 4 THEN 4.0
           ELSE 1.0
         END;
$fn$;

CREATE OR REPLACE FUNCTION public.fator_da_natureza(p_grau text)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  SELECT CASE COALESCE(NULLIF(p_grau, ''), 'G1')
           WHEN 'G0'  THEN 0::numeric
           WHEN 'G1'  THEN 1.0
           WHEN 'G2a' THEN 1.0
           WHEN 'G2b' THEN 1.5
           WHEN 'G2c' THEN 2.0
           WHEN 'G3'  THEN 2.5
           WHEN 'G4'  THEN 5.0
           ELSE 1.0
         END;
$fn$;

CREATE OR REPLACE FUNCTION public.simular_atraso_da_tarefa(
  p_sistema text,
  p_tipo text,
  p_horas_uteis numeric,
  p_dano smallint DEFAULT 0,
  p_grau text DEFAULT 'G1',
  p_circunstancia numeric DEFAULT 1,
  p_ganho_no_mes integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $fn$
DECLARE
  v_linha public.pesos_tarefa%ROWTYPE;
  v_peso integer;
  v_valor integer;
  v_tempo numeric;
  v_dano numeric;
  v_natureza numeric;
  v_circ numeric;
  v_bruto numeric;
  v_teto numeric;
  v_aplicado numeric;
BEGIN
  SELECT * INTO v_linha
  FROM public.pesos_tarefa
  WHERE sistema = p_sistema AND tipo = p_tipo
  ORDER BY vigente_de DESC
  LIMIT 1;

  -- Tipo novo sem peso cadastrado entra com peso 2 e precisa gerar aviso
  -- "tipo sem peso definido" - nunca fica valendo zero em silencio (§5.1).
  v_peso := CASE WHEN v_linha.id IS NULL THEN 2 ELSE public.peso_do_caso(v_linha) END;
  v_valor := v_peso * 10;
  v_tempo := public.atraso_do_dia_util(
               p_horas_uteis,
               COALESCE(v_linha.ajuste_resposta_rapida, false),
               CASE WHEN v_linha.prazo_minutos IS NOT NULL THEN v_linha.prazo_minutos / 60.0 END);
  v_dano := public.fator_do_dano(p_dano);
  v_natureza := public.fator_da_natureza(p_grau);
  v_circ := LEAST(1.5, GREATEST(0.25, COALESCE(p_circunstancia, 1)));

  -- Tarefa que conta dentro de outra nao responde sozinha.
  v_bruto := CASE WHEN v_peso = 0 THEN 0
                  ELSE ROUND(v_valor * v_tempo * v_dano * v_natureza * v_circ) END;

  v_teto := CASE
              WHEN p_grau = 'G0' THEN 0
              WHEN p_grau = 'G1' THEN 2 * v_valor
              WHEN p_grau = 'G4' THEN v_bruto
              ELSE 5 * v_valor
            END;

  v_aplicado := LEAST(v_bruto, v_teto);
  -- Teto do mes: perdas G1+G2 ate 30% do ganho no mes, ou 100 pontos.
  IF p_grau IN ('G1', 'G2a', 'G2b', 'G2c') THEN
    v_aplicado := LEAST(v_aplicado, GREATEST(100, ROUND(COALESCE(p_ganho_no_mes, 0) * 0.30)));
  END IF;

  RETURN jsonb_build_object(
    'peso', v_peso,
    'tipo_sem_peso', v_linha.id IS NULL,
    'valor_pontos', v_valor,
    'fator_tempo', v_tempo,
    'fator_dano', v_dano,
    'fator_natureza', v_natureza,
    'fator_circunstancia', v_circ,
    'perda_bruta', v_bruto,
    'perda_aplicada', v_aplicado,
    'perda_cortada_pelo_teto', GREATEST(0, v_bruto - v_aplicado)
  );
END;
$fn$;

COMMENT ON FUNCTION public.simular_atraso_da_tarefa(text, text, numeric, smallint, text, numeric, integer) IS
  'E456: devolve a conta aberta do atraso (peso, tempo, dano, natureza, circunstancia, teto). Nao grava nada.';


CREATE OR REPLACE FUNCTION public.bonus_da_entrega(
  p_peso integer,
  p_usou_ate_metade_do_prazo boolean DEFAULT false,
  p_aceita_antecipacao boolean DEFAULT true,
  p_sequencia integer DEFAULT 0,
  p_tarefa_critica_salva boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  WITH base AS (
    SELECT (GREATEST(0, LEAST(5, COALESCE(p_peso, 0))) * 10)::numeric AS valor
  ), partes AS (
    SELECT valor,
           CASE WHEN COALESCE(p_usou_ate_metade_do_prazo, false)
                 AND COALESCE(p_aceita_antecipacao, true)
                THEN ROUND(valor * 0.20) ELSE 0 END AS antecipacao,
           CASE WHEN COALESCE(p_sequencia, 0) >= 30 THEN ROUND(valor * 0.20)
                WHEN COALESCE(p_sequencia, 0) >= 10 THEN ROUND(valor * 0.10)
                ELSE 0 END AS sequencia,
           CASE WHEN COALESCE(p_tarefa_critica_salva, false)
                THEN ROUND(valor * 0.50) ELSE 0 END AS critica
    FROM base
  )
  SELECT jsonb_build_object(
    'valor_pontos', valor::integer,
    -- Nao valem para travas e conferencia: a tela passa p_aceita_antecipacao=false.
    'bonus_antecipacao', antecipacao::integer,
    'bonus_sequencia', sequencia::integer,
    'bonus_critica_salva', critica::integer,
    'total', (valor + antecipacao + sequencia + critica)::integer
  )
  FROM partes;
$fn$;

COMMENT ON FUNCTION public.bonus_da_entrega(integer, boolean, boolean, integer, boolean) IS
  'E456: bonus da entrega no prazo (ESPEC-PESO §2.4). Antecipado +20%, sequencia +10%/+20%, critica salva +50%.';

CREATE OR REPLACE FUNCTION public.cadastrar_peso_tarefa(
  p_sistema text,
  p_tipo text,
  p_rotulo text,
  p_nota_data smallint DEFAULT 0,
  p_nota_dinheiro smallint DEFAULT 0,
  p_nota_cliente smallint DEFAULT 0,
  p_nota_cascata smallint DEFAULT 0,
  p_nota_irreversivel smallint DEFAULT 0,
  p_conta_na_mae boolean DEFAULT false,
  p_ajuste_resposta_rapida boolean DEFAULT false,
  p_aceita_bonus_antecipacao boolean DEFAULT true,
  p_pontua_por text DEFAULT 'pessoa',
  p_prazo_minutos integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_linha public.pesos_tarefa%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para cadastrar peso de tarefa' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_role(v_uid, 'admin') AND NOT public.has_role(v_uid, 'manager') THEN
    RAISE EXCEPTION 'somente admin ou gestor cadastra peso de tarefa' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_sistema, '')) = '' OR btrim(COALESCE(p_tipo, '')) = '' THEN
    RAISE EXCEPTION 'sistema e tipo sao obrigatorios' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.pesos_tarefa (
    sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente,
    nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida,
    aceita_bonus_antecipacao, pontua_por, prazo_minutos, atualizado_por
  ) VALUES (
    btrim(p_sistema), btrim(p_tipo), COALESCE(NULLIF(btrim(p_rotulo), ''), p_tipo),
    COALESCE(p_nota_data, 0), COALESCE(p_nota_dinheiro, 0), COALESCE(p_nota_cliente, 0),
    COALESCE(p_nota_cascata, 0), COALESCE(p_nota_irreversivel, 0),
    COALESCE(p_conta_na_mae, false), COALESCE(p_ajuste_resposta_rapida, false),
    COALESCE(p_aceita_bonus_antecipacao, true),
    CASE WHEN p_pontua_por IN ('pessoa', 'time') THEN p_pontua_por ELSE 'pessoa' END,
    p_prazo_minutos, v_uid
  )
  RETURNING * INTO v_linha;

  RETURN jsonb_build_object(
    'id', v_linha.id,
    'sistema', v_linha.sistema,
    'tipo', v_linha.tipo,
    'peso', public.peso_do_caso(v_linha),
    'valor_pontos', public.peso_do_caso(v_linha) * 10,
    'vigente_de', v_linha.vigente_de
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.cadastrar_peso_tarefa(text, text, text, smallint, smallint, smallint, smallint, smallint, boolean, boolean, boolean, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cadastrar_peso_tarefa(text, text, text, smallint, smallint, smallint, smallint, smallint, boolean, boolean, boolean, text, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.listar_pesos_tarefa(p_sistema text DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  sistema text,
  tipo text,
  rotulo text,
  nota_data smallint,
  nota_dinheiro smallint,
  nota_cliente smallint,
  nota_cascata smallint,
  nota_irreversivel smallint,
  conta_na_mae boolean,
  ajuste_resposta_rapida boolean,
  pontua_por text,
  prazo_minutos integer,
  peso integer,
  valor_pontos integer,
  vigente_de timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT pt.id, pt.sistema, pt.tipo, pt.rotulo,
         pt.nota_data, pt.nota_dinheiro, pt.nota_cliente, pt.nota_cascata, pt.nota_irreversivel,
         pt.conta_na_mae, pt.ajuste_resposta_rapida, pt.pontua_por, pt.prazo_minutos,
         public.peso_do_caso(pt) AS peso,
         public.peso_do_caso(pt) * 10 AS valor_pontos,
         pt.vigente_de
  FROM (
    SELECT DISTINCT ON (sistema, tipo) *
    FROM public.pesos_tarefa
    ORDER BY sistema, tipo, vigente_de DESC
  ) pt
  WHERE p_sistema IS NULL OR pt.sistema = p_sistema
  ORDER BY pt.sistema, public.peso_do_caso(pt) DESC, pt.rotulo;
$fn$;

REVOKE ALL ON FUNCTION public.listar_pesos_tarefa(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_pesos_tarefa(text) TO authenticated;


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
  v_sim jsonb;
  v_id uuid;
  v_ganho integer;
  v_peso_linha_id uuid;
BEGIN
  IF p_tarefa_dono_id IS NULL THEN
    RAISE EXCEPTION 'tarefa_dono_id obrigatorio' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM(pontos), 0) INTO v_ganho
  FROM public.extrato_pontos
  WHERE user_id = p_user_id AND pontos > 0
    AND criado_em >= date_trunc('month', now());

  v_sim := public.simular_atraso_da_tarefa(p_sistema, p_tipo, p_horas_uteis, p_dano, 'G1', 1, v_ganho);

  SELECT id INTO v_peso_linha_id
  FROM public.pesos_tarefa
  WHERE sistema = p_sistema AND tipo = p_tipo
  ORDER BY vigente_de DESC
  LIMIT 1;

  INSERT INTO public.atraso_pendente_do_gestor (
    sistema, tipo, tarefa_dono_id, user_id, titulo, peso_tarefa_id, peso, valor_pontos,
    atraso_horas_uteis, dias_uteis_atraso, fator_tempo, dano, natureza,
    origem_atraso, grau_decidido
  ) VALUES (
    p_sistema, p_tipo, p_tarefa_dono_id, p_user_id, p_titulo, v_peso_linha_id,
    (v_sim ->> 'peso')::integer, (v_sim ->> 'valor_pontos')::integer,
    COALESCE(p_horas_uteis, 0),
    floor(COALESCE(p_horas_uteis, 0) / 10)::integer,
    (v_sim ->> 'fator_tempo')::numeric, COALESCE(p_dano, 0),
    CASE WHEN p_origem = 'causa_externa' THEN 0 ELSE 1 END,
    CASE WHEN p_origem IN ('medido', 'herdado', 'causa_externa', 'aguardando') THEN p_origem ELSE 'medido' END,
    -- O sistema sozinho nunca passa de atraso simples; causa externa ja chega
    -- decidida como G0 (nao conta contra ninguem).
    CASE WHEN p_origem = 'causa_externa' THEN 'G0' ELSE 'G1' END
  )
  ON CONFLICT (sistema, tarefa_dono_id) WHERE tarefa_dono_id IS NOT NULL
  DO UPDATE SET
    atraso_horas_uteis = GREATEST(public.atraso_pendente_do_gestor.atraso_horas_uteis, EXCLUDED.atraso_horas_uteis),
    dias_uteis_atraso = GREATEST(public.atraso_pendente_do_gestor.dias_uteis_atraso, EXCLUDED.dias_uteis_atraso),
    fator_tempo = GREATEST(public.atraso_pendente_do_gestor.fator_tempo, EXCLUDED.fator_tempo),
    dano = GREATEST(public.atraso_pendente_do_gestor.dano, EXCLUDED.dano)
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('id', v_id, 'conta', v_sim);
END;
$fn$;

REVOKE ALL ON FUNCTION public.abrir_atraso_do_gestor(text, text, uuid, uuid, text, numeric, smallint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.abrir_atraso_do_gestor(text, text, uuid, uuid, text, numeric, smallint, text) TO service_role;

CREATE OR REPLACE FUNCTION public.atrasos_a_classificar(p_limite integer DEFAULT 50)
RETURNS TABLE (
  id uuid,
  sistema text,
  tipo text,
  titulo text,
  user_id uuid,
  peso integer,
  valor_pontos integer,
  atraso_horas_uteis numeric,
  fator_tempo numeric,
  dano smallint,
  grau_decidido text,
  classificar_ate timestamptz,
  perda_simulada integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT a.id, a.sistema, a.tipo, a.titulo, a.user_id, a.peso, a.valor_pontos,
         a.atraso_horas_uteis, a.fator_tempo, a.dano, a.grau_decidido, a.classificar_ate,
         (CASE WHEN a.grau_decidido = 'G0' OR a.peso = 0 THEN 0
               ELSE LEAST(
                 ROUND(a.valor_pontos * a.fator_tempo * public.fator_do_dano(a.dano)
                       * public.fator_da_natureza(a.grau_decidido) * a.circunstancia),
                 CASE WHEN a.grau_decidido = 'G1' THEN 2 * a.valor_pontos ELSE 5 * a.valor_pontos END)
          END)::integer AS perda_simulada
  FROM public.atraso_pendente_do_gestor a
  WHERE (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'))
    AND a.criado_em > now() - interval '30 days'
  ORDER BY a.decidido_em NULLS FIRST, a.classificar_ate
  LIMIT GREATEST(1, LEAST(COALESCE(p_limite, 50), 200));
$fn$;

REVOKE ALL ON FUNCTION public.atrasos_a_classificar(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.atrasos_a_classificar(integer) TO authenticated;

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
  v_uid uuid := auth.uid();
  v_linha public.atraso_pendente_do_gestor%ROWTYPE;
  v_sim jsonb;
  v_ganho integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para classificar atraso' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_role(v_uid, 'admin') AND NOT public.has_role(v_uid, 'manager') THEN
    RAISE EXCEPTION 'somente admin ou gestor classifica atraso' USING ERRCODE = '42501';
  END IF;
  IF p_grau NOT IN ('G0', 'G1', 'G2a', 'G2b', 'G2c', 'G3', 'G4') THEN
    RAISE EXCEPTION 'grau invalido: use G0, G1, G2a, G2b, G2c, G3 ou G4' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_linha FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id;
  IF v_linha.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;
  -- G3 e G4 exigem motivo escrito: o caso sai do jogo e vira apuracao.
  IF p_grau IN ('G3', 'G4') AND btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'reincidencia e caso intencional exigem motivo escrito' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM(pontos), 0) INTO v_ganho
  FROM public.extrato_pontos
  WHERE user_id = v_linha.user_id AND pontos > 0
    AND criado_em >= date_trunc('month', now());

  v_sim := public.simular_atraso_da_tarefa(
             v_linha.sistema, v_linha.tipo, v_linha.atraso_horas_uteis,
             v_linha.dano, p_grau, v_linha.circunstancia, v_ganho);

  UPDATE public.atraso_pendente_do_gestor
  SET grau_decidido = p_grau,
      natureza = CASE p_grau
                   WHEN 'G0' THEN 0 WHEN 'G1' THEN 1 WHEN 'G2a' THEN 2
                   WHEN 'G2b' THEN 2 WHEN 'G2c' THEN 2 WHEN 'G3' THEN 3 ELSE 4 END,
      decidido_em = now(),
      decidido_por = v_uid,
      motivo = COALESCE(NULLIF(btrim(p_motivo), ''), motivo)
  WHERE id = p_atraso_id;

  -- G0 nao gera lancamento: causa externa nao conta contra ninguem. Os demais
  -- entram no extrato como simulacao enquanto a fase de perdas nao for liberada.
  IF p_grau <> 'G0' AND (v_sim ->> 'perda_aplicada')::integer > 0 THEN
    INSERT INTO public.extrato_pontos (
      user_id, tipo, pontos, atraso_id, pontos_brutos,
      pontos_cortados_pelo_teto, vale_de_verdade, explicacao, conta_aberta
    ) VALUES (
      v_linha.user_id,
      'atraso',
      -(v_sim ->> 'perda_aplicada')::integer,
      p_atraso_id,
      (v_sim ->> 'perda_bruta')::integer,
      (v_sim ->> 'perda_cortada_pelo_teto')::integer,
      false,
      'Atraso de ' || v_linha.atraso_horas_uteis || ' hora(s) util(eis) em '
        || COALESCE(v_linha.titulo, v_linha.tipo) || ' (' || p_grau || '). Simulacao: nao abate saldo ate a liberacao da fase de perdas.',
      v_sim
    );
  END IF;

  RETURN jsonb_build_object('id', p_atraso_id, 'grau', p_grau, 'conta', v_sim,
                            'simulado', p_grau <> 'G0', 'vale_de_verdade', false);
END;
$fn$;

REVOKE ALL ON FUNCTION public.classificar_atraso_da_tarefa(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.classificar_atraso_da_tarefa(uuid, text, text) TO authenticated;


CREATE OR REPLACE FUNCTION public.meu_extrato_de_pontos(p_dias integer DEFAULT 60)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_ganhos integer;
  v_perdas_simuladas integer;
  v_perdas_reais integer;
  v_itens jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para ver o extrato' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(SUM(pontos) FILTER (WHERE pontos > 0), 0),
         COALESCE(SUM(-pontos) FILTER (WHERE pontos < 0 AND NOT vale_de_verdade), 0),
         COALESCE(SUM(-pontos) FILTER (WHERE pontos < 0 AND vale_de_verdade), 0)
    INTO v_ganhos, v_perdas_simuladas, v_perdas_reais
  FROM public.extrato_pontos
  WHERE user_id = v_uid
    AND criado_em >= now() - (GREATEST(1, LEAST(COALESCE(p_dias, 60), 365)) || ' days')::interval;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', e.id, 'tipo', e.tipo, 'pontos', e.pontos,
           'simulacao', NOT e.vale_de_verdade,
           'explicacao', e.explicacao, 'conta', e.conta_aberta,
           'cortado_pelo_teto', e.pontos_cortados_pelo_teto,
           'estorna_id', e.estorna_id, 'criado_em', e.criado_em
         ) ORDER BY e.criado_em DESC), '[]'::jsonb)
    INTO v_itens
  FROM (
    SELECT * FROM public.extrato_pontos
    WHERE user_id = v_uid
    ORDER BY criado_em DESC
    LIMIT 100
  ) e;

  RETURN jsonb_build_object(
    'saldo_periodo', v_ganhos - v_perdas_reais,
    'ganhos', v_ganhos,
    'perdas_reais', v_perdas_reais,
    'perdas_simuladas', v_perdas_simuladas,
    'perdas_valendo', EXISTS (SELECT 1 FROM public.extrato_pontos WHERE user_id = v_uid AND vale_de_verdade),
    'itens', v_itens
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.meu_extrato_de_pontos(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.meu_extrato_de_pontos(integer) TO authenticated;

-- Colunas e indice que a carga literal abaixo usa nascem na 20261304090000. Aqui
-- entram declarados, sem valores: o que a migration grava e ela que grava.
ALTER TABLE public.pesos_tarefa ADD COLUMN IF NOT EXISTS codigo text;
ALTER TABLE public.pesos_tarefa ADD COLUMN IF NOT EXISTS cargo text;
ALTER TABLE public.pesos_tarefa ADD COLUMN IF NOT EXISTS dano_tipico integer CHECK (dano_tipico BETWEEN 0 AND 4);
ALTER TABLE public.pesos_tarefa ADD COLUMN IF NOT EXISTS causa_externa text;
CREATE UNIQUE INDEX IF NOT EXISTS pesos_tarefa_codigo_uk ON public.pesos_tarefa (codigo) WHERE codigo IS NOT NULL;

-- Trilha (20261301100000 e 20261303090000) depois da copia, como na producao:
-- antes, ela trocava o tipo de retorno de funcao ja existente.
\i :raiz/supabase/migrations/20261301100000_exclusao_logica_com_trilha.sql
\i :raiz/supabase/migrations/20261303090000_trilha_nas_tabelas_tecnicas.sql

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Champions'::text, 'CH-01'::text, 'Distribuir lead'::text, 0, 1, 2, 1, 1, false, false, true, 'pessoa'::text, 60, 'CH-01'::text, 'Coord. Comercial'::text, 2, 'parcial'::text),
  ('Champions'::text, 'CH-02'::text, 'Primeiro contato com a empresa'::text, 0, 1, 2, 0, 1, false, false, true, 'pessoa'::text, 60, 'CH-02'::text, 'Closer / SDR'::text, 4, 'parcial'::text),
  ('Champions'::text, 'CH-03'::text, 'Marcar lead qualificado ou descartado'::text, 0, 0, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'CH-03'::text, 'Closer / SDR'::text, 0, 'nao'::text),
  ('Champions'::text, 'CH-07'::text, 'Montar orcamento'::text, 0, 1, 2, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'CH-07'::text, 'Closer'::text, 4, 'sim'::text),
  ('Champions'::text, 'CH-08'::text, 'Follow-up do orcamento'::text, 0, 1, 1, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'CH-08'::text, 'Closer'::text, 2, 'sim'::text),
  ('Champions'::text, 'CH-09'::text, 'Retomar negociacao parada'::text, 0, 1, 1, 0, 0, false, false, true, 'pessoa'::text, 4320, 'CH-09'::text, 'Closer'::text, 2, 'nao'::text),
  ('Champions'::text, 'CH-12'::text, 'Completar dados de faturamento e entrega'::text, 1, 1, 0, 2, 0, false, false, true, 'pessoa'::text, 240, 'CH-12'::text, 'Closer'::text, 3, 'sim'::text),
  ('Champions'::text, 'CH-14'::text, 'Credito reprovado: negociar pagamento antecipado'::text, 1, 2, 1, 1, 0, false, false, true, 'pessoa'::text, 240, 'CH-14'::text, 'Closer'::text, 4, 'sim'::text),
  ('Champions'::text, 'CH-15'::text, 'Formalizar o pedido por e-mail'::text, 2, 2, 1, 2, 0, false, false, true, 'pessoa'::text, 480, 'CH-15'::text, 'Closer'::text, 4, 'sim'::text),
  ('Champions'::text, 'CH-19'::text, 'Pos-venda: confirmar entrega e pedir avaliacao'::text, 0, 0, 1, 0, 0, false, false, true, 'pessoa'::text, 480, 'CH-19'::text, 'Closer'::text, 1, 'nao'::text),
  ('Champions'::text, 'CH-20'::text, 'Tratar avaliacao baixa do cliente'::text, 0, 1, 2, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'CH-20'::text, 'Closer e Coord. Comercial'::text, 1, 'nao'::text),
  ('Champions'::text, 'CH-21'::text, 'Decidir pedido de cancelamento'::text, 1, 2, 1, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'CH-21'::text, 'Coord. Comercial'::text, 2, 'nao'::text),
  ('Champions'::text, 'CH-22'::text, 'Aprovar primeira peca (lado comercial)'::text, 2, 2, 2, 2, 2, false, false, true, 'pessoa'::text, 240, 'CH-22'::text, 'Closer'::text, 3, 'sim'::text),
  ('Champions'::text, 'CH-23'::text, 'Revisar layout e enviar ao cliente'::text, 1, 1, 2, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'CH-23'::text, 'Closer'::text, 2, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Gifts'::text, 'GI-02'::text, 'Aprovar desconto acima da alada'::text, 0, 1, 2, 1, 0, false, false, true, 'pessoa'::text, 120, 'GI-02'::text, 'Coord. Comercial'::text, 2, 'nao'::text),
  ('Gifts'::text, 'GI-06'::text, 'Conferir o PDF da proposta'::text, 0, 1, 2, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'GI-06'::text, 'Closer'::text, 2, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Design'::text, 'DS-01'::text, 'Criar layout/mockup do produto'::text, 1, 1, 2, 1, 0, false, false, true, 'pessoa'::text, 480, 'DS-01'::text, 'Designer'::text, 2, 'sim'::text),
  ('Design'::text, 'DS-02'::text, 'Distribuir a fila de criacao'::text, 0, 1, 1, 2, 0, false, false, true, 'pessoa'::text, 240, 'DS-02'::text, 'Coord. de Criacao'::text, 1, 'nao'::text),
  ('Design'::text, 'DS-04'::text, 'Revisao tecnica do layout'::text, 1, 1, 1, 1, 1, false, false, true, 'pessoa'::text, 120, 'DS-04'::text, 'Coord. de Criacao'::text, 2, 'nao'::text),
  ('Design'::text, 'DS-07'::text, 'Fechar a O.S. do item'::text, 2, 2, 1, 2, 2, false, false, true, 'pessoa'::text, 480, 'DS-07'::text, 'Coord. de Arte-Final / arte-finalista'::text, 3, 'sim'::text),
  ('Design'::text, 'DS-07b'::text, 'Aprovar primeira peca (lado tecnico)'::text, 2, 2, 2, 2, 2, false, false, true, 'pessoa'::text, 240, 'DS-07b'::text, 'Coord. de Criacao'::text, 3, 'sim'::text),
  ('Design'::text, 'DS-09'::text, 'Executar a arte-final'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DS-09'::text, 'Arte-finalista'::text, 0, 'nao'::text),
  ('Design'::text, 'DS-10'::text, 'Aprovar a ficha da O.S. (fabricado)'::text, 2, 2, 0, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'DS-10'::text, 'Coord. de Compras'::text, 2, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Supply'::text, 'SU-01'::text, 'Cotar e comprar o item'::text, 2, 2, 0, 2, 1, false, false, true, 'pessoa'::text, 480, 'SU-01'::text, 'Analista de Compras'::text, 3, 'sim'::text),
  ('Supply'::text, 'SU-03'::text, 'Escolher fornecedor e emitir a ordem de compra'::text, 2, 2, 0, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SU-03'::text, 'Analista / Coord. de Compras'::text, 3, 'nao'::text),
  ('Supply'::text, 'SU-05'::text, 'Enviar comprovante ao fornecedor'::text, 2, 1, 0, 1, 0, false, false, true, 'pessoa'::text, 240, 'SU-05'::text, 'Comprador da ordem'::text, 3, 'sim'::text),
  ('Supply'::text, 'SU-06'::text, 'Cobrar fornecedor atrasado'::text, 2, 1, 1, 2, 0, false, false, true, 'pessoa'::text, NULL::integer, 'SU-06'::text, 'Comprador'::text, 3, 'sim'::text),
  ('Supply'::text, 'SU-09'::text, 'Comunicar a ocorrencia ao fornecedor'::text, 2, 2, 1, 1, 1, false, false, true, 'pessoa'::text, 240, 'SU-09'::text, 'Comprador da ordem'::text, 3, 'nao'::text),
  ('Supply'::text, 'SU-10'::text, 'Tratar pedido de cancelamento da compra'::text, 1, 2, 0, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SU-10'::text, 'Coord. de Compras'::text, 3, 'nao'::text),
  ('Supply'::text, 'SU-11'::text, 'Liberar a compra do fabricado'::text, 2, 2, 0, 2, 1, false, false, true, 'pessoa'::text, 480, 'SU-11'::text, 'Analista de Compras'::text, 3, 'sim'::text),
  ('Supply'::text, 'SU-12'::text, 'Repor pecas (perda na gravacao)'::text, 2, 2, 1, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SU-12'::text, 'Compras'::text, 4, 'sim'::text),
  ('Supply'::text, 'SU-13'::text, 'Tratar ocorrencia aberta na triagem'::text, 2, 2, 1, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SU-13'::text, 'Compras e Estoque'::text, 3, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Fast'::text, 'FG-01'::text, 'Aceitar ou devolver a O.S.'::text, 2, 1, 0, 2, 0, false, false, true, 'pessoa'::text, 240, 'FG-01'::text, 'Coord. de Gravacao'::text, 1, 'nao'::text),
  ('Fast'::text, 'FG-03'::text, 'Agendar a gravacao'::text, 2, 1, 0, 2, 0, false, false, true, 'pessoa'::text, 480, 'FG-03'::text, 'Coord. de Gravacao'::text, 2, 'sim'::text),
  ('Fast'::text, 'FG-04'::text, 'Fazer e registrar a primeira peca com foto'::text, 2, 2, 2, 2, 2, false, false, true, 'pessoa'::text, NULL::integer, 'FG-04'::text, 'Tecnico de gravacao'::text, 4, 'sim'::text),
  ('Fast'::text, 'FG-05'::text, 'Registrar perdas'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'FG-05'::text, 'Tecnico de gravacao'::text, 2, 'nao'::text),
  ('Fast'::text, 'FG-07'::text, 'Concluir a gravacao ate o fim previsto'::text, 2, 2, 1, 1, 2, false, false, true, 'time'::text, NULL::integer, 'FG-07'::text, 'Lider / tecnico'::text, 3, 'sim'::text),
  ('Fast'::text, 'FG-08'::text, 'Manusear, embalar e montar kit'::text, 2, 1, 1, 1, 1, false, false, true, 'time'::text, 480, 'FG-08'::text, 'Manuseio'::text, 2, 'sim'::text),
  ('Fast'::text, 'FG-09'::text, 'Checklist de embalagem'::text, 0, 0, 0, 0, 0, false, false, true, 'time'::text, NULL::integer, 'FG-09'::text, 'Embalador'::text, 0, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Estoki'::text, 'ES-01'::text, 'Receber e conferir os volumes da compra'::text, 1, 2, 0, 2, 1, false, false, true, 'pessoa'::text, 240, 'ES-01'::text, 'Expedicao - Entrada'::text, 2, 'sim'::text),
  ('Estoki'::text, 'ES-02'::text, 'Bipar os volumes'::text, 0, 0, 0, 0, 0, false, false, true, 'time'::text, NULL::integer, 'ES-02'::text, 'Ajudante de carga e descarga'::text, 0, 'nao'::text),
  ('Estoki'::text, 'ES-04'::text, 'Triar e fazer o controle de qualidade do lote'::text, 2, 2, 1, 2, 1, false, false, true, 'time'::text, 480, 'ES-04'::text, 'Estoque e Triagem'::text, 3, 'sim'::text),
  ('Estoki'::text, 'ES-06'::text, 'Amostragem na triagem'::text, 0, 0, 0, 0, 0, false, false, true, 'time'::text, NULL::integer, 'ES-06'::text, 'Especialista de Triagem'::text, 0, 'nao'::text),
  ('Estoki'::text, 'ES-09'::text, 'Decidir troca ou conserto das reprovadas'::text, 2, 2, 1, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'ES-09'::text, 'Coord. de Compras'::text, 3, 'nao'::text),
  ('Estoki'::text, 'ES-10'::text, 'Conferir pedido completo e separar volumes'::text, 2, 1, 2, 1, 1, false, false, true, 'pessoa'::text, 1440, 'ES-10'::text, 'Expedicao - Saida'::text, 3, 'sim'::text),
  ('Estoki'::text, 'ES-11'::text, 'Recontar quando a contagem nao bate'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'ES-11'::text, 'Expedicao - Saida'::text, 0, 'nao'::text),
  ('Estoki'::text, 'ES-13'::text, 'Despachar o pedido'::text, 2, 1, 2, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'ES-13'::text, 'Expedicao - Saida'::text, 4, 'sim'::text),
  ('Estoki'::text, 'ES-15'::text, 'Bipe na coleta'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'ES-15'::text, 'Expedicao - Saida'::text, 0, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Logistica'::text, 'LO-01'::text, 'Definir a data-limite de despacho'::text, 2, 0, 1, 2, 0, false, false, true, 'pessoa'::text, 480, 'LO-01'::text, 'Logistica'::text, 3, 'nao'::text),
  ('Logistica'::text, 'LO-02'::text, 'Planejar a coleta (modal)'::text, 2, 1, 0, 2, 0, false, false, true, 'pessoa'::text, 240, 'LO-02'::text, 'Logistica'::text, 2, 'sim'::text),
  ('Logistica'::text, 'LO-03'::text, 'Programar a expedicao (frete, coleta, romaneio)'::text, 2, 1, 2, 1, 0, false, false, true, 'pessoa'::text, 1440, 'LO-03'::text, 'Logistica'::text, 3, 'nao'::text),
  ('Logistica'::text, 'LO-05'::text, 'Escolher transporte quando nenhuma opcao atende'::text, 2, 2, 2, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'LO-05'::text, 'Logistica'::text, 3, 'sim'::text),
  ('Logistica'::text, 'LO-07'::text, 'Conferir volumes na coleta'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'LO-07'::text, 'Logistica / motorista'::text, 0, 'nao'::text),
  ('Logistica'::text, 'LO-08'::text, 'Tratar entrega atrasada em transito'::text, 2, 1, 2, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'LO-08'::text, 'Logistica'::text, 4, 'sim'::text),
  ('Logistica'::text, 'LO-10'::text, 'Tratar fatura de frete diferente da cotacao'::text, 0, 1, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'LO-10'::text, 'Logistica'::text, 1, 'nao'::text),
  ('Logistica'::text, 'LO-11'::text, 'Contratar e acompanhar o transporte'::text, 2, 1, 2, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'LO-11'::text, 'Logistica'::text, 4, 'sim'::text),
  ('Logistica'::text, 'LA-03'::text, 'Tratar corrida parada ou fora de rota'::text, 2, 1, 1, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'LA-03'::text, 'Logistica'::text, 4, 'sim'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Finance'::text, 'FI-02'::text, 'Pagar fornecedor (parcela da compra)'::text, 2, 2, 0, 2, 2, false, false, true, 'pessoa'::text, 120, 'FI-02'::text, 'Contas a Pagar'::text, 3, 'sim'::text),
  ('Finance'::text, 'FI-03'::text, 'Validar chave PIX por videochamada'::text, 1, 2, 0, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'FI-03'::text, 'A confirmar'::text, 3, 'sim'::text),
  ('Finance'::text, 'FI-04'::text, 'Aprovar pagamento fora da alada de quem pediu'::text, 2, 2, 0, 2, 2, false, false, true, 'pessoa'::text, 120, 'FI-04'::text, 'Analista / Diretora Financeira'::text, 3, 'nao'::text),
  ('Finance'::text, 'FI-05'::text, 'Mover para Pagar'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'FI-05'::text, 'Alada'::text, 0, 'nao'::text),
  ('Finance'::text, 'FI-07'::text, 'Tratar pagamento nao realizado'::text, 2, 2, 0, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'FI-07'::text, 'Analista Financeiro'::text, 3, 'sim'::text),
  ('Finance'::text, 'FI-10'::text, 'Pagar frete, comissao, vale ou reembolso'::text, 1, 1, 0, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'FI-10'::text, 'Contas a Pagar'::text, 2, 'nao'::text),
  ('Finance'::text, 'FI-22'::text, 'Pagar o saldo do fabricado'::text, 1, 2, 0, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'FI-22'::text, 'Contas a Pagar'::text, 3, 'sim'::text),
  ('Finance'::text, 'FI-23'::text, 'Pagar boleto vencendo'::text, 0, 1, 0, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'FI-23'::text, 'A confirmar'::text, 1, 'nao'::text),
  ('Finance'::text, 'FI-11'::text, 'Analisar credito do cliente'::text, 1, 2, 1, 2, 1, false, false, true, 'pessoa'::text, 120, 'FI-11'::text, 'Analista de credito'::text, 3, 'sim'::text),
  ('Finance'::text, 'FI-12'::text, 'Emitir boleto, cobrar o sinal e lancar os titulos'::text, 2, 2, 0, 2, 0, false, false, true, 'pessoa'::text, 480, 'FI-12'::text, 'Contas a Receber'::text, 2, 'nao'::text),
  ('Finance'::text, 'FI-13'::text, 'Cobrar boleto (regua de vencimento)'::text, 0, 2, 1, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'FI-13'::text, 'Contas a Receber + vendedor'::text, 1, 'sim'::text),
  ('Finance'::text, 'FI-14'::text, 'Cobranca de inadimplente'::text, 0, 2, 1, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'FI-14'::text, 'Contas a Receber'::text, 1, 'nao'::text),
  ('Finance'::text, 'FI-16'::text, 'Faturar e emitir a nota do pedido'::text, 2, 2, 2, 2, 2, false, false, true, 'pessoa'::text, 480, 'FI-16'::text, 'Faturamento'::text, 4, 'sim'::text),
  ('Finance'::text, 'FI-17'::text, 'Corrigir falha na validacao da nota'::text, 2, 1, 1, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'FI-17'::text, 'Faturamento'::text, 4, 'nao'::text),
  ('Finance'::text, 'FI-18'::text, 'Clique de emissao'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'FI-18'::text, 'Faturamento'::text, 0, 'nao'::text),
  ('Finance'::text, 'FI-19'::text, 'Agir no alerta das 20 h (nota ainda cancelavel)'::text, 0, 2, 1, 0, 2, false, false, true, 'pessoa'::text, NULL::integer, 'FI-19'::text, 'Faturamento'::text, 2, 'nao'::text),
  ('Finance'::text, 'FI-20'::text, 'Enviar nota de venda e boleto ao cliente'::text, 0, 1, 1, 0, 0, false, false, true, 'pessoa'::text, 480, 'FI-20'::text, 'Faturamento e Contas a Receber'::text, 1, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Singu'::text, 'SI-04'::text, 'Decidir a homologacao do fornecedor'::text, 1, 2, 0, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SI-04'::text, 'Coord. de Compras ou Direcao'::text, 2, 'sim'::text),
  ('Singu'::text, 'SI-05'::text, 'Video na troca de chave PIX'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'SI-05'::text, 'A confirmar'::text, 0, 'nao'::text),
  ('Singu'::text, 'SI-07'::text, 'Proteger cliente da carteira'::text, 0, 2, 1, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SI-07'::text, 'Closer'::text, 2, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Administrativo'::text, 'DP-01'::text, 'Aprovar solicitacao de vaga'::text, 0, 1, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-01'::text, 'Chefe da area - Direcao'::text, 1, 'nao'::text),
  ('Administrativo'::text, 'DP-02'::text, 'Cumprir cada etapa da admissao'::text, 0, 1, 0, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'DP-02'::text, 'DP / TI / estoque'::text, 1, 'sim'::text),
  ('Administrativo'::text, 'DP-03'::text, 'Criar acessos do novo colaborador'::text, 0, 0, 0, 2, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-03'::text, 'TI'::text, 1, 'nao'::text),
  ('Administrativo'::text, 'DP-04'::text, 'Confirmar a revogacao de acessos'::text, 0, 2, 2, 0, 2, false, false, true, 'pessoa'::text, NULL::integer, 'DP-04'::text, 'TI'::text, 3, 'nao'::text),
  ('Administrativo'::text, 'DP-05'::text, 'Aprovar ferias ou ausencia'::text, 0, 0, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-05'::text, 'Chefe, RH e Direcao'::text, 0, 'nao'::text),
  ('Administrativo'::text, 'DP-06'::text, 'Aprovar e pagar o vale'::text, 0, 1, 0, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'DP-06'::text, 'Financeiro'::text, 1, 'nao'::text),
  ('Administrativo'::text, 'DP-08'::text, 'Fazer a avaliacao de experiencia'::text, 0, 1, 0, 0, 2, false, false, true, 'pessoa'::text, NULL::integer, 'DP-08'::text, 'A confirmar'::text, 2, 'nao'::text),
  ('Administrativo'::text, 'DP-09'::text, 'Montar/atualizar as trilhas de integracao'::text, 0, 0, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-09'::text, 'RH'::text, 0, 'nao'::text),
  ('Administrativo'::text, 'DP-10'::text, 'Entregar EPI pedido'::text, 0, 1, 0, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'DP-10'::text, 'Estoque'::text, 2, 'sim'::text),
  ('Administrativo'::text, 'DP-11'::text, 'Validar atestado e ajustar o ponto'::text, 0, 1, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-11'::text, 'A confirmar'::text, 1, 'nao'::text),
  ('Administrativo'::text, 'DP-12'::text, 'Pedir os pagamentos da folha ao Financeiro'::text, 0, 2, 0, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'DP-12'::text, 'DP'::text, 3, 'nao'::text),
  ('Administrativo'::text, 'DP-13'::text, 'Autorizar emprestimo (3 autorizacoes)'::text, 0, 1, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-13'::text, 'Coordenador, RH, gestor'::text, 0, 'nao'::text),
  ('Administrativo'::text, 'DP-14'::text, 'Abrir a admissao do contratado'::text, 0, 0, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-14'::text, 'A confirmar'::text, 0, 'nao'::text),
  ('Administrativo'::text, 'TI-01'::text, 'Rotina de backup'::text, 0, 2, 1, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'TI-01'::text, 'TI'::text, 4, 'nao'::text),
  ('Administrativo'::text, 'TI-02'::text, 'Renovar licenca/assinatura vencendo'::text, 0, 1, 0, 2, 0, false, false, true, 'pessoa'::text, NULL::integer, 'TI-02'::text, 'A confirmar'::text, 1, 'nao'::text),
  ('Administrativo'::text, 'LC-01'::text, 'Limpeza do dia'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'LC-01'::text, 'Limpeza e Conservacao'::text, 0, 'nao'::text),
  ('Administrativo'::text, 'LC-02'::text, 'Compra interna (da solicitacao a retirada)'::text, 0, 0, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'LC-02'::text, 'A confirmar'::text, 0, 'sim'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Zapp'::text, 'ZA-03'::text, 'Promessa da conversa vira tarefa'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'ZA-03'::text, 'Quem recebe'::text, 1, 'nao'::text),
  ('Zapp'::text, 'ZA-04'::text, 'Pode fechar no WhatsApp'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'ZA-04'::text, 'Vendedor'::text, 0, 'nao'::text),
  ('Zapp'::text, 'ZA-05'::text, 'Conversa parada encerrada'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'ZA-05'::text, 'Atendente'::text, 0, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Transversal'::text, 'X-01'::text, 'Definir responsavel para papel sem ocupante'::text, 2, 0, 0, 2, 0, false, false, true, 'pessoa'::text, 240, 'X-01'::text, 'Coordenador do time'::text, 2, 'sim'::text),
  ('Transversal'::text, 'X-02'::text, 'Tratar robo parado'::text, 2, 1, 0, 2, 0, false, false, true, 'pessoa'::text, 240, 'X-02'::text, 'Coordenador do time'::text, 2, 'parcial'::text),
  ('Transversal'::text, 'X-04'::text, 'Tarefa pedida por outro sistema'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'X-04'::text, 'Quem recebe'::text, 0, 'nao'::text),
  ('Transversal'::text, 'X-05'::text, 'Tarefa filha replicada para outro time'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'X-05'::text, 'Quem recebe'::text, 0, 'sim'::text),
  ('Transversal'::text, 'X-06'::text, 'Tarefa avulsa atribuida'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'X-06'::text, 'Quem recebe'::text, 0, 'nao'::text),
  ('Transversal'::text, 'X-07'::text, 'Tarefa recorrente do cargo'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'X-07'::text, 'O cargo'::text, 0, 'nao'::text),
  ('Transversal'::text, 'X-08'::text, 'Desbloquear trava de negocio'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'X-08'::text, 'Quem resolve'::text, 0, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);


-- --- receptor do kit (20261294000000): tabelas que o evento le e grava ---
CREATE TABLE public.economy_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL,
  source_id text NOT NULL,
  credit text NOT NULL,
  amount integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, source_id, credit)
);
ALTER TABLE public.economy_grants ADD COLUMN revoked_at timestamptz, ADD COLUMN revoke_reason text;
CREATE TABLE public.tarefa_pontuacao_config (
  id boolean PRIMARY KEY, xp_padrao integer, coins_padrao integer,
  xp_por_hora_util_atraso integer, bonus_antecipacao_percent integer,
  percentual_xp_em_atraso integer, percentual_moedas_em_atraso integer
);
CREATE TABLE public.evento_inbox (
  evento_id uuid PRIMARY KEY, tipo text, origem text, ocorrido_em timestamptz,
  ids jsonb, dados jsonb, processado_em timestamptz, efeito jsonb,
  recebido_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.tarefa_evento_estado (
  tarefa_dono_id uuid PRIMARY KEY, versao_aplicada integer, ultimo_evento_id uuid,
  ultimo_tipo text, atualizado_em timestamptz
);
CREATE TABLE public.colaborador_vinculo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), dp_colaborador_id uuid, user_id uuid
);
CREATE TABLE public.tarefa_penalidade_aplicada (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tarefa_dono_id uuid NOT NULL, dia date NOT NULL,
  user_id uuid, xp_deducted integer, atraso_horas_uteis numeric, evento_id uuid,
  UNIQUE (tarefa_dono_id, dia)
);
CREATE TABLE public.task_penalties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, task_score_id uuid,
  penalty_type text, xp_deducted integer, reason text
);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS xp integer NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email text;
