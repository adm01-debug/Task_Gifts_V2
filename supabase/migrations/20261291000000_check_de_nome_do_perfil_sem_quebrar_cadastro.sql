-- Nome do perfil: a regra de 2 a 50 caracteres nao pode derrubar o cadastro.
--
-- A constraint `profiles_display_name_tamanho_check`
-- (`20261290000000_check_de_nome_do_perfil.sql`) protege a tabela contra nome
-- vazio, nome gigante e nome so de espacos quando o cliente fala direto com o
-- banco. So que `handle_new_user` gravava o perfil a partir do que viesse:
--  - cadastro sem nome cai em `SPLIT_PART(email,'@',1)`, e um e-mail com prefixo
--    de 51 caracteres ou mais passava do limite;
--  - `raw_user_meta_data.display_name` vinha sem saneamento, entao 70 caracteres
--    ou um nome de 1 letra tambem violavam;
--  - e como o insert do perfil roda em trigger `AFTER INSERT` em `auth.users`,
--    a violacao aborta a criacao do usuario: a conta nasce no Auth e o perfil nao,
--    deixando o login seguinte sem perfil.
--
-- Esta migration normaliza o nome no proprio trigger: tira caractere de controle,
-- apara as pontas, corta em 50 e, se sobrar menos de 2 caracteres, usa o nome
-- derivado do e-mail (que tambem respeita o limite). Assim o CHECK vale para todo
-- mundo sem quebrar cadastro nenhum.
--
-- Producao conferida depois da aplicacao: 8 perfis, nenhum fora da regra, e quatro
-- cenarios de cadastro testados em transacao com ROLLBACK (prefixo de 60 caracteres,
-- prefixo de 1 caractere, metadata de 70 caracteres e o e-mail `e2e.happypath`)
-- geraram perfil valido.-- Nome do perfil: o limite de 2 a 50 caracteres passa a existir no banco.
--
-- Ate aqui o nome so era validado no navegador (`src/lib/validations.ts:92-98`,
-- schema usado em `src/pages/Profile.tsx:133`) e no cadastro
-- (`src/lib/authValidations.ts:23-30`). A policy "Users can update own profile"
-- confere apenas `auth.uid() = id`, entao qualquer chamada direta do cliente
-- gravava nome vazio, nome de 2.000 caracteres ou so espacos.
--
-- `handle_new_user` caia no e-mail quando o cadastro nao mandava nome, e ali o
-- CHECK derrubava o INSERT inteiro: o usuario nascia no Auth sem perfil (o login
-- por e-mail com ponto, `e2e.happypath`, cairia nisso). Por isso o fallback da
-- funcao passa a gerar um nome derivado do e-mail que respeita o limite, e o CHECK
-- valida tamanho, ausencia de caractere de controle e nao aceita nome so de espacos,
-- sem restringir o alfabeto.
--
-- A constraint entra como NOT VALID e e validada no fim: se algum perfil ja
-- gravado estiver fora da regra a migration falha visivelmente, em vez de
-- impedir todo cadastro novo.
--
-- Dados de producao conferidos antes: 8 perfis, menores nomes 3 caracteres,
-- nenhum acima de 13, nenhum vazio.

create or replace function public.nome_de_perfil_a_partir_do_email(p_email text)
returns text
language sql
immutable
set search_path = public
as $$
  with bruto as (
    select btrim(
      regexp_replace(
        left(coalesce(nullif(split_part(coalesce(p_email, ''), '@', 1), ''), 'usuario'), 50),
        '[[:cntrl:]]',
        '',
        'g'
      )
    ) as valor
  )
  select case
    when char_length(valor) >= 2 then valor
    else 'usuario'
  end
  from bruto;
$$;

comment on function public.nome_de_perfil_a_partir_do_email(text) is
  'Nome de exibicao gerado do e-mail no cadastro, sempre dentro do limite de 2 a 50 caracteres do CHECK de profiles. Usado por handle_new_user.';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
DECLARE
  v_nome text;
BEGIN
  v_nome := btrim(regexp_replace(coalesce(NEW.raw_user_meta_data ->> 'display_name', ''), '[[:cntrl:]]', '', 'g'));

  IF char_length(v_nome) < 2 THEN
    v_nome := public.nome_de_perfil_a_partir_do_email(NEW.email);
  ELSE
    v_nome := btrim(left(v_nome, 50));
  END IF;

  INSERT INTO public.profiles (id, email, display_name)
  VALUES (NEW.id, NEW.email, v_nome)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;
