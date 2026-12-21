-- RB-190 (manual do ecossistema, DEC-15): o Bitrix24 sai do Task Gifts.
--
-- Quem faz o que o Bitrix fazia neste repo:
--   * tarefa vinda de outro sistema com pontuacao -> kit `promo-tarefas`
--     (`tarefa-eventos` -> `aplicar_evento_tarefa` -> `external_tasks`, que ja
--     guarda `external_system` + `tarefa_dono_id` no lugar de `bitrix_task_id`,
--     e a tela `MinhasTarefas`);
--   * mensagem/recado entre sistemas -> Zapp (`zapp-mensagens-canal`);
--   * credenciais OAuth, mapa de ids e log de webhook do Bitrix24 -> nao
--     existem mais: as edges `bitrix24-*` foram removidas na PR #54, nunca
--     houve integracao ligada e as tres tabelas tem 0 linhas em producao
--     (conferido em 2026-12-21).
--
-- `task_scores` fica com o que e' do Task Gifts (tarefa interna de cargo,
-- `source = 'internal'`). A origem de uma tarefa de outro sistema mora em
-- `external_tasks.external_system` / `tarefa_dono_id` (dono unico do dado).
--
-- Guardas: se aparecer qualquer linha nas tabelas ou nas colunas que vao sair,
-- a migration aborta antes de apagar nada.

DO $$
DECLARE
  v_tabela text;
  v_linhas bigint;
  v_condicao text;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY['bitrix24_tokens', 'bitrix24_sync_mappings', 'bitrix24_webhook_logs'] LOOP
    IF to_regclass('public.' || v_tabela) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_tabela) INTO v_linhas;
      IF v_linhas > 0 THEN
        RAISE EXCEPTION 'Tabela public.% tem % linha(s): migrar os dados antes de remove-la (RB-190).', v_tabela, v_linhas;
      END IF;
    END IF;
  END LOOP;

  SELECT string_agg(format('%I IS NOT NULL', column_name), ' OR ')
    INTO v_condicao
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'task_scores'
     AND column_name IN ('bitrix_task_id', 'bitrix_metadata');
  IF v_condicao IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.task_scores WHERE ' || v_condicao INTO v_linhas;
    IF v_linhas > 0 THEN
      RAISE EXCEPTION 'task_scores tem % linha(s) vinda(s) do Bitrix24: migrar antes de remover as colunas (RB-190).', v_linhas;
    END IF;
  END IF;
END $$;

ALTER TABLE public.task_scores DROP COLUMN IF EXISTS bitrix_task_id;
ALTER TABLE public.task_scores DROP COLUMN IF EXISTS bitrix_metadata;

COMMENT ON COLUMN public.task_scores.source IS
  'internal = tarefa atribuida pelo gestor no Task Gifts; outro valor = sistema dono que gerou a linha. Tarefa externa do kit promo-tarefas mora em external_tasks (external_system + tarefa_dono_id). Bitrix24 removido (RB-190, DEC-15; migration 20261300700000).';

-- CASCADE leva policies, triggers e indices das tres tabelas.
DROP TABLE IF EXISTS public.bitrix24_webhook_logs CASCADE;
DROP TABLE IF EXISTS public.bitrix24_sync_mappings CASCADE;
DROP TABLE IF EXISTS public.bitrix24_tokens CASCADE;

-- Mesma funcao de producao, sem o DELETE em bitrix24_webhook_logs (tabela que
-- deixou de existir) e sem a chave `bitrix24_webhook_logs_deleted` no retorno.
-- ACL preservada pelo CREATE OR REPLACE (anon=false; authenticated=true; service_role=true).
CREATE OR REPLACE FUNCTION public.cleanup_old_security_logs(p_days_to_keep integer DEFAULT 90)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_rate_limit_deleted INTEGER;
    v_login_attempts_deleted INTEGER;
    v_session_logs_deleted INTEGER;
    v_expired_blocks_deleted INTEGER;
BEGIN
    -- auth.uid() é NULL quando executada pelo cron/service_role: nesse caso não exige papel.
    IF auth.uid() IS NOT NULL THEN
      PERFORM public._require_admin();
    END IF;

    IF p_days_to_keep IS NULL OR p_days_to_keep < 1 THEN
      RAISE EXCEPTION 'p_days_to_keep deve ser >= 1';
    END IF;

    DELETE FROM public.rate_limit_logs
    WHERE created_at < now() - (p_days_to_keep * INTERVAL '1 day');
    GET DIAGNOSTICS v_rate_limit_deleted = ROW_COUNT;

    DELETE FROM public.login_attempts
    WHERE created_at < now() - (p_days_to_keep * INTERVAL '1 day');
    GET DIAGNOSTICS v_login_attempts_deleted = ROW_COUNT;

    DELETE FROM public.session_logs
    WHERE is_active = false
      AND logout_at < now() - (p_days_to_keep * INTERVAL '1 day');
    GET DIAGNOSTICS v_session_logs_deleted = ROW_COUNT;

    DELETE FROM public.blocked_ips
    WHERE is_permanent = false
      AND expires_at < now() - INTERVAL '7 days';
    GET DIAGNOSTICS v_expired_blocks_deleted = ROW_COUNT;

    RETURN jsonb_build_object(
        'days_kept', p_days_to_keep,
        'rate_limit_logs_deleted', v_rate_limit_deleted,
        'login_attempts_deleted', v_login_attempts_deleted,
        'session_logs_deleted', v_session_logs_deleted,
        'expired_blocks_deleted', v_expired_blocks_deleted,
        'cleaned_at', now()
    );
END;
$function$;