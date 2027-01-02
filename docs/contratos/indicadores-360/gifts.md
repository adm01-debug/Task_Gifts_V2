# Contrato `indicadores-360` — fonte `gifts`

Sistema dono: **Task_Gifts_V2** (engajamento, tarefas, reconhecimento, trilhas).
É a ficha desta fonte no modelo `_modelo.md` (Promo_360_V1). Decisão do dono: Q70 (23/12/2026).
Etapa: **E338** da fila do sistema.

## Como o Promo 360 chama

Pela função de borda, que é o caminho do coletor:

```
GET https://eidsaqymojyuhprobfpn.supabase.co/functions/v1/indicadores-360
Authorization: Bearer <chave de leitura do Promo 360>
```

A RPC por trás dela também responde direto:

```
POST  https://eidsaqymojyuhprobfpn.supabase.co/rest/v1/rpc/indicadores_360_gifts
apikey: <chave publicável do projeto Gifts>
Authorization: Bearer <chave publicável do projeto Gifts>
Content-Type: application/json

{ "p_chave": "<chave de leitura do Promo 360>" }
```

No Cadastro da Fonte do Promo 360:

| Campo | Valor |
|---|---|
| `cabecalho_da_chave` | `apikey` (a chave própria vai no **corpo**, campo `p_chave`) |
| `prefixo_da_chave` | vazio |
| `cabecalhos_publicos` | `Authorization: Bearer <chave publicável>` |

Observação de transporte: o Supabase do Gifts só responde por RPC a quem apresenta a chave
pública do projeto **e** o token. Por isso a chave de leitura do Promo 360 não viaja em
cabeçalho, e sim no corpo (`p_chave`). O modelo previa cabeçalho para porta própria; esta é
porta atrás de gateway (o caso previsto no §Transporte do `_modelo.md`).

**Chave inválida, desativada ou expirada** → exceção `42501` → o gateway devolve `401`.
O Promo 360 marca a fonte como "credencial recusada" e não insiste com a mesma chave.

## Tabela de indicadores

| Código | Nome no catálogo | Recorte | Janela |
|---|---|---|---|
| `P10.F5.I01` | Tarefas concluídas | total e `pessoa` = chave do DP | mês corrente |
| `P10.F5.I01` | Reconhecimentos dados | `setor` = `reconhecimentos` | mês corrente |
| `P10.F5.I01` | Certificados emitidos | `setor` = `certificacoes` | mês corrente |
| `P10.F5.I01` | Trilhas concluídas | `setor` = `trilhas` | mês corrente |
| `P10.F5.I03` | Tarefas abertas (hoje) | total e `pessoa` = chave do DP | desde a estreia |
| `P10.F5.I03` | Tarefas atrasadas (hoje) | os mesmos, com `etapa` = `atrasadas` | desde a estreia |
| `P10.F5.I04` | Tempo de conclusão (dias) | `setor` = id da missão | desde a estreia |

Regras seguidas do modelo:

- **Sem dado, o item não vai na resposta.** Nunca zero no lugar de "sem dado".
- Só conta o que aconteceu **a partir de `data_de_estreia` = 2027-01-05** (Q51, Q55).
- `n_amostra` = quantos casos sustentam o número (o painel esconde média com amostra pequena).
- `referencia_abrir` = endereço completo em `https://task-gifts-v2.vercel.app` (`/minhas-missoes`, `/feed`, `/trails`).
- `gerado_em` e `sinal_de_vida` no fuso de São Paulo (`-03:00`).
- `pessoa` = `colaborador_vinculo.dp_colaborador_id`. Quem não tem vínculo conta só no total.
- A chave do Promo 360 é cadastrada sem empresa.
- Nenhum dado pessoal além dessa chave: sem nome, e-mail, CPF ou texto de elogio.

## Cadastro da chave

Somente administrador, pela função `indicadores_360_cadastrar_chave(nome, chave, empresa_id, expira_em)`.
A tabela `indicadores_360_chaves` guarda **só o hash sha256**; o valor em claro fica no Vault do
Promo 360. Chave com menos de 32 caracteres é recusada. Repetir o cadastro da mesma chave
reativa em vez de duplicar.

## Estado em produção

A função **existe no repositório** e está ensaiada. A tabela `indicadores_360_chaves` nasce com
a migration; até ela ser aplicada, a porta ainda não responde em produção. Sem chave cadastrada,
a porta **recusa** toda chamada (bom por padrão).