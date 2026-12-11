-- A ACL padrão do Supabase concede `arwdDxtm` (INSERT, SELECT, UPDATE, DELETE,
-- TRUNCATE, REFERENCES, TRIGGER) a `authenticated` em toda tabela nova de
-- `public`. RLS não filtra TRUNCATE, então o GRANT sozinho já apagava a tabela
-- inteira: provado ao vivo em 2026-12-09 (transação + ROLLBACK) que
-- `set local role authenticated; truncate public.scratch_cards;` zerava as 8
-- linhas de todos os usuários. REFERENCES e TRIGGER também não passam por RLS
-- e permitem criar FKs/triggers arbitrários.
--
-- Além disso, `scratch_cards_user_insert` aceitava INSERT com qualquer
-- `dedupe_key`, o que furava o dedupe de `grant_scratch_card()` e permitia criar
-- e revelar cartões infinitos (15,5 moedas e 10,25 XP por carta no catálogo
-- ativo). A criação de cartão passa a existir só na RPC SECURITY DEFINER.

DO $$
DECLARE
  v_role text;
BEGIN
  FOR v_role IN SELECT unnest(ARRAY['anon', 'authenticated']) LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_role) THEN
      EXECUTE format(
        'REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM %I',
        v_role
      );
    END IF;
  END LOOP;
END $$;

-- Novas tabelas não podem nascer com esses privilégios: o revoke acima vale
-- para o que já existe, este vale para o que o Supabase criar depois.
DO $$
DECLARE
  v_owner text;
  v_grantee text;
BEGIN
  FOR v_owner IN SELECT unnest(ARRAY['postgres', 'supabase_admin']) LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_owner) THEN
      FOR v_grantee IN SELECT unnest(ARRAY['anon', 'authenticated']) LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_grantee) THEN
          -- `postgres` de projeto nao e superusuario nem membro de
          -- `supabase_admin`: a ACL default desse role so muda com ele mesmo
          -- logado. Sem este handler o ALTER aborta a migration inteira e o
          -- REVOKE das tabelas ja existentes (acima) nao chega a valer.
          BEGIN
            EXECUTE format(
              'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public
                 REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM %I',
              v_owner, v_grantee
            );
          EXCEPTION WHEN insufficient_privilege THEN
            RAISE WARNING
              'sem privilegio para ALTER DEFAULT PRIVILEGES FOR ROLE % -> %; aplicar como %',
              v_owner, v_grantee, v_owner;
          END;
        END IF;
      END LOOP;
    END IF;
  END LOOP;
END $$;

DROP POLICY IF EXISTS scratch_cards_user_insert ON public.scratch_cards;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
     AND EXISTS (
       SELECT 1 FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relname = 'scratch_cards'
     ) THEN
    REVOKE INSERT, DELETE ON public.scratch_cards FROM authenticated;
  END IF;
END $$;

-- `lucky_drop_rewards()` devolve a tabela de premios com os pesos e
-- `lucky_drop_limite_diario()` devolve 3. Nenhuma das duas sorteia: o sorteio
-- (`floor(random() * soma_dos_pesos)`) roda dentro de `open_lucky_drop`, que e'
-- SECURITY DEFINER e continua executando as duas. Entao `authenticated` nao
-- precisa de EXECUTE nelas — manter o grant so entrega a distribuicao de
-- probabilidade da raspadinha de graca. Auditoria de 2026-12-12: nenhuma tela
-- chama essas RPCs (o limite no cliente e' a constante LUCKY_DROP_ABERTURAS_POR_DIA).
DO $$
BEGIN
  IF to_regprocedure('public.lucky_drop_rewards()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.lucky_drop_rewards() FROM authenticated;
  END IF;
  IF to_regprocedure('public.lucky_drop_limite_diario()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.lucky_drop_limite_diario() FROM authenticated;
  END IF;
END $$;
