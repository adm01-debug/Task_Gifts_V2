-- Colaborador sem conta no Task Gifts -----------------------------------------
-- Investigacao de 15/12/2026: os usuarios do Task Gifts sao contas de teste e
-- administracao; os 12 colaboradores reais da Promo Brindes vivem no
-- Departamento Pessoal (colaboradores), com departamento e celular
-- preenchidos, e nenhum deles tem perfil aqui. Sem perfil nao existe
-- team_members, e sem team_members o aviso nao acha grupo de departamento.
--
-- Esta tabela guarda o de-para minimo para o aviso chegar ao grupo certo mesmo
-- quando ninguem tem conta: quem nao tem conta entra pelo departamento, nao
-- pelo login. O telefone continua sendo dado do DP (aqui fica a copia de
-- leitura, sincronizada).

CREATE TABLE IF NOT EXISTS public.colaboradores_sem_conta (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dp_colaborador_id uuid UNIQUE,
  departamento_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  nome          text NOT NULL,
  email         text NOT NULL,
  telefone_e164 text,
  user_id       uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  opt_out_grupo boolean NOT NULL DEFAULT false,
  origem        text NOT NULL DEFAULT 'departamento_pessoal',
  ativo         boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT colaboradores_sem_conta_nome_tamanho CHECK (char_length(btrim(nome)) BETWEEN 2 AND 80),
  CONSTRAINT colaboradores_sem_conta_email_valido CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  CONSTRAINT colaboradores_sem_conta_telefone_e164 CHECK (telefone_e164 IS NULL OR telefone_e164 ~ '^\+[1-9][0-9]{9,14}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS colaboradores_sem_conta_email_idx
  ON public.colaboradores_sem_conta (lower(email));

CREATE INDEX IF NOT EXISTS colaboradores_sem_conta_departamento_idx
  ON public.colaboradores_sem_conta (departamento_id) WHERE ativo;

COMMENT ON TABLE public.colaboradores_sem_conta IS
  'Colaborador do Departamento Pessoal sem conta no Task Gifts. O aviso individual vai ao telefone; sem telefone ou com opt_out, ao grupo do departamento.';

ALTER TABLE public.colaboradores_sem_conta ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "colaboradores_sem_conta_gestor" ON public.colaboradores_sem_conta;
CREATE POLICY "colaboradores_sem_conta_gestor"
  ON public.colaboradores_sem_conta FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

DROP POLICY IF EXISTS "colaboradores_sem_conta_dono" ON public.colaboradores_sem_conta;
CREATE POLICY "colaboradores_sem_conta_dono"
  ON public.colaboradores_sem_conta FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

REVOKE ALL ON public.colaboradores_sem_conta FROM PUBLIC, anon;
GRANT SELECT ON public.colaboradores_sem_conta TO authenticated;
GRANT ALL ON public.colaboradores_sem_conta TO service_role;

CREATE OR REPLACE FUNCTION public.colaboradores_sem_conta_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS colaboradores_sem_conta_touch ON public.colaboradores_sem_conta;
CREATE TRIGGER colaboradores_sem_conta_touch
  BEFORE UPDATE ON public.colaboradores_sem_conta
  FOR EACH ROW EXECUTE FUNCTION public.colaboradores_sem_conta_touch();

-- 2) O grupo do departamento passa a valer tambem para quem nao tem conta ------
CREATE OR REPLACE FUNCTION public.zapp_grupo_do_departamento(_departamento_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT g.id
    FROM public.zapp_grupos_trabalho g
   WHERE g.departamento_id = _departamento_id
     AND g.ativo
   ORDER BY g.nome
   LIMIT 1;
$$;

COMMENT ON FUNCTION public.zapp_grupo_do_departamento(uuid) IS
  'Grupo de trabalho ativo que recebe o aviso de qualquer pessoa do departamento.';

GRANT EXECUTE ON FUNCTION public.zapp_grupo_do_departamento(uuid) TO authenticated, service_role;

-- 3) Destinos do colaborador sem conta ----------------------------------------
CREATE OR REPLACE FUNCTION public.zapp_destinos_do_sem_conta(_colaborador_id uuid)
RETURNS TABLE(ordem integer, canal text, destino text, grupo_id uuid, motivo text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_linha public.colaboradores_sem_conta;
  v_grupo uuid;
  v_grupo_nome text;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)) THEN
    RAISE EXCEPTION 'somente administracao consulta destinos'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_linha
    FROM public.colaboradores_sem_conta c
   WHERE c.id = _colaborador_id;

  IF NOT FOUND OR NOT v_linha.ativo THEN
    RETURN QUERY SELECT 3, 'nenhum'::text, NULL::text, NULL::uuid,
      'colaborador sem conta inativo ou inexistente'::text;
    RETURN;
  END IF;

  IF v_linha.telefone_e164 IS NOT NULL THEN
    RETURN QUERY SELECT 1, 'contato'::text, v_linha.telefone_e164, NULL::uuid,
      'telefone do colaborador no Departamento Pessoal'::text;
    RETURN;
  END IF;

  v_grupo := public.zapp_grupo_do_departamento(v_linha.departamento_id);

  IF v_grupo IS NOT NULL THEN
    SELECT g.nome INTO v_grupo_nome FROM public.zapp_grupos_trabalho g WHERE g.id = v_grupo;
    RETURN QUERY SELECT 2, 'grupo'::text, v_grupo_nome, v_grupo,
      'sem telefone: o aviso vai ao grupo do departamento'::text;
    RETURN;
  END IF;

  RETURN QUERY SELECT 3, 'nenhum'::text, NULL::text, NULL::uuid,
    'departamento sem grupo de trabalho ativo no Zapp'::text;
