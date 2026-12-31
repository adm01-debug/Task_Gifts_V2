-- Registro permanente das liberacoes de banco.
--
-- Por que existe: a trava `Liberacao de banco` e um status de commit exigido pelo
-- ruleset. A unica prova de quem liberou, quando e com que evidencia vivia na
-- descricao desse status — que some da tela assim que a PR e mergeada e que
-- ninguem consegue consultar por periodo, autor ou motivo. Auditoria de quem
-- aplicou DDL em producao ficava impossivel de responder depois de alguns dias.
--
-- Aqui o registro passa a morar no banco, com a mesma trilha de qualquer outra
-- decisao: autor, PR, commit, motivo, evidencia e data. Escrita so pelo
-- backend (service_role) ou por admin autenticado; leitura so por admin.
-- Cada linha e imutavel: nao ha UPDATE nem DELETE para ninguem.

CREATE TABLE IF NOT EXISTS public.liberacoes_de_banco (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pr_numero integer NOT NULL,
  commit_sha text NOT NULL,
  ambiente text NOT NULL DEFAULT 'producao'
    CHECK (ambiente IN ('producao', 'homologacao', 'local')),
  motivo text NOT NULL,
  evidencia text NOT NULL,
  autor text NOT NULL,
  autor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  migrations_aplicadas text[] NOT NULL DEFAULT '{}',
  criado_em timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.liberacoes_de_banco IS
  'Trilha permanente de liberacoes de banco (quem liberou, qual PR, qual commit, com que evidencia). Substitui a descricao efemera do status de commit.';
COMMENT ON COLUMN public.liberacoes_de_banco.evidencia IS
  'Prova citada na liberacao: saida de CI, resultado de consulta, nome do workflow.';
COMMENT ON COLUMN public.liberacoes_de_banco.migrations_aplicadas IS
  'Nomes dos arquivos de migration cobertos por esta liberacao.';

-- Um registro por PR + commit: republicar o status nao duplica a trilha.
CREATE UNIQUE INDEX IF NOT EXISTS liberacoes_de_banco_pr_commit_key
  ON public.liberacoes_de_banco (pr_numero, commit_sha);

CREATE INDEX IF NOT EXISTS liberacoes_de_banco_criado_em_idx
  ON public.liberacoes_de_banco (criado_em DESC);

ALTER TABLE public.liberacoes_de_banco ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.liberacoes_de_banco FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.liberacoes_de_banco TO service_role;
GRANT SELECT, INSERT ON public.liberacoes_de_banco TO authenticated;

-- Admin le a trilha inteira. Nao-admin nao ve nada.
DROP POLICY IF EXISTS liberacoes_de_banco_admin_le ON public.liberacoes_de_banco;
CREATE POLICY liberacoes_de_banco_admin_le ON public.liberacoes_de_banco
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Admin registra em nome proprio: `autor_id` tem que ser ele mesmo.
DROP POLICY IF EXISTS liberacoes_de_banco_admin_registra ON public.liberacoes_de_banco;
CREATE POLICY liberacoes_de_banco_admin_registra ON public.liberacoes_de_banco
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    AND autor_id = auth.uid()
  );

-- Sem UPDATE e sem DELETE: linha registrada nao se altera. Se a liberacao
-- estiver errada, o conserto e outra linha explicando — igual a qualquer
-- livro-razao.

CREATE OR REPLACE FUNCTION public.registrar_liberacao_de_banco(
  p_pr_numero integer,
  p_commit_sha text,
  p_motivo text,
  p_evidencia text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_id uuid;
  v_autor text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin registra liberacao de banco' USING ERRCODE = '42501';
  END IF;

  IF p_pr_numero IS NULL OR p_pr_numero <= 0 THEN
    RAISE EXCEPTION 'pr_numero invalido';
  END IF;
  IF length(btrim(coalesce(p_commit_sha, ''))) < 7 THEN
    RAISE EXCEPTION 'commit_sha invalido';
  END IF;
  IF length(btrim(coalesce(p_motivo, ''))) = 0 THEN
    RAISE EXCEPTION 'motivo obrigatorio';
  END IF;
  IF length(btrim(coalesce(p_evidencia, ''))) = 0 THEN
    RAISE EXCEPTION 'evidencia obrigatoria: registre a prova da liberacao';
  END IF;

  SELECT coalesce(p.display_name, p.email, u.email, auth.uid()::text)
    INTO v_autor
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
   WHERE u.id = auth.uid();

  INSERT INTO public.liberacoes_de_banco (
    pr_numero, commit_sha, motivo, evidencia, autor, autor_id
  )
  VALUES (
    p_pr_numero, btrim(p_commit_sha), p_motivo, p_evidencia,
    coalesce(v_autor, 'desconhecido'), auth.uid()
  )
  ON CONFLICT (pr_numero, commit_sha) DO NOTHING
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

COMMENT ON FUNCTION public.registrar_liberacao_de_banco(integer, text, text, text) IS
  'Registra na trilha permanente uma liberacao de banco. Idempotente por PR + commit.';

REVOKE ALL ON FUNCTION public.registrar_liberacao_de_banco(integer, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_liberacao_de_banco(integer, text, text, text)
  TO authenticated, service_role;