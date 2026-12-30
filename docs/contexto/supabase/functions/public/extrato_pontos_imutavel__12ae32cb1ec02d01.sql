CREATE OR REPLACE FUNCTION public.extrato_pontos_imutavel()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  RAISE EXCEPTION 'extrato de pontos nao se altera: registre um lancamento de correcao (estorna_id)'
    USING ERRCODE = '42501';
END;
$function$
