# KPIs de navegação — baseline, metas e regra de decisão

Etapa 190 do `PLANO-200-ETAPAS-UX-NAVEGACAO.md`.

Este documento existe para uma coisa só: **impedir que uma mudança seja declarada
"melhor" sem prova**. Toda mudança de navegação entra com um KPI alvo, um número
de antes e uma janela de medição declarada. Se o número não melhorar, a mudança volta
— não importa quão boa ela pareça.

---

## 1. Estado real medido (06/12/2026)

Medição feita direto no banco de produção (`eidsaqymojyuhprobfpn`), não estimada:

| Fonte | Volume hoje |
| --- | --- |
| `profiles` (usuários cadastrados) | **8** |
| `shop_purchases` (resgates de pontos) | **1** (pendente desde 20/11/2026) |
| `shop_rewards` (prêmios no catálogo) | 12 |
| `session_logs` | 0 |
| `password_reset_requests` | 0 |

**Conclusão honesta: este ambiente não tem massa para baseline estatístico.** Com 8 usuários
e 1 resgate, qualquer percentual é ruído (1 pessoa = 12,5 p.p. na "taxa de conclusão").
Declarar "baseline de 66%" aqui seria invenção.

Pior: as fontes que os KPIs precisam **não existem em produção hoje**:
`VITE_SENTRY_DSN` não está definido no Vercel (`filter_project_envs`, `hiddenProductionEnvCount: 0`),
então os eventos `nav_back`, `route_404` e `vital` são emitidos no client mas **não pousam em
lugar nenhum**; e a tabela `ux_events` (etapa 193) ainda não foi criada.

Isso está corrigido ou endereçado em:

- **#482** — release e environment do Sentry, `.env.example` (aberta: falta o DSN, que é custo do dono).
- **#481** — pesquisa SUS, a única fonte de "usabilidade percebida" que existe hoje.
- **etapa 193** — tabela `ux_events`, que vira a fonte durável dos eventos (aguarda aprovação de migration).

**Portanto o baseline fica em aberto, com prazo e responsável — não fica inventado.**
O protocolo abaixo é o que produz o baseline real.

---

## 2. Definição dos KPIs

Cada KPI diz **fórmula, fonte, perfil e viewport** — sem isso dois números com o mesmo nome
podem medir coisas diferentes.

### K1 — Conclusão do resgate

| | |
| --- | --- |
| **Fórmula** | `shop_purchases com status='approved'` ÷ `shop_purchases totais` no período |
| **Fonte** | tabela `shop_purchases` (`status`, `approval_status`, `created_at`, `processed_at`) |
| **Perfil** | todos os colaboradores |
| **Viewport** | irrelevante (é back-end) |
| **Meta** | **+5 p.p.** sobre o baseline congelado |
| **Guardrail** | nenhuma compra pode ficar pendente por mais tempo que o baseline (tempo mediano de aprovação) |

### K2 — Voltar rápido (retrabalho de navegação)

| | |
| --- | --- |
| **Fórmula** | eventos `nav_back` com `motivo='botao'` ÷ sessões com ≥3 rotas visitadas, por semana |
| **Fonte** | evento `nav_back` (`src/hooks/useNavigationHelpers.ts:29,64` → `track("nav_back")`) |
| **Perfil** | colaboradores autenticados |
| **Viewport** | separado em mobile (<1024 px) e desktop, porque o botão só aparece no mobile |
| **Meta** | **−20%** relativo ao baseline |
| **Guardrail** | conclusão do resgate (K1) não pode cair; nenhum erro de mutation acima do baseline |

### K3 — Rota inexistente (404)

| | |
| --- | --- |
| **Fórmula** | eventos `route_404` ÷ total de eventos de navegação no período |
| **Fonte** | evento `route_404` (`src/pages/NotFound.tsx`) |
| **Perfil** | todos |
| **Meta** | **< 0,5%** |
| **Guardrail** | nenhum link interno deve gerar 404 (se gerar, é bug de menu — não é KPI, é correção) |

### K4 — Erro de mutation

| | |
| --- | --- |
| **Fórmula** | requisições de escrita (insert/update/delete) que terminam em erro ÷ total de escritas |
| **Fonte** | `loggingService.error` com tag de contexto de mutation → `Sentry.captureException` |
| **Perfil** | todos |
| **Meta** | **< 2%** |
| **Guardrail** | nenhuma tela pode mostrar erro genérico ("algo deu errado") sem o erro chegar ao Sentry |

### K5 — INP p75 (responsividade)

| | |
| --- | --- |
| **Fórmula** | percentil 75 de `INP` das rotas medidas |
| **Fonte** | evento `vital` (`src/lib/webVitals.ts`, etapa 185) — meta: 200/500 ms |
| **Perfil** | todos, **separado por rota** |
| **Viewport** | mobile e desktop separados |
| **Meta** | **p75 ≤ 200 ms** |
| **Guardrail** | LCP p75 ≤ 2500 ms e CLS p75 ≤ 0,1 não podem piorar |

