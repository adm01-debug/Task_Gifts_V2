-- =============================================================================
-- Certificado de trilha emitido pelo banco
-- -----------------------------------------------------------------------------
-- A policy "Authenticated insert certifications" aceitava user_id = auth.uid():
-- o colaborador gravava o proprio certificado pela API e verify_certificate o
-- mostrava como valido. Agora:
--
-- 1) set_certificate_identity enxerga o pgcrypto. Ela chama digest() com
--    search_path = public e a extensao mora em `extensions`, entao o INSERT em
--    user_certifications falhava com "function digest(text, unknown) does not
--    exist" (pelo catalogo vivo).
-- 2) Quando a matricula fecha (completed_at deixa de ser nulo), o banco emite
--    os certificados vinculados a trilha e a notificacao.
-- 3) INSERT direto fica so para admin (emissao manual). O gestor continua sem
--    emitir para a equipe, como antes: dar essa permissao e decisao do dono.
--
-- Front atual em producao: a emissao que ele tenta apos concluir a trilha passa
-- a ser recusada pela RLS e ja e tratada (try/catch com log); o certificado ja
-- foi emitido pelo gatilho. Idempotente; nao altera dado existente.
-- =============================================================================

ALTER FUNCTION public.set_certificate_identity() SET search_path TO 'public', 'extensions';

CREATE OR REPLACE FUNCTION public.certificado_ao_concluir_trilha()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cert record;
  v_expira timestamptz;
BEGIN
  IF NEW.completed_at IS NULL OR (TG_OP = 'UPDATE' AND OLD.completed_at IS NOT NULL) THEN
    RETURN NEW;
  END IF;

  FOR v_cert IN
    SELECT c.id, c.name, c.validity_months
      FROM public.certifications c
     WHERE c.trail_id = NEW.trail_id
  LOOP
    -- Falha na emissao nao pode desfazer a conclusao da trilha.
    BEGIN
      -- Mesma conta do front (issueCertification): mes de 30 dias.
      v_expira := CASE WHEN v_cert.validity_months > 0
                       THEN now() + make_interval(days => v_cert.validity_months * 30) END;

      -- Quem ja tem (inclusive revogado ou vencido) fica como esta.
      INSERT INTO public.user_certifications (user_id, certification_id, expires_at)
      VALUES (NEW.user_id, v_cert.id, v_expira)
      ON CONFLICT (user_id, certification_id) DO NOTHING;

      IF FOUND THEN
        INSERT INTO public.notifications (user_id, type, title, message, data)
        VALUES (
          NEW.user_id,
          'achievement',
          '🎓 Nova Certificação!',
          format('Você obteve a certificação "%s"', v_cert.name)
            || COALESCE(' válida até ' || to_char(v_expira AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY'), ''),
          jsonb_build_object('certification_id', v_cert.id)
        )
        ON CONFLICT DO NOTHING;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'certificado % nao emitido para %: %', v_cert.id, NEW.user_id, SQLERRM;
    END;
  END LOOP;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.certificado_ao_concluir_trilha() FROM PUBLIC, anon, authenticated;

-- AFTER sem "OF completed_at": quem preenche a data e o gatilho BEFORE
-- (trail_enrollments_progresso_real), e um gatilho de coluna nao dispararia.
DROP TRIGGER IF EXISTS trg_certificado_ao_concluir_trilha ON public.trail_enrollments;
CREATE TRIGGER trg_certificado_ao_concluir_trilha
  AFTER INSERT OR UPDATE ON public.trail_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.certificado_ao_concluir_trilha();

DROP POLICY IF EXISTS "Authenticated insert certifications" ON public.user_certifications;
CREATE POLICY "Authenticated insert certifications" ON public.user_certifications
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
