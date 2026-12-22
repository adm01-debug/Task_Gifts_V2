-- Migration: 20261300500000
-- ---------------------------------------------------------------------------
-- Guarda do `add_coins` igual a do `add_xp` (achado 2026-12-27)
-- ---------------------------------------------------------------------------
-- Sintoma medido em producao (Management API, md5 da definicao):
--   add_xp(uuid,text,text,integer)    grants: authenticated, postgres, service_role
--   add_coins(uuid,text,text)         grants: authenticated, postgres, service_role
-- A `add_xp` recusa creditar economia de terceiro sem sessao do dono
-- (`auth.uid() IS DISTINCT FROM p_user_id`), com excecao para
-- `kudos`/`weekly`/`challenge`. A `add_coins` â€” que creditava moedas pelo mesmo
-- caminho, `economy_credit` â€” nao tinha essa guarda. Como qualquer usuario
-- logado pode chamar a funcao (grant para `authenticated`) e `economy_credit`
-- nao confere quem esta pedindo, um navegador autenticado conseguia creditar
-- moedas na conta de outra pessoa informando o uuid dela.
--
-- Correcao: mesma guarda do `add_xp`, com os mesmos tres eventos liberados sem
-- sessao (kudos creditava a terceiro pelo remetente; weekly e challenge rodam
-- por trigger, sem `auth.uid()`). Nada muda para quem credita na propria
-- economia: o front chama `add_coins` sempre com o proprio id
-- (src/services/profilesService.ts, src/services/missionsService.ts,
-- src/services/duelsService.ts, src/hooks/useAutoChallenges.ts).
--
-- Verificado depois da aplicacao: usuarios normais continuam creditando na
-- propria conta; credito em terceiro com `kind = 'mission'` passa a levantar
-- excecao.
-- ---------------------------------------------------------------------------

create or replace function public.add_coins(p_user_id uuid, p_kind text, p_source_id text)
returns table(id uuid, coins integer)
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  IF auth.uid() IS DISTINCT FROM p_user_id
     AND p_kind NOT IN ('kudos', 'weekly', 'challenge') THEN
    RAISE EXCEPTION 'add_coins so credita na propria economia'
      USING HINT = 'use o evento de kudos para o remetente creditar terceiro';
  END IF;

  RETURN QUERY
    SELECT c.id, c.coins
      FROM public.economy_credit(p_user_id, p_kind, p_source_id, 'coins') c;
end;
$function$;

-- Os grants de `authenticated` e `service_role` sao os mesmos de antes e ficam
-- como estao: o front precisa creditar na propria economia e o servidor
-- (cron, edge function) precisa creditar sem sessao.
revoke execute on function public.add_coins(uuid, text, text) from public, anon;
grant  execute on function public.add_coins(uuid, text, text) to authenticated, service_role;