# 17 — Combo do dia pago pelo banco

**Estado:** esperando decisão do dono. Nada aplicado.

## Hoje

A tela anuncia multiplicador por ações no dia, mas `economy_credit` só lê
`user_combos.max_multiplier_reached`, que ninguém no servidor calcula: quem usa o app recebe **1x**.
`20261301100100` fecha a gravação do multiplicador pelo cliente e **mantém esse valor**.

## A decidir

Passar a pagar o combo: 3 ações no dia = 1,5x; 5 ou mais = 2x (teto). O XP das pessoas sobe até o
dobro; no ponto com marco de sequência pode chegar a 3x a base. As conquistas de combo até 2x passam a
ser alcançáveis.

## Se o dono aprovar

1. Copiar `17-combo-pago-pelo-banco.sql` para `supabase/migrations/` com versão nova.
2. Em `src/services/comboService.ts`, tirar de `COMBO_TIERS` as faixas de 2,5x e 3x (o banco para em 2x).
3. Prova: `scripts/db-tests/combo-no-servidor.sql` (a segunda parte aplica este SQL).
