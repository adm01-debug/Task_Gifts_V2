-- Templates de notificacao editaveis pelo admin.
--
-- `notification_templates` existia com 7 modelos ativos e nenhuma camada lia:
-- a policy de SELECT era a unica (`is_active = true`, TO public) e nao havia
-- policy de INSERT/UPDATE, entao o painel do admin nao conseguia gravar. O texto
-- das notificacoes seguia hardcoded em `src/services/notificationsService.ts`.
--
-- Aqui o admin ganha escrita e passa a enxergar tambem os modelos desativados
-- (para poder reativa-los). O colaborador comum continua lendo apenas os ativos.

ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;

-- Leitura: ativo para qualquer usuario autenticado; admin ve todos.
DROP POLICY IF EXISTS notification_templates_select ON public.notification_templates;
CREATE POLICY notification_templates_select
  ON public.notification_templates
  FOR SELECT
  TO authenticated
  USING (is_active = true OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS notification_templates_admin_insert ON public.notification_templates;
CREATE POLICY notification_templates_admin_insert
  ON public.notification_templates
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS notification_templates_admin_update ON public.notification_templates;
CREATE POLICY notification_templates_admin_update
  ON public.notification_templates
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS notification_templates_admin_delete ON public.notification_templates;
CREATE POLICY notification_templates_admin_delete
  ON public.notification_templates
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- `anon` nao tem motivo para ler modelo de notificacao: revoga o que a policy
-- publica anterior deixava passar.
REVOKE ALL ON public.notification_templates FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_templates TO authenticated;

COMMENT ON TABLE public.notification_templates IS
  'Modelos de notificacao (assunto/corpo com {{variaveis}}). Editaveis pelo admin; lidos por notificationTemplatesService.render.';
