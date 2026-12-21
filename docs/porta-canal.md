# Porta `zapp-mensagens-canal`

Linha de base do canal de envio do Zapp (`external-send-message`) dentro do
projeto do Task Gifts. Fonte copiada do repo do Zapp com uma unica correcao no
gate de identidade.

**Status (medido em 21/12/2026): a copia nao e consumida pelo fluxo de avisos.**
`zapp-mensagens` chama direto o `external-send-message` do Zapp (`ZAPP_ENVIO_URL`)
com `x-cron-secret`; nada na main chama esta funcao (so `config.toml`, contratos e
testes a citam). Chamada de teste com `Authorization: Bearer <service role do Gifts>`
devolveu `401 {"error":"nao autorizado"}` porque o banco do Gifts nao tem
`external_project_keys` — esta funcao continua sendo uma copia de transicao, nao a
porta oficial.

O banco do Zapp continua sendo o dono do dado: `external_message_log` (log
idempotente) e `external_project_keys` (chave por sistema) nao sao criados aqui.

Variaveis exigidas pelo deploy:

- `EXTERNAL_SEND_SECRET` — chave compartilhada aceita pela copia (nao e a mesma
  logica da porta oficial, que hoje so aceita `x-cron-secret` hasheado em
  `external_project_keys` ou o `EXTERNAL_SEND_SECRET` do proprio Zapp);
- `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` — instancia `PRINCIPAL`;
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` — fornecidas pela plataforma.
