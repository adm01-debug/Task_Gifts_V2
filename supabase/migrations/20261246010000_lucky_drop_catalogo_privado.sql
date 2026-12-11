-- Auditoria de grants da raspadinha (2026-12-10).
--
-- `lucky_drop_rewards()` e `lucky_drop_limite_diario()` estavam com
-- `GRANT EXECUTE ... TO authenticated`. O sorteio em si e seguro: o premio e
-- sorteado dentro de `open_lucky_drop()` (SECURITY DEFINER) com `random()` no
-- processo do banco e creditado na mesma transacao, entao o cliente nao consegue
-- prever o resultado. O que o grant expunha era o CATALOGO ? valor, raridade e
-- principalmente o PESO de cada premio ? ou seja, as probabilidades exatas.
--
-- Nenhuma dessas duas funcoes e chamada pelo frontend (conferido: so aparecem em
-- src/integrations/supabase/types.ts, gerado). `open_lucky_drop()` continua
-- funcionando porque roda como owner, nao como `authenticated`.

REVOKE EXECUTE ON FUNCTION public.lucky_drop_rewards() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.lucky_drop_limite_diario() FROM authenticated;

GRANT EXECUTE ON FUNCTION public.lucky_drop_rewards() TO service_role;
GRANT EXECUTE ON FUNCTION public.lucky_drop_limite_diario() TO service_role;

NOTIFY pgrst, 'reload schema';
