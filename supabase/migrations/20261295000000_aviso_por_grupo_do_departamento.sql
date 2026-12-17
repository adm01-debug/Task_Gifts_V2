-- Aviso de colaborador chega ao GRUPO DE TRABALHO do seu departamento ----------
--
-- Regra do dono (14/12/2026): toda mensagem aos colaboradores da Promo Brindes
-- sai pelo Zapp Web V2 - ao contato e aos grupos de trabalho. Medido em
-- producao (docs/zapp-aviso-colaboradores.md): os 7 colaboradores do projeto
-- `promo_gifts` no Zapp estao com `phone_e164: null`, entao o aviso individual
-- morre em `sem_destino` e o colaborador nunca recebe. O grupo de trabalho do
-- departamento e' o unico canal que hoje existe de fato.
--
-- Esta migration liga o departamento do colaborador ao grupo cadastrado em
-- `zapp_grupos_trabalho`:
--   * `colaborador_grupo_suprimento` - opt-out: colaborador que nao quer o aviso
--     no grupo do departamento (o registro continua na trilha da mensagem);
--   * `zapp_grupo_do_colaborador`   - resolve o grupo ativo do departamento;
--   * `zapp_destinos_do_colaborador`- resolve o destino na ordem do dono:
--     contato (quando ha telefone), depois o grupo do departamento;
--   * `zapp_mensagens.grupo_id` passa a ser preenchido quando o aviso individual
--     caiu no grupo, para a tela provar por onde a mensagem saiu.
--
-- Nada e' apagado: mensagens antigas ficam como estao.

-- 1) Opt-out do grupo ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.colaborador_grupo_suprimento (
  usuario_id      uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  motivo          text,
  suprimido_por   uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT colaborador_grupo_suprimento_motivo_tamanho
    CHECK (motivo IS NULL OR length(btrim(motivo)) BETWEEN 2 AND 200)
);

COMMENT ON TABLE public.colaborador_grupo_suprimento IS
  'Colaborador que nao quer receber o aviso no grupo do departamento (Zapp).';

ALTER TABLE public.colaborador_grupo_suprimento ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS colaborador_grupo_suprimento_leitura_gestor
  ON public.colaborador_grupo_suprimento;
CREATE POLICY colaborador_grupo_suprimento_leitura_gestor
  ON public.colaborador_grupo_suprimento
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS colaborador_grupo_suprimento_dono
  ON public.colaborador_grupo_suprimento;
CREATE POLICY colaborador_grupo_suprimento_dono
  ON public.colaborador_grupo_suprimento
  FOR SELECT TO authenticated
  USING (usuario_id = auth.uid());

GRANT SELECT ON public.colaborador_grupo_suprimento TO authenticated;

-- 2) Grupo ativo do departamento do colaborador --------------------------------
CREATE OR REPLACE FUNCTION public.zapp_grupo_do_colaborador(_usuario_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT g.id
    FROM public.team_members tm
    JOIN public.zapp_grupos_trabalho g
      ON g.departamento_id = tm.department_id
   WHERE tm.user_id = _usuario_id
     AND g.ativo
     AND NOT EXISTS (
       SELECT 1 FROM public.colaborador_grupo_suprimento s
        WHERE s.usuario_id = _usuario_id
     )
   ORDER BY g.nome
   LIMIT 1;
$$;

COMMENT ON FUNCTION public.zapp_grupo_do_colaborador(uuid) IS
  'Grupo de trabalho ativo do departamento do colaborador, respeitando o opt-out.';

-- 3) Destinos possiveis do colaborador ----------------------------------------
CREATE OR REPLACE FUNCTION public.zapp_destinos_do_colaborador(_usuario_id uuid)
RETURNS TABLE (ordem int, canal text, destino text, grupo_id uuid, motivo text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_telefone text;
  v_grupo    uuid;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
          OR _usuario_id = auth.uid()) THEN
    RAISE EXCEPTION 'somente administracao consulta destinos de outro colaborador'
      USING ERRCODE = '42501';
  END IF;

  SELECT nullif(btrim(p.phone), '') INTO v_telefone
    FROM public.profiles p WHERE p.id = _usuario_id;

  IF v_telefone IS NOT NULL THEN
    RETURN QUERY SELECT 1, 'contato'::text, v_telefone, NULL::uuid,
                        'telefone cadastrado no perfil'::text;
    RETURN;
  END IF;

  v_grupo := public.zapp_grupo_do_colaborador(_usuario_id);

  IF v_grupo IS NOT NULL THEN
    RETURN QUERY
      SELECT 2, 'grupo'::text, g.group_key, g.id,
             'sem telefone: o aviso vai ao grupo do departamento'::text
        FROM public.zapp_grupos_trabalho g WHERE g.id = v_grupo;
    RETURN;
  END IF;

  RETURN QUERY SELECT 3, 'nenhum'::text, NULL::text, NULL::uuid,
    CASE
      WHEN EXISTS (SELECT 1 FROM public.colaborador_grupo_suprimento s
                    WHERE s.usuario_id = _usuario_id)
        THEN 'colaborador pediu para nao receber no grupo'::text
      WHEN NOT EXISTS (SELECT 1 FROM public.team_members tm
                        WHERE tm.user_id = _usuario_id)
        THEN 'colaborador sem departamento: nao existe grupo de destino'::text
      ELSE 'departamento sem grupo de trabalho ativo no Zapp'::text
    END;
END;
$$;

COMMENT ON FUNCTION public.zapp_destinos_do_colaborador(uuid) IS
  'Ordem do dono: contato com telefone; sem telefone, grupo do departamento; senao motivo.';

GRANT EXECUTE ON FUNCTION public.zapp_grupo_do_colaborador(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.zapp_destinos_do_colaborador(uuid) TO authenticated, service_role;

-- 4) Colaborador do departamento (lista da tela de mensagens) ------------------
CREATE OR REPLACE FUNCTION public.zapp_colaboradores_do_departamento()
RETURNS TABLE (
  usuario_id uuid,
  nome       text,
  email      text,
  telefone   text,
  departamento text,
  grupo      text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id,
         p.display_name,
         p.email,
         nullif(btrim(p.phone), ''),
         d.name,
         (SELECT g.nome FROM public.zapp_grupos_trabalho g WHERE g.id = public.zapp_grupo_do_colaborador(p.id))
    FROM public.profiles p
    LEFT JOIN public.team_members tm ON tm.user_id = p.id
    LEFT JOIN public.departments d ON d.id = tm.department_id
   WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
   ORDER BY d.name NULLS LAST, p.display_name NULLS LAST;
$$;

COMMENT ON FUNCTION public.zapp_colaboradores_do_departamento() IS
  'Colaborador com o departamento e o grupo de trabalho que recebe o aviso dele.';

GRANT EXECUTE ON FUNCTION public.zapp_colaboradores_do_departamento() TO authenticated;

-- 5) Coluna do grupo no registro da mensagem -----------------------------------
ALTER TABLE public.zapp_mensagens
  ADD COLUMN IF NOT EXISTS grupo_id uuid REFERENCES public.zapp_grupos_trabalho(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.zapp_mensagens.grupo_id IS
  'Preenchido quando o aviso individual caiu no grupo do departamento.';

CREATE INDEX IF NOT EXISTS idx_zapp_mensagens_grupo
  ON public.zapp_mensagens(grupo_id)
  WHERE grupo_id IS NOT NULL;