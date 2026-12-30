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
DROP TRIGGER IF EXISTS zz_exclusao_logica ON public.indicadores_360_chaves;
CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.indicadores_360_chaves
  FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido('sem_conteudo');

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

-- Um registro por vez, como as demais credenciais. O laco acima pula a tabela
-- porque o gatilho ja existe; aqui entram os dois que faltam.
DROP TRIGGER IF EXISTS zz_exclusao_logica_uma_por_vez ON public.indicadores_360_chaves;
CREATE TRIGGER zz_exclusao_logica_uma_por_vez BEFORE DELETE ON public.indicadores_360_chaves
  FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_em_massa();
DROP TRIGGER IF EXISTS zz_exclusao_logica_inicio ON public.indicadores_360_chaves;
CREATE TRIGGER zz_exclusao_logica_inicio BEFORE DELETE ON public.indicadores_360_chaves
  FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_exclusao_em_massa();
DROP TRIGGER IF EXISTS zz_exclusao_logica_sem_esvaziar ON public.indicadores_360_chaves;
CREATE TRIGGER zz_exclusao_logica_sem_esvaziar BEFORE TRUNCATE ON public.indicadores_360_chaves
  FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_truncate();

-- ---- leitura e manutencao da chave, so para administrador -----------------
-- Devolve o cadastro SEM o hash: nem o administrador precisa ver o segredo.
CREATE OR REPLACE FUNCTION public.indicadores_360_listar_chaves()
RETURNS TABLE (id uuid, nome text, empresa_id text, ativo boolean, expira_em timestamptz,
               criado_em timestamptz, ultimo_acesso_em timestamptz)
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
    SELECT c.id, c.nome, c.empresa_id, c.ativo, c.expira_em, c.criado_em, c.ultimo_acesso_em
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
  UPDATE public.indicadores_360_chaves SET ativo = p_ativo WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chave da porta 360 nao encontrada' USING ERRCODE = 'P0002';
  END IF;
END $f$;
REVOKE ALL ON FUNCTION public.indicadores_360_definir_chave_ativa(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.indicadores_360_definir_chave_ativa(uuid, boolean) TO authenticated;

-- Revogar de vez. A exclusao passa pela trilha, que registra o fato sem o hash.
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
  DELETE FROM public.indicadores_360_chaves WHERE id = p_id;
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
