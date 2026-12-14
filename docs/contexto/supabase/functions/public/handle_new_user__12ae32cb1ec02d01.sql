CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_nome text;
BEGIN
  v_nome := btrim(regexp_replace(coalesce(NEW.raw_user_meta_data ->> 'display_name', ''), '[[:cntrl:]]', '', 'g'));

  IF char_length(v_nome) < 2 THEN
    v_nome := public.nome_de_perfil_a_partir_do_email(NEW.email);
  ELSE
    v_nome := btrim(left(v_nome, 50));
  END IF;

  INSERT INTO public.profiles (id, email, display_name)
  VALUES (NEW.id, NEW.email, v_nome)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$
