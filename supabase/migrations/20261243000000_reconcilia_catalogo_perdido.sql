-- Reconciliação do catálogo de referência perdido no rebuild do banco.
--
-- Causa: o banco de produção foi reconstruído em 2026-08-07 14:32 UTC. As
-- migrations anteriores continuam em supabase_migrations.schema_migrations,
-- então nunca voltam a rodar, mas os INSERTs de catálogo delas não foram
-- reaplicados. Medido em 2026-12-12:
--   achievements: as 3 linhas do seed 20251213124108 e 45 das 48 chaves que o
--     front referencia (achievementsService.ts e behavioralBadges/badges.ts)
--     não existiam, então nenhuma conquista desbloqueava;
--   roles, permissions, role_permissions, avatar_items, kudos_badges,
--     certifications, checkin_templates, attendance_settings,
--     notification_templates, rate_limit_rules, geo_allowed_countries e
--     climate_benchmarks estavam vazias.
--
-- Tudo aqui é idempotente: ON CONFLICT (key) DO NOTHING ou WHERE NOT EXISTS.
-- Rodar num banco já populado não altera nada nem sobrescreve valor editado.

-- 1. Conquistas: 3 do seed original + 45 chaves que o front sempre referenciou.
INSERT INTO public.achievements (key, name, description, icon, category, xp_reward, coin_reward, rarity) VALUES
  ('combo_primeira_chama', 'Primeira Chama', 'Alcançou multiplicador x2 no combo diário', '🔥', 'combo', 50, 25, 'common'),
  ('combo_fogo_azul', 'Fogo Azul', 'Alcançou multiplicador x3 no combo diário', '💙', 'combo', 100, 50, 'rare'),
  ('combo_inferno', 'Inferno', 'Alcançou multiplicador x4 ou mais no combo diário', '🌋', 'combo', 200, 100, 'epic'),
  ('trail_first_complete', 'Primeira Trilha', 'Concluiu a primeira trilha de aprendizagem', '🧭', 'learning', 100, 50, 'common'),
  ('trail_5_complete', 'Explorador', 'Concluiu 5 trilhas de aprendizagem', '🗺️', 'learning', 250, 120, 'rare'),
  ('trail_10_complete', 'Mestre das Trilhas', 'Concluiu 10 trilhas de aprendizagem', '🏅', 'learning', 500, 250, 'epic'),
  ('kudos_first_given', 'Primeiro Elogio', 'Enviou o primeiro kudos', '💬', 'social', 20, 10, 'common'),
  ('kudos_10_given', 'Elogiador', 'Enviou 10 kudos', '🗣️', 'social', 100, 50, 'rare'),
  ('kudos_50_given', 'Embaixador do Reconhecimento', 'Enviou 50 kudos', '📣', 'social', 300, 150, 'epic'),
  ('kudos_first_received', 'Reconhecido', 'Recebeu o primeiro kudos', '🌟', 'social', 20, 10, 'common'),
  ('kudos_10_received', 'Bem Avaliado', 'Recebeu 10 kudos', '✨', 'social', 100, 50, 'rare'),
  ('kudos_50_received', 'Lenda do Time', 'Recebeu 50 kudos', '👑', 'social', 300, 150, 'epic'),
  ('streak_3_days', 'Sequência de 3 Dias', 'Manteve 3 dias seguidos de atividade', '🔥', 'engagement', 30, 15, 'common'),
  ('streak_7_days', 'Semana Perfeita', 'Manteve 7 dias seguidos de atividade', '⚡', 'engagement', 80, 40, 'common'),
  ('streak_30_days', 'Mês de Fogo', 'Manteve 30 dias seguidos de atividade', '🚀', 'engagement', 300, 150, 'rare'),
  ('streak_100_days', 'Centurião', 'Manteve 100 dias seguidos de atividade', '💎', 'engagement', 1000, 500, 'legendary'),
  ('quest_first_complete', 'Primeira Missão', 'Concluiu a primeira missão', '✅', 'missions', 50, 25, 'common'),
  ('quest_10_complete', 'Caçador de Missões', 'Concluiu 10 missões', '🎯', 'missions', 200, 100, 'rare'),
  ('quest_50_complete', 'Lenda das Missões', 'Concluiu 50 missões', '🏆', 'missions', 600, 300, 'epic'),
  ('feedback_champion_bronze', 'Feedback Champion Bronze', 'Deu 10 feedbacks construtivos', '💬', 'feedback', 50, 25, 'common'),
  ('feedback_champion_silver', 'Feedback Champion Prata', 'Deu 50 feedbacks construtivos', '💬', 'feedback', 150, 75, 'rare'),
  ('feedback_champion_gold', 'Feedback Champion Ouro', 'Deu 100 feedbacks construtivos', '💬', 'feedback', 300, 150, 'epic'),
  ('checkin_regular', 'Check-in Regular', 'Completou 4 semanas seguidas de check-ins', '📅', 'engagement', 75, 40, 'common'),
  ('checkin_dedicated', 'Check-in Dedicado', 'Completou 12 semanas seguidas de check-ins', '📅', 'engagement', 200, 100, 'rare'),
  ('checkin_master', 'Mestre do Check-in', 'Completou 52 semanas seguidas de check-ins (1 ano!)', '📅', 'engagement', 1000, 500, 'legendary'),
  ('pulse_voice', 'Voz Ativa', 'Respondeu 20 pulses de sentimento', '❤️', 'engagement', 50, 25, 'common'),
  ('pulse_consistent', 'Pulso Constante', 'Respondeu pulses por 8 semanas seguidas', '⚡', 'engagement', 150, 75, 'rare'),
  ('one_on_one_starter', 'Comunicador Iniciante', 'Participou de 5 reuniões 1-on-1', '👥', 'communication', 50, 25, 'common'),
  ('one_on_one_pro', 'Comunicador Pro', 'Participou de 25 reuniões 1-on-1', '👥', 'communication', 200, 100, 'rare'),
  ('one_on_one_master', 'Mestre da Comunicação', 'Participou de 100 reuniões 1-on-1', '👥', 'communication', 400, 200, 'epic'),
  ('goal_first', 'Primeiro Objetivo', 'Completou seu primeiro objetivo', '🎯', 'performance', 50, 25, 'common'),
  ('goal_crusher', 'Destruidor de Metas', 'Completou 10 objetivos', '🎯', 'performance', 250, 125, 'rare'),
  ('goal_perfectionist', 'Perfeccionista', 'Manteve 100% dos objetivos em dia por 30 dias', '🏅', 'performance', 500, 250, 'epic'),
  ('learner_curious', 'Curioso', 'Completou 3 cursos', '📖', 'learning', 75, 40, 'common'),
  ('learner_dedicated', 'Estudante Dedicado', 'Completou 10 cursos', '🎓', 'learning', 200, 100, 'rare'),
  ('learner_master', 'Mestre do Conhecimento', 'Completou 25 cursos', '🏆', 'learning', 500, 250, 'epic'),
  ('pdi_starter', 'Desenvolvedor Iniciante', 'Completou 3 ações do PDI', '📈', 'development', 75, 40, 'common'),
  ('pdi_dedicated', 'Desenvolvedor Dedicado', 'Completou 10 ações do PDI', '📈', 'development', 200, 100, 'rare'),
  ('pdi_transformed', 'Transformação Pessoal', 'Completou 25 ações do PDI', '✨', 'development', 400, 200, 'epic'),
  ('social_starter', 'Social Iniciante', 'Criou 5 posts no feed social', '📤', 'social', 50, 25, 'common'),
  ('social_influencer', 'Influenciador', 'Criou 25 posts e deu 100 reações', '⭐', 'social', 200, 100, 'rare'),
  ('early_bird', 'Madrugador', 'Fez check-in antes das 8h por 10 dias', '🌅', 'lifestyle', 150, 75, 'rare'),
  ('night_owl', 'Coruja Noturna', 'Atividade após as 22h por 10 dias', '🌙', 'lifestyle', 100, 50, 'rare'),
  ('mentor_starter', 'Mentor Iniciante', 'Conduziu 3 sessões de mentoria', '💡', 'mentorship', 200, 100, 'rare'),
  ('mentor_master', 'Mentor Master', 'Conduziu 20 sessões de mentoria', '👑', 'mentorship', 750, 375, 'legendary'),
  ('helpful_hand', 'Mão Amiga', 'Fez 20 comentários construtivos', '🤝', 'social', 75, 40, 'common'),
  ('ai_coach_apprentice', 'Aprendiz de IA', 'Interagiu 10 vezes com o AI Coach', '✨', 'learning', 100, 50, 'common'),
  ('ai_coach_enthusiast', 'Entusiasta de IA', 'Interagiu 50 vezes com o AI Coach', '✨', 'learning', 300, 150, 'rare')
ON CONFLICT (key) DO NOTHING;

-- 2. Permissões granulares (20251225230238 + 20251231125900)
INSERT INTO public.permissions (key, name, description, module, category, is_system) VALUES
  ('admin.full', 'Acesso Total', 'Permissão master do sistema', 'admin', 'admin', true),
  ('dashboard.view', 'Visualizar Dashboard', 'Acesso ao dashboard principal', 'dashboard', 'view', true),
  ('dashboard.analytics', 'Visualizar Analytics', 'Acesso a métricas e relatórios', 'dashboard', 'view', true),
  ('users.view', 'Visualizar Usuários', 'Listar e visualizar usuários', 'users', 'view', true),
  ('users.create', 'Criar Usuários', 'Adicionar novos usuários', 'users', 'create', true),
  ('users.edit', 'Editar Usuários', 'Modificar dados de usuários', 'users', 'edit', true),
  ('users.delete', 'Excluir Usuários', 'Remover usuários do sistema', 'users', 'delete', true),
  ('users.manage_roles', 'Gerenciar Roles', 'Atribuir e remover roles de usuários', 'users', 'admin', true),
  ('departments.view', 'Visualizar Departamentos', 'Listar departamentos', 'departments', 'view', true),
  ('departments.manage', 'Gerenciar Departamentos', 'Criar e editar departamentos', 'departments', 'admin', true),
  ('gamification.view', 'Visualizar Gamificação', 'Acesso ao módulo de gamificação', 'gamification', 'view', true),
  ('gamification.manage', 'Gerenciar Gamificação', 'Configurar regras e recompensas', 'gamification', 'admin', true),
  ('shop.view', 'Visualizar Loja', 'Acesso à loja de recompensas', 'gamification', 'view', true),
  ('shop.manage', 'Gerenciar Loja', 'Adicionar e editar itens da loja', 'gamification', 'admin', true),
  ('training.view', 'Visualizar Treinamentos', 'Acesso aos treinamentos', 'training', 'view', true),
  ('training.manage', 'Gerenciar Treinamentos', 'Criar e editar trilhas', 'training', 'admin', true),
  ('training.certify', 'Emitir Certificados', 'Certificar conclusões', 'training', 'admin', true),
  ('feedback.view', 'Visualizar Feedback', 'Acesso ao módulo de feedback', 'feedback', 'view', true),
  ('feedback.give', 'Dar Feedback', 'Enviar feedback a outros', 'feedback', 'create', true),
  ('feedback.manage', 'Gerenciar Feedback', 'Configurar ciclos de feedback', 'feedback', 'admin', true),
  ('surveys.view', 'Visualizar Pesquisas', 'Responder pesquisas', 'surveys', 'view', true),
  ('surveys.create', 'Criar Pesquisas', 'Criar novas pesquisas', 'surveys', 'create', true),
  ('surveys.results', 'Ver Resultados', 'Acessar resultados de pesquisas', 'surveys', 'view', true),
  ('pdi.view_own', 'Ver Próprio PDI', 'Visualizar próprio plano de desenvolvimento', 'pdi', 'view', true),
  ('pdi.view_team', 'Ver PDI da Equipe', 'Visualizar PDI dos subordinados', 'pdi', 'view', true),
  ('pdi.manage', 'Gerenciar PDI', 'Criar e aprovar PDIs', 'pdi', 'admin', true),
  ('goals.view_own', 'Ver Próprias Metas', 'Visualizar próprias metas', 'goals', 'view', true),
  ('goals.view_team', 'Ver Metas da Equipe', 'Visualizar metas dos subordinados', 'goals', 'view', true),
  ('goals.create', 'Criar Metas', 'Definir metas para si ou equipe', 'goals', 'create', true),
  ('goals.approve', 'Aprovar Metas', 'Aprovar metas de subordinados', 'goals', 'admin', true),
  ('checkins.view_own', 'Ver Próprios Check-ins', 'Visualizar próprios check-ins', 'checkins', 'view', true),
  ('checkins.view_team', 'Ver Check-ins da Equipe', 'Visualizar check-ins da equipe', 'checkins', 'view', true),
  ('checkins.schedule', 'Agendar Check-ins', 'Criar reuniões 1:1', 'checkins', 'create', true),
  ('reports.view', 'Visualizar Relatórios', 'Pode visualizar relatórios', 'reports', 'read', false),
  ('reports.basic', 'Relatórios Básicos', 'Acesso a relatórios simples', 'reports', 'view', true),
  ('reports.advanced', 'Relatórios Avançados', 'Acesso a relatórios completos', 'reports', 'view', true),
  ('reports.export', 'Exportar Relatórios', 'Exportar dados em CSV/PDF', 'reports', 'export', true),
  ('security.view', 'Visualizar Segurança', 'Acesso ao painel de segurança', 'security', 'view', true),
  ('security.manage', 'Gerenciar Segurança', 'Configurar regras de segurança', 'security', 'admin', true),
  ('security.audit', 'Auditoria', 'Acesso a logs de auditoria', 'security', 'view', true),
  ('settings.view', 'Visualizar Configurações', 'Ver configurações do sistema', 'settings', 'view', true),
  ('settings.manage', 'Gerenciar Configurações', 'Modificar configurações globais', 'settings', 'admin', true),
  ('integrations.view', 'Visualizar Integrações', 'Ver integrações ativas', 'integrations', 'view', true),
  ('integrations.manage', 'Gerenciar Integrações', 'Configurar integrações externas', 'integrations', 'admin', true)
ON CONFLICT (key) DO NOTHING;

-- 3. Roles (20251225230238)
INSERT INTO public.roles (key, name, description, level, is_system) VALUES
  ('super_admin', 'Super Administrador', 'Acesso total ao sistema', 100, true),
  ('admin', 'Administrador', 'Acesso administrativo', 80, true),
  ('hr_manager', 'Gestor de RH', 'Gerencia recursos humanos', 60, false),
  ('manager', 'Gestor', 'Gerencia equipe', 40, false),
  ('employee', 'Colaborador', 'Acesso básico de colaborador', 10, false)
ON CONFLICT (key) DO NOTHING;

-- 4. Permissões por role. O bloco original procurava a role 'user', que nunca
--    existiu (a de colaborador é 'employee'), então o colaborador ficava com
--    zero permissão.
DO $$
DECLARE
  v_admin_id UUID;
  v_manager_id UUID;
  v_employee_id UUID;
BEGIN
  SELECT id INTO v_admin_id FROM public.roles WHERE key = 'admin';
  SELECT id INTO v_manager_id FROM public.roles WHERE key = 'manager';
  SELECT id INTO v_employee_id FROM public.roles WHERE key = 'employee';

  IF v_admin_id IS NOT NULL THEN
    INSERT INTO public.role_permissions (role_id, permission_id)
    SELECT v_admin_id, id FROM public.permissions
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_manager_id IS NOT NULL THEN
    INSERT INTO public.role_permissions (role_id, permission_id)
    SELECT v_manager_id, id FROM public.permissions
    WHERE key IN (
      'dashboard.view', 'dashboard.analytics', 'users.view', 'departments.view',
      'gamification.view', 'shop.view', 'training.view', 'training.manage',
      'feedback.view', 'feedback.give', 'feedback.manage', 'surveys.view',
      'surveys.create', 'surveys.results', 'pdi.view_own', 'pdi.view_team',
      'pdi.manage', 'goals.view_own', 'goals.view_team', 'goals.create',
      'goals.approve', 'checkins.view_own', 'checkins.view_team', 'checkins.schedule',
      'reports.view', 'reports.basic', 'reports.advanced', 'reports.export', 'security.view'
    )
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_employee_id IS NOT NULL THEN
    INSERT INTO public.role_permissions (role_id, permission_id)
    SELECT v_employee_id, id FROM public.permissions
    WHERE key IN (
      'dashboard.view', 'gamification.view', 'shop.view', 'training.view',
      'feedback.view', 'feedback.give', 'surveys.view', 'pdi.view_own',
      'goals.view_own', 'checkins.view_own', 'reports.view', 'reports.basic'
    )
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- 5. Templates de notificação (20251225230238)
INSERT INTO public.notification_templates (key, name, description, category, channels, subject_template, body_template, variables) VALUES
  ('welcome', 'Boas-vindas', 'Notificação de boas-vindas ao novo usuário', 'onboarding', '["in_app", "email"]', 'Bem-vindo à {{company_name}}!', 'Olá {{user_name}}, seja bem-vindo! Estamos felizes em tê-lo conosco.', '["user_name", "company_name"]'),
  ('feedback_request', 'Solicitação de Feedback', 'Notifica sobre nova solicitação de feedback', 'feedback', '["in_app", "email", "push"]', 'Nova solicitação de feedback', '{{requester_name}} solicitou seu feedback. Prazo: {{due_date}}.', '["requester_name", "due_date"]'),
  ('survey_reminder', 'Lembrete de Pesquisa', 'Lembra sobre pesquisa pendente', 'surveys', '["in_app", "push"]', 'Pesquisa pendente', 'Você tem uma pesquisa pendente: {{survey_name}}. Termine até {{due_date}}.', '["survey_name", "due_date"]'),
  ('achievement_unlocked', 'Conquista Desbloqueada', 'Notifica sobre nova conquista', 'gamification', '["in_app", "push"]', 'Nova conquista!', 'Parabéns! Você desbloqueou: {{achievement_name}}. +{{xp_reward}} XP!', '["achievement_name", "xp_reward"]'),
  ('level_up', 'Subiu de Nível', 'Notifica sobre aumento de nível', 'gamification', '["in_app", "push"]', 'Parabéns, você subiu de nível!', 'Você alcançou o nível {{new_level}}! Continue assim!', '["new_level", "old_level"]'),
  ('checkin_reminder', 'Lembrete de Check-in', 'Lembra sobre check-in agendado', 'checkins', '["in_app", "email"]', 'Check-in agendado', 'Você tem um check-in agendado com {{manager_name}} em {{date}}.', '["manager_name", "date"]'),
  ('pdi_action_due', 'Ação do PDI Vencendo', 'Alerta sobre ação do PDI vencendo', 'pdi', '["in_app", "email"]', 'Ação do PDI vencendo', 'A ação "{{action_title}}" do seu PDI vence em {{days_remaining}} dias.', '["action_title", "days_remaining"]')
ON CONFLICT (key) DO NOTHING;

-- 6. Badges de kudos (20251212212415)
INSERT INTO public.kudos_badges (name, icon, description, category, xp_value)
SELECT v.name, v.icon, v.description, v.category, v.xp_value
FROM (VALUES
  ('Trabalho em Equipe', '🤝', 'Excelente colaboração com o time', 'teamwork', 30),
  ('Inovador', '💡', 'Trouxe ideias criativas e inovadoras', 'innovation', 35),
  ('Mentor', '🧑‍🏫', 'Ajudou no desenvolvimento de colegas', 'leadership', 40),
  ('Estrela', '⭐', 'Performance excepcional', 'performance', 50),
  ('Solucionador', '🧩', 'Resolveu problemas complexos', 'problem-solving', 35),
  ('Comunicador', '📣', 'Comunicação clara e efetiva', 'communication', 25),
  ('Dedicação', '💪', 'Demonstrou comprometimento exemplar', 'dedication', 30),
  ('Positivo', '🌞', 'Manteve atitude positiva e motivadora', 'culture', 25)
) AS v(name, icon, description, category, xp_value)
WHERE NOT EXISTS (SELECT 1 FROM public.kudos_badges k WHERE k.name = v.name);

-- 7. Itens de avatar (20251213152442)
INSERT INTO public.avatar_items (name, description, category, icon, preview_color, rarity, unlock_type, unlock_requirement)
SELECT v.name, v.description, v.category, v.icon, v.preview_color, v.rarity, v.unlock_type, v.unlock_requirement
FROM (VALUES
  ('Padrão', 'Fundo padrão do sistema', 'background', '🎨', '#1a1a2e', 'common', 'default', NULL),
  ('Aurora Boreal', 'Gradiente verde e azul místico', 'background', '🌌', '#0f766e', 'common', 'level', 5),
  ('Pôr do Sol', 'Cores quentes vibrantes', 'background', '🌅', '#ea580c', 'rare', 'level', 10),
  ('Galáxia', 'Estrelas e nebulosas', 'background', '✨', '#7c3aed', 'epic', 'level', 20),
  ('Ouro Líquido', 'Gradiente dourado premium', 'background', '🏆', '#ca8a04', 'legendary', 'level', 50),
  ('Simples', 'Borda básica', 'frame', '⬜', '#64748b', 'common', 'default', NULL),
  ('Bronze', 'Moldura de bronze', 'frame', '🥉', '#cd7f32', 'common', 'level', 3),
  ('Prata', 'Moldura prateada', 'frame', '🥈', '#c0c0c0', 'rare', 'level', 15),
  ('Ouro', 'Moldura dourada', 'frame', '🥇', '#ffd700', 'epic', 'level', 30),
  ('Diamante', 'Moldura de diamante cintilante', 'frame', '💎', '#00d4ff', 'legendary', 'level', 75),
  ('Fogo', 'Moldura com chamas animadas', 'frame', '🔥', '#ef4444', 'epic', 'streak', 30),
  ('Raio', 'Energia elétrica', 'frame', '⚡', '#facc15', 'rare', 'streak', 7),
  ('Nenhum', 'Sem acessório', 'accessory', '🚫', NULL, 'common', 'default', NULL),
  ('Coroa Simples', 'Uma coroa básica', 'accessory', '👑', '#fbbf24', 'rare', 'level', 25),
  ('Auréola', 'Círculo dourado', 'accessory', '😇', '#fde047', 'epic', 'achievement', NULL),
  ('Chifres', 'Chifres de demônio', 'accessory', '😈', '#dc2626', 'rare', 'purchase', 500),
  ('Óculos Nerd', 'Óculos inteligentes', 'accessory', '🤓', '#3b82f6', 'common', 'purchase', 100),
  ('Chapéu de Mago', 'Chapéu místico', 'accessory', '🧙', '#8b5cf6', 'epic', 'purchase', 750),
  ('Nenhum', 'Sem efeito', 'effect', '🚫', NULL, 'common', 'default', NULL),
  ('Brilho', 'Partículas brilhantes', 'effect', '✨', '#fef08a', 'rare', 'level', 40),
  ('Corações', 'Corações flutuantes', 'effect', '💖', '#f472b6', 'rare', 'purchase', 300),
  ('Estrelas', 'Estrelas girando', 'effect', '🌟', '#fbbf24', 'epic', 'streak', 14),
  ('Arco-íris', 'Efeito arco-íris', 'effect', '🌈', '#a855f7', 'legendary', 'achievement', NULL),
  ('Círculo', 'Badge circular padrão', 'badge_style', '⭕', '#3b82f6', 'common', 'default', NULL),
  ('Hexágono', 'Badge hexagonal', 'badge_style', '⬡', '#10b981', 'rare', 'level', 8),
  ('Escudo', 'Badge em formato de escudo', 'badge_style', '🛡️', '#6366f1', 'epic', 'level', 35),
  ('Estrela', 'Badge em formato de estrela', 'badge_style', '⭐', '#f59e0b', 'legendary', 'level', 60)
) AS v(name, description, category, icon, preview_color, rarity, unlock_type, unlock_requirement)
WHERE NOT EXISTS (
  SELECT 1 FROM public.avatar_items a WHERE a.name = v.name AND a.category = v.category
);

-- 8. Certificações (20251213164818)
INSERT INTO public.certifications (name, description, icon, category, validity_months, is_mandatory, xp_reward, coin_reward)
SELECT v.name, v.description, v.icon, v.category, v.validity_months, v.is_mandatory, v.xp_reward, v.coin_reward
FROM (VALUES
  ('Integração Promo Brindes', 'Certificação de conclusão do onboarding corporativo', '🎓', 'onboarding', NULL, true, 200, 100),
  ('Segurança do Trabalho', 'Treinamento obrigatório de segurança e NRs', '🦺', 'compliance', 12, true, 150, 75),
  ('LGPD e Proteção de Dados', 'Certificação em Lei Geral de Proteção de Dados', '🔒', 'compliance', 12, true, 150, 75),
  ('Operador de Empilhadeira', 'Certificação para operação de empilhadeiras', '🏗️', 'operacional', 24, true, 300, 150),
  ('Técnicas de Gravação - Silk Screen', 'Especialização em técnica Silk Screen', '🎨', 'tecnico', 36, false, 250, 125),
  ('Técnicas de Gravação - Laser', 'Especialização em técnica Laser', '✨', 'tecnico', 36, false, 250, 125),
  ('Atendimento ao Cliente', 'Excelência no atendimento B2B', '🤝', 'comercial', 18, false, 200, 100),
  ('Gestão de Estoque - BOX', 'Certificação no sistema BOX de estoque', '📦', 'operacional', 24, false, 200, 100)
) AS v(name, description, icon, category, validity_months, is_mandatory, xp_reward, coin_reward)
WHERE NOT EXISTS (SELECT 1 FROM public.certifications c WHERE c.name = v.name);

-- 9. Template de check-in 1:1 padrão (20251220144518)
INSERT INTO public.checkin_templates (name, description, questions, is_default, created_by)
SELECT 'Template Padrão 1:1',
       'Template básico para reuniões de acompanhamento',
       '[{"id":"q1","question":"Como você está se sentindo em relação ao trabalho?","type":"rating"},{"id":"q2","question":"Quais foram suas principais conquistas desde nosso último 1:1?","type":"text"},{"id":"q3","question":"Quais desafios você está enfrentando?","type":"text"},{"id":"q4","question":"Como posso ajudá-lo melhor?","type":"text"},{"id":"q5","question":"Algum feedback para mim ou para a equipe?","type":"text"}]'::jsonb,
       true,
       '00000000-0000-0000-0000-000000000000'::uuid
WHERE NOT EXISTS (SELECT 1 FROM public.checkin_templates WHERE is_default = true);

-- 10. Configuração geral de ponto (20251213022800). Sem unique na tabela, a
--     guarda é a ausência da linha de escopo global (department_id IS NULL).
INSERT INTO public.attendance_settings (department_id, work_start_time, work_end_time, tolerance_minutes, xp_punctual_checkin, xp_streak_bonus, streak_milestone)
SELECT NULL, '08:00:00'::time, '18:00:00'::time, 10, 15, 50, 5
WHERE NOT EXISTS (SELECT 1 FROM public.attendance_settings WHERE department_id IS NULL);

-- 11. Regras de rate limit (20251231115905)
INSERT INTO public.rate_limit_rules (name, endpoint_pattern, requests_per_minute, requests_per_hour, block_duration_minutes)
SELECT v.name, v.endpoint_pattern, v.requests_per_minute, v.requests_per_hour, v.block_duration_minutes
FROM (VALUES
  ('Login', '/auth/*', 5, 30, 30),
  ('API Geral', '/api/*', 60, 1000, 15),
  ('Password Reset', '/auth/recovery', 3, 10, 60),
  ('2FA Verify', '/auth/2fa/*', 5, 20, 30),
  ('Edge Functions', '/functions/*', 30, 500, 15)
) AS v(name, endpoint_pattern, requests_per_minute, requests_per_hour, block_duration_minutes)
WHERE NOT EXISTS (
  SELECT 1 FROM public.rate_limit_rules r WHERE r.endpoint_pattern = v.endpoint_pattern
);

-- 12. Países liberados no geo-fencing (20251231131217)
INSERT INTO public.geo_allowed_countries (country_code, country_name)
SELECT v.code, v.name
FROM (VALUES
  ('BR', 'Brasil'), ('PT', 'Portugal'), ('US', 'Estados Unidos'), ('AR', 'Argentina'),
  ('CL', 'Chile'), ('CO', 'Colômbia'), ('MX', 'México'), ('UY', 'Uruguai'),
  ('PY', 'Paraguai'), ('PE', 'Peru')
) AS v(code, name)
WHERE NOT EXISTS (
  SELECT 1 FROM public.geo_allowed_countries g WHERE g.country_code = v.code
);

