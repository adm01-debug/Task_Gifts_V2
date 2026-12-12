CREATE OR REPLACE FUNCTION public.varrer_brute_force_e_bloquear(p_min_falhas integer DEFAULT 10, p_janela_minutos integer DEFAULT 15)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
