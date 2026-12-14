CREATE OR REPLACE FUNCTION public.nome_de_perfil_a_partir_do_email(p_email text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  with bruto as (
    select btrim(
      regexp_replace(
        left(coalesce(nullif(split_part(coalesce(p_email, ''), '@', 1), ''), 'usuario'), 50),
        '[[:cntrl:]]',
        '',
        'g'
      )
    ) as valor
  )
  select case
    when char_length(valor) >= 2 then valor
    else 'usuario'
  end
  from bruto;
$function$
