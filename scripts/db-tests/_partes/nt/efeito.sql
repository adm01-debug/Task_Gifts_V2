    -- Sem responsavel nao ha de quem descontar. O evento continua registrado
    -- (metadata + inbox) mas o efeito diz a verdade: nao aplicou. A edge
    -- devolve 409 para o alerta aparecer em vez do falso `aplicado: true`.
    v_efeito := v_efeito || jsonb_build_object(
      'xp_penalty', v_xp, 'late_hours', COALESCE(v_horas, 0),
      'is_late', true, 'dia', v_dia, 'already', v_xp > 0 AND v_ja = 0,
      'sem_responsavel', (v_origem_efetiva <> 'propria' AND v_user IS NULL));
