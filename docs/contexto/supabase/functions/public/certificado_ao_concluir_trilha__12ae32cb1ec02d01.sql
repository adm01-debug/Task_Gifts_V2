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
$function$
