-- `_grant_badge_internal` e o motor dos badges de trilha e de temporada
-- criado em `20261271000000`. Ela e SECURITY DEFINER, escreve em nome de outro
-- usuario (`user_achievements`, `notifications`) e aceita texto livre para o
-- nome e a descricao do badge (que aparece na UI de quem o recebe).
--
-- A migration que a criou revogou apenas `PUBLIC`. O Supabase concede EXECUTE a
-- `anon` e `authenticated` por default privilege, e o revoke de PUBLIC nao tira
-- esses dois: qualquer visitante com a anon key do bundle (publica por
-- definicao) podia chamar
--   select public._grant_badge_internal('<uuid de outra pessoa>', 'k', 'texto', ...)
-- e conceder badge a qualquer conta, alem de injetar nome/descricao na UI.
--
-- Quem chama de verdade sao os hooks `badge_hook_trail_enrollments` e
-- `badge_hook_user_seasonal_progress`, que sao SECURITY DEFINER com dono
-- `postgres` e continuam com EXECUTE: o revoke abaixo nao quebra o caminho
-- legitimo.

revoke all on function public._grant_badge_internal(uuid, text, text, text, text, text, text, text) from anon;
revoke all on function public._grant_badge_internal(uuid, text, text, text, text, text, text, text) from authenticated;
grant execute on function public._grant_badge_internal(uuid, text, text, text, text, text, text, text) to service_role;