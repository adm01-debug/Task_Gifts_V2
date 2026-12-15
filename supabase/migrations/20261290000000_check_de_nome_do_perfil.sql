-- Nome do perfil: o limite de 2 a 50 caracteres passa a existir no banco.
--
-- Ate aqui o nome so era validado no navegador (`src/lib/validations.ts:92-98`,
-- schema usado em `src/pages/Profile.tsx:133`) e no cadastro
-- (`src/lib/authValidations.ts:23-30`). A policy "Users can update own profile"
-- confere apenas `auth.uid() = id`, entao qualquer chamada direta do cliente
-- gravava nome vazio, nome de 2.000 caracteres ou so espacos.
--
-- `handle_new_user` tambem cai no e-mail quando o cadastro nao manda nome e, como
-- o e-mail usado no login tem ponto (`e2e.happypath`), proibir ponto no CHECK
-- quebraria o fluxo de entrada. Por isso o CHECK valida tamanho, ausencia de
-- caractere de controle e nao aceita nome so de espacos, sem restringir o alfabeto.
--
-- Dados de producao conferidos antes: 8 perfis, menores nomes 3 caracteres,
-- nenhum acima de 13, nenhum vazio.

-- Reaplicavel: a constraint foi criada em producao no trabalho do PR #898, mas a
-- versao 20261290000000 nunca entrou no ledger `supabase_migrations.schema_migrations`.
-- Sem a guarda abaixo, o aplicador (`scripts/db-audit/apply-migrations.mjs`) para aqui
-- com "constraint ... already exists" e nada depois desta versao e' aplicado - foi o
-- que travou a 20261292000000 (tabelas do Zapp) no check de 15/12/2026.
do $bloco$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_display_name_tamanho_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_display_name_tamanho_check
      check (
        char_length(btrim(display_name)) between 2 and 50
        and display_name = btrim(display_name)
        and display_name !~ '[[:cntrl:]]'
      ) not valid;
  end if;
end $bloco$;

comment on constraint profiles_display_name_tamanho_check on public.profiles is
  'Nome de exibicao: 2 a 50 caracteres visiveis, sem espaco nas pontas e sem caractere de controle. Criado pela etapa 49 do PLANO-190, que pediu o limite tambem no banco.';

alter table public.profiles
  validate constraint profiles_display_name_tamanho_check;
