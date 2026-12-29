CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_nome text;
BEGIN
  v_nome := COALESCE(NEW.raw_user_meta_data ->> 'display_name', SPLIT_PART(NEW.email, '@', 1));

  INSERT INTO public.profiles (id, email, display_name)
  VALUES (NEW.id, NEW.email, v_nome)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.notifications (user_id, type, title, message, data)
  VALUES (NEW.id,
          'welcome',
          'Boas-vindas',
          'Ola, ' || v_nome || '! Seu acesso esta pronto. Comece pelo seu painel.',
          jsonb_build_object('url', '/'))
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$function$
