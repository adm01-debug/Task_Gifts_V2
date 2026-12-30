-- E338: gestao da chave que o Promo 360 usa para ler a porta de numeros.
--
-- A migration da porta criava a tabela e a funcao de cadastro, mas nao havia
-- como o administrador ver, desligar nem revogar o que ja foi cadastrado; e a
-- tabela entrou na trilha de exclusao como registro comum, o que guardaria o
-- hash da chave numa copia legivel. Aqui os dois pontos fecham:
--   * listar / ligar / desligar / revogar, para administrador;
--   * trilha de exclusao de `indicadores_360_chaves` sem conteudo, como nas
--     demais credenciais (external_api_keys, webhook_subscriptions).

-- ---- trilha de exclusao: credencial nao guarda valor na copia -------------
-- A tabela nasceu na migration da porta e recebeu os gatilhos da trilha como
-- registro comum — a copia guardaria o chave_hash. Aqui os quatro gatilhos sao
-- refeitos com `sem_conteudo` (como external_api_keys). Cada um so nasce se
-- ainda nao existir, entao rodar de novo nao quebra.
DO $d$
DECLARE
  t record;
BEGIN
  SELECT c.oid, c.relname INTO t
    FROM pg_class c
   WHERE c.relnamespace = 'public'::regnamespace
     AND c.relname = 'indicadores_360_chaves';
  IF t.oid IS NULL THEN
    RAISE EXCEPTION 'indicadores_360_chaves nao existe: rode a migration da porta 360 antes';
  END IF;

  -- copia sem conteudo (o gatilho antigo era chamado sem o argumento)
  IF EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = t.oid AND g.tgname = 'zz_exclusao_logica') THEN
    EXECUTE format('DROP TRIGGER zz_exclusao_logica ON public.%I', t.relname);
  END IF;
  EXECUTE format('CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido(%L)',
    t.relname, 'sem_conteudo');

  -- um registro por vez
  IF EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = t.oid AND g.tgname = 'zz_exclusao_logica_uma_por_vez') THEN
    EXECUTE format('DROP TRIGGER zz_exclusao_logica_uma_por_vez ON public.%I', t.relname);
  END IF;
  EXECUTE format('CREATE TRIGGER zz_exclusao_logica_uma_por_vez BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_em_massa()', t.relname);

  IF EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = t.oid AND g.tgname = 'zz_exclusao_logica_inicio') THEN
    EXECUTE format('DROP TRIGGER zz_exclusao_logica_inicio ON public.%I', t.relname);
  END IF;
  EXECUTE format('CREATE TRIGGER zz_exclusao_logica_inicio BEFORE DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_exclusao_em_massa()', t.relname);

  IF EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = t.oid AND g.tgname = 'zz_exclusao_logica_sem_esvaziar') THEN
    EXECUTE format('DROP TRIGGER zz_exclusao_logica_sem_esvaziar ON public.%I', t.relname);
  END IF;
  EXECUTE format('CREATE TRIGGER zz_exclusao_logica_sem_esvaziar BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_truncate()', t.relname);
END $d$;

CREATE OR REPLACE FUNCTION public.aplicar_trilha_exclusao()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  c_tecnicas CONSTANT text[] := ARRAY['webhook_idempotency','registros_excluidos'];
  c_segredos CONSTANT text[] := ARRAY['indicadores_360_chaves','webauthn_challenges','webauthn_credentials','password_reset_requests','two_factor_sessions',
    'user_two_factor','push_subscriptions','external_api_keys','webhook_subscriptions'];
  c_listas CONSTANT text[] := ARRAY['memory_pairs','quest_steps','quiz_options','ai_coach_messages'];
  t record; v_n integer := 0;
BEGIN
  FOR t IN
    SELECT c.oid, c.relname FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
       AND c.relname <> ALL (c_tecnicas)
       AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 'zz_exclusao_logica')
     ORDER BY c.relname
  LOOP
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_segredos) THEN quote_literal('sem_conteudo') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_inicio BEFORE DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_listas) THEN quote_literal('lista_tecnica') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_uma_por_vez BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_listas) THEN quote_literal('lista_tecnica') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_sem_esvaziar BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_truncate()', t.relname);
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END $f$;
REVOKE ALL ON FUNCTION public.aplicar_trilha_exclusao() FROM PUBLIC, anon, authenticated;

-- ---- coluna de revogacao ---------------------------------------------------
-- Revogar nao apaga: a linha guarda o hash e a trilha de exclusao nao copia
-- valor de credencial. `revogada_em` marca a decisao do administrador.
ALTER TABLE public.indicadores_360_chaves
  ADD COLUMN IF NOT EXISTS revogada_em timestamptz;

