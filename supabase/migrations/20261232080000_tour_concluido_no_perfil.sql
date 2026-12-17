-- ============================================================================
-- Etapa 177 do plano de UX: o tour de onboarding concluido passa a ficar no
-- perfil, nao so' no localStorage do navegador.
--
-- Problema: a chave era unica por navegador, sem user.id. Quem viu o tour no
-- celular via de novo no notebook, e cada navegador/PWA repetia o onboarding.
--
-- Solucao: coluna `tour_completed` (data da primeira conclusao) com UPDATE
-- column-level para o proprio usuario. O grant de UPDATE em `profiles` e' por
-- coluna (allowlist da migration 20261218000000), entao a coluna nova precisa
-- ser concedida explicitamente; sem isso o app nao consegue gravar.
--
-- Idempotente: ADD COLUMN IF NOT EXISTS + GRANT (repetivel).
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS tour_completed timestamptz;

COMMENT ON COLUMN public.profiles.tour_completed IS
  'Quando o usuario concluiu (ou pulou) o tour de onboarding. NULL = ainda nao viu.';

-- Somente a propria pessoa grava o proprio tour; a policy de UPDATE ja'
-- limita a linha ao auth.uid() = id.
GRANT UPDATE (tour_completed) ON public.profiles TO authenticated;

-- Leitura: ja' existe o SELECT amplo para authenticated.
GRANT SELECT (tour_completed) ON public.profiles TO authenticated;
