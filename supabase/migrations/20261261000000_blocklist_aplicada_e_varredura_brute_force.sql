-- 20261261000000 — Blocklist aplicada no gate de acesso + varredura de força bruta.
--
-- Causa (diagnóstico desta rodada):
--   1. `blocked_ips` era alimentada pelo painel (`BlockedIPsPanel` ->
--      `securityService.blockIP`) e por `auto_block_ip`, mas NENHUMA camada
--      consultava a tabela. `is_ip_blocked(inet)` existia desde a
--      20251231115905 e estava órfã (zero chamadores em migrations e em src/).
--      Resultado: bloquear um IP pela tela não impedia nenhum acesso.
--      Produção: `blocked_ips` = 0 linhas, `security_alerts` = 0 linhas.
--   2. O único chamador de `auto_block_ip` é `log_login_attempt`, que ficou sem
--      chamador no cliente desde que S16 revogou o EXECUTE de anon nessa RPC
--      (a lockout por e-mail passou a rodar em edge). O bloqueio automático por
--      força bruta nunca disparava: `login_attempts` tem 1.312 linhas e
--      `blocked_ips` zero.
--
-- Correção: `verify-ip` (o gate que já roda no boot da app) passa a consultar
-- `is_ip_blocked` — código em `supabase/functions/verify-ip/index.ts` — e esta
-- migration cria o produtor automático que faltava, sem reabrir a RPC para
-- anon/authenticated.

CREATE OR REPLACE FUNCTION public.varrer_brute_force_e_bloquear(
    p_min_falhas INTEGER DEFAULT 10,
    p_janela_minutos INTEGER DEFAULT 15
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_registro RECORD;
    v_ips_avaliados INTEGER := 0;
    v_bloqueados INTEGER := 0;
    v_detalhe JSONB := '[]'::jsonb;
BEGIN
    IF p_min_falhas < 1 OR p_janela_minutos < 1 THEN
        RAISE EXCEPTION 'p_min_falhas e p_janela_minutos precisam ser >= 1';
    END IF;

    -- Tudo em uma instrução só: quem chamar em concorrência com outro cron não
    -- gera bloqueio duplicado porque `blocked_ips.ip_address` é UNIQUE e
    -- `auto_block_ip` atualiza a linha existente em vez de inserir.
    FOR v_registro IN
        SELECT ip_address, count(*) AS falhas
        FROM public.login_attempts
        WHERE error_message IS NOT NULL
          AND created_at > now() - make_interval(mins => p_janela_minutos)
          AND ip_address IS NOT NULL
          AND ip_address <> '0.0.0.0'::inet
        GROUP BY ip_address
        HAVING count(*) >= p_min_falhas
    LOOP
        v_ips_avaliados := v_ips_avaliados + 1;

        -- Já bloqueado: nada a fazer (o alerta já foi emitido na 1ª vez).
        CONTINUE WHEN public.is_ip_blocked(v_registro.ip_address);

        PERFORM public.auto_block_ip(
            v_registro.ip_address,
            format(
                'Múltiplas tentativas de login falhadas (%s em %s min)',
                v_registro.falhas,
                p_janela_minutos
            ),
            'brute_force',
            30
        );

        v_bloqueados := v_bloqueados + 1;
        v_detalhe := v_detalhe || jsonb_build_object(
            'ip', host(v_registro.ip_address),
            'falhas', v_registro.falhas
        );
    END LOOP;

    RETURN jsonb_build_object(
        'janela_minutos', p_janela_minutos,
        'min_falhas', p_min_falhas,
        'ips_avaliados', v_ips_avaliados,
        'bloqueados', v_bloqueados,
        'detalhe', v_detalhe,
        'executado_em', now()
    );
END;
$$;

COMMENT ON FUNCTION public.varrer_brute_force_e_bloquear(INTEGER, INTEGER) IS
    'Roda a cada 15 min: bloqueia IPs com >= p_min_falhas falhas de login reais '
    '(exclui o placeholder 0.0.0.0) na janela. Substitui o chamador '
    'log_login_attempt, que ficou órfão no cliente.';

-- Só o cron/service_role executa: a função escreve em blocked_ips e em
-- security_alerts, e ler o resultado revelaria quais IPs foram bloqueados.
-- ALTER DEFAULT PRIVILEGES concede EXECUTE a anon em toda CREATE FUNCTION,
-- por isso o REVOKE é explícito e não apenas de PUBLIC.
REVOKE EXECUTE ON FUNCTION public.varrer_brute_force_e_bloquear(INTEGER, INTEGER)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.varrer_brute_force_e_bloquear(INTEGER, INTEGER)
    TO service_role;

-- Agendamento idempotente: `cron.schedule` com o mesmo jobname criaria um job
-- novo a cada reaplicação.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM cron.job WHERE jobname = 'varredura-brute-force'
    ) THEN
        PERFORM cron.schedule(
            'varredura-brute-force',
            '*/15 * * * *',
            $cron$SELECT public.varrer_brute_force_e_bloquear(10, 15);$cron$
        );
    END IF;
END
$$;

INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
VALUES ('20261261000000', 'blocklist_aplicada_e_varredura_brute_force', ARRAY[]::text[])
ON CONFLICT (version) DO NOTHING;