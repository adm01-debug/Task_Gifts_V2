CREATE OR REPLACE FUNCTION public.registrar_meu_acesso()
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_uid UUID := auth.uid();
    v_ultimo TIMESTAMPTZ;
BEGIN
    IF v_uid IS NULL THEN
        RETURN NULL;
    END IF;

    UPDATE public.profiles
       SET last_access_at = now()
     WHERE id = v_uid
       AND (last_access_at IS NULL
            OR last_access_at < now() - INTERVAL '5 minutes')
    RETURNING last_access_at INTO v_ultimo;

    -- Dentro da janela de 5 min o UPDATE não toca a linha: devolve o valor
    -- vigente para a tela continuar exibindo a data correta.
    IF v_ultimo IS NULL THEN
        SELECT last_access_at INTO v_ultimo FROM public.profiles WHERE id = v_uid;
    END IF;

    RETURN v_ultimo;
END;
$function$
