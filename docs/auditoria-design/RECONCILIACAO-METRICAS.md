# Reconciliacao das metricas — 2026-12-23 11:15

Os numeros da auditoria foram medidos em 23/12, antes da #969 entrar. O estado real foi remedido
agora (`main` em `03f00b19`) com o mesmo criterio: `grep -rEo` sobre `src/**/*.ts{,x}`.

## Resultado da execucao do plano

Antes de reconciliar numeros, o que importa mais: **as 150 etapas estao executaveis**.

| Item | Resultado |
|---|---|
| Etapas no `PLANO-150.md` | 150 |
| Referencias `arquivo:linha` unicas | 821 |
| Que apontam para arquivo existente **e** linha dentro do arquivo | **821 (100%)** |
| Problemas | 0 |

Nenhuma etapa fica sem o ponto de aplicacao. A execucao nao trava.

## Metricas que derivaram

| Metrica | No documento | Hoje | Leitura |
|---|---|---|---|
| Usos de tamanho de texto | 3.843 | **3.858** | +15 (0,4%): praticamente estavel |
| Arquivos com tamanho de texto | 494 | **518** | +24 arquivos novos |
| `text-3xl` | 93 | **104** | +11 |
| `text-xl` | 85 | **97** | +12 |
| `text-4xl` ou maior | 42 | **54** | +12 |
| `uppercase` | 308 | **315** | +7 |
| `italic` | 83 | **89** | +6 |
| `font-black` | 331 | **334** | +3 |
| `tracking-widest` | 127 | **128** | +1 |
| `gap-1.5` | 111 | **111** | igual |
| `mt-0.5` | 79 | **83** | +4 |

## Como usar

* **Para executar etapa:** vale o `arquivo:linha` da etapa, nao os numeros do resumo. Os 821 pontos
  continuam validos; a etapa E063 (escala tipografica) e as demais seguem como escritas.
* **Para medir resultado depois:** use a coluna "Hoje" desta tabela como novo ponto de partida. Comparar
  contra os numeros originais inflaria a melhoria, porque o codigo cresceu junto.
* **Se a contagem voltar a crescer:** significa que telas novas estao escolhendo tamanho a mao em vez de
  usar `text-titulo`/`text-metrica` — exatamente o defeito que a E063 existe para corrigir.

## Ponto de atencao para a execucao

A diferenca de 494 para 518 arquivos concentra-se nas telas mais recentes. As etapas que medem "quantos
arquivos usam X" devem ser lidas como piso, nunca como total exato: o codigo muda entre a medicao e a
aplicacao, e isso e normal.

## Nao verificado

Contagem feita por texto (`grep`), nao renderizada. Classes montadas dinamicamente (concatenacao de
string) nao entram na conta — vale para o documento original e para esta reconciliacao.
