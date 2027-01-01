# Nada se perde — como adotar

Modelo generico de **exclusao logica com trilha**. Nada some do banco: toda exclusao vira
linha em `registros_excluidos`, com o conteudo, quem apagou, quando e em que lote; e da para
voltar. Serve para qualquer sistema Promo.

Fonte: `Task_Gifts_V2/supabase/migrations/20261301100000_exclusao_logica_com_trilha.sql`,
generalizado e provado nos tres sistemas.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `modelo.sql` | cria tudo. Roda quantas vezes quiser (idempotente). Nao apaga nada. |
| `teste.sql` | 39 provas. Termina com `total\|passou\|falhou`. **Falhou > 0 = nao adote.** |
| `volta.sql` | desliga o modelo. **Preserva** `registros_excluidos` e o historico. |

## Passo a passo para adotar num sistema

1. **Ensaie primeiro, sempre.** Nunca aplique em producao antes de ensaiar:

   ```bash
   export PATH="$HOME/.local/bin:$PATH"
   bash ~/projetos/_docs/ECOSSISTEMA-COORDENACAO/PROTECOES/copia-de-ensaio/banco-de-ensaio.sh <Repo> ensaio-<sistema>
   ```

   Devolve `URL=` e `URL_ADMIN=`. O banco nasce com a **estrutura real** do sistema
   (tabelas, funcoes, regras, permissoes, donos), sem dados.

2. **Aplique o modelo e rode as provas:**

   ```bash
   psql "$URL_ADMIN" -X -v ON_ERROR_STOP=1 -f modelo.sql
   psql "$URL_ADMIN" -X -v ON_ERROR_STOP=1 -f teste.sql | tail -5
   ```

   Precisa terminar em `39|39|0`. Se falhar, **nao siga** — mande o nome da prova que falhou.

3. **Ensaie a volta:**

   ```bash
   psql "$URL_ADMIN" -X -v ON_ERROR_STOP=1 -f volta.sql
   ```

   Confira que as funcoes/gatilhos sumiram e que `registros_excluidos` continua la.

4. **Aplique de novo** (`modelo.sql` + `teste.sql`) para provar que reaplicar nao quebra nada.
   Depois apague o banco de ensaio: `pg-descartavel apagar ensaio-<sistema>`.

5. **Em producao, so pelo fluxo do repositorio:** copie o conteudo de `modelo.sql` para
   `supabase/migrations/<timestamp>_exclusao_logica_com_trilha.sql` do sistema, abra PR e
   siga a liberacao do coordenador. Nunca cole direto no banco de producao.

6. **Depois de aplicado, leia em producao** (leitura e permitida):

   ```sql
   select (nada_se_perde_listas()) as listas;
   select to_regclass('public.registros_excluidos');
   ```

## O que precisa (todas atendidas pelo modelo)

- **Aplica sozinha em todas as tabelas de `public`.** `aplicar_trilha_exclusao()` percorre
  `pg_class`/`pg_namespace` e cobre tudo de `public`. Uma chamada e pronto.
- **Lista de excecoes tecnicas.** Os nomes ficam em funcao (`nada_se_perde_listas()`),
  nao espalhados pelo codigo. O modelo ja ignora o proprio `registros_excluidos`, as tabelas
  de prova (`nada_se_perde_prova*`) e os esquemas fora de `public`.
- **Esconde senha e chave.** Coluna de credencial **nao vai para a trilha**: a linha fica com
  `sem_conteudo = true`, guardando so o `id` e o usuario. A deteccao e dupla: lista de nomes
  (`credencial|credential|senha|password|secret|api_key|access_token|refresh_token|private_key|token`)
  **e** regex no nome da tabela/coluna — porque o gatilho de evento nao sabe o que e credencial
  numa tabela que acabou de nascer.
- **Convive com gatilho que ja existe.** Nao substitui nem desliga gatilho da tabela: o
  modelo adiciona o dele e o original continua disparando (provado).
- **Repete sem duplicar.** Rodar `modelo.sql` de novo reaproveita o que ja existe e faz
  `DROP TRIGGER IF EXISTS` dos quatro gatilhos antes de recriar — mesmo se so um dos quatro
  tiver sido apagado. Nao cria linha repetida na trilha.
- **Tabela nova ja nasce coberta.** Um gatilho de evento (`ddl_command_end`) aplica a trilha
  em qualquer `CREATE TABLE` novo em `public`.
- **Tela de restaurar (opcional).** `listar_registros_excluidos(p_tabela, p_antes_de, p_limite)`
  lista o que saiu (com `restauravel` e `restaurado_em`) e `restaurar_registro_excluido(p_id)`
  devolve o registro **e o que saiu junto com ele na mesma transacao** — as duas chamadas que
  uma tela precisa. Restaurar exige admin (`has_role(uid,'admin')`) ou rodar como
  `service_role`/`postgres`; e recusa credencial (`sem_conteudo`).
  Nao e obrigatorio ter tela: so ligar o modelo ja impede perda.

## Ligar as protecoes mais duras (por sistema)

As duas que mais quebram rotina **nascem desligadas**, porque tela que troca a lista inteira
de itens ou rotina que esvazia tabela de apoio pararia de funcionar. Ligue uma por vez, olhando
o `antes.sql`:

```sql
-- tabela de apoio: esvaziar e rotina -> NAO ligue o TRUNCATE em sistema que faz isso
select public.aplicar_trilha_exclusao(p_barrar_truncate => true);
-- tela que apaga e regrava a lista de itens de uma vez -> NAO ligue o um-por-vez nela
select public.aplicar_trilha_exclusao(p_uma_por_vez => true);
```

