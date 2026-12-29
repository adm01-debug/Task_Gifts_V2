-- Corrige os avisos de pesquisa que ja foram gravados com o tipo errado.
--
-- Antes da migration 20261229150000, os jobs de lembrete gravavam
-- 'climate_survey_reminder' e 'engagement_survey_reminder'. Nenhum dos dois tem
-- modelo em notification_templates (o modelo se chama 'survey_reminder'), entao
-- esses avisos chegavam ao usuario com o texto cru do job e o admin nao
-- conseguia edita-los.
--
-- Medido em producao em 2026-12-29 antes desta correcao:
--   climate_survey_reminder    58 linhas
--   engagement_survey_reminder 36 linhas
--   survey_reminder             0 linhas
--
-- A migration so troca o rotulo `type`. `title`, `message` e `data` ficam
-- intactos: o conteudo ja entregue ao usuario nao muda, e `data->>'pesquisa'`
-- continua distinguindo clima de engajamento na hora de abrir a tela.

UPDATE public.notifications
   SET type = 'survey_reminder'
 WHERE type IN ('climate_survey_reminder', 'engagement_survey_reminder');

-- O `data` desses avisos foi gravado com cycle_id/survey_id e url, mas sem a
-- chave `pesquisa` que 20261229150000 passa a gravar. Marca para manter
-- rastreavel de onde veio cada linha.
UPDATE public.notifications
   SET data = COALESCE(data, '{}'::jsonb) || jsonb_build_object(
         'pesquisa',
         CASE WHEN data ? 'survey_id' THEN 'clima' ELSE 'engajamento' END,
         'origem_tipo',
         'convertido_20261229160000'
       )
 WHERE type = 'survey_reminder'
   AND NOT (COALESCE(data, '{}'::jsonb) ? 'origem_tipo');
