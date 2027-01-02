CREATE OR REPLACE FUNCTION public.registrar_liberacao_de_banco(p_pr_numero integer, p_commit_sha text, p_motivo text, p_evidencia text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
