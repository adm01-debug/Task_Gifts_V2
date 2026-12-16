CREATE OR REPLACE FUNCTION public.zapp_definir_opt_out_sem_conta(_suprimir boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
