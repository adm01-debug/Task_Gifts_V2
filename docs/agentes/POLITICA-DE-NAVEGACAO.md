# Política de navegação e histórico (etapa 35)

Regra única para decidir entre `push` e `replace` no `react-router`. Vale para
qualquer tela nova — o helper mora em
`src/components/sidebar/sidebarNavigation.tsx` (`navegarComoAba`).

| Ação do usuário | Efeito | Por quê |
| --- | --- | --- |
| Trocar de área (barra inferior, lateral, abas do painel admin) | `replace` | A sequência de abas tocadas não vira pilha de Voltar. |
| Tocar na área que já está ativa | não navega; rola ao topo | Evita a sensação de "nada aconteceu" e entradas repetidas (`Material 3 — Navigation bar`). |
| Filtro, aba interna, paginação, módulo (useUrlState / setSearchParams) | `replace` | Mudança de estado da mesma tela não deve ser um destino do Voltar. |
| Abrir um item de lista (detalhe, edição) | `push` (`navigate` normal) | O Voltar precisa voltar ao item escolhido. |
| Login, logout, troca de conta, código de recuperação | `replace` | Voltar nunca deve cair de volta no formulário de login. |
| Criação concluída (rascunho → item criado) | `replace` | O formulário não deve voltar depois de salvo. |

## Como verificar

- `src/test/politicaHistorico.test.ts` cobre o helper (replace, aba ativa, 5 toques sem entrada).
- `src/test/restauracaoRolagem.test.tsx` garante que só o Voltar real (POP) restaura rolagem;
  PUSH/REPLACE abre no topo — por isso trocar de aba com `replace` não "reabre rolado".