Rodar de novo so troca as opcoes: a trilha e o historico nao sao tocados.

## Lista tecnica por padrao de nome

Tabela de descarte rotineiro (fila, cache, metrica, log de apoio) nao precisa de trilha e sai
sozinha pelo **nome**: `rate_limit`, `_cache`, `health`, `metrics`, `telemetry`, `performance`,
`snapshot`, `processing_log`. Depois de aplicar, o `RAISE NOTICE` **mostra** quantas e quais
caíram por nome ? ninguem descobre depois que uma tabela ficou de fora:

```
NOTICE: nada-se-perde: 7 tabela(s) cobertas por padrao de nome: department_war_metrics, ...
```

**Trava de seguranca:** nome com cara de dinheiro, saude ou gente (`pagament`, `payment`,
`financ`, `salari`, `saude`, `funcionario`, `colaborador`, `cliente`, `usuario`, `fatura`,
`saldo`, `transac`, `ledger`, `lancamento`) **nunca** cai no padrao, mesmo que tenha a palavra.
`performance_do_pagamento` continua protegida; ha prova disso no `teste.sql`.

## Como estender as listas sem reescrever a regra

O modelo e compartilhado: nao edite `modelo.sql` no repositorio para adaptar um sistema.
Passe os nomes extras na propria chamada — sao por sistema, sem tocar no arquivo:

```sql
-- tabelas que nao devem gerar trilha neste sistema (log, fila, sessao, cache)
select public.aplicar_trilha_exclusao(
  p_excecoes  => array['sessoes_ativas','fila_envio','cache_resposta'],
  p_segredos  => array['service_role_key','webhook_token']);

-- para simplesmente refazer a cobertura das tabelas que ficaram de fora:
select public.aplicar_trilha_exclusao();
```

Se o sistema **ainda nao aplicou** o modelo, passe as listas direto no `aplicar_trilha_exclusao()`
logo depois do `modelo.sql`. O nome da tabela de credencial precisa casar com o padrao
(`credencial|credential|senha|password|secret|api_key|access_token|refresh_token|private_key|token`)
ou ser passado em `p_segredos`.

## Regras que o modelo garante

| Situacao | O que acontece |
|---|---|
| `DELETE` de 1 linha | vai para a trilha com conteudo, autor, hora e lote |
| `DELETE` pai + filhos (cascata) | todos guardados no **mesmo lote**, marcados `cascata` |
| `DELETE` sem `WHERE` (massa) | **barrado** — nao apaga em massa |
| `TRUNCATE` | **barrado** |
| exclusao em credential/chave | guarda `id` + usuario, `sem_conteudo`, **nao volta** |
| `UPDATE`/`DELETE`/`TRUNCATE` na trilha | **barrado** (a trilha e imutavel) |
| restaurar registro ja restaurado | **barrado** (nao restaura 2x) |
| leitura por PostgREST | RLS ligado + policy que nega tudo: so funcao le |

## Checklist antes de dizer "adotado"

- [ ] `antes.sql` lido (mostra o que ja apaga/esvazia e o que parece segredo) antes de ligar
- [ ] `teste.sql` deu `51|51|0` no banco de ensaio com a estrutura **real** do sistema
- [ ] `volta.sql` rodou e preservou o historico
- [ ] rodou 2x no mesmo banco e continuou `51|51|0` e sem erro
- [ ] banco de ensaio apagado (`pg-descartavel apagar <nome>`)
- [ ] migration no repositorio do sistema (nao colada direto em producao)
- [ ] PR aberta e liberacao do coordenador pedida
- [ ] apos aplicar: `select to_regclass('public.registros_excluidos')` em producao

## Onde ja foi provado

Provado com a **estrutura real** de cada sistema (copiada por leitura), no banco de ensaio:

| Sistema | Tabelas em public | Resultado | Ciclo provado |
|---|---|---|---|
| Singu_V2 | 475 | 39/39 | aplicar -> testar 3x -> desfazer -> reaplicar -> testar |
| Promo_Champions_V2.1 | 446 | 39/39 | aplicar -> testar 2x no mesmo banco |
| Lalamove_V2 | 102 | 39/39 | aplicar -> testar 2x no mesmo banco |
| Task_Gifts_V2 (apos os 5 ajustes) | 253 | **51/51** | aplicar -> testar -> desfazer (0 gatilho, 0 funcao) -> reaplicar -> testar |

No Singu, depois de `volta.sql` + reaplicacao: 481 tabelas cobertas, 0 sem gatilho, e o
historico de exclusoes **preservado** (92 linhas na trilha continuaram la).

## Se algo falhar

O `teste.sql` imprime `nome da prova | FALHOU | motivo`. As causas ja vistas:

- **`function pg_current_xact_id() does not exist` / erro de tipo `xid8`** — use `txid_current()`
  (bigint) na coluna `lote`.
- **`already exists` ao reaplicar** — o filtro de gatilho tem de olhar os **quatro** nomes
  individualmente; nao basta checar um.
- **segredo aparecendo na trilha** — a tabela nasceu depois do `aplicar_trilha_exclusao()`
  e so o gatilho de evento a pegou: a deteccao por regex de nome cobre esse caso.
- **prova de imutabilidade passando sozinha** — a trilha estava vazia; semeie uma linha antes.
