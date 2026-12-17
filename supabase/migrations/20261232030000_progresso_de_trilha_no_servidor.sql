-- =============================================================================
-- Progresso de trilha calculado no banco, não aceito do cliente
-- -----------------------------------------------------------------------------
-- src/services/trailsService.ts:278 grava `progress_percent` e `completed_at`
-- com o valor que o cliente mandar; o UPDATE só filtra por user_id/trail_id.
-- Quem chama a API REST direto com progress_percent = 100 conclui a trilha sem
-- abrir um módulo — e o código seguinte dispara missão, conquista e emissão de
-- certificado (trailsService.ts:328).
--
-- O trigger abaixo recalcula os dois campos a partir de module_progress x
-- trail_modules em todo INSERT e UPDATE, ignorando o que vier do cliente. Vale
-- para o app, para o console do navegador e para qualquer chamada REST.
--
-- Idempotente: CREATE OR REPLACE + DROP/CREATE do trigger.
-- Não altera dado existente (não roda UPDATE de backfill): as linhas já
-- gravadas só são normalizadas no próximo write de cada uma.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.trail_enrollment_progresso_real()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total   integer;
  v_feitos  integer;
  v_pct     integer;
BEGIN
  SELECT count(*) INTO v_total
    FROM public.trail_modules tm
   WHERE tm.trail_id = NEW.trail_id;

  SELECT count(*) INTO v_feitos
    FROM public.module_progress mp
    JOIN public.trail_modules tm ON tm.id = mp.module_id
   WHERE tm.trail_id = NEW.trail_id
     AND mp.user_id = NEW.user_id
     AND mp.completed_at IS NOT NULL;

  v_pct := CASE WHEN v_total = 0 THEN 0
                ELSE floor(v_feitos * 100.0 / v_total)::integer END;

  NEW.progress_percent := v_pct;

  IF v_pct >= 100 THEN
    -- Conclusão já registrada não muda de data a cada write.
    NEW.completed_at := COALESCE(
      CASE WHEN TG_OP = 'UPDATE' THEN OLD.completed_at ELSE NULL END,
      NEW.completed_at,
      now()
    );
  ELSE
    NEW.completed_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.trail_enrollment_progresso_real() IS
  'Recalcula progress_percent e completed_at de trail_enrollments a partir dos módulos concluídos, ignorando o valor enviado pelo cliente.';

DROP TRIGGER IF EXISTS trail_enrollments_progresso_real ON public.trail_enrollments;
CREATE TRIGGER trail_enrollments_progresso_real
  BEFORE INSERT OR UPDATE ON public.trail_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.trail_enrollment_progresso_real();
