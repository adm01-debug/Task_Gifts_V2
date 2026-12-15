# Porta `zapp-mensagens-canal`

Linha de base do canal de envio do Zapp (`external-send-message`) dentro do
projeto do Task Gifts. Fonte copiada do repo do Zapp (versao 5 em producao,
sha256 `7386e9a2...`) com uma unica correcao no gate de identidade.

O banco do Zapp continua sendo o dono do dado: `external_message_log` (log
idempotente) e `external_project_keys` (chave por sistema) nao sao criados aqui.

Variaveis exigidas pelo deploy:

- `EXTERNAL_SEND_SECRET` — mesma chave compartilhada da instancia do Zapp;
- `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` — instancia `PRINCIPAL`;
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` — fornecidas pela plataforma.
