-- O colaborador precisa poder SAIR do aviso no grupo do departamento -----------
--
-- A 20261295000000 criou `colaborador_grupo_suprimento` com RLS e duas policies
-- de SELECT, mas nenhuma forma de gravar: com RLS ligada e sem policy de
-- INSERT/DELETE o insert do proprio colaborador era negado e o opt-out existia
-- so no papel. Esta migration fecha isso.
--
-- Regra: quem grava/apaga a propria linha e' o proprio colaborador; a
-- administracao tambem pode (a tela de mensagens mostra quem pediu para sair).
-- Ninguem edita a linha depois de criada: sair e' apagar, voltar e' inserir.

DROP POLICY IF EXISTS colaborador_grupo_suprimento_dono_insere
  ON public.colaborador_grupo_suprimento;
CREATE POLICY colaborador_grupo_suprimento_dono_insere
  ON public.colaborador_grupo_suprimento
  FOR INSERT TO authenticated
  WITH CHECK (
    usuario_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );

DROP POLICY IF EXISTS colaborador_grupo_suprimento_dono_apaga
  ON public.colaborador_grupo_suprimento;
CREATE POLICY colaborador_grupo_suprimento_dono_apaga
  ON public.colaborador_grupo_suprimento
  FOR DELETE TO authenticated
  USING (
    usuario_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );

-- UPDATE nao existe no fluxo (opt-out e' presenca da linha). O grant padrao do
-- Supabase deixa UPDATE/DELETE em `authenticated`; DELETE fica (policy acima),
-- UPDATE sai para a linha nao poder ser reapontada para outra pessoa.
REVOKE UPDATE ON public.colaborador_grupo_suprimento FROM authenticated;

GRANT INSERT, DELETE ON public.colaborador_grupo_suprimento TO authenticated;
