-- `user_leagues` e `department_rankings` guardam dado por pessoa (`user_id`, `weekly_xp`,
-- `rank_in_league`, `metrics`, `total_score`) mas as policies de leitura usavam o papel `public`
-- com `qual = true`. Com o grant de SELECT para `anon`, qualquer visitante que pegasse a anon key
-- do bundle lia a liga e o ranking de cada colaborador sem login.
--
-- `department_rankings` hoje esta vazia (0 linhas) — a brecha nao vazou nada real ainda, mas a
-- policy abriria o dado no primeiro ranking gerado.
--
-- O app so le essas duas tabelas em tela autenticada (`leaguesService`, `missionsService`), entao
-- restringir a `authenticated` nao muda comportamento de usuario logado.

alter policy "Everyone can view user leagues" on public.user_leagues
  to authenticated;

alter policy "Everyone can view rankings" on public.department_rankings
  to authenticated;

revoke select on public.user_leagues from anon;
revoke select on public.department_rankings from anon;
