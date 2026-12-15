CREATE OR REPLACE FUNCTION public.colaborador_vinculo_salvar(p_dp_colaborador_id uuid, p_email text)
 RETURNS colaborador_vinculo
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid;
  v_linha public.colaborador_vinculo;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')
  ) THEN
    RAISE EXCEPTION 'somente admin ou manager vincula colaborador'
      USING ERRCODE = '42501';
  END IF;

  SELECT pr.id INTO v_user
    FROM public.profiles pr
   WHERE lower(pr.email) = lower(trim(p_email))
   LIMIT 1;

  IF v_user IS NULL THEN
    RAISE EXCEPTION 'nenhum perfil com o e-mail %', trim(p_email)
      USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.colaborador_vinculo AS cv (dp_colaborador_id, user_id, email, vinculado_por)
  VALUES (p_dp_colaborador_id, v_user, lower(trim(p_email)), auth.uid())
  ON CONFLICT (dp_colaborador_id) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        email = EXCLUDED.email,
        vinculado_por = EXCLUDED.vinculado_por,
        vinculado_em = now()
  RETURNING * INTO v_linha;

  RETURN v_linha;
END;
$function$