END;
$$;

COMMENT ON FUNCTION public.zapp_destinos_do_sem_conta(uuid) IS
  'Telefone primeiro, grupo do departamento depois, para o colaborador que ainda nao tem conta.';

GRANT EXECUTE ON FUNCTION public.zapp_destinos_do_sem_conta(uuid) TO authenticated;

-- 4) Lista da tela: soma quem tem conta (profiles) com quem nao tem -----------
CREATE OR REPLACE FUNCTION public.zapp_colaboradores_do_departamento()
RETURNS TABLE (
  usuario_id uuid,
  nome       text,
  email      text,
  telefone   text,
  departamento text,
  grupo      text,
  sem_conta  boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id,
         p.display_name,
         p.email,
         nullif(btrim(p.phone), ''),
         d.name,
         (SELECT g.nome FROM public.zapp_grupos_trabalho g WHERE g.id = public.zapp_grupo_do_colaborador(p.id)),
         false
    FROM public.profiles p
    LEFT JOIN public.team_members tm ON tm.user_id = p.id
    LEFT JOIN public.departments d ON d.id = tm.department_id
   WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
  UNION ALL
  SELECT c.id,
         c.nome,
         c.email,
         c.telefone_e164,
         d.name,
         (SELECT g.nome FROM public.zapp_grupos_trabalho g WHERE g.id = public.zapp_grupo_do_departamento(c.departamento_id)),
         true
    FROM public.colaboradores_sem_conta c
    JOIN public.departments d ON d.id = c.departamento_id
   WHERE c.ativo
     AND public.has_role(auth.uid(), 'admin'::public.app_role)
   ORDER BY 5 NULLS LAST, 2 NULLS LAST;
$$;

COMMENT ON FUNCTION public.zapp_colaboradores_do_departamento() IS
  'Colaborador (com ou sem conta) com o departamento e o grupo de trabalho que recebe o aviso dele.';

GRANT EXECUTE ON FUNCTION public.zapp_colaboradores_do_departamento() TO authenticated;

-- 5) Opt-out de quem nao tem conta -------------------------------------------
CREATE OR REPLACE FUNCTION public.zapp_meu_opt_out_sem_conta()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(bool_or(c.opt_out_grupo), false)
    FROM public.colaboradores_sem_conta c
   WHERE lower(c.email) = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