### K6 — Usabilidade percebida (SUS)

| | |
| --- | --- |
| **Fórmula** | `sus()` sobre as 10 afirmativas (`src/lib/sus.ts`, etapa 187); média só com **≥5 respostas** por segmento |
| **Fonte** | pesquisa SUS (`pulse_surveys`) |
| **Perfil** | separado por papel (colaborador / gestor / admin) |
| **Meta** | **≥ 68** (média de mercado, Bangor) e **+5 pontos** sobre o trimestre anterior |
| **Guardrail** | se < 5 respostas no segmento, **não se reporta número** — reporta "sem massa" |

---

## 3. Protocolo de baseline (14 dias)

1. **Pré-requisito:** DSN do Sentry ativo (#482) **e** `ux_events` criada (etapa 193). Sem os dois,
   K2/K3/K5 não têm fonte e o baseline não começa.
2. **Congelamento:** durante as 2 semanas de medição **nenhuma outra mudança de navegação entra**.
   Correção de bug entra e é anotada na coluna "eventos" da tabela de acompanhamento.
3. **Coleta:** 14 dias corridos, a partir da primeira segunda-feira após o pré-requisito.
4. **Registro:** cada deploy tem `release` = SHA curto (`VITE_APP_VERSION`). A tabela abaixo é
   preenchida uma vez e versionada — não se edita número depois.

### Por que isso importa (e por que não dá para trapacear)

Sazonalidade distorce: fim de mês de pontos e campanhas mudam o volume de resgate sem nenhuma
mudança de UX. Por isso a comparação é sempre **semana equivalente vs. semana equivalente**
(mesma semana do mês anterior), com os eventos de negócio do período anotados ao lado.

---

## 4. Tabela de acompanhamento

Preencher a partir da coleta. `—` = não medido ainda.

| KPI | Baseline (14 d) | Meta | Semana 1 | Semana 2 | Veredito |
| --- | --- | --- | --- | --- | --- |
| K1 Conclusão do resgate | — | +5 p.p. | — | — | — |
| K2 Voltar rápido (mobile) | — | −20% | — | — | — |
| K2 Voltar rápido (desktop) | — | −20% | — | — | — |
| K3 Rota inexistente | — | < 0,5% | — | — | — |
| K4 Erro de mutation | — | < 2% | — | — | — |
| K5 INP p75 | — | ≤ 200 ms | — | — | — |
| K6 SUS | — | ≥ 68 e +5 | — | — | — |

### Registro de eventos de negócio (para explicar distorção)

| Data | Evento | KPI afetado |
| --- | --- | --- |
| 20/11/2026 | 1ª compra de pontos registrada (pendente) | K1, K4 |

---

## 5. Regra de decisão

Uma mudança é **aprovada** somente se **todas** as condições valerem:

1. O KPI alvo melhorou **na direção da meta** e o efeito **se manteve nas 2 semanas**.
2. **Nenhum guardrail piorou** (K1 para tudo que toca resgate; LCP/CLS para tudo que toca performance).
3. A janela de medição **não teve outra mudança de navegação** (ou, se teve, o efeito é atribuível
   só à mudança sob teste — caso contrário, refaz a medição).
4. O número vem da **fonte declarada aqui** — não de impressão, não de "parece mais rápido".

Efeito na direção contrária, ou efeito que some na semana 2, ou guardrail pior: **a mudança volta**.
Não se mantém código que não paga o próprio custo.

Exemplo de veredito aceitável:
> Conclusão do resgate 66% → 71% em 2 semanas, erro de mutation estável em 0,8%, nenhuma outra
> mudança de navegação no período ⇒ **aprovado**.

Exemplo de veredito que **não** vale:
> "SUS subiu de 66 para 69" com 4 respostas ⇒ **sem massa** (mínimo é 5) ⇒ não conta.

---

## 6. O que falta para este documento sair do papel

| # | Item | Depende de | Onde |
| --- | --- | --- | --- |
| 1 | DSN do Sentry em produção | dono (custo) | #482 |
| 2 | Release = SHA do deploy | item 1 | Build Command do Vercel |
| 3 | `ux_events` (fonte durável) | aprovação de migration (regra 8) | etapa 193 |
| 4 | Coleta de 14 dias | itens 1–3 | este documento, seção 4 |
| 5 | Primeiro SUS trimestral | pesquisa criada e respondida | #481 |

Referências: NN/g Quantitative usability metrics (<https://www.nngroup.com/articles/usability-metrics/>);
Google HEART (<https://research.google/pubs/measuring-the-user-experience-on-the-web/>);
Bangor SUS benchmark (68).
