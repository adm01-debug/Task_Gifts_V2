-- Seed de cargos e modelos de tarefa.
--
-- Origem: a área de Cargos (`positions`, `position_task_templates`, `user_positions`) nasceu sem
-- nenhum registro, então a aba "Execucao" (tarefas do cargo) abria vazia em qualquer ambiente novo.
-- Este arquivo cadastra os cargos base da Promo por departamento e um modelo de tarefa por rotina,
-- com os mesmos valores de XP/moeda que `complete_task_score` usa como piso (50/25 no prazo,
-- 25/10 com atraso, penalidade 25 no atraso e 50 no retrabalho).
--
-- Idempotente: casa por `positions.name` e por (`position_id`, `title`) em `position_task_templates`,
-- então pode rodar em `supabase db reset` e em produção sem duplicar. Nao cria `user_positions`:
-- o vínculo pessoa -> cargo e organograma real, cadastrado pela tela de Cargos.

with alvo(nome, descricao, departamento, nivel) as (
  values
    ('Consultor de Vendas',    'Atende o cliente, monta a proposta e faz o follow-up do orçamento.', 'Comercial',  1),
    ('Gerente Comercial',      'Responde pelo funil, pelos descontos e pelo resultado da equipe.',  'Comercial',  3),
    ('Analista de Propostas',  'Monta a cotação do brinde personalizado e confere a arte.',        'Comercial',  2),
    ('Analista de Marketing',  'Executa o calendário editorial e as campanhas ativas.',             'Marketing',  2),
    ('Designer de Conteúdo',   'Cria a arte e o mockup do brinde aprovado pelo cliente.',           'Marketing',  2),
    ('Analista de Compras',    'Cota com fornecedores, fecha prazo e acompanha o pedido.',          'Operacoes',  2),
    ('Assistente de Logística','Confere o romaneio e lanca o rastreio dos pedidos enviados.',       'Operacoes',  1),
    ('Analista de Produção',   'Valida o piloto de personalização e controla a perda de insumos.',  'Operacoes',  2),
    ('Desenvolvedor',          'Corrige o backlog priorizado e revisa o código da equipe.',         'Tecnologia', 2),
    ('Analista de Dados',      'Mantem os painéis e a qualidade dos dados do catálogo.',            'Tecnologia', 2)
)
insert into public.positions (name, description, department_id, level)
select a.nome, a.descricao, d.id, a.nivel
from alvo a
join public.departments d on d.name = a.departamento
where not exists (select 1 from public.positions p where p.name = a.nome);

with alvo(cargo, titulo, descricao, frequencia, prioridade, minutos, prazo_horas) as (
  values
    ('Consultor de Vendas', 'Enviar follow-up dos orçamentos da semana', 'Retomar todo orçamento sem resposta nos últimos 7 dias.', 'weekly', 'high', 60, 24),
    ('Consultor de Vendas', 'Atualizar as oportunidades do CRM', 'Mover as oportunidades e registrar a próxima ação.', 'daily', 'medium', 30, 8),
    ('Consultor de Vendas', 'Registrar a proposta aprovada no ERP', 'Lançar o pedido aprovado com prazo e condição de pagamento.', 'daily', 'high', 20, 8),
    ('Gerente Comercial', 'Revisar o funil de vendas da semana', 'Conferir conversão, gargalos e previsão de fechamento.', 'weekly', 'high', 60, 48),
    ('Gerente Comercial', 'Aprovar descontos pendentes', 'Responder toda solicitação de desconto fora da alçada do consultor.', 'daily', 'critical', 30, 8),
    ('Analista de Propostas', 'Montar a cotação do brinde personalizado', 'Cotar produto, personalização, frete e prazo.', 'daily', 'high', 120, 24),
    ('Analista de Propostas', 'Revisar a arte antes do envio ao cliente', 'Conferir logo, cores, técnica e medidas.', 'daily', 'critical', 45, 12),
    ('Analista de Marketing', 'Publicar o conteúdo do calendário editorial', 'Publicar o conteúdo da semana nos canais combinados.', 'weekly', 'medium', 60, 24),
    ('Analista de Marketing', 'Atualizar a pagina da campanha ativa', 'Revisar preco, prazo e estoque divulgados.', 'weekly', 'medium', 90, 48),
    ('Designer de Conteúdo', 'Entregar a arte do brinde aprovado', 'Gerar o arquivo final na técnica contratada.', 'weekly', 'high', 180, 48),
    ('Designer de Conteúdo', 'Criar o mockup para o cliente', 'Montar o mockup do produto com a marca do cliente.', 'daily', 'medium', 90, 24),
    ('Analista de Compras', 'Cotar com tres fornecedores', 'Comparar preco, prazo e disponibilidade.', 'daily', 'high', 90, 24),
    ('Analista de Compras', 'Confirmar o prazo do pedido com o fornecedor', 'Confirmar data de produção e de coleta.', 'daily', 'critical', 30, 12),
    ('Assistente de Logística', 'Lançar o rastreio dos pedidos enviados', 'Registrar transportadora e código de rastreio.', 'daily', 'high', 30, 8),
    ('Assistente de Logística', 'Conferir o romaneio do dia', 'Conferir volumes, endereços e divergências.', 'daily', 'medium', 30, 8),
    ('Analista de Produção', 'Validar o piloto de personalização', 'Conferir o piloto antes de liberar o lote.', 'weekly', 'high', 60, 24),
    ('Analista de Produção', 'Registrar a perda de insumos do período', 'Lançar refugo e desperdício para o custo do mes.', 'monthly', 'medium', 45, 72),
    ('Desenvolvedor', 'Corrigir o bug priorizado do backlog', 'Corrigir, testar e abrir a PR do item priorizado.', 'weekly', 'high', 240, 48),
    ('Desenvolvedor', 'Revisar a PR aberta da equipe', 'Revisar código e registrar o parecer.', 'daily', 'medium', 45, 24),
    ('Analista de Dados', 'Atualizar o painel semanal de indicadores', 'Atualizar os indicadores e registrar as variações.', 'weekly', 'high', 90, 48),
    ('Analista de Dados', 'Conferir a qualidade dos dados do catálogo', 'Checar preco, estoque, cor e imagem dos itens.', 'weekly', 'medium', 120, 72)
)
insert into public.position_task_templates
  (position_id, title, description, frequency, priority, expected_duration_minutes,
   xp_reward, coin_reward, xp_penalty_late, xp_penalty_rework, deadline_hours, created_by)
select p.id, a.titulo, a.descricao, a.frequencia, a.prioridade, a.minutos, 50, 25, 25, 50,
       a.prazo_horas, (select ur.user_id from public.user_roles ur where ur.role = 'admin' limit 1)
from alvo a
join public.positions p on p.name = a.cargo
where not exists (
  select 1 from public.position_task_templates t
  where t.position_id = p.id and t.title = a.titulo
);
