CREATE OR REPLACE FUNCTION public.notifications_enfileira_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- A rotina de origem ja enfileirou: nao duplica.
  IF coalesce(NEW.data -> 'push_enqueued', 'false'::jsonb) = 'true'::jsonb THEN
    RETURN NEW;
  END IF;

  IF public.tipo_ja_enfileira_push(NEW.type) THEN
    RETURN NEW;
  END IF;

  PERFORM public.enqueue_push(
    NEW.user_id,
    NEW.type,
    NEW.title,
    coalesce(NEW.message, NEW.title),
    'notification:' || NEW.id::text,
    coalesce(NEW.data ->> 'url', '/'),
    coalesce(NEW.data, '{}'::jsonb)
  );

  RETURN NEW;
END;
$function$