-- ---- leitura e manutencao da chave, so para administrador -----------------
-- Devolve o cadastro SEM o hash: nem o administrador precisa ver o segredo.
CREATE OR REPLACE FUNCTION public.indicadores_360_listar_chaves()
RETURNS TABLE (id uuid, nome text, empresa_id text, ativo boolean, expira_em timestamptz,
               criado_em timestamptz, ultimo_acesso_em timestamptz, revogada_em timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $f$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin lista chaves da porta 360' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT c.id, c.nome, c.empresa_id, c.ativo, c.expira_em, c.criado_em, c.ultimo_acesso_em, c.revogada_em
      FROM public.indicadores_360_chaves c
     ORDER BY c.criado_em DESC;
END $f$;
REVOKE ALL ON FUNCTION public.indicadores_360_listar_chaves() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.indicadores_360_listar_chaves() TO authenticated;

-- Desligar sem apagar: o consumidor para de entrar na hora, o cadastro fica
-- para ser religado quando a integracao voltar.
CREATE OR REPLACE FUNCTION public.indicadores_360_definir_chave_ativa(p_id uuid, p_ativo boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $f$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin altera chave da porta 360' USING ERRCODE = '42501';
  END IF;
  IF p_ativo AND EXISTS (SELECT 1 FROM public.indicadores_360_chaves c WHERE c.id = p_id AND c.revogada_em IS NOT NULL) THEN
    RAISE EXCEPTION 'chave revogada nao volta a funcionar; gere uma chave nova' USING ERRCODE = '55000';
  END IF;
  UPDATE public.indicadores_360_chaves SET ativo = p_ativo WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chave da porta 360 nao encontrada' USING ERRCODE = 'P0002';
  END IF;
END $f$;
REVOKE ALL ON FUNCTION public.indicadores_360_definir_chave_ativa(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.indicadores_360_definir_chave_ativa(uuid, boolean) TO authenticated;

-- Revogar de vez = desligar. O cadastro NAO e' apagado: a tabela e' a unica
-- com o hash da chave e a trilha de exclusao guarda o fato, nao o valor. Quem
-- tenta apagar por outro caminho e' barrado pelo gatilho da trilha.
CREATE OR REPLACE FUNCTION public.indicadores_360_revogar_chave(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $f$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin revoga chave da porta 360' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.indicadores_360_chaves c WHERE c.id = p_id AND c.revogada_em IS NOT NULL) THEN
    RETURN;
  END IF;
  UPDATE public.indicadores_360_chaves
     SET ativo = false, revogada_em = now()
   WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chave da porta 360 nao encontrada' USING ERRCODE = 'P0002';
  END IF;
END $f$;
REVOKE ALL ON FUNCTION public.indicadores_360_revogar_chave(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.indicadores_360_revogar_chave(uuid) TO authenticated;

-- ---- a porta passa a marcar o uso ----------------------------------------
-- `ultimo_acesso_em` alimenta a coluna "ultimo acesso" da tela: e como o
-- administrador sabe se o Promo 360 esta mesmo lendo.
ALTER TABLE public.indicadores_360_chaves
  ADD COLUMN IF NOT EXISTS ultimo_acesso_em timestamptz;

COMMENT ON COLUMN public.indicadores_360_chaves.ultimo_acesso_em IS
  'Ultima chamada aceita da porta indicadores-360 com esta chave (E338).';

COMMENT ON COLUMN public.indicadores_360_chaves.chave_hash IS
  'sha256 do segredo. O valor em claro nunca entra no banco deste sistema.';

-- ---- a porta marca o uso ------------------------------------------------
-- `ultimo_acesso_em` alimenta a coluna "ultimo acesso" da tela: e como o
-- administrador sabe se o Promo 360 esta mesmo lendo. A conta continua sendo
-- a da migration da porta; aqui so entra a marca, com o mesmo criterio de
-- aceite (chave ativa e nao expirada).
CREATE OR REPLACE FUNCTION public.indicadores_360_registrar_uso(p_chave text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $f$
BEGIN
  UPDATE public.indicadores_360_chaves SET ultimo_acesso_em = now()
   WHERE chave_hash = encode(extensions.digest(p_chave, 'sha256'), 'hex')
     AND ativo
     AND (expira_em IS NULL OR expira_em > now());
END $f$;
REVOKE ALL ON FUNCTION public.indicadores_360_registrar_uso(text) FROM PUBLIC, anon, authenticated;
