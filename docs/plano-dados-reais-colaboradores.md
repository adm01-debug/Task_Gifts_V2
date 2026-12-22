# Trocar a massa de teste pelos colaboradores reais

Estado medido em 2026-12-22 no projeto `promo_gifts`.

## O problema

`colaboradores_sem_conta` tem 12 linhas, todas criadas no mesmo instante
(`2026-12-16 11:03:15`), origem `departamento_pessoal`, telefone sequencial
fabricado (`+5511990001001` ate `+5511990001012`) e e-mail no padrao
`primeiro.ultimo@promobrindes.com.br`. `colaborador_vinculo` esta vazia e
`profiles` tem 8 linhas. Ou seja: e massa sintetica de teste, nao o cadastro do
Departamento Pessoal.

Ligar o aviso nesse estado manda mensagem para numeros que provavelmente nao sao
os colaboradores reais.

## O que nao pode quebrar

- `zapp_grupos_trabalho` cobre 12 de 12 pessoas, entao o aviso por departamento
  nao depende do telefone.
- O individual depende do espelho do Zapp (`external_collaborators`), que esta
  com telefone nulo. O job cai no grupo do departamento quando o individual e
  recusado (`recusaDeDestinatario` + `grupoFallback`).

## Como trocar sem perder historico

1. Marcar as 12 linhas sinteticas como `ativo = false` (nao apagar: `zapp_mensagens`
   guarda o destino das tentativas anteriores).
2. Inserir o cadastro real do DP com `dp_colaborador_id` preenchido — e o id que
   o Zapp usa para resolver o destinatario individual.
3. Conferir `telefone_e164` contra o cadastro do DP antes de religar o job.
4. So depois aplicar `20261219160300` no Zapp e republicar
   `external-send-message`.

Ate o passo 3, o aviso continua saindo apenas por grupo.
