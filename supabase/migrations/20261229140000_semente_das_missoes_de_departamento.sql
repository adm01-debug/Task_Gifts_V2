-- Semente das missões de departamento.
--
-- Contexto: o motor das missões já está inteiro no servidor (ensure_mission_progress,
-- advance_mission, claim_mission_reward) e o front já o alimenta por evento em
-- kudosService, questsService, attendanceService e trailsService. O que faltava era
-- conteúdo: `department_missions` estava com 0 linhas, então o bloco de missões do
-- dashboard caía sempre no estado vazio mesmo com tudo funcionando.
--
-- As metric_key abaixo são exatamente as que o front dispara hoje. Criar missão com
-- chave diferente do disparo deixaria a missão impossível de cumprir, então qualquer
-- chave nova precisa ser adicionada ao disparo antes de virar missão aqui.
--
-- Missões de `department_id = null` valem para a empresa toda; as com departamento só
-- aparecem para quem está naquele departamento.
-- Idempotente: o NOT EXISTS impede duplicar quando a migration roda de novo.

INSERT INTO public.department_missions
  (department_id, title, description, frequency, xp_reward, coin_reward,
   target_value, metric_key, icon, is_active, order_index)
SELECT v.department_id, v.title, v.description, v.frequency::mission_frequency,
       v.xp_reward, v.coin_reward, v.target_value, v.metric_key, v.icon, true, v.order_index
FROM (VALUES
  (NULL::uuid, 'Bater o ponto', 'Faça seu check-in de presença hoje.', 'daily', 20, 5, 1, 'daily_checkin', '📍', 10),
  (NULL::uuid, 'Chegar no horário', 'Faça o check-in dentro do horário de entrada.', 'daily', 25, 10, 1, 'punctual_checkin', '⏰', 20),
  (NULL::uuid, 'Reconhecer um colega', 'Envie um kudos a alguém que merece.', 'daily', 20, 5, 1, 'kudos_given', '💛', 30),
  (NULL::uuid, 'Ser reconhecido', 'Receba um kudos de um colega.', 'weekly', 40, 15, 1, 'kudos_received', '🌟', 40),
  (NULL::uuid, 'Concluir um módulo', 'Termine um módulo de trilha de aprendizagem.', 'weekly', 50, 20, 1, 'module_completed', '📚', 50),
  (NULL::uuid, 'Avançar na trilha', 'Conclua uma trilha de aprendizagem inteira.', 'monthly', 120, 60, 1, 'trail_completed', '🎓', 60),
  (NULL::uuid, 'Fazer um treinamento', 'Conclua um treinamento do seu plano de desenvolvimento.', 'monthly', 80, 30, 1, 'training_completed', '🏅', 70),
  (NULL::uuid, 'Concluir uma missão pessoal', 'Termine uma das suas missões de desenvolvimento.', 'weekly', 45, 15, 1, 'quest_completed', '🎯', 80),
  (NULL::uuid, 'Presença na semana', 'Bata o ponto em 5 dias da semana.', 'weekly', 60, 25, 5, 'daily_checkin', '📅', 90)
) AS v(department_id, title, description, frequency, xp_reward, coin_reward,
       target_value, metric_key, icon, order_index)
WHERE NOT EXISTS (
  SELECT 1 FROM public.department_missions m
  WHERE m.title = v.title AND m.metric_key = v.metric_key
    AND m.department_id IS NOT DISTINCT FROM v.department_id
);

-- Leitura para o usuário logado; escrita continua só pelo admin (policy existente).
GRANT SELECT ON public.department_missions TO authenticated;