-- 13. Benchmarks de clima (20251225223108)
INSERT INTO public.climate_benchmarks (pillar, industry, company_size, region, average_score, top_quartile_score, top_10_percent_score, sample_size, period)
SELECT v.pillar::public.climate_pillar, v.industry, v.company_size, v.region, v.average_score, v.top_quartile_score, v.top_10_percent_score, v.sample_size, v.period
FROM (VALUES
  ('recognition', 'general', 'all', 'brazil', 72.0, 82.0, 90.0, 1500, '2024-Q4'),
  ('autonomy', 'general', 'all', 'brazil', 69.0, 79.0, 87.0, 1500, '2024-Q4'),
  ('growth', 'general', 'all', 'brazil', 65.0, 75.0, 83.0, 1500, '2024-Q4'),
  ('leadership', 'general', 'all', 'brazil', 70.0, 80.0, 88.0, 1500, '2024-Q4'),
  ('peers', 'general', 'all', 'brazil', 76.0, 86.0, 94.0, 1500, '2024-Q4'),
  ('purpose', 'general', 'all', 'brazil', 74.0, 84.0, 92.0, 1500, '2024-Q4'),
  ('environment', 'general', 'all', 'brazil', 71.0, 81.0, 89.0, 1500, '2024-Q4'),
  ('communication', 'general', 'all', 'brazil', 68.0, 78.0, 86.0, 1500, '2024-Q4'),
  ('benefits', 'general', 'all', 'brazil', 62.0, 72.0, 80.0, 1500, '2024-Q4'),
  ('balance', 'general', 'all', 'brazil', 67.0, 77.0, 85.0, 1500, '2024-Q4'),
  ('recognition', 'technology', 'medium', 'brazil', 74.0, 84.0, 92.0, 350, '2024-Q4'),
  ('autonomy', 'technology', 'medium', 'brazil', 78.0, 88.0, 96.0, 350, '2024-Q4'),
  ('growth', 'technology', 'medium', 'brazil', 72.0, 82.0, 90.0, 350, '2024-Q4'),
  ('leadership', 'technology', 'medium', 'brazil', 71.0, 81.0, 89.0, 350, '2024-Q4'),
  ('peers', 'technology', 'medium', 'brazil', 80.0, 90.0, 98.0, 350, '2024-Q4'),
  ('purpose', 'technology', 'medium', 'brazil', 76.0, 86.0, 94.0, 350, '2024-Q4'),
  ('environment', 'technology', 'medium', 'brazil', 75.0, 85.0, 93.0, 350, '2024-Q4'),
  ('communication', 'technology', 'medium', 'brazil', 70.0, 80.0, 88.0, 350, '2024-Q4'),
  ('benefits', 'technology', 'medium', 'brazil', 68.0, 78.0, 86.0, 350, '2024-Q4'),
  ('balance', 'technology', 'medium', 'brazil', 65.0, 75.0, 83.0, 350, '2024-Q4')
) AS v(pillar, industry, company_size, region, average_score, top_quartile_score, top_10_percent_score, sample_size, period)
WHERE NOT EXISTS (
  SELECT 1 FROM public.climate_benchmarks b
  WHERE b.pillar::text = v.pillar AND b.industry = v.industry AND b.period = v.period
);
