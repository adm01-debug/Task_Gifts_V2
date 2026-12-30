CREATE OR REPLACE FUNCTION public.pesos_tarefa_antes_de_gravar()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') AND NOT public.has_role(auth.uid(), 'manager') THEN
    RAISE EXCEPTION 'somente admin ou gestor cadastra peso de tarefa' USING ERRCODE = '42501';
  END IF;
  IF btrim(NEW.sistema) = '' OR btrim(NEW.tipo) = '' OR btrim(NEW.rotulo) = '' THEN
    RAISE EXCEPTION 'sistema, tipo e rotulo sao obrigatorios' USING ERRCODE = '22023';
  END IF;
  NEW.atualizado_em := now();
  NEW.atualizado_por := auth.uid();
  RETURN NEW;
END;
$function$
