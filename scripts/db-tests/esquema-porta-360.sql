-- Esquema minimo para provar a porta indicadores-360 pelo caminho do consumidor
-- (E338) em Postgres descartavel. Base: esquema minimo do E456 (pesos, atraso,
-- extrato e funcoes que a loja usa). Nada aqui vai para a producao: e so o que a
-- funcao da porta le.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE SCHEMA IF NOT EXISTS auth;

-- papeis que o Supabase sempre cria; o esquema minimo precisa deles para GRANT
DO $r$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN;
  END IF;
END
$r$;
DROP TABLE IF EXISTS auth.users;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $j$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$j$;

-- Na producao o auth.uid() le o pedido assinado; aqui o ensaio grava a mesma
-- configuracao que o set_config do teste escreve. Sem isso a porta ve o usuario
-- como nulo e recusa como nao-admin.
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $a$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claim.sub', true), ''),
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$a$;

-- Sem a chave estrangeira para auth.users: no ensaio o perfil da loja nao roda e
-- o usuario do teste e so um uuid. A FK existe na producao e nao interfere na porta.
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id uuid NOT NULL,
  role text NOT NULL,
  PRIMARY KEY (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(p_user uuid, p_role text) RETURNS boolean
LANGUAGE sql STABLE SET search_path TO 'pg_catalog', 'public' AS $a$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_user AND r.role = p_role)
$a$;

-- A prova da porta tambem usa o atalho public.is_admin(), que na producao passa
-- pelo mesmo papel 'admin'.
CREATE OR REPLACE FUNCTION public.is_admin(p_user uuid DEFAULT auth.uid()) RETURNS boolean
LANGUAGE sql STABLE SET search_path TO 'pg_catalog', 'public' AS $a$
  SELECT public.has_role(p_user, 'admin')
$a$;

-- O gatilho de cadastro de perfil da loja exige o usuario em auth.users antes de
-- gravar papel. O ensaio nasce sem usuario, entao a prova cria o dela.

CREATE OR REPLACE FUNCTION public.prova_cria_usuario(p_id uuid) RETURNS uuid
LANGUAGE plpgsql AS $a$
BEGIN
  INSERT INTO auth.users (id, email) VALUES (p_id, p_id::text || '@ensaio.local')
  ON CONFLICT (id) DO NOTHING;
  RETURN p_id;
END
$a$;

CREATE TABLE IF NOT EXISTS public.indicadores_360_chaves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  empresa_id text,
  chave_hash text NOT NULL UNIQUE,
  ativo boolean NOT NULL DEFAULT true,
  expira_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.custom_quests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  deadline_days integer,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quest_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quest_id uuid NOT NULL REFERENCES public.custom_quests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.kudos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id uuid,
  to_user_id uuid,
  mensagem text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  trail_id uuid,
  issued_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.trail_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  trail_id uuid,
  completed_at timestamptz
);
create schema if not exists auth;
-- auth.uid() do Supabase: lê o claim da sessão. Aqui, um GUC.
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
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

-- (aplicar_trilha_exclusao vem da migration 20261301100000; a prova roda depois dela)

-- (papeis anon/authenticated/service_role e has_role de ensaio: criados no cabecalho)

-- Carga: as 104 linhas de public.pesos_tarefa vem da 20261304090000 (ja na producao),
-- copiadas literalmente. Sem elas a foto do ensaio nasce vazia e a correcao
-- de valores nao tem o que corrigir.













