-- Ponte `notifications` -> `push_outbox`.
--
-- Por que existe: os eventos de gamificação (conquista, subida de nível) já eram
-- enfileirados por funções dedicadas, mas as notificações gravadas em
-- `public.notifications` por outras rotinas (pedido de feedback, PDI vencendo,
-- lembrete de pesquisa, boas-vindas) nunca chegavam ao aparelho: nenhum gatilho
-- ligava a tabela à fila de push. O usuário só via o aviso abrindo o app.
--
-- Regra: enfileira o que ainda não foi enfileirado. `enqueue_push` já respeita a
-- preferência do usuário (`notification_preferences`) e o `dedupe_key` protege
-- contra repetição.
--
-- Não duplica as rotinas que já chamam `enqueue_push` por conta própria: elas
-- estão listadas em `rotinas_que_ja_enfileiram` e o gatilho as ignora.

-- Rotinas que já mandam o push sozinhas. Se uma rotina nova passar a usar
-- `enqueue_push`, acrescente o tipo dela aqui, senão o usuário recebe dois avisos.
CREATE OR REPLACE FUNCTION public.tipo_ja_enfileira_push(_type text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT _type = ANY (ARRAY[
    'achievement',          -- desbloqueio de conquista (trigger de gamificação)
    'achievement_unlocked', -- alias usado por rotinas antigas
    'level_up',             -- subida de nível (trigger de gamificação)
    'auction',              -- settle_auction
    'engagement_survey_reminder',  -- send_engagement_reminders
    'climate_survey_reminder',     -- send_climate_survey_reminders
    'campaign_team_award'          -- premiação de meta coletiva
  ]);
$$;

COMMENT ON FUNCTION public.tipo_ja_enfileira_push(text) IS
  'Tipos de notificacao que a rotina de origem ja enfileira em push_outbox por conta propria.';

REVOKE ALL ON FUNCTION public.tipo_ja_enfileira_push(text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.notifications_enfileira_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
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
$$;

COMMENT ON FUNCTION public.notifications_enfileira_push() IS
  'Enfileira push para toda notificacao cujo tipo nao e tratado pela rotina de origem.';

REVOKE ALL ON FUNCTION public.notifications_enfileira_push() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_notifications_enfileira_push ON public.notifications;
CREATE TRIGGER trg_notifications_enfileira_push
  AFTER INSERT ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.notifications_enfileira_push();
