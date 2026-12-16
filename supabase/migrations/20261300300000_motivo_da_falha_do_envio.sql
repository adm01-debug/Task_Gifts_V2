-- `falhou` tinha dois significados: o Zapp recusou a mensagem (falha de canal) e
-- o envio parou antes de chamar o Zapp (cadastro do colaborador inexistente no
-- Zapp). A fila tratava os dois como repetiveis: aviso velho voltava a cada hora,
-- batia no Zapp e voltava `falhou` para sempre. Producao 15/12/2026: seis avisos
-- em `400` em serie, escondendo quantos colaboradores ficaram de fato sem aviso.
--
-- A coluna separa os dois casos, e o envio passa a grava-la em todas as linhas:
--   saiu_do_servidor = true   a requisicao chegou ao Zapp (aceita ou recusada)
--   saiu_do_servidor = false  parou aqui (cadastro, validacao, gravacao)
--   NULL                      linha anterior a esta migration
--
-- A fila (`notificacoesSemEnvio`) so repete depois do intervalo minimo quando
-- `saiu_do_servidor` e' true ou NULL (historico). NULL continua repetivel de
-- proposito: sem isso os avisos antigos em `falhou` nunca mais teriam chance de
-- entrega, que era justamente a perda que o `falhou` repetivel evitava.

alter table public.zapp_mensagens
  add column if not exists saiu_do_servidor boolean;

comment on column public.zapp_mensagens.saiu_do_servidor is
  'true: a requisicao chegou ao Zapp (envio aceito ou recusado por ele). false: parou antes (cadastro/validacao) e nao volta sozinho na fila. NULL: linha anterior a 20261300300000.';

-- O cron consulta as tentativas por `notificacao_id` dentro da janela; o indice
-- parcial ja cobre `notificacao_id` e nao muda. Nada de RLS novo: a coluna nao
-- expoe dado de terceiro alem do que a linha ja mostrava.