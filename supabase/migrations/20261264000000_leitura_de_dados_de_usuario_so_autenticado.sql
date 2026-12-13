-- ============================================================================
-- Dados de usuario so podem ser lidos por quem esta logado.
--
-- O congelamento de RLS (20261228140000) registrou o estado vivo: seis tabelas
-- de conteudo gerado por usuarios tinham SELECT para `public`, ou seja a chave
-- anonima que vai no bundle da aplicacao (e' publica por definicao) bastava
-- para ler comentarios, reacoes, notas de quiz e o avatar de qualquer pessoa,
-- sem login. Isso e' dado pessoal (user_id + conteudo/desempenho) e nao tem
-- uso anonimo legitimo: nenhuma tela roda antes do login e nenhuma edge
-- function le essas tabelas com a chave anonima (elas usam service_role).
--
-- As tabelas de catalogo e configuracao que o pre-login realmente usa
-- (organizations/branding, achievements, permissions, geo_*) continuam com
-- leitura publica: este arquivo so toca as seis tabelas de dado de usuario.
--
-- Idempotente: DROP POLICY IF EXISTS + CREATE POLICY.
-- ============================================================================

-- 1) Comentarios de atividade
drop policy if exists "Everyone can view comments" on public.activity_comments;
drop policy if exists "Authenticated users can view comments" on public.activity_comments;
create policy "Authenticated users can view comments" on public.activity_comments
  as permissive for select to authenticated using (true);

-- 2) Reacoes de atividade
drop policy if exists "Everyone can view reactions" on public.activity_reactions;
drop policy if exists "Authenticated users can view reactions" on public.activity_reactions;
create policy "Authenticated users can view reactions" on public.activity_reactions
  as permissive for select to authenticated using (true);

-- 3) Reacoes de anuncio (a policy de escrita `Users can react to announcements`
--    ja e' `ALL` com USING (user_id = auth.uid()) e nao vaza nada para anon)
drop policy if exists "Everyone can view reactions" on public.announcement_reactions;
drop policy if exists "Authenticated users can view announcement reactions" on public.announcement_reactions;
create policy "Authenticated users can view announcement reactions" on public.announcement_reactions
  as permissive for select to authenticated using (true);

-- 4) Notas de quiz (user_id, score, acertos, streak, tempo)
drop policy if exists "Everyone can view scores" on public.quiz_scores;
drop policy if exists "Authenticated users can view scores" on public.quiz_scores;
create policy "Authenticated users can view scores" on public.quiz_scores
  as permissive for select to authenticated using (true);

-- 5) Avatar: configuracao e itens
drop policy if exists "Users can view any avatar config" on public.user_avatar_config;
drop policy if exists "Authenticated users can view any avatar config" on public.user_avatar_config;
create policy "Authenticated users can view any avatar config" on public.user_avatar_config
  as permissive for select to authenticated using (true);

drop policy if exists "Users can view others avatar items for display" on public.user_avatar_items;
drop policy if exists "Authenticated users can view others avatar items for display" on public.user_avatar_items;
create policy "Authenticated users can view others avatar items for display" on public.user_avatar_items
  as permissive for select to authenticated using (true);

drop policy if exists "Users can view own avatar items" on public.user_avatar_items;
drop policy if exists "Authenticated users can view own avatar items" on public.user_avatar_items;
create policy "Authenticated users can view own avatar items" on public.user_avatar_items
  as permissive for select to authenticated using (true);