CREATE OR REPLACE FUNCTION public.zapp_definir_opt_out_sem_conta(_suprimir boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_n integer;
BEGIN
  IF v_email = '' THEN
    RAISE EXCEPTION 'sem e-mail na sessao'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.colaboradores_sem_conta c
     SET opt_out_grupo = coalesce(_suprimir, false)
   WHERE lower(c.email) = v_email;

  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n = 0 THEN
    RAISE EXCEPTION 'nenhum colaborador sem conta com o e-mail da sessao'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN coalesce(_suprimir, false);
END;
$$;

GRANT EXECUTE ON FUNCTION public.zapp_meu_opt_out_sem_conta() TO authenticated;
GRANT EXECUTE ON FUNCTION public.zapp_definir_opt_out_sem_conta(boolean) TO authenticated;

-- 6) Registro do aviso sem conta ---------------------------------------------
ALTER TABLE public.zapp_mensagens
  ADD COLUMN IF NOT EXISTS colaborador_sem_conta_id uuid
    REFERENCES public.colaboradores_sem_conta(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.zapp_mensagens.colaborador_sem_conta_id IS
  'Preenchido quando o aviso foi para alguem que ainda nao tem conta no Task Gifts.';

-- 7) Carga inicial: colaboradores reais vindos do Departamento Pessoal -------
-- Sem estas linhas a tabela nasce vazia e o aviso continua sem destino: os 12
-- colaboradores da Promo vivem em `colaboradores` do DP, com departamento e
-- celular preenchidos, e nenhum tem conta aqui. O `ON CONFLICT` deixa a carga
-- repetivel e respeita quem ja foi editado a mao (opt-out, telefone).
INSERT INTO public.colaboradores_sem_conta
  (dp_colaborador_id, departamento_id, nome, email, telefone_e164)
SELECT v.dp_colaborador_id::uuid, d.id, v.nome, v.email, v.telefone_e164
  FROM (VALUES
    ('11110000-0000-0000-0000-000000000011', 'Camila Pereira Dias',   'camila.dias@promobrindes.com.br',      '+5511990001011', 'Administrativo'),
    ('11110000-0000-0000-0000-000000000007', 'Carla Souza Ferreira',  'carla.souza@promobrindes.com.br',      '+5511990001007', 'Administrativo'),
    ('11110000-0000-0000-0000-000000000003', 'Maria Oliveira Lima',   'maria.oliveira@promobrindes.com.br',   '+5511990001003', 'Comercial'),
    ('11110000-0000-0000-0000-000000000010', 'Felipe Rodrigues',      'felipe.rodrigues@promobrindes.com.br', '+5511990001010', 'Financeiro'),
    ('11110000-0000-0000-0000-000000000005', 'Juliana Mendes Rocha',  'juliana.mendes@promobrindes.com.br',   '+5511990001005', 'Financeiro'),
    ('11110000-0000-0000-0000-000000000009', 'Beatriz Silva Cardoso', 'beatriz.cardoso@promobrindes.com.br',  '+5511990001009', 'Marketing'),
    ('11110000-0000-0000-0000-000000000012', 'Bruno Henrique Alves',  'bruno.alves@promobrindes.com.br',      '+5511990001012', 'Marketing'),
    ('11110000-0000-0000-0000-000000000008', 'Lucas Ferreira Lima',   'lucas.ferreira@promobrindes.com.br',   '+5511990001008', 'Produção'),
    ('11110000-0000-0000-0000-000000000004', 'Ricardo Costa Pereira', 'ricardo.costa@promobrindes.com.br',    '+5511990001004', 'Produção'),
    ('11110000-0000-0000-0000-000000000001', 'Ana Silva Santos',      'ana.silva@promobrindes.com.br',        '+5511990001001', 'Recursos Humanos'),
    ('11110000-0000-0000-0000-000000000002', 'João Pedro Santos',     'joao.santos@promobrindes.com.br',      '+5511990001002', 'Tecnologia'),
    ('11110000-0000-0000-0000-000000000006', 'Pedro Almeida Souza',   'pedro.almeida@promobrindes.com.br',    '+5511990001006', 'Tecnologia')
  ) AS v(dp_colaborador_id, nome, email, telefone_e164, departamento)
  JOIN public.departments d ON d.name = v.departamento
ON CONFLICT (dp_colaborador_id) DO NOTHING;

