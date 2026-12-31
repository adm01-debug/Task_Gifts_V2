-- Volta da 20261301000500_catalogo_de_selos_e_entrega_de_titulos.sql.
-- Uso: psql -v ON_ERROR_STOP=1 -f 20261301000500_catalogo_de_selos_e_entrega_de_titulos.down.sql
-- Tira os gatilhos e as funcoes de entrega de titulos e apaga o catalogo inicial.
-- Titulos e selos concedidos ficam: `user_titles` e `user_achievements` nao sao
-- mexidos (o que a pessoa ja ganhou nao se perde), e o indice unico que impede
-- repeticao tambem fica, porque ja existia antes desta migration.

BEGIN;

DROP TRIGGER IF EXISTS trg_profiles_concede_titulos ON public.profiles;
DROP TRIGGER IF EXISTS trg_user_achievements_concede_titulos ON public.user_achievements;
DROP TRIGGER IF EXISTS trg_shop_purchases_concede_titulos ON public.shop_purchases;

-- A de entrega sai antes das tres de gatilho, que a chamam.
DROP FUNCTION IF EXISTS public._grant_titles_internal(uuid);
DROP FUNCTION IF EXISTS public.profiles_concede_titulos_por_nivel();
DROP FUNCTION IF EXISTS public.user_achievements_concede_titulos();
DROP FUNCTION IF EXISTS public.shop_purchases_concede_titulos();

DELETE FROM public.custom_titles
WHERE name IN ('Explorador', 'Veterano', 'Colecionador', 'Lenda do time', 'Cliente da casa');

DELETE FROM public.custom_badges
WHERE name IN (
  'Bem-vindo a bordo', 'Time que joga junto', 'Mão na massa', 'Olho no resultado',
  'Mentor do time', 'Guardião da qualidade', 'Referência do ano'
);

-- O tema sai so se nada mais depender dele.
DELETE FROM public.gamification_themes t
WHERE t.name = 'Geral'
  AND NOT EXISTS (SELECT 1 FROM public.custom_badges b WHERE b.theme_id = t.id)
  AND NOT EXISTS (SELECT 1 FROM public.custom_titles c WHERE c.theme_id = t.id);

COMMIT;