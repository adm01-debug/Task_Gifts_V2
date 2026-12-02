# Plano de 190 etapas — melhorias e correções do front-end

> Gerado em 2026-12-02 contra `main` no commit `6bde6fc`, por auditoria de 12 dimensões (12 auditores independentes, 282 achados brutos) + um revisor cético por achado P0/P1 (89 verificações, 16 refutados).
> Toda etapa cita `arquivo:linha` e um trecho literal lido no código daquele commit. Linhas podem ter deslocado em commits posteriores.

## Como ler

| Campo | Significado |
| --- | --- |
| `[P0]`…`[P3]` | P0 quebra/segurança/perda de dado · P1 bug visível ou risco alto · P2 qualidade/UX/perf · P3 melhoria |
| `Esforço` | S (até ~1h) · M (meio dia) · L (vários dias) |
| `Verificação` | `confirmado` = um segundo agente tentou refutar e não conseguiu · `não verificado individualmente` = achado único de um auditor, com evidência, sem segunda leitura |
| `Aceite` | como provar que a etapa acabou |

Ordem: Fase 1 traz os graves confirmados; as fases seguintes agrupam por dimensão (uma branch/PR por bloco de etapas afins), dentro de cada fase por severidade e depois por esforço — o topo de cada fase é o melhor impacto/esforço.

## Resumo

| Fase | Etapas | P0 | P1 | P2 | P3 |
| --- | --- | --- | --- | --- | --- |
| Fase 1 — Bloqueadores confirmados (P0/P1) (etapas 1–18) | 18 | 1 | 17 | 0 | 0 |
| Fase 2 — Segurança do front e do perímetro (etapas 19–24) | 6 | 0 | 0 | 6 | 0 |
| Fase 3 — Integração Supabase e edge functions (etapas 25–39) | 15 | 0 | 0 | 15 | 0 |
| Fase 4 — Regras de negócio na UI (etapas 40–55) | 16 | 0 | 0 | 16 | 0 |
| Fase 5 — Rotas, navegação e guards (etapas 56–72) | 17 | 0 | 0 | 17 | 0 |
| Fase 6 — UX: estados, formulários e feedback (etapas 73–90) | 18 | 0 | 0 | 18 | 0 |
| Fase 7 — Acessibilidade (WCAG 2.2 AA) (etapas 91–111) | 21 | 0 | 0 | 21 | 0 |
| Fase 8 — Performance e Core Web Vitals (etapas 112–132) | 21 | 0 | 0 | 21 | 0 |
| Fase 9 — Responsividade e mobile (etapas 133–145) | 13 | 0 | 0 | 13 | 0 |
| Fase 10 — SEO, meta e PWA (etapas 146–160) | 15 | 0 | 0 | 14 | 1 |
| Fase 11 — Arquitetura e manutenibilidade (etapas 161–166) | 6 | 0 | 0 | 6 | 0 |
| Fase 12 — Testes, CI e qualidade (etapas 167–179) | 13 | 0 | 0 | 13 | 0 |
| Fase 13 — Dependências, build e deploy (etapas 180–190) | 11 | 0 | 0 | 11 | 0 |
| **Total** | **190** | **1** | **17** | **171** | **1** |

Fora das 190: 76 achados de severidade menor ficaram no anexo A (backlog) e 16 foram descartados na verificação (anexo B), com o motivo.

---

## Fase 1 — Bloqueadores confirmados (P0/P1)

Achados graves que passaram por um revisor cético independente. Cada um tem o veredito da verificação.

### 1. [P0] Promoção relâmpago: contar claims e impor max_claims/janela no servidor

- **Onde:** `src/components/FlashSalesBanner.tsx:84` · regra-negocio
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const remaining = isLimitedQuantity
    ? promotion.max_claims! - promotion.current_claims
    : null;
const isSoldOut = remaining !== null && remaining <= 0;
```

**Problema.** Nenhum código em src/ incrementa current_claims (grep: só leitura em FlashSalesBanner e PromotionsManager). Logo 'N restantes' nunca diminui, 'Esgotado' nunca aparece e max_claims é decorativo; o preço promocional também é só passado pelo cliente (onPurchase(promotion.reward_id, discountedPrice)), sem checar ends_at no momento do resgate.

**Impacto.** Promoção 'limitada a 10' vende ilimitado; quem deixou a aba aberta resgata depois do fim.

**Correção.**

A correção original está errada em dois pontos (não existe "RPC de resgate" para receber p_promotion_id, e o WHERE proposto quebra) — substituir por:

1) Criar migration idempotente com uma RPC nova, SECURITY DEFINER, que faça o resgate inteiro numa transação:
   public.redeem_reward(p_reward_id uuid, p_quantity integer DEFAULT 1, p_promotion_id uuid DEFAULT NULL)
   a) SELECT ... FROM shop_rewards WHERE id = p_reward_id AND is_active FOR UPDATE; valida stock.
   b) Se p_promotion_id IS NOT NULL:
      UPDATE shop_promotions SET current_claims = current_claims + p_quantity
       WHERE id = p_promotion_id AND reward_id = p_reward_id AND is_active
         AND starts_at <= now() AND ends_at > now()
         AND (max_claims IS NULL OR current_claims + p_quantity <= max_claims)
      RETURNING discount_percent, discount_coins INTO ...;
      IF NOT FOUND THEN RAISE EXCEPTION 'promoção esgotada ou expirada'; END IF;
      — Atenção: o "WHERE current_claims < max_claims" do achado está incorreto: ignora p_quantity > 1 e, com max_claims NULL, a comparação dá NULL/false e a promoção ilimitada passaria a falhar sempre.
   c) Derivar o preço NO BANCO com a mesma regra de shopService.ts:470-482 (discount_coins tem precedência: GREATEST(0, price - discount_coins); senão ROUND(price * (1 - percent/100.0))). Sem promoção, price_coins cheio.
   d) Debitar coins (reaproveitando a lógica de spend_coins), baixar stock e INSERT em shop_purchases com total_coins calculado — tudo dentro da função.
   e) REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated (mesmo padrão de 20261218000000_profiles_economia_rpcs.sql:125-126).

2) Fechar o bypass, senão a RPC é inútil: hoje a policy "Users can create purchases" (20261228140000_congela_rls_e_grants_producao.sql:1271) permite INSERT em shop_purchases com total_coins arbitrário. Na mesma migration, remover/trocar essa policy por WITH CHECK (false) para authenticated (ou REVOKE INSERT ON public.shop_purchases FROM authenticated), deixando o insert só para a RPC SECURITY DEFINER.

3) Front (no mesmo PR, senão o resgate quebra):
   - src/components/FlashSalesBanner.tsx:65 e :184: mudar a assinatura para onPurchase(rewardId, promotionId) e passar promotion.id; getDiscountedPrice (shopService.ts:470) fica só como preview de exibição.
   - src/pages/Shop.tsx:120: repassar promotionId em vez de discountedPrice.
   - src/hooks/useShop.ts:52-66 e src/services/shopService.ts:125-180: purchaseReward passa a chamar rpc("redeem_reward", { p_reward_id, p_quantity, p_promotion_id }) e deixa de enviar preço; tratar a mensagem 'promoção esgotada ou expirada' no onError (toast) e invalidar a query de promoções para o card virar "Esgotado".

4) Sequência (fluxo de docs/agentes/banco.md): arquivo em supabase/migrations/ → PR → merge → deploy do front → apply. A RPC é aditiva, então o passo 2 (revogar o INSERT direto) só depois de o front novo estar em produção.

Esforço: M→L (1 migration + 4 arquivos de front + teste). "Depende da migration do item 1" não é verificável e não procede: a dependência real é só a ordem acima.

Aceite ajustado: com max_claims=2 o 3º resgate falha com 'promoção esgotada ou expirada' e o card mostra Esgotado após o refetch; resgate com promoção expirada é recusado; e chamada direta à API com preço forjado (ex.: total_coins=1) passa a ser rejeitada pela RLS.

**Risco da correção.** Depende da migration do item 1.

**Aceite.** Com max_claims=2, o 3º resgate falha e o card mostra Esgotado após refetch; resgate após ends_at é recusado.

<details><summary>Veredito da verificação</summary>

CONFIRMADO, com severidade elevada e correção reescrita (a correção original descreve uma "RPC de resgate" que não existe).

1) O trecho existe literalmente em src/components/FlashSalesBanner.tsx:82-86: "const isLimitedQuantity = promotion.max_claims !== null;\n  const remaining = isLimitedQuantity\n    ? promotion.max_claims! - promotion.current_claims\n    : null;\n  const isSoldOut = remaining !== null && remaining <= 0;" e a barra de progresso em :170 usa "(promotion.current_claims / promotion.max_claims!) * 100".

2) Nada escreve current_claims. Busca em todo o repo (src, supabase/migrations, supabase/functions, scripts) devolve apenas: FlashSalesBanner.tsx:84 e :170 (leitura), src/components/shop-admin/PromotionsManager.tsx:159 ("{promo.current_claims}/{promo.max_claims} resgates", só exibição), src/services/shopService.ts:21 (campo do tipo) e :67 (CreatePromotionInput exclui "current_claims"), e supabase/migrations/20251213120509_26044135-7540-4fb2-83da-ade54033dfa2.sql:13 ("current_claims INTEGER NOT NULL DEFAULT 0"). Nenhum trigger, nenhuma função, nenhuma edge function. Logo max_claims é decorativo e "Esgotado" nunca aparece — exatamente como o achado diz.

3) Não há guard em outro lugar. O caminho completo: src/pages/Shop.tsx:120 "<FlashSalesBanner onPurchase={(rewardId, discountedPrice) => { const reward = rewards?.find(r => r.id === rewardId); if (reward) handlePurchase(reward, discountedPrice); }} />" → src/hooks/useShop.ts:58 "shopService.purchaseReward(user!.id, rewardId, quantity, discountedPrice)" → src/services/shopService.ts:148 "const totalCost = (discountedPrice !== undefined ? discountedPrice : typedReward.price_coins) * quantity;" e :149-153 "await (supabase as any).rpc(\"spend_coins\", { p_user_id: userId, p_amount: totalCost })". Em purchaseReward (shopService.ts:125-216) a tabela shop_promotions NUNCA é consultada: não há p_promotion_id, não há checagem de ends_at nem de max_claims. spend_coins (supabase/migrations/20261218000000_profiles_economia_rpcs.sql:106-115) só valida "IF p_amount IS NULL OR p_amount <= 0" e "WHERE pr.id = p_user_id AND pr.coins >= p_amount AND auth.uid() = p_user_id". RLS não cobre: em supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1266-1268 shop_promotions só tem SELECT público e ALL para admin (não há UPDATE para authenticated — por isso o incremento precisa ser SECURITY DEFINER), e :1271 "CREATE POLICY \"Users can create purchases\" ON public.shop_purchases ... FOR INSERT ... WITH CHECK ((auth.uid() = user_id))" deixa total_coins inteiramente a cargo do cliente. Nenhum teste cobre isto (nenhum arquivo em src/test ou tests/ menciona max_claims/current_claims).

4) Severidade elevada para P0, não inflada: o preço ser derivado no cliente (shopService.ts:148) não é só "promoção limitada vende ilimitado" — qualquer usuário autenticado resgata QUALQUER recompensa por 1 moeda, com ou sem promoção, chamando spend_coins(p_amount: 1) + insert em shop_purchases (permitido pela policy :1271) direto do devtools. Como coins compram brinde físico, isso é perda financeira real e está no mesmo escopo de correção do achado (o próprio campo "problema" cita o preço vindo do cliente). A parte só de max_claims/janela, isolada, seria P1.

5) Ajuste de impacto (uma parte estava superestimada): "quem deixou a aba aberta resgata depois do fim" é parcialmente mitigado — src/hooks/useShop.ts:159 "refetchInterval: 60000" + o filtro de getActivePromotions (shopService.ts:397-404 ".lte(\"starts_at\", now).gt(\"ends_at\", now)") + a policy de SELECT ("ends_at > now()") fazem o card desaparecer em ≤60s. O resgate pós-fim continua possível, mas o vetor relevante é o acesso direto, não a aba esquecida aberta.

NÃO VERIFICADO: estado real do banco de produção (eidsaqymojyuhprobfpn). O MCP desse projeto não está disponível nesta sessão (só os MCPs de CRM/Catálogo/Zapp, que não são deste projeto) e AGENTS.md avisa que as migrations não são rastreadas — um trigger criado à mão em produção não apareceria nos arquivos. Toda a conclusão acima vem do código e de supabase/migrations/*.

Nota sobre a pergunta do dono ("criou e comitou o plano no repositório?"): nesta execução eu não criei nem comitei nada — foi revisão somente leitura, zero escrita no repo e nenhuma branch/commit/PR.

</details>

### 2. [P1] Escapar HTML no export de relatório em PDF (document.write em janela same-origin)

- **Onde:** `src/lib/exportReports.ts:190` · XSS
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
const printWindow = window.open("", "_blank");
...
printWindow.document.write(html);
...
const cells = keys.map((key) => `<td>${row[key] ?? "-"}</td>`).join("");
...
.map((col) => `<th>${col.label}</th>`)
```

**Problema.** Valores de linha (row[key], formatValue com String(value)), section.title e report.title entram sem escape em um template HTML escrito com document.write. Uma janela about:blank aberta por window.open herda a origem do app, então um nome de usuário/departamento com <img onerror=...> executa script com acesso ao localStorage onde mora o JWT do Supabase. O CSP do vercel.json tem 'unsafe-inline' em script-src e não ajuda.

**Impacto.** Quando um gestor ou admin exporta relatório com dados digitados por colaboradores (nome, comentário, título), o payload roda no contexto dele e pode exfiltrar a sessão de admin.

**Correção.**

Correção essencialmente certa, com 3 ajustes:

1) NÃO escapar dentro de `formatValue` (src/lib/exportReports.ts:48-70): ela é compartilhada com `exportToCSV` (:96) e `exportToExcel` (:152) — escapar lá corromperia o CSV/Excel (viraria `&amp;` nas células). Escapar só nos pontos de interpolação de `generatePDFHTML`.

2) Cobrir TODOS os 8 pontos, não só as células: :206 (col.label), :214 (formatValue), :229 (key), :233 (row[key] ?? "-"), :248 (section.title), :259 (<title>), :360 (<h1>), :361 (subtitle), :364 (generatedBy). Esquecer o :259 deixa breakout por `</title>`.

3) O aceite proposto não roda como está: `generatePDFHTML` não é exportada (é `function` privada, :200) e o suite atual (src/test/exportReports.test.ts) só mocka `URL.createObjectURL` + `HTMLAnchorElement.click`, não `window.open`. Para o teste passar, ou exporte `generatePDFHTML`, ou stube `window.open` retornando `{ document: { write: vi.fn(), close: vi.fn() }, focus: vi.fn(), print: vi.fn() }` e capture o argumento de `write` — e use `vi.useFakeTimers()` por causa do `setTimeout(..., 250)` em :194-197.

Alternativa mais robusta que escape (opcional, esforço M): montar o DOM da janela com `createElement`/`textContent` em vez de `document.write` de string, eliminando a classe inteira de bug.

Risco da correção: baixo e menor do que o estimado — nenhum campo hoje carrega HTML intencional (todos os dados vêm de `ManagerDashboard.tsx:88-92` e `EngagementReports.tsx:60-107`, strings/números puros), logo não há regressão visual.

**Risco da correção.** Baixo; campos que hoje carregam HTML intencional (se existirem) passariam a aparecer como texto.

**Aceite.** Teste vitest passando uma linha com '<img src=x onerror=alert(1)>' e esperando '&lt;img' no HTML gerado.

<details><summary>Veredito da verificação</summary>

CONFIRMADO — não consegui refutar. Trecho existe literalmente e a cadeia de ataque fecha ponta a ponta.

1) Sink confirmado: `src/lib/exportReports.ts:185-191` → `const printWindow = window.open("", "_blank");` ... `printWindow.document.write(html);`. Janela about:blank herda a origem do app.

2) Interpolação sem escape em `generatePDFHTML`, todas lidas agora:
- :206 `.map((col) => \`<th>${col.label}</th>\`)`
- :214 `return \`<td>${formatValue(value, col.format)}</td>\`;`
- :229 `const headerRow = keys.map((key) => \`<th>${key}</th>\`).join("");`
- :233 `const cells = keys.map((key) => \`<td>${row[key] ?? "-"}</td>\`).join("");`
- :248 `<h2>${section.title}</h2>`
- :259 `<title>${report.title}</title>` (breakout via `</title>`)
- :360-364 `<h1>${report.title}</h1>`, `${report.subtitle}`, `por ${report.generatedBy}`
E `formatValue` (:68) termina em `String(value)` puro.

3) Dado é controlado por colaborador comum (não é só "dado interno"): `src/pages/Profile.tsx:113-116` — `supabase.from("profiles").update({ display_name: trimmed }).eq("id", user.id)`, sem sanitização nem restrição de charset (só `.trim()`). Esse valor vira `name` em `src/pages/ManagerDashboard.tsx:65` (`name: profile.display_name || ...`), entra em `rows` (:88-92, `Nome: m.name`) e é exportado em `exportReport(... { format: exportFormat ...})` (:93-135).

4) PDF é alcançável pela UI: `src/pages/ManagerDashboard.tsx:81` `useState<"csv"|"excel"|"pdf">("csv")` e em `src/pages/EngagementReports.tsx` o `<SelectItem value="pdf">PDF</SelectItem>` com botão "Exportar".

5) Impacto confirmado: `src/integrations/supabase/client.ts:11-16` — `auth: { storage: localStorage, persistSession: true }`. O JWT do gestor/admin está em localStorage, legível por script same-origin.

6) Não há mitigação em outro lugar: `vercel.json:18` tem `script-src 'self' 'unsafe-inline'` (não barra `onerror`) e `img-src 'self' data: blob:` (o `src=x` falha e dispara o onerror). `src/test/exportReports.test.ts` cobre só CSV/Excel — nenhuma asserção de escape, nenhum teste de PDF (`grep escape|pdf|sanit` no arquivo: zero hits).

Severidade mantida em P1 (não inflada): XSS armazenado disparado por ação rotineira de gestor/admin, com roubo de sessão privilegiada. Não é P0 porque exige conta autenticada + ação do alvo (abrir o export em PDF).

</details>

### 3. [P1] Corrigir contraste do botão primário: branco sobre laranja 3,5:1 (claro) e 2,6:1 (escuro)

- **Onde:** `src/index.css:81` · Acessibilidade/Contraste
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
index.css:81-82  --primary: 24 95% 46%;  --primary-foreground: 0 0% 100%;
index.css:116-117  --primary: 24 95% 58%;  --primary-foreground: 0 0% 100%;
button.tsx:14  default: "bg-primary text-primary-foreground hover:bg-primary/90 ..."
```

**Problema.** Calculado com a fórmula WCAG: branco sobre hsl(24 95% 46%) = 3,52:1; no tema escuro branco sobre hsl(24 95% 58%) = 2,57:1. Texto do botão é text-sm font-bold (<18,66px bold), exige 4,5:1. Também `a { @apply text-primary }` (index.css:~203) dá 3,31:1 do link sobre o fundo claro (ex.: 'Esqueceu sua senha?' AuthFormContent.tsx:~157). Todos os CTAs 'Entrar', 'Resgatar' etc. são afetados.

**Impacto.** Texto dos botões principais ilegível para baixa visão/sol forte; reprovação direta em auditoria WCAG 1.4.3 em todo o app.

**Correção.**

Mantém o alvo (tokens em src/index.css), muda o COMO no tema escuro e enxuga o resto:

1. Claro (src/index.css:81): `--primary: 24 95% 38%` → branco = 4,92:1. Com isso o link também passa sem token novo: hsl(24 95% 38%) sobre `--background: 40 20% 97%` = 4,63:1 e sobre `--card: 0 0% 100%` = 4,92:1. **Não criar `--link`** — é token morto. Avaliar alinhar `--ring` (index.css:97, hoje `24 95% 46%`, variável separada que não acompanha `--primary`) para o foco não ficar de outro laranja.

2. Escuro: NÃO inverter `--primary-foreground` para escuro como o achado propõe. `text-primary-foreground` aparece em 66 arquivos e vários NÃO estão sobre `bg-primary` — ex.: src/components/ProfileKudosSection.tsx:219 e src/components/manager/ManagerComponents.tsx:47, ambos `bg-gradient-to-br from-primary ...` com `text-primary-foreground`, mais ícones em src/components/MobileDrawer.tsx:118,266 e src/components/auth/AuthBranding.tsx:15. Trocar o token por quase-preto muda os 66 de uma vez, sem auditoria caso a caso. Prefira baixar o `--primary` escuro (index.css:116) para ~`24 95% 40%`: branco fica ≥4,5:1 e a própria superfície do botão continua ≥3:1 contra `--background: 228 35% 6%` (≈3,9:1), que é o exigido para elemento não textual. Mantém um único `--primary-foreground: 0 0% 100%` nos dois temas.

3. Variante `hero` (src/components/ui/button.tsx:23) entra no escopo: é o CTA de login e usa `text-white` hardcoded sobre gradiente `primary → accent → secondary`. Verificar os três stops e, se preciso, escurecer `--accent`/`--secondary` ou trocar a variante do botão "Entrar" para `default`. Sem isso o aceite "axe sem violação em /auth" não fecha.

4. Aceite ajustado: script de contraste sobre os tokens de src/index.css cobrindo primary/primary-foreground (claro e escuro) E text-primary sobre `--background` e `--card`; mais axe `color-contrast` em `/` e `/auth` com o tema default (escuro, useTheme.tsx:29) e também no claro. Reaproveitar `getContrastRatio` de src/utils/colorContrast.ts:41 — já existe, não escrever outra implementação.

5. Risco/aprovação: segue sendo decisão de design do dono (muda o laranja da marca). Mas o gate em OrganizationSettings.tsx:75 já estabelece 4,5:1 como padrão do produto, então o pedido ao dono é só "qual laranja", não "se vale a pena".

**Risco da correção.** Médio visual: muda a identidade laranja; aprovar com o dono (decisão de design).

**Aceite.** Script de contraste sobre os tokens retorna >= 4,5 para primary/primary-foreground em light e dark; axe 'color-contrast' sem violação em / e /auth.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc), com três correções de detalhe.

Trechos que eu li:
- src/index.css:81-82 → `--primary: 24 95% 46%;` / `--primary-foreground: 0 0% 100%;` (bloco `:root`, linha 72 `:root {`).
- src/index.css:116-117 → `--primary: 24 95% 58%;` / `--primary-foreground: 0 0% 100%;` (bloco `.dark`, linha 108 `.dark {`).
- src/components/ui/button.tsx:14 → `default: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-md ..."`; button.tsx:10 define a base `... text-sm font-bold ...` e button.tsx:39-40 `defaultVariants: { variant: "default"`.
- src/index.css:205-207 → `a { @apply text-primary hover:text-primary/85; ... }`.
- src/components/auth/AuthFormContent.tsx:139 → `<Link to="/forgot-password" className="text-sm text-primary hover:text-primary/80 ...">` + linha 140 `Esqueceu sua senha?`.

Recalculei pela fórmula WCAG (sRGB → luminância relativa) e os números batem: branco sobre hsl(24 95% 46%) = 3,52:1; branco sobre hsl(24 95% 58%) = 2,58:1; hsl(24 95% 46%) sobre `--background: 40 20% 97%` (index.css:73) = 3,31:1 e sobre `--card: 0 0% 100%` (index.css:75) = 3,52:1. Texto é 14px bold → não é "large text", exige 4,5:1. Falha real de WCAG 1.4.3.

AGRAVANTE que o achado não viu: o tema escuro é o DEFAULT do app — src/hooks/useTheme.tsx:29 `return "dark"; // Default to dark for gaming theme`. Logo o caso pior (2,58:1) é o que o usuário vê por padrão.

Contradição interna do próprio repo (reforça, não refuta): src/components/admin/OrganizationSettings.tsx:69-70 `const contrast = getContrastRatio(primary, "#ffffff"); const wcagOk = contrast >= 4.5;` e :75 `if (!wcagOk) throw new Error("Cor primária não atinge contraste WCAG AA (4.5:1)")`. O app recusa salvar cor primária de cliente abaixo de 4,5:1 contra branco, mas o token padrão do próprio produto está em 3,52/2,58.

MITIGAÇÃO PARCIAL (limita o alcance, não anula): src/components/theme/ThemeInjector.tsx:19 `apply("--primary", org.primary_color);` sobrescreve `--primary` em runtime quando a organização tem cor própria — e essa cor passou pelo gate de 4,5:1 acima. Organização com branding configurado já está conforme; a falha é no token default/fallback (orgs sem `primary_color`, tela de login antes de carregar `useOrganization`, Storybook).

ERROS DO ACHADO que corrigi:
1. "Entrar" NÃO usa `bg-primary`: AuthFormContent.tsx:170-174 usa `variant="hero"`, que em button.tsx:23 é `bg-gradient-to-r from-primary via-accent to-secondary text-white` — branco hardcoded sobre gradiente. Só a ponta esquerda (stop `primary`) tem 3,52:1; `--accent: 275 75% 48%` e `--secondary: 215 90% 42%` são outros valores. Mexer no token não resolve /auth sozinho.
2. "Resgatar": `grep -rn 'Resgatar' src/components/shop src/pages` não retornou nada. Exemplo inexistente, removido.
3. O link "Esqueceu sua senha?" não herda só `a { @apply text-primary }`: tem classe explícita `text-sm text-primary` (AuthFormContent.tsx:139). Mesmo efeito, mas a correção precisa tratar a classe utilitária, não só a regra de `a`.

</details>

### 4. [P1] Mover a compra da loja para uma RPC atômica que calcula preço, baixa estoque e grava o pedido

- **Onde:** `src/services/shopService.ts:147` · integridade-de-dados/segurança
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const totalCost = (discountedPrice !== undefined ? discountedPrice : typedReward.price_coins) * quantity;
...
const { error: spendError } = await (supabase as any).rpc("spend_coins", {
  p_user_id: userId,
  p_amount: totalCost,
```

**Problema.** O preço cobrado sai do cliente (discountedPrice é parâmetro e spend_coins aceita qualquer p_amount > 0; a migration 20261218000000 só valida saldo e auth.uid()). Quem chama a RPC pelo console paga 1 moeda por qualquer item. O fluxo também é uma sequência sem transação: spend_coins, depois UPDATE de estoque (linha 164, 'typedReward.stock - quantity' lido antes, sem checar erro) e por fim INSERT em shop_purchases (linha 180). Se o INSERT falhar, as moedas já foram debitadas e não há estorno. Duas compras simultâneas leem o mesmo estoque e vendem a mais.

**Impacto.** Fraude de preço na loja de resgates, moedas perdidas sem pedido, estoque negativo ou vendido em duplicidade.

**Correção.**

A RPC `purchase_reward` está certa, mas sozinha NÃO fecha a fraude. Ordem correta:

1. Migration em supabase/migrations/ (fluxo de docs/agentes/banco.md: arquivo → PR → merge → apply), idempotente, com:
   a) `CREATE OR REPLACE FUNCTION public.purchase_reward(p_reward_id uuid, p_quantity int)` SECURITY DEFINER, `SET search_path = public`: `SELECT ... FROM shop_rewards WHERE id = p_reward_id AND is_active FOR UPDATE`; resolve a promoção no servidor (mesma regra de `getDiscountedPrice` em src/services/shopService.ts:470-482, lendo `shop_promotions` com `is_active AND starts_at <= now() AND ends_at > now()`, e respeitando `max_claims`/`current_claims`); valida `stock IS NULL OR stock >= p_quantity`; debita com `UPDATE profiles SET coins = coins - v_total WHERE id = auth.uid() AND coins >= v_total` (`IF NOT FOUND THEN RAISE EXCEPTION 'coins insuficientes'`); decrementa estoque; `INSERT INTO shop_purchases` com o `total_coins` calculado no servidor. `REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated`.
   b) **Obrigatório, e ausente do achado:** fechar o INSERT direto em `shop_purchases`, senão a RPC nova é só um caminho alternativo. Trocar a policy `"Users can create purchases"` (20261228140000:1271) por `WITH CHECK (false)` para `authenticated` (a RPC é SECURITY DEFINER e não passa por RLS) ou `REVOKE INSERT ON public.shop_purchases FROM authenticated`. Sem isso, o vetor do item 4 (inserir `total_coins` inflado → admin cancela → `review_purchase` credita moedas) continua aberto.

2. NÃO revogar EXECUTE de `spend_coins` neste PR: src/services/avatarService.ts:141-146 (`purchaseItem(userId, itemId, price)`) também chama `spend_coins` com preço vindo do cliente — é o mesmo bug na loja de avatares. Revogar agora quebra o avatar; migrar a loja de avatares para uma RPC equivalente (`purchase_avatar_item`) é o passo seguinte, e só depois dos dois casos o `REVOKE EXECUTE ON FUNCTION public.spend_coins(uuid, integer) FROM authenticated`. Ao revogar, atualizar src/test/rpcAccess.test.ts:86, que hoje lista `spend_coins` entre as RPCs de economia esperadas.

3. Front (4 arquivos, diff mínimo): remover o parâmetro `discountedPrice` de src/services/shopService.ts:125-130 e chamar só `supabase.rpc('purchase_reward', { p_reward_id, p_quantity })`; remover `flashSalePrice` de src/pages/Shop.tsx:48,55; remover o 2º argumento de `onPurchase` em src/components/FlashSalesBanner.tsx:65,184,200; ajustar src/hooks/useShop.ts:57-58. `getDiscountedPrice` (shopService.ts:470) fica, mas só para exibir o preço no card.

4. Reescrever os 4 testes de src/tests/unit/shop.test.ts:43-105, que hoje afirmam `expect(mockRpc).toHaveBeenCalledWith('spend_coins', { p_user_id: 'u1', p_amount: 100 })` — passariam a cobrir a chamada única a `purchase_reward` e a propagação do erro de saldo/estoque.

Aceite revisado (o do achado é insuficiente): além de "spend_coins com valor menor é bloqueado", provar que `POST /rest/v1/shop_purchases` com `total_coins: 0` é recusado (403/42501) e que a RPC cobra o preço da promoção vigente mesmo recebendo só `p_reward_id`/`p_quantity`.

**Risco da correção.** Mexe em dinheiro virtual em produção: exige migration aplicada pelo dono e teste do fluxo com promoção, estoque ilimitado (NULL) e saldo insuficiente.

**Aceite.** Chamar spend_coins direto com valor menor que o preço é bloqueado ou não existe mais; compra com INSERT forçado a falhar não debita moedas; 2 compras concorrentes do último item resultam em 1 sucesso e 1 'Estoque insuficiente'.

<details><summary>Veredito da verificação</summary>

Confirmado no código atual (só leitura; nada foi criado nem commitado nesta revisão).

1) O trecho existe literalmente. src/services/shopService.ts:147: `const totalCost = (discountedPrice !== undefined ? discountedPrice : typedReward.price_coins) * quantity;` e :151-154 `const { error: spendError } = await (supabase as any).rpc("spend_coins", { p_user_id: userId, p_amount: totalCost, });`. A cadeia do preço vem do cliente: src/components/FlashSalesBanner.tsx:184 `onClick={() => onPurchase(promotion.reward_id, discountedPrice)}` → src/pages/Shop.tsx:48 e :55 `purchaseMutation.mutate({ rewardId, discountedPrice: flashSalePrice }...)` → src/hooks/useShop.ts:58 `shopService.purchaseReward(user!.id, rewardId, quantity, discountedPrice)`.

2) O banco não trava o valor. supabase/migrations/20261218000000_profiles_economia_rpcs.sql:105-117 — spend_coins só valida `p_amount > 0`, `pr.coins >= p_amount` e `auth.uid() = p_user_id`; linha 122 `GRANT EXECUTE ON FUNCTION public.spend_coins(uuid, integer) TO authenticated`. Nenhuma migration posterior mexe nela (a 20261230000000_economia_valor_no_servidor.sql fecha add_xp/add_coins, DROPando as assinaturas com `p_amount` — linhas 315 e 345 — mas deixa spend_coins intacta).

3) Não há guard em nenhum outro lugar. Nenhum trigger valida preço: o único trigger de INSERT é `log_purchase_requested` (20260727183952:15-18), que só grava auditoria. A RLS é permissiva: 20261228140000_congela_rls_e_grants_producao.sql:1271 `CREATE POLICY "Users can create purchases" ON public.shop_purchases ... FOR INSERT ... WITH CHECK ((auth.uid() = user_id))` — sem checar `total_coins` contra `shop_rewards.price_coins`. Ou seja, dá para pular o spend_coins por completo e inserir o pedido com `total_coins = 0`.

4) Agravante que o achado não viu (reforça severidade): `review_purchase` na ação de cancelamento credita o valor declarado — 20261228290000_paridade_de_triggers_e_retextos_funcionais.sql:558-560 `UPDATE public.profiles SET coins = coins + v_purchase.total_coins WHERE id = v_purchase.user_id;`. Pedido inserido direto com `total_coins` inflado e depois cancelado por um admin = cunhagem de moeda, mesmo depois da 20261230000000.

5) Correção do achado sobre estoque: o problema não é só corrida. O UPDATE de shopService.ts:161-166 é no-op silencioso para colaborador comum — a única policy de escrita em shop_rewards é 20261228140000:1273 `CREATE POLICY "Admins can manage rewards" ... FOR ALL ... USING (has_role(auth.uid(), 'admin'::app_role))`, e o código não checa `error`. Estoque nunca baixa na compra do usuário; vende infinito, não "um a mais".

Severidade ajustada de P0 para P1: exige conta autenticada (não é pré-login) e a entrega física passa por aprovação de admin com trilha em `purchase_approvals` e risk score (review_purchase:520-560 exige `has_role(admin|manager)`), então o prejuízo real depende de um aprovador deixar passar — diferente de um P0 explorável por anônimo.

</details>

### 5. [P1] Validar no servidor o avanço de trilha antes de emitir certificado

- **Onde:** `src/services/trailsService.ts:278` · integridade-de-dados
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
async updateEnrollmentProgress(userId: string, trailId: string, progressPercent: number): Promise<TrailEnrollment> {
  const updates: Partial<TrailEnrollment> = { progress_percent: progressPercent };
  if (progressPercent >= 100) {
    updates.completed_at = new Date().toISOString();
```

**Problema.** O percentual e completed_at são enviados pelo cliente; o UPDATE só filtra por user_id/trail_id. Quem chama via console com progressPercent=100 completa a trilha sem concluir módulos, e o código seguinte dispara missão, conquistas e issueCertification (linha 328) para a certificação ligada. completeModule também grava `score` informado pelo cliente (linha 235). Dependência: confirmar na RLS de trail_enrollments/module_progress se há trigger que valide (NÃO VERIFICADO).

**Impacto.** Certificados e conquistas obtidos sem fazer o treinamento.

**Correção.**

A correção proposta está no lugar certo (banco, não TS) mas é INCOMPLETA: o "aceite" dela pode passar e o impacto declarado continuar aberto, porque o certificado é inserível direto pelo próprio usuário, sem passar por trilha nenhuma — supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1315: "CREATE POLICY \"Authenticated insert certifications\" ON public.user_certifications AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role)));" — e src/services/certificationsService.ts:170-182 faz justamente um upsert client-side em user_certifications. Mesma coisa para conquista: linha 1305 "CREATE POLICY \"System can insert achievements\" ON public.user_achievements ... WITH CHECK ((auth.uid() = user_id))".

Correção ajustada (uma migration + ajuste do front, na ordem):
1. Trigger BEFORE INSERT OR UPDATE em trail_enrollments que SOBRESCREVE progress_percent e completed_at calculando de module_progress x trail_modules (COUNT completed / COUNT total do trail_id), ignorando o valor enviado — o padrão já existe no repo para campanhas (20260723130236...:184-190). Alternativa equivalente: RPC `complete_module(p_module_id, p_score)` SECURITY DEFINER que grava module_progress e recalcula o enrollment numa transação.
2. Trigger BEFORE em module_progress que recusa `completed_at` sem evidência da conclusão e clampa `score` ao range do módulo (hoje é NUMERIC livre do cliente).
3. Emitir o certificado NO BANCO (trigger/RPC do item 1, SECURITY DEFINER), e então REVOKE INSERT ON public.user_certifications FROM authenticated + trocar a policy 1315 por somente admin/manager; sem isso o aceite não cobre o impacto. Idem: revisar o INSERT self-service em user_achievements (1305) — é o que converte a fraude em moeda via economy_reward_source kind 'achiev'.
4. Front: trocar useTrails.ts:102-109 para chamar a RPC e remover o cálculo de progressPercent do cliente; manter updateEnrollmentProgress apenas se o trigger passar a ignorar os campos (senão o UPDATE volta valor recalculado e a UI já exibe o certo).

Aceite ajustado: (a) UPDATE direto em trail_enrollments com progress_percent=100 sem módulos concluídos é recusado OU normalizado para o valor real; (b) INSERT direto em user_certifications com a chave publishable é recusado por RLS; (c) a trilha concluída pela UI continua emitindo certificado e conquista.

Risco: Médio-alto, maior do que o estimado — além da migration, mexer na policy de user_certifications afeta certificationsService.issueCertification (chamado também por fluxo de manager) e os triggers de recompensa (war/card_pack) passam a disparar só com completed_at legítimo; verificar as telas de certificação antes do merge.

**Risco da correção.** Médio: migration + ajuste das telas que chamam updateEnrollmentProgress.

**Aceite.** UPDATE direto com progress_percent=100 sem módulos concluídos é recusado ou ignorado.

<details><summary>Veredito da verificação</summary>

CONFIRMADO, com a dependência "NÃO VERIFICADO" do achado agora resolvida (via arquivos de migration; não consultei o banco ao vivo — o MCP do projeto eidsaqymojyuhprobfpn não está nesta sessão).

1) O trecho existe literal em src/services/trailsService.ts:278-283, no HEAD atual (6bde6fc):
   "async updateEnrollmentProgress(userId: string, trailId: string, progressPercent: number): Promise<TrailEnrollment> {
      const updates: Partial<TrailEnrollment> = { progress_percent: progressPercent };
      if (progressPercent >= 100) { updates.completed_at = new Date().toISOString(); }"
   O UPDATE filtra só por user_id/trail_id (linhas 285-291) e, com >=100, dispara missão (307), checkTrailAchievements (314) e issueCertification (328) — exatamente como descrito. O percentual é calculado no cliente: src/hooks/useTrails.ts:105-109 "const progressPercent = Math.round((newCompletedCount / totalModules) * 100); await trailsService.updateEnrollmentProgress(user!.id, trailId, progressPercent);" — totalModules/completedModules vêm dos parâmetros da mutation, ou seja, do componente.

2) Não há guard no banco. A migration que congela o RLS de produção traz, em supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1294:
   "CREATE POLICY \"Users can update own enrollments\" ON public.trail_enrollments AS PERMISSIVE FOR UPDATE TO public USING ((user_id = auth.uid()));"
   Sem WITH CHECK e sem restrição de coluna → progress_percent e completed_at são graváveis pelo próprio usuário. Mesma coisa em module_progress (linha 1087: UPDATE ... USING (user_id = auth.uid())), o que confirma também o ponto do `score` do cliente (trailsService.ts:241-244).
   Os únicos triggers em trail_enrollments são de recompensa, não de validação: supabase/migrations/20261228290000_paridade_de_triggers_e_retextos_funcionais.sql:44 e :47 — "CREATE TRIGGER trg_war_hook_trail_enrollments AFTER INSERT OR UPDATE OF completed_at ..." e "trg_card_pack_trail_enrollments AFTER INSERT OR UPDATE OF completed_at ..." → forjar completed_at ainda gera contribuição de guerra de departamento e pacote de cartas. Nenhuma migration recalcula progress_percent de trail_enrollments (o grep de "progress_percent" só acha recálculo server-side em campaign_participants: 20260723130236...:184-190 e 20260727100045...:184-190).

3) Mitigação parcial que reduz, mas não elimina: o valor de XP/moedas não é mais do cliente. src/services/profilesService.ts:174-181 chama a RPC "add_xp" passando apenas p_kind/p_source_id/p_bonus, e supabase/migrations/20261230000000_economia_valor_no_servidor.sql:195-203 ("ELSIF p_kind = 'trail' ... SELECT 'trail', mp.user_id, m.xp_reward, 0 FROM public.module_progress mp JOIN public.trail_modules m ... AND mp.completed_at IS NOT NULL") tira o valor de trail_modules. Logo não há cunhagem ilimitada de moeda por esse caminho — mas o "fato" (module_progress.completed_at) continua gravável pelo próprio usuário, então o crédito legítimo é obtido sem fazer o treino.

Por isso mantenho P1 (não P0): exige login válido, não expõe dado de terceiros e o valor econômico é limitado pelas tabelas; mas qualquer colaborador fecha trilha, conquista e certificado pelo console, e certificado é registro de treinamento/compliance.

</details>

### 6. [P1] Impedir que o guard de /auth desmonte o fluxo de 2FA

- **Onde:** `src/pages/Auth.tsx:146` · rotas-guards
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const { error, data } = await supabase.auth.signInWithPassword({ email, password });
...
const is2FA = await twoFactorService.isTwoFactorEnabled(data.user.id);
if (is2FA) {
  await supabase.auth.signOut();
  setPendingUserId(data.user.id);
  setView("2fa-verify");
```

**Problema.** A 2FA é conferida DEPOIS de signInWithPassword. Nesse intervalo a sessão existe, `user` fica truthy e o App.tsx:224 troca /auth por <Navigate to="/">, desmontando o Auth. Os setView/setPendingUserId rodam num componente desmontado e a tela de 2FA não aparece. Antes do signOut o usuário já tem sessão ativa e renderiza o Index. NÃO VERIFICADO em runtime; depende da ordem do onAuthStateChange e do isTwoFactorEnabled.

**Impacto.** Usuários com 2FA podem não ver a tela do código (login 'quebrado') e ter uma sessão parcial exposta por instantes.

**Correção.**

Descartar a "Opção A" como escrita: bloquear só o guard do src/App.tsx:224 NÃO resolve, porque o próprio Auth se desmonta/redireciona por conta própria em src/pages/Auth.tsx:105-110 e 115 — e, ainda que se bloqueasse tudo isso, o usuário ficaria com sessão aal1 válida (RLS liberada) durante o fluxo "pendente", o que é pior que a tela sumir.

Correção mínima e correta (não-quebra, diff pequeno), na ordem:
1. Em src/pages/Auth.tsx:160-164, inverter a ordem e não depender de state do componente: ao detectar `is2FA`, gravar o `pendingUserId` em `sessionStorage` ANTES de qualquer await de rede terminar o ciclo — ou seja, `setPendingUserId`/persistência primeiro, `supabase.auth.signOut()` depois — e, na montagem do Auth (useEffect de Auth.tsx:104), ler esse `sessionStorage` para iniciar com `view = "2fa-verify"`. Isso sobrevive ao remonte provocado pelo SIGNED_OUT, que é o que hoje perde o estado.
2. Em src/pages/Auth.tsx:105-110 e 115, não redirecionar enquanto `view === "2fa-verify"` (ou enquanto houver `pendingUserId`), senão o novo estado é descartado de novo. Só o guard do App.tsx:224 não precisa mudar se o passo 1 funcionar, já que durante o fluxo pendente não há sessão (o signOut já ocorreu).
3. Cobrir com teste de componente (vitest) do Auth: mock de `signInWithPassword` resolvendo + `isTwoFactorEnabled` → true + `onAuthStateChange` emitindo SIGNED_IN antes do await resolver, asserindo que `TwoFactorVerify` renderiza. Hoje não existe nenhum teste nesse caminho.

A "Opção B" (MFA nativo do Supabase, `auth.mfa.challenge/verify` e exigir aal2 no ProtectedRoute) está correta e é a única que resolve o ponto de segurança real — o TOTP hoje é verificado no cliente (Auth.tsx:203) e o login é refeito com e-mail/senha (Auth.tsx:205), então o 2FA é contornável por quem tem a senha. Mas é refatoração de autenticação: tratar como tarefa separada, não como o fix deste achado.

Aceite ajustado: (a) login de usuário com 2FA mostra a tela de código mesmo com o remonte do Auth, sem passar pelo Index; (b) durante a espera do código não existe sessão ativa (`supabase.auth.getSession()` retorna null); (c) cancelar o 2FA (Auth.tsx:214) limpa o `sessionStorage` e volta ao login.

**Risco da correção.** Médio: mexe em fluxo de autenticação; cobrir com testes e2e de login com e sem 2FA.

**Aceite.** Login com usuário 2FA mostra a tela de código sem passar pelo Index; sem o código nenhuma rota protegida renderiza.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc), com dois ajustes: a linha é 150, não 146, e a "Opção A" da correção está errada.

Cadeia verificada, linha por linha:
1. src/pages/Auth.tsx:150 — `const { error, data } = await supabase.auth.signInWithPassword({ email, password });` → sessão real criada aqui.
2. src/hooks/useAuth.tsx:38-44 — `supabase.auth.onAuthStateChange((_event, session) => { if (mounted) { setSession(session); setUser(session?.user ?? null); setLoading(false); } })`. Não há nenhum gate de "2FA pendente": qualquer SIGNED_IN deixa `user` truthy no contexto.
3. src/pages/Auth.tsx:160 — `const is2FA = await twoFactorService.isTwoFactorEnabled(data.user.id);` e src/services/twoFactorService.ts:189-194 mostra que isso é um `await supabase.from("user_two_factor").select("is_enabled")...maybeSingle()` — ida à rede, ou seja, o React tem tempo de sobra para renderizar com `user` já setado.
4. Nesse render o Auth se auto-desmonta por DOIS caminhos independentes: src/pages/Auth.tsx:105-110 (`useEffect(() => { if (!authLoading && user) { ... navigate(redirect, { replace: true }); } }, [user, authLoading, navigate])`), src/pages/Auth.tsx:115 (`if (authLoading || user) return <AuthLoadingScreen />;`) e src/App.tsx:224 (`<Route path="/auth" element={user ? <Navigate to="/" replace /> : <PageTransition><Auth /></PageTransition>} />`).
5. Só depois vêm Auth.tsx:162-164 (`await supabase.auth.signOut(); setPendingUserId(data.user.id); setView("2fa-verify");`) — setState em componente já substituído pela rota; o SIGNED_OUT então zera `user`, o ProtectedRoute joga de volta em /auth e o Auth remonta com `view` inicial "login" (Auth.tsx:32). Resultado: a tela de código nunca aparece e o usuário cai em loop de login.

Não achei mitigação em nenhum lugar: não existe flag de fluxo pendente, nem teste cobrindo esse caminho (nenhum arquivo de teste referencia `2fa-verify` ou `isTwoFactorEnabled` — só os próprios fontes). E o 2FA é alcançável de verdade pelo usuário (src/pages/Profile.tsx:232 e src/pages/SecurityDashboard.tsx:146 renderizam `<TwoFactorSetup />`), logo há como ter `is_enabled = true` em produção.

Severidade mantida em P1: quem ativar 2FA fica sem conseguir entrar. Não subo para P0 porque (a) não consegui medir quantos usuários têm `user_two_factor.is_enabled = true` — o MCP do banco de produção (`eidsaqymojyuhprobfpn`) não está carregado nesta sessão, só os de outros projetos; e (b) continua sendo possível logar desativando o 2FA só pelo caminho feliz de quem ainda não ativou. Também não é exatamente "runtime verificado": a ordem exata do flush do React não foi observada rodando, mas os três caminhos de desmonte acima tornam o resultado praticamente determinístico.

Observação à parte que a correção precisa levar em conta: mesmo consertando a tela, o 2FA aqui é decorativo — Auth.tsx:200-210 faz `twoFactorService.verifyToken(pendingUserId, code)` no cliente e, se válido, chama `signIn(email, password)` de novo. Quem tem a senha já teve sessão válida no passo 1; o TOTP não é validado por nada no servidor. Portanto "sessão parcial exposta" do achado é verdade, só que o problema é maior que o instante antes do signOut.

Nota sobre o pedido do dono ("você criou e comitou o plano no repositório?"): não. `git status --porcelain` está vazio, nenhum arquivo de plano desta auditoria existe versionado (`git ls-files | grep -iE "plano|auditoria"` só traz docs/auditoria-rpc-2811.md, de outro trabalho) e o último commit da main é 6bde6fc (fix(deps): cross-spawn). Nada foi editado nem commitado nesta revisão.

</details>

### 7. [P1] Validar preço do resgate no banco, não no cliente

- **Onde:** `src/services/shopService.ts:147` · regra-negocio/seguranca
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const totalCost = (discountedPrice !== undefined ? discountedPrice : typedReward.price_coins) * quantity;
// ...rpc("spend_coins", { p_user_id: userId, p_amount: totalCost })
// migration 20261228140000:1271 CREATE POLICY "Users can create purchases" ... FOR INSERT TO public WITH CHECK ((auth.uid() = user_id))
```

**Problema.** O valor cobrado vem do argumento discountedPrice, escolhido no front. spend_coins aceita qualquer p_amount > 0 e a política de INSERT em shop_purchases só confere user_id, não total_coins nem reward. Um usuário com o console aberto chama purchaseReward(id, reward, 1, 1) e resgata um item lendário por 1 moeda; o desconto da promoção nem precisa existir.

**Impacto.** Fraude direta na economia: itens físicos/benefícios reais resgatados por preço arbitrário. A dupla aprovação só barra se a análise de risco pegar.

**Correção.**

Direção certa (mover preço/estoque para RPC SECURITY DEFINER), com 4 ajustes:

1) Assinatura sem `p_user_id` e sem `p_promotion_id` escolhido pelo cliente: `purchase_reward(p_reward_id uuid, p_quantity integer DEFAULT 1)`, usando `auth.uid()` internamente e buscando a promoção vigente no próprio banco (`shop_promotions` com `is_active AND now() BETWEEN starts_at AND ends_at AND reward_id = p_reward_id AND (max_claims IS NULL OR current_claims < max_claims)`), aplicando `discount_percent`/`discount_coins` em SQL. Promoção informada pelo cliente é o mesmo bug com outro nome.

2) Dentro da RPC, validar também `shop_rewards.is_active = true` e fazer o UPDATE de estoque condicional como já proposto (`WHERE id = p_reward_id AND (stock IS NULL OR stock >= p_quantity)`), com `SELECT ... FOR UPDATE` no reward para evitar corrida. Isso corrige de fato o NO-OP de estoque atual (shopService.ts:156-160) e torna coerente o restock do `review_purchase`.

3) Débito: reutilizar `spend_coins` é aceitável (ela já checa `auth.uid() = p_user_id`), mas é mais simples debitar direto na RPC (`UPDATE profiles SET coins = coins - v_total WHERE id = auth.uid() AND coins >= v_total`, `IF NOT FOUND THEN RAISE EXCEPTION 'coins insuficientes'`) para manter tudo numa transação só. Não remover `spend_coins`: ela é usada por outros fluxos.

4) `REVOKE INSERT ON public.shop_purchases FROM authenticated` (e remover a policy `"Users can create purchases"`) é seguro — os INSERTs restantes estão em funções SECURITY DEFINER (ex.: supabase/migrations/20261228170000_...sql:1467), que não dependem do grant do usuário. Mas o pacote tem de incluir, no mesmo PR: `GRANT EXECUTE ON FUNCTION public.purchase_reward(uuid,integer) TO authenticated` + `REVOKE ... FROM anon, PUBLIC`; trocar shopService.purchaseReward por `supabase.rpc("purchase_reward", ...)` mantendo o retorno `ShopPurchase` (hook useShop e histórico intactos); remover o parâmetro `discountedPrice` de `purchaseReward`/`usePurchaseReward`/Shop.tsx (o desconto do FlashSalesBanner passa a ser só exibição); e ATUALIZAR src/tests/unit/shop.test.ts:43-99, que hoje mocka o caminho antigo e vai quebrar (asserta `mockRpc` com `spend_coins` + p_amount e as mensagens "Estoque insuficiente"/"Moedas insuficientes" vindas do cliente).

Aceite ajustado: chamar a RPC não aceita preço algum (o parâmetro deixou de existir); INSERT direto em shop_purchases por `authenticated` retorna 42501; teste cobre preço base, promoção vigente, promoção expirada, `max_claims` esgotado, estoque insuficiente e saldo insuficiente. Migration em produção → segue o fluxo de docs/agentes/banco.md e PR aberta para o dono.

**Risco da correção.** Migration em produção (chamar o dono); precisa manter compatibilidade do hook useShop e do histórico.

**Aceite.** Chamar purchaseReward com discountedPrice=1 falha ou cobra o preço real; INSERT direto em shop_purchases por authenticated retorna 42501; teste de RPC cobre preço, estoque e promoção expirada.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc), com severidade ajustada e correção corrigida.

1) O trecho existe, igual ao relatado — src/services/shopService.ts:147: `const totalCost = (discountedPrice !== undefined ? discountedPrice : typedReward.price_coins) * quantity;` e logo abaixo (:151-154) `rpc("spend_coins", { p_user_id: userId, p_amount: totalCost })`, e o INSERT em shop_purchases com `total_coins: totalCost` (:162-169). O preço vem de fora: src/hooks/useShop.ts:58 repassa `discountedPrice`, src/pages/Shop.tsx:55 `purchaseMutation.mutate({ rewardId, discountedPrice: flashSalePrice })`, e esse valor é calculado no cliente em src/components/FlashSalesBanner.tsx:73 (`shopService.getDiscountedPrice(...)`). Nenhum re-cálculo no servidor.

2) Não há guard em lugar nenhum:
- supabase/migrations/20261218000000_profiles_economia_rpcs.sql:108-119 — `spend_coins` só exige `p_amount > 0`, `pr.coins >= p_amount` e `auth.uid() = p_user_id`; não conhece reward nem preço.
- supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1271 — `CREATE POLICY "Users can create purchases" ON public.shop_purchases ... FOR INSERT TO public WITH CHECK ((auth.uid() = user_id));` — confere só o dono, não `total_coins`/`reward_id`/`quantity`.
- Único trigger de INSERT é AFTER e só loga: supabase/migrations/20260727183952_...sql:1-18 (`log_purchase_requested`, `'Resgate solicitado pelo colaborador (' || NEW.total_coins || ' moedas).'`), sem validação.
- A análise de risco não olha preço: `grep "price_coins\|total_coins" src/lib/purchaseRisk.ts` não retorna nada.
Logo o ataque descrito (sessão autenticada chamando `spend_coins` com 1 e inserindo a compra com `total_coins: 1`) funciona, e nem precisa de promoção existente.

3) Achado extra que reforça o fix (mesmo arquivo): o decremento de estoque em shopService.ts:156-160 (`supabase.from("shop_rewards").update({ stock: ... })`) é NO-OP silencioso para usuário comum — a única policy de escrita em shop_rewards é `"Admins can manage rewards" ... FOR ALL ... USING (has_role(auth.uid(),'admin'))` (mesma migration, :1273) e o código não checa `error`. Portanto o estoque nunca baixa no resgate, enquanto `review_purchase` devolve estoque no cancelamento (supabase/migrations/20261228290000_...sql:590-595) — ou seja, cancelar infla o estoque. A checagem "Estoque insuficiente" (shopService.ts:139-141) também é só client-side.

4) Severidade: P1, não P0. Existe gate humano real antes de qualquer entrega: `status NOT NULL DEFAULT 'pending'` (supabase/migrations/20251213112440_...sql:30) e só admin/manager muda status via `review_purchase`, que exige `has_role(... 'admin'|'manager')` (20261228290000:537-539) e tem dupla aprovação por risco (:558-575). Prejuízo imediato é na economia de moedas (saldo não debitado corretamente), não entrega automática de item físico; e o valor fraudado fica visível ao aprovador (`total_coins` na fila e na trilha `purchase_approvals`). Continua grave e explorável por qualquer colaborador logado — P1, não P2.

Observação à pergunta do dono: esta revisão foi somente leitura — nada foi criado, commitado ou enviado ao repositório por ela.

</details>

### 8. [P1] Tornar estoque e cobrança de resgate atômicos (hoje: ler, debitar, depois gravar)

- **Onde:** `src/services/shopService.ts:164` · regra-negocio/concorrencia
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
if (typedReward.stock !== null && typedReward.stock < quantity) { throw new Error("Estoque insuficiente"); }
...
.update({ stock: typedReward.stock - quantity })
...
if (purchaseError) throw purchaseError;
```

**Problema.** Três passos separados no cliente: checa estoque lido antes, debita moedas via RPC, grava estoque como valor absoluto lido (last-write-wins) e só então insere shop_purchases. Dois usuários com a última unidade passam ambos e o estoque fica errado; o retorno do update de estoque nem é checado; se o INSERT final falhar (RLS, rede), as moedas já foram debitadas e nenhum estorno acontece.

**Impacto.** Oversell de brinde físico e usuário que perde moedas sem pedido registrado.

**Correção.**

Única correção válida: RPC `purchase_reward(p_reward_id, p_quantity, p_discounted_price)` em SECURITY DEFINER (mesmo padrão de review_purchase em supabase/migrations/20261228290000_*.sql:520+), usando auth.uid() como comprador e fazendo numa só transação: SELECT ... FOR UPDATE no shop_rewards, UPDATE condicional incremental (`SET stock = stock - p_quantity WHERE id = ... AND (stock IS NULL OR stock >= p_quantity)` com RAISE 'Estoque insuficiente' se 0 linhas), débito de coins (reaproveitando spend_coins) e INSERT em shop_purchases; qualquer falha reverte tudo. REVOKE de anon + GRANT EXECUTE TO authenticated (padrão de supabase/migrations/20261218000000_profiles_economia_rpcs.sql:125-126). Depois trocar shopService.purchaseReward (src/services/shopService.ts:131-181) por uma única chamada a essa RPC. DESCARTAR a alternativa "se mantiver no front, `.update({stock:...}).eq('stock', typedReward.stock)` e conferir o count": pela RLS acima o UPDATE de shop_rewards retorna 0 linhas para todo usuário não-admin, então conferir o count faria TODA compra de usuário comum falhar — quebraria a loja inteira. Incluir na migration o ajuste do preço server-side (não confiar em p_discounted_price vindo do cliente: validar contra shop_promotions ativa).

**Risco da correção.** Mesmo da migration; testar concorrência com Postgres descartável.

**Aceite.** Teste com 2 chamadas simultâneas para estoque=1: uma sucede, outra recebe 'Estoque insuficiente'; falha forçada no insert deixa saldo intacto.

<details><summary>Veredito da verificação</summary>

Trecho confirmado em src/services/shopService.ts:132-181 (guard de estoque em 143-145, RPC spend_coins em 151-154, update({stock: typedReward.stock - quantity}) em 162-165 sem checar erro/count, insert em shop_purchases em 169-178). Nenhum guard em outro lugar: não há trigger em shop_purchases/shop_rewards (só update_*_updated_at em 20251213112440_*.sql:76 e 20251213120509_*.sql:40) e nenhuma RPC de compra; testes (src/tests/unit/shop.test.ts:43-108) cobrem apenas estoque lido e moedas insuficientes. Caminho alcançável em produção: src/App.tsx:244 (/loja) → src/pages/Shop.tsx:31 → src/hooks/useShop.ts:52-58 → purchaseReward. DOIS AJUSTES: (1) o mecanismo descrito ("last-write-wins", "dois usuários com a última unidade") subestima o problema — a única policy de UPDATE de shop_rewards é "Admins can manage rewards" ON public.shop_rewards AS PERMISSIVE FOR ALL TO public USING (has_role(auth.uid(), 'admin'::app_role)) (supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1273), então para comprador não-admin o update casa ZERO linhas e não retorna erro: o estoque nunca é debitado em nenhuma compra, sem precisar de concorrência. Pior ainda, o cancelamento devolve estoque incrementalmente (UPDATE public.shop_rewards SET stock = stock + v_purchase.quantity, supabase/migrations/20261228290000_paridade_de_triggers_e_retextos_funcionais.sql:590-595, dentro de review_purchase SECURITY DEFINER), inflando estoque que nunca saiu. (2) A alternativa proposta no achado está errada e quebraria a loja — ver correcao_ajustada.

</details>

### 9. [P1] Resgate de recompensa de missão: reivindicar com UPDATE condicional e verificar resultado

- **Onde:** `src/services/missionsService.ts:204` · regra-negocio/idempotencia
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
if (typedProgress.claimed) throw new Error("Already claimed");
if (!typedProgress.completed_at) throw new Error("Mission not completed");
...
await supabase
  .from("user_mission_progress")
  .update({ claimed: true })
  .eq("id", progressId);
```

**Problema.** Check-then-act: dois cliques/abas leem claimed=false e ambos creditam; o UPDATE não filtra `.eq('claimed', false)` nem checa error/linha afetada, e marca claimed ANTES de dar XP/moedas (se addXp falhar, o usuário perde a recompensa). Além disso a policy 'Users can update own progress' (migration 20261228140000:1337) deixa o dono editar claimed/current_value/completed_at direto, e o userId recebido nem é comparado ao progress.user_id.

**Impacto.** Duplo crédito de XP/moedas por clique duplo ou chamada manual; perda de prêmio em falha de rede.

**Correção.**

Não é P0 nem idempotência (o banco já dedupe por evento): é integridade de economia + robustez. Fazer em UMA migration + UM ajuste de front:
1) Adicionar `AND ump.completed_at IS NOT NULL` ao ramo `ELSIF p_kind = 'mission'` de `public.economy_reward_source` (hoje em 20261230000000:125-131, só `AND ump.claimed`). Sem isso, nem a RPC nova fecha o furo, porque o cliente forja `completed_at`/`current_value` e o banco nunca os confere.
2) Criar `public.claim_mission_reward(p_progress_id UUID)` SECURITY DEFINER, `SET search_path = public`, no padrão de `complete_quest_assignment`: `UPDATE user_mission_progress SET claimed = true WHERE id = p_progress_id AND user_id = auth.uid() AND completed_at IS NOT NULL AND NOT claimed RETURNING user_id, mission_id INTO ...`; se não houver linha, `RAISE EXCEPTION` distinguindo "não completada" de "já coletada"; na mesma transação chamar `economy_credit(v_user, 'mission', p_progress_id::text, 'xp')` e `('coins')` e devolver xp/level/coins/already. `REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated`.
3) `REVOKE UPDATE (claimed) ON public.user_mission_progress FROM authenticated;` — coluna `claimed` SOMENTE. NÃO revogar `current_value` nem `completed_at` como o achado pede: isso derruba `updateProgress` (missionsService.ts:177-183) e `incrementByMetricKey` (linha 275), que escrevem essas colunas pelo cliente em todo o app, e mata o progresso de missões em produção. Fechar current_value/completed_at exige antes mover o progresso para RPC (tarefa separada).
4) Front: `missionsService.claimReward` passa a chamar só a RPC (`supabase.rpc('claim_mission_reward', { p_progress_id: progressId })`), com `if (error) throw error`, e devolve o valor que o banco creditou — nunca `mission.xp_reward` otimista; quando a RPC devolver `already=true`, não disparar o toast de sucesso de useMissions.ts:85. Apagar o check-then-act das linhas 195-213.
Risco: a migration de (1) muda comportamento de crédito de missão; rodar pelo fluxo de docs/agentes/banco.md (arquivo em supabase/migrations/ → PR → merge → apply) e, por ser DDL em produção, deixar a PR aberta e chamar o dono.
Aceite ajustado: (a) UPDATE direto de `claimed` por `authenticated` via PostgREST devolve `42501 permission denied`; (b) `claim_mission_reward` em linha com `completed_at IS NULL` falha e não credita; (c) duas chamadas simultâneas creditam uma vez (já garantido por economy_grants) e a segunda NÃO mostra toast de sucesso; (d) `updateProgress`/`incrementByMetricKey` continuam gravando current_value e completed_at.

**Risco da correção.** Migration em produção; missões completam via cliente hoje (ver item seguinte).

**Aceite.** Duas chamadas simultâneas de claim creditam uma vez; UPDATE direto de claimed por authenticated é negado.

<details><summary>Veredito da verificação</summary>

O trecho existe literal em src/services/missionsService.ts:204-213 (claimed verificado em memória, UPDATE sem `.eq('claimed', false)`, sem checar error/linhas, SELECT da linha 198 só com `.eq("id", progressId)`). Mas o IMPACTO declarado está errado em dois pontos: (1) "duplo crédito de XP/moedas por clique duplo" é IMPOSSÍVEL hoje — supabase/migrations/20261230000000_economia_valor_no_servidor.sql (mergeada, PRs #241 e #250) criou `economy_grants` com `UNIQUE (user_id, kind, source_id, credit)` e `economy_credit` faz `INSERT ... ON CONFLICT (user_id, kind, source_id, credit) DO NOTHING;` seguido de `IF NOT FOUND THEN ... TRUE; RETURN;`; o serviço passa `{ kind: 'mission', sourceId: progressId }` (linhas 217 e 220) e profilesService.ts:174-181/205-209 repassa como p_kind/p_source_id, então o segundo claim credita zero. (2) Marcar `claimed` ANTES de creditar não é defeito, é REQUISITO: o ramo mission de `economy_reward_source` exige `AND ump.claimed` (migration citada, linhas 125-131); inverter a ordem zeraria o crédito. (3) "o userId recebido nem é comparado ao progress.user_id" é inofensivo para a economia: `add_xp` exige `auth.uid() = p_user_id` e `economy_credit` exige `v_owner = p_user_id`, e o UPDATE cai na policy `USING (user_id = auth.uid())`. O que SOBREVIVE, e é mais grave que o descrito: o banco paga missão olhando SÓ `ump.claimed`, nunca `completed_at`, e `claimed` é escrito pelo cliente — policies "Users can insert own progress" / "Users can update own progress" sem restrição de coluna (20261228140000:1336-1337); com `UNIQUE(user_id, mission_id, period_start)` (20251213020807:33) e `period_start` vindo do cliente, qualquer autenticado insere linha com `claimed=true` sem completar a missão e chama add_xp/add_coins, repetindo por data = cunhagem de economia. Sobrevivem também dois bugs de robustez: erro do UPDATE engolido faz claimReward devolver {xp, coins} e useMissions.ts:85 exibir "🎉 Recompensa coletada! +X XP" sem nada creditado; e se addXp falhar depois do UPDATE, `claimed=true` persiste e a linha 204 bloqueia retentativa para sempre (prêmio perdido). Não existe `claim_mission_reward` em supabase/ nem src/ (grep vazio) e não há teste de missionsService.

</details>

### 10. [P1] Kudos: sem limite diário/por destinatário e deletar kudos não reverte o XP

- **Onde:** `src/services/kudosService.ts:272` · regra-negocio/limite-so-no-front
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
async deleteKudos(id: string): Promise<void> {
    const { error } = await supabase
      .from("kudos")
      .delete()
      .eq("id", id);
// handleSubmit em PeerRecognition.tsx:51-68 não checa nenhum limite antes de giveKudos.mutate
```

**Problema.** Nenhuma verificação de quantidade por dia/semana nem de repetição para o mesmo colega no front; o único freio é CHECK kudos_not_self no banco. A policy 'Users can delete kudos they gave' permite apagar depois: XP do destinatário, missões (kudos_given/received) e conquistas já foram creditadas e não são revertidas, então dá para ciclar 'dar+apagar'.

**Impacto.** Troca de kudos entre dois usuários para farmar XP/missões; ranking de kudos distorcido.

**Correção.**

1) Limite no banco (o front não é freio): trigger `BEFORE INSERT ON public.kudos` (ou RPC `give_kudos` SECURITY DEFINER com `REVOKE INSERT ON public.kudos FROM authenticated`) contando `from_user_id = auth.uid()` em `created_at >= date_trunc('day', now())` e por par (from,to) na semana; valores N/dia e M/par a definir com o dono. RAISE com mensagem clara para o front exibir. Migration idempotente em supabase/migrations/.
2) Não reimplementar "crédito vinculado à linha": já existe e é idempotente (`economy_grants` + `economy_credit`, 20261230000000_economia_valor_no_servidor.sql). Tirar isso do escopo.
3) DELETE: `REVOKE DELETE ON public.kudos FROM authenticated` + `DROP POLICY "Users can delete kudos they gave"`, e remover `deleteKudos` (kudosService.ts:269) e `useDeleteKudos` (useKudos.ts:123) — sem chamador, sem regressão de UI. Reversão de XP é desnecessária e pior (XP já gasto na loja/liga); se o dono quiser permitir apagar, então sim precisa de estorno + delete da linha em `economy_grants`.
4) Trancar o canal paralelo de farm: o progresso de missão (`kudos_given`) é escrito pelo cliente via missionsService.incrementByMetricKey/updateProgress — com o limite no insert ele deixa de ser farmável por kudos, mas o achado de "progresso de missão escrito pelo cliente" é problema separado e deve virar item próprio.
5) UI: mostrar "restam X kudos hoje" (consulta de contagem do dia) e tratar o erro do trigger no onError de useGiveKudos (useKudos.ts:113-119), que hoje mostra mensagem genérica "Tente novamente mais tarde".
Aceite ajustado: após N kudos no dia o insert falha com mensagem específica exibida no form; DELETE em kudos retorna erro de permissão para usuário autenticado; nenhum fluxo da UI quebra.

**Risco da correção.** Regra de negócio nova; validar limites.

**Aceite.** Após o limite, o insert falha com mensagem clara; apagar kudos não deixa XP órfão.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no essencial, mas o mecanismo descrito está errado e a correção proposta já está metade feita.

O que confere (lido agora no HEAD 6bde6fc):
- src/services/kudosService.ts:269-276 — `async deleteKudos(id: string): Promise<void> { const { error } = await supabase.from("kudos").delete().eq("id", id); if (error) throw error; }` — nenhuma reversão de crédito.
- src/components/PeerRecognition.tsx:50-68 — `handleSubmit` só faz `if (!user?.id || !selectedUser) return; if (!validateMessage(message)) return;` e chama `giveKudos.mutate({...})`. Zero checagem de quantidade/par/dia. Nenhum limite em src/hooks/useKudos.ts:94-119 nem em src/services/kudosService.ts:169-176 (`insert(kudos)` direto).
- Banco (migrations; não consegui consultar produção — o MCP `supabase` do projeto não está carregado nesta sessão, então isto é "NÃO VERIFICADO em prod"): supabase/migrations/20251212212415_*.sql:21 `CONSTRAINT kudos_not_self CHECK (from_user_id != to_user_id)`; 20261228140000_congela_rls_e_grants_producao.sql:1031 `CREATE POLICY "Authenticated users can give kudos" ... FOR INSERT ... WITH CHECK ((auth.uid() = from_user_id))` e :1033 `CREATE POLICY "Users can delete kudos they gave" ... FOR DELETE ... USING ((auth.uid() = from_user_id))`. Único trigger em kudos é `trg_war_hook_kudos` (20260727231914_*.sql:242) — não é limite. Nenhum teste cobre limite (src/tests/unit/kudos.test.ts só tem o caso de XP).

Onde o achado erra (correções materiais):
1. "dá para ciclar dar+apagar" está errado: apagar não é necessário nem ajuda. O crédito é idempotente POR LINHA — supabase/migrations/20261230000000_economia_valor_no_servidor.sql:44-53 cria `economy_grants` com `UNIQUE (user_id, kind, source_id, credit)` e :238-245 insere `ON CONFLICT ... DO NOTHING`. Como `sourceId` é o id do kudos (kudosService.ts:223 `{ kind: 'kudos', sourceId: data.id }`), cada NOVO kudos é um novo uuid = novo crédito, com ou sem delete. O furo é simplesmente "INSERT sem limite nenhum", não o ciclo com delete.
2. "XP/valor creditado pelo cliente" não vale mais: profilesService.ts:170-182 chama a RPC `add_xp` sem valor, e 20261230000000:166-171 resolve o valor no servidor (`SELECT 'kudos', k.to_user_id, COALESCE(b.xp_value, 25) ... WHERE k.id::text = p_source_id AND k.from_user_id = auth.uid()`), com bônus de combo limitado (`v_amount := v_amount + LEAST(p_bonus, v_amount)`). Ou seja: cada kudos vale no máximo 2x o xp_value do badge — o ganho por evento é limitado, o número de eventos não.
3. "XP órfão" confere, mas o impacto real é auditoria: a linha em `economy_grants` e o XP no profile sobrevivem ao delete do kudos.
4. Farm não exige dois usuários combinados: um usuário sozinho spamando kudos para qualquer colega avança o PRÓPRIO progresso de missão `kudos_given` (kudosService.ts:253 `missionsService.incrementByMetricKey(kudos.from_user_id, 'kudos_given', 1)`) e as conquistas `kudos_first_given/kudos_10_given/kudos_50_given` (achievementsService.ts:188-200, contagem por `count` em kudos). Isso é o que sustenta P1.
5. Detalhe que o achado não viu e que barateia a correção: `useDeleteKudos` (src/hooks/useKudos.ts:123-131) não tem nenhum chamador — `grep -rn "useDeleteKudos" src/` só retorna a própria definição. Fechar o DELETE não quebra tela nenhuma.

</details>

### 11. [P1] Mover a compra da loja para uma RPC atômica que lê o preço no banco

- **Onde:** `src/services/shopService.ts:147` · arquitetura/integridade
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const totalCost = (discountedPrice !== undefined ? discountedPrice : typedReward.price_coins) * quantity;
...
const { error: spendError } = await (supabase as any).rpc("spend_coins", { p_user_id: userId, p_amount: totalCost });
...
await supabase.from("shop_rewards").update({ stock: typedReward.stock - quantity }).eq("id", rewardId);
```

**Problema.** purchaseReward faz 4 passos no navegador (ler recompensa, debitar moedas, baixar estoque, inserir purchase). (a) O preço com desconto vem do parâmetro discountedPrice, calculado no cliente: quem chamar o service com discountedPrice=1 paga 1 moeda. (b) O UPDATE de estoque (linha 164) não checa erro nem é condicional: duas compras simultâneas leem o mesmo stock e vendem acima do limite; se RLS barrar o update o erro some. (c) Se o insert em shop_purchases (linha ~170) falhar depois do spend_coins, as moedas já foram debitadas e não há estorno.

**Impacto.** Colaborador pode perder moedas sem receber o resgate, resgates de estoque limitado podem ser vendidos em excesso e desconto de flash sale pode ser forjado: perda financeira direta para a Promo Brindes.

**Correção.**

Direção certa (RPC atômica SECURITY DEFINER), com 4 ajustes:

1. Preço e promoção resolvidos no servidor, como proposto: `purchase_reward(p_reward_id uuid, p_quantity int)` com `SELECT ... FROM shop_rewards WHERE id = p_reward_id AND is_active FOR UPDATE`, promoção ativa lida de `shop_promotions` dentro da função (replicando a regra de shopService.ts:470-482: `discount_coins` tem precedência sobre `discount_percent`, piso em 0, `ROUND` no percentual), checagem de `starts_at/ends_at/is_active` e de `max_claims`/`current_claims` + incremento de `current_claims` na mesma transação — senão o limite da flash sale continua sem trava.
2. Débito: reutilize `public.spend_coins(p_user_id, p_amount)` chamando-a de dentro da nova função (mesma transação, ela já valida saldo e dono). Não reescreva o `UPDATE profiles` à mão — evita divergir de 20261218000000:99.
3. Estoque: `UPDATE shop_rewards SET stock = stock - p_quantity WHERE id = p_reward_id AND (stock IS NULL OR stock >= p_quantity)` com checagem de `NOT FOUND` → `RAISE EXCEPTION 'Estoque insuficiente'`. Dentro de SECURITY DEFINER o RLS de admin não bloqueia (hoje bloqueia, ver motivo). Atenção: isso conserta a assimetria com o estorno de 20261228290000:590-595, que hoje infla estoque.
4. Permissões e call sites: siga o padrão `REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated;` (20261218000000:125-126) e inclua o nome na lista de revogação de 20261226120000_revoga_execute_anon_security_definer.sql:88. Front a mudar: src/services/shopService.ts:125-200 (assinatura perde `userId` e `discountedPrice`; retorne a linha de shop_purchases para manter o shape usado por `getUserPurchases`), src/hooks/useShop.ts:58, src/pages/Shop.tsx:48/55 (o estado `flashSalePrice` vira código morto — remova) e src/components/FlashSalesBanner.tsx:65/184/200 (o callback deixa de precisar passar preço). `getDiscountedPrice` permanece só para exibição.

O aceite precisa de mais um item além dos listados: src/tests/unit/shop.test.ts:52-99 afirma `expect(mockRpc).toHaveBeenCalledWith('spend_coins', {...})` (linhas 61 e 83) — esses testes quebram e têm de ser reescritos para `purchase_reward` no mesmo PR. Mantenha o fluxo de banco.md (migration em arquivo → PR → dono aprova DDL → apply); não aplique DDL de branch aberta.

**Risco da correção.** Migration em produção exige aprovação do dono; PurchaseHistory e FlashSalesBanner dependem do shape retornado.

**Aceite.** Teste em Postgres descartável: duas chamadas concorrentes com stock=1 geram 1 sucesso e 1 erro; chamar com preço adulterado é impossível (parâmetro inexistente); falha no insert reverte o débito; grep por `spend_coins` em src/services/shopService.ts retorna 0.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no HEAD 6bde6fc, com um erro de mecanismo no item (b) que torna o problema PIOR que o descrito.

Trecho existe literalmente. src/services/shopService.ts:147 `const totalCost = (discountedPrice !== undefined ? discountedPrice : typedReward.price_coins) * quantity;`; :151 `const { error: spendError } = await (supabase as any).rpc("spend_coins", {`; :164 `.update({ stock: typedReward.stock - quantity })`; :170 `.from("shop_purchases")` com `.insert({ user_id: userId, reward_id: rewardId, quantity, total_coins: totalCost })`. São 4 passos sem transação, no navegador.

(a) Preço no cliente — confirmado. `discountedPrice` entra como 4º parâmetro público: src/hooks/useShop.ts:58 `shopService.purchaseReward(user!.id, rewardId, quantity, discountedPrice)`, valor vindo de src/components/FlashSalesBanner.tsx:73 `const discountedPrice = shopService.getDiscountedPrice(` (cálculo puro no front, shopService.ts:470-482) e carregado por src/pages/Shop.tsx:48/55 (`flashSalePrice`). Nada no banco valida o valor: a política de INSERT é só de identidade — supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1271 `CREATE POLICY "Users can create purchases" ON public.shop_purchases AS PERMISSIVE FOR INSERT TO public WITH CHECK ((auth.uid() = user_id));`. Ou seja, `total_coins` é escolhido pelo cliente, com ou sem o parâmetro.

(b) A descrição ("duas compras simultâneas leem o mesmo stock") está certa no efeito mas errada na causa dominante: para colaborador comum o UPDATE de estoque NUNCA aplica. A única política de escrita em shop_rewards é 20261228140000:1273 `CREATE POLICY "Admins can manage rewards" ON public.shop_rewards AS PERMISSIVE FOR ALL TO public USING (has_role(auth.uid(), 'admin'::app_role));` — um update que casa 0 linhas via PostgREST não retorna erro, e shopService.ts:162-166 não checa `error` nem usa `.select()`. Logo o estoque de resgate limitado não baixa em nenhuma compra de usuário final (não é só corrida: é 100% das compras). Agravante lido no banco: o cancelamento devolve estoque — supabase/migrations/20261228290000_paridade_de_triggers_e_retextos_funcionais.sql:590-595 `SELECT stock INTO v_stock FROM public.shop_rewards ... UPDATE public.shop_rewards SET stock = stock + v_purchase.quantity` — então cancelar um resgate INFLA o estoque.

(c) Débito sem estorno — confirmado: `spend_coins` é SECURITY DEFINER e commita sozinho (supabase/migrations/20261218000000_profiles_economia_rpcs.sql:99-123, `UPDATE public.profiles AS pr SET coins = pr.coins - p_amount WHERE pr.id = p_user_id AND pr.coins >= p_amount AND auth.uid() = p_user_id`). Se o insert em shop_purchases falhar (shopService.ts:176 `if (purchaseError) throw purchaseError;`) as moedas já saíram e não há rollback.

Severidade mantida em P1, não P0: `spend_coins` trava saldo negativo e exige `auth.uid() = p_user_id` (não dá para gastar moeda de terceiro), e a entrega do brinde passa por aprovação humana com análise de risco e dupla aprovação (20261228290000:545-600, `approve_purchase`), o que barra o prejuízo físico antes de sair da Promo Brindes. O que já acontece hoje sem fraude: estoque limitado sem controle real e risco de moeda debitada sem pedido.

</details>

### 12. [P1] Corrigir e testar a falha pós-débito em purchaseReward (moedas perdidas sem compra registrada)

- **Onde:** `src/services/shopService.ts:180` · testes
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const { error: spendError } = await (supabase as any).rpc("spend_coins", {...});
...
.update({ stock: typedReward.stock - quantity })
...
if (purchaseError) throw purchaseError;
```

**Problema.** O fluxo debita moedas (linha 151), atualiza estoque sem checar erro nem condição (164) e só depois insere shop_purchases. Se o insert falhar (180) ou retornar vazio, as moedas já foram gastas, sem estorno e sem registro. O estoque lê e escreve (stock - quantity) fora de transação, então dois resgates simultâneos vendem além do estoque. shop.test.ts só cobre estoque zero, moedas insuficientes e sucesso; o caminho de falha pós-débito não tem teste.

**Impacto.** Colaborador perde moedas sem resgate e a loja pode vender prêmio esgotado.

**Correção.**

A correção proposta está certa no alvo (RPC transacional) e ERRADA no paliativo: não existe função de estorno no client, então o teste "insert falha -> chama estorno" não pode passar sem criar um estorno novo — e a única forma client-side seria `add_coins` (supabase/migrations/20261218000000_profiles_economia_rpcs.sql:65-91: `UPDATE ... SET coins = pr.coins + p_amount WHERE pr.id = p_user_id AND auth.uid() = p_user_id`, com `GRANT EXECUTE ... TO authenticated`), isto é, autocrédito de moedas pelo próprio usuário. Não escreva estorno no client.

Plano ajustado:
1. RPC única `public.purchase_reward(p_reward_id uuid, p_quantity integer)` SECURITY DEFINER, `SET search_path = public`, que numa só transação: (a) `SELECT ... FROM shop_rewards WHERE id = p_reward_id AND is_active FOR UPDATE`; (b) calcula o preço NO BANCO a partir de `shop_rewards.price_coins` + promoção ativa em `shop_promotions` — ignorar qualquer preço enviado pelo front (hoje ele é parâmetro: shopService.ts:147); (c) `UPDATE shop_rewards SET stock = stock - p_quantity WHERE id = p_reward_id AND (stock IS NULL OR stock >= p_quantity)` com `IF NOT FOUND THEN RAISE EXCEPTION 'estoque insuficiente'`; (d) debita coins com a mesma guarda de `spend_coins` (`coins >= valor`, `auth.uid() = usuário`); (e) `INSERT INTO shop_purchases ... RETURNING`. `REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE TO authenticated` (padrão de supabase/migrations/20261226120000_revoga_execute_anon_security_definer.sql). Migration idempotente, pelo fluxo de docs/agentes/banco.md: arquivo em supabase/migrations/ → PR → deixar ABERTA e chamar o dono (DDL em produção, AGENTS.md).
2. src/services/shopService.ts:131-181 passa a chamar só essa RPC: remover o `update` de estoque do client (161-166), remover o parâmetro `discountedPrice` da chamada ao banco (mantê-lo apenas para exibir preço) e deixar o `maybeSingle`/erro mapeando as mensagens da RPC ("estoque insuficiente" → "Estoque insuficiente", "coins insuficientes" → "Moedas insuficientes").
3. Testes em src/tests/unit/shop.test.ts: (a) regressão agora, antes da migration — `purchaseError` setado ⇒ a promise rejeita e NENHUM estorno/compra é registrado (documenta a perda, sem inventar estorno); (b) depois da RPC — erro 'estoque insuficiente' e 'coins insuficientes' viram mensagens PT-BR e `supabase.from("shop_rewards").update` nunca é chamado.
4. Aceite ajustado: "saldo restaurado por estorno no client" sai; fica "um único `rpc('purchase_reward')` por resgate e nenhum UPDATE de estoque pelo front" (vitest) + "dois resgates concorrentes do último item ⇒ 1 sucesso", verificável só em Postgres descartável (AGENTS.md proíbe teste de comportamento em produção).
5. Próximo passo separado (não misturar nesta PR): `add_coins`/`add_xp` permitem autocrédito por qualquer authenticated — achado próprio, mais grave que este.

**Risco da correção.** DDL em produção exige o dono (AGENTS.md). Só o teste e o estorno no client são seguros sem migration.

**Aceite.** Teste simulando purchaseError mostra que o saldo é restaurado (ou que a RPC é transacional); dois resgates concorrentes do último item resultam em 1 sucesso.

<details><summary>Veredito da verificação</summary>

CONFIRMADO (li tudo no HEAD 6bde6fc), com uma correção de rota: o trecho existe e o problema é pior do que o descrito.

1) Trecho e sequência confirmados em src/services/shopService.ts:
- 143-145: `if (typedReward.stock !== null && typedReward.stock < quantity) { throw new Error("Estoque insuficiente"); }` — pré-check sobre leitura obsoleta (SELECT na linha 132).
- 147: `const totalCost = (discountedPrice !== undefined ? discountedPrice : typedReward.price_coins) * quantity;`
- 151-154: `const { error: spendError } = await (supabase as any).rpc("spend_coins", { p_user_id: userId, p_amount: totalCost });` → débito já efetivado.
- 161-166: `await supabase.from("shop_rewards").update({ stock: typedReward.stock - quantity }).eq("id", rewardId);` — sem `await` de erro, sem `.select()`, read-modify-write fora de transação.
- 169-181: insert em `shop_purchases` e só então `if (purchaseError) throw purchaseError; if (!purchase) throw new Error("Failed to create purchase record");`.
Não há try/catch, estorno nem compensação em nenhum ponto do arquivo (483 linhas lidas) nem no chamador único src/hooks/useShop.ts:52-68, que só faz `toast.error(error.message)` no onError. Logo: insert falha ⇒ moedas debitadas, nenhuma compra registrada, usuário vê apenas um toast.

2) O problema NÃO é tratado em outro lugar:
- `spend_coins` (supabase/migrations/20261218000000_profiles_economia_rpcs.sql:99-123) é atômica só para o débito: `UPDATE public.profiles AS pr SET coins = pr.coins - p_amount WHERE pr.id = p_user_id AND pr.coins >= p_amount AND auth.uid() = p_user_id` + `RAISE EXCEPTION 'coins insuficientes'`. Não toca estoque nem shop_purchases.
- O único estorno existente é admin e exige a linha da compra: `review_purchase` (supabase/migrations/20261228290000_paridade_de_triggers_e_retextos_funcionais.sql:520-597), ramo cancel: `UPDATE public.profiles SET coins = coins + v_purchase.total_coins WHERE id = v_purchase.user_id;` e `UPDATE public.shop_rewards SET stock = stock + v_purchase.quantity`. Se o insert falhou, não existe `v_purchase` — nada a cancelar. Não achei nenhuma RPC de compra (`grep "FUNCTION public.(purchase|resgat|redeem|shop)"` em supabase/migrations/*.sql: zero resultados).
- src/tests/unit/shop.test.ts (110 linhas, 4 casos) cobre só estoque zero (linha 48), moedas insuficientes (60), sucesso (75) e notificações distintas (95-99). Nenhum caso de `purchaseError`. Confirmado.

3) Agravante que o achado subestima — o estoque provavelmente nunca é decrementado para colaborador: as únicas policies de `shop_rewards` no repo são supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1273-1274 — `CREATE POLICY "Admins can manage rewards" ON public.shop_rewards AS PERMISSIVE FOR ALL TO public USING (has_role(auth.uid(), 'admin'::app_role));` e a de SELECT. Não existe policy de UPDATE para `authenticated` não-admin (grep "ON public.shop_rewards" em todas as migrations). UPDATE barrado por RLS afeta 0 linhas e não retorna erro — e o código ainda assim ignora o retorno (161-166). Ou seja: a venda além do estoque não depende de concorrência; um item esgota e continua vendendo. NÃO VERIFICADO em produção (AGENTS.md: migrations não são rastreadas e o estado real do banco é a verdade; o MCP `supabase` deste projeto não está disponível nesta sessão, só os de CRM/Catálogo, que são de outros projetos).

4) Achado extra na mesma linha de código (não refuta, reforça): o preço vem do cliente. src/pages/Shop.tsx:48/55 e src/components/FlashSalesBanner.tsx:73/184 calculam `discountedPrice` no front com `shopService.getDiscountedPrice(...)` e o passam até `spend_coins` (shopService.ts:147). Qualquer authenticated pode chamar o service com `discountedPrice: 0`. Isso obriga a RPC a recalcular o preço no banco.

Severidade: mantida em P1. É perda de moeda silenciosa + integridade de estoque em produção, mas não é P0 (sem bypass de auth nem perda em massa; o pré-check de estoque ainda bloqueia `stock = 0`). Categoria real é "correção", não só "testes".

</details>

### 13. [P1] Evitar que o service worker de push substitua o SW do PWA no mesmo escopo '/'

- **Onde:** `src/services/pushSubscriptionService.ts:82` · pwa-sw
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const SW_URL = "/push-sw.js";
...
const registration = await navigator.serviceWorker.register(SW_URL, { scope: "/" });
// vite.config.ts:14-15
VitePWA({
  registerType: "autoUpdate",
```

**Problema.** O VitePWA gera e registra seu próprio sw.js (workbox com precache) com escopo '/'. O push registra /push-sw.js também em '/'. O navegador permite um SW ativo por escopo, então o registro do push substitui o do PWA (e o autoUpdate pode reinstalar o outro). Resultado: quem ativa notificações perde o precache offline, ou o push passa a falhar quando o workbox retoma o escopo. push-sw.js declara 'messaging only — no app-shell caching', o que confirma que os dois competem.

**Impacto.** O usuário que ativa push perde o modo offline/precache, ou perde as notificações após uma atualização do app. O comportamento depende da ordem de registro e é difícil de reproduzir.

**Correção.**

Caminho de menor diff (sem trocar a estratégia do plugin):

1. `vite.config.ts` — no bloco `workbox` já existente (vite.config.ts:87-90, hoje só `navigateFallbackDenylist`, `maximumFileSizeToCacheInBytes`, `globPatterns`, `runtimeCaching`), adicionar `importScripts: ["/push-handlers.js"]` e mover o conteúdo de `public/push-sw.js` para `public/push-handlers.js` (sem os listeners de `install`/`activate`, que o Workbox já trata; manter só `push` e `notificationclick`). Assim o SW do PWA passa a ter o handler de push e continua sendo o único em `/`.
2. `src/services/pushSubscriptionService.ts` — apagar `const SW_URL = "/push-sw.js"` (linha 44) e a linha 82 (`navigator.serviceWorker.register(...)`), usando `const registration = await navigator.serviceWorker.ready`. Atenção: o achado cita só a linha 82, mas `SW_URL` é usado em **5 outros pontos** (linhas 162, 236, 331, 409, 452, todos `navigator.serviceWorker.getRegistration(SW_URL)`); todos precisam virar `navigator.serviceWorker.ready` (ou `getRegistration("/")`) no mesmo PR, senão sobra referência a um script que não existe mais.
3. Apagar `public/push-sw.js`. Aproveitar para apagar `public/sw-push.js` (não é referenciado em nenhum lugar do `src/` nem do `index.html`) e `public/sw.js` (315 linhas escritas à mão, sobrescrito no build: o Vite copia `public/` em `prepareOutDir` antes da escrita do bundle — node_modules/vite/dist/node/chunks/node.js:34353 — e o plugin emite `sw.js` em `generateBundle`/`closeBundle`, node_modules/vite-plugin-pwa/dist/index.js:410-416).

A rota `strategies: "injectManifest" + sw.ts` proposta no achado funciona, mas exige criar `src/sw.ts`, tipos de `workbox-*` e mexer no tsconfig — churn maior que o necessário para o mesmo resultado.

Aceite: após `subscribe()` e um reload, `navigator.serviceWorker.getRegistrations()` retorna 1 registro em `/` cujo `active.scriptURL` termina em `/sw.js`, e uma notificação de teste (`send-campaign-push`) chega com título/corpo do payload, não com o aviso genérico do Chrome.

**Risco da correção.** Mexe no pipeline de push; testar subscribe/unsubscribe e recebimento em Chrome e Android antes de mergear.

**Aceite.** `navigator.serviceWorker.getRegistrations()` retorna 1 registro em '/' e o push chega com o PWA instalado, sem perder o precache offline.

<details><summary>Veredito da verificação</summary>

Confirmado no código atual (HEAD = 6bde6fc), e o impacto real é pior do que o achado descreve — não é "depende da ordem, difícil reproduzir": é determinístico contra o push.

Evidências lidas:
- src/services/pushSubscriptionService.ts:44 — `const SW_URL = "/push-sw.js";`
- src/services/pushSubscriptionService.ts:82-83 — `const registration = await navigator.serviceWorker.register(SW_URL, { scope: "/" });` / `await navigator.serviceWorker.ready;`
- vite.config.ts:13-14 — `VitePWA({ registerType: "autoUpdate",` ; `scope: "/"` e `start_url: "/"` no manifest (vite.config.ts:25-26).
- vite.config.ts:87-90 — o bloco `workbox` tem apenas `navigateFallbackDenylist`, `maximumFileSizeToCacheInBytes`, `globPatterns` e `runtimeCaching`: **nenhum `importScripts`**, logo o `sw.js` gerado não tem listener de `push` nem de `notificationclick`.
- Nenhum `virtual:pwa-register` / `registerSW` em `src/` ou `index.html` (grep: os únicos hits de `serviceWorker` são o próprio pushSubscriptionService e um `postMessage` em src/components/security/SecurityNotificationsToggle.tsx:60-61). Com vite-plugin-pwa 2.0.0, `injectRegister` default `"auto"` vira `"script"` quando o módulo virtual não é importado (node_modules/vite-plugin-pwa/dist/index.js:253-254 e 391-392), e os defaults são `filename = "sw.js"` (linha 801) e `scope = options.scope || basePath` = `/` (linha 826). Ou seja: o `registerSW.js` injetado no `index.html` registra `/sw.js` em `/` **a cada carregamento de página**.

Mecanismo correto (ajuste ao texto do achado): não há "dois registros competindo nem substituição do registro". Pelo spec de Service Workers, `register()` com outro scriptURL no **mesmo escopo** mantém o mesmo registration e apenas troca o script. Consequência prática: o usuário ativa o push (script passa a ser `push-sw.js`), e no **próximo load** o `registerSW.js` devolve o escopo ao `sw.js` do Workbox, que não tem handler de `push`. A inscrição (`PushSubscription`) vive no registration e sobrevive — então `isSubscribed()` (src/services/pushSubscriptionService.ts:450-453) continua retornando `true` e a UI segue mostrando push ativo, enquanto o payload chega num SW sem listener (Chrome exibe o aviso genérico "site atualizado em segundo plano"). O push fica efetivamente morto após o primeiro reload, não "às vezes".

Não há tratamento em outro lugar: nenhum `unregister`, `getRegistrations` ou `update()` em pushSubscriptionService.ts, PushNotificationToggle.tsx ou usePushSubscription.ts (grep sem resultado). src/test/pushFlow.simulation.test.ts não toca em service worker (grep por `register`/`sw.js`/`getRegistration` sem resultado) — nenhum teste cobre isso.

Severidade mantida em P1 (não P0): não há perda de dado nem risco de segurança, o push é funcionalidade auxiliar, o usuário ainda recebe a notificação genérica do navegador e a perda de precache é o lado menor (temporária, enquanto o `push-sw.js` está ativo).

</details>

### 14. [P1] Mover verificação de 2FA para o servidor: hoje o login já cria sessão válida antes do TOTP

- **Onde:** `src/pages/Auth.tsx:158` · 2FA / autenticação
- **Esforço:** L · **Verificação:** confirmado

**Evidência**

```
const { error, data } = await supabase.auth.signInWithPassword({ email, password });
...
const is2FA = await twoFactorService.isTwoFactorEnabled(data.user.id);
if (is2FA) {
  await supabase.auth.signOut();
  setPendingUserId(data.user.id);
  setView("2fa-verify");
```

**Problema.** O 2FA é só uma tela do cliente: signInWithPassword já devolve JWT válido, e o front apenas descarta a sessão com signOut. Quem tem a senha chama supabase.auth.signInWithPassword direto (a chave publishable é pública) e nunca passa pelo TOTP. Depois de aprovado, handle2FAVerify ainda chama signIn(email, password) outra vez, confirmando que o servidor nunca exige o segundo fator.

**Impacto.** A proteção de 2FA anunciada a admins e gestores é ilusória: senha vazada = acesso total à conta, inclusive admin.

**Correção.**

Em duas etapas, nessa ordem:

ETAPA 1 (minutos, fecha o fail-open) — `src/services/twoFactorService.ts:143`: trocar `if (error || !data?.is_enabled) { return true; }` por `return false` quando houver erro (e por `true` só se o registro existir com `is_enabled=false`). E em `src/pages/Auth.tsx`: NÃO chamar `signOut()` antes de verificar (linha 162) — mantenha a sessão aal1 enquanto valida o TOTP, senão o `select` roda como `anon` e a policy `20261228140000:1354` (`TO authenticated`) nega tudo. Sem isso, qualquer código passa.

ETAPA 2 (MFA real, L) — migrar para `supabase.auth.mfa.enroll/challenge/verify`. Dois pontos a corrigir no plano original:
a) A política RLS tem que ser condicional, não `aal='aal2'` chapado, senão todo usuário sem fator inscrito perde acesso. Usar o padrão do Supabase, como RESTRICTIVE:
`using ( array[auth.jwt()->>'aal'] <@ (select case when count(id) > 0 then array['aal2'] else array['aal1','aal2'] end from auth.mfa_factors where user_id = auth.uid() and status = 'verified') )`.
b) Com MFA nativo, `signInWithPassword` CONTINUA devolvendo sessão (aal1) — a proteção é só o `aal2` exigido nas policies/RPCs sensíveis. Se o requisito for "nenhuma sessão antes do TOTP", a única variante que entrega isso é a edge function que valida o TOTP no servidor e só então emite a sessão (e ela precisa de `verify_jwt=false` em `supabase/config.toml` + entrada em `VITE_DEPLOYED_EDGE_FUNCTIONS`, hoje ausentes).
Escopo mínimo de aal2: RPCs/tabelas de admin e de valor (resgates/loja, roles/permissions, auditoria) — não o app inteiro; `20261228140000` congela centenas de policies e alterar todas é churn e risco de travar o dono.
c) Só depois disso remover `user_two_factor` do cliente (`twoFactorService`, `useTwoFactor`, `TwoFactorSetup`, `ReauthProvider`) e, por último, a tabela — quem já ativou o 2FA legado precisa reenrolar.

Critério de aceite ajustado: para uma conta COM fator verificado, `signInWithPassword` via curl devolve sessão aal1 e a RPC/tabela protegida responde 401/403; para conta SEM fator, o acesso normal continua funcionando (prova de que a policy condicional não trancou ninguém). Testar primeiro com conta de teste, não com a do dono.

**Risco da correção.** Quem já ativou o 2FA legado precisa reenrolar; testar o fluxo com a conta de admin antes do deploy para não trancar o dono.

**Aceite.** Com senha correta e sem TOTP, supabase.auth.signInWithPassword via curl devolve sessão aal1 e uma chamada a RPC/tabela protegida por aal2 retorna 401/403; o teste e2e do login com 2FA passa.

<details><summary>Veredito da verificação</summary>

Nada foi criado nem comitado: esta etapa só leu código (nenhum arquivo alterado, `git status` limpo em 6bde6fc).

ACHADO CONFIRMADO no código atual, com um agravante que o relato não viu — e severidade rebaixada de P0 para P1.

1) Trecho existe, com deslocamento de linha. `src/pages/Auth.tsx:150-168`:
   `150: const { error, data } = await supabase.auth.signInWithPassword({ email, password });`
   `158: } else if (data.user) {` · `160: const is2FA = await twoFactorService.isTwoFactorEnabled(data.user.id);` · `161-164: if (is2FA) { await supabase.auth.signOut(); setPendingUserId(data.user.id); setView("2fa-verify"); }`
   E `src/pages/Auth.tsx:203-206`: `const isValid = await twoFactorService.verifyToken(pendingUserId, code); if (isValid) { const { error } = await signIn(email, password);` — o login é refeito com senha, confirmando que o servidor nunca pede o segundo fator.

2) Não há guarda em nenhum outro lugar. Busquei enforcement no banco: as únicas funções que tocam `user_two_factor` são de leitura de status — `supabase/migrations/20261114134238_...sql:8-26` (`get_2fa_status`, só `RETURN QUERY SELECT u.is_enabled, u.verified_at`) e `20260306011144_...sql:18-28`. As políticas congeladas em `supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1352-1354` são `auth.uid() = user_id` puro; nenhuma política ou RPC em produção checa `aal`. Nenhum teste cobre o fluxo (`src/test/` só tem `passkeysPanel.test.tsx` e `rpcAccess.test.ts`).

3) AGRAVANTE não relatado — o TOTP falha aberto, então nem a tela do cliente filtra nada. `src/services/twoFactorService.ts:137-146`: `.from("user_two_factor").select("totp_secret, backup_codes, is_enabled").eq("user_id", userId).single(); if (error || !data?.is_enabled) { return true; // 2FA not enabled, allow access }`. Esse `select` roda DEPOIS do `signOut()` da linha 162, ou seja, como `anon`; a policy de SELECT é `TO authenticated USING (auth.uid() = user_id)` (`20261228140000:1354`), logo retorna zero linhas, `.single()` produz erro e a função devolve `true`. Resultado: **qualquer código de 6 dígitos passa na tela de 2FA hoje**. Isso não aumenta o risco (o bypass já era total), mas muda o esforço: existe correção de 1 linha que ao menos fecha a tela.

4) Severidade: P1, não P0. Exige senha válida — não há exposição pré-autenticação nem escalonamento de privilégio sem credencial; há lockout de 5 tentativas (`useLoginLockout`, usado em `Auth.tsx:48,152-155`). É um controle de defesa em profundidade anunciado e inoperante (`src/components/auth/TwoFactorSetup.tsx:110` "Autenticação de Dois Fatores (2FA)"), não uma porta aberta. Também afeta o step-up de `src/components/security/ReauthProvider.tsx:35` (`verifyToken` no cliente).

5) A correção proposta está certa na direção e errada no detalhe: `(auth.jwt()->>'aal')='aal2'` chapado em RLS/RPC tranca todo mundo que nunca fez enroll (hoje: praticamente todos) — precisa do padrão condicional do Supabase. E "edge function que só então emite a sessão" é a única variante que de fato não emite sessão antes do TOTP; com MFA nativo a sessão aal1 existe sempre. Detalhei em `correcao_ajustada`.

</details>

### 15. [P1] Parar de guardar o segredo TOTP e os backup codes em texto puro e legíveis pelo próprio cliente

- **Onde:** `src/services/twoFactorService.ts:105` · 2FA / dados sensíveis
- **Esforço:** L · **Verificação:** confirmado

**Evidência**

```
const { data, error } = await supabase
  .from("user_two_factor")
  .select("totp_secret, backup_codes, is_enabled")
  .eq("user_id", userId)
  .single();
```

**Problema.** A policy 'Users can view their own 2FA settings' (migration 20251231024756) libera SELECT da linha inteira ao dono, então totp_secret e backup_codes trafegam e ficam em texto puro no banco. Quem roubar a sessão (XSS, token no localStorage) lê o segredo e gera TOTP para sempre. Além disso, a mesma policy de UPDATE deixa o usuário trocar is_enabled/totp_secret, ou seja, desligar o próprio 2FA sem provar o fator.

**Impacto.** Um roubo de sessão vira roubo permanente do segundo fator; um insider com leitura no banco vê todos os segredos.

**Correção.**

A direção está certa (MFA nativo ou RPC SECURITY DEFINER), mas a receita tem dois erros que quebrariam produção se aplicada na ordem proposta:

1. ERRO DE POSTGRES: "GRANT por coluna" não revoga nada enquanto o privilégio de tabela existir. `REVOKE SELECT(totp_secret) ON public.user_two_factor FROM authenticated` é no-op porque `authenticated` tem SELECT na tabela inteira (padrão Supabase, e nenhuma migration revogou — ver `20260728190509` que só revoga DELETE). A sequência correta é: `REVOKE SELECT ON TABLE public.user_two_factor FROM authenticated;` e depois `GRANT SELECT (id, user_id, is_enabled, verified_at, created_at, updated_at) ON public.user_two_factor TO authenticated;`. O mesmo vale para UPDATE: `REVOKE UPDATE ON TABLE ... FROM authenticated` (nada a re-conceder — ativar/desativar passa a ser só via RPC).

2. ORDEM OBRIGATÓRIA: revogar primeiro arranca o 2FA do ar, porque `twoFactorService.ts:98-102` e `:138-142` fazem SELECT explícito de `totp_secret` — viram `permission denied for column` e `verifyAndEnable`/`verifyToken` passam a lançar. Então: (a) primeiro criar e deployar as RPCs SECURITY DEFINER (`enroll_2fa` devolvendo só secret/QR na resposta da chamada, `verify_and_enable_2fa(p_token)`, `verify_2fa_token(p_token)`, `disable_2fa(p_token)`), com `REVOKE EXECUTE ... FROM anon` e guarda `auth.uid()` no corpo; (b) trocar o service para `supabase.rpc(...)` e mergear/deployar o front; (c) só então a migration de REVOKE/GRANT por coluna.

3. Se for a opção "MFA nativo do Supabase" (`supabase.auth.mfa.enroll/challenge/verify`), o resto desta receita é descartado e a tabela `user_two_factor` vira obsoleta — mas aí é preciso migrar/invalidar os enrollments existentes e ajustar `get_2fa_status` (`...20261114134238...:8-24`), `ReauthProvider.tsx:35,97`, `PasskeysPanel.tsx:68` e `SecurityDashboard.tsx:48`, que leem o status pela tabela própria. Decidir antes de abrir migration: é a opção de menos código morto, e sem ela o 2FA continua sendo validado no browser (fachada) mesmo com o segredo escondido.

4. Backup codes: hash (pgcrypto/`crypt`) + trocar a geração para `crypto.getRandomValues` em `twoFactorService.ts:25-31`; só hashear mantém códigos previsíveis.

5. Critério de aceite ajustado: além do `permission denied for column`, verificar que `select is_enabled from user_two_factor` ainda funciona (senão o painel quebra) e que `update user_two_factor set is_enabled=false` como `authenticated` falha — é esse UPDATE, hoje permitido (`TwoFactorSetup.tsx:68`), que deixa desligar o 2FA sem fator.

Risco/dono: concordo que é DDL em produção e precisa do dono, mas a aprovação deve ser pedida junto com a decisão do item 3 (MFA nativo vs. tabela própria), não depois.

**Risco da correção.** DDL em produção: chamar o dono; exige migration e rollout em duas etapas.

**Aceite.** select totp_secret from user_two_factor como authenticated retorna 'permission denied for column'; nenhum segredo aparece em resposta de rede.

<details><summary>Veredito da verificação</summary>

CONFIRMADO na estrutura, com severidade inflada e linha errada.

Correção de localização: `src/services/twoFactorService.ts:105` é `throw new Error("2FA not configured");`. O trecho citado está nas linhas 138-142 (`verifyToken`): `const { data, error } = await supabase / .from("user_two_factor") / .select("totp_secret, backup_codes, is_enabled") / .eq("user_id", userId) / .single();`. Há um segundo read do segredo em 98-102 (`verifyAndEnable`: `.select("totp_secret")`).

O que confere:
1. Colunas em texto puro: `supabase/migrations/20251231024756_983ec7a4-23bf-410d-b0f6-9d33d9a60fbc.sql:5,7` — `totp_secret TEXT,` e `backup_codes TEXT[],`, sem hash nem cifra.
2. Leitura pelo cliente liberada: a policy continua viva no congelamento de produção — `supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1354`: `CREATE POLICY "Users can view their own 2FA settings" ON public.user_two_factor AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));` (linha inteira, sem GRANT por coluna). Procurei revogação e não existe: `20260728190509_...sql:1` revoga só `REVOKE DELETE ON public.user_two_factor FROM authenticated` — `user_two_factor` não aparece nas listas de `REVOKE UPDATE`/`REVOKE INSERT`, e nenhuma migration tem `REVOKE SELECT(totp_secret)`.
3. UPDATE sem provar fator: policy em `...20261228140000...:1353` (`FOR UPDATE TO authenticated USING ((auth.uid() = user_id))`) + `twoFactorService.ts:167-176` (`disable()` fazendo `.update({ is_enabled: false, totp_secret: "", backup_codes: [], verified_at: "" })` direto) e `src/components/auth/TwoFactorSetup.tsx:68` chamando `disable();` sem reauth/código.
4. Feature alcançável em produção: `src/pages/Profile.tsx:232` e `src/pages/SecurityDashboard.tsx:146` renderizam `<TwoFactorSetup />`; `src/components/security/ReauthProvider.tsx:35,97` usa `verifyToken`.
5. Não há mitigação server-side: não existe edge function de 2FA (`ls supabase/functions` → nenhuma `*2fa*`/`verify-totp`), e o único RPC SECURITY DEFINER da tabela é `get_2fa_status` (`...20261114134238...:8-24`), que retorna apenas `is_enabled, verified_at` — não protege o segredo.

Por que P1 e não P0:
- Não há vazamento cruzado: a policy confina ao próprio `user_id` (`auth.uid() = user_id`), e `user_two_factor` NÃO está na lista de `GRANT SELECT ... TO anon` (`...20261228140000...:1379-1408`). Nada expõe segredo de terceiros via API.
- O impacto alegado ("roubo de sessão vira roubo permanente do segundo fator") é quase nulo na prática, porque este 2FA não é fator de autenticação: a validação roda no browser (`otpauth` em `twoFactorService.ts:108-117,154-164`) e `verifyToken` devolve `true` quando não habilitado (`twoFactorService.ts:144-145`: `if (error || !data?.is_enabled) { return true; // 2FA not enabled, allow access`). Quem tem a sessão já passa do portão sem o segredo — roubar o TOTP não dá privilégio novo.
- O dano real que sobra: segredo e backup codes legíveis em dump/insider, e um controle de segurança que é fachada. Isso é P1 (dado sensível em texto puro + controle inefetivo), não P0 (não há bypass novo nem exposição de outros usuários).

Achado adicional no mesmo arquivo, que agrava a parte de backup codes: `twoFactorService.ts:25-31` gera os códigos com `const code = Math.random().toString(36).substring(2, 8).toUpperCase();` — `Math.random()` não é CSPRNG. Só hashear os códigos não resolve: a entropia (36^6 ≈ 2^31, de PRNG previsível) precisa trocar para `crypto.getRandomValues`.

</details>

### 16. [P1] Resgate na loja não é atômico: moedas debitadas antes de estoque e registro, sem compensação

- **Onde:** `src/services/shopService.ts:151` · rollback-mutation
- **Esforço:** L · **Verificação:** confirmado

**Evidência**

```
const { error: spendError } = await (supabase as any).rpc("spend_coins", {...});
...
.update({ stock: typedReward.stock - quantity })
...
if (purchaseError) throw purchaseError;
if (!purchase) throw new Error("Failed to create purchase record");
```

**Problema.** Três escritas sequenciais pelo cliente: debita moedas (RPC), decrementa estoque (valor lido antes, race entre usuários, erro ignorado) e só então insere shop_purchases. Se o insert falhar, o toast de erro aparece mas as moedas já foram cobradas, sem estorno nem pedido.

**Impacto.** Colaborador perde moedas sem receber resgate; dois resgates simultâneos do último item podem vender estoque negativo.

**Correção.**

RPC única `SECURITY DEFINER` **sem preço vindo do cliente**: `public.purchase_reward(p_reward_id uuid, p_quantity integer DEFAULT 1)` que, numa só transação: (1) `UPDATE public.shop_rewards SET stock = stock - p_quantity WHERE id = p_reward_id AND is_active AND (stock IS NULL OR stock >= p_quantity) RETURNING price_coins` → `IF NOT FOUND THEN RAISE EXCEPTION 'Estoque insuficiente'` (resolve a corrida sem ler-antes-escrever); (2) calcula `v_total` no servidor a partir de `price_coins` e da promoção ativa de `shop_promotions` (janela `starts_at/ends_at`, `is_active`, `max_claims`/`current_claims`), nunca de parâmetro; (3) debita com a mesma trava de `spend_coins` (`UPDATE profiles SET coins = coins - v_total WHERE id = auth.uid() AND coins >= v_total`, `IF NOT FOUND THEN RAISE EXCEPTION 'coins insuficientes'`); (4) `INSERT INTO shop_purchases (...) RETURNING *`. Use `auth.uid()` dentro da função em vez de `p_user_id` (como já faz `review_purchase`), e `REVOKE ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated`, no padrão de supabase/migrations/20261218000000_profiles_economia_rpcs.sql:125-126.

Em src/services/shopService.ts:125-181, `purchaseReward` passa a ser só essa chamada (cai o SELECT do reward em L132-136, o `spend_coins` em L151, o UPDATE de estoque em L162-165 e o insert em L169-178); mantenha o mapeamento de mensagem para 'Moedas insuficientes'/'Estoque insuficiente' que os testes de src/tests/unit/shop.test.ts:43-66 já esperam, e remova/ajuste o 4º teste (L87-108) que simula dois `maybeSingle` por compra. Assinatura do parâmetro `discountedPrice` em L129 e o call site src/hooks/useShop.ts:57-58 saem junto (o desconto passa a ser decidido no banco) — isso também fecha a manipulação de preço pelo cliente.

DDL em produção = chamar o dono: arquivo em supabase/migrations/ pelo fluxo de docs/agentes/banco.md, idempotente, e, por causa do Refutado 1, incluir no mesmo arquivo a decisão sobre o estoque já divergente em produção (os itens limitados nunca baixaram) — é dado, não só schema.

Aceite corrigido: (a) forçar erro no insert dentro da RPC deixa `profiles.coins` e `shop_rewards.stock` inalterados (transação); (b) dois resgates concorrentes do último item: um sucesso e um 'Estoque insuficiente', estoque final 0 e nunca negativo; (c) resgate de colaborador não-admin passa a decrementar `shop_rewards.stock` (hoje não decrementa); (d) chamada com preço forjado deixa de existir: `total_coins` gravado = preço do banco.

**Risco da correção.** Médio: mexe em fluxo de dinheiro virtual; exige migration e teste com Postgres descartável.

**Aceite.** Teste forçando falha no insert deixa o saldo de moedas e o estoque inalterados; dois resgates concorrentes do último item: um sucesso, um 'Estoque insuficiente'.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no núcleo, REFUTADO em duas partes.

Confirmado (li em src/services/shopService.ts:125-181): a sequência é exatamente três escritas soltas do cliente — `const { error: spendError } = await (supabase as any).rpc("spend_coins", { p_user_id: userId, p_amount: totalCost });` (L151-154), depois `await supabase.from("shop_rewards").update({ stock: typedReward.stock - quantity }).eq("id", rewardId);` (L162-165, sem `const {error}`, retorno descartado), depois o `insert` em `shop_purchases` com `if (purchaseError) throw purchaseError;` (L169-180). Não há compensação: o único consumidor é src/hooks/useShop.ts:66-68, `onError: (error: Error) => { toast.error(...) }` — só toast. E o estorno existente no banco, `public.review_purchase` (supabase/migrations/20261228290000_paridade_de_triggers_e_retextos_funcionais.sql:520-596), só devolve moedas a partir de uma LINHA de pedido (`SELECT * INTO v_purchase FROM public.shop_purchases WHERE id = p_purchase_id FOR UPDATE; ... UPDATE public.profiles SET coins = coins + v_purchase.total_coins`): se o insert falhou, não existe linha para cancelar, logo não há caminho de recuperação pela UI. Agrava: `add_coins` não aceita mais valor arbitrário (supabase/migrations/20261230000000_economia_valor_no_servidor.sql:27-29, "add_xp/add_coins com `p_amount` mudam de assinatura: ganham `p_kind` e perdem o valor"), então nem um admin consegue recreditar sem SQL direto. Os testes existentes (src/tests/unit/shop.test.ts:43-108) cobrem estoque, moedas insuficientes e sucesso — nenhum cobre falha no insert.

Refutado 1 — "dois resgates simultâneos podem vender estoque negativo": no caminho do colaborador o UPDATE de estoque não acontece nunca. A RLS congelada de produção tem só duas policies em `shop_rewards` (supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1273-1274): `CREATE POLICY "Admins can manage rewards" ON public.shop_rewards AS PERMISSIVE FOR ALL TO public USING (has_role(auth.uid(), 'admin'::app_role));` e `"Everyone can view active rewards" ... FOR SELECT`. Sem policy de UPDATE para `authenticated` não-admin, o update de L162 afeta 0 linhas e o PostgREST não devolve erro — e o código nem checa. Então o bug real é o oposto: o estoque NUNCA é decrementado para usuário comum (venda ilimitada de item limitado), e pior, `review_purchase` no cancelamento faz `UPDATE public.shop_rewards SET stock = stock + v_purchase.quantity` (migration 20261228290000:592-595), inflando o estoque acima do original. (Base: migration que diz "Congela RLS (policies) e grants exatamente como estao em producao hoje" — não tenho MCP deste projeto nesta sessão para conferir `pg_policies` ao vivo; NÃO VERIFICADO contra o banco ao vivo.)

Refutado 2 — a correção proposta: `purchase_reward(p_reward_id, p_qty, p_price)` recebendo `p_price` do cliente mantém o buraco que `shopService.ts:147` já tem (`discountedPrice !== undefined ? discountedPrice : typedReward.price_coins`, valor escolhido pelo front e repassado a `spend_coins`) e contraria a direção já adotada na migration 20261230000000 (valor decidido pelo servidor). Severidade mantida em P1 por causa da perda de moeda sem estorno possível + estoque que nunca baixa.

</details>

### 17. [P1] Progresso de missão é atestado pelo cliente e não respeita expiração/ativação

- **Onde:** `src/services/missionsService.ts:174` · regra-negocio/validacao-so-no-front
- **Esforço:** L · **Verificação:** confirmado

**Evidência**

```
const newValue = Math.min(progress.current_value + increment, (mission as DepartmentMission).target_value);
const isCompleted = newValue >= (mission as DepartmentMission).target_value;
...
completed_at: isCompleted && !progress.completed_at ? new Date().toISOString() : progress.completed_at,
```

**Problema.** updateProgress é lido->soma->grava no cliente (perde incrementos em concorrência, ex.: kudosService chama incrementByMetricKey duas vezes por kudos), aceita qualquer `increment`, não verifica is_active nem se o período já terminou, e a conclusão é gravada pelo próprio usuário. Os contadores vêm de chamadas espalhadas (kudos, trilha, check-in); se a aba fecha no meio, o progresso não conta.

**Impacto.** Missão concluível sem fazer a atividade e, ao mesmo tempo, progresso legítimo perdido.

**Correção.**

A correção proposta, como está, NÃO fecha nada: criar o RPC e "remover useUpdateMissionProgress" (que já é código morto) deixa o buraco aberto, porque o exploit não passa pelo JS — passa pelas policies de supabase/migrations/20261228140000:1336-1337 via REST. Ordem certa, em migration idempotente:

1. Fechar a escrita direta: revogar INSERT/UPDATE de `authenticated` em public.user_mission_progress e dropar as policies "Users can insert own progress" e "Users can update own progress" (manter a de SELECT, 1336-1338). Sem isso, qualquer RPC é decorativo.
2. RPC SECURITY DEFINER `increment_mission_progress(p_metric_key text, p_increment int default 1)` que: ignora `p_increment` do cliente ou o trava em 1; lê a missão por `metric_key` com `is_active = true`; faz upsert da linha do período corrente (derivado no banco, não no browser) com `ON CONFLICT (user_id, mission_id, period_start)` e `current_value = LEAST(user_mission_progress.current_value + 1, m.target_value)` num único UPDATE atômico; grava `completed_at` só quando `current_value >= target_value`; nunca aceita `claimed` do cliente. Precisa do índice/constraint único em (user_id, mission_id, period_start) — confirmar que existe antes (não verifiquei).
3. `claimReward`: virar RPC que exige `completed_at IS NOT NULL` no servidor e setar `claimed` lá; e endurecer o "fato exigido" de economia em 20261230000000:125-131 para `AND ump.claimed AND ump.completed_at IS NOT NULL`. Sem o passo 3 o auto-crédito continua possível mesmo com o passo 1, se algum dia a escrita de `claimed` voltar.
4. Só então trocar `missionsService.updateProgress`/`incrementByMetricKey` por uma chamada ao RPC e apagar `useUpdateMissionProgress` + `updateProgress`.

Trigger nas tabelas de fato (kudos, attendance_records, module_progress) é melhor contra "aba fechou no meio" e deve vir depois, por métrica — começar por `daily_checkin` como o achado diz. Risco: alto, mas o passo 1 isolado já é a parte que quebra coisa (todo incremento para de funcionar até o passo 4) — fazer 1, 2 e 4 na MESMA PR/deploy, nunca separados. Aceite corrigido: (a) `increment=999` não conclui nada; (b) UPDATE direto por REST em user_mission_progress é negado (permission denied); (c) missão desativada não evolui; (d) dois incrementos simultâneos na mesma missão somam 2.

**Risco da correção.** Alto: muda onde a regra mora; fazer por métrica, começando por daily_checkin.

**Aceite.** Incrementos simultâneos somam corretamente; chamada com increment=999 não conclui a missão; missão desativada não evolui.

<details><summary>Veredito da verificação</summary>

NÚCLEO CONFIRMADO, mas 3 das 5 sub-alegações são falsas.

Confirmado (li no código atual, commit 6bde6fc):
- src/services/missionsService.ts:174-183 é literalmente o que a evidência diz: `const newValue = Math.min(progress.current_value + increment, (mission as DepartmentMission).target_value);` / `const isCompleted = newValue >= (mission as DepartmentMission).target_value;` / `completed_at: isCompleted && !progress.completed_at ? new Date().toISOString() : progress.completed_at,` — ler-somar-gravar no cliente, sem RPC.
- Nada no banco limita isso: supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1336-1337 — `CREATE POLICY "Users can insert own progress" ON public.user_mission_progress AS PERMISSIVE FOR INSERT TO public WITH CHECK ((user_id = auth.uid()));` e `CREATE POLICY "Users can update own progress" ... FOR UPDATE TO public USING ((user_id = auth.uid()));`. Sem WITH CHECK por coluna e sem trigger em user_mission_progress (grep `CREATE TRIGGER` nas migrations só retorna department_missions/mentorship/permission_groups). Logo o usuário pode gravar `current_value`, `completed_at` e `claimed` à vontade via REST, sem passar pelo JS.
- E isso vira moeda real: supabase/migrations/20261230000000_economia_valor_no_servidor.sql:125-131 — o valor é do servidor, mas o "fato exigido" é apenas `AND ump.claimed;` (não checa `completed_at`), ou seja, o próprio flag que o usuário controla. Dano limitado por mission/período (idempotência em economy_grants, UNIQUE (user_id, kind, source_id, credit), linhas 44-52) — bounded, não infinito.

REFUTADO dentro do achado:
1. "kudosService chama incrementByMetricKey duas vezes por kudos" não é corrida: src/services/kudosService.ts:252-253 são usuários e métricas diferentes (`kudos.from_user_id,'kudos_given'` e `kudos.to_user_id,'kudos_received'`) — linhas distintas. Mesmo vale para attendanceService.ts:241-242 e trailsService.ts:268-269 (mesmo usuário, metric_keys diferentes, com `await` sequencial dentro do laço de missionsService.ts:273-276). A corrida só existe entre abas/eventos simultâneos na MESMA missão, e o pior caso é subcontagem, não auto-conclusão.
2. "não verifica is_active": o único caminho vivo filtra. missionsService.ts:264-267 — `.eq("is_active", true).eq("metric_key", metricKey)`. `useUpdateMissionProgress` (src/hooks/useMissions.ts:64-74) é CÓDIGO MORTO: nenhum componente o importa (DepartmentMissions.tsx:16 e DailyQuests.tsx:5 só importam `useClaimMissionReward`/queries). Então "missão desativada não evolui" já é verdade pelo caminho real.
3. "não verifica se o período já terminou": falso. getOrCreateProgress (missionsService.ts:127-130) deriva o período de `getPeriodDates` a partir de `new Date()`, então a escrita sempre cai no período corrente; não há como incrementar período vencido por esse caminho.

Severidade mantida em P1 (não P0): exige usuário autenticado, o valor do prêmio é do servidor e o crédito é idempotente, mas dá para coletar a recompensa de toda missão ativa por período sem fazer a atividade — e moeda compra brinde.

</details>

### 18. [P1] Registrar ponto/pontualidade com horário do servidor e fuso correto

- **Onde:** `src/services/attendanceService.ts:143` · bug/integridade de dados
- **Esforço:** L · **Verificação:** confirmado

**Evidência**

```
const now = new Date();
...
workStart.setHours(startHour, startMinute, 0, 0);
const isPunctual = now <= toleranceEnd;
...
const today = now.toISOString().split('T')[0];  // linha 182
// getTodayRecord (113): const today = new Date().toISOString().split('T')[0];
```

**Problema.** checkIn compara o relógio do dispositivo com o horário de início: basta adiantar o relógio do celular para ficar pontual e ganhar XP/streak. Além disso o 'dia' é calculado em UTC (toISOString): em Brasília (UTC-3) um check-in após 21:00 cai no dia seguinte, e getTodayRecord filtra `${today}T00:00:00..T23:59:59` em UTC, então o registro do dia some/duplica perto da virada. Streak (lastDate === yesterdayStr) quebra pelo mesmo motivo. Todo o fluxo (record, streak, XP, combo) roda no cliente.

**Impacto.** Ranking de pontualidade e streaks manipuláveis e inconsistentes para quem trabalha à noite; gestor vê presença errada.

**Correção.**

A correção proposta está na direção certa, mas incompleta: criar a RPC não impede nada enquanto o cliente puder escrever na tabela. Ordem correta:

1. Migration idempotente com `public.attendance_check_in()` SECURITY DEFINER (search_path travado), que: lê `attendance_settings` pelo departamento do usuário via `team_members` (mesma regra já usada em 20261230000000_economia_valor_no_servidor.sql:160-164 — hoje o front chama `getSettings()` sem departmentId, linha 144, e sempre pega a linha global; alinhar os dois); calcula `v_hoje := (now() AT TIME ZONE 'America/Sao_Paulo')::date` e a pontualidade comparando `(now() AT TIME ZONE 'America/Sao_Paulo')::time` com `work_start_time + tolerance_minutes`; insere o registro; atualiza `attendance_streaks` comparando com `v_hoje - 1`; credita o XP; e retorna o resultado.
2. Na MESMA migration, fechar a escrita direta, senão o item 1 é decorativo: `DROP POLICY "Users can insert own attendance" ON public.attendance_records;`, `DROP POLICY "Users can manage own streaks" ON public.attendance_streaks;` (trocar por policy só de SELECT), `REVOKE INSERT, UPDATE, DELETE ON public.attendance_records FROM authenticated;` e `REVOKE ALL ON public.attendance_streaks FROM authenticated` mantendo SELECT, e `GRANT EXECUTE ON FUNCTION public.attendance_check_in() TO authenticated`. O check-out precisa virar RPC também (`attendance_check_out()`), senão o UPDATE do checkOut (attendanceService.ts:305-310) passa a falhar.
3. Unique parcial por dia local para matar o duplo check-in e o erro do `.maybeSingle()`: `CREATE UNIQUE INDEX IF NOT EXISTS ux_attendance_dia_local ON public.attendance_records (user_id, ((check_in AT TIME ZONE 'America/Sao_Paulo')::date));`.
4. Service: `checkIn`/`checkOut` passam a ser uma chamada `supabase.rpc(...)`; `getTodayRecord` e `getTeamAttendance` param de montar `${today}T00:00:00` em UTC — filtrar por `check_in >= <início do dia local em ISO com offset>` (gerado com date-fns-tz/`Intl` em 'America/Sao_Paulo') ou expor uma view/RPC que já devolva o dia local.
5. Dois pontos que a correção original ignora: (a) o XP de milestone/combo hoje é somado no cliente (`baseXp += settings.xp_streak_bonus`, linha 227) mas a RPC `add_xp` só credita `xp_punctual_checkin` — ao mover para a RPC, decida explicitamente se bônus de streak/combo entra no cálculo do servidor, senão o toast ("+X XP") continua mentindo; (b) não há coluna de timezone em `attendance_settings`, então 'America/Sao_Paulo' fica hardcoded — aceitável para a Promo Brindes, mas registre no comentário da migration.

Risco: é DDL + revogação de grants em produção e muda regra de streak — exige aprovação do dono antes do apply, e `last_punctual_date` histórico (DATE derivado de UTC) pode estar 1 dia à frente para check-ins após 21:00 BRT; `check_in` em si é timestamptz, então o instante armazenado está correto e não precisa de backfill.

Aceite: além do teste com relógio adiantado, incluir (i) tentativa de `insert` direto em attendance_records via REST com a publishable key → deve falhar com 42501/RLS; (ii) check-in às 22:30 BRT → `getTodayRecord` e `checkOut` continuam encontrando o registro do dia local.

**Risco da correção.** Migration + mudança de regra de streak; dono aprova DDL; dados históricos em UTC.

**Aceite.** Teste com relógio do dispositivo adiantado: is_punctual continua calculado pelo servidor; check-in às 22:30 BRT registra no dia local correto e mantém streak.

<details><summary>Veredito da verificação</summary>

Resposta direta ao dono: NÃO criei nem comitei nada neste passo — a tarefa deste subagente é só revisão de leitura (proibido editar/commitar). Nenhuma branch, commit ou PR foi gerada.

ACHADO CONFIRMADO (li o código atual, src/services/attendanceService.ts):

1) Relógio do dispositivo decide pontualidade — confirmado. Linhas 145-157: `const now = new Date();` / `workStart.setHours(startHour, startMinute, 0, 0);` / `const isPunctual = now <= toleranceEnd;` e o insert em 160-167 grava `check_in: now.toISOString(), is_punctual: isPunctual, late_minutes: lateMinutes`. Nada no servidor recalcula: `grep -rn "is_punctual" supabase/migrations/` só mostra a coluna (`is_punctual BOOLEAN NOT NULL DEFAULT false`, 20251213022800_...sql:7) e triggers que CONSOMEM o valor (`AFTER INSERT OR UPDATE OF is_punctual, check_in ... war_hook_attendance`, 20261228290000_...sql:32). Não há check constraint, trigger de validação nem RPC `attendance_check_in`.

2) Dia em UTC — confirmado e com efeito prático maior do que o descrito. `getTodayRecord` (linha 113): `const today = new Date().toISOString().split('T')[0]` + `.gte('check_in', \`${today}T00:00:00\`).lte(..., \`${today}T23:59:59\`)`; `check_in` é `TIMESTAMP WITH TIME ZONE` (20251213022800_...sql:5) e os limites vão sem offset. Logo a janela é o dia UTC: entre 21:00 e 00:00 em Brasília o check-in da manhã do MESMO dia local cai no dia UTC anterior e não é retornado → a UI mostra "sem check-in hoje" e `checkOut` (linha 302-303, usa `getTodayRecord`) devolve `null`, caindo no toast "Nenhum check-in encontrado para hoje" (src/hooks/useAttendance.ts:112). Streak idem: `last_punctual_date`/`yesterdayStr` saem de `toISOString()` (linhas 182, 189).

3) Sem guarda em nenhuma camada: `useCheckIn` (src/hooks/useAttendance.ts:57-62) só checa `user?.id`; `checkIn` não consulta `getTodayRecord` antes de inserir e não existe unique por (user_id, dia). Como `getTodayRecord` usa `.maybeSingle()`, dois registros no mesmo dia UTC fazem a própria query falhar.

4) Feature alcançável em produção: `src/App.tsx:239` — `<Route path="/ponto" element={<ProtectedRoute>...<Attendance /></ProtectedRoute>} />`; sem testes (nenhum arquivo *attendance*.test.*).

AJUSTES AO ACHADO (uma parte do "problema" está desatualizada):
- "Todo o fluxo (record, streak, XP, combo) roda no cliente" — o VALOR do XP já é decidido no banco: `profilesService.addXp` só manda `p_kind`/`p_source_id` (src/services/profilesService.ts:174-181) e a RPC busca `COALESCE(s.xp_punctual_checkin, 15)` exigindo o fato `AND ar.is_punctual` (supabase/migrations/20261230000000_economia_valor_no_servidor.sql:157-165). Ou seja: o cliente não escolhe quanto, mas escolhe SE foi pontual — e é exatamente esse flag que o servidor usa como prova. O achado continua válido; o rótulo "XP no cliente" não.
- Agravante não citado: o fato forjável não depende do relógio. A RLS congelada de produção permite insert direto com `is_punctual=true` e manipulação livre do streak: `CREATE POLICY "Users can insert own attendance" ... FOR INSERT ... WITH CHECK ((auth.uid() = user_id))` e `CREATE POLICY "Users can manage own streaks" ... FOR ALL ... USING ((auth.uid() = user_id))` (supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:750 e :755), mais `GRANT UPDATE, DELETE ON TABLE public.attendance_records TO authenticated;` (mesma migration, :1429). Como cada novo registro gera um `source_id` novo em `economy_grants`, dá para repetir o crédito de 15 XP N vezes.

Severidade mantida em P1 (não inflada): exploração exige usuário autenticado agindo de má-fé e o valor por evento é pequeno; o bug de fuso, porém, atinge todo mundo que bate ponto depois das 21:00 BRT sem nenhuma má-fé. Não é P0 por não haver exposição de dado nem quebra geral do app.

NÃO VERIFICADO: o timezone da sessão Postgres em produção (assumi UTC, padrão Supabase). Se estivesse em America/Sao_Paulo, os limites sem offset passariam a ser locais e o desalinhamento com `today` (data UTC) seria ainda pior — em nenhum cenário a janela coincide com o dia local.

</details>

---

## Fase 2 — Segurança do front e do perímetro

### 19. [P2] Validar domínio e formato do videoId do YouTube antes de montar o iframe

- **Onde:** `src/components/lms/ModuleViewer.tsx:82` · Injeção em URL / iframe
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const isYoutube = videoUrl.includes("youtube.com") || videoUrl.includes("youtu.be");
...
const videoId = videoUrl.includes("youtu.be") ? videoUrl.split("/").pop() : new URL(videoUrl).searchParams.get("v");
...
src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`}
```

**Problema.** includes() aceita 'https://evil.com/?x=youtube.com'. O id para youtu.be é o último segmento cru (inclui '?si=...' e '/../'), e pode ser null (URL sem ?v=), gerando /embed/null. Um valor como 'abc?autoplay=0&x=' ou '../playlist' altera o caminho do embed. new URL() lança em URL inválida e derruba o módulo sem try/catch.

**Impacto.** Conteúdo de trilha editado por admin pode quebrar a tela do módulo ou embutir páginas inesperadas do domínio youtube.com; o colaborador vê tela branca/ErrorBoundary no meio da trilha.

**Correção.**

Parsear com new URL() em try/catch, exigir hostname in {www.youtube.com, youtube.com, youtu.be}, extrair o id e validar /^[\w-]{11}$/; usar youtube-nocookie.com e adicionar referrerPolicy e sandbox ao iframe. Ref: MDN iframe sandbox.

**Risco da correção.** URLs antigas fora do padrão deixam de reproduzir; mostrar mensagem de vídeo indisponível.

**Aceite.** Testes: 'https://evil.com/?q=youtube.com' e 'youtu.be/' não renderizam iframe; 'https://youtu.be/dQw4w9WgXcQ?si=x' renderiza embed/dQw4w9WgXcQ.

### 20. [P2] Restringir o parâmetro ?redirect= a caminhos internos antes de navegar

- **Onde:** `src/pages/Auth.tsx:107` · Open redirect
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const redirect = new URLSearchParams(window.location.search).get("redirect") || "/";
navigate(redirect, { replace: true });
```

**Problema.** O valor vem direto da query e vai para navigate sem validar. Hoje o React Router trata a maioria como rota interna (o impacto de navegação externa é limitado), mas valores como '//evil.com', '/\evil.com' ou 'javascript:' dependem do comportamento da versão do router e podem levar a rota inexistente ou, em versões/ramos que usam window.location, a destino externo. O ProtectedRoute (linha 69) gera o link com encodeURIComponent, então o mesmo parâmetro é tratado como confiável em dois pontos.

**Impacto.** Link de phishing 'task-gifts-v2.vercel.app/auth?redirect=...' pode mandar o colaborador, já autenticado, para destino não intencional; risco principal é reputacional e de confiança no domínio.

**Correção.**

Criar safeRedirect(raw): aceitar só strings que comecem com '/' e não com '//' nem '/\', sem ':' no primeiro segmento; senão '/'. Usar em Auth.tsx:107. Ref: OWASP Unvalidated Redirects Cheat Sheet.

**Risco da correção.** Mínimo; manter caminhos com query (?tab=) válidos.

**Aceite.** Teste vitest: '//evil.com', 'https://evil.com', '/\\evil.com', 'javascript:alert(1)' retornam '/'; '/trails/abc?x=1' é preservado.

### 21. [P2] Abrir apenas URLs de notificação permitidas em vez de qualquer http(s) vindo do banco

- **Onde:** `src/components/NotificationCenter.tsx:204` · Navegação a partir de dado não confiável
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
if (/^https?:\/\//i.test(url)) {
  window.open(url, "_blank", "noopener,noreferrer");
} else {
  navigate(url);
}
```

**Problema.** A url vem de notification.data.url (src/lib/notificationUrl.ts:47: 'const explicita = texto(data?.url); if (explicita) return explicita;'), campo jsonb escrito por triggers, edge functions e, conforme RLS, possivelmente por qualquer usuário que insira notificações para outro. Nada limita o host; o clique abre qualquer site em nova aba, e a URL relativa vai para navigate sem checar '//'.

**Impacto.** Notificação forjada ('Seu prêmio chegou') leva o colaborador a site de phishing a partir de uma tela de confiança.

**Correção.**

Em resolveNotificationUrl, aceitar apenas caminhos que começam com uma rota conhecida (ROTA_POR_TIPO ou prefixos de App.tsx) e, para http(s), uma allowlist de hosts (taskgifts/promobrindes). Confirmar no banco que INSERT em notifications não é aberto a authenticated.

**Risco da correção.** Notificações antigas com link externo legítimo deixam de abrir; listar hosts válidos antes.

**Aceite.** Teste em src/test/notificationUrl.test.ts: data.url='https://evil.com' retorna null; '/trails/1' passa.

### 22. [P2] Fazer o ErrorBoundary reportar ao Sentry e não manter stack/PII só em console e memória

- **Onde:** `src/services/loggingService.ts:84` · Observabilidade / PII
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
console.error(this.formatMessage(context, message), error ?? '');
...
// In production, you could send errors to an external service here
// Example: sendToErrorTracking(entry);
```

**Problema.** logger.error nunca chama Sentry (grep 'Sentry.' em src só acha requestId.ts e main.tsx). O ErrorBoundary (ErrorBoundary.tsx:29) depende desse logger, então crash de render em produção não chega ao Sentry, apesar de o DSN estar configurado. Em contrapartida, error/data completos (objetos de erro do Supabase com e-mail, ids, SQL) vão para console.error no navegador de qualquer usuário e ficam no array in-memory this.logs sem redação.

**Impacto.** Bugs de tela branca em produção ficam invisíveis para o time; ao mesmo tempo dados pessoais aparecem no console do usuário.

**Correção.**

No logger.error chamar Sentry.captureException(error instanceof Error ? error : new Error(message), { tags: { context } }) (e extra redigido); criar função redact() para chaves email/token/password/authorization antes de console e buffer; e em produção suprimir o payload do console. Ref: docs.sentry.io/platforms/javascript/guides/react/ (error boundary).

**Risco da correção.** Aumenta volume no Sentry; usar ignoreErrors existente e sample rate.

**Aceite.** Forçar um throw em componente em preview e ver o evento no Sentry; teste unitário prova que {email:'a@b.c'} aparece como [redacted] no console.

### 23. [P2] Adicionar scrubbing de PII e do token de reset em beforeSend/URLs do Sentry

- **Onde:** `src/main.tsx:64` · PII em Sentry
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
beforeSend(event, hint) {
  // Não enviar erros originados de extensões do browser.
  ...
  return event;
},
urlQueryParams: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
```

**Problema.** beforeSend só filtra extensões; não remove event.request.url nem breadcrumbs. O link de reset é /reset-password?token=<uuid> (ResetPassword.tsx:73 usa searchParams.get('token')) e o auth callback traz access_token no hash; ambos entram em event.request.url, breadcrumbs de navegação e no Replay, e o deny de urlQueryParams lista padrões de header/IP, não 'token', 'access_token', 'email'. Um erro na tela de reset envia o token de redefinição ao Sentry.

**Impacto.** Qualquer pessoa com acesso ao projeto Sentry pode redefinir a senha de um colaborador enquanto o token estiver válido (reset_password_with_token é executável por anon).

**Correção.**

No beforeSend e beforeBreadcrumb, normalizar URLs removendo query/hash (new URL(u); u.search=''; u.hash=''), e trocar urlQueryParams.deny por ['token','access_token','refresh_token','email','code']. Ref: docs.sentry.io/platforms/javascript/data-management/sensitive-data/.

**Risco da correção.** Perde parâmetros úteis de depuração em URLs; aceitável.

**Aceite.** Evento de teste com URL /reset-password?token=abc chega ao Sentry como /reset-password sem query.

### 24. [P2] Aplicar o bloqueio de login no servidor: o lockout é só uma checagem do formulário

- **Onde:** `src/pages/Auth.tsx:137` · Rate limit só no cliente
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
if (view === "login") {
  const lockoutStatus = await checkLockout();
  if (lockoutStatus?.is_locked) {
    toast.error(`Conta bloqueada. Tente em ...`);
    return;
  }
}
```

**Problema.** A checagem check_login_lockout e o registro de falhas (log_login_attempt, com p_ip_address: null em useLoginLockout.ts) rodam no navegador. Um script que chame supabase.auth.signInWithPassword ou /auth/v1/token direto não consulta o lockout nem registra a tentativa, então força-bruta de senha não é limitada. O IP também não é enviado, então não há bloqueio por IP.

**Impacto.** Credential stuffing contra colaboradores e admins sem nenhum freio efetivo além do rate limit padrão do Supabase Auth.

**Correção.**

A correção proposta está certa na direção, mas incompleta e com um risco não declarado que quebraria o login em produção:

1. CAPTCHA: NÃO ligue hCaptcha/Turnstile no painel do Supabase sem mexer no front primeiro. Não existe `captchaToken` em nenhum lugar de `src/` (grep por `captchaToken|hcaptcha|turnstile` em `src/` e `supabase/` = zero resultados), e a chamada em `src/pages/Auth.tsx:150` é `signInWithPassword({ email, password })` sem `options.captchaToken`. Ligar o CAPTCHA primeiro = 100% dos logins falham. Ordem obrigatória: widget + `options: { captchaToken }` no `signInWithPassword` em branch mergeada e deployada, só então habilitar no painel.

2. Enforcement server-side: usar o Auth Hook `password_verification_attempt` (Postgres function + `[auth.hook.password_verification_attempt]` no `config.toml` e no painel), que devolve `{"decision":"reject","message":"..."}`. Duas limitações a desenhar: (a) o hook recebe `user_id`, não e-mail — a função precisa resolver o e-mail via `auth.users` antes de consultar o lockout, ou o `check_login_lockout(p_email text)` atual não serve; (b) o hook só dispara para usuário existente, então tentativa contra e-mail inexistente continua não contada — o registro de tentativas por e-mail inválido segue sendo só do cliente.

3. Rate limit por IP: fazer no painel (Auth > Rate Limits), não via `p_ip_address` do hook — o `p_ip_address: null` de `src/hooks/useLoginLockout.ts:56` não tem conserto confiável no cliente (header de IP é falsificável). Bloqueio por IP real só com rate limit do GoTrue ou WAF.

4. Manter o lockout do cliente apenas como UX, como já proposto.

Critério de aceite ajustado: além do 429/bloqueio via curl, verificar que a UI continua logando (o item 1 é o que mais quebra) e que o lockout do hook não tranca o admin em loop quando `reset_login_attempts` só roda com sessão `authenticated` (`supabase/migrations/20261226120000_revoga_execute_anon_security_definer.sql:42`) — se o hook rejeitar antes de existir sessão, o contador nunca zera por login bem-sucedido e o desbloqueio passa a depender só da expiração por tempo.

**Risco da correção.** Limites agressivos podem bloquear escritórios atrás de um IP único (NAT); calibrar por e-mail e IP.

**Aceite.** 100 chamadas seguidas de signInWithPassword com senha errada via curl passam a retornar 429/bloqueio sem passar pela UI.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual, com severidade rebaixada para P2.

Evidência lida:
- `src/pages/Auth.tsx:140-146`: `if (view === "login") { const lockoutStatus = await checkLockout(); if (lockoutStatus?.is_locked) { toast.error(\`Conta bloqueada. Tente em ${Math.ceil(lockoutStatus.remaining_seconds / 60)} min.\`); return; } }` — o trecho existe (a linha 137 é `const handleSubmit = async (e: React.FormEvent) => {`, a checagem está em 141-145).
- `src/pages/Auth.tsx:150`: `const { error, data } = await supabase.auth.signInWithPassword({ email, password });` e `:152` `const lr = await logFailedAttempt(error.message);` — ambos no navegador, depois do `return` do lockout. Quem chamar `/auth/v1/token` direto nunca passa por esse `if`.
- `src/hooks/useLoginLockout.ts:28` `supabase.rpc("check_login_lockout", ...)` e `:54-56` `supabase.rpc("log_login_attempt", { ... p_ip_address: null, ...})` — confirmado: contador alimentado pelo cliente e sem IP, logo não há bloqueio por IP nem por tentativa feita fora da UI.
- Nenhum enforcement no servidor: `supabase/config.toml` (lido inteiro) não tem bloco `[auth.hook.*]` — só `project_id`, `[db] major_version = 17` e nove blocos `[functions.X] verify_jwt = false`. Nenhum arquivo em `supabase/` menciona `password_verification_attempt`/`auth.hook`.
- `supabase/migrations/20261226120000_revoga_execute_anon_security_definer.sql:97-98`: `anon_ok text[] := ARRAY['check_login_lockout','log_login_attempt','request_password_reset', ...]` — as duas RPCs continuam executáveis por `anon` justamente porque são o "fluxo pré-login" do cliente; nada as invoca do lado do GoTrue.
- Mitigação parcial não refutante: o mesmo arquivo (`:39-42`) já fechou `reset_login_attempts` para `anon`, então o atacante não zera o contador — mas isso só protege o registro, não impede o login fora da UI.

Por que P2 e não P1: o freio real que resta é o rate limit default do GoTrue por IP (o próprio campo `problema` admite), e o bloqueio nunca foi barreira criptográfica — ainda exige adivinhar a senha. É "segurança de fachada" (a UI promete lockout em 5 tentativas que o servidor não aplica) e cegueira de telemetria para ataque fora da UI, não um bypass de autenticação. Não há exploração direta sem senha válida.

Ponto adjacente que NÃO é este achado (não relatado aqui): em `src/pages/Auth.tsx:158-164` o 2FA só é consultado depois de `signInWithPassword` já ter devolvido sessão (`await supabase.auth.signOut()` em seguida) — também client-side. Achado separado, mais grave.

</details>

---

## Fase 3 — Integração Supabase e edge functions

### 25. [P2] Corrigir o 'hoje' do check-in (fuso UTC) e o maybeSingle que quebra com mais de um registro

- **Onde:** `src/services/attendanceService.ts:113` · bug-de-dados
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
const today = new Date().toISOString().split('T')[0];
...
.gte('check_in', `${today}T00:00:00`)
.lte('check_in', `${today}T23:59:59`)
.order('check_in', { ascending: false })
.maybeSingle();
```

**Problema.** O dia é calculado em UTC (Brasil é UTC-3): depois das 21h locais 'hoje' já é amanhã, e o range sem offset corta o dia errado. Além disso `.order()` não limita linhas e maybeSingle devolve erro PGRST116 quando há 2+ registros no dia (checkIn não tem guarda de unicidade, a linha 160 apenas insere). O erro é relançado (`if (error) throw error`) e a tela de ponto quebra.

**Impacto.** Colaborador vê 'ainda não fez check-in' ou erro na tela de ponto; o streak de pontualidade fica errado perto da virada do dia.

**Correção.**

Só front, sem DDL (DDL em produção = chamar o dono, AGENTS.md).

1) `src/services/attendanceService.ts:112-126` — usar o dia local e um range fechado-aberto com offset explícito (o repo já assume UTC-3 fixo: `src/lib/pushOutbox.ts:85` "America/Sao_Paulo e' UTC-3 fixo"; e já usa este formatador em `src/hooks/useLuckyWheel.ts:53`):
```ts
const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
const today = fmt.format(new Date());
const tomorrow = fmt.format(new Date(Date.now() + 86400000));
...
  .gte('check_in', `${today}T00:00:00-03:00`)
  .lt('check_in', `${tomorrow}T00:00:00-03:00`)
  .order('check_in', { ascending: false })
  .limit(1)
  .maybeSingle();
```
O offset explícito elimina a dependência do TimeZone da sessão; `.limit(1)` mata o PGRST116 (corrige de tabela a tela de ponto e o `checkOut`, que chama `getTodayRecord` na linha 302).

2) `src/services/attendanceService.ts:143-171` — antes do insert, `const existing = await this.getTodayRecord(userId); if (existing) throw new Error('Check-in de hoje já registrado');` (ou retornar o registro existente sem XP/streak). Hoje a única trava é a UI; com isso o segundo clique não cria linha nem reseta `current_streak`.

3) Mesmo tratamento em `getTeamAttendance` (linha 322 e range 329-330), para o painel do gestor não listar o dia errado depois das 21h.

4) Opcional, e só com aval do dono (migration + limpeza de duplicatas): `CREATE UNIQUE INDEX IF NOT EXISTS attendance_records_user_day_uniq ON public.attendance_records (user_id, ((timezone('America/Sao_Paulo', check_in))::date));` — esta expressão é IMMUTABLE; a do achado (`check_in::date AT TIME ZONE ...`) falha no CREATE INDEX. Exige deduplicar antes e tratar `23505` no `checkIn` como "já registrado".

Aceite: às 22h em America/Sao_Paulo `getTodayRecord` devolve o registro da manhã (tela mostra "Em expediente desde HH:mm"); com duas linhas no mesmo dia a consulta devolve a mais recente em vez de erro; segundo clique em check-in não insere linha nova.

**Risco da correção.** O unique index exige limpar duplicatas antes (migration).

**Aceite.** Às 22h em America/Sao_Paulo getTodayRecord devolve o registro do dia local; segundo clique em check-in não cria linha nova.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual, com duas correções ao achado (severidade e correção proposta).

Trecho existe, literal, em src/services/attendanceService.ts:112-126:
`async getTodayRecord(userId: string): Promise<AttendanceRecord | null> {` / `const today = new Date().toISOString().split('T')[0];` / `.gte('check_in', \`${today}T00:00:00\`)` / `.lte('check_in', \`${today}T23:59:59\`)` / `.order('check_in', { ascending: false })` / `.maybeSingle();` / `if (error) throw error;`.

1) Dia em UTC: confirmado. `toISOString()` dá a data UTC, e os literais `...T00:00:00` não têm offset, então o Postgres os interpreta no TimeZone da sessão (UTC por padrão no Supabase — NÃO VERIFICADO ao vivo: o MCP do projeto eidsaqymojyuhprobfpn não está nesta sessão). Resultado: das 21h às 23h59 locais a janela consultada é "21:00 de hoje até 20:59 de amanhã" local, e o check-in da manhã fica fora dela.
2) Falta de guarda de unicidade: confirmado. `supabase/migrations/20251213022800_5c4135c0-8a6d-4241-8fc3-b7b0d389fb3f.sql:2-11` cria `attendance_records` sem UNIQUE (só `id` PRIMARY KEY); `attendance_streaks` tem UNIQUE em `user_id` (linha 29), `attendance_records` não. Nenhuma migration posterior adiciona índice/constraint nessa tabela (grep por unique/index/constraint em `supabase/migrations/*.sql` só retorna o CREATE TABLE). `checkIn` (linha 160-171) insere direto, sem consultar `getTodayRecord`.
3) `.order(...)` sem `.limit(1)` + `maybeSingle()`: confirmado — com 2+ linhas na janela o PostgREST devolve PGRST116 e o `throw` da linha 124 sobe.
4) Alcançável em produção: rota registrada em `src/App.tsx:239` (`/ponto` → `Attendance`), e a tela consome o hook (`src/hooks/useAttendance.ts:39` → `attendanceService.getTodayRecord`).
5) Não há guarda em outro lugar: as únicas travas são de UI e dependem exatamente do dado quebrado — `src/pages/Attendance.tsx:94` (`disabled={!!todayRecord?.check_in || checkIn.isPending}`) e `src/components/AttendanceModule.tsx:58,170` (`const hasCheckedIn = !!todayRecord;` / `{!hasCheckedIn ? (`). Se `getTodayRecord` devolve null (bug 1) ou erra (bug 3), o botão volta a ficar ativo. Não existe teste de attendance (nada em src/**/*attendance* além de serviço/hook/UI; nenhum arquivo de teste).

AJUSTE 1 — impacto no streak está inflado: as linhas 182/189 (`now.toISOString().split('T')[0]`, `yesterdayStr`) só divergem do dia local para check-in depois das 21h, e às 21h `isPunctual` é falso com `work_start_time` padrão `'08:00:00'` (migration linha 17; fallback em attendanceService.ts:75). Logo o ramo que grava `last_punctual_date` (linha 213) roda de manhã, quando data UTC = data local: hoje é inerte (viraria bug real só com turno noturno em `attendance_settings`). O dano concreto é a tela de ponto mostrar "não fez check-in"/`--:--` todo dia das 21h às 24h, mais linha duplicada e `current_streak = 0` (linha 263-271) se o colaborador clicar nesse intervalo.

AJUSTE 2 — a correção proposta erra o índice: `unique index (user_id, (check_in::date AT TIME ZONE 'America/Sao_Paulo'))` não compila como índice: `timestamptz::date` depende do GUC TimeZone (STABLE, não IMMUTABLE) e o `AT TIME ZONE` está na ordem errada (aplicado ao `date` já convertido). O `.gte(start.toISOString())` da correção também omite a coluna. Detalhe adicional não citado: o mesmo padrão UTC está em `getTeamAttendance` (attendanceService.ts:322, `const targetDate = date || new Date().toISOString().split('T')[0];` + range nas linhas 329-330).

</details>

### 26. [P2] Não marcar a edge function como indisponível por 404 de negócio

- **Onde:** `src/lib/requestId.ts:175` · edge-functions
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
// Remember 404 so subsequent calls short-circuit instead of retrying.
if (lastError.status === 404) {
  markEdgeUnavailable(fnName);
  break;
}
```

**Problema.** Qualquer 404 vira 'função não deployada' e é gravado em sessionStorage pela sessão toda. Mas edges devolvem 404 de negócio: reward-approval-review (`json({ error: "Pedido não encontrado" }, 404)`, index.ts:136) e generate-quiz-questions (`{ error: 'Trail not found' }`, status 404). Um único pedido inexistente (ou trilha apagada) desliga a análise de risco de compra ou o gerador de quiz para todas as chamadas seguintes, com a mensagem 'desabilitada'.

**Impacto.** Gestor vê a análise de risco/IA indisponível até fechar a aba, sem causa visível.

**Correção.**

Distinguir "função ausente" (gateway) de "recurso de negócio ausente" por marcador do gateway, não por payloadCode (que é null nos dois casos).

Opção A (mínima, 2 arquivos):
1. src/lib/edgeErrors.ts — em `readContext`/`describeEdgeError`, expor o shape do gateway. Acrescentar `functionMissing?: boolean` a EdgeErrorInfo (edgeErrors.ts:36-52) e setá-lo em describeEdgeError (:220+) quando `status === 404` e o corpo não tiver `error` mas tiver `code === "NOT_FOUND"` (corpo do gateway: `{"code":"NOT_FOUND","message":"Requested function was not found"}`). Isso exige ampliar EdgeErrorPayload (:30-34) com `code?: unknown`.
2. src/lib/requestId.ts:177 — `if (lastError.status === 404 && lastError.functionMissing === true) { markEdgeUnavailable(fnName); break; }` e, para 404 de negócio, só `break` (sem marcar; já é `retryable: false`).

Opção B (complementar, resolve a raiz do contrato): fazer as duas edges devolverem 404 só para "função inexistente" e usar 422 (validation.ts/parseJsonBody) ou 409 — como webhook-ping já faz — para not-found de negócio em reward-approval-review/index.ts:136 e generate-quiz-questions/index.ts:48-52. Exige ajustar as mensagens dos chamadores (purchaseGovernanceService.analyzeRisk e AIQuestionGenerator) e é deploy de edge (deploy manual, sem workflow).

Testes a adicionar em src/test/invokeEdgeSafe.simulation.test.ts (não existe src/test/requestId.test.ts): (a) 404 com corpo `{error:'Pedido não encontrado'}` → isEdgeAvailable(fn) permanece null; (b) 404 com corpo `{code:'NOT_FOUND',message:'Requested function was not found'}` → isEdgeAvailable(fn) === false. Rodar `npx vitest run src/test/invokeEdgeSafe.simulation.test.ts`.

**Risco da correção.** Baixo; adicionar teste em requestId.test para 404 com payload de negócio.

**Aceite.** 404 com `{error:'Pedido não encontrado'}` não altera isEdgeAvailable; 404 do gateway continua curto-circuitando.

<details><summary>Veredito da verificação</summary>

Defeito existe e não é tratado em outro lugar — mas a correção proposta é inoperante e a severidade está inflada.

CONFIRMADO (lido no HEAD 6bde6fc):
1. src/lib/requestId.ts:176-180 exatamente como citado: `if (lastError.status === 404) { markEdgeUnavailable(fnName); break; }`.
2. 404 de negócio reais: supabase/functions/reward-approval-review/index.ts:136 `if (pErr || !purchase) return json({ error: "Pedido não encontrado" }, 404);` e supabase/functions/generate-quiz-questions/index.ts:48-52 `JSON.stringify({ error: 'Trail not found' })` com `{ status: 404 ... }`. São os dois únicos 404 em supabase/functions (grep ", 404" + "status: 404").
3. Os dois chamadores passam por invokeEdgeSafe: src/services/purchaseGovernanceService.ts:83-85 (`invokeEdgeSafe<...>("reward-approval-review", { body: { purchase_id } })`) e src/components/quiz/AIQuestionGenerator.tsx:52-57 (`invokeEdgeSafe<...>("generate-quiz-questions", ...)`).
4. Persistência confirmada: markEdgeUnavailable grava false em sessionStorage "edge-availability" (src/lib/edgeAvailability.ts:86-92); invokeEdgeSafe:146 curto-circuita com mensagem `Edge function '<fn>' desabilitada`; nenhum sucesso chama markEdgeAvailable para essas funções (só useAICoach.ts:89,174) e clearEdgeAvailabilityCache (edgeAvailability.ts:113) NÃO é chamado em nenhum ponto de src/ — a sessão não se recupera sozinha.
5. Sem teste cobrindo isso: src/test/invokeEdgeSafe.simulation.test.ts:32 só lista 404 em `nonRetryable`, não verifica markEdgeUnavailable nem 404 com corpo de negócio.

ERRO NA CORREÇÃO PROPOSTA: `lastError.payloadCode === null` não distingue nada. pickPayloadCode só aceita snake_case — src/lib/edgeErrors.ts:89-96: `const PAYLOAD_CODE_PATTERN = /^[a-z][a-z0-9_]{0,39}$/` — então "Pedido não encontrado" e "Trail not found" produzem payloadCode null, igual ao 404 do gateway (`{"code":"NOT_FOUND","message":"..."}`, que nem tem campo `error`). O guard sugerido marcaria indisponível nos mesmos dois casos; o critério de aceite do achado falharia. Além disso EdgeErrorInfo (edgeErrors.ts:36-52) não expõe `payload.code`, então o guard precisa de uma mudança em edgeErrors.ts — a correção como escrita é um patch de 1 linha que não resolve.

SEVERIDADE: P1 inflada → P2. Exige registro inexistente/apagado (purchase_id e trailId vêm de listas da própria UI), o efeito é por função e por aba (sessionStorage), a 1ª chamada ainda mostra a mensagem correta ("Pedido não encontrado") e nenhum dado é corrompido. Não verifiquei a allowlist de produção (não há .env no repo; .env.example:28 lista reward-approval-review e generate-quiz-questions) — o defeito vale para qualquer função allowlistada.

</details>

### 27. [P2] Não repetir automaticamente chamadas de edge com efeito colateral (push, webhook, dispositivo)

- **Onde:** `src/lib/requestId.ts:125` · edge-functions
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const { maxAttempts = 3, ...invokeOptions } = options;
...
if (!lastError.retryable || attempt >= maxAttempts) break;
await new Promise((resolve) => setTimeout(resolve, backoffDelayMs(attempt)));
```

**Problema.** O retry em 5xx/rede vale por padrão para todo POST. send-campaign-push (salesCampaignsService.ts:142), webhook-ping (WebhooksAdmin.tsx:153) e detect-new-device (useDeviceDetection.ts:91) chamam sem maxAttempts. Um 502/timeout após a função já ter enviado os pushes repete o envio com o mesmo requestId, e os colaboradores recebem notificação em duplicidade.

**Impacto.** Push duplicado para a base inteira da campanha e pings de webhook repetidos.

**Correção.**

Inverter o default: `maxAttempts = 1` e passar `maxAttempts: 3` só nas leituras idempotentes (admin-alerts, push-public-key). Para ações com efeito, enviar `Idempotency-Key: requestId` e fazer a edge deduplicar.

**Risco da correção.** Baixo; leituras que dependiam do retry precisam pedir explicitamente.

**Aceite.** Um 503 em send-campaign-push resulta em 1 única requisição (verificável por teste com mock de invoke).

### 28. [P2] Tratar 401 de edge e de PostgREST com refresh e redirecionamento, não só mensagem

- **Onde:** `src/lib/edgeErrors.ts:125` · sessão
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
if (status === 401) {
  return {
    kind: "unauthorized",
    status,
    retryAfterSeconds: null,
    message: "Sessão expirada. Entre novamente para continuar.",
    retryable: false,
```

**Problema.** invokeEdgeSafe nunca tenta supabase.auth.refreshSession() nem reexecuta a chamada. O usuário que perde o token no meio de uma ação (resgate, kudos) recebe só um texto, sem levá-lo ao login. Nas queries diretas ocorre o mesmo: não existe QueryCache.onError que trate 401/JWT expired.

**Impacto.** Ação perdida no meio da tarefa; usuário preso em tela com erro até recarregar manualmente.

**Correção.**

Em invokeEdgeSafe, no ramo `lastError.kind === 'unauthorized'` e `attempt === 1`: `const { error } = await supabase.auth.refreshSession(); if (!error) continue;`; se falhar, `await supabase.auth.signOut()` e navegar para /auth?redirect=. Referência: supabase-js auth.refreshSession.

**Risco da correção.** Evitar laço: no máximo 1 refresh por chamada.

**Aceite.** Teste: 401 seguido de 200 após refresh devolve sucesso com attempts=2; 401 persistente leva a /auth.

### 29. [P2] Configurar o QueryClient: retry sem 4xx e onError global (401/42501)

- **Onde:** `src/components/Providers.tsx:20` · react-query
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
      refetchOnWindowFocus: false,
```

**Problema.** Sem `retry` configurado vale o padrão do TanStack (3 tentativas com backoff) mesmo para erros permanentes: RLS negada (42501), função fora da allowlist (useAdminAlerts.ts:17 lança Error do 'not_found') ou sessão expirada. A tela fica em skeleton por ~7s antes do erro. Não há QueryCache/MutationCache.onError, então erros de sessão não têm tratamento central. Com refetchOnWindowFocus:false, quem volta após horas na aba também não revalida.

**Impacto.** Telas lentas para mostrar erro de permissão e nenhuma reação central a sessão expirada.

**Correção.**

Adicionar `retry: (n, err) => n < 2 && !/^(42501|PGRST301|PGRST116|23505)$/.test((err as {code?:string})?.code ?? '') && ![401,403,404].includes((err as {status?:number})?.status ?? 0)` e `new QueryCache({ onError })` que, para 401/PGRST301 ('JWT expired'), chama signOut e navega para /auth.

**Risco da correção.** Baixo.

**Aceite.** Query que retorna 42501 mostra erro em até 1s, sem retries; JWT expirado leva a /auth.

### 30. [P2] Adicionar filtro aos canais realtime de duelos, ligas, quiz, kudos e eventos sazonais

- **Onde:** `src/hooks/useDuels.ts:22` · realtime/performance
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
.channel("duels-changes")
.on(
  "postgres_changes",
  {
    event: "*",
    schema: "public",
    table: "direct_duels",
  },
```

**Problema.** O canal não filtra por usuário: qualquer duelo da empresa invalida as queries de todos. Mesmo padrão em useLeagues.ts:47 (league_members sem filtro por liga), useQuizScores.ts:30 (qualquer score invalida o ranking), useKudos.ts:41 (todo INSERT em kudos chega a todos) e useSeasonalEvents.ts:32. Em useRecentKudos o toast só dispara quando to_user_id bate, mas o evento já foi entregue e o refetch já foi feito.

**Impacto.** Tráfego Realtime e refetches desnecessários proporcionais ao tamanho da empresa.

**Correção.**

Em postgres_changes usar `filter: \`challenger_id=eq.${userId}\`` (e um segundo .on para opponent_id, como useWeeklyChallenge.ts já faz) e `filter: \`league_id=eq.${leagueId}\``; para kudos, `filter: \`to_user_id=eq.${user.id}\``.

**Risco da correção.** Baixo; confirmar que as colunas são filtráveis (sem REPLICA IDENTITY especial para INSERT/UPDATE).

**Aceite.** Evento de duelo entre terceiros não dispara refetch no cliente (conferir na aba Network).

### 31. [P2] Evitar canal realtime duplicado e toast duplicado quando useRecentKudos monta em dois componentes

- **Onde:** `src/hooks/useKudos.ts:35` · realtime/duplicidade
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const channel = supabase
  .channel("kudos-realtime")
  .on(
    "postgres_changes",
    {
      event: "INSERT",
```

**Problema.** useRecentKudos(100) em KudosRanking.tsx:27 e useRecentKudos(10) em PeerRecognition.tsx:96 criam, cada um, um canal com o mesmo nome fixo e cada um registra o toast 'Você recebeu um reconhecimento!'. Quando as duas telas estão montadas juntas, o usuário recebe dois toasts por kudos; no supabase-js topics repetidos compartilham o mesmo join no servidor, e o cleanup de um componente pode remover o canal que o outro ainda usa. Além disso invalida apenas kudosKeys.recent(limit), deixando received/count desatualizados.

**Impacto.** Toast em dobro e atualizações inconsistentes na tela de reconhecimento.

**Correção.**

Mover a assinatura para um único provider/hook montado uma vez (por exemplo no GamificationProvider) com nome único por usuário `kudos:${user.id}`, filtro `to_user_id=eq.${user.id}`, e invalidar `kudosKeys.all`. Os componentes ficam apenas com useQuery.

**Risco da correção.** Baixo.

**Aceite.** Com as duas telas abertas, um kudos recebido gera 1 toast e atualiza listas e contadores.

### 32. [P2] Não enviar 'Bearer undefined' nem ignorar 401 nos fetch diretos do AI Coach e do dashboard de equipe

- **Onde:** `src/components/manager/TeamCompetencyDashboard.tsx:71` · edge-functions
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/trail-recommendations`, {
  method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
```

**Problema.** Este fetch (e os dois de useAICoach.ts:79 e :160) fogem do invokeEdgeSafe: não passam pela allowlist, não geram x-request-id/Sentry (TeamCompetencyDashboard), não distinguem 401 (mensagem genérica 'Erro ao buscar recomendações') e, sem sessão, mandam literalmente `Bearer undefined`. O mesmo endpoint trail-recommendations é chamado via invokeEdgeSafe em TrailRecommendations.tsx:54, então o comportamento diverge entre duas telas.

**Impacto.** Gestor vê erro genérico quando a sessão expira e o suporte não consegue correlacionar a falha (sem requestId).

**Correção.**

No TeamCompetencyDashboard trocar por `const { data, error } = await invokeEdgeSafe<RecommendationsResponse>('trail-recommendations', { body: { userId } }); if (error) throw new Error(error.message);`. No useAICoach manter fetch (streaming SSE não cabe em functions.invoke), mas obter o token fresco com `(await supabase.auth.getSession()).data.session?.access_token`, abortar se for null e mapear status via describeEdgeError(resp).

**Risco da correção.** Baixo.

**Aceite.** Sem sessão, nenhum fetch sai com 'Bearer undefined'; 429/402/401 mostram a mensagem canônica de edgeErrors.

### 33. [P2] Corrigir o rollback de mensagem no AI Coach quando o stream falha depois de começar

- **Onde:** `src/hooks/useAICoach.ts:254` · bug-de-estado
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
logger.apiError("sendMessage", e, "AI Coach");
setError(e instanceof Error ? e.message : "Erro ao enviar mensagem");
// Remove the user message if there was an error
setMessages(prev => prev.slice(0, -1));
```

**Problema.** O comentário diz que remove a mensagem do usuário, mas slice(0,-1) remove a última mensagem do estado. Se o stream falhou depois do primeiro chunk (upsertAssistant já anexou a resposta parcial), o que sai é a resposta parcial; a pergunta fica na tela sem resposta, e o histórico em memória diverge do gravado (o save só ocorre no sucesso, linha 235-ish). Se `!resp.ok` ocorre antes, funciona por coincidência.

**Impacto.** Conversa com mensagem do usuário órfã e resposta cortada some sem explicação.

**Correção.**

Guardar o comprimento antes do envio: `const baseLen = messages.length;` e no catch `setMessages(prev => prev.slice(0, baseLen))`; ou manter a parcial e marcar `error: true` para exibir 'Tentar novamente'.

**Risco da correção.** Baixo.

**Aceite.** Teste: stream que lança no meio deixa o estado com o mesmo conteúdo de antes do envio.

### 34. [P2] Guardar URL pública estável (ou o path) do logo da organização, não uma signed URL de 1 ano

- **Onde:** `src/services/organizationService.ts:93` · storage
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const ext = file.name.split(".").pop() ?? "png";
const path = `${orgId}/${kind}-${Date.now()}.${ext}`;
const { error } = await supabase.storage.from("org-assets").upload(path, file, {
  upsert: true,
...
const { data } = await supabase.storage.from("org-assets").createSignedUrl(path, 60 * 60 * 24 * 365);
```

**Problema.** A URL assinada com validade de 1 ano é salva no registro da organização: depois de 12 meses o logo/favicon quebra em todas as telas, sem aviso. O nome inclui Date.now(), então `upsert: true` nunca substitui nada e cada troca deixa um arquivo órfão no bucket. A extensão vem do nome do arquivo (sem sanitizar; só a UI valida tamanho em OrganizationSettings.tsx:103 e o atributo accept, que não impede upload via API).

**Impacto.** Marca da empresa some do app em 1 ano; bucket acumula lixo.

**Correção.**

Tornar o bucket org-assets público para leitura (logo não é segredo) e salvar `supabase.storage.from('org-assets').getPublicUrl(path).data.publicUrl`; usar nome fixo `${orgId}/${kind}.${ext}` com upsert real e `cacheControl`. Validar `file.type` contra allowlist no service e restringir mimetypes/tamanho no bucket (allowed_mime_types, file_size_limit).

**Risco da correção.** Baixo; migração dos logos atuais (regravar URLs).

**Aceite.** Logo carrega sem token e uma segunda troca substitui o arquivo em vez de criar outro.

### 35. [P2] Tratar falha de getSession e SIGNED_OUT no AuthProvider (loading eterno e cache do usuário anterior)

- **Onde:** `src/hooks/useAuth.tsx:29` · sessão
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
supabase.auth.getSession().then(({ data: { session } }) => {
  if (mounted) {
    setSession(session);
    setUser(session?.user ?? null);
    setLoading(false);
  }
});
```

**Problema.** A promise não tem .catch: se getSession rejeitar (localStorage bloqueado, JSON corrompido), `loading` fica true para sempre e o app para na tela de carregamento. O listener de onAuthStateChange (linha 38) ignora `_event`: em SIGNED_OUT por refresh de token falho a sessão vai a null, mas o cache do React Query continua com os dados do usuário anterior e nenhuma rota é redirecionada além do que cada guarda fizer. O signOut manual só limpa por recarga forçada de página (linha 118).

**Impacto.** Tela travada em cenários de storage corrompido; dados do usuário anterior permanecem em memória num PC compartilhado após expirar a sessão.

**Correção.**

`getSession().then(...).catch(() => {}).finally(() => mounted && setLoading(false))` e no listener: `if (event === 'SIGNED_OUT') { queryClient.clear(); }` (AuthProvider está dentro do QueryClientProvider, via useQueryClient). Referência: supabase.com/docs/reference/javascript/auth-onauthstatechange.

**Risco da correção.** Baixo.

**Aceite.** Com localStorage lançando exceção a tela de login aparece; ao expirar a sessão queryClient.getQueryCache().getAll() fica vazio.

### 36. [P2] Trocar .single() por .maybeSingle() onde zero linhas é caso normal

- **Onde:** `src/services/trailsService.ts:235` · tratamento-de-erro
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
.update({
  completed_at: new Date().toISOString(),
  score: score ?? null,
})
.eq("user_id", userId)
.eq("module_id", moduleId)
.select()
.single();
```

**Problema.** 91 usos de .single() em src/services (grep). Em UPDATE/SELECT com filtro, 0 linhas (RLS filtrando silenciosamente, registro removido) vira PGRST116 genérico. Exemplos: profilesService.ts:153 (update de perfil), trailsService.ts:235 e :279, twoFactorService.ts:102/142, notificationsService.ts:101.

**Impacto.** Erro opaco e sem distinção entre 'não existe' e 'sem permissão' nas telas de perfil, trilha e 2FA.

**Correção.**

Em UPDATE/SELECT por filtro usar `.maybeSingle()` e `if (!data) throw new NotFoundError(...)`; reservar `.single()` para INSERT...select. Aplicar na lista de até 10 arquivos: profilesService, trailsService, twoFactorService, notificationsService, feedbackService, rbacService, quizService, pulseSurveysService, announcementsService, demographicsService.

**Risco da correção.** Médio-baixo: callers que dependem do throw precisam do novo erro.

**Aceite.** Atualizar perfil sem permissão devolve erro 'sem permissão/não encontrado' em PT-BR, não PGRST116.

### 37. [P2] Tratar status do canal realtime (CHANNEL_ERROR/TIMED_OUT) e refazer fetch ao reconectar

- **Onde:** `src/hooks/useLeagues.ts:58` · realtime/reconexão
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
```

**Problema.** 20 chamadas `.subscribe()` sem callback (grep); só useNotifications.ts:120 usa `.subscribe((status) => ...)`. Se o websocket cair (rede móvel, aba em segundo plano, token renovado), nenhum hook fica sabendo e eventos perdidos durante a queda nunca são recuperados: ranking de liga, kudos e feed ficam velhos até o staleTime de 5 min vencer (Providers.tsx:20), e refetchOnWindowFocus está desligado.

**Impacto.** Ranking e notificações desatualizados sem indicação para o usuário.

**Correção.**

Criar helper `useRealtimeInvalidate(channelName, tables, queryKeys)` que passa `(status) => { if (status === 'SUBSCRIBED' && wasDown.current) queryClient.invalidateQueries(...); wasDown.current = status !== 'SUBSCRIBED' }` e use-o nos hooks. Referência: supabase.com/docs/guides/realtime (subscribe status callback).

**Risco da correção.** Baixo.

**Aceite.** Derrubar a rede por 30s e restaurar dispara um refetch das queries do hook.

### 38. [P2] Substituir auth.getUser() (chamada de rede) por sessão em memória nos serviços

- **Onde:** `src/services/checkinsService.ts:70` · performance/sessão
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
const { data: { user } } = await supabase.auth.getUser();
if (!user) throw new Error("Not authenticated");
```

**Problema.** auth.getUser() faz um GET a /auth/v1/user em toda chamada. São 67 ocorrências em src (pushSubscriptionService 7, salesCampaignsService 5, announcementsService 5, pulseSurveysService 4, passwordResetService 3, moodTrackerService 3, leaguesService 3, goalsService 3, checkinsService, aiCourseBuilderService). Cada ação (criar check-in, humor, anúncio) paga um round-trip a mais, antes do request real, e falha junto se o Auth estiver lento.

**Impacto.** Latência extra em cada ação do colaborador e carga desnecessária no Auth.

**Correção.**

Usar `const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;` (local, com refresh automático) ou passar user.id de useAuth() para o service. Reservar getUser() para checagens sensíveis (troca de senha, 2FA). Aplicar nos arquivos listados.

**Risco da correção.** Baixo; getSession não revalida revogação no servidor, aceitável pois o RLS valida o JWT.

**Aceite.** Criar um check-in dispara 1 request (POST checkins) em vez de 2 na aba Network.

### 39. [P2] Evitar duas chamadas verify-ip no carregamento e o fail-open silencioso

- **Onde:** `src/pages/Auth.tsx:60` · edge-functions
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
const { data, error: fnError, requestId } = await invokeEdgeSafe<IpVerificationResult>('verify-ip');
if (fnError || !data) {
  ...
  setIsIpAllowed(true);
  return;
```

**Problema.** IpAccessGuard (envolve toda a app em Providers.tsx, linha 'IpAccessGuard' acima do AuthProvider) já executa a verificação em IpAccessGuard.tsx:38; Auth.tsx repete a mesma chamada ao abrir /auth. O usuário gasta duas viagens, com possível 429 no rate limit da edge. Em ambos, qualquer erro (401, 429, 5xx, rede) libera o acesso, então a restrição por IP é contornada bloqueando a requisição a verify-ip no navegador. O fail-open é aceitável por disponibilidade, mas não há telemetria de quanto ocorre.

**Impacto.** Latência extra no login e allowlist de IP sem efeito real contra um usuário que bloqueie a chamada.

**Correção.**

Expor o resultado do guard por contexto (`useIpAccess()`) e remover a chamada de Auth.tsx. Se a política de IP for requisito, aplicar também no servidor (Postgres/edge nas ações sensíveis) em vez de só no front; registrar `fail_open` via Sentry.captureMessage com nível warning.

**Risco da correção.** Médio: política de segurança é decisão do dono.

**Aceite.** Abrir /auth gera um único request verify-ip.

---

## Fase 4 — Regras de negócio na UI

### 40. [P2] Quatro fórmulas de nível/XP na UI contradizem o banco (nível = floor(xp/1000)+1)

- **Onde:** `src/pages/Profile.tsx:99` · regra-negocio/duplicacao
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
Profile.tsx:99  const xpForNextLevel = (level: number) => level * 500 + 500;
Profile.tsx:100 profile.xp % xpForNextLevel(profile.level)
MobileDrawer.tsx:79  Math.floor(100 * Math.pow(1.5, lvl - 1))
SidebarUserStats.tsx:38  if (lvl <= 1) return 0;  (+ pow 1.5)
ManagerComponents.tsx:113  level * 500 + 500
supabase/migrations/20261218000000_profiles_economia_rpcs.sql:44  level = GREATEST(pr.level, floor((pr.xp + p_amount) / 1000) + 1)
```

**Problema.** O banco sobe de nível a cada 1000 XP. O perfil usa módulo de (nível*500+500), o drawer e a sidebar usam exponencial 1.5 (e o nível 1 vale 100 no drawer e 0 na sidebar), o gestor usa nível*500+500. Com xp=2500 (nível 3 no banco) o perfil mostra 2500 % 2000 = 500/2000 e a sidebar outro percentual; a barra pode estar a 100% e o nível não subir.

**Impacto.** Colaborador vê barras de progresso diferentes na mesma sessão e 'faltam X XP' que não correspondem ao level-up real; gestor lê metas erradas.

**Correção.**

A correção proposta está errada em um ponto que importa: ela recalcula o nível no front (`level: Math.floor(xp/1000)+1`), mas o banco usa `GREATEST(level, floor(xp/1000)+1)` (20261218000000_profiles_economia_rpcs.sql:44), ou seja o nível é monotônico e pode ser MAIOR que o derivado do XP — e existe dedução de XP em produção: supabase/migrations/20251223002456_a5001762-a7bf-4e65-a1be-b366060925b7.sql:187 `xp = GREATEST(0, xp - p_xp_deducted),` (sem baixar o nível). Com XP deduzido ou nível concedido à mão, `floor(xp/1000)+1` mostraria um nível MENOR que o do banco — trocando uma divergência por outra.

Correção certa: `profiles.level` continua sendo a fonte de verdade do nível exibido; só o progresso dentro do nível é derivado. Criar `src/lib/levels.ts`:

```ts
export const XP_PER_LEVEL = 1000; // espelha floor(xp/1000)+1 das RPCs (ver migrations 20261218000000:44, 20261230000000:287)

export function levelProgress(xp: number, level: number) {
  const safeXp = Math.max(0, xp);
  const safeLevel = Math.max(1, level);
  const floorXp = (safeLevel - 1) * XP_PER_LEVEL;
  const inLevel = Math.min(XP_PER_LEVEL, Math.max(0, safeXp - floorXp));
  return { inLevel, needed: XP_PER_LEVEL, percent: (inLevel / XP_PER_LEVEL) * 100 };
}
```

Usar nos quatro arquivos: Profile.tsx:99-101 (apagar `xpForNextLevel`), MobileDrawer.tsx:78-89 (apagar o `xpForLevel` exponencial do `useMemo`), SidebarUserStats.tsx:36-50 (idem; e corrigir o rótulo `Nível {level + 1}` da linha 138 — hoje contradiz o badge da linha 108 que mostra `{level}`), e ManagerComponents.tsx:113 trocando `calculateXpToNext` por `XP_PER_LEVEL` (único chamador: ManagerDashboard.tsx:67).

Teste unitário cobrindo bordas: xp=0/level=1 → 0/1000; xp=999/level=1 → 999/1000; xp=1000/level=2 → 0/1000; xp=2500/level=3 → 500/1000; e o caso que o fix original quebraria: xp=200/level=5 (XP deduzido) → 0/1000 e nível continua 5.

Risco: muda a barra visível em todas as telas (hoje travada em 100% na sidebar/drawer). Não requer migration nem decisão do dono — a regra de 1000 XP/nível já é a vigente nas RPCs em produção; a única pergunta de negócio é se a barra deve ficar cheia (1000/1000) quando o nível foi concedido acima do XP, e o clamp acima resolve sem travar em valores absurdos.

**Risco da correção.** Mudar a barra visível; validar com o dono se a regra vigente é mesmo 1000 XP/nível (a RPC add_xp da 20261230000000 também usa 1000).

**Aceite.** Para xp=2500 todas as telas mostram nível 3, 500/1000; teste unitário de levelProgress cobre bordas 0, 999, 1000.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc). Li literalmente:

1. src/pages/Profile.tsx:99-101 — `const xpForNextLevel = (level: number) => level * 500 + 500;` / `const currentLevelXP = profile ? profile.xp % xpForNextLevel(profile.level) : 0;` / `const xpProgress = profile ? (currentLevelXP / xpForNextLevel(profile.level)) * 100 : 0;`. Renderizado em Profile.tsx:198: `<span className="text-muted-foreground">Nível {profile?.level || 1}</span><span className="text-xp font-semibold">{currentLevelXP.toLocaleString()} / {xpForNextLevel(profile?.level || 1).toLocaleString()} XP</span>`.
2. src/components/MobileDrawer.tsx:79-81 — `const xpForLevel = (lvl: number) => Math.floor(100 * Math.pow(1.5, lvl - 1));` com `xpForCurrentLevel = xpForLevel(level)` e `xpForNextLevel = xpForLevel(level + 1)`.
3. src/components/sidebar/SidebarUserStats.tsx:37-40 — `const xpForLevel = (lvl: number) => { if (lvl <= 1) return 0; return Math.floor(100 * Math.pow(1.5, lvl - 1)); };` (divergente do drawer no nível 1: 0 vs 100). Exibido em SidebarUserStats.tsx:138-141: `Nível {level + 1}` + `{xpInCurrentLevel.toLocaleString()} / {xpNeededForNext.toLocaleString()}`.
4. src/components/manager/ManagerComponents.tsx:113 — `export const calculateXpToNext = (level: number): number => level * 500 + 500;` e é usada de verdade: src/pages/ManagerDashboard.tsx:67 `xpToNext: calculateXpToNext(profile.level)`.

Banco: a regra de 1000 XP/nível está em 12 migrations, inclusive a mais recente da economia — supabase/migrations/20261218000000_profiles_economia_rpcs.sql:44 `level = GREATEST(pr.level, floor((pr.xp + p_amount) / 1000) + 1)` e supabase/migrations/20261230000000_economia_valor_no_servidor.sql:287 `level = GREATEST(pr.level, floor((pr.xp + v_amount) / 1000) + 1)`.

Não há guard, helper central nem teste cobrindo isso: `src/lib/levels.ts` não existe e o grep por `XP_PER_LEVEL|levelProgress|xpForLevel` só retorna as quatro cópias acima. Logo não é "já tratado em outro lugar".

Efeito real pior que o descrito no achado: com xp=2500 o banco dá nível 3; a sidebar calcula xpForLevel(3)=225 e xpForLevel(4)=337, então `inCurrent = 2500-225 = 2275` e `neededForNext = 112` → o rótulo mostra "2275 / 112" (numerador maior que denominador) e `Math.min(100, …)` trava a barra em 100% para qualquer usuário com XP moderado. O Profile mostra 500/2000 (25%), plausível mas errado.

Severidade rebaixada para P2: nada quebra, não há perda de dado, crash, risco de segurança nem fluxo bloqueado — o número do nível em si vem do banco e está correto em todas as telas; o defeito é o valor exibido da barra/"faltam X XP" (e a meta lida pelo gestor). É errado para todos os usuários, mas é camada de apresentação.

</details>

### 41. [P2] Quest: ignorar efeitos colaterais quando a RPC devolve already=true

- **Onde:** `src/services/questsService.ts:225` · regra-negocio/idempotencia
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
const credit = await profilesService.completeQuestAssignment(assignmentId);
...
await profilesService.incrementQuestsCompleted(data.user_id);
...
await missionsService.incrementByMetricKey(data.user_id, 'quest_completed', 1);
```

**Problema.** complete_quest_assignment devolve `already` (profilesService.ts:220-226), mas completeQuest nunca o lê: numa repetição (duplo clique, retry de rede) o XP não duplica, porém quests_completed, combo, notificação 'Quest Completada', auditoria, missão quest_completed e conquistas são executados de novo. Além disso nenhum componente chama useCompleteQuest/useUpdateQuestProgress (grep), então a conclusão pela UI também precisa ser conferida no caminho inteiro.

**Impacto.** Contadores de perfil/missões/conquistas inflados; feed de notificações duplicado.

**Correção.**

Posicionar o early-return DEPOIS do SELECT da atribuição (src/services/questsService.ts:227-234), não logo após a RPC da linha 225, preservando o retorno da atribuição:

    const credit = await profilesService.completeQuestAssignment(assignmentId);

    const { data, error } = await supabase
      .from("quest_assignments").select().eq("id", assignmentId).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Assignment not found");

    // repetição (duplo clique/retry): banco não creditou de novo; não repetir efeitos
    if (credit.already) return { assignment: data, quest: null, comboResult: null };

Isso mantém o onSuccess de src/hooks/useQuests.ts:217-219 funcionando (invalida por data.assignment.quest_id/user_id) e, com quest=null e comboResult=null, o toast da linha 222 não dispara — comportamento correto para repetição.

Opcional/mais robusto (exige migration, fora do diff mínimo): mover increment_quests_completed e o gatilho de missão para dentro de complete_quest_assignment, atrás do mesmo `already`.

Ressalva de escopo: como useCompleteQuest não é chamado por nenhum componente, o fix é preventivo; ligar o hook a uma UI de conclusão de quest é tarefa separada (e deve vir DEPOIS deste guard, senão o bug passa a ser real). Aceite via teste unitário com mock da RPC (dois chamados seguidos → increment_quests_completed e notifications.create uma vez só), já que não há teste de questsService hoje.

**Risco da correção.** Baixo para o early-return.

**Aceite.** Chamar completeQuest duas vezes seguidas incrementa quests_completed uma vez e gera uma notificação.

<details><summary>Veredito da verificação</summary>

Achado procede no essencial, lido no HEAD 6bde6fc. src/services/questsService.ts:225 existe literalmente ("const credit = await profilesService.completeQuestAssignment(assignmentId);") e em 226-289 `credit` só é usado como credit.xp/credit.coins — `credit.already` nunca é lido, embora a RPC o devolva (src/services/profilesService.ts:220-228: "return { xp: row.xp, level: row.level, coins: row.coins, already: row.already };"). A migration confirma o `already`: supabase/migrations/20261230000000_economia_valor_no_servidor.sql:386-403 faz "UPDATE ... SET completed_at = COALESCE(qa.completed_at, now())" e lê `economy_credit(...)`, logo repetir não duplica XP/coins nem lança erro, mas não barra nada no cliente. Os efeitos colaterais repetem sem guard a jusante: auditService.logQuestCompleted (questsService.ts:244), comboService.registerAction (247), incrementQuestsCompleted (255), notificação "🎉 Quest Completada!" (257-269), missionsService.incrementByMetricKey 'quest_completed' (273) e checkQuestAchievements (280). Confirmei a ausência de idempotência: increment_quests_completed é "SET quests_completed = pr.quests_completed + 1" cego (supabase/migrations/20261218000000_profiles_economia_rpcs.sql:185-188); notificationsService.create é insert puro sem dedup (src/services/notificationsService.ts:96-105); missionsService.incrementByMetricKey chama updateProgress(userId, mission.id, increment) em loop (src/services/missionsService.ts:273-276). Nenhum teste cobre completeQuest. DUAS CORREÇÕES AO ACHADO: (1) severidade inflada — useCompleteQuest (src/hooks/useQuests.ts:211-215) é o único consumidor e NENHUM componente/página o importa (grep whole-word em src/ só acha a definição); o completeQuest de src/contexts/GamificationContext.tsx:95 é outra coisa (animação local). Logo o caminho não é disparável pela UI hoje: bug latente, não está inflando contador em produção → P2. (2) a correção proposta, como escrita, não compila: o early-return "após a RPC" referencia `data`, que só é buscado no SELECT das linhas 227-234; e o onSuccess do hook (useQuests.ts:217-219) lê data.assignment.quest_id/user_id para invalidar cache, então retornar sem a atribuição quebraria a invalidação.

</details>

### 42. [P2] Ligas: contagem regressiva fixa '3D 14H' e barra de XP com teto 1000 fixo

- **Onde:** `src/components/LeagueCard.tsx:173` · regra-negocio/conteudo-fixo
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
Cycle reset in <span className="text-foreground">3D 14H</span>
// Leagues.tsx:147 width: `${Math.min(100, (entry.weekly_xp / 1000) * 100)}%`
```

**Problema.** O prazo do ciclo da liga é um texto literal que nunca muda: o colaborador acredita ter 3d14h em qualquer dia da semana. A barra de histórico usa 1000 como teto, sem relação com min_xp_weekly da liga (campo existente em leaguesService.ts:9).

**Impacto.** Decisão de 'dar tudo antes do fechamento' baseada em prazo falso; barras saturadas para ligas altas.

**Correção.**

Countdown (LeagueCard.tsx:173): não usar o "agendamento de weekly-league-processing" — essa função não existe em supabase/functions nem em nenhum cron.schedule das migrations. Usar a fronteira de semana que já está no modelo de dados: `week_start DATE NOT NULL DEFAULT DATE_TRUNC('week', CURRENT_DATE)::date` (supabase/migrations/20251213142115_78a04989-63c1-4672-ac84-1006f00a1054.sql:6 e 20251220144518_06856092-4043-44fe-8da4-8f9501335d42.sql:147), ou seja segunda-feira 00:00. O card já tem `myLeague` (`UserLeague.week_start`, leaguesService.ts:20): calcular `week_start + 7 dias` em America/Sao_Paulo e renderizar com um hook de tick (setInterval de 60s), com fallback de esconder o texto se `week_start` vier nulo. Se o dono não quiser assumir a regra "vira na segunda", o fix mínimo e honesto é remover a linha 173 (texto falso) — nunca deixar o literal.

Barra de histórico (Leagues.tsx:147): não usar `min_xp_weekly` da própria liga (Bronze = 0 → NaN/Infinity; é limiar de entrada, satura 100%). Usar como denominador o `min_xp_weekly` do PRÓXIMO tier (a liga do registro já vem carregada: `to_league` no select de leaguesService.ts:215-219, então `leagues.find(l => l.tier === entry.to_league.tier + 1)?.min_xp_weekly`), ou, se não houver próximo tier (Mestre), o maior `weekly_xp` da lista de histórico. Guardar `denominador > 0` antes de dividir.

Aceite ajustado: o texto do ciclo muda com o tempo (ou não existe mais); nenhuma barra renderiza `NaN%`; Bronze com 0 XP mostra barra vazia e não cheia.

**Risco da correção.** Precisa confirmar horário real do cron (cron.job).

**Aceite.** O texto muda com o tempo e zera no fechamento real; barra usa meta da própria liga.

<details><summary>Veredito da verificação</summary>

Fatos confirmados lendo o código no HEAD atual (6bde6fc), mas a correção proposta está parcialmente errada e a severidade estava inflada.

CONFIRMADO 1 — texto fixo. /home/user/Task_Gifts_V2/src/components/LeagueCard.tsx:173: `Cycle reset in <span className="text-foreground">3D 14H</span>` — literal, sem nenhuma variável/estado; o arquivo (329 linhas) não importa data-fns nem tem timer (imports em LeagueCard.tsx:1-10: `useEffect, useRef, useMemo, useCallback, memo`, framer-motion, UI, `useLeagues`, `useSoundEffects`, lucide). É alcançável em produção em dois lugares: src/components/dashboard/DashboardRightColumn.tsx:12 e :68 (`<LeagueCard />`) e src/pages/Leagues.tsx:7 e :68.

CONFIRMADO 2 — teto 1000 fixo. /home/user/Task_Gifts_V2/src/pages/Leagues.tsx:147: `animate={{ width: `${Math.min(100, (entry.weekly_xp / 1000) * 100)}%` }}` sobre `history.map((entry: LeagueHistory) =>`. O campo citado existe: src/services/leaguesService.ts:9 `min_xp_weekly: number;`.

CORREÇÃO ERRADA A — a fonte proposta para o countdown não existe neste repo. `ls supabase/functions` não tem `weekly-league-processing` (as 23 pastas são _shared, admin-alerts, ai-coach, ai-course-builder, burn-rate-monitor, churn-prediction, competency-alerts, detect-new-device, dispatch-critical-alert, error-budget-monitor, generate-quiz-questions, migrate-helper, passkey-auth, push-*, reward-approval-review, security-weekly-digest, send-campaign-push, trail-recommendations, verify-ip, webhook-*). `grep -rln "weekly-league"` em supabase/ e scripts/ retorna ZERO; só aparece em docs (docs/agentes/regras-dominio.md:63, docs/estado/05-edge-functions.md). Nenhum `cron.schedule` em supabase/migrations referencia essa função. Ou seja: não há horário de cron a documentar — o fechamento semanal não é processado por nada versionado.

CORREÇÃO ERRADA B — `min_xp_weekly` como denominador quebra. supabase/migrations/20260806184700_seed_leagues_if_empty.sql:15 define Bronze com `min_xp_weekly = 0` → `entry.weekly_xp / 0` = NaN (quando weekly_xp=0) ou Infinity, gerando `width: "NaN%"`. E semanticamente é o limiar de ENTRADA da liga, não meta semanal: qualquer um que esteja na liga tem weekly_xp >= min_xp_weekly, então toda barra saturaria em 100% — o oposto do aceite.

SEVERIDADE — P2, não P1: é copy enganosa num card informativo (nenhum fluxo bloqueado, nenhum dado corrompido, nenhum cálculo de XP/moeda afetado). Nada no repo prova que o ciclo sequer fecha, o que reduz ainda mais o impacto de "decidir pelo prazo".

Nota sobre a pergunta do dono: esta revisão não criou branch, não editou arquivo e não commitou nada — foi só leitura.

</details>

### 43. [P2] Bloquear confirmação de resgate quando o saldo não cobre o preço (inclui flash sale)

- **Onde:** `src/pages/Shop.tsx:259` · regra-negocio/UX
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
<Button 
  onClick={confirmPurchase} 
  disabled={purchaseMutation.isPending} 
// ... (userCoins - (flashSalePrice !== undefined ? flashSalePrice : selectedReward.price_coins)).toLocaleString()
```

**Problema.** RewardCard bloqueia por canAfford, mas o caminho FlashSalesBanner->handlePurchase abre o diálogo sem checar saldo nem estoque; o botão só desativa durante a mutação. Saldo Remanescente aparece negativo e o usuário só descobre o erro depois do clique.

**Impacto.** Tela mostra saldo negativo e gera tentativas que o banco recusa; confunde quem acabou de ver a promoção.

**Correção.**

Em Shop.tsx calcular `const price = flashSalePrice ?? selectedReward.price_coins; const canBuy = userCoins >= price && (selectedReward.stock === null || selectedReward.stock > 0)` e usar `disabled={isPending || !canBuy}` com texto explicando o motivo.

**Risco da correção.** Baixo; só UI.

**Aceite.** Com saldo menor que o preço, o botão Confirmar fica desabilitado nos dois caminhos (card e flash sale).

### 44. [P2] Remover/ligar ao banco a rota legada updatePurchaseStatus (sem máquina de estados nem estorno)

- **Onde:** `src/services/shopService.ts:346` · regra-negocio/codigo-morto
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
async updatePurchaseStatus(purchaseId: string, status: PurchaseStatus, processedBy: string, notes?: string)
...
.update({ status, processed_by: processedBy, processed_at: new Date().toISOString(), notes: notes || null })
```

**Problema.** Aceita qualquer status->qualquer status direto na tabela (ex.: delivered->pending, cancelled sem devolver moedas/estoque), ignora dual approval e purchase_approvals. A governança correta é purchaseGovernanceService.review (RPC review_purchase), e useUpdatePurchaseStatus não é usado por nenhum componente (grep), mas continua exportado e com policy de UPDATE para admin.

**Impacto.** Quem reaproveitar o hook cancela pedido sem estornar moedas, ou 'entrega' pedido que aguardava segunda aprovação.

**Correção.**

Apagar updatePurchaseStatus e useUpdatePurchaseStatus (e PurchaseStatus 'awaiting_second_approval' deve entrar no tipo); toda mudança passa por review_purchase. Ref: docs/agentes/regras-dominio.md seção 'Resgate'.

**Risco da correção.** Baixo, conferir que nada importa o hook.

**Aceite.** grep por updatePurchaseStatus/useUpdatePurchaseStatus retorna zero; typecheck passa.

### 45. [P2] Incluir o status awaiting_second_approval no tipo PurchaseStatus e nos rótulos

- **Onde:** `src/services/shopService.ts:5` · regra-negocio/estado
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
export type PurchaseStatus = "pending" | "approved" | "delivered" | "cancelled";
```

**Problema.** regras-dominio.md diz que a 1ª aprovação deixa o resgate em awaiting_second_approval e que tela que trata 'aprovado' como terminal está errada. O tipo do front não conhece o estado (nem 'rejected'), então PurchaseHistory/listas fazem cast e podem exibir rótulo vazio ou cair no default.

**Impacto.** Colaborador vê status desconhecido/branco no histórico de resgates enquanto aguarda segunda aprovação.

**Correção.**

Ampliar a união com os valores reais da coluna (conferir com `select distinct status from shop_purchases` e o enum/check) e adicionar rótulo PT-BR em PurchaseHistory e no statusLabels.

**Risco da correção.** Baixo; TypeScript apontará switches não exaustivos.

**Aceite.** Resgate em awaiting_second_approval aparece como 'Aguardando 2ª aprovação' no histórico.

### 46. [P2] Trocar o 'NÍVEL ELITE ATIVO' fixo e o rótulo 'Tokens' por dados reais

- **Onde:** `src/pages/Shop.tsx:106` · regra-negocio/conteudo-fixo
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
<Star className="w-3 h-3 fill-green-500" /> NÍVEL ELITE ATIVO
...
<span ...>Tokens</span>
```

**Problema.** Selo 'NÍVEL ELITE ATIVO' aparece para todo mundo, inclusive saldo 0; a moeda se chama 'moedas' no resto do app (toast, Daily wager, regras) e aqui vira 'Tokens'.

**Impacto.** Promessa falsa de status na loja e vocabulário inconsistente do saldo.

**Correção.**

Remover o selo ou derivá-lo de uma regra real (ex.: profile.level); trocar 'Tokens' por 'moedas'.

**Risco da correção.** Nenhum.

**Aceite.** Usuário nível 1 não vê selo elite; unidade do saldo diz 'moedas'.

### 47. [P2] Contador 'xH restantes' das missões diárias congela e usa o relógio do aparelho

- **Onde:** `src/components/DailyQuests.tsx:43` · regra-negocio/timezone
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    return Math.floor((midnight.getTime() - now.getTime()) / (1000 * 60 * 60));
  }, []);
```

**Problema.** useMemo com deps [] calcula uma vez na montagem: a tela aberta por horas continua mostrando o mesmo valor; Math.floor mostra 0H_REMAINING na última hora; usa fuso do aparelho em vez de America/Sao_Paulo.

**Impacto.** Prazo exibido errado pode fazer o colaborador achar que ainda tem tempo (ou que já acabou).

**Correção.**

Hook useCountdown(endsAt) com setInterval de 60s e fim do dia calculado em SP; exibir 'Xh Ymin' e 'Encerra em breve' abaixo de 1h.

**Risco da correção.** Baixo.

**Aceite.** Com a aba aberta, o valor diminui sozinho a cada minuto; às 23:30 mostra '30 min'.

### 48. [P2] Kudos: XP mostrado vem do cliente (25 fixo) e a lista de badges é cortada em 4

- **Onde:** `src/components/PeerRecognition.tsx:73` · regra-negocio/divergencia
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
PeerRecognition.tsx:73  {badges.slice(0, 4).map((badge) => (
kudosService.ts:183  let xpValue = 25;
useKudos.ts:110  `Seu colega receberá ${result.comboResult?.finalXp || 25} XP${comboText}`
```

**Problema.** O formulário só oferece os 4 primeiros badges (ordenados por categoria), sem avisar; os demais cadastrados em kudos_badges são inalcançáveis por aqui. O valor 25 é fallback fixo no serviço e no toast, enquanto o crédito real é decidido pelo banco (kind 'kudos').

**Impacto.** Badges de valor maior nunca são usados; toast promete XP que pode não coincidir.

**Correção.**

Renderizar todos os badges (grid com scroll) e exibir o xp_value do banco; remover o fallback 25 e mostrar o delta real devolvido pela RPC de crédito.

**Risco da correção.** Baixo.

**Aceite.** Todos os badges ativos aparecem; o toast mostra o valor realmente creditado.

### 49. [P2] Auth: mensagens e validação de nome com limites fixos desalinhados do backend

- **Onde:** `src/pages/Auth.tsx:155` · regra-negocio/validacao
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
Auth.tsx:155  else if (lr && lr.failed_attempts >= 3) toast.error(`Credenciais incorretas. ${5 - lr.failed_attempts} tentativa(s).`);
authValidations.ts:24  .regex(/^[a-zA-ZÀ-ÿ\s]+$/, "Nome deve conter apenas letras")
```

**Problema.** O 5 do limite de tentativas está fixo no front: se o RPC de bloqueio mudar o limite, a contagem exibida mente (o objeto lr já traz o estado do banco). A regex de nome recusa apóstrofo, hífen e ponto (D'Ávila, Ana-Maria, Jr.) e, como `À-ÿ` inclui × e ÷, aceita símbolos; o cadastro bloqueia nomes brasileiros reais.

**Impacto.** Novos colaboradores com nome composto/hífen não conseguem se cadastrar; aviso de tentativas restantes pode estar errado.

**Correção.**

Devolver `max_attempts` (ou remaining_attempts) da RPC de lockout e exibir esse valor; trocar a regex por `/^[\p{L}\p{M}][\p{L}\p{M}'’.\- ]*$/u` (MDN: Unicode property escapes) com trim e 2-50 caracteres.

**Risco da correção.** Baixo; conferir se algum outro consumidor assume só letras.

**Aceite.** 'Ana-Maria D'Ávila' passa na validação; o aviso de tentativas usa o limite retornado pelo banco.

### 50. [P2] Bônus de combo exibido não é creditado: o servidor ignora o XP calculado no cliente

- **Onde:** `src/services/comboService.ts:111` · regra-negocio/divergencia-cliente-servidor
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
comboService.ts:111  const bonusXp = Math.round(baseXp * (newTier.multiplier - 1));
profilesService.ts:180  p_bonus: event?.bonus ?? 0,
(profilesService.ts:165-167) 'O valor NAO vem do cliente ... xpAmount fica apenas como registro de auditoria/notificacao e nao e enviado ao servidor.'
```

**Problema.** kudos, trilhas, check-in e quests chamam comboService.registerAction e mostram '+{finalXp} XP (combo 2x)' em toast/notificação, mas addXp não envia o valor nem o bônus (nenhum chamador passa bonus). O crédito real é o que o banco resolve por kind/sourceId, sem multiplicador. O combo é gravado direto em user_combos pelo cliente.

**Impacto.** Usuário é informado de XP maior do que recebe; o 'combo' vira efeito visual e notificações persistidas com valor falso.

**Correção.**

Severidade rebaixada P1 → P2: não há inflação de economia (o servidor está protegido — `economy_credit` só credita valor de domínio com fato prévio e trava de idempotência em `economy_grants`), não há crash nem perda de dado; o XP efetivamente creditado está CORRETO. O defeito é promessa x entrega divergente e informação persistida falsa em 3 fluxos (kudos, trilha, check-in) — relevante para um produto de engajamento, mas não urgente.

Correção corrigida — NÃO basta passar `bonus: result.bonusXp` no `EconomyEvent`, porque:
- isso reabre exatamente o buraco que a migration 20261230000000 fechou (ver cabeçalho dela, linhas 5-12: valor autodeclarado pelo próprio usuário); `p_bonus` vem do cliente e `add_xp` é `GRANT EXECUTE ... TO authenticated` (`:340`);
- o teto `LEAST(p_bonus, v_amount)` (`:281`) limita o bônus a +100%, ou seja máximo 2x, enquanto `COMBO_TIERS` vai a 2.5x e 3.0x (`comboService.ts:20-21`) — os dois tiers altos seriam truncados em silêncio. Qualquer decisão precisa reconciliar `COMBO_TIERS` com esse teto no mesmo PR.

Opção (a) — manter combo, decidir no servidor: nova migration em que `economy_credit` (ou uma função auxiliar) lê `public.user_combos` do próprio `p_user_id` para o dia corrente e calcula o multiplicador lá, incrementando `actions_count`/`total_bonus_xp` no mesmo statement; `p_bonus` deixa de ser aceito do cliente; e `comboService.registerAction` para de escrever em `user_combos` (`comboService.ts:115-126`). Requer também DDL: `add_xp` hoje `RETURNS TABLE (id UUID, xp INTEGER, level INTEGER)` (`:318`) e descarta `amount`/`already` que `economy_credit` já devolve (`:225`, `:305`) — é preciso propagar esses dois campos e `profilesService.addXp` passar a retorná-los (hoje `:189` calcula `credited` e não expõe no retorno `{ profile, leveledUp, newLevel }` de `:201`). Nota: o delta `row.xp - oldProfile.xp` sugerido no achado é frágil (duas leituras, e vale 0 na repetição idempotente `already=true`), então use `amount` do RPC, não o delta. Linha citada no achado está errada: é `profilesService.ts:189`, não `:187`.

Opção (b) — remover combo da UI: além dos toasts, remover `ComboIndicator` de `DashboardHeader.tsx:122` e `DashboardRightColumn.tsx:96`, o gráfico "+X XP bônus" de `ComboHistory.tsx:165` e a escrita cliente em `user_combos` (`comboService.ts:115-126`); senão o produto continua exibindo bônus fictício. Em qualquer opção, apagar `useRegisterComboAction` (`useCombo.ts:41-99`), que é código morto.

Aceite ajustado: toast e notificação de kudos/trilha/check-in citam o mesmo valor que `economy_grants.amount` registrou para aquele evento (não dois números diferentes como hoje em `kudosService.ts:236` vs `profilesService.ts:193`); nenhuma mensagem cita multiplicador maior que o efetivamente aplicado pelo banco. Quests ficam fora do escopo.

**Risco da correção.** Mexe em regra de economia; confirmar com o dono antes.

**Aceite.** Toast de kudos/trilha mostra exatamente o delta de XP do perfil após o crédito; nenhuma mensagem cita multiplicador que o banco não aplicou.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no mecanismo central, com 3 correções de fato e severidade rebaixada.

CONFIRMADO (lido agora):
1. `src/services/comboService.ts:111` existe literalmente: `const bonusXp = Math.round(baseXp * (newTier.multiplier - 1));` e `:112 const finalXp = baseXp + bonusXp;`. O combo é gravado direto pelo cliente em `user_combos` (`comboService.ts:115-126`, `.update({ actions_count..., total_bonus_xp: combo.total_bonus_xp + bonusXp })`).
2. `src/services/profilesService.ts:174-181` chama `rpc("add_xp", { p_user_id, p_kind, p_source_id, p_bonus: event?.bonus ?? 0 })` — o `xpAmount` do 2º argumento nunca vai ao servidor (doc própria em `:165-168`).
3. Nenhum chamador de combo passa `bonus`: `kudosService.ts:222` `addXp(..., result.finalXp, \`Kudos: ${badgeName}\`, { kind: 'kudos', sourceId: data.id })`; `trailsService.ts:261` `{ kind: 'trail', sourceId: moduleId }`; `attendanceService.ts:237` `{ kind: 'checkin', sourceId: record.id }`. Logo `p_bonus = 0` → `supabase/migrations/20261230000000_economia_valor_no_servidor.sql:280-281` (`IF p_credit = 'xp' AND p_bonus > 0 THEN v_amount := v_amount + LEAST(p_bonus, v_amount);`) nunca dispara. O crédito real é só o valor de domínio resolvido por `economy_reward_source` (`:166-170` kudos, `:195-200` trail).
4. A UI mente, sim, em 3 fluxos reais: `src/hooks/useTrails.ts:117-124` (`✅ Módulo concluído! +${comboResult.finalXp} XP (base + X combo 1.5x)`), `src/hooks/useAttendance.ts:70-71`, `src/hooks/useKudos.ts:104-110` (`Seu colega receberá ${result.comboResult?.finalXp} XP (+Y bônus combo!)`). E persiste: `kudosService.ts:236` grava notificação `message: \`Você recebeu: ${badgeName} +${comboResult?.finalXp || xpValue} XP${comboText}\``, enquanto `profilesService.ts:189-193` notifica o delta REAL (`credited = row.xp - oldProfile.xp`) — duas notificações com números conflitantes para o mesmo evento.
5. `ComboHistory.tsx:165` exibe `+{item.payload.bonusXp} XP bônus` a partir de `user_combos.total_bonus_xp` (`:59`), ou seja, histórico acumulado de bônus que o banco nunca creditou. ComboIndicator está montado em produção (`DashboardHeader.tsx:122`, `DashboardRightColumn.tsx:96`).

ERROS DO ACHADO (3):
a) QUESTS NÃO são afetadas. `questsService.ts:247-252` chama `registerAction(data.user_id, 0)` e monta `{ finalXp: credit.xp, bonusXp: 0, multiplier }` — o XP vem de `complete_quest_assignment` e `useQuests.ts:224-228` mostra o valor real com `comboText` vazio. Remover quests da lista.
b) "o servidor ignora o XP calculado no cliente" é impreciso: o servidor TEM um caminho de bônus de combo (`add_xp(..., p_bonus)` em `:317`, aplicado em `economy_credit:280-281` com comentário "Bonus de combo: so para XP e limitado a 2x o valor autorizado"). O cliente é que nunca alimenta esse parâmetro.
c) Os toasts de `useCombo.ts:69-94` (`+${result.bonusXp} XP bônus`) são CÓDIGO MORTO: `useRegisterComboAction` não tem nenhum chamador em `src/` (grep só retorna a própria definição em `useCombo.ts:41`).

</details>

### 51. [P2] Mesma troca de fuso nos demais serviços que usam toISOString().split('T') (check-in, combo, quiz, humor, semana)

- **Onde:** `src/services/attendanceService.ts:113` · regra-negocio/timezone
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
attendanceService.ts:113 const today = new Date().toISOString().split('T')[0];
comboService.ts:26 const today = new Date().toISOString().split("T")[0];
quizService.ts:126 .eq('played_at', today)
moodTrackerService.ts:57 const today = new Date().toISOString().split('T')[0];
weeklyChallengesService.ts:146 const monday = new Date(now.setDate(diff));
celebrationsService.ts:33 const today = new Date().toISOString().split('T')[0];
```

**Problema.** getTodayRecord compara check_in com `${today}T00:00:00` e `T23:59:59` (UTC). Após 21h BRT 'hoje' vira amanhã: o registro do dia não é achado (libera novo check-in), o combo diário reinicia às 21h, o quiz do dia e o humor repetem, e getWeekStart pega a hora atual (não meia-noite) e pode cair na terça em UTC.

**Impacto.** Streak, combo e 'já fez hoje' quebram para quem trabalha/estuda à noite; ranking semanal usa semana deslocada.

**Correção.**

A correção proposta ("helper único todayBR()/weekStartBR() e usar nos 6 arquivos") QUEBRARIA o quiz se aplicada em bloco. Versão corrigida, por arquivo:

1. Criar o helper em um módulo compartilhado novo (ex. src/lib/datasBR.ts) com `todayBR()`, `startOfDayBR(date)`, `endOfDayBR(date)`, `weekStartBR()`, `weekEndBR()`. Não reaproveitar `SAO_PAULO_OFFSET_MS` de src/lib/pushOutbox.ts:86 — ela não é exportada; duplicar a constante com o mesmo comentário de src/lib/pushOutbox.ts:85 ou exportá-la de lá.

2. attendanceService.ts:113-120 (`getTodayRecord`): trocar a janela de string por `.gte('check_in', startOfDayBR().toISOString()).lt('check_in', startOfDayBR(amanhã).toISOString())`. Usar `.lt` no limite superior, não `.lte('...T23:59:59')` — o atual já perde registros entre 23:59:59 e 00:00:00. Mesma troca em `getTeamAttendance` (:329-330).

3. comboService.ts:26 e :43 — seguro trocar para `todayBR()`: o front grava `combo_date` explicitamente, logo leitura e escrita continuam casando. O `DEFAULT CURRENT_DATE` do banco nunca é exercido por esse caminho.

4. moodTrackerService.ts:57 e :108 — seguro, mesmo motivo (o upsert manda `entry_date`). Trocar NAS DUAS linhas no mesmo diff, senão a trava `onConflict: 'user_id,entry_date'` passa a comparar datas de fuso diferente.

5. quizService.ts — NÃO trocar só a leitura (:120 e :60). `saveScore` (:39-50) não envia `played_at`, quem preenche é o `DEFAULT CURRENT_DATE` (UTC do servidor). Mudar só a leitura para BR faria o quiz das 21h-00h BRT nunca ser encontrado. Ou (a) adicionar `played_at: todayBR()` no insert de :39-50 junto da troca nas leituras, ou (b) deixar quizService de fora deste fix e tratá-lo num item próprio, com migration do default da coluna. Preferir (a) — não exige DDL em produção.

6. weeklyChallengesService.ts:142-156: reescrever `getWeekStart`/`getWeekEnd` zerando a hora antes de serializar (`setHours(0,0,0,0)` sobre a data em SP) e parar de usar o `now.setDate()` mutante. Antes de mergear, checar as linhas que GRAVAM `week_start`/`week_end` nesse serviço: deslocar a semana sem backfill deixa os desafios da semana corrente órfãos (`week_start` antigo não casa com o novo).

7. celebrationsService.ts:33: seguro — `celebration_date` é data escolhida pelo usuário (CelebrationInsert:27), não há lado de escrita a sincronizar.

Ressalva de comportamento: o código hoje usa o fuso do navegador; fixar UTC-3 muda o resultado para quem acessa de outro fuso. Correto para empresa brasileira e já é a convenção do repo (src/lib/pushOutbox.ts:85), mas vale a linha de comentário.

Aceite: além do teste com `setSystemTime('2026-12-03T00:30:00Z')`, incluir um caso em que o check-in é feito às 11:00Z (08:00 BRT) e `getTodayRecord` é chamado às 00:30Z do dia seguinte — deve achar o registro. Não existe teste cobrindo isso hoje: src/tests/unit/combo.test.ts não tem nenhuma asserção de data (grep por `toISOString|combo_date|setSystemTime|today`: zero ocorrências) e src/tests/unit/weeklyChallenge.test.tsx só usa `week_start: '2026-11-23'` como fixture (:64). Ou seja, nenhum teste atual trava o comportamento antigo — o fix não quebra a suíte.

**Risco da correção.** Mudança de comportamento de virada de dia; combinar com a regra do banco (combo_date).

**Aceite.** Teste com setSystemTime('2026-12-03T00:30:00Z') (21:30 BRT do dia 2) retorna o dia 2 em todos os helpers.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc), com duas correções de fato e a severidade reduzida.

As 6 linhas da evidência existem literalmente (conferi uma por uma):
- src/services/attendanceService.ts:113 `const today = new Date().toISOString().split('T')[0];` e :119-120 `.gte('check_in', `${today}T00:00:00`)` / `.lte('check_in', `${today}T23:59:59`)`
- src/services/comboService.ts:26 `const today = new Date().toISOString().split("T")[0];` (e :43, no initTodayCombo)
- src/services/quizService.ts:120 `const today = ...` + :126 `.eq('played_at', today)`
- src/services/moodTrackerService.ts:57 `const today = new Date().toISOString().split('T')[0];`
- src/services/weeklyChallengesService.ts:146 `const monday = new Date(now.setDate(diff));` + :147 `return monday.toISOString().split("T")[0];`
- src/services/celebrationsService.ts:33 `const today = new Date().toISOString().split('T')[0];`
O mecanismo é real: `toISOString()` é UTC, então às 21:00 BRT o "hoje" do cliente já virou o dia seguinte.

MAIS GRAVE do que o achado diz, no ponto de check-in:
- `attendance_records` NÃO tem UNIQUE por dia — DDL em supabase/migrations/20251213022800_5c4135c0-8a6d-4241-8fc3-b7b0d389fb3f.sql:2-11 só tem `id` PK, `user_id` FK e `check_in TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`. Nenhum guard no banco.
- O único guard é a UI: src/pages/Attendance.tsx:94 `disabled={!!todayRecord?.check_in || checkIn.isPending}`, alimentado por useAttendance.ts:39 → getTodayRecord. Depois das 21h BRT o botão reabre e `checkIn()` (attendanceService.ts:160-169) insere um 2º registro do mesmo dia BRT.
- E src/pages/Attendance.tsx:95 `disabled={!todayRecord?.check_in || ...}`: depois das 21h BRT o check-out fica desabilitado, e `checkOut()` (attendanceService.ts:302-303) retornaria null — quem fecha o turno à noite não consegue registrar saída.

DOIS PONTOS DO ACHADO QUE NÃO SE SUSTENTAM:
1. "o quiz do dia ... repete" — ERRADO. `quizService.saveScore` (src/services/quizService.ts:39-50) NÃO envia `played_at`; a coluna é `played_at DATE NOT NULL DEFAULT CURRENT_DATE` (supabase/migrations/20251213171434_dabd207a-b167-48b9-a861-71fce112982e.sql:11). Escrita = data UTC do servidor, leitura = data UTC do cliente → as duas batem. O quiz só sofre a virada deslocada, não inconsistência. E `getUserTodayScores` só é consumido como listagem (src/hooks/useQuizScores.ts:49), não como trava de "já jogou hoje".
2. "Streak ... quebra" — NÃO DEMONSTRADO. Em `checkIn`, `today` (:182) e `yesterdayStr` (:189) saem do mesmo relógio UTC, logo ficam mutuamente consistentes; e um check-in após 21h BRT já é `isPunctual === false` (calculado em hora local, :148-157), o que zera o streak de qualquer jeito. O streak fica deslocado, não quebrado.

Os demais permanecem: combo reinicia às 21h BRT (consistente, porque `comboService` grava `combo_date: today` explicitamente e há `UNIQUE(user_id, combo_date)` em 20251213121942_4fbd9edd-1cc7-417e-8dfa-614c68da7af5.sql:5,13); humor duplica de fato (moodTrackerService.ts:106-116 faz upsert com o mesmo `today` e `onConflict: 'user_id,entry_date'`, contra `UNIQUE(user_id, entry_date)` em 20251220144518_06856092-4043-44fe-8da4-8f9501335d42.sql:423,425); `getWeekStart`/`getWeekEnd` (weeklyChallengesService.ts:142-156) preservam a hora local no `setDate`, então após 21h BRT caem na terça/segunda em UTC.

SEVERIDADE: P1 está inflada para o conjunto. Janela de 3h por dia, sem perda de dado, sem segurança, leitura e escrita coerentes em combo/humor/quiz. O único quebra-funcionalidade real é check-in duplicado / check-out bloqueado após 21h BRT, e fora do horário comercial de 08:00-18:00. P2.

</details>

### 52. [P2] Check-in: impedir múltiplos registros no dia e validar pontualidade no servidor

- **Onde:** `src/services/attendanceService.ts:162` · regra-negocio/idempotencia
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const workStart = new Date(now);
workStart.setHours(startHour, startMinute, 0, 0);
...
const isPunctual = now <= toleranceEnd;
...
.insert({ user_id: userId, check_in: now.toISOString(), is_punctual: isPunctual, late_minutes: lateMinutes })
```

**Problema.** checkIn não consulta getTodayRecord antes de inserir; cada chamada cria outro attendance_records, soma total_punctual_days +1 (linha 214), credita missão punctual_checkin/daily_checkin de novo e registerAction do combo. is_punctual e late_minutes são calculados com o relógio e o fuso do aparelho (setHours local) e enviados pelo cliente: mudar a hora do celular/notebook vira 'pontual'.

**Impacto.** Dias de pontualidade e missões diárias infláveis; relatório de atraso do gestor não confiável.

**Correção.**

Mantenha a RPC, mas ajuste quatro pontos da correção proposta:

1. O front já está feito — não refaça: `src/pages/Attendance.tsx:94` e `src/components/AttendanceModule.tsx:169` já escondem/desabilitam o botão quando existe `todayRecord`. O que falta no front é outra coisa: `attendanceService.getTodayRecord` (src/services/attendanceService.ts:112-122) usa `.maybeSingle()` sobre uma query que pode voltar várias linhas — se duplicatas existirem, ela estoura (PGRST116) e quebra justamente o guard da UI. Use `.limit(1)` antes de `.maybeSingle()`.

2. A RPC precisa dizer se inseriu, e o cliente só pode creditar quando inseriu. Com `ON CONFLICT DO NOTHING` puro, as linhas 232-242 de attendanceService.ts (`comboService.registerAction`, `profilesService.addXp`, `missionsService.incrementByMetricKey('punctual_checkin')` e `('daily_checkin')`) continuam rodando a cada chamada e inflando missão/combo. Faça a RPC retornar `(record, created boolean)` e envolva esse bloco em `if (created)`.

3. Fechar o caminho de escrita direta, senão a RPC não resolve nada: hoje o cliente pode inserir em `attendance_records` por PostgREST (policy `Users can insert own attendance`). A migration tem de revogar `INSERT ON public.attendance_records FROM authenticated` (a policy só restringe o dono, não os campos) e deixar a RPC `SECURITY DEFINER` como único caminho — com `now()` do servidor e `is_punctual`/`late_minutes` calculados lá, nunca recebidos como parâmetro.

4. Antes de criar o índice único, deduplique: a produção pode já ter mais de uma linha por dia por usuário (nunca houve trava), e `CREATE UNIQUE INDEX` falha nesse caso. Faça a migration em duas etapas idempotentes (apagar/manter a primeira linha do dia, depois `CREATE UNIQUE INDEX IF NOT EXISTS`), e use `CREATE UNIQUE INDEX ... ON public.attendance_records (user_id, ((check_in AT TIME ZONE 'America/Sao_Paulo')::date))` — essa expressão é imutável, ao contrário de `check_in::date`, que depende do GUC `TimeZone`. Deleção de linhas de ponto em produção é dado destrutivo: confirme com o dono (e confirme também a regra de turno partido, como o próprio achado aponta).

Complemento barato e independente, se o dono quiser o relatório do gestor confiável de verdade: revogar `UPDATE/INSERT ON public.attendance_streaks FROM authenticated` e passar a atualizar o streak dentro da mesma RPC — sem isso, `total_punctual_days` e `current_streak` continuam graváveis pelo cliente (policy `Users can manage own streaks`, FOR ALL).

**Risco da correção.** Migration; definir com o dono se múltiplos check-ins/dia (turno partido) são permitidos.

**Aceite.** Segundo check-in no mesmo dia retorna o registro existente sem alterar contadores; alterar relógio local não muda is_punctual.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (main 6bde6fc), com severidade inflada e correção parcialmente já feita.

O que li e confere:
1. src/services/attendanceService.ts:143-171 — `checkIn` não consulta `getTodayRecord`: calcula com relógio/fuso do aparelho (`const workStart = new Date(now); workStart.setHours(startHour, startMinute, 0, 0);` l.149-150, `const isPunctual = now <= toleranceEnd;` l.156) e insere os campos de veredito vindos do cliente (`.insert({ user_id: userId, check_in: now.toISOString(), is_punctual: isPunctual, late_minutes: lateMinutes })` l.162-167).
2. Nenhum guard no servidor: `supabase/migrations/20251213022800_...sql:2-11` cria `attendance_records` sem unique de dia; o único índice é não-único (`supabase/migrations/20260711184952_...sql:27`: `ON public.attendance_records (user_id, check_in DESC)`); a policy congelada em produção só checa o dono (`supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:750`: `CREATE POLICY "Users can insert own attendance" ... WITH CHECK ((auth.uid() = user_id));`) — nada valida `is_punctual`/`late_minutes`/`check_in`. Não existe RPC `register_checkin` em `supabase/migrations/` (grep sem resultado).
3. O servidor até confia nesse campo para pagar XP: `supabase/migrations/20261230000000_economia_valor_no_servidor.sql:158-166` — `ELSIF p_kind = 'checkin' THEN ... SELECT 'checkin'::text, ar.user_id, COALESCE(s.xp_punctual_checkin, 15), 0 FROM public.attendance_records ar ... WHERE ar.id::text = p_source_id AND ar.is_punctual;`. Ou seja: mexer no relógio → linha com `is_punctual=true` → XP creditado de verdade.
4. `total_punctual_days` +1 por chamada (attendanceService.ts:214) e missões/combo incondicionais (l.232-242) confirmam a soma repetida por linha nova.

Por que P2 e não P1 (atenuantes que o achado ignora):
- A UI já tem o guard que a correção pede: `src/pages/Attendance.tsx:94` (`disabled={!!todayRecord?.check_in || checkIn.isPending}`) e `src/components/AttendanceModule.tsx:169` (`{!hasCheckedIn ? (<Button ... onClick={() => checkInMutation.mutate()}`) — são os dois únicos pontos de chamada (`src/hooks/useAttendance.ts:62`). Duplicata acidental/duplo-clique não acontece; o abuso exige chamada direta à API ou alterar o relógio de propósito.
- O valor do XP é definido no servidor e é idempotente por linha: `economy_grants` com `ON CONFLICT (user_id, kind, source_id, credit) DO NOTHING` (20261230000000:241-243) e `source_id = record.id` (attendanceService.ts:237); combo limitado a 2x (`v_amount := v_amount + LEAST(p_bonus, v_amount);` l.279). Check-in credita 0 moedas, e a loja gasta moedas (`spend_coins` em src/services/shopService.ts:151) — logo não há caminho direto de brinde.
- Os contadores de streak já são livremente graváveis pelo cliente, independentemente do check-in: `supabase/migrations/20261228140000_...sql:755` — `CREATE POLICY "Users can manage own streaks" ON public.attendance_streaks AS PERMISSIVE FOR ALL TO public USING ((auth.uid() = user_id));` e nenhum `REVOKE ... ON public.attendance_streaks` existe nas migrations. Dedupe no check-in, sozinho, NÃO torna `total_punctual_days` confiável.

Resumo: integridade de pontualidade/XP/relatório do gestor realmente depende do cliente (vale corrigir), mas sem exposição acidental e sem minerar moeda — P2.

Observação fora do escopo do achado (o pedido do dono nesta sessão foi "vc criou e comitou o plano no repositório?"): eu, nesta execução, só LI arquivos — não criei, commitei nem abri PR com nenhum plano.

</details>

### 53. [P2] Ligas: desempate no ranking, zonas de promoção/rebaixamento e posição fora do top 50

- **Onde:** `src/components/LeagueCard.tsx:37` · regra-negocio/ranking
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const demotionZone = leaderboard.length - (currentLeague?.demotion_slots || 3);
...
leaderboard.findIndex(u => u.user_id === myLeague.user_id) + 1;
// leaguesService.ts:202 .order("weekly_xp", { ascending: false }).limit(limit)  (limit=50)
```

**Problema.** (1) `demotion_slots || 3` transforma 0 (liga topo sem rebaixamento) em 3 e pinta de vermelho os últimos; (2) a ordenação só por weekly_xp, sem critério secundário: empatados aparecem em ordem arbitrária que muda a cada refetch, mudando quem está na zona de promoção (getPromotionZone/getDemotionZone repetem o problema); (3) o ranking é limitado a 50 e a UI mostra 15: usuário fora do top 50 recebe posição 0 e a zona de rebaixamento é calculada sobre 50, não sobre toda a liga.

**Impacto.** Colaborador vê 'em risco de rebaixamento' sem estar, ou posição incoerente entre sessões; o resultado real do cron pode diferir do que a tela mostrou.

**Correção.**

Dividir em duas partes, a barata primeiro (só front, sem DDL):

PARTE 1 — front, diff mínimo, sem banco (resolve o vermelho/verde falso e o "#0"):
a) LeagueCard.tsx:36-37 — trocar `||` por `??`, e desligar a zona quando o slot for 0:
   `const promotionSlots = currentLeague?.promotion_slots ?? 0;`
   `const demotionSlots = currentLeague?.demotion_slots ?? 0;`
   `const promotionZone = promotionSlots;` (0 → nenhuma posição entra em `position <= promotionZone`)
   `const demotionZone = demotionSlots > 0 ? leaderboard.length - demotionSlots : Infinity;`
   (com `Infinity`, `position > demotionZone` nunca é verdade → Bronze sem vermelho; com `promotionZone = 0`, Mestre sem verde). Aplicar o mesmo `?? 0` na linha 60 (`promotionSlots` do efeito de som), senão o som de "subiu para zona de promoção" dispara em Mestre.
b) Esconder o rótulo da linha 248 quando `promotionSlots === 0` e o da linha 250 quando `demotionSlots === 0` — hoje "PROMOÇÃO (TOP 3)" e "REBAIXAMENTO (ZONA DE RISCO)" são texto fixo.
c) LeagueCard.tsx:31-34 — tratar `findIndex === -1` explicitamente (`const idx = leaderboard.findIndex(...); return idx === -1 ? null : idx + 1;`) e, com `null`, exibir "—" ou "fora do top 50" na linha 228 em vez de "#0", não chamar `getPositionIcon`, e manter o marcador da barra em 0% (linha 258 hoje gera `left: -2%`).

PARTE 2 — desempate estável (não promete alinhamento com o cron, porque o cron não está no repo):
d) leaguesService.ts:202 — acrescentar desempate com coluna que EXISTE: `.order("weekly_xp", { ascending: false }).order("created_at", { ascending: true }).order("user_id", { ascending: true })`. Replicar em `getPromotionZone` (linha 264) e `getDemotionZone` (linha 287) — neste último, invertendo o sentido (`created_at` desc) para que o desempate seja coerente com a ordem inversa. Isso garante ordem estável entre reloads; NÃO garante que seja o mesmo critério do cron.
e) Só depois, e com o dono, avaliar expor posição/total reais: ou ler `rank_in_league` (já existe na tabela, leaguesService.ts:22, hoje ignorado pelo front) depois de confirmar quem o escreve, ou criar RPC. Antes de qualquer uma das duas é obrigatório ler o critério real do job `weekly-league-processing` em `cron.job_run_details`/`pg_get_functiondef` na produção (docs/agentes/regras-dominio.md:61-68), porque ele não está no repo. Enquanto esse critério não for conhecido, não prometer na UI que a ordem exibida é a do fechamento semanal.

ACEITE AJUSTADO: liga Bronze (demotion_slots=0) não mostra zona vermelha nem rótulo de rebaixamento; liga Mestre (promotion_slots=0) não mostra zona verde nem "TOP 3"; dois usuários empatados mantêm a mesma ordem entre reloads; usuário fora do top 50 vê "—"/"fora do top 50", não "#0" com seta verde. "70º de N" fica para a Parte 2(e), que depende do dono.

**Risco da correção.** Alinhar com o critério real do cron para não prometer o que não acontece.

**Aceite.** Com dois usuários empatados a ordem é estável entre reloads; liga com demotion_slots=0 não mostra zona vermelha; usuário na posição 70 vê '70º de N'.

<details><summary>Veredito da verificação</summary>

CONFIRMADO o trecho e os 3 defeitos, mas com 2 erros de fato no achado e correção parcialmente inexecutável.

1) Trecho existe literal. src/components/LeagueCard.tsx:36-37:
  `const promotionZone = currentLeague?.promotion_slots || 3;`
  `const demotionZone = leaderboard.length - (currentLeague?.demotion_slots || 3);`

2) `|| 3` com 0 — CONFIRMADO, mas o achado inverte a liga. supabase/migrations/20260806184700_seed_leagues_if_empty.sql: `('Bronze', 1, '🥉', '#CD7F32', 0, 15, 0, 0)` → é o BRONZE (liga de ENTRADA, onde todo mundo começa) que tem `demotion_slots = 0`, não "a liga topo". Efeito real: em Bronze, `demotionZone = length - 3` e `getPositionStyle` (linha 41: `if (position > demotionZone) return "text-red-500..."`) pinta de vermelho os 3 últimos de uma liga que não rebaixa ninguém. O achado perdeu o caso simétrico, que está na MESMA linha 36: `('Mestre', 6, ..., 0, 5, 30)` tem `promotion_slots = 0` → `|| 3` vira 3 e o cabeçalho (linha 248) exibe "PROMOÇÃO (TOP 3)" com seta verde (linha 47) na liga topo, onde não existe promoção. Ou seja, o bug é maior que o relatado e atinge as duas pontas da escada.

3) Ordenação sem desempate — CONFIRMADO. src/services/leaguesService.ts:202-203: `.order("weekly_xp", { ascending: false }).limit(limit)` (limit=50, linha 193). Sem critério secundário, empatados vêm em ordem não determinística. Os mesmos padrões em `getPromotionZone` (linha 264) e `getDemotionZone` (linha 287). Nenhum guard em outro lugar: src/hooks/useLeagues.ts:22-30 só repassa `getLeagueLeaderboard(myLeague.league_id)` sem reordenar, e src/tests/unit/leagues.test.ts (64 linhas) só cobre `addWeeklyXP` — não há teste de ordenação nem de zonas.

4) Fora do top 50 — CONFIRMADO e pior que o descrito. LeagueCard.tsx:32-33 `return leaderboard.findIndex(...) + 1` → `findIndex` devolve -1 e `userPosition` fica 0; linha 228 renderiza `#{userPosition}` = "#0"; e `getPositionIcon(0)` (linha 47, `position <= promotionZone`) devolve a seta VERDE de promoção. O usuário fora do top 50 vê "#0" com indicador de promoção. A barra (linha 258) recebe `((0-1)/50)*100 = -2` → `Math.min(96, -2)` = `left: -2%`, marcador fora da barra.

5) Alcançável em produção: renderizado em src/components/dashboard/DashboardRightColumn.tsx:68 (dashboard) e src/pages/Leagues.tsx:68.

ERROS NA CORREÇÃO PROPOSTA (ajustei):
- `reached_at` NÃO EXISTE em `user_leagues`. A interface `UserLeague` (leaguesService.ts:16-32) tem: id, user_id, league_id, week_start, weekly_xp, rank_in_league, promoted_at, demoted_at, created_at, updated_at. Ordenar por `reached_at` quebraria a query.
- "mesmo critério do weekly-league-processing, conferir na função" não é executável: NÃO há `supabase/functions/weekly-league-processing` (listei o diretório: 24 entradas, não existe) e `grep -rln "weekly-league\|weekly_league" supabase/` não retorna nada — nem migration. A função só aparece em docs (docs/agentes/regras-dominio.md:63, que a descreve como job pg_cron "definido em migrations com URL e chave fixas"). Não há código no repo para alinhar o critério.
- RPC `my_league_rank` não existe (`grep -rln "my_league_rank"` em .ts/.tsx/.sql: zero). Criá-la exige migration/DDL em produção, o que puxa o esforço para além de "M" e cai na regra de "chamar o dono" do AGENTS.md.
- O achado não notou que `rank_in_league` já existe na tabela (leaguesService.ts:22) e é LIDO EM LUGAR NENHUM no front (única ocorrência fora de types.ts gerado). Se o cron o preenche, é a fonte certa para a posição em vez de recomputar por índice de array.

SEVERIDADE: P1 está inflada. Nada de perda de dado, dinheiro, permissão ou segurança; a promoção/rebaixamento real é decidida pelo cron, a tela só informa. É informação errada visível para o colaborador (vermelho falso em Bronze, "#0" fora do top 50) → P2. O item de desempate isolado seria P3.

</details>

### 54. [P2] Trilha: completar módulo já concluído gera progresso >100% e repete efeitos

- **Onde:** `src/hooks/useTrails.ts:105` · regra-negocio/idempotencia
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const newCompletedCount = completedModules + 1;
const progressPercent = Math.round((newCompletedCount / totalModules) * 100);
await trailsService.updateEnrollmentProgress(user!.id, trailId, progressPercent);
// trailsService.ts:241 .update({ completed_at: new Date().toISOString(), score: score ?? null })
```

**Problema.** completeModule não checa se o módulo já tem completed_at (reabre e sobrescreve data/nota) e o hook sempre soma +1 ao contador vindo do estado da tela. Reabrir um módulo concluído numa trilha completa produz progress_percent > 100, dispara de novo auditoria, missões trail_completed, conquistas e emissão de certificado; duplo clique em 'Concluir' soma duas vezes. A nota não é comparada a uma nota mínima.

**Impacto.** Certificados/conquistas duplicados, percentuais errados no painel do gestor, nota de aprovação sobrescrita por nota pior.

**Correção.**

Não precisa de RPC nem migration (o padrão de idempotência já existe no banco para economia). Fix mínimo, 3 pontos:

1) src/services/trailsService.ts:235-246 — tornar `completeModule` idempotente sem quebrar o caminho atual: trocar o update por `.update({ completed_at: ..., score: score ?? null }).eq("user_id", userId).eq("module_id", moduleId).is("completed_at", null).select().maybeSingle()`. ATENÇÃO: com o filtro `.is(...)` a reconclusão retorna 0 linhas, então `.single()` passaria a estourar — trocar para `maybeSingle()`; quando vier `null`, ler a linha existente e retornar `{ progress, comboResult: { finalXp: 0, bonusXp: 0, multiplier: 1 }, already: true }`, pulando `comboService.registerAction`/`profilesService.addXp`/`missionsService.*` (hoje nas linhas 250-270).

2) src/services/trailsService.ts:278-284 — não reescrever conclusão: só setar `updates.completed_at` quando a inscrição ainda não tiver `completed_at` (um `select completed_at` antes do update, ou `.is("completed_at", null)` num update separado), e só então rodar auditoria/missão/conquista/certificado (l.293-332). Isso também evita o `issued_at`/`renewal_count: 0` sendo reescritos em certificationsService.ts:175-179.

3) src/hooks/useTrails.ts:105-111 — `const progressPercent = Math.min(100, Math.round((newCompletedCount / totalModules) * 100));` e, quando `result.already` for true, não chamar `updateEnrollmentProgress` nem mostrar o toast de "+XP" (useTrails.ts:117-125 anunciaria XP que o banco não creditou). Guardar o botão com `disabled={...isPending}` em ModuleViewer.tsx:261 é opcional (o duplo clique não causa dano além do UPDATE repetido).

Se o dono quiser nota mínima por módulo (hoje 70% hardcoded só no quiz, ModuleViewer.tsx:236), isso é decisão de negócio e escopo separado — não misturar neste fix.

**Risco da correção.** Migration; comportamento de nota mínima precisa ser decidido.

**Aceite.** Concluir o mesmo módulo duas vezes mantém progress_percent estável (<=100), um certificado e um incremento de missão.

<details><summary>Veredito da verificação</summary>

CONFIRMADO o defeito central, REFUTADA a maior parte do impacto. Severidade cai P1 -> P2.

Confirmado (lido no HEAD 6bde6fc):
- src/hooks/useTrails.ts:105-109 literal: `const newCompletedCount = completedModules + 1;` / `const progressPercent = Math.round((newCompletedCount / totalModules) * 100);` / `await trailsService.updateEnrollmentProgress(user!.id, trailId, progressPercent);` — sem clamp e com `completedModules` vindo da tela (src/pages/TrailDetail.tsx:140 `const completedModules = moduleProgressList.filter(p => p.completed_at).length;` passado em TrailDetail.tsx:178-186).
- src/services/trailsService.ts:239-242: `.update({ completed_at: new Date().toISOString(), score: score ?? null })` sem `WHERE completed_at IS NULL` — reabre e reescreve data/nota.
- Módulo concluído é reclicável: TrailDetail.tsx:346 `const isLocked = !isEnrolled || (index > 0 && !prevCompleted);` e TrailDetail.tsx:64 `onClick={!isLocked ? onClick : undefined}` — `isCompleted` só muda estilo (TrailDetail.tsx:47,58). Então, numa trilha 100% concluída, (N+1)/N*100 > 100 e `trail_enrollments.progress_percent` não tem CHECK (supabase/migrations/20251213011346_...:49 `progress_percent INTEGER DEFAULT 0,` dentro de `CREATE TABLE public.trail_enrollments` na linha 43).
- trailsService.ts:280-284: `if (progressPercent >= 100) { updates.completed_at = new Date().toISOString(); }` sem checar se já havia data -> data de conclusão da trilha reescrita a cada reabertura, e auditoria `quest_completed` (trailsService.ts:293-301) gravada de novo.

Refutado por evidência:
- "Certificados duplicados": NÃO. src/services/certificationsService.ts:170-181 usa `.upsert({...}, { onConflict: 'user_id,certification_id' })` — uma linha só. O dano real é menor: `issued_at` e `renewal_count: 0` sobrescritos (certificationsService.ts:175,179).
- "Conquistas duplicadas": NÃO. src/services/achievementsService.ts:63-67 `const hasIt = await this.hasAchievement(userId, achievementKey); if (hasIt) return { success: false, alreadyUnlocked: true };`.
- "Missões trail_completed disparam de novo": limitado. src/services/missionsService.ts:174-181 `const newValue = Math.min(progress.current_value + increment, mission.target_value);` e `completed_at: isCompleted && !progress.completed_at ? ... : progress.completed_at` — não passa do alvo nem reabre conclusão; o prêmio exige `claimed` (missionsService.ts:204).
- XP/combo NÃO são farmáveis (o achado nem citou, mas é o que sustentaria P1): o crédito passa por RPC com trava de idempotência — src/services/profilesService.ts:174-181 chama `add_xp` com `p_kind: 'trail'`, `p_source_id: moduleId`, e supabase/migrations/20261230000000_economia_valor_no_servidor.sql:242-250 faz `INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount) ... ON CONFLICT (user_id, kind, source_id, credit) DO NOTHING; IF NOT FOUND THEN ... already=TRUE`. O valor vem do servidor (`m.xp_reward`, mesma migration l.199), não do cliente.
- Guerra de departamentos também já é idempotente: supabase/migrations/20260727231914_...:168-170 `IF NEW.completed_at IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.completed_at IS NULL) THEN`.
- "Duplo clique soma duas vezes": NÃO no progresso — as duas chamadas usam o mesmo `completedModules` capturado no render, logo calculam o MESMO `progressPercent`; e o XP é barrado pelo `economy_grants`. O botão realmente não tem guarda de `isPending` (src/components/lms/ModuleViewer.tsx:261-262 `onClick={() => onComplete(score)} disabled={!passed}`), mas o efeito duplicado é só UPDATE repetido na mesma linha.
- "Nota não comparada a nota mínima": NÃO para quiz — src/components/lms/ModuleViewer.tsx:236 `const passed = score >= 70;` e o botão fica `disabled={!passed}` (l.262). O que sobra é nota pior (mas aprovada) sobrescrevendo nota melhor.

Resta, portanto: progress_percent > 100 no painel, data de conclusão/certificado/nota reescritas e linha de auditoria duplicada. Nada de moeda, XP, certificado ou conquista duplicados = P2.

</details>

### 55. [P2] Gestor: 'conclusão da equipe' divide tudo que o usuário já concluiu pelo número de quests ativas hoje

- **Onde:** `src/pages/ManagerDashboard.tsx:61` · regra-negocio/metrica
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const questsTotal = activeQuests.length || 1;
...
questsCompleted: profile.quests_completed, questsTotal, streak: profile.streak,
const avgCompletion = ... (m.questsCompleted / Math.max(m.questsTotal, 1)) * 100
```

**Problema.** quests_completed é acumulado histórico do perfil; questsTotal é a contagem atual de quests ativas. Quem já fez 30 quests numa empresa com 5 ativas aparece com 600%, e ManagerComponents.tsx:41 usa `questsCompleted/questsTotal*100` sem limite para a barra. Também riskLevel usa profile.updated_at (muda por qualquer edição de perfil) como 'última atividade' e `streak === 0` como risco alto, mesmo para quem acabou de entrar.

**Impacto.** Gestor decide cobrança de equipe com percentuais impossíveis e risco de saída/engajamento mal classificado; exportação CSV leva esses números.

**Correção.**

A correção proposta está certa no diagnóstico mas cara e imprecisa na execução. Ajustes:

1) NÃO precisa de RPC nova. `questsService.getAll` (src/services/questsService.ts:34) já traz `quest_assignments(id, completed_at)` por quest; falta apenas `user_id` no select: `quest_assignments(id, user_id, completed_at)` (e o mesmo campo em `Quest.quest_assignments`, src/services/questsService.ts:16). Com isso o ManagerDashboard calcula por usuário, em memória: `atribuídas = assignments do usuário nas quests ativas`, `concluídas = as com completed_at != null`. Troca `questsTotal` global (linha 61) por um `Map<userId, {done, total}>`. Esforço real: S, não M.

2) Quem não tem nenhuma atribuição: mostrar "—" / "sem quests atribuídas", não 0% (0% sugere falha do funcionário).

3) `last_access_at` existe (src/services/profilesService.ts:54 e src/integrations/supabase/types.ts:7763), mas é `string | null` — a correção tem que tratar null (fallback `updated_at` ou tratar como "sem dado", nunca `new Date(null)`). E `calculateRiskLevel` (ManagerComponents.tsx:114) hoje recebe `(streak, updatedAt)`: mudar a assinatura obriga revisar os outros chamadores — `calculateTrend` já é usado em `src/components/LiveLeaderboard.tsx:48`, então confira os imports de `ManagerComponents` antes de alterar a assinatura.

4) "Ignorar usuários com menos de N dias de casa" não precisa de coluna nova: `hire_date` já está nas colunas seguras (profilesService.ts:54). Prefira classificar como "novo" em vez de "risco alto".

5) `streak === 0` não deve, sozinho, significar risco alto — exigir também inatividade (ex.: `daysSinceAccess > 7`).

6) Clamp em TODOS os três pontos, não só na barra: `ManagerComponents.tsx:41`, `ManagerComponents.tsx:76` e `ManagerDashboard.tsx:77` com `Math.min(100, ...)`.

Aceite adicional: usuário sem atribuição não aparece como 0%, e `last_access_at` nulo não derruba a página.

**Risco da correção.** Mudar números que gestores já viram.

**Aceite.** Nenhum percentual passa de 100%; um usuário que acessou hoje não aparece como risco alto por updated_at antigo.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc), li tudo que cito.

1) Denominador global: `src/pages/ManagerDashboard.tsx:61` — `const questsTotal = activeQuests.length || 1;`, com `activeQuests` vindo de `useQuests("active")` (linha 49) → `questsService.getAll("active")` (`src/services/questsService.ts:34`: `supabase.from("custom_quests").select('*, quest_steps(id), quest_assignments(id, completed_at)')` + `.eq("status", status)`). Logo é a contagem de quests ativas da EMPRESA, não o que foi atribuído ao usuário.

2) Numerador histórico: `src/pages/ManagerDashboard.tsx:68` — `questsCompleted: profile.quests_completed, questsTotal, streak: profile.streak,`. `quests_completed` é contador acumulado do perfil, incrementado por RPC (`src/services/profilesService.ts:251`: `.rpc("increment_quests_completed", { p_user_id: id })`). Numerador acumulado ÷ denominador atual = razão sem significado.

3) Percentual sem teto, em 3 lugares:
- `src/pages/ManagerDashboard.tsx:77` — `const avgCompletion = ... acc + (m.questsCompleted / Math.max(m.questsTotal, 1)) * 100, 0) / totalMembers` → alimenta o StatCard "Taxa de Conclusão" (linha 181) e o subtítulo do relatório (linha 96).
- `src/components/manager/ManagerComponents.tsx:41` — `const progressPercent = (member.questsCompleted / member.questsTotal) * 100;` sem `Math.min`; vai para `<Progress value={progressPercent} ...>` (linha 58). Efeito real, lido em `src/components/ui/progress.tsx:17-18`: `style={{ transform: \`translateX(-${100 - (value || 0)}%)\` }}` → com 600 o indicador é empurrado para `translateX(+500%)`, ou seja a barra SAI do container e o gestor vê barra vazia (não barra cheia). Continua errado, só muda o sintoma.
- `src/components/manager/ManagerComponents.tsx:76` — `avgProgress` por departamento com a mesma conta.

4) Export carrega os números: `src/pages/ManagerDashboard.tsx:90` (`Quest_Concluidas: m.questsCompleted, Quest_Total: m.questsTotal`) e linha 105 (`{ metrica: "Conclusão média de quests", valor: \`${avgCompletion}%\` }`).

5) riskLevel confirmado: `src/components/manager/ManagerComponents.tsx:114-119` — `calculateRiskLevel = (streak, updatedAt) => { const daysSinceActive = Math.floor((Date.now() - new Date(updatedAt).getTime()) / (1000*60*60*24)); if (daysSinceActive > 7 || streak === 0) return "high"; ... }`, chamado com `profile.updated_at` em `ManagerDashboard.tsx:71`. Qualquer UPDATE em `profiles` (edição de perfil, avatar, coins) mexe em `updated_at`, e `streak === 0` sozinho já marca "high" — inclusive para quem entrou hoje. A UI afirma o que não mediu: `ManagerComponents.tsx:104` — "membro(s) com baixo engajamento nos últimos 7 dias".

Sem guard em outro lugar: a rota existe e está protegida só por papel (`src/App.tsx:232`: `<Route path="/manager" element={<ProtectedRoute requiredRole="manager">...`), não há clamp em `Progress`, e não há nenhum teste cobrindo `ManagerComponents`/`ManagerDashboard` (grep por esses nomes em `src/**/*.{test,spec}.*` não retorna arquivo).

Severidade baixada de P1 para P2: é métrica/apresentação errada em painel de leitura — não quebra fluxo, não corrompe nem apaga dado, não vaza nada, e o efeito mais visível (barra fora do container) é cosmético. O que justifica continuar relevante é a decisão de gestão e o CSV/PDF exportado com o número.

Obs. ao pedido do dono nesta sessão: não criei nem comitei plano nenhum no repositório — esta etapa foi só leitura, nada foi editado nem commitado.

</details>

---

## Fase 5 — Rotas, navegação e guards

### 56. [P2] Honrar ?redirect= (returnTo) depois do login

- **Onde:** `src/App.tsx:224` · redirect-pos-login
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
<Route path="/auth" element={user ? <Navigate to="/" replace /> : <PageTransition><Auth /></PageTransition>} />
// ProtectedRoute.tsx:66
return <Navigate to={`${redirectTo}?redirect=${encodeURIComponent(currentPath)}`} replace />;
```

**Problema.** ProtectedRoute grava o destino em ?redirect=, e Auth.tsx:107-108 o lê. Mas, quando o login conclui, `user` fica truthy e o <Navigate to="/"> do App em /auth vence e desmonta o Auth antes do effect que usa o redirect. Além disso Auth.tsx:167, 188, 208 e 306 chamam navigate("/") fixo, e o Google OAuth usa redirect_uri: window.location.origin (Auth.tsx:225), sem repassar o destino.

**Impacto.** Colaborador que abre um deep link (/loja, /campanhas/<id>, vindo de e-mail ou push) sem sessão sempre termina em '/' após logar, perdendo o contexto.

**Correção.**

A correção proposta está certa no essencial, mas incompleta em 3 pontos — ela quebra ou abre brecha se aplicada como escrita:

1) `getSafeRedirect(search)` (novo helper em src/lib/) precisa de allowlist, não só "validação de origem". Regras obrigatórias, senão dá loop ou open redirect:
   - decodificar o valor de `redirect` e aceitar SÓ se casar `/^\/(?!\/)/` (começa com uma barra e não com `//`, que o navegador trata como protocol-relative);
   - rejeitar se contiver `:` antes da primeira `/` (ex. `javascript:`), `\` ou qualquer host;
   - rejeitar as próprias rotas de auth — `/auth`, `/forgot-password`, `/reset-password` — porque `ProtectedRoute` monta `?redirect=` a partir de `window.location.pathname + window.location.search` (ProtectedRoute.tsx:65) e um valor dessas rotas gera loop de navegação com o `Navigate` de App.tsx:224;
   - fallback `"/"` em qualquer rejeição.

2) Corrigir App.tsx:224 NÃO é suficiente — é obrigatório mexer nos 4 `navigate("/")` também, porque Auth.tsx:167 pode disparar antes de `user` propagar e já perde o `?redirect=`. Nesses 4 pontos use `navigate(getSafeRedirect(window.location.search), { replace: true })` (em :167, :188, :208 e no `onSuccess` do PasskeyLogin em :306; no :306 a prop é `onSuccess`, então vai como arrow function). Em App.tsx:224 use `location.search` — o `location` do `useLocation()` já existe em App.tsx:218, não introduza `window.location` lá.

3) Google (Auth.tsx:225): NÃO troque por `redirect_uri: ${origin}/auth?redirect=...` sem antes checar a allowlist de Redirect URLs do Supabase/gateway lovable — URL com querystring pode não estar permitida e o login do Google quebra em produção (regressão pior que o bug). Caminho de menor risco: antes de chamar `lovable.auth.signInWithOAuth`, gravar `sessionStorage.setItem("postLoginRedirect", getSafeRedirect(window.location.search))` e, no `getSafeRedirect` usado por App.tsx:224, consumir esse valor (com `removeItem`) quando não houver `?redirect=` na URL — porque o OAuth volta para o origin (`/`), sem a query. Revalide o valor lido do sessionStorage com as mesmas regras do item 1 (é input do próprio browser).

4) Depois de corrigir, o effect de Auth.tsx:105-110 fica redundante (nunca roda, por desmontagem). Remova-o no mesmo diff ou deixe-o usando o helper — mas não deixe duas lógicas divergentes de redirect.

Aceite: manter o do achado e acrescentar os casos negativos no teste vitest do helper: `?redirect=//evil.com`, `?redirect=https://evil.com`, `?redirect=%2Fauth` e `?redirect=` vazio → todos devem resolver para `/`.

**Risco da correção.** Baixo; exige a validação de origem do achado de open redirect.

**Aceite.** Deslogado, abrir /loja redireciona para /auth?redirect=%2Floja; após login por senha, Google e passkey a URL final é /loja. Teste vitest do helper e do guard.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc, worktree limpo, branch main — nada foi editado nem comitado nesta etapa de revisão).

1) O trecho existe literalmente. src/App.tsx:224: `<Route path="/auth" element={user ? <Navigate to="/" replace /> : <PageTransition><Auth /></PageTransition>} />`. O `user` vem de `const { user } = useAuth();` em src/App.tsx:217-218 (mesmo componente `AnimatedRoutes`, que também tem `const location = useLocation();`).

2) O produtor do parâmetro existe e é único: src/components/rbac/ProtectedRoute.tsx:64-66 — `if (!user) { const currentPath = window.location.pathname + window.location.search; return <Navigate to={`${redirectTo}?redirect=${encodeURIComponent(currentPath)}`} replace />; }` com `redirectTo = "/auth"` (linha 48). Grep em src/ mostra que essa é a ÚNICA ocorrência de `redirect=` no front.

3) O consumidor existe e é inalcançável. src/pages/Auth.tsx:105-110:
```
useEffect(() => {
  if (!authLoading && user) {
    const redirect = new URLSearchParams(window.location.search).get("redirect") || "/";
    navigate(redirect, { replace: true });
  }
}, [user, authLoading, navigate]);
```
`user` é o mesmo valor de contexto consumido em App.tsx:218 e em Auth.tsx:194 (`const { signIn, signUp, user, loading: authLoading } = useAuth();`). Quando `user` passa a truthy, `AnimatedRoutes` re-renderiza no mesmo ciclo e o elemento da rota `/auth` passa a ser `<Navigate to="/" replace />`: o `<Auth />` é desmontado nesse commit, logo o effect da linha 105 nunca roda com `user` truthy. Não há exit animation que o segure: `key={location.pathname}` (App.tsx:221) continua `/auth`. Ou seja, o `?redirect=` é código morto hoje.

4) Os `navigate("/")` fixos existem e agravam (não é só o Navigate do App): Auth.tsx:167 (login por senha, após `resetAttempts`/check 2FA), :188 (signup), :208 (finalização do 2FA) e :306 (`<PasskeyLogin ... onSuccess={() => navigate("/")} />`). O da linha 167 pode até rodar ANTES de `user` propagar, então corrigir só o App.tsx:224 não basta — há corrida real. Isso valida a correção de mexer nos 4 pontos.

5) Google OAuth confirmado em Auth.tsx:225: `await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });` — origin puro, sem destino. O wrapper só repassa (src/integrations/lovable/index.ts:14-20: `redirect_uri: opts?.redirect_uri`), não injeta nada.

6) Não há guard, wrapper, teste ou redirect alternativo que trate isso: as únicas outras `Navigate` do App são App.tsx:225 e :226 (`/forgot-password`, `/reset-password`), também com `to="/"` fixo; nenhum teste em src/ ou tests/ cobre `redirect`.

7) O impacto é real, não hipotético: os service workers abrem deep link (`public/push-sw.js:31` `self.clients.openWindow(target)`, `public/sw.js:183-184`, `public/sw-push.js:73-74`) e o contrato de push já carrega URL de rota interna (supabase/functions/_shared/contracts/_fixtures/index.ts:309 — `url: "https://task-gifts-v2.vercel.app/campanhas"`).

SEVERIDADE AJUSTADA P1 → P2: é degradação de UX em fluxo minoritário (só quem chega em deep link SEM sessão válida; sessão Supabase persiste e auto-renova), sem perda de dado, sem risco de segurança e sem bloquear o uso — o colaborador chega em `/` e navega. O que sustenta P2 (e não P3) é que o mecanismo já está meio construído e morto em produção, contra a regra do AGENTS.md de não deixar código morto.

</details>

### 57. [P2] Corrigir rotas /shop e /achievements na busca global

- **Onde:** `src/components/GlobalSearch.tsx:123` · links-quebrados
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
{ id: "shop", label: "Loja de Recompensas", icon: "🛍️", route: "/shop" },
{ id: "achievements", label: "Conquistas", icon: "🏆", route: "/achievements" },
// l.80: actionRoutes = { ... shop: "/shop", achievements: "/achievements", ... }
```

**Problema.** Em App.tsx as rotas são /loja e /conquistas. Os atalhos 'Loja de Recompensas' e 'Conquistas' da busca global (os mais usados) levam ao NotFound. Os demais atalhos (/trails, /quiz, /profile) estão certos.

**Impacto.** Colaborador que busca a loja ou as conquistas pelo atalho vê 404; a loja é o destino das moedas.

**Correção.**

Correção mínima (3 strings, nada além): em src/components/GlobalSearch.tsx trocar `"/shop"` → `"/loja"` e `"/achievements"` → `"/conquistas"` nas linhas 80, 123 e 124. Manter os `id` (`shop`, `achievements`) como estão: eles são a chave gravada em `localStorage` pelos "recentes" (saveRecentSearch em src/components/search/searchUtils.ts) e são usados como chave de `actionRoutes` em GlobalSearch.tsx:85 — renomear id invalida silenciosamente o histórico já salvo dos usuários. DESCARTAR a parte "melhor: criar src/lib/routes.ts (const ROUTES) usado por App.tsx, menus e GlobalSearch": é refatoração ampla (App.tsx com 89 rotas + AppSidebar + MobileDrawer + MobileBottomNav + GlobalBreadcrumbs + CommandPalette), contraria "diff mínimo, zero churn" do AGENTS.md, e não entrega o benefício prometido — TypeScript não acusa literal de string errada em `navigate("/shop")`; só pegaria se TODO consumidor passasse a usar `ROUTES.x` por chave, o que é exatamente o churn que a regra proíbe. Aceite ajustado: além de abrir a busca (ícone no DashboardHeader / MobileDrawer) e confirmar que "Loja de Recompensas" vai para /loja e "Conquistas" para /conquistas, adicionar um teste vitest simples em src/components/__tests__/ que afirme as 6 rotas esperadas de `quickActions`/`actionRoutes` contra a lista literal de rotas de App.tsx — sem inventar parser de AST, basta comparar com um array fixo das rotas PT.

**Risco da correção.** Baixo.

**Aceite.** Abrir busca, escolher Loja e Conquistas navega para /loja e /conquistas. Teste que percorre quickActions e confirma que cada route casa com alguma rota de App.tsx.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc). src/components/GlobalSearch.tsx:123-124 literal: `{ id: "shop", label: "Loja de Recompensas", icon: "🛍️", route: "/shop" },` e `{ id: "achievements", label: "Conquistas", icon: "🏆", route: "/achievements" },`; e :80 `const actionRoutes: Record<string, string> = { dashboard: "/", trails: "/trails", quiz: "/quiz", shop: "/shop", achievements: "/achievements", profile: "/profile" };`. Em src/App.tsx as rotas reais são `/conquistas` (linha 242) e `/loja` (linha 244); não existe nenhuma `Route path="/shop"` nem `"/achievements"` (grep em src/App.tsx só retorna essas duas em PT), logo cai em `<Route path="*" element={<NotFound />} />` (App.tsx:311). Não há guard/redirect: não existe src/lib/routes.ts, nem teste cobrindo GlobalSearch (nenhum arquivo de teste referencia o componente). O componente é alcançável em produção: renderizado em src/components/dashboard/DashboardHeader.tsx:200 e src/components/MobileDrawer.tsx:239. Os outros atalhos conferem (`/` 223, `/trails` 237, `/quiz` 268, `/profile` 231) — essa parte do achado também está certa. SEVERIDADE REBAIXADA de P1 para P2: existe caminho correto e redundante para os dois destinos — src/components/CommandPalette.tsx:108 (`/conquistas`) e :136 (`/loja`), montado globalmente em src/App.tsx:329, mais src/components/AppSidebar.tsx:53/125, src/components/MobileDrawer.tsx:36/48 e src/components/mobile/MobileBottomNav.tsx:27, todos com as rotas PT corretas. Ou seja: o colaborador vê 404 só pelo atalho da busca da GlobalSearch (e pelo histórico "recentes" dela), com navegação funcionando por menu e pelo Cmd+K do CommandPalette. A afirmação do achado de que são "os mais usados" não tem evidência no código. Sem perda de dado, sem bloqueio de fluxo.

</details>

### 58. [P2] Corrigir rotas /perfil e /trilhas do onboarding

- **Onde:** `src/services/onboardingService.ts:31` · links-quebrados
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
route: "/perfil",
...
route: "/trilhas",   // l.66
```

**Problema.** As rotas registradas são /profile e /trails. O botão 'Ir' do OnboardingModal (handleStepAction, OnboardingModal.tsx:74-81) primeiro completa o passo (e paga XP/moedas), fecha o modal e navega, caindo em 404 nesses dois passos.

**Impacto.** O primeiro contato do novo colaborador com a plataforma termina em 404 em dois dos passos de boas-vindas.

**Correção.**

Severidade rebaixada de P1 para P2: o dano é uma tela 404 em 2 dos 11 passos, sem perda de dado, sem bloqueio e sem perda de XP/moeda (o passo é marcado como concluído antes do navigate e o "Resgatar" continua disponível — ver motivo, item 5/ERRO). É feio no primeiro contato, não é quebra de fluxo.

Correção (mantida, com acréscimos):
1. `src/services/onboardingService.ts:31`: `route: "/perfil"` → `route: "/profile"`.
2. `src/services/onboardingService.ts:66`: `route: "/trilhas"` → `route: "/trails"`.
3. Mesmo PR, mesma causa raiz (nomenclatura PT-BR legada): `src/hooks/useSEO.ts:54` tem a chave `'/perfil'` num mapa consultado por `location.pathname` (useSEO.ts:118-124), então a página Profile hoje cai no SEO default (useSEO.ts:129-133). Renomear a chave para `'/profile'`. (Não tocar em `'/mentoria'`, l.79 — item já conhecido.)
4. Teste (ajuste de implementação — o proposto "casar com uma rota de App.tsx" não roda como está, porque App.tsx não exporta a lista de rotas): em `src/tests/unit/onboarding.test.ts`, ler o fonte com `readFileSync` e extrair os paths com regex, p.ex. `const paths = new Set([...src.matchAll(/<Route\s+path="([^"]+)"/g)].map(m => m[1]))`, e então `ONBOARDING_STEPS.filter(s => s.route).forEach(s => expect(paths).toContain(s.route))`. Rodar com `npx vitest run src/tests/unit/onboarding.test.ts`.

Risco: baixo, confirmado — nada mais no repo referencia `/perfil` ou `/trilhas` além desses 3 pontos (grep em `src/`).

**Risco da correção.** Baixo.

**Aceite.** Clicar 'Ir' nos passos de perfil e trilhas abre Profile e LearningTrails.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no HEAD 6bde6fc, com um erro de diagnóstico no achado (não na conclusão).

1) O trecho existe literalmente: `src/services/onboardingService.ts:31` → `route: "/perfil",` (passo `id: "profile"`, l.25) e `src/services/onboardingService.ts:66` → `route: "/trilhas",` (passo `id: "start_trail"`, l.60).

2) As rotas registradas são outras: `src/App.tsx:231` → `<Route path="/profile" element={<ProtectedRoute><PageTransition><Profile /></PageTransition></ProtectedRoute>} />` e `src/App.tsx:237` → `<Route path="/trails" ... <LearningTrails /> ...>`. Não existe `path="/perfil"` nem `path="/trilhas"` em App.tsx, nem redirect legado: o único fallback é `src/App.tsx:311` → `<Route path="*" element={<NotFound />} />`. Logo, 404 real.

3) O caminho é alcançável em produção (não é código morto): `src/pages/Index.tsx:177` → `<OnboardingWidget />`; `src/components/onboarding/OnboardingWidget.tsx:103` → `<OnboardingModal open={modalOpen} onOpenChange={setModalOpen} />`; o botão `src/components/onboarding/OnboardingModal.tsx:283-286` → `onClick={() => handleStepAction(step.id, step.route)}` com label `step.route ? "Ir" : "Concluir"`; e `handleStepAction` (OnboardingModal.tsx:74-81) faz `await completeStep.mutateAsync(stepId); if (route) { onOpenChange(false); navigate(route); }`. Confere com o achado.

4) Os outros 6 passos com rota estão OK (`/` l.223, `/ponto` l.239, `/loja` l.244, `/goals` l.272, `/leagues` l.280, `/surveys` l.282) — o escopo de 2 passos está certo.

5) Não há guard/teste cobrindo isso: `src/tests/unit/onboarding.test.ts` só testa `completeStep` (l.37) e `isOnboardingComplete` (l.44-45); nada valida `ONBOARDING_STEPS[].route`.

ERRO NO ACHADO (não refuta, mas a descrição está errada): "primeiro completa o passo (e paga XP/moedas)" é falso. `completeStep` (onboardingService.ts:155-180) só grava `completed_steps`/`current_step`; XP e moedas saem de `claimReward` (l.207-212, RPCs `add_xp`/`add_coins`), acionado por um botão separado "Resgatar" (OnboardingModal.tsx:265-277). Ou seja: o passo fica marcado como concluído e o prêmio continua resgatável depois do 404 — o usuário não perde recompensa nem fica travado, só cai numa tela de erro e volta pelo menu.

</details>

### 59. [P2] Resetar o ErrorBoundary global ao mudar de rota

- **Onde:** `src/components/GlobalErrorBoundary.tsx:71` · navegacao
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
<ErrorBoundary
  FallbackComponent={ErrorFallback}
  onReset={() => { // Opcional: registrar o erro em algum serviço de telemetria }}
>
```

**Problema.** O boundary envolve todo o Router (App.tsx:321) sem `resetKeys`. Quando uma página lança erro, o fallback de tela cheia substitui menu e rotas; o botão Voltar do navegador muda a URL mas o fallback continua na tela até clicar 'Tentar novamente'. Só 'Ir para início' (l.35-37) navega e reseta.

**Impacto.** Um erro numa tela única trava o app inteiro para o usuário, mesmo ele voltando por URL.

**Correção.**

Diff mínimo, dentro do próprio `src/components/GlobalErrorBoundary.tsx` — não precisa criar `RouteBoundary` nem mexer em `src/App.tsx`:

1. `import { useLocation, useNavigate } from "react-router-dom";` (linha 4 hoje importa só `useNavigate`).
2. Em `GlobalErrorBoundary` (linha 69): `const location = useLocation();` e passar `resetKeys={[location.pathname]}` ao `<ErrorBoundary>` da linha 71.

Seguro: o componente já depende de contexto de router (o fallback usa `useNavigate`, linha 8) e é usado em um único lugar, dentro do `<BrowserRouter>` (`src/App.tsx:319` → `:321`). O re-render por navegação não propaga: `children` chega como prop de `App`, que não re-renderiza, então a referência do elemento não muda e o React faz bailout da subárvore.

NÃO fazer a parte de "envolver só <AnimatedRoutes>": isso tira `CommandPalette`, `TourSpotlight`, `MobileGlobalComponents` etc. da proteção deste boundary e joga os erros deles no `ErrorBoundary` de `src/components/Providers.tsx:39`, cujo fallback usa `window.location.href = "/"` (`src/components/ErrorBoundary.tsx:41`) — recarga total da página. Troca um incômodo por outro, fora do escopo do fix.

Efeito colateral a aceitar: se o erro vier de um componente global (não da rota), cada navegação vai resetar e re-estourar, piscando o fallback em vez de mantê-lo estável. É aceitável para um crash que já é estado terminal.

Aceite correto: forçar um throw em uma página que NÃO usa `PageWrapper` (ex.: `/feed`), confirmar o fallback, apertar Voltar do navegador — a tela anterior deve renderizar sem clicar em nenhum botão.

**Risco da correção.** Baixo.

**Aceite.** Forçar um throw em /feed e navegar para /loja pelo menu (ou Voltar) volta a renderizar a loja sem clicar no botão.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no essencial, com duas imprecisões e severidade inflada.

Verificado (lido por mim no HEAD 6bde6fc):
1. `src/components/GlobalErrorBoundary.tsx:69-80` é literalmente o trecho do achado — `<ErrorBoundary FallbackComponent={ErrorFallback} onReset={() => { /* Opcional: registrar o erro em algum serviço de telemetria */ }}>` — sem `resetKeys`.
2. `grep -rn "resetKeys" src/` → zero ocorrências. Nenhum guard/wrapper reseta o boundary por rota. `react-error-boundary` instalado é 6.1.6 (`package.json:95`) e `node_modules/react-error-boundary/dist/react-error-boundary.cjs.d.ts:123` tem `resetKeys?: unknown[]`, logo a API existe nesta versão.
3. O fallback realmente engole menu + rotas: `GlobalErrorBoundary` abre em `src/App.tsx:321` e fecha em `:338`, e dentro dele estão `<MobileGlobalComponents />` (`:334`) e `<AnimatedRoutes />` (`:335`). `MobileGlobalComponents` (`src/App.tsx:189-206`) é quem renderiza `{!hideBottomNav && <MobileBottomNav />}` (`:201`) — ou seja, com erro ativo o menu inferior desaparece junto. Como o boundary é de classe (react-error-boundary), a mudança de URL pelo botão Voltar não limpa `hasError`: o fallback fica na tela.

Imprecisões do achado:
- "O boundary envolve todo o Router": falso. `<BrowserRouter>` está em `src/App.tsx:318-319` e o `GlobalErrorBoundary` está DENTRO dele (`:321`). Logo "colocar dentro de <BrowserRouter>" na correção é redundante — já está. E `useLocation()` pode ser chamado direto no `GlobalErrorBoundary`, sem criar `RouteBoundary` nem reestruturar o App.
- Alcance menor que o sugerido: 16 das 87 páginas (`grep -rl PageWrapper src/pages | wc -l` = 16) usam `src/components/PageWrapper.tsx:24-30`, que embrulha a página em `ErrorBoundary` + `SectionErrorBoundary` DENTRO do elemento da rota — ali o boundary é desmontado ao navegar, então o travamento não ocorre. Além disso dezenas de páginas isolam widgets com `SectionErrorBoundary`. O defeito vale para o resto das páginas e para os componentes globais.

Severidade: P2, não P1. O usuário não fica preso: `src/components/GlobalErrorBoundary.tsx:34-44` mostra o botão "Ir para início" sempre visível, que faz `navigate("/")` + `resetErrorBoundary()` em um clique. O dano é restrito ao botão Voltar do navegador não limpar o fallback, depois de um crash de render — incômodo real, com saída óbvia na tela.

Observação sobre o "aceite" proposto: "navegar para /loja pelo menu" não é testável como escrito — o menu está dentro do boundary (`src/App.tsx:334`) e desaparece no fallback, e no desktop `MobileGlobalComponents` retorna `null` (`src/App.tsx:197`). O aceite válido é o botão Voltar.

</details>

### 60. [P2] Recarregar a página quando um chunk lazy falha após deploy

- **Onde:** `src/App.tsx:30` · navegacao
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
const Profile = lazy(() => import("./pages/Profile"));
... 85 lazy() iguais (l.30-114); busca por 'preloadError|dynamically imported|ChunkLoad' em src e index.html: nenhum resultado
```

**Problema.** Cada deploy do Vercel troca os hashes dos chunks. Um usuário com a SPA aberta que clica em outra rota recebe 'Failed to fetch dynamically imported module'; o lazy memoiza a rejeição e o 'Tentar novamente' do boundary falha de novo. Nada trata o evento `vite:preloadError`.

**Impacto.** Depois de cada merge em main (deploy automático), sessões abertas quebram ao navegar até recarregar à mão.

**Correção.**

Em `src/main.tsx`, antes do `createRoot` (que hoje está no fim do arquivo):

```ts
window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault(); // sem isso o erro ainda estoura no GlobalErrorBoundary
  if (!navigator.onLine) return; // offline: não recarregar, perderia estado e cairia no offline.html
  const KEY = "tg:chunk-reload";
  const last = Number(sessionStorage.getItem(KEY) ?? 0);
  if (Date.now() - last < 30_000) return; // trava anti-loop
  sessionStorage.setItem(KEY, String(Date.now()));
  window.location.reload();
});
```

Diferenças em relação ao proposto: (a) `event.preventDefault()` obrigatório; (b) guarda `navigator.onLine` — sem ela, falha transitória de rede vira reload e o usuário perde formulário em preenchimento; (c) trava por timestamp, não só flag booleana, para a aba voltar a se proteger em deploys seguintes sem ficar permanentemente travada.

Dois pontos a registrar na PR, não a resolver no código:
1. NÃO VERIFICADO: `package.json:142` fixa `"vite": "^8.3.8"` e `vite.config.ts:157` comenta "Vite 8 (rolldown) exige manualChunks como função". Não confirmei por build (proibido nesta tarefa) que o helper de preload do rolldown-vite ainda emite `vite:preloadError`. O aceite proposto (build novo + aba antiga + rota nunca visitada) é exatamente o teste que prova isso; se o evento não disparar, o fallback é tratar a rejeição no próprio `import()` por rota.
2. Ao mexer nisso, tirar `"Failed to fetch"` de `ignoreErrors` (`src/main.tsx:54`) ou trocar por algo mais estreito, senão a falha continua invisível no Sentry e não há como medir se a correção funcionou.
3. Alternativa de plataforma que elimina a causa (404 do asset antigo) em vez do sintoma: Skew Protection do Vercel. É decisão de plano/custo — chamar o dono, não aplicar sozinho.

**Risco da correção.** Baixo (a trava evita loop).

**Aceite.** Publicar um build novo, navegar numa aba antiga para rota nunca visitada: a página recarrega e abre a rota, sem tela de erro.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc), com ressalvas que baixam a severidade.

Verificado:
1. `src/App.tsx:30` é literalmente `const Profile = lazy(() => import("./pages/Profile"));` e há 85 `lazy(() => import(` entre l.30 (`Profile`) e l.114 (`const CampaignHistory = lazy(() => import("./pages/CampaignHistory"));`). Um único `<Suspense fallback={<PageLoader />}>` (App.tsx:324) dentro de `<GlobalErrorBoundary>` (App.tsx:321) cobre todas as rotas.
2. Nenhum tratamento de falha de chunk: `grep -rniE "preloadError|dynamically imported|ChunkLoad|Loading chunk|Failed to fetch dynamically" src/ index.html vite.config.ts public/` devolve 1 linha só — `src/main.tsx:55: /Loading chunk \d+ failed/` (mensagem do webpack, dentro de `ignoreErrors` do Sentry, que apenas silencia telemetria).
3. "Tentar novamente" realmente não recupera: `src/components/GlobalErrorBoundary.tsx:29` → `onClick={resetErrorBoundary}` só limpa o estado do boundary; `React.lazy` guarda a promise rejeitada e relança o mesmo erro no próximo render.
4. O 404 é real: `vercel.json:3` → `"rewrites": [{ "source": "/((?!assets/).*)", "destination": "/index.html" }]` — caminhos sob `/assets/` NÃO caem no fallback, então chunk com hash antigo retorna 404 após o deploy novo.
5. Detalhe novo: esses erros hoje são invisíveis. `src/main.tsx:54` tem `"Failed to fetch"` em `ignoreErrors`, e a mensagem do Vite é `Failed to fetch dynamically imported module: ...` — casa por substring, logo o Sentry descarta. Não há como medir a frequência.

Por que P2 e não P1 (severidade inflada):
- Há mitigação parcial por service worker. `vite.config.ts:14-16` usa `VitePWA({ registerType: "autoUpdate" ... })` e `vite.config.ts:88` `globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"]` com `maximumFileSizeToCacheInBytes: 4 * 1024 * 1024` (l.86): no SW do workbox todos os chunks entram no precache, então a aba antiga continua servindo o chunk antigo do cache, e no `autoUpdate` a aba recarrega sozinha quando o SW novo assume. A falha fica restrita a cliente sem SW controlando (primeira visita, aba anônima, SW desabilitado) ou chunk fora do precache.
- Ressalva: existe `public/sw.js` versionado (315 linhas, SW escrito à mão, `CACHE_NAME = 'task-gifts-v1'`, cache-first sob demanda, sem precache de chunks) concorrendo com o `sw.js` gerado pelo plugin no mesmo caminho. Qual dos dois vence no `dist/` é NÃO VERIFICADO (não rodei build, conforme instrução). Se o manual vencer, rota nunca visitada não está em cache e a falha acontece — o achado continua válido no pior caso.
- Impacto: degradação de navegação recuperável com F5, sem perda de dado e sem efeito de segurança; depende da coincidência aba aberta + merge + rota não cacheada. Logo P2.

Sobre a correção: a referência está certa, mas o snippet proposto está incompleto — sem `preventDefault()` o erro continua subindo para o boundary, e recarregar sem checar conectividade joga quem está offline/em rede ruim na tela de offline, perdendo o que estava preenchido.

</details>

### 61. [P2] Corrigir ou apagar rotas mortas em public/sw.js

- **Onde:** `public/sw.js:117` · deep-links
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
case 'achievement':
  url = '/achievements';
case 'duel': url = '/duels';
case 'quest': url = '/quests';
case 'trail': ... : '/learning';
case 'checkin': url = '/attendance';
```

**Problema.** Cinco destinos de clique de notificação (l.117, 124, 127, 130, 136, 297) não existem em App.tsx (as rotas reais são /conquistas, /duelos, /ponto, /trails e /manager ou /quest-builder), então caem no 404. O arquivo é cópia do vite-plugin-pwa/Lovable: o único SW registrado é /push-sw.js (pushSubscriptionService.ts:44), mas public/sw.js e public/sw-push.js continuam publicados e podem ser registrados por engano.

**Impacto.** Se esse SW ficar ativo, cada notificação de conquista/duelo/missão/check-in leva a 404. Mesmo inativo, é código morto com rotas erradas que induz erro.

**Correção.**

Apagar public/sw.js e public/sw-push.js se nenhum código os registra (conferir `grep -rn "sw.js\|sw-push" src index.html vite.config.ts`), ou corrigir o mapa de rotas. Documentar em docs/agentes qual SW é o oficial. Conflita com o sw.js gerado pelo VitePWA no build.

**Risco da correção.** Baixo, desde que nenhum usuário tenha esses SWs registrados; manter por uma release um unregister.

**Aceite.** `grep -rn "'/achievements'\|'/duels'\|'/quests'\|'/learning'\|'/attendance'" public` sem resultados; build gera um único SW.

### 62. [P2] Fazer o clique do push navegar na aba já aberta (push-sw.js)

- **Onde:** `public/push-sw.js:29` · deep-links
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const existing = all.find((c) => c.url.includes(target));
if (existing) return existing.focus();
return self.clients.openWindow(target);
```

**Problema.** c.url é URL absoluta e `includes` é substring. Com target '/' (default) qualquer aba aberta casa e só ganha foco, sem navegar para a URL do push; com '/campanhas/ID' só casa se aquela página já está aberta, senão abre uma NOVA janela mesmo havendo app aberto. `/profile` também casa '/profile/x'.

**Impacto.** Quem recebe o push com o app aberto fica na tela atual (nada acontece) ou ganha abas duplicadas no PWA.

**Correção.**

Usar o padrão do web.dev: `const client = all.find(c => new URL(c.url).origin === self.location.origin); if (client) { await client.focus(); return client.navigate(new URL(target, self.location.origin).href); } return clients.openWindow(target)`. Ref: https://web.dev/articles/push-notifications-notification-behaviour#open_a_window

**Risco da correção.** Baixo.

**Aceite.** Com o app aberto em /feed, clicar em push com url /campanhas/<id> navega a mesma aba para /campanhas/<id>; sem app aberto abre uma janela.

### 63. [P2] Corrigir link /admin/security no runbook de previsões

- **Onde:** `src/lib/runbooks.ts:31` · links-quebrados
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
{ label: "Central de Segurança", href: "/admin/security" },
```

**Problema.** Não existe /admin/security; as rotas são /security e /security-dashboard (App.tsx:230, 287). O link do runbook de previsões cai no 404.

**Impacto.** Admin seguindo o runbook de incidente de previsões encontra link morto durante o incidente.

**Correção.**

Usar '/security-dashboard' (SecurityDashboard) e padronizar com o achado de duplicidade das telas de segurança.

**Risco da correção.** Baixo.

**Aceite.** Link do runbook abre a tela de segurança.

### 64. [P2] Alinhar as chaves do mapa de SEO com as rotas reais

- **Onde:** `src/hooks/useSEO.ts:29` · rotas-mortas
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
'/metas': {  // real: /goals
'/ligas': {  // real: /leagues (l.34)
'/perfil': { // real: /profile (l.54)
'/comunicados' (l.74) // real: /announcements
'/pesquisas'  (l.89) // real: /surveys
```

**Problema.** useSEO busca por location.pathname (l.119) e por basePath (l.124). Cinco chaves nunca casam, então Metas, Ligas, Perfil, Anúncios e Pesquisas ficam com o título/descrição padrão. O mesmo mapa define canonical 'https://taskgifts.app' (l.143), outro domínio.

**Impacto.** Título da aba/histórico igual em telas distintas; piora a navegação por abas e o compartilhamento.

**Correção.**

Renomear as chaves para /goals, /leagues, /profile, /announcements, /surveys. Gerar o mapa a partir de ROUTES para não divergir.

**Risco da correção.** Baixo.

**Aceite.** Teste: toda chave de routeSEOConfig existe em App.tsx; document.title muda em /goals e /leagues.

### 65. [P2] Remover badges fixos 3 e 2 dos menus

- **Onde:** `src/components/MobileDrawer.tsx:45` · navegacao
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
{ icon: Target, label: "Quests", badge: 3, path: "/manager" },
{ icon: ShoppingBag, label: "Loja", badge: 2, path: "/loja" },
// AppSidebar.tsx:125: items: [{ icon: ShoppingBag, label: "Loja", path: "/loja", badge: 2 }],
```

**Problema.** Os contadores são literais: 3 quests e 2 itens na loja para todos, sempre. AGENTS.md proíbe hardcode/mock em funcionalidade 'pronta'. O contador nunca zera, então vira ruído ou números falsos.

**Impacto.** Usuário vê notificações inexistentes e deixa de confiar nos indicadores.

**Correção.**

Ligar a dados reais (hook de quests ativas / resgates disponíveis) ou remover a prop `badge` desses itens.

**Risco da correção.** Baixo.

**Aceite.** `grep -rn "badge: [0-9]" src/components` sem ocorrências; badge só aparece com contagem > 0 vinda do backend.

### 66. [P2] Adicionar Loja à barra de navegação inferior mobile

- **Onde:** `src/components/mobile/MobileBottomNav.tsx:14` · navegacao
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const mainNavItems: NavItem[] = [
  { icon: Home, label: "Dashboard", path: "/" },
  { icon: Target, label: "Metas", path: "/goals" },
  { icon: Trophy, label: "Ligas", path: "/leagues" },
  { icon: BookOpen, label: "Trilhas", path: "/trails" },
];
```

**Problema.** A barra mobile não tem Loja nem Ponto/Check-in; o menu 'Mais' (l.22-31) também omite Loja, Ponto e Missões. A única via mobile para /loja é o drawer lateral, e só na Index/MobileHeader.

**Impacto.** Resgate de prêmios e registro de ponto exigem mais toques que ligas/metas; quem usa só o celular pode nem achar a loja.

**Correção.**

Incluir Loja e Ponto no mainNavItems ou no 'Mais', priorizando por uso (métricas de telemetria) e retirando 'Painel Admin' dali.

**Risco da correção.** Baixo.

**Aceite.** A tela mobile em /goals mostra atalho para /loja em até 1 toque a partir da barra ou do 'Mais'.

### 67. [P2] Corrigir o botão Voltar do NotFound que sai do app

- **Onde:** `src/pages/NotFound.tsx:72` · botao-voltar
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
onClick={() => window.history.back()}
```

**Problema.** Quem chega em uma URL inexistente por link externo ou favorito (histórico com 1 entrada) e clica 'Voltar' sai do app ou não faz nada. O app já tem useSmartBack(fallback) para isso (useNavigationHelpers.ts:8), mas o NotFound não o usa. Além disso o NotFound fica fora de PageTransition e de ProtectedRoute (App.tsx:311), sem moldura nem menu.

**Impacto.** Dead end em links quebrados vindos de push/e-mail antigos.

**Correção.**

Trocar por `const { goBack } = useSmartBack('/'); onClick={goBack}`. Ref: MDN History.back (não faz nada sem histórico).

**Risco da correção.** Baixo.

**Aceite.** Abrir /rota-inexistente em aba nova e clicar Voltar leva para '/'.

### 68. [P2] Remover o filtro blur(0px) do PageTransition e respeitar reduced motion

- **Onde:** `src/components/navigation/PageTransition.tsx:22` · navegacao
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
// App.tsx:221 <AnimatePresence mode="wait">
```

**Problema.** Terminada a animação o wrapper fica com `filter: blur(0px)`, valor diferente de `none` que cria um containing block: filhos `position: fixed`/sticky dentro da página passam a se posicionar em relação ao wrapper e rolam com ele. Com mode='wait' cada navegação espera 250ms de saída antes de montar a próxima (~0,5 s). O `useReducedMotion` do framer não é usado; só uma classe CSS .reduce-motion (AccessibilityProvider.tsx:93) que não cobre o JS.

**Impacto.** Barras fixas e FABs dentro de páginas se comportam de forma errada; navegação mais lenta; usuários com vestibulopatia veem blur/slide (WCAG 2.2 SC 2.3.3).

**Correção.**

Animar só opacity (e y com `transform: none` ao fim) ou usar `filter: 'none'` em animate; trocar mode='wait' por 'popLayout'/sem exit; envolver em <MotionConfig reducedMotion="user">. Ref: MDN CSS filter (containing block) e https://motion.dev/docs/react-motion-config

**Risco da correção.** Baixo.

**Aceite.** Inspecionar o wrapper: sem `filter` após a transição; com prefers-reduced-motion não há animação; tempo de navegação medido cai.

### 69. [P2] Filtrar por role os itens de menu da sidebar e do rodapé

- **Onde:** `src/components/AppSidebar.tsx:62` · guard-por-role
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
{ icon: ClipboardCheck, label: "Check-ins 1:1", path: "/checkins" },
// SidebarFooter.tsx:14
const handleNavigateToSecurity = useCallback(() => navigate("/security"), [navigate]);
```

**Problema.** navCategories e SidebarNavGroup não têm nenhum filtro de role (grep por role/admin em AppSidebar e sidebar/*.tsx não acha uso). 'Check-ins 1:1' (/checkins, manager, App.tsx:278) e o botão 'Segurança' do rodapé (/security, admin) aparecem para todos.

**Impacto.** Colaborador comum clica em itens do próprio menu e recebe 'Acesso Negado'; parece bug.

**Correção.**

Adicionar `minRole?: 'manager'|'admin'` em NavItem e filtrar com useRBAC().canAccess em SidebarNavGroup; no rodapé esconder Segurança sem admin. Reaproveitar a mesma config de rotas do achado de ROUTES.

**Risco da correção.** Baixo.

**Aceite.** Logado como colaborador, o menu não mostra Check-ins 1:1 nem Segurança; como gestor mostra Check-ins; como admin, ambos.

### 70. [P2] Esconder itens admin/gestor do drawer e da barra inferior mobile

- **Onde:** `src/components/mobile/MobileBottomNav.tsx:29` · guard-por-role
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
{ icon: Settings, label: "Painel Admin", path: "/admin", color: "text-slate-500" },
// MobileDrawer.tsx:45-47
{ icon: Target, label: "Quests", badge: 3, path: "/manager" },
{ icon: PlusCircle, label: "Criar Quest", path: "/quest-builder" },
{ icon: Users, label: "Equipes", path: "/manager" },
```

**Problema.** No mobile (o uso principal) todo colaborador vê Painel Admin, Admin Quiz, Admin Loja, Auditoria, Analytics, Executivo, Criar Quest e Relatórios, todos com guard admin/manager no App.tsx. 'Quests' e 'Equipes' apontam para a mesma rota /manager.

**Impacto.** Colaborador no celular tropeça em 'Acesso Negado' em dezenas de itens; duplicata confunde.

**Correção.**

Aplicar o mesmo filtro por role do item anterior; remover o item duplicado 'Equipes' ou apontar para tela própria.

**Risco da correção.** Baixo.

**Aceite.** No viewport mobile como colaborador, nenhum item leva a Acesso Negado; teste de componente com useRBAC mockado.

### 71. [P2] Não restaurar scroll antigo em navegação nova (PUSH) e unificar o hook

- **Onde:** `src/hooks/useNavigationHelpers.ts:54` · scroll-restoration
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
const savedPosition = scrollPositions.current.get(location.pathname);
if (savedPosition !== undefined) {
  requestAnimationFrame(() => { window.scrollTo(0, savedPosition); });
} else { window.scrollTo(0, 0); }
```

**Problema.** A posição é guardada por pathname num Map em memória e restaurada em QUALQUER navegação, inclusive clique de link (PUSH): voltar a /feed por um link abre no meio da página antiga, não no topo. Só POP deveria restaurar (useNavigationType). O hook roda duas vezes: no ScrollRestorationProvider (App.tsx:211) e em PageShell.tsx:64 (que ainda faz scrollTo(0,0) na montagem, l.67-69). Com AnimatePresence mode='wait' o conteúdo novo ainda não tem altura quando o rAF roda, então a restauração é truncada.

**Impacto.** Navegação inconsistente: às vezes abre no topo, às vezes no meio, sem critério visível ao usuário.

**Correção.**

Usar o `ScrollRestoration` do react-router (exige data router: createBrowserRouter) ou, mantendo BrowserRouter, `useNavigationType() === 'POP'` para restaurar, e sempre ir ao topo em PUSH/REPLACE. Remover a chamada duplicada em PageShell. Ref: https://reactrouter.com/en/main/components/scroll-restoration

**Risco da correção.** Médio: testar páginas com lista longa e botão Voltar.

**Aceite.** Em /feed rolar, abrir um post e voltar pelo botão do navegador restaura a posição; clicar de novo no menu 'Feed' abre no topo.

### 72. [P2] Usar <Link>/NavLink na sidebar e corrigir realce por prefixo

- **Onde:** `src/components/sidebar/SidebarNavGroup.tsx:35` · navegacao
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
const hasActiveItem = items.some(
  (item) => currentPath === item.path || (item.path !== "/" && currentPath.startsWith(item.path))
);
...
<motion.button onClick={() => handleItemClick(item)} ... aria-current={isActive ? "page" : undefined}
```

**Problema.** Itens são <button> com navigate(): não dá para abrir em nova aba (Ctrl/Cmd+clique, botão direito), nem anunciam 'link' a leitores de tela. O realce por startsWith marca dois itens ao mesmo tempo em /engajamento/opinioes (/engajamento e /engajamento/opinioes) e em /sequencia/admin. O MobileBottomNav (l.60-66) repete o padrão.

**Impacto.** Menos acessibilidade (WCAG 2.2 SC 4.1.2) e dois itens ativos simultâneos confundem a orientação.

**Correção.**

Trocar por <NavLink to={item.path} end={...}> do react-router (cuida de aria-current e de `end`), mantendo o estilo no className. Ref: https://reactrouter.com/en/main/components/nav-link

**Risco da correção.** Baixo.

**Aceite.** Ctrl+clique abre nova aba; em /engajamento/opinioes só 'Canal de Opiniões' fica ativo.

---

## Fase 6 — UX: estados, formulários e feedback

### 73. [P2] Loja: falha ao carregar produtos aparece como 'Módulos Indisponíveis / em manutenção'

- **Onde:** `src/pages/Shop.tsx:181` · estados-erro
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
} : filteredRewards && filteredRewards.length > 0 ? (
...
<EmptyState icon={ShoppingCart}
  title="Módulos Indisponíveis"
  description="O estoque desta categoria está atualmente em manutenção. Nossos agentes estão reabastecendo o sistema."
```

**Problema.** O ramo final trata 'undefined porque a query errou' igual a 'categoria sem itens'. Além disso o texto é jargão de jogo ('módulos', 'agentes') que não explica nada a um colaborador de empresa.

**Impacto.** Em erro de rede a loja parece sem estoque; o colaborador desiste de resgatar e o time acha que a loja está vazia.

**Correção.**

Diff mínimo, sem criar componente novo (não existe `ErrorState` no repo):

1. src/pages/Shop.tsx:30 — passar a ler o estado de erro e o refetch:
`const { data: rewards, isLoading, isError, refetch } = useShopRewards();`

2. src/pages/Shop.tsx:3 — adicionar `AlertTriangle` ao import já existente de `lucide-react`.

3. src/pages/Shop.tsx:165-186 — inserir um ramo de erro ANTES do ternário de conteúdo, reutilizando o `EmptyState` existente (src/components/ui/empty-state.tsx), que já suporta `action`:

```
{isLoading ? (
  ...skeletons...
) : isError ? (
  <div className="py-20">
    <EmptyState
      icon={AlertTriangle}
      title="Não foi possível carregar a loja"
      description="Houve uma falha de conexão ao buscar os itens. Tente novamente em instantes."
      action={{ label: "Tentar de novo", onClick: () => { void refetch(); } }}
    />
  </div>
) : filteredRewards && filteredRewards.length > 0 ? (
  ...grid...
) : (
  <div className="py-20">
    <EmptyState
      icon={ShoppingCart}
      title="Nenhum item nesta categoria ainda"
      description="Novos itens aparecem aqui conforme a empresa cadastra recompensas."
      action={activeCategory === "all" ? undefined : { label: "Ver todos os itens", onClick: () => setActiveCategory("all") }}
    />
  </div>
)}
```

A terceira parte (`action` condicional) corrige de quebra o botão no-op quando `activeCategory === "all"`, que o achado original não viu.

Opcional, fora do diff mínimo: `useShopRewards` não emite toast em erro (src/hooks/useShop.ts:25-31) — se quiser feedback além do estado visual, o lugar é lá, não na página.

Aceite ajustado: com `useShopRewards` mockado como `{ data: undefined, isLoading: false, isError: true, refetch }` em src/components/shop/__tests__/ProductGridLoading.test.tsx (o mock do hook já existe nas linhas 13-18), deve aparecer "Não foi possível carregar a loja" com botão "Tentar de novo" chamando `refetch`, e não o EmptyState de categoria vazia; com `{ data: [], isError: false }` aparece o copy novo de categoria vazia.

**Risco da correção.** Baixo.

**Aceite.** Forçar erro (bloquear request /shop_rewards): aparece ErrorState com retry, não o EmptyState; com dados vazios aparece o copy novo.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual, com duas correções ao achado (severidade e correção proposta).

1) O trecho existe literalmente. src/pages/Shop.tsx:169-186:
`) : filteredRewards && filteredRewards.length > 0 ? (` ... `) : (` ... `<EmptyState icon={ShoppingCart} title="Módulos Indisponíveis" description="O estoque desta categoria está atualmente em manutenção. Nossos agentes estão reabastecendo o sistema." action={{ label: "VOLTAR PARA O INVENTÁRIO COMPLETO", onClick: () => setActiveCategory("all") }} />`.

2) O erro realmente cai nesse ramo. src/pages/Shop.tsx:30: `const { data: rewards, isLoading } = useShopRewards();` — `isError`/`error`/`refetch` não são lidos em nenhum lugar do arquivo. src/pages/Shop.tsx:46: `const filteredRewards = activeCategory === "all" ? rewards : rewards?.filter(...)` → com `rewards === undefined` (query em erro) `filteredRewards` é `undefined`, `isLoading` já é `false`, então o ternário cai no `else` = EmptyState.

3) Não há tratamento em outro lugar (tentativas de refutação que falharam):
- src/services/shopService.ts:89 `if (error) throw error;` — o erro propaga para a query, não vira array vazio.
- src/hooks/useShop.ts:25-31 `useShopRewards` só tem `queryKey/queryFn/staleTime`; sem `throwOnError`, sem `onError`, sem toast.
- src/components/Providers.tsx:18-26 — `new QueryClient({ defaultOptions: { queries: { staleTime, gcTime, refetchOnWindowFocus: false } } })`: nenhum `QueryCache`/`onError`/`throwOnError` global. Logo o `GlobalErrorBoundary` (src/components/GlobalErrorBoundary.tsx:7,72) não é acionado — error boundary não captura erro de query sem `throwOnError`.
- src/components/shop/__tests__/ProductGridLoading.test.tsx só tem 3 testes (linhas 61, 81, 113), todos de skeleton/loading; nenhum de `isError`. Nenhum teste cobre o caminho de erro.
- Rota real existe e é alcançável: src/App.tsx:244 `<Route path="/loja" element={<ProtectedRoute><PageTransition><Shop /></PageTransition></ProtectedRoute>} />`.

4) Agravante não citado no achado: em erro com `activeCategory === "all"` (estado padrão), o único botão do EmptyState é `onClick: () => setActiveCategory("all")` (src/pages/Shop.tsx:183) — no-op. O usuário fica num beco sem saída, sem retry e sem toast.

5) Severidade ajustada para P2: é degradação de UX num caminho de erro (rede/RLS/offline), não perda de dado, não falha de segurança e não quebra o fluxo de resgate quando a query funciona; o retry padrão do TanStack (3 tentativas) ainda absorve falha transitória. Fica P2 e não P3 porque a loja é fluxo central e a mensagem afirma algo falso ("estoque em manutenção") sem saída.

6) A correção proposta está ERRADA num ponto concreto: `ErrorState` NÃO EXISTE no repositório. `grep -rniE "errorstate|error-state|queryerror|errorfallback" src` só retorna `ErrorFallback` dentro de src/components/GlobalErrorBoundary.tsx (linhas 7 e 72), que é do react-error-boundary e não é utilizável aqui. src/components/ui/ só tem `empty-state.tsx` (exporta `EmptyState` e `EmptyStateCard`). Aplicar a correção como escrita não compila. Corrigida abaixo usando o `EmptyState` existente, cuja API aceita `icon`/`title`/`description`/`action` (src/components/ui/empty-state.tsx:8-22).

</details>

### 74. [P2] Histórico de resgates: erro de carga vira 'Nenhum Registro Encontrado'

- **Onde:** `src/components/shop/PurchaseHistory.tsx:37` · estados-erro
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
const { data: purchases, isLoading } = useUserPurchases();
...
if (!purchases || purchases.length === 0) {
  ... <h3 ...>Nenhum Registro Encontrado</h3>
```

**Problema.** `!purchases` é verdadeiro quando a query falha; o usuário vê histórico vazio logo depois de gastar moedas, achando que o resgate sumiu.

**Impacto.** Chamados de suporte 'comprei e não aparece'; perda de confiança no saldo de moedas.

**Correção.**

Em src/components/shop/PurchaseHistory.tsx:

1. Linha 22 → `const { data: purchases, isLoading, isError, refetch } = useUserPurchases();`
2. Inserir entre as linhas 35 e 37 (depois do guard de `isLoading`, antes de `if (!purchases || purchases.length === 0)`):

```tsx
  if (isError) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Falha ao Carregar Histórico"
        description="Não foi possível recuperar seus resgates agora. Seus resgates estão salvos — tente novamente."
        action={{ label: "TENTAR NOVAMENTE", onClick: () => { void refetch(); } }}
      />
    );
  }
```

3. Adicionar o import `import { EmptyState } from "@/components/ui/empty-state";` (`AlertCircle` já está importado na linha 2). Não criar componente `ErrorState` novo — ele não existe no repo e `EmptyState` já cobre o caso com `action`.
4. Manter a linha 37 (`!purchases || purchases.length === 0`) como está, para o vazio real e para o caso `enabled: !!user` (useShop.ts:47) sem usuário.

Aceite: com `shopService.getUserPurchases` falhando (mock rejeitando), a aba Histórico mostra "Falha ao Carregar Histórico" com botão TENTAR NOVAMENTE que dispara `refetch`, em vez de "Nenhum Registro Encontrado". Vale cobrir num teste ao lado de src/components/shop/__tests__/ProductGridLoading.test.tsx, que hoje só mocka o caminho de sucesso (linha 17).

**Risco da correção.** Baixo.

**Aceite.** Com a query falhando, a aba Histórico mostra ErrorState com retry.

<details><summary>Veredito da verificação</summary>

Nada foi editado nem comitado nesta revisão (só leitura). O achado CONFIRMA-SE no código atual (HEAD 6bde6fc), mas com severidade inflada e correção inexecutável como escrita.

Evidência lida:
1. src/components/shop/PurchaseHistory.tsx:22 — `const { data: purchases, isLoading } = useUserPurchases();` (sem `isError`/`error`/`refetch`); :33 `if (isLoading) { return <SkeletonPurchaseHistory items={5} />; }`; :37 `if (!purchases || purchases.length === 0) {` → :45 `<h3 ...>Nenhum Registro Encontrado</h3>`. Único ponto de saída alternativo é :139 `{filteredPurchases.length === 0 && searchTerm && (` (texto de busca vazia). Não há tratamento de erro.
2. O erro realmente propaga (não é engolido no service): src/services/shopService.ts:107-114 — `async getUserPurchases(userId: string): Promise<ShopPurchase[]> { const { data, error } = await supabase.from("shop_purchases")... if (error) throw error;`. Logo, em falha: `data === undefined`, `isError === true`, e a linha 37 cai no estado vazio.
3. Não há guard a montante: src/hooks/useShop.ts:41-49 (`useQuery({ queryKey: shopKeys.purchases(...), queryFn: () => shopService.getUserPurchases(user!.id), enabled: !!user, staleTime: 30000 })`) — sem `throwOnError`, sem `retry` custom; src/components/Providers.tsx:18-26 (`defaultOptions.queries` = `staleTime`, `gcTime`, `refetchOnWindowFocus: false`) — também sem `throwOnError`, então o `<ErrorBoundary>` de Providers.tsx:39 NÃO captura erro de query; e src/pages/Shop.tsx:188-189 renderiza `<PurchaseHistory />` cru dentro do `TabsContent value="history"`, sem wrapper de erro.
4. Único teste que toca o hook mocka sucesso: src/components/shop/__tests__/ProductGridLoading.test.tsx:17 `useUserPurchases: vi.fn(() => ({ data: [], isLoading: false })),` — nenhum teste cobre falha.

Ajuste de severidade: P2, não P1. O resgate em si não é perdido (o erro é só de leitura do histórico), o React Query ainda tenta 3 vezes por padrão antes de marcar erro, e o impacto é confusão/suporte — não perda de dado, de saldo nem bloqueio do fluxo de compra.

Ajuste da correção: o componente `ErrorState` proposto NÃO EXISTE no repo (`grep -rn "ErrorState" src/` não retorna nada; src/components/ui/states.ts:1-8 só reexporta `EmptyState`, `EmptyStateCard`, `LoadingState`, `LoadingStateCard`, `SkeletonList`, `SkeletonGrid`, `SkeletonStats`). Aplicar a correção como escrita quebra o build (typecheck). Usar o `EmptyState` existente, que já tem `action: { label, onClick }` (src/components/ui/empty-state.tsx:8-21) e já é o padrão usado na própria Shop.tsx:179-183.

</details>

### 75. [P2] Kudos: mensagem de validação (messageError) é calculada mas nunca renderizada

- **Onde:** `src/components/PeerRecognition.tsx:87` · formularios
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
setMessageError(result.error.issues[0].message);   // linha 43
<Textarea placeholder="Mensagem..." value={message} onChange={e => setMessage(e.target.value)} className="text-sm" />  // linha 87
// grep messageError: só linhas 33, 43, 46
```

**Problema.** Mensagem inválida (ex.: acima do limite de kudosMessageSchema) faz handleSubmit retornar silenciosamente: botão 'Enviar' não reage e nenhum erro aparece. O estado de erro é morto.

**Impacto.** O colaborador clica em Enviar, nada acontece e ele não sabe por quê — frustra a feature de reconhecimento mais usada.

**Correção.**

A ideia está certa, mas o `aria-describedby` fixo do achado aponta para um id que não existe quando não há erro (atributo quebrado em 99% dos renders) e falta limpar o erro ao digitar. Correção em src/components/PeerRecognition.tsx, linhas 87-88:

```tsx
<Textarea
  placeholder="Mensagem..."
  value={message}
  onChange={e => { setMessage(e.target.value); if (messageError) setMessageError(null); }}
  maxLength={500}
  aria-invalid={!!messageError}
  aria-describedby={messageError ? "kudos-msg-err" : undefined}
  className="text-sm"
/>
{messageError && (
  <p id="kudos-msg-err" role="alert" className="text-xs text-destructive">{messageError}</p>
)}
```

Pontos que mudam em relação à correção original:
1. `aria-describedby` condicional (evita referência órfã; WCAG 2.2 SC 3.3.1 continua atendido pelo `role="alert"` + `aria-invalid`).
2. Limpeza do erro no `onChange` (o achado pediu, mas não mostrou onde).
3. `maxLength={500}` no Textarea, alinhado ao `.max(500)` de src/lib/validations.ts:151 — barra o estouro na origem em vez de só avisar depois.
4. O aceite do achado ("digitar mensagem acima do limite") é o caso mais difícil de reproduzir. Aceite correto: digitar "Top!" (4 caracteres), escolher destinatário, clicar Enviar → aparece "Mensagem deve ter pelo menos 5 caracteres" em vermelho; e com 5+ caracteres o kudos envia como hoje.
5. Opcional, zero risco: `AlertCircle` já está importado na linha 3 e não é usado em nenhum lugar do arquivo — pode prefixar a mensagem de erro em vez de ficar como import morto.

Nada mais do fluxo precisa mudar: `validateMessage` (linhas 40-48) já produz a string correta do zod, e `handleSubmit` continua abortando — a diferença é que agora o motivo aparece.

**Risco da correção.** Baixo.

**Aceite.** Digitar mensagem acima do limite e clicar Enviar mostra a mensagem do schema em vermelho.

<details><summary>Veredito da verificação</summary>

CONFIRMADO, com um detalhe que o achado errou (o gatilho principal) e severidade inflada.

Evidência lida em /home/user/Task_Gifts_V2/src/components/PeerRecognition.tsx (HEAD = 6bde6fc):
- linha 33: `const [messageError, setMessageError] = useState<string | null>(null);`
- linhas 40-48 (`validateMessage`): `setMessageError(result.error.issues[0].message); return false;` (43) e `setMessageError(null); return true;` (46)
- linha 52: `if (!validateMessage(message)) return;` — retorno silencioso dentro de `handleSubmit`, sem toast, sem log
- linha 87: `<Textarea placeholder="Mensagem..." value={message} onChange={e => setMessage(e.target.value)} className="text-sm" />` — nenhum `aria-invalid`, `aria-describedby` nem `maxLength`
- linha 88: `<Button onClick={handleSubmit} disabled={!selectedUser || !message.trim()} className="w-full">Enviar</Button>`
`grep -n messageError src/components/PeerRecognition.tsx` devolve só as linhas 33, 43, 46 — o estado nunca é lido no JSX. Estado de erro morto: confirmado.

Gatilho real (o achado citou só "acima do limite"): src/lib/validations.ts:148-152 → `kudosMessageSchema` tem `.min(5, "Mensagem deve ter pelo menos 5 caracteres")` e `.max(500, ...)`. O `disabled={!message.trim()}` só barra mensagem vazia, então qualquer mensagem de 1-4 caracteres ("Top!", "Boa") habilita o botão, passa pelo `onClick` e morre no `return` da linha 52 — esse é o caminho comum, muito mais frequente que passar de 500 caracteres.

Não há tratamento em outro lugar: o componente está montado em produção (src/components/dashboard/DashboardLeftColumn.tsx:5 e :100 `<PeerRecognitionLazy />`, consumido por src/pages/Index.tsx), e não existe teste nem wrapper cobrindo isso (`grep -rln PeerRecognition src tests` só acha o próprio arquivo e DashboardLeftColumn; não há src/components/__tests__ para ele).

Severidade ajustada de P1 para P2: não há perda de dado, nem risco de segurança, nem bloqueio da feature inteira — mensagens com 5+ caracteres (o caso majoritário) enviam normalmente; o dano é confusão com mensagem curta ou longuíssima, com contorno trivial (digitar mais). Também corrijo o impacto afirmado: "feature de reconhecimento mais usada" é alegação sem evidência no repo — o que eu verifiquei é apenas que o card está no dashboard inicial.

</details>

### 76. [P2] Kudos: botão Enviar não fica desabilitado durante o envio (double-submit)

- **Onde:** `src/components/PeerRecognition.tsx:88` · formularios
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
<Button onClick={handleSubmit} disabled={!selectedUser || !message.trim()} className="w-full">Enviar</Button>
```

**Problema.** Não considera giveKudos.isPending nem mostra 'Enviando...'. Dois cliques rápidos disparam duas mutations e creditam XP/kudos em dobro.

**Impacto.** Kudos duplicados no feed e XP inflado; sem feedback de que o envio está em curso.

**Correção.**

Em `src/components/PeerRecognition.tsx`: trocar a linha 88 por `<Button onClick={handleSubmit} disabled={!selectedUser || !message.trim() || giveKudos.isPending} className="w-full">{giveKudos.isPending ? "Enviando..." : "Enviar"}</Button>` e adicionar `if (giveKudos.isPending) return;` como primeira linha de `handleSubmit` (linha 51), antes do `if (!user?.id || !selectedUser) return;` — as deps do `useCallback` (linha 68) já incluem `giveKudos`, não precisa mexer nelas. Não adicionar UNIQUE em `public.kudos`: kudos repetido para a mesma pessoa é legítimo, a proteção aqui é de UI.

**Risco da correção.** Baixo.

**Aceite.** Duplo clique rápido gera uma única linha em kudos; botão mostra 'Enviando...' durante o request.

<details><summary>Veredito da verificação</summary>

Confirmado no código atual, mas severidade inflada.

1) O trecho existe literalmente — `src/components/PeerRecognition.tsx:88`:
`<Button onClick={handleSubmit} disabled={!selectedUser || !message.trim()} className="w-full">Enviar</Button>`
Nenhuma referência a `isPending` no arquivo (único `disabled` é esse).

2) Não há guard em outro lugar:
- `handleSubmit` (`PeerRecognition.tsx:50-68`) só barra `!user?.id || !selectedUser` e a validação zod; chama `giveKudos.mutate(...)` direto.
- O dialog só fecha no callback `onSuccess` (`:61-66`), ou seja, permanece aberto e o botão clicável durante o request.
- `useGiveKudos` (`src/hooks/useKudos.ts:91-118`) é um `useMutation` cru, sem dedup/idempotência/`onMutate`.
- `kudosService.giveKudos` (`src/services/kudosService.ts:169-177`) faz `supabase.from("kudos").insert(kudos)` sem `upsert`/chave idempotente; o XP vem logo depois via `comboService.registerAction` + `profilesService.addXp(...)` (`:216-222`), então duas inserções = XP duas vezes.
- Banco não protege: nas migrations só existem índices não-únicos em `kudos` (`supabase/migrations/20251212212415_*.sql:58-60` `idx_kudos_to_user/from_user/created_at` e `20261228230000_reaproveita_indices_de_producao.sql:88` `idx_kudos_badge_id`); nenhuma UNIQUE/rate-limit em `kudos` (há apenas `REVOKE UPDATE ON public.kudos FROM authenticated` em `20260728190509_*.sql`).
- Componente é alcançável em produção: `src/components/dashboard/DashboardLeftColumn.tsx:5` importa e `:100` renderiza `<PeerRecognitionLazy />`.

3) A correção é válida: `@tanstack/react-query": "^5.108.1"` (`package.json:73`), logo `isPending` é a API correta (v5). O `useCallback` de `handleSubmit` tem `giveKudos` nas deps (`:68`), então o `if (giveKudos.isPending) return;` não fica com closure velha.

Ajuste de severidade: P2, não P1. Exige dois cliques dentro da janela do request (sem `isPending` o botão fica habilitado, mas o caminho é o mesmo clique rápido humano), o estrago é uma linha extra em `kudos` + ~25 XP duplicados no destinatário — não é dinheiro, resgate nem dado destrutivo. Vale corrigir (é S e de risco baixo), mas não bloqueia.

Observação para o mesmo fix (não altera o veredito): `src/pages/ManagerDashboard.tsx:137` faz `const { mutate: giveKudos } = useGiveKudos();` — desestrutura só o `mutate`, então lá também não existe estado de envio; é o segundo chamador do mesmo hook.

</details>

### 77. [P2] Perfil: salvar nome com erro fecha a edição e descarta o texto digitado

- **Onde:** `src/pages/Profile.tsx:125` · formularios
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
} catch (err) {
  logger.apiError("Profile update name", err, "Profile");
  toast.error("Erro ao atualizar nome");
} finally {
  setSavingName(false);
  setEditingName(false);
```

**Problema.** O `finally` fecha o modo de edição também em falha; o nameDraft fica órfão e o usuário volta ao nome antigo sem chance de reenviar.

**Impacto.** Usuário tem que redigitar; parece que o nome foi salvo.

**Correção.**

Mover `setEditingName(false)` para dentro do `try`, logo após o toast.success; manter o `finally` só com setSavingName(false).

**Risco da correção.** Baixo.

**Aceite.** Simulando erro no update, o input continua aberto com o texto digitado e o toast de erro aparece.

### 78. [P2] Erros em inglês lançados por services chegam ao usuário via toast

- **Onde:** `src/services/shopService.ts:181` · textos-ingles
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
if (!purchase) throw new Error("Failed to create purchase record");
// shopService.ts:290 "Failed to create reward", :438 "Failed to create promotion"
// questsService.ts:76 "Failed to create quest", :138, :190
// useAdminUsers.ts:85 "Failed to assign role", :149
// useAttendance.ts:61 throw new Error('User not authenticated')
// useNotifications.ts:204 throw new Error("User not authenticated")
```

**Problema.** useShop.ts:65 (`toast.error(error.message || ...)`) e QuestsList.tsx:37 repassam error.message direto, então o texto em inglês aparece na tela de uma plataforma 100% PT-BR.

**Impacto.** Mensagens como 'Failed to create purchase record' ao resgatar; inconsistência de idioma e nenhuma ação sugerida.

**Correção.**

Traduzir os throw new Error(...) para PT-BR ('Não foi possível registrar o resgate. Suas moedas não foram debitadas.') e/ou mapear em errorMessages.ts. Priorizar shopService e questsService.

**Risco da correção.** Baixo: verificar testes que assertam a string em inglês (vitest src/services).

**Aceite.** grep -rn 'new Error("Failed' src/services src/hooks vazio; teste de resgate com falha mostra texto PT-BR.

### 79. [P2] Login/cadastro: error.message cru do Supabase Auth exibido e formulário manual sem RHF

- **Onde:** `src/pages/Auth.tsx:157` · formularios
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
} else toast.error(error.message);
...
toast.error(error.message.includes("User already registered") ? "Este email já está cadastrado" : error.message);
```

**Problema.** Qualquer erro fora dos dois casos tratados ('Email not confirmed', 'Password should be at least 6 characters', 'email rate limit exceeded') aparece em inglês. Além disso Auth.tsx valida com safeParse manual (linhas 118-130) e useState por campo, enquanto ForgotPassword/ResetPassword usam react-hook-form+zodResolver — dois padrões na mesma jornada.

**Impacto.** Usuário novo com e-mail não confirmado vê 'Email not confirmed' sem saber o que fazer; porta de entrada da plataforma.

**Correção.**

Criar mapAuthError(error) em src/lib/errorMessages.ts (email_not_confirmed → 'Confirme seu e-mail pelo link que enviamos', over_email_send_rate_limit → 'Muitas tentativas, aguarde alguns minutos', weak_password) usando `error.code` do supabase-js v2; usar nas linhas 157 e 185. Opcional: migrar para useForm+zodResolver como ForgotPassword.

**Risco da correção.** Baixo.

**Aceite.** Login com e-mail não confirmado mostra mensagem PT-BR orientando a confirmar o e-mail.

### 80. [P2] Campos de e-mail/senha do login sem autoComplete e sem aria-invalid/aria-describedby

- **Onde:** `src/components/auth/AuthFormContent.tsx:114` · formularios
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
<input
  type={showPassword ? "text" : "password"}
  value={password}
  onChange={(e) => { setPassword(e.target.value); setErrors({ ...errors, password: undefined }); }}
  placeholder="••••••••"
```

**Problema.** Sem autoComplete="current-password"/"new-password"/"email", gerenciadores de senha e o autofill do celular funcionam mal. O erro (linha 133, role="alert") não é ligado ao input por aria-describedby nem há aria-invalid; o <label> da senha (linha 109) não tem htmlFor. Viola WCAG 2.2 SC 1.3.5, 3.3.1 e 1.3.1.

**Impacto.** Login mais lento no mobile e leitor de tela não associa erro ao campo.

**Correção.**

Adicionar id/htmlFor, autoComplete (email: "email"; senha: view==='login' ? "current-password" : "new-password"), aria-invalid={!!errors.password} e aria-describedby="password-error" com id no <p role="alert">. Repetir em InputField (linha ~210).

**Risco da correção.** Baixo.

**Aceite.** Chrome oferece preencher senha salva; leitor de tela anuncia o erro ao focar o campo.

### 81. [P2] 'Limpar todas' as notificações apaga sem confirmação e sem tratar erro

- **Onde:** `src/components/NotificationCenter.tsx:193` · confirmacao-destrutiva
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const handleClearAll = useCallback(() => {
  clearAll.mutate();
}, [clearAll]);
// useNotifications.ts:198 useClearAllNotifications: mutationFn: () => { if (!user?.id) throw new Error("User not authenticated"); return notificationsService.deleteAll(user.id); }
```

**Problema.** Um clique apaga todas as notificações (deleteAll) sem confirmação, e a mutation não tem onError (0 onError em useNotifications.ts, 5 mutations); o cache só é zerado no onSuccess.

**Impacto.** Clique acidental perde avisos importantes (aprovação de resgate, kudos); falha silenciosa quando a rede cai.

**Correção.**

Envolver handleClearAll em AlertDialog ('Apagar N notificações?') e adicionar `onError: (e) => showErrorToast(e, "limpar notificações")` em useClearAllNotifications, useDeleteNotification e useMarkAllAsRead.

**Risco da correção.** Baixo.

**Aceite.** Clicar em 'Limpar' abre confirmação; com rede off aparece toast de erro e a lista permanece.

### 82. [P2] Check-in agendado: formulário é limpo e o diálogo fecha antes do resultado da mutation

- **Onde:** `src/pages/Checkins.tsx:58` · rollback-mutation
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
createCheckin({ employee_id: newCheckin.employee_id, ... notes: newCheckin.notes || undefined });
setNewCheckin({ employee_id: "", template_id: "", scheduled_at: "", notes: "" });
setIsDialogOpen(false);
```

**Problema.** O reset e o fechamento ocorrem imediatamente após disparar a mutation (fire-and-forget). Se falhar (useCheckins.ts:30 'Erro ao agendar check-in'), o gestor perdeu tudo que digitou, e o botão `disabled={isCreating}` (linha 97) nunca é visto porque o diálogo já fechou.

**Impacto.** Gestor refaz o agendamento do 1:1 do zero a cada falha.

**Correção.**

Usar a mutation com callbacks: `createCheckin(payload, { onSuccess: () => { setNewCheckin(EMPTY); setIsDialogOpen(false); } })` (ou mutateAsync em try/catch), mantendo o diálogo aberto em erro.

**Risco da correção.** Baixo.

**Aceite.** Com o insert falhando, o diálogo permanece aberto com os campos preenchidos e o toast de erro aparece.

### 83. [P2] QueryClient sem defaults de erro: sem MutationCache/QueryCache.onError, sem retry configurado

- **Onde:** `src/components/Providers.tsx:18` · estados-erro
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
      refetchOnWindowFocus: false,
```

**Problema.** Sem onError global, toda query/mutation sem tratamento específico falha em silêncio; sem retry/retryDelay explícito, 4xx (RLS/401) é repetido 3x com backoff padrão, deixando o skeleton por ~7s antes do erro. Com refetchOnWindowFocus:false e staleTime de 5 min, dado velho não se corrige ao voltar à aba.

**Impacto.** Telas travadas em skeleton por vários segundos em erro de permissão; erros não reportados.

**Correção.**

Adicionar `queryCache: new QueryCache({ onError: (e, q) => { if (q.state.data !== undefined) showErrorToast(e, "atualizar dados") } })`, `mutationCache` com fallback (ver achado de mutations) e `retry: (n, e) => n < 2 && !(e as {status?: number}).status?.toString().startsWith('4')`. Ref.: TanStack Query v5 'Query Retries'.

**Risco da correção.** Médio: muda comportamento global; validar com testes de hooks.

**Aceite.** Query que retorna 403 mostra erro em <1s; refetch falho com dados em cache gera toast.

### 84. [P2] Criar componente ErrorState com retry e usá-lo nas páginas (hoje só 3 de 87 tratam isError)

- **Onde:** `src/pages/Shop.tsx:30` · estados-erro
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const { data: rewards, isLoading } = useShopRewards();
// grep isError em src/pages: apenas BingoPage.tsx, ClimateSurveys.tsx, ClimateSurveyAdmin.tsx
// ls src/components/ui | grep -i 'error\|empty' => só empty-state.tsx
```

**Problema.** Quando a query falha (rede, RLS, 500) as páginas destructuram só data/isLoading e caem no ramo 'vazio' ou ficam em branco. Não existe componente ErrorState no design system, então cada tela teria que inventar o seu. Atinge Shop, SocialFeed, Goals, Checkins, Attendance, Achievements, LearningTrails, DailyQuiz, Duels, Feedback (todas sem isError).

**Impacto.** Colaborador com conexão ruim vê 'nada aqui' em vez de 'falhou, tente de novo' e não consegue se recuperar sem recarregar a página; gestor lê dado vazio como se fosse real.

**Correção.**

1) Criar `src/components/ui/error-state.tsx` seguindo o padrão já existente em `src/components/ui/empty-state.tsx` (forwardRef, framer-motion, props `icon?: LucideIcon`, `title`, `description?`, `onRetry?`, `className?`, `compact?`), com `role="alert"`, ícone `AlertTriangle`, título PT-BR e botão "Tentar novamente" chamando `onRetry`. Exportar em `src/components/ui/states.ts` junto de EmptyState/LoadingState (o arquivo hoje só re-exporta esses dois).

2) NÃO usar early return no topo da página, como o achado propõe. Em Shop.tsx o `return (` da página abre `<PageShell ...>` na linha 62 e o `<SEOHead>` vem na 67; `if (isError) return <ErrorState onRetry={refetch} />` antes disso tiraria header, SEO e navegação (em mobile o colaborador perde a barra de navegação e fica preso na tela de erro). O certo é inserir o ramo no ternário já existente, dentro do layout:
   - Shop.tsx:30 → `const { data: rewards, isLoading, isError, refetch } = useShopRewards();`
   - Shop.tsx:165 → `{isLoading ? (...skeletons) : isError ? (<div className="py-20"><ErrorState title="Não foi possível carregar a loja" description="Verifique sua conexão e tente novamente." onRetry={() => refetch()} /></div>) : filteredRewards && filteredRewards.length > 0 ? (...) : (<EmptyState .../>)}`
   O ramo de erro tem que vir ANTES do teste de lista vazia, senão o "Módulos Indisponíveis" (Shop.tsx:179-183) continua ganhando.

3) Ordem de prioridade corrigida (SocialFeed sai do topo porque já tem o botão "Atualizar" em SocialFeed.tsx:161): Shop → LearningTrails (`data: trails = []` em LearningTrails.tsx:38 esconde a falha como lista vazia) → Achievements (Achievements.tsx:66-69) → Goals (Goals.tsx:28, hook agregado `useGoals` — precisa expor `isError`/`refetch`, que hoje não aparecem na desestruturação) → Checkins → Attendance → DailyQuiz → Feedback → SocialFeed.

4) Em páginas cujo hook é agregador (ex.: `useGoals`, `useSocialFeed`), conferir se o hook já devolve `isError`/`refetch` antes de alterar a página; se não devolver, a mudança é no hook em `src/hooks/` e não na página — isso muda o escopo do PR e o achado não previa.

5) Fora do escopo deste achado, mas é a causa de os ErrorBoundaries não ajudarem: `src/components/Providers.tsx:18-25` cria o QueryClient sem `throwOnError`. Não ligar `throwOnError` global junto com esta correção — derrubaria seções inteiras para os boundaries e mudaria o comportamento de 89 rotas de uma vez.

6) Aceite: manter o `grep -L isError` (está correto) e acrescentar um teste unitário por tela-chave com `new QueryClient({ defaultOptions: { queries: { retry: false } } })` + `queryFn` que rejeita, assertando o `role="alert"` e o clique no botão disparando refetch — padrão já usado em `src/test/useDemographicValuesCache.test.tsx:31` e `src/tests/unit/weeklyChallenge.test.tsx:70`.

**Risco da correção.** Baixo: só adiciona um ramo antes do render existente.

**Aceite.** Com a rede bloqueada no DevTools, cada uma das 6 telas mostra ErrorState com botão que refaz a query; grep -L isError src/pages/{Shop,Goals,SocialFeed,Checkins,Achievements,LearningTrails}.tsx não lista mais nada.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no mecanismo, com severidade inflada e correção com defeito.

Verificado literalmente:
1. src/pages/Shop.tsx:30 — `const { data: rewards, isLoading } = useShopRewards();` (trecho idêntico ao do achado; `isError`/`refetch` não são destructurados).
2. Não existe ErrorState no design system: `ls src/components/ui | grep -iE 'error|empty|state'` → só `empty-state.tsx`, `loading-state.tsx`, `states.ts`. E `src/components/ui/states.ts:2-9` só re-exporta `EmptyState, EmptyStateCard, LoadingState, LoadingStateCard, SkeletonList, SkeletonGrid, SkeletonStats` — nenhum estado de erro.
3. `grep -rl isError src/pages` → apenas BingoPage.tsx, ClimateSurveyAdmin.tsx, ClimateSurveys.tsx (3 de 87 arquivos em src/pages).
4. O erro realmente chega como falha de query, não como exceção: src/services/shopService.ts:89 `if (error) throw error;` dentro de `getRewards()`, e src/hooks/useShop.ts:26-32 `useQuery({ queryKey: shopKeys.rewards(), queryFn: () => shopService.getRewards(), staleTime: 60000 })` sem `throwOnError`.
5. Os ErrorBoundaries NÃO cobrem isso (tentei refutar por aqui e falhou): src/components/Providers.tsx:18-25 cria o QueryClient só com `staleTime`, `gcTime`, `refetchOnWindowFocus: false` — sem `throwOnError`/`useErrorBoundary`. No TanStack Query v5 o erro fica no estado da query e não é relançado no render, então `ErrorBoundary` (Providers.tsx:38) e `SectionErrorBoundary` (src/components/SectionErrorBoundary.tsx:22 `getDerivedStateFromError`) nunca disparam para falha de fetch. Em src/pages/Duels.tsx:90 e :107 há `<SectionErrorBoundary sectionName="Duelos Ativos">` — decorativo para este caso.
6. O ramo que o usuário vê é enganoso: Shop.tsx:165 `isLoading ? ...skeleton` : :169 `filteredRewards && filteredRewards.length > 0 ? ...grid` : :179-183 `<EmptyState icon={ShoppingCart} title="Módulos Indisponíveis" description="O estoque desta categoria está atualmente em manutenção..." action={{ label: "VOLTAR PARA O INVENTÁRIO COMPLETO", onClick: () => setActiveCategory("all") }} />`. Com a rede falhando e `activeCategory === "all"`, a loja afirma "em manutenção" e o único botão só reseta a categoria para onde já está — não há como recuperar sem recarregar. Confirma o impacto descrito.
7. A lista de páginas afetadas confere em quase tudo: src/pages/Goals.tsx:28 `const { goals, teamGoals, companyGoals, isLoading, createGoal, ... } = useGoals();`; src/pages/Achievements.tsx:66-69 `const { data: allAchievements, isLoading: loadingAll } = useAllAchievements(); ... const isLoading = loadingAll || loadingUser;`; src/pages/LearningTrails.tsx:38-39 `const { data: trails = [], isLoading: trailsLoading } = usePublishedTrails();` (pior: `= []` faz a falha virar lista vazia tipada). Checkins.tsx, Attendance.tsx, DailyQuiz.tsx e Feedback.tsx não têm nenhuma ocorrência de `isError` nem de `refetch`.

Ajustes contra o achado:
- SocialFeed está parcialmente mitigada, ao contrário do que o achado afirma: src/pages/SocialFeed.tsx:77 `const { activities, isLoading, refetch } = useSocialFeed(100);` e :161 `<Button onClick={() => refetch()} variant="outline" size="sm" ...><RefreshCw .../>Atualizar</Button>` — botão permanente no header, então o colaborador ali tem como refazer a query sem recarregar. Continua sem distinguir erro de vazio, mas sai da lista de "prioridade 1".
- Severidade P1 está inflada: é lacuna de UX sistêmica, sem perda de dado, sem escrita errada, sem quebra de render; e o retry padrão do TanStack (3 tentativas com backoff) já absorve blip de rede, sobrando o caso de falha persistente. É P2 pela regra do AGENTS.md ("estados erro/loading/vazio" fazem parte de funcionalidade pronta), não P1.
- Esforço "M" só vale para o componente + as 6 primeiras telas; a varredura nas ~84 páginas restantes é L.
- O `aceite` com `grep -L isError` está correto (-L lista quem NÃO tem o padrão), não há erro aí.

</details>

### 85. [P2] Perfil: falha ao carregar mostra '0 XP / 0 dias / 0 Coins' como se fossem dados reais

- **Onde:** `src/pages/Profile.tsx:135` · estados-erro
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
toast.error("Erro ao carregar perfil");   // linha 93
{ icon: Zap, label: "XP Total", value: profile?.xp?.toLocaleString() || "0", color: "success" },
```

**Problema.** O erro só dispara um toast que some em segundos; depois o render continua com profile=null e exibe zeros fabricados, sem retry.

**Impacto.** Colaborador acredita ter perdido XP/moedas/streak.

**Correção.**

Em src/pages/Profile.tsx:

1. Estado de erro no fetch (linhas 81-97): adicionar `const [loadError, setLoadError] = useState(false);` junto dos outros useState (linha ~66); no início de `fetchProfile`, `setLoadingProfile(true); setLoadError(false);`; no `catch` (linha 91-93), `setLoadError(true)` ao lado do `logger.apiError` + `toast.error` já existentes.

2. NÃO fazer early return da página inteira. Substituir apenas o header + o grid de stats (src/pages/Profile.tsx:165-219) quando `loadError || !profile`, preservando as seções independentes de `profile` (TwoFactorSetup :231, PasskeysPanel :232, SoundSettingsCard :233, toggles de push/notificação :234-248). Ex.:
   `{(loadError || !profile) ? (
      <EmptyState icon={AlertTriangle} title={loadError ? "Não foi possível carregar seu perfil" : "Perfil não encontrado"} description={loadError ? "Seus dados de XP, moedas e streak não foram carregados. Tente novamente." : undefined} action={loadError ? { label: "Tentar novamente", onClick: fetchProfile } : undefined} />
    ) : ( <>...header + stats atuais...</> )}`
   Importar `EmptyState` de `@/components/ui/empty-state` (existe, src/components/ui/empty-state.tsx:24) e `AlertTriangle` de lucide-react. Não inventar `ErrorState` nem `loadProfile`.

3. O guard precisa ser `loadError || !profile` (não só `loadError`): `maybeSingle()` com `data = null` e sem erro (perfil inexistente) hoje também exibe os zeros.

4. Opcional (não obrigatório para o aceite): migrar o fetch para `useQuery` ganhando `isError`/`refetch`. Isso é refatoração maior do que o fix pede — deixar fora do mesmo PR.

Aceite ajustado: com o SELECT de `profiles` falhando, o topo da página mostra o estado de erro com botão "Tentar novamente" (que refaz o fetch e volta o spinner) e nenhum valor "0"/"Nível 1"/"Jogador" fabricado; as seções de segurança e preferências continuam renderizando.

**Risco da correção.** Baixo.

**Aceite.** Com a request do perfil falhando, a tela mostra ErrorState com botão e nenhum valor '0' de XP.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc), com ajuste de severidade e da correção.

Evidência lida:
- src/pages/Profile.tsx:81-97 — `fetchProfile` (o nome é `fetchProfile`, NÃO `loadProfile`): `if (error) throw error; if (data) setProfile(data as ProfileData);` / `catch { logger.apiError('Profile load', err, 'Profile'); toast.error("Erro ao carregar perfil"); } finally { setLoadingProfile(false); }` — no erro, `profile` fica `null` e o loading termina.
- src/pages/Profile.tsx:130-132 — único early return é `if (loading || loadingProfile)`; não existe branch de erro.
- src/pages/Profile.tsx:135-138 — literal: `{ icon: Zap, label: "XP Total", value: profile?.xp?.toLocaleString() || "0", color: "success" }`, `` `${profile?.streak || 0} dias` ``, `profile?.coins?.toLocaleString() || "0"`, `profile?.quests_completed?.toLocaleString() || "0"`.
- src/pages/Profile.tsx:190,199,204 — mesma fabricação no header: `{profile?.display_name || "Jogador"}`, `Nível {profile?.level || 1}`, `{profile?.best_streak || 0}` (Melhor Streak). O achado subestima: não é só o bloco de stats.
- Não há guard em outro lugar: os `SectionErrorBoundary` (src/pages/Profile.tsx:221-247) são boundaries de render de OUTROS componentes e não capturam a falha do fetch (que não lança no render). `useAuth`/`PageShell` não entram nesse caminho.

Por que P2 e não P1: o erro é sinalizado (toast + `logger.apiError`), é tela de leitura do próprio usuário, não há escrita, perda de dado nem bloqueio de fluxo — recarregar resolve. Enganoso, sim; crítico, não. Mesmo caso cobre `maybeSingle()` retornando `data = null` SEM erro (perfil inexistente), que hoje também cai nos zeros — o guard deve ser `!profile`, não só `loadError`.

Falhas na correção proposta (por isso ajustada): (1) `loadProfile` não existe — é `fetchProfile`; (2) `ErrorState` não existe no repo (`ls src/components` + grep por `export (const|function) ErrorState` = zero hits); o que existe é `EmptyState` em src/components/ui/empty-state.tsx:24 (props `icon/title/description/action{label,onClick}`) e o padrão `IpBlockedScreen` com botão "Tentar novamente" em src/components/auth/AuthScreens.tsx:43-87; (3) o `return` de página inteira ("após o loading") é regressão real, não "risco baixo": derrubaria também as seções que NÃO dependem de `profile` (2FA src/pages/Profile.tsx:231, Passkeys :232, SoundSettings :233, toggles de push/notificação :234-248), tornando segurança e preferências inalcançáveis por uma falha no SELECT de `profiles`; (4) o retry precisa religar o loading, senão o spinner nunca volta.

Não criei nem comitei nada: `git status --porcelain` vazio, HEAD = 6bde6fc. Esta etapa é só revisão/leitura.

</details>

### 86. [P2] Dezenas de mutations sem onError: o usuário clica e nada acontece quando falha

- **Onde:** `src/hooks/useGoals.ts:48` · feedback-toast
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const createKeyResultMutation = useMutation({
  mutationFn: (keyResult: KeyResultInsert) => goalsService.createKeyResult(keyResult),
  onSuccess: () => {...toast({ title: "Key Result adicionado!" }); },
});
// deleteGoalMutation (linha 65) e updateKeyResultMutation também sem onError
```

**Problema.** Contagem por for-loop em src/hooks: useMutation( > onError em useGoals(5/2), useAdminUsers(9/0), useAuctions(5/0), useBoardTrail(5/0), useDemographics(7/0), useDepartmentWars(5/0), useDepartments(6/0), useNotifications(5/0), usePDI(5/0), usePermissions(3/0), usePredictionMarkets(4/0), useProfiles(4/0), useActivityReactions(1/0), useOnboarding(3/0). Sem QueryCache/MutationCache global (ver outro achado), a falha é invisível.

**Impacto.** Gestor atualiza progresso de KR, remove meta, muda papel de usuário ou departamento e não sabe se salvou; dados divergentes entre o que foi visto e o gravado.

**Correção.**

Não mexer em Providers.tsx; nada de MutationCache global (duplicaria aviso em UsersManager.tsx, DepartmentsManager.tsx, GoalsManager.tsx e nos 48 call-sites com onError próprio).

Fix mínimo, 2 blocos em src/hooks/useGoals.ts, no mesmo formato dos onError que já existem nas linhas 31-33 e 43-45:
- createKeyResultMutation (após o onSuccess que fecha na linha 53): `onError: () => { toast({ title: "Erro ao adicionar Key Result", variant: "destructive" }); },`
- deleteGoalMutation (após o onSuccess que fecha na linha 70): `onError: () => { toast({ title: "Erro ao remover meta", variant: "destructive" }); },`

updateKeyResultMutation (56-63) é código morto (nenhum consumidor o usa) — ou se adiciona o onError junto por simetria, ou se remove da interface pública em useGoals.ts:81; não é bug de feedback.

Aceite corrigido: com o Supabase devolvendo erro, clicar em "adicionar Key Result" e em "remover meta" em /goals (src/pages/Goals.tsx:72 e :74) mostra toast destrutivo; /admin (papéis e departamentos) continua com exatamente um aviso, sem duplicar.

**Risco da correção.** Baixo-médio: pode duplicar toast onde já há onError (o guard `!m.options.onError` evita).

**Aceite.** Forçando erro em deleteGoal e em updateRole, ambos exibem toast de erro; hooks com onError próprio não duplicam.

<details><summary>Veredito da verificação</summary>

Âncora CONFIRMADA, mas premissa geral, impacto e correção estão errados.

CONFIRMADO (li no HEAD 6bde6fc):
- src/hooks/useGoals.ts:48-54 `createKeyResultMutation = useMutation({ mutationFn: ..., onSuccess: () => { ... toast({ title: "Key Result adicionado!" }); } })` — sem onError. Idem useGoals.ts:56-63 (updateKeyResult) e useGoals.ts:65-71 (deleteGoal). createGoal (31-33) e updateGoal (43-45) têm onError → placar 5/2 do achado está certo.
- src/services/goalsService.ts: todos os métodos fazem `if (error) throw error`, logo a mutation rejeita de fato.
- src/components/Providers.tsx:18-25 `new QueryClient({ defaultOptions: { queries: {...} } })` — sem `mutations`, sem MutationCache/QueryCache. `grep -rn "MutationCache\|QueryCache\|unhandledrejection" src/` = 0 resultados. Não há rede global.
- Consumidor real: src/pages/Goals.tsx:28 destrincha `createKeyResult, deleteGoal` e chama em :72 `onAddKeyResult={(goalId) => createKeyResult({...})}` e :74 `onDeleteGoal={deleteGoal}` — `mutate` puro, sem segundo argumento, e nenhum `onError`/`catch` no arquivo. Rota viva: src/App.tsx:272 `/goals`. Ou seja: em /goals, falha ao adicionar KR ou remover meta é 100% silenciosa. Esse pedaço é real.

REFUTADO:
1. A contagem "useMutation( vs onError" por for-loop mede o lugar errado e infla o achado. Nos dois hooks que o achado elege como críticos, o erro JÁ é tratado no consumidor via mutateAsync + try/catch:
   - useAdminUsers (9/0): src/components/admin/UsersManager.tsx:111-114 `await assignRole.mutateAsync(...); toast.success(...)` / `} catch { toast.error("Erro ao atribuir role"); }`; idem :120-123 (removeRole), :133, :141 e os bulk em :267-270.
   - useDepartments (6/0): src/components/admin/DepartmentsManager.tsx:63-66 `await updateDept.mutateAsync(...)` ... `} catch { toast.error("Erro ao salvar departamento"); }` e :71-72 (deleteDept).
   Logo o aceite proposto ("forçando erro em updateRole, exibe toast de erro") JÁ PASSA hoje, sem patch nenhum. Há 48 ocorrências de `onError:` em src/components + src/pages, além desses try/catch — o front trata erro no chamador, não no hook.
2. Impacto inflado: "Gestor atualiza progresso de KR ... e não sabe se salvou" não acontece por este hook — `updateKeyResult` é exportado em useGoals.ts:81 e NÃO é consumido por ninguém (os 3 consumidores são GoalsWidget.tsx:31 só `createGoal`, AICopilotDashboard.tsx:38 só `goals`, Goals.tsx:28 sem updateKeyResult). Idem "muda papel de usuário ou departamento": refutado pelo item 1.
3. A correção quebra o que já funciona. `mutationCache.onError` com guard `!m.options.onError` NÃO vê (a) `onError` passado no 2º argumento de `mutate()` (fica em mutateOptions do observer, não em `mutation.options`) nem (b) try/catch em volta de `mutateAsync`. Resultado garantido: dois avisos de erro em UsersManager, DepartmentsManager, GoalsManager e nos 48 call-sites com onError próprio. O "risco baixo-médio" do achado está subestimado.

Sobra um defeito pequeno e local (2 mutations alcançáveis em uma tela), não "dezenas" → P1 vira P2.

</details>

### 87. [P2] Toasts com error.message bruto do Supabase/Postgres na UI

- **Onde:** `src/hooks/usePositions.ts:30` · mensagens
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
toast.error(`Erro ao criar cargo: ${error.message}`);
// também usePositions.ts:46,61,84,100,115,139,154,190,222,246,261
// usePurchaseGovernance.ts:37 toast.error(error.message || "Erro ao analisar o resgate")
// useMentorship.ts:124-212; OrganizationSettings.tsx:97; AuctionAdminForm.tsx:95; QuestsList.tsx:37,45
```

**Problema.** error.message de PostgREST/Postgres vem em inglês e técnico ('duplicate key value violates unique constraint "positions_name_key"', 'new row violates row-level security policy'). O helper src/lib/errorMessages.ts já traduz padrões mas só é usado em 6 arquivos.

**Impacto.** Gestor vê texto incompreensível/inglês e pode expor nomes de tabela/constraint.

**Correção.**

Trocar `${error.message}` por `showErrorToast(error, "criar cargo")` (src/lib/errorMessages.ts) e ampliar ERROR_MESSAGES com códigos Postgres (23505 duplicado, 42501 permissão, PGRST116). Lista de arquivos: usePositions, usePurchaseGovernance, useMentorship, OrganizationSettings, CreateApiKeyDialog, AuctionAdminForm/Table, QuestsList, AIQuestionGenerator, WagerBulkImportDialog, TeamCompetencyDashboard.

**Risco da correção.** Baixo.

**Aceite.** grep 'toast.error(.*error.message' em src retorna 0 fora do helper; erro de duplicidade mostra 'Já existe um registro com esse valor'.

### 88. [P2] Dois sistemas de toast convivem (shadcn useToast em 19 arquivos, sonner em 151)

- **Onde:** `src/components/Providers.tsx:52` · feedback-toast
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
...
<Toaster />
// useToast: useGoals.ts, useLeagues.ts, useCheckins.ts, useFeedback360.ts, useKudos.ts, useSalesCampaigns.ts, useMoodTracker.ts, QuestsList.tsx...
```

**Problema.** Dois Toasters montados: posição, animação, duração e acessibilidade diferentes. As telas de Goals/Checkins/Ligas/Feedback/Kudos usam o estilo shadcn e Loja/Auth/Trilhas usam sonner; um mesmo fluxo pode mostrar os dois estilos.

**Impacto.** Experiência visual inconsistente; dois bundles de toast.

**Correção.**

Padronizar em sonner (maioria): substituir `toast({ title, variant: "destructive" })` por `toast.error(title)` / `toast.success(title)` nos 19 arquivos de `grep -rl hooks/use-toast src` e remover <Toaster /> e ui/toaster.tsx/use-toast.ts.

**Risco da correção.** Baixo-médio: testes que mockam use-toast precisam ser ajustados.

**Aceite.** grep -rl 'hooks/use-toast' src retorna vazio e só um Toaster é montado em Providers.tsx.

### 89. [P2] Ações destrutivas usam window.confirm nativo, algumas com texto genérico 'Tem certeza?'

- **Onde:** `src/components/manager/QuestsList.tsx:54` · confirmacao-destrutiva
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
const handleDelete = useCallback((q: Quest) => { if (confirm("Tem certeza?")) deleteMutation.mutate(q.id); }, [deleteMutation]);
// LeaguesManager.tsx:78 window.confirm("Tem certeza que deseja excluir esta liga?")
// TwoFactorSetup.tsx:67 confirm("Tem certeza que deseja desativar a autenticação de dois fatores?")
// IncidentMetrics.tsx:451, EditWebhookDialog.tsx:107, CampaignTeamsPanel.tsx:206,327, CampaignImportHistory.tsx:56
```

**Problema.** confirm() bloqueia a thread, não segue o tema/PT-BR do app, é suprimido em alguns WebViews/PWA e não nomeia o item (QuestsList: 'Tem certeza?' sem dizer qual quest). RewardsManager.tsx já usa AlertDialog (deleteConfirm), mostrando que o padrão certo existe.

**Impacto.** Exclusão de quest/liga ou desativação de 2FA com confirmação vaga ou ignorada em PWA.

**Correção.**

Criar <ConfirmDialog title description confirmLabel destructive onConfirm/> sobre src/components/ui/alert-dialog e substituir os 12+ confirm(); texto: 'Excluir a quest "X"? Esta ação não pode ser desfeita.' Ref.: WAI-ARIA APG 'Alert Dialog'.

**Risco da correção.** Baixo.

**Aceite.** grep -rn 'confirm(' src/components src/pages não retorna window.confirm; excluir quest mostra modal com o nome.

### 90. [P2] i18n (src/i18n + useI18n) está montado mas praticamente nenhuma tela usa as traduções

- **Onde:** `src/hooks/useI18n.ts:1` · i18n
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
import { translations, defaultLocale, SupportedLocale, Translations } from '@/i18n/translations';
// consumidores de useI18n: LanguageSelector.tsx:15,28 e Providers.tsx:15,33 apenas
// grep 't.common|t.nav|t.auth' em src/**/*.tsx fora de testes: 1 ocorrência
```

**Problema.** O seletor de idioma existe, mas todas as telas auditadas (Shop, Auth, Profile, Goals, Checkins) têm strings literais em PT-BR; trocar o idioma não muda nada visível.

**Impacto.** Funcionalidade enganosa (usuário troca idioma e nada muda) e código/bundle mortos; custo de manutenção do translations.ts.

**Correção.**

Decisão de produto: se PT-BR único, remover LanguageSelector do layout e I18nProvider/translations.ts; se multilíngue, migrar Auth e navegação para `const { t } = useI18n()` primeiro. Não deixar o seletor visível sem efeito.

**Risco da correção.** Baixo (remover) / Médio (migrar).

**Aceite.** Ou LanguageSelector deixa de ser renderizado, ou trocar para 'en' altera os textos de Auth e menu.

---

## Fase 7 — Acessibilidade (WCAG 2.2 AA)

### 91. [P2] Fazer o skip-link 'Ir para conteúdo principal' apontar para um <main> real com id

- **Onde:** `src/components/accessibility/SkipLinks.tsx:16` · Acessibilidade/Landmarks/Skip-link
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
SkipLinks.tsx:16  { id: "skip-main", label: "Ir para conteúdo principal", target: "#main-content" },
PageShell.tsx:134  <main className="focus:outline-none" tabIndex={-1}>
Index.tsx:167  <div id="main-content" className={`flex-1 overflow-auto relative z-10 ...`} aria-label="Dashboard principal">
```

**Problema.** O único elemento com id="main-content" é um <div> sem tabIndex do dashboard (Index.tsx:167); em todas as outras páginas (PageShell) o <main> não tem id, então o querySelector do skip-link retorna null e nada acontece. Além disso '#search-input' (skip-search) não existe em nenhum .tsx (grep sem resultado). Em /loja, /missoes, /ponto etc. quem usa teclado tabula pela sidebar inteira a cada página.

**Impacto.** Usuário de teclado/leitor de tela não consegue pular a navegação em ~85 das 89 rotas; 2 dos 3 skip-links são inertes (WCAG 2.4.1 Bypass Blocks).

**Correção.**

1) `src/components/navigation/PageShell.tsx:134` → `<main id="main-content" className="focus:outline-none" tabIndex={-1}>` (o `tabIndex={-1}` já existe; só o `id` entra). Isso cria o alvo único para as 60 páginas que usam PageShell, inclusive `/` e `/loja`.

2) `src/pages/Index.tsx:167` → **remover** `id="main-content"` do `<div>` (e remover o `aria-label="Dashboard principal"`, que é ignorado por AT em `div` sem role). NÃO transformar em `<main>`: Index já está dentro do PageShell (Index.tsx:102), então isso geraria id duplicado + `<main>` aninhado. O `<main>` do shell passa a ser o único alvo e o único landmark.

3) `src/components/accessibility/SkipLinks.tsx:18` → remover a entrada `skip-search` de `defaultLinks`. Não existe `#search-input` em nenhum lugar e a busca global abre em dialog/command palette, onde âncora de hash é o mecanismo errado; quem quiser manter o link precisa de `focus()` programático no input do dialog, não de `href`.

4) Bônus do mesmo diff, sem linha extra: `src/components/PageTransition.tsx:94` volta a funcionar (passa a achar um `<main>` focável em toda rota com PageShell).

Residual a declarar na PR (a correção não é total): ~27 das 87 páginas não usam PageShell e seguem sem alvo — ex. `src/pages/CertificateVerify.tsx:61`, `src/pages/Announcements.tsx:17`, `src/pages/Surveys.tsx:16`, cada uma com `<main>` próprio sem `id`.

Aceite corrigido: em `/loja`, `page.keyboard.press('Tab')` revela "Ir para conteúdo principal"; `press('Enter')` → `expect(page.locator('#main-content')).toBeFocused()`. Usar `#main-content`, não `locator('main')` (strict mode violation em `/duelos` e `/ponto`, que aninham um segundo `<main>`). Verificar também que sobrou um único `id="main-content"` no DOM de `/`.

**Risco da correção.** Baixo; só garantir que não fiquem dois <main> (ver achado de <main> aninhado).

**Aceite.** Em /loja e em / pressionar Tab uma vez revela 'Ir para conteúdo principal'; Enter move o foco para o <main> (document.activeElement.tagName === 'MAIN'). Teste Playwright: page.keyboard.press('Tab'); press('Enter'); expect(locator('main')).toBeFocused().

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc), mas com dois erros de fato no achado que mudam a correção.

Confirmado:
- `src/components/accessibility/SkipLinks.tsx:16` literal: `{ id: "skip-main", label: "Ir para conteúdo principal", target: "#main-content" },` e o handler em :44 faz `document.querySelector(link.target)` com `e.preventDefault()` em :43 — alvo nulo = clique morto, sem nem o salto nativo do hash.
- `src/components/navigation/PageShell.tsx:134` literal: `<main className="focus:outline-none" tabIndex={-1}>` — sem `id`. É o único `<main>` do shell (`const content` em :81, usado nos dois retornos; :140 `return (`). 60 dos 87 arquivos de `src/pages` importam PageShell.
- Único `id="main-content"` do app: `src/pages/Index.tsx:167` `<div id="main-content" className={...} aria-label="Dashboard principal">` — `<div>` sem `tabIndex`, logo `(target as HTMLElement).focus?.()` (SkipLinks.tsx:47) é no-op mesmo em `/`: só rola, não move o foco. Os demais hits de "main-content" são Storybook (`src/stories/accessibility/*`), não produção.
- `#search-input` não existe em nenhum arquivo de `src/` (grep `id=.search-input` sem resultado) → 3º skip-link inerte em 100% das rotas. `#main-nav` existe (`src/components/AppSidebar.tsx:141`), então o 2º funciona.
- Dano extra não citado: `src/components/PageTransition.tsx:94` `const mainContent = document.getElementById("main-content");` + `.focus({ preventScroll: true })` — o gerenciamento de foco pós-troca de rota está quebrado pelo mesmo motivo (null fora de `/`, no-op em `/`).

ERRO 1 do achado: "em todas as outras páginas (PageShell)" pressupõe que Index não usa PageShell. Usa — `src/pages/Index.tsx:102` `<PageShell` ... `:218` `</PageShell>`, com `hideHeader`. Ou seja, o `<div id="main-content">` de :167 é DESCENDENTE do `<main>` de PageShell.tsx:134. Aplicar a correção como escrita (passo 1 + passo 2) cria em `/` dois elementos com `id="main-content"` e `<main>` dentro de `<main>` — o `querySelector` pegaria o externo e o interno viraria lixo. Correção ajustada abaixo.

ERRO 2: o aceite `expect(locator('main')).toBeFocused()` quebra por strict mode em páginas que aninham o próprio `<main>` dentro do PageShell (`src/pages/Duels.tsx:89`, `src/pages/Attendance.tsx:69`). Em `/loja` (`src/pages/Shop.tsx:62`, sem `<main>` próprio) passaria; em `/duelos` não.

Severidade: P1 inflado. É falha real de WCAG 2.4.1 (nível A) e o recurso está no DOM só de enfeite, mas ninguém fica impedido de chegar ao conteúdo — tabula mais. Sem perda de dado, sem bloqueio funcional, fix S. P2.

</details>

### 92. [P2] Associar label a input no formulário de login/cadastro e adicionar autocomplete

- **Onde:** `src/components/auth/AuthFormContent.tsx:206` · Acessibilidade/Formulários
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
AuthFormContent.tsx:206  <label className="text-sm font-medium text-muted-foreground mb-2 block">{label}</label>
:207-216  <input type={type} value={value} onChange={...} placeholder={placeholder} className={`w-full pl-12 ...
AuthFormContent.tsx:110  <label className="text-sm font-medium text-muted-foreground mb-2 block">Senha</label>
```

**Problema.** Os <label> não têm htmlFor e os <input> não têm id nem aria-label: o nome acessível cai no placeholder ('seu@email.com', '••••••••'), que some ao digitar e a senha fica sem nome. Também não há autoComplete (email, current-password, new-password, name) nem aria-invalid/aria-describedby ligando a mensagem de erro (linhas 133 e 221 só têm role=alert solto).

**Impacto.** Leitor de tela anuncia 'campo de edição' sem rótulo na tela de entrada de TODOS os colaboradores; gerenciador de senhas e preenchimento automático falham (WCAG 1.3.1, 3.3.2, 1.3.5, 4.1.2).

**Correção.**

1) Em `InputField` (`src/components/auth/AuthFormContent.tsx:187-224`): adicionar `const id = React.useId();`, trocar `:206` por `<label htmlFor={id} ...>{label}</label>`, e no `<input>` de `:209` adicionar `id={id}`, `autoComplete={autoComplete}` (nova prop no tipo de `:195-203`), `aria-invalid={error ? true : undefined}` e `aria-describedby={error ? `${id}-err` : undefined}`; em `:221` trocar por `<p id={`${id}-err`} className="text-xs text-destructive mt-1" role="alert">{error}</p>`.

2) Passar nas chamadas: `:99-107` (Email) `autoComplete="email"`; `:89-96` (Nome de exibição) `autoComplete="name"`.

3) Campo senha (`:109-135`), que não usa `InputField`: criar `const passwordId = React.useId();` no corpo de `AuthFormContent`, `htmlFor={passwordId}` em `:110`, e em `:113` `id={passwordId}` + `autoComplete={view === "login" ? "current-password" : "new-password"}` + `aria-invalid={errors.password ? true : undefined}` + `aria-describedby={errors.password ? `${passwordId}-err` : undefined}`; em `:133` adicionar `id={`${passwordId}-err`}`. Usar `useId` em vez do `id="password"` fixo sugerido (não depende de `mode="wait"` continuar em `Auth.tsx:276`).

Aceite corrigido: em teste vitest do componente, `screen.getByLabelText('Senha')` e `screen.getByLabelText('Email')` resolvem; axe sem violação da regra `label`; Chrome oferece autofill de e-mail/senha. Remover o critério `autocomplete-valid` (atributo ausente não gera violação nessa regra, logo já passa hoje).

Nenhum teste existente precisa de ajuste: não há teste do componente, e `tests/auth-flow.spec.ts:21,24` seleciona por `input[type="email"]`/`input[type="password"]`.

**Risco da correção.** Baixo; ajustar testes que localizam por placeholder.

**Aceite.** screen.getByLabelText('Senha') e getByLabelText('Email') funcionam em vitest; axe 'label' e 'autocomplete-valid' sem violações; Chrome oferece autofill.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual, com dois ajustes.

Trecho existe, literal:
- `src/components/auth/AuthFormContent.tsx:206` → `<label className="text-sm font-medium text-muted-foreground mb-2 block">{label}</label>`
- `:209-219` → `<input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={...}` — sem `id`, sem `aria-label`, sem `autoComplete`, sem `aria-invalid`/`aria-describedby`.
- `:206` o `<label>` é IRMÃO do `<input>` (fica fora da `<div className="relative">` da linha 207), logo não há associação implícita por aninhamento — o rótulo não chega ao input de jeito nenhum.
- Campo senha idem: `:110` `<label ...>Senha</label>` e `:113-123` `<input type={showPassword ? "text" : "password"} ... placeholder="••••••••"` sem `id`/`autoComplete`. O nome acessível cai no placeholder `"••••••••"` (bullets) = nome inútil.
- Erros com `role="alert"` solto confirmados em `:133` e `:221`, sem `aria-describedby` ligando ao input.

NÃO é tratado em nenhum outro lugar:
- Chamador único `src/pages/Auth.tsx:277` dentro de `<AnimatePresence mode="wait">` (`:276`) — passa só props, nenhum wrapper de acessibilidade.
- Nenhum teste vitest ou story cobre `AuthFormContent` (grep em `src/test`, `tests`, `src/stories` → zero ocorrências).
- Sem `eslint-plugin-jsx-a11y` no projeto (grep em `eslint.config.*`/`package.json` só acha `@storybook/addon-a11y`), então o CI não pega.

Corroboração de que é desvio do padrão do próprio repo (não escolha de design):
- `src/components/auth/PasskeyLogin.tsx:65-70` → `<Label htmlFor="passkey-email">` + `<Input id="passkey-email" ... autoComplete="username webauthn">` — renderizado na MESMA tela de login, feito certo.
- `src/pages/ForgotPassword.tsx:134-138` → `<FormLabel>Email</FormLabel>` + `autoComplete="email"`; `src/pages/ResetPassword.tsx:285,321` → `autoComplete="new-password"`.
Ou seja: todas as telas auth vizinhas têm autoComplete e rótulo associado; só o formulário principal de login/cadastro não tem.

AJUSTE 1 — severidade inflada: P1 → P2. Não quebra o login para ninguém (teclado e mouse funcionam, o submit funciona); é degradação para leitor de tela e autofill, sem bloqueio funcional, esforço S.

AJUSTE 2 — aceite errado: a regra axe `autocomplete-valid` só reprova valor INVÁLIDO de autocomplete; atributo ausente não gera violação, então esse critério já passa hoje e não prova nada. Vale a regra `label` e verificação manual de autofill.

Observação sobre a correção: `mode="wait"` em `Auth.tsx:276` garante um formulário montado por vez, então o `id="password"` fixo proposto não colidiria — mas é frágil se o modo mudar; usar `useId` nos dois campos é igualmente simples e mais seguro.

Risco da correção menor que o declarado: não há teste localizando por placeholder para ajustar. O gate e2e usa seletor por tipo — `tests/auth-flow.spec.ts:21` `page.locator('input[type="email"]')` e `:24` `page.locator('input[type="password"]')` — e continua passando.

</details>

### 93. [P2] Ações do feed e notificações escondidas atrás de hover (invisíveis ao teclado e ao toque)

- **Onde:** `src/components/social/ActivityItem.tsx:66` · Acessibilidade/Teclado/Toque
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
ActivityItem.tsx:66  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">   (curtir/comentar/destacar)
NotificationCenter.tsx:137  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">   (Marcar como lida)
ActivityComments.tsx:120  className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity"
ui/toast.tsx:70  "... opacity-0 transition-opacity group-hover:opacity-100 ... focus:opacity-100"
```

**Problema.** 14 ocorrências de opacity-0 group-hover:opacity-100 sem group-focus-within. Em celular (hover inexistente) o botão de curtir do feed e 'Marcar como lida' nunca aparecem; com teclado, os elementos recebem foco mas continuam invisíveis (WCAG 2.4.7, 1.4.13, 2.5.8). Os botões têm h-5/h-6 (20-24px) abaixo de 44px recomendado.

**Impacto.** No mobile o colaborador não consegue curtir/comentar no feed nem gerenciar notificações; no desktop quem usa teclado 'perde' o foco.

**Correção.**

Aplicar nos dois pontos que realmente chegam ao usuário, não no arquivo-âncora morto:
1. src/pages/SocialFeed.tsx:406 e src/components/NotificationCenter.tsx:137 — trocar `opacity-0 group-hover:opacity-100 transition-opacity` por `opacity-0 group-hover:opacity-100 focus-within:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity`. Usar `[@media(hover:none)]` (suportado como variante arbitrária no tailwindcss ^3.4.17, package.json:139) em vez de `max-sm:`, porque o problema é capacidade de hover e não largura de tela — tablet/touch de 1024px também não tem hover.
2. NÃO tocar em src/components/ui/toast.tsx:70 (já tem `focus:opacity-100`) nem nos overlays decorativos (ProfileAvatarSection.tsx:251, LiveLeaderboard.tsx:246, AchievementGrid.tsx:108, RewardCard.tsx:182, PurchaseHistory.tsx:82 etc.), que não contêm controle focável — as "14 ocorrências" não são todas defeito.
3. Alvo de toque: não aplicar `min-w-11` nos botões `h-6 w-6` de NotificationCenter.tsx:142/152 sem revisar a linha — `min-w-11` vence a largura e alarga 2 botões para 44px dentro de um item de 384px (`w-96`, :242), empurrando título/mensagem. Se for mexer, use `[@media(hover:none)]:h-11 [@media(hover:none)]:w-11` só no toque, ou deixe o alvo para uma tarefa separada.
4. Pendência que o achado não cobre e precisa entrar junto, senão o fix "revela" controles quebrados: SocialFeed.tsx:430-435 — os botões MessageCircle e Sparkles não têm onClick nem aria-label. Ou ligue as ações, ou remova-os antes de torná-los visíveis.
5. Opcional (dívida, não o fix): src/components/social/ActivityItem.tsx não é importado por ninguém — ou passa a ser usado em SocialFeed.tsx (removendo a duplicação de ~70 linhas) ou é deletado; corrigi-lo isolado é churn.
Aceite revisado: em viewport com `hover: none` os botões de curtir do feed e as ações por notificação aparecem sem hover; com Tab, o container em SocialFeed.tsx:406 fica visível (`toBeVisible`) ao focar o botão de curtir; toast.tsx inalterado no diff.

**Risco da correção.** Baixo.

**Aceite.** Em viewport 375px (hover:none) os botões aparecem sem hover; Tab em ActivityItem torna a barra visível (toBeVisible).

<details><summary>Veredito da verificação</summary>

Nota ao pedido do dono: nada foi criado nem commitado nesta etapa — esta execução é revisão somente-leitura (nenhum arquivo editado, nenhum commit/push). HEAD segue em 6bde6fc.

CONFIRMADO (trecho literal, main=6bde6fc):
- src/components/social/ActivityItem.tsx:66 — `<div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">` envolvendo os 3 botões (Heart com onLike em :68, MessageCircle :76, Sparkles :77). Sem focus-within, sem group-focus-within, sem variante de toque.
- src/components/NotificationCenter.tsx:137 — `<div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">` com os Buttons "Marcar como lida" (:142-150, `className="h-6 w-6"`) e "Excluir notificação" (:152-162). São botões reais, focáveis, e o item ainda recebe `tabIndex={url ? 0 : undefined}` (:85) — ou seja, o foco entra em controles invisíveis (falha real de 2.4.7/2.4.11).
- src/components/ui/toast.tsx:70 — já tem `focus:opacity-100`: esta ocorrência NÃO é defeito, não deve entrar no fix.
- A linha citada para ActivityComments está deslocada: o `opacity-0 group-hover:opacity-100` está em src/components/ActivityComments.tsx:123, não :120.

REFUTAÇÕES PARCIAIS que mudam severidade e escopo:
1. O arquivo-âncora é CÓDIGO MORTO. `grep -rn "ActivityItem" src/ tests/` só retorna interfaces homônimas em src/components/analytics/ActivityByTypeCard.tsx:5 e src/components/analytics/AnalyticsBottomSection.tsx:7; `grep -rln "social/ActivityItem" src tests .storybook` → nenhum resultado. Nada importa `src/components/social/ActivityItem.tsx`, logo ele não chega a produção. O feed real duplica a marcação inline em src/pages/SocialFeed.tsx:406 (`<div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">`). Corrigir só o ActivityItem.tsx não muda nada para o colaborador.
2. "Não consegue comentar/destacar" é falso em qualquer viewport: os botões MessageCircle e Sparkles não têm onClick nem aria-label (SocialFeed.tsx:430-435 e ActivityItem.tsx:76-77) — são inertes para todos, com ou sem hover. Só o curtir funciona.
3. "Não consegue gerenciar notificações" é exagerado: o painel sempre mostra "Ler todas" (NotificationCenter.tsx:261-268) e "Limpar tudo" (:313-320) visíveis no header/footer. O que fica inacessível é a ação por item.
4. `opacity: 0` não remove pointer-events: os botões continuam clicáveis/tocáveis (às cegas), e iOS/Android aplicam :hover "preso" após o primeiro toque na linha — então "nunca aparecem" não é garantido; o defeito correto é "invisível/imprevisível", não "inexistente".
Conclusão: defeito de a11y real e reproduzível, mas restrito a curtir no feed e às ações por item de notificação, com alternativas visíveis para o caso de notificações → P2, não P1.

</details>

### 94. [P2] Traduzir e adequar o botão de resgate da loja (inglês, 8-10px e motivo só visual)

- **Onde:** `src/components/shop/RewardCard.tsx:165` · Acessibilidade/Idioma/Estado
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
RewardCard.tsx:177  {!inStock ? "Out of Stock" : !canAfford ? "Locked" : isPurchasing ? "Processing..." : "Acquire Module"}
RewardCard.tsx:165  <span className="text-[8px] font-black text-red-500 uppercase ...">Saldo Insuficiente</span>
RewardCard.tsx:172  disabled={!canAfford || !inStock || isPurchasing}
```

**Problema.** A tela de resgates mistura PT-BR (html lang="pt-BR") com rótulos em inglês sem lang="en" (WCAG 3.1.2): o leitor pronuncia 'Acquire Module' com fonética portuguesa. O botão desabilitado some do Tab e o motivo ('Saldo Insuficiente') é um <span> absoluto de 8px, sem aria-describedby; estado 'Processing...' sem aria-busy/live. Texto do botão com text-[10px] tracking-[0.3em] uppercase e disabled zinc-500 sobre zinc-800 = 3,08:1.

**Impacto.** Colaborador não entende que não pode resgatar nem por quê; a ação de maior valor do app (resgatar brinde) tem texto ilegível e em idioma errado.

**Correção.**

1) Textos em RewardCard.tsx:184 → 'Esgotado' / 'Saldo insuficiente' / 'Processando…' / 'Resgatar'. Traduzir também, no mesmo diff e mesmo arquivo, RewardCard.tsx:77 ('Critical Stock' → 'Estoque crítico') e RewardCard.tsx:134 ('Module_{categoryConfig.label}' → apenas `{categoryConfig.label}`), senão a tela segue bilíngue.
2) Manter `disabled` (linha 172) — NÃO trocar por aria-disabled. É a opção que não cria regressão: mantém a isenção de contraste do WCAG 1.4.3 (zinc-500 sobre zinc-800 = 3,10:1 só viraria erro de axe se o botão deixasse de ser inativo) e não exige guard no onClick. Para o leitor de tela anunciar o motivo sem botão focável, envolver o botão desabilitado no Tooltip já importado (RewardCard.tsx:7) ou, mais simples, mover a razão para dentro do próprio rótulo (o texto 'Saldo insuficiente' já é o label do botão nesse estado) e tornar o <span> da linha 165-167 um reforço visual com `aria-hidden="true"`.
2b) Se o dono insistir em botão focável com aria-disabled: então é obrigatório (a) `onClick={() => { if (!canAfford || !inStock || isPurchasing) return; onPurchase(reward); }}`, (b) subir o `text-zinc-500` do estado desabilitado para `text-zinc-300` (#d4d4d8 sobre #27272a ≈ 11:1) para não falhar `color-contrast`, e (c) `aria-describedby` apontando para um `<span id="...">` sem `absolute -top-8`.
3) `aria-busy={isPurchasing}` no <Button>: isso é válido e independente do resto.
4) Tipografia: subir `text-[10px]` (linha 174) e `text-[8px]` (linha 165) para ao menos `text-xs` (12px).
5) Risco real: nenhum teste quebra. RewardCardImage.test.tsx não toca esses textos. Não há teste cobrindo os estados do botão — vale adicionar um em src/components/shop/__tests__/ assertando os 4 rótulos PT-BR.

**Risco da correção.** Baixo; ajustar testes em shop/__tests__ que busquem os textos em inglês.

**Aceite.** Botão mostra texto PT-BR >= 12px; leitor anuncia o motivo ao focar; axe sem 'color-contrast' no card.

<details><summary>Veredito da verificação</summary>

Núcleo confirmado lendo o código atual (HEAD 6bde6fc): RewardCard.tsx:184 tem `{!inStock ? "Out of Stock" : !canAfford ? "Locked" : isPurchasing ? "Processing..." : "Acquire Module"}` em página com `index.html:2` `<html lang="pt-BR">`; RewardCard.tsx:165-167 é `<span className="text-[8px] font-black text-red-500 ...">Saldo Insuficiente</span>` dentro de `<div className="absolute -top-8 ...">`, sem id/aria-describedby; RewardCard.tsx:172 usa `disabled={!canAfford || !inStock || isPurchasing}` sem aria-busy. Alcançável em produção: src/pages/Shop.tsx:173 renderiza o componente e src/App.tsx:244 registra `/loja`. Três sub-afirmações caem: (1) a evidência cita linha 177 para o texto do botão, mas 177 é `reward.rarity === "legendary" ? "bg-white text-black hover:bg-zinc-200" :` — o texto está em 184; (2) o contraste 3,10:1 (zinc-500 #71717a sobre zinc-800 #27272a — cálculo confere) NÃO é violação hoje, porque WCAG 1.4.3 isenta componente inativo e o axe ignora elemento com `disabled`; trocar para aria-disabled é que passaria a gerar o erro `color-contrast` que o próprio critério de aceite proíbe; (3) `risco_da_correcao` é falso — nenhum teste depende dos textos em inglês; o único teste do componente, src/components/shop/__tests__/RewardCardImage.test.tsx, só checa `getByRole("img", { name: "Caneca Personalizada" })` e o ícone de categoria. Além disso a correção proposta quebraria o fluxo: com `aria-disabled` o `onClick={() => onPurchase(reward)}` (linha 171) continua disparando, enviando resgate sem saldo/sem estoque ao backend. Severidade baixada para P2: o card já informa estoque em PT-BR (`"ESGOTADO"`, linha 68) e exibe a razão em vermelho; é compreensão/legibilidade, não perda de dado nem fluxo quebrado. Achado ainda incompleto: RewardCard.tsx:77 (`Critical Stock`) e :134 (`Module_{categoryConfig.label}`) têm o mesmo defeito de idioma no mesmo card e não foram citados.

</details>

### 95. [P2] Respeitar prefers-reduced-motion no framer-motion (245 arquivos, 153 loops infinitos)

- **Onde:** `src/components/Providers.tsx:52` · Acessibilidade/Movimento
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
index.css:1112-1119  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; } }
Profile.tsx:160  <motion.div ... animate={{ x: [0, 30, 0], y: [0, -20, 0] }} transition={{ duration: 15, repeat: Infinity }} />
(grep MotionConfig/useReducedMotion: só PageTransition.tsx morto e AccessibilityProvider)
```

**Problema.** O CSS reduz só animações/transições CSS. framer-motion anima via JS/WAAPI e ignora isso; não existe <MotionConfig reducedMotion="user"> (grep 0). 245 arquivos importam framer-motion e há 153 'repeat: Infinity' (pulsos, shimmer, partículas, PageLoader/Profile/TourSpotlight:271). A config do AccessibilityProvider adiciona classe 'reduce-motion' que também só afeta CSS.

**Impacto.** Usuário com vestibular/epilepsia que ativou 'reduzir movimento' no SO continua vendo parallax, pulsos infinitos e confetes (WCAG 2.3.3 AAA/2.2.2 AA para auto-movimento > 5s).

**Correção.**

Dois ajustes na correção proposta:

(a) Ponto de embrulho: não é a linha 52 (`<Toaster />`). Embrulhar **dentro** de `<AccessibilityProvider>` (src/components/Providers.tsx:43), não na raiz, para poder ler o toggle do app.

(b) `reducedMotion="user"` sozinho ignora o toggle interno de acessibilidade: src/components/accessibility/AccessibilityProvider.tsx:93-96 só adiciona a classe CSS `reduce-motion`, e o usuário pode ligar "reduzir movimento" no app sem ter a preferência no SO. Ligar os dois, via `useAccessibility` (exportado em src/components/accessibility/index.ts:1):

```tsx
import { MotionConfig } from "framer-motion";
import { AccessibilityProvider, useAccessibility } from "@/components/accessibility";

function MotionBridge({ children }: { children: ReactNode }) {
  const { settings } = useAccessibility();
  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? "always" : "user"}>
      {children}
    </MotionConfig>
  );
}
```
e em Providers.tsx usar `<AccessibilityProvider><MotionBridge>…</MotionBridge></AccessibilityProvider>` (confirmar o nome do campo exposto pelo contexto em AccessibilityProvider.tsx:154-164 antes de escrever `settings.reducedMotion`).

(c) Escopo realista: `MotionConfig` desliga animações de transform e layout — resolve Profile.tsx:160 (x/y), scale e os entrance de `y`. Loops puramente de `opacity` (shimmer/pulso) continuam e precisam de `useReducedMotion()` caso a caso; tratar isso como follow-up, não como parte do mesmo diff.

(d) Fora do escopo do fix, mas relacionado: src/components/PageTransition.tsx (o que usa `useReducedMotion`) é código morto — o usado é src/components/navigation/PageTransition.tsx (src/App.tsx:4). Não deletar no mesmo PR, só registrar.

**Risco da correção.** Baixo; sem alteração para quem não pediu redução.

**Aceite.** Com emulação 'prefers-reduced-motion: reduce' (Chrome DevTools) o blob de Profile.tsx:160 e o PageLoader não se movem (transform estático).

<details><summary>Veredito da verificação</summary>

Confirmado no código atual (HEAD 6bde6fc), com severidade reduzida para P2 e correção ajustada. Nada foi criado nem comitado por mim: esta revisão foi só leitura.

1) O trecho existe e nada trata o problema para framer-motion:
- src/components/Providers.tsx:37-67 — a árvore inteira é `<ErrorBoundary><QueryClientProvider><ThemeProvider><GlobalMessageProvider><AccessibilityProvider>…{children}` e **não há** nenhum `MotionConfig`. Observação: a linha 52 do achado é `<Toaster />`, não o ponto de embrulho (o root é 39-43) — anchor impreciso, não invalida o achado.
- grep em `src/` por `MotionConfig`: zero ocorrências em código de app (só o tipo dentro de node_modules). `useReducedMotion` tem **um único consumidor**: src/components/PageTransition.tsx:5,74.
- Esse consumidor é código morto confirmado: o `PageTransition` usado nas rotas é outro arquivo — src/App.tsx:4 `import { PageTransition } from "@/components/navigation/PageTransition"` — e src/components/navigation/PageTransition.tsx:13-33 anima `initial={{ opacity: 0, y: 10, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}` sem qualquer checagem de preferência.

2) Os dois mitigadores existentes só pegam CSS, confirmado por leitura:
- src/index.css:1111-1120 `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; } }`
- src/styles/accessibility.css:4-11 `.reduce-motion *, … { animation-duration: 0.01ms !important; … }`, classe aplicada em src/components/accessibility/AccessibilityProvider.tsx:93-96 (`root.classList.add("reduce-motion")`).
Nenhuma dessas regras alcança o framer-motion, que escreve `transform`/`opacity` inline por rAF — não é `animation` nem `transition` CSS.

3) Volume e exemplo literais conferidos:
- src/pages/Profile.tsx:160 `<motion.div … animate={{ x: [0, 30, 0], y: [0, -20, 0] }} transition={{ duration: 15, repeat: Infinity }} />`
- src/components/onboarding/TourSpotlight.tsx:271 `transition={{ repeat: Infinity, duration: 2 }}`
- 245 arquivos em `src/` importam framer-motion; `grep -rn "repeat: Infinity" src/` = **156** linhas (o achado diz 153 — divergência imaterial).

4) A correção é tecnicamente viável: node_modules/framer-motion/package.json versão 14.14.0 e o d.ts exporta `MotionConfig` e `useReducedMotion` (dist/index.d.ts:2049).

Severidade: P2, não P1. É falha real de WCAG 2.2.2 (movimento automático > 5s, caso do blob de 15s em Profile.tsx:160), mas sem impacto funcional, de dado ou de segurança; o risco de fotossensibilidade citado (2.3.1, flashes) não foi evidenciado — os loops lidos são lentos (2s a 15s), não piscantes.

</details>

### 96. [P2] Dashboard (rota /) sem <main> nem <h1>; páginas de Auth/Esqueci senha só com h3

- **Onde:** `src/pages/Index.tsx:167` · Acessibilidade/Headings/Landmarks
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
Index.tsx:167  <div id="main-content" ... aria-label="Dashboard principal">   (grep '<h1\|<main' em Index.tsx: nada; só <h2 sr-only> na linha 182)
card.tsx:82  <h3 ref={ref} className={cn("font-display text-xl font-bold ...
ForgotPassword.tsx:120  <CardTitle className="text-2xl">Esqueceu sua senha?</CardTitle>
```

**Problema.** A home, a tela mais usada, não tem h1 nem landmark main (aria-label em <div> sem role é ignorado). CardTitle renderiza <h3>, então ForgotPassword/ResetPassword não têm nenhum h1/h2; só Auth tem h1 via AuthBranding.tsx:18. A hierarquia pula níveis.

**Impacto.** Leitor de tela não consegue 'ir para o título' nem listar seções do dashboard; viola WCAG 1.3.1/2.4.6.

**Correção.**

Index.tsx:167 -> <main id="main-content" tabIndex={-1}> e acrescentar <h1 className="sr-only">Painel</h1> (DashboardHeader já tem o nome do usuário; usar 'Olá, {nome}' como h1). Em card.tsx expor prop `as` (CardTitle as="h2") e usar as="h1" em ForgotPassword.tsx:75/120 e ResetPassword.

**Risco da correção.** Baixo; checar estilos globais de h1/h3 em index.css.

**Aceite.** axe 'page-has-heading-one' e 'region' passam em /, /forgot-password e /reset-password; outline de headings começa em h1.

### 97. [P2] Corrigir foco quase invisível nos inputs do Auth (outline-none + ring primary/20)

- **Onde:** `src/components/auth/AuthFormContent.tsx:118` · Acessibilidade/Foco visível
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
AuthFormContent.tsx:118-121  className={`w-full pl-12 pr-12 py-3 rounded-xl bg-muted/50 border outline-none transition-all ${ errors.password ? "border-destructive focus:border-destructive focus:ring-destructive/20" : "border-border focus:border-primary focus:ring-2 focus:ring-primary/20"
```

**Problema.** outline-none remove o contorno nativo e o substituto é um ring 2px a 20% de opacidade (praticamente invisível) mais troca de cor de borda de 1px; ainda dispara em :focus (mouse) e não em :focus-visible. Contraste do indicador contra o fundo fica muito abaixo de 3:1.

**Impacto.** Usuário de teclado/baixa visão não vê em qual campo do login está; WCAG 2.4.7 e 2.4.13/1.4.11.

**Correção.**

Substituir pelo componente <Input> do design system (ui/input.tsx:11 já tem focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2) ou trocar as classes por 'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'. O --ring (24 95% 46%) tem 3,3:1 contra o fundo claro, atende 1.4.11.

**Risco da correção.** Baixo, só visual.

**Aceite.** Tab no campo e-mail mostra anel sólido laranja de 2px com offset; contraste medido do anel >= 3:1.

### 98. [P2] Subir contraste de success-foreground e de placeholders/textos 'low-contrast'

- **Onde:** `src/index.css:313` · Acessibilidade/Contraste
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
index.css:313  @apply placeholder:text-muted-foreground/70;
index.css:605  @apply text-muted-foreground/70;   (.text-low-contrast)
index.css:85-86  --success: 150 70% 32%;  --success-foreground: 0 0% 100%;
```

**Problema.** muted-foreground a 70% sobre o fundo claro = 3,24:1 (placeholder e .text-low-contrast precisam 4,5:1). Branco sobre --success = 4,34:1 (falha por 0,16). Placeholders são a única dica dos campos de Auth (ver achado de labels).

**Impacto.** Dicas de preenchimento e badges verdes ('Concluído', 'Aprovado') ficam abaixo do mínimo; difícil leitura em telas de baixo brilho.

**Correção.**

Placeholders: usar text-muted-foreground cheio (6,3:1). Remover/renomear .text-low-contrast para não incentivar uso. Success: --success: 150 70% 28% (branco >= 4,5:1).

**Risco da correção.** Baixo.

**Aceite.** Contraste calculado >= 4,5 para placeholder, .text-low-contrast e success/white; axe color-contrast limpo nos formulários.

### 99. [P2] Remover opacidades que derrubam o contraste de rótulos pequenos (StatsGrid, Notificações, Loja)

- **Onde:** `src/components/StatsGrid.tsx:213` · Acessibilidade/Contraste
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
StatsGrid.tsx:213  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">{label}</p>
NotificationCenter.tsx:133  <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground opacity-50">
Shop.tsx:207  <DialogDescription className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
RewardCard.tsx:165  <span className="text-[8px] font-black text-red-500 uppercase ... bg-red-500/10">Saldo Insuficiente</span>
```

**Problema.** Contrastes que calculei: muted/60 sobre fundo claro = 2,65:1; muted com opacity-50 = 2,2:1; zinc-500 (#71717a) sobre #0d0e14 (Shop.tsx:196) = 3,99:1; red-500 sobre red-500/10 = 3,30:1. Todos em texto de 8-10px que exige 4,5:1. Os rótulos do dashboard (XP, pontos), o horário das notificações e o aviso 'Saldo Insuficiente' são informação, não decoração.

**Impacto.** Colaborador com baixa visão não lê os rótulos das métricas, o horário nem o motivo de não conseguir resgatar (WCAG 1.4.3).

**Correção.**

Trocar /60 e opacity-50 por text-muted-foreground (6,3:1) e subir para text-xs (12px) no mínimo; na loja trocar zinc-500 por text-zinc-300 e red-500 por text-red-300 (no fundo escuro). Ref: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum

**Risco da correção.** Baixo, visual.

**Aceite.** Contraste >= 4,5:1 (checker) nesses 4 pontos; nenhum texto informativo abaixo de 12px.

### 100. [P2] Botões de humor (emoji) do check-in sem nome nem estado selecionado

- **Onde:** `src/pages/Checkins.tsx:142` · Acessibilidade/ARIA
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
Checkins.tsx:142  <Label className="mb-2 block">Como você está se sentindo?</Label><div className="flex gap-2">{moodEmojis.map((emoji, i) => <Button key={i} variant={moodRating === i + 1 ? "default" : "outline"} size="lg" onClick={() => setMoodRating(i + 1)} className="text-2xl">{emoji}</Button>)}</div>
PeerRecognition.tsx:74  <button key={badge.id} onClick={() => setSelectedBadge(badge)} className={cn("p-2 rounded border text-center", selectedBadge?.id === badge.id ? "bg-primary/10 border-primary" ...
```

**Problema.** Cada botão só contém um emoji (lido de forma imprevisível ou ignorado) e o estado selecionado é comunicado só por cor/variant, sem aria-pressed. O mesmo padrão aparece na escolha de selo de kudos (PeerRecognition.tsx:74) e no usuário (linha 82). O Label não está associado ao grupo.

**Impacto.** Colaborador com leitor de tela não consegue registrar humor nem escolher selo de kudos com segurança (WCAG 1.3.1, 4.1.2).

**Correção.**

Envolver em <div role="radiogroup" aria-labelledby="mood-label"> e cada botão com role="radio" aria-checked={moodRating===i+1} aria-label={`${i+1} de 5: ${nomes[i]}`}; em PeerRecognition usar aria-pressed={selectedBadge?.id===badge.id} e aria-label={badge.name}. Ref: https://www.w3.org/WAI/ARIA/apg/patterns/radio/

**Risco da correção.** Baixo.

**Aceite.** getByRole('radio', {name: /3 de 5/}) funciona e aria-checked alterna; axe sem 'button-name'.

### 101. [P2] Kudos: campos 'Para quem?' e 'Mensagem' só com placeholder

- **Onde:** `src/components/PeerRecognition.tsx:79` · Acessibilidade/Formulários
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
PeerRecognition.tsx:79  <input type="text" placeholder="Para quem?" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full p-2 border rounded text-sm" />
PeerRecognition.tsx:87  <Textarea placeholder="Mensagem..." value={message} onChange={e => setMessage(e.target.value)} className="text-sm" />
```

**Problema.** Sem <label>, aria-label, nem aria-describedby; a lista de resultados (botões linha 82) não é anunciada como resultado de busca (sem role=listbox/aria-live). O input cru também não tem estilo de foco visível (sem classe de ring).

**Impacto.** Fluxo central de reconhecimento (kudos) inutilizável por leitor de tela e sem indicação de foco para teclado.

**Correção.**

Trocar por <Label htmlFor="kudos-to">Para quem?</Label> + <Input id="kudos-to" role="combobox" aria-expanded aria-controls="kudos-results">, <Label htmlFor="kudos-msg"> no Textarea, e <div id="kudos-results" role="listbox" aria-live="polite"> para a lista. Usar o <Input> de ui/input.tsx (já tem focus-visible).

**Risco da correção.** Baixo.

**Aceite.** getByLabelText('Mensagem') e getByRole('combobox', {name:'Para quem?'}) passam; Tab mostra anel.

### 102. [P2] Modais e menus: textos 'Close' em inglês e sheet/toast com botão de fechar sem nome

- **Onde:** `src/components/ui/dialog.tsx:47` · Acessibilidade/Dialog/Idioma
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
dialog.tsx:47  <span className="sr-only">Close</span>
sheet.tsx:62  <span className="sr-only">Close</span>
toast.tsx:70-76  <ToastPrimitives.Close ... toast-close="" {...props}><X className="h-4 w-4" /></ToastPrimitives.Close>
(271 <DialogContent> fora de ui/; 25 arquivos sem DialogDescription nem aria-describedby)
```

**Problema.** Os 271 diálogos e todas as sheets do app anunciam 'Close' em inglês (pt-BR). O ToastClose não tem nenhum texto/aria-label. 25 arquivos com DialogContent não têm DialogDescription/aria-describedby: o Radix emite warning no console e o leitor não lê descrição.

**Impacto.** Todo modal e toast tem botão de fechar anunciado em idioma errado ou sem nome (WCAG 4.1.2, 3.1.2).

**Correção.**

dialog.tsx:47 e sheet.tsx:62 -> <span className="sr-only">Fechar</span>; toast.tsx:76 adicionar aria-label="Fechar notificação" no ToastPrimitives.Close. Nos 25 arquivos acrescentar <DialogDescription className="sr-only">..</DialogDescription> ou aria-describedby={undefined} quando não houver descrição. Um único edit em ui/ corrige 271+ usos.

**Risco da correção.** Baixo.

**Aceite.** getByRole('button',{name:'Fechar'}) em qualquer Dialog; console sem 'Missing Description or aria-describedby'.

### 103. [P2] Anunciar carregamento, offline e erros: loaders e banner offline sem role/aria-live

- **Onde:** `src/App.tsx:118` · Acessibilidade/Live region
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
App.tsx:118  <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6">   (PageLoader, Suspense fallback, sem role="status")
OfflineIndicator.tsx:64  className="fixed top-0 left-0 right-0 z-[100]"   (banner 'Modo Offline' sem role/aria-live; grep role|aria só acha aria-label do Fechar)
AuthFormContent.tsx:175  <Loader2 className="w-5 h-5 animate-spin" />   (botão Entrar sem texto durante loading)
```

**Problema.** 57 spinners Loader2 animate-spin sem texto/aria; TopLoadingBar não tem role=progressbar; PageLoader (fallback de todas as rotas lazy) e OfflineIndicator não usam role=status/alert. No login, ao enviar, o botão troca o texto 'Entrar' por um ícone sem nome e sem aria-busy.

**Impacto.** Leitor de tela não percebe carregamento da página, perda de conexão, nem que o login está em andamento (WCAG 4.1.3 Status Messages).

**Correção.**

PageLoader: <div role="status" aria-live="polite"><span className="sr-only">Carregando página…</span>; OfflineIndicator: adicionar role="status" aria-live="polite" no container; AuthFormContent:175: <Loader2 aria-hidden /><span className="sr-only">Entrando…</span> e aria-busy={loading} no <form>. Ref: https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA22

**Risco da correção.** Baixo.

**Aceite.** axe sem violação; com NVDA a troca de rota anuncia 'Carregando página' e o banner offline é lido ao perder rede.

### 104. [P2] Trocar <div onClick> por elementos interativos (TeamChallenges e GlobalSearch)

- **Onde:** `src/components/TeamChallenges.tsx:40` · Acessibilidade/Teclado
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
TeamChallenges.tsx:40  <div key={duel.id} className="p-3 text-[11px] cursor-pointer hover:bg-muted/50" onClick={() => navigate("/duelos")}>
GlobalSearch.tsx:137  <div onClick={() => setOpen(true)}>{trigger}</div>
```

**Problema.** Cartão de duelo é clicável só com mouse (div sem role, tabIndex nem onKeyDown); inacessível ao teclado e sem nome. Em GlobalSearch o wrapper-div com onClick duplica o gatilho: se o trigger não for um botão, não é focável.

**Impacto.** Colaborador de teclado não abre os duelos ativos do dashboard nem a busca global (WCAG 2.1.1, 4.1.2).

**Correção.**

TeamChallenges: usar <Link to="/duelos" className="block p-3 ..."> (ou <button type="button" className="w-full text-left">); GlobalSearch: usar <DialogTrigger asChild>{trigger}</DialogTrigger> / aplicar onClick no próprio trigger. Lint: jsx-a11y/click-events-have-key-events + no-static-element-interactions.

**Risco da correção.** Baixo.

**Aceite.** Tab chega ao cartão e Enter navega para /duelos; eslint jsx-a11y sem erros nos dois arquivos.

### 105. [P2] Header sticky gigante do PageShell prejudica zoom 200% e oculta o foco

- **Onde:** `src/components/navigation/PageShell.tsx:89` · Acessibilidade/Reflow/Foco não obscurecido
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
PageShell.tsx:89  "px-6 md:px-12 pt-8 pb-8 border-b border-border/30 mb-8 sticky top-0 z-20 transition-all duration-500 shadow-xl shadow-black/5",
PageShell.tsx:109  <h1 className="text-3xl md:text-5xl font-black tracking-tight ... leading-none">
```

**Problema.** Todo PageShell tem header sticky top-0 com ~64px de padding vertical, h1 de até 48px, breadcrumbs, subtítulo e card 'Protocolo de Treinamento Elite'. Em 1280px a 200% (viewport efetivo 640x360 CSS px) o header ocupa grande parte da altura e permanece fixo; elementos focados por Tab ficam atrás dele porque não há scroll-padding-top/scroll-margin (grep scroll-padding em index.css: 0). Há também texto decorativo 'Protocolo de Treinamento Elite' em pt-BR exibido em todas as páginas.

**Impacto.** Usuário com baixa visão que amplia 200% perde área útil e o campo focado fica oculto atrás do header (WCAG 1.4.10 Reflow, 2.4.11 Focus Not Obscured, AA no 2.2).

**Correção.**

Tornar o header sticky só em >= lg e alto (lg:sticky), reduzir pt-8/pb-8 para py-4 em telas pequenas e text-3xl md:text-5xl para md:text-4xl; adicionar html { scroll-padding-top: 7rem } em index.css; remover o selo decorativo ou marcá-lo aria-hidden.

**Risco da correção.** Baixo, visual; validar em mobile.

**Aceite.** Em 1280x720 com zoom 200% (ou viewport 640x360) o header ocupa <= 25% da altura e, ao tabular em campo do rodapé, o elemento focado fica totalmente visível (Playwright: boundingBox().y >= header.height).

### 106. [P2] Dar nome acessível aos botões só-ícone (130 ocorrências em 97 arquivos)

- **Onde:** `src/components/admin/DepartmentsManager.tsx:147` · Acessibilidade/ARIA/Nome acessível
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
DepartmentsManager.tsx:147  <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleEdit(dept); }}><Pencil className="w-4 h-4" /></Button>
AICoachDialog.tsx:467  <Button type="submit" size="icon" disabled={!input.trim() || isLoading} className="rounded-xl h-10 w-10">
PWAInstallPrompt.tsx:107  <button onClick={handleDismiss} className="absolute top-3 right-3 p-1.5 ..."><X className="w-4 h-4" />
ActivityItem.tsx:76  <button className="text-muted-foreground hover:text-primary transition-colors"><MessageCircle className="h-3.5 w-3.5" /></button>
ActivityReactions.tsx:77  <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full opacity-50 ..."><Smile .../>
```

**Problema.** Script (regex em <Button|button> sem texto, aria-label, title ou sr-only) achou 130 botões em 97 arquivos; amostra confirmada nos 5 acima, também em ActivityComments.tsx:162, PasskeysPanel.tsx:250/261/322/346, TwoFactorSetup.tsx (4), IpWhitelistManager, DevelopmentPlanManager, TourSpotlight, HelpTooltip.tsx:27. Leitor de tela lê só 'botão'. Inclui ações destrutivas (lixeira em DepartmentsManager.tsx:148).

**Impacto.** Ações de editar/excluir/enviar/curtir/comentar do feed, kudos e admin ficam indistinguíveis para leitor de tela (WCAG 4.1.2, 2.5.3).

**Correção.**

Base da correção está certa (aria-label em PT-BR), com três ajustes obrigatórios:

1. NÃO rotular botão morto. src/components/social/ActivityItem.tsx:76-77 — os dois `<button>` (MessageCircle e Sparkles) não têm `onClick` nem handler algum (o `onLike` só está no `motion.button` da linha 67-72). Pôr `aria-label="Comentar"` ali anuncia ao leitor de tela um controle que não faz nada e já é focável por teclado dentro de um container `opacity-0 group-hover:opacity-100` (linha 66). Nesses dois casos o fix é remover os botões ou ligar o handler — decisão de produto, não de a11y.

2. Componente compartilhado antes de folha: corrigir src/components/HelpTooltip.tsx:27 (`aria-label="Ajuda"` no `<button type="button">`) e src/components/ActivityReactions.tsx:77 (`aria-label="Adicionar reação"`) resolve todos os call sites de uma vez. Fazer isso primeiro reduz muito o volume antes de varrer caso a caso.

3. A prevenção proposta não funciona como descrita. `eslint-plugin-jsx-a11y` não está em `package.json` (dependência nova — justificar na PR) e, mesmo instalado, `jsx-a11y/control-has-associated-label` só olha elementos DOM: não enxerga o `<Button>` do shadcn, que é a maioria dos casos. Precisa também de `settings: { "jsx-a11y": { components: { Button: "button" } } }` em eslint.config.js (hoje só tem os plugins `react-hooks`/`react-refresh`, linhas 30-33). Como `src/components/ui/button.tsx:56` aceita `...props` sem exigir rótulo, a alternativa sem dependência nova é um tipo que torne `aria-label` obrigatório quando `size` começa com `icon` (ButtonProps em button.tsx:46-54), o que dá erro de typecheck em `bun run typecheck` sem instalar nada.

Resto do fix mantido: `aria-label="Editar departamento"` / `aria-label="Excluir departamento"` em DepartmentsManager.tsx:147-148, `aria-label="Enviar mensagem"` em AICoachDialog.tsx:467, `aria-label="Fechar aviso"` em PWAInstallPrompt.tsx:107, `aria-label="Renomear passkey"` / `aria-label="Remover passkey"` em PasskeysPanel.tsx:250/260. Aceite: não há axe nem jest-axe no projeto — o critério "axe sem violações" exige instalar jest-axe antes, ou trocar o aceite por teste vitest que renderiza e checa `getByRole("button", { name: "Excluir departamento" })`.

**Risco da correção.** Baixo.

**Aceite.** axe 'button-name' sem violações nas telas citadas; eslint falha em novo <Button size="icon"> sem aria-label.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no HEAD atual (6bde6fc). Nada foi editado nem commitado nesta revisão — é leitura apenas.

Evidência que eu li:
- src/components/admin/DepartmentsManager.tsx:147 — `<Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleEdit(dept); }}><Pencil className="w-4 h-4" /></Button>`
- src/components/admin/DepartmentsManager.tsx:148 — `<Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setDeleteConfirm(dept); }} className="text-destructive hover:text-destructive"><Trash2 className="w-4 h-4" /></Button>` (ação destrutiva sem nome acessível, confirmada)
- src/components/ui/button.tsx:56-62 — o `Button` só repassa `...props`; `size: "icon"` (linha 33, `"h-11 w-11 min-h-[44px] min-w-[44px]"`) não injeta nenhum `aria-label`. Não existe wrapper/guard que resolva isso centralmente.
- src/components/AICoachDialog.tsx:467-471 — `<Button type="submit" size="icon" disabled={...} className="rounded-xl h-10 w-10">` só com ícone.
- src/components/PWAInstallPrompt.tsx:106-112 — `<button onClick={handleDismiss} className="absolute top-3 right-3 ..."><X className="w-4 h-4" /></button>`.
- src/components/ActivityReactions.tsx:77-83 — `<Button variant="ghost" size="icon" className="h-6 w-6 rounded-full ..."><Smile className="h-3.5 w-3.5" /></Button>`.
- src/components/HelpTooltip.tsx:27-36 — `<button type="button" className={cn("inline-flex items-center justify-center rounded-full", ...)}><HelpCircle .../></button>`; o Radix só adiciona `aria-describedby` quando o tooltip abre, então `button-name` falha de qualquer forma.
- src/components/security/PasskeysPanel.tsx:250-258 e 260-264 — dois `<Button variant="ghost" size="icon">` com `Edit2`/lixeira.
- src/components/social/ActivityItem.tsx:76-77 — `<button className="text-muted-foreground hover:text-primary ..."><MessageCircle .../></button>` e idem com `Sparkles`.
- eslint.config.js:30-33 — plugins são só `react-hooks` e `react-refresh`; `grep jsx-a11y package.json` → não instalado. Não há jest-axe/axe em `package.json`. Ou seja: nenhuma rede de proteção existente.

Nota de precisão: os caminhos do achado estavam errados (é `src/components/AICoachDialog.tsx`, `src/components/PWAInstallPrompt.tsx`, `src/components/social/ActivityItem.tsx`, `src/components/ActivityReactions.tsx`, `src/components/HelpTooltip.tsx`, `src/components/security/PasskeysPanel.tsx` — não as subpastas `ai/`, `pwa/`, `feed/`, `ui/`). O número "130 em 97 arquivos" é saída de script e NÃO foi verificado por mim; a amostra de 10 ocorrências foi. O total efetivo é menor que 130 em termos de edições, porque componentes compartilhados (HelpTooltip, ActivityReactions) corrigem-se uma vez e cobrem todos os call sites.

Severidade: P1 está inflada. É falha WCAG 2.1 nível A real, inclusive em ação destrutiva, mas não quebra função para nenhum usuário atual, é mecânica e rasa, e o projeto não tem requisito de conformidade declarado em AGENTS.md nem docs/agentes/*. P2.

</details>

### 107. [P2] Eliminar <main> aninhado e <h1> duplicado em páginas que usam PageShell

- **Onde:** `src/pages/Attendance.tsx:69` · Acessibilidade/Landmarks/Headings
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
Attendance.tsx:69  <main className="container mx-auto px-4 py-6 space-y-6 max-w-7xl pb-24">
Attendance.tsx:73  <h1 className="text-3xl font-bold">Controle de Ponto</h1>
Attendance.tsx:164  <PageShell title="Ponto">   (PageShell.tsx:134 já renderiza <main> e h1 "Ponto")
SocialFeed.tsx:149-157  <PageShell title="Feed Social"> ... <h1 className="text-3xl font-bold">Feed Social</h1>
```

**Problema.** PageShell já emite <header><h1>{title}</h1></header> e <main>. Attendance injeta outro <main> dentro dele e outro <h1>; SocialFeed injeta outro <h1> e um <header> próprio. Há 17 arquivos com <main> próprio (Duels, PersonalStats, Surveys, Checkins, Feedback, ManagerDashboard...). Resultado: dois landmarks main e dois h1 por página.

**Impacto.** Leitor de tela lista 2 'main' e 2 títulos iguais; a navegação por landmark/heading fica ambígua nas telas diárias de ponto e feed.

**Correção.**

Nas páginas dentro de PageShell trocar <main> por <div>/<section> e rebaixar o h1 interno para h2 ou removê-lo (o título já vem de PageShell title). Lint: eslint-plugin-jsx-a11y não detecta; adicionar teste vitest que renderiza a página e afirma getAllByRole('main').length === 1 e getAllByRole('heading',{level:1}).length === 1. Ref: https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA11

**Risco da correção.** Baixo; ajustar estilos que dependam do seletor 'main'.

**Aceite.** Em /ponto e /feed: axe-core 'landmark-no-duplicate-main' e 'page-has-heading-one' sem violações; screen.getAllByRole('main') tem tamanho 1.

### 108. [P2] Sidebar: grupos colapsáveis sem aria-expanded e itens de navegação como <button> sem href

- **Onde:** `src/components/sidebar/SidebarNavGroup.tsx:100` · Acessibilidade/Navegação/Menu
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
SidebarNavGroup.tsx:99-100  <motion.button
        onClick={handleToggle}
 SidebarNavGroup.tsx:139-140  aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}   (em <motion.button onClick={() => handleItemClick(item)}>)
AppSidebar.tsx:141-146  <motion.aside ... id="main-nav" ... role="navigation" aria-label="Menu lateral principal"
SidebarNavGroup.tsx:85  <div className="absolute left-full ml-4 ... opacity-0 invisible group-hover/sidebar-item:opacity-100 ... pointer-events-none">
```

**Problema.** O cabeçalho do grupo não declara aria-expanded/aria-controls (grep: 0 ocorrências no arquivo), então o estado aberto/fechado não é anunciado. Itens são <button> que chamam navigate(), não <a href>: não abrem em nova aba, aria-current em button não é suportado de forma consistente e leitor lista como botões, não links de navegação. role=navigation no <aside> substitui o landmark complementary. No modo colapsado o rótulo só aparece em group-hover, nunca em focus (WCAG 1.4.13/2.4.6).

**Impacto.** Menu principal (usado em toda sessão) é pouco previsível para leitor de tela e teclado; middle-click/abrir em nova aba não funciona.

**Correção.**

Trocar motion.button dos itens por <NavLink to={item.path} aria-current="page"> (react-router) mantendo as classes; adicionar aria-expanded={effectiveOpen} aria-controls={`grp-${title}`} ao botão de grupo e id no contêiner; em AppSidebar.tsx:146 usar <nav> dentro do <aside> em vez de role=navigation no aside; revelar tooltip também com group-focus-visible/sidebar-item. Ref: https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/

**Risco da correção.** Médio: handleItemClick pode ter lógica (fechar drawer mobile); preservá-la no onClick do NavLink.

**Aceite.** Teclas Enter/Espaço alternam grupo e leitor diz 'recolhido/expandido'; Ctrl+click no item abre nova aba; axe 'aria-allowed-attr' limpo.

### 109. [P2] Tour de onboarding sem role=dialog, sem foco inicial e sem trap

- **Onde:** `src/components/onboarding/TourSpotlight.tsx:39` · Acessibilidade/Foco/Dialog
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
TourSpotlight.tsx:165  className="fixed inset-0 z-[9998] pointer-events-none"
TourSpotlight.tsx:225  className="fixed z-[9999] w-80 bg-card border border-border rounded-xl shadow-2xl p-4 pointer-events-auto"
(grep role|aria|focus() no arquivo: nenhum role/aria-modal/aria-live; só case "Escape" na linha 138)
```

**Problema.** O cartão do tour é um <div> posicionado por JS sem role="dialog", aria-labelledby/modal, sem mover foco para ele ao abrir e sem devolver ao gatilho ao fechar; o overlay (pointer-events-auto, clica = skipTour) cobre a página mas o Tab continua nos elementos atrás. O mesmo vale para os overlays PWAInstallPrompt/AchievementSystem (fixed inset-0 sem role).

**Impacto.** Novo colaborador com teclado/leitor de tela inicia o tour e não consegue lê-lo nem avançar; o foco fica 'preso' atrás do overlay (WCAG 2.4.3, 2.1.2).

**Correção.**

Renderizar o cartão com role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descId}, foco no primeiro botão ao montar (ref.focus()) e restore para document.activeElement salvo; ou reescrever com Radix Popover/Dialog já presente (ui/dialog.tsx) que dá trap e restore grátis. Ref: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/

**Risco da correção.** Médio: spotlight depende de posicionamento customizado; manter coordenadas.

**Aceite.** Ao iniciar o tour document.activeElement está dentro do cartão, Tab circula só nele, Esc fecha e o foco volta ao botão 'Iniciar tour'.

### 110. [P2] Rotular barras de progresso (73 <Progress> sem aria-label) e dar alternativa aos gráficos (36 arquivos, 1 role=img)

- **Onde:** `src/components/ui/progress.tsx:10` · Acessibilidade/ARIA/Dados
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
progress.tsx:10-13  <ProgressPrimitive.Root ref={ref} className={cn("relative h-4 w-full overflow-hidden rounded-full bg-secondary", className)} {...props}>
AutoChallengesWidget.tsx:166  <Progress value={progressPercent} className="h-1.5 flex-1" />
AttendanceCharts.tsx:27  <ResponsiveContainer width="100%" height="100%">   (36 arquivos usam ResponsiveContainer; grep role="img"|accessibilityLayer: 1 ocorrência)
```

**Problema.** Progress do Radix expõe role=progressbar mas sem nome; 73 usos (missões, trilhas, PDI, eNPS, XP) não passam aria-label e o <Progress> também não repassa valueText. Os gráficos recharts (ponto, eNPS, telemetria, métricas admin) não têm alternativa textual/tabela nem accessibilityLayer; o SVG não é navegável.

**Impacto.** Quem usa leitor de tela ouve 'barra de progresso 40%' sem saber de quê, e não acessa nenhum dado dos gráficos de gestão (WCAG 1.1.1, 1.3.1, 4.1.2).

**Correção.**

Em progress.tsx exigir/forward aria-label e aria-valuetext ({...props}) e passar nos 73 usos (ex.: aria-label={`Progresso do desafio ${challenge.title}`} aria-valuetext={`${current} de ${target}`}). Em gráficos: envolver em <figure role="img" aria-label="Presença por dia"> + <figcaption className="sr-only"> com resumo ou tabela sr-only dos dados; recharts 3 aceita prop accessibilityLayer nos charts. Ref: https://recharts.org/en-US/guide/accessibility

**Risco da correção.** Baixo.

**Aceite.** getByRole('progressbar',{name:/Progresso/}) por widget; gráficos têm role=img com nome e resumo textual; axe 'aria-progressbar-name' limpo.

### 111. [P2] Ligar <Label> aos controles com htmlFor/id (184 <Label> sem htmlFor em 47 arquivos, incluindo Select)

- **Onde:** `src/pages/Checkins.tsx:93` · Acessibilidade/Formulários
- **Esforço:** L · **Verificação:** confirmado

**Evidência**

```
Checkins.tsx:95  <div><Label>Data e Hora *</Label><Input type="datetime-local" value={newCheckin.scheduled_at} onChange={...} /></div>
RewardFormDialog.tsx:116-120  <Label>Categoria</Label><Select ...><SelectTrigger><SelectValue /></SelectTrigger>
CreateCampaignDialog.tsx:71  <Label>Nome*</Label>   (17 ocorrências no arquivo)
```

**Problema.** grep: 184 ocorrências de <Label> sem htmlFor em 47 arquivos (maiores: CreateCampaignDialog 17, TaskTemplateFormDialog 12, PositionsManager 11, PenaltyRulesManager 11, QuestionFormDialog 8, CreateEvaluationForm 8). Label sem for não rotula; SelectTrigger (button) fica sem nome. Só os formulários react-hook-form com FormField/FormControl (ui/form.tsx:93-94) estão corretos.

**Impacto.** Formulários de check-in, loja admin, campanhas e quiz são anunciados como 'campo' sem rótulo; clicar no rótulo não foca o campo (WCAG 1.3.1/3.3.2/4.1.2).

**Correção.**

Severidade rebaixada de P1 para P2: é violação real de WCAG 1.3.1/4.1.2, mas não quebra uso — o texto do rótulo está visível, os campos são alcançáveis por tab e o submit funciona; não há impacto em dado, segurança ou disponibilidade. É dívida de a11y ampla (51 arquivos, esforço L), não bloqueio.

Correções no plano proposto:
1. `const id = useId()` único por componente está ERRADO para os arquivos citados: Checkins.tsx tem 4 campos no mesmo componente (L93-96) e CreateCampaignDialog 17 — um só id duplicaria ids no DOM. Use um prefixo: `const uid = useId();` e então `htmlFor={`${uid}-colaborador`}` / `id={`${uid}-colaborador`}` por campo; ou, mais simples e já é o padrão do repo, ids estáticos como em ClimateSurveyForm.tsx:92 (`htmlFor="checkin-scheduled-at"`), que também mantêm `getByLabelText` estável nos testes.
2. Para `Select`, confirmado que basta `<SelectTrigger id={...}>` (select.tsx:13-24 repassa props). Para o `Textarea`/`Input` o `id` vai direto no controle.
3. "Prevenção: jsx-a11y/label-has-associated-control" exige dependência NOVA: `eslint-plugin-jsx-a11y` não está no projeto (eslint.config.js só carrega `react-hooks` e `react-refresh`; nenhuma referência a jsx-a11y em package.json). Isso é decisão de dependência nova — sinalizar na PR, e entrar só depois de zerar as ocorrências, senão o lint fica vermelho (ou nasce como `warn`).
4. Critério de aceite com axe não é executável hoje: não há `axe`/`jest-axe`/`@axe-core` no projeto. Aceite realista: nos diálogos tocados, teste vitest com `getByLabelText(...)` para cada campo e `toHaveAccessibleName()` no `SelectTrigger`.
5. Escopo: tirar `src/stories/forms/Inputs.stories.tsx` (Storybook) e priorizar o que o usuário final usa: Checkins.tsx, RewardFormDialog.tsx, CreateCampaignDialog.tsx, QuestionFormDialog.tsx — um arquivo por commit, sem refatorar para `<FormField>` (migrar formulário grande para react-hook-form é reescrita, não diff mínimo).

**Risco da correção.** Baixo; fazer por arquivo, priorizando Checkins, RewardFormDialog, CreateCampaignDialog.

**Aceite.** getByLabelText resolve cada campo nos testes; axe 'label' e 'select-name' sem violações nos diálogos listados.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (main 6bde6fc), com números e correção ajustados.

Evidência lida:
1. src/pages/Checkins.tsx:93-96 — quatro campos, nenhum rótulo ligado:
   L93 `<div><Label>Colaborador *</Label><Select value={newCheckin.employee_id} ...><SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>`
   L95 `<div><Label>Data e Hora *</Label><Input type="datetime-local" value={newCheckin.scheduled_at} onChange={...} /></div>`
   (o achado citou linha 93 como âncora e L95 na evidência — ambas existem; são L93, L94, L95, L96)
2. src/components/ui/label.tsx:9-14 — `<LabelPrimitive.Root ref={ref} className={cn(labelVariants(), className)} {...props} />`: não gera id nem envolve o controle, logo sem `htmlFor` não há associação implícita nem explícita.
3. src/components/shop-admin/RewardFormDialog.tsx:116 — `<Label>Categoria</Label>` seguido de `<Select ...><SelectTrigger><SelectValue /></SelectTrigger>` (L117-123): o trigger (button) fica sem nome acessível.
4. src/components/ui/select.tsx:13-24 — `SelectTrigger` repassa `{...props}` para `SelectPrimitive.Trigger`, então passar `id` funciona (button é elemento rotulável, `htmlFor` dá nome acessível). A correção proposta é tecnicamente válida nesse ponto.
5. Já tratado apenas parcialmente, não em geral: src/components/ui/form.tsx:80 `FormLabel` usa `htmlFor={formItemId}` e `FormControl` (L84-99) injeta `id={formItemId}` — cobre só os formulários react-hook-form; e src/components/climate/ClimateSurveyForm.tsx:92 `<Label htmlFor="climate-title">Título</Label>` mostra que o padrão correto já existe em partes do repo (é o que faz src/test/climateSurveysFlow.test.tsx:158 `getByLabelText("Título")` passar). Não há guard/wrapper global que resolva.

Números corrigidos: hoje são 205 ocorrências de `<Label` sem `htmlFor` em 51 arquivos (`grep -rn "<Label" --include=*.tsx src | grep -v htmlFor`), não 184/47 — o achado está desatualizado para baixo. Maiores: CreateCampaignDialog 17, TaskTemplateFormDialog 12, PositionsManager 11, PenaltyRulesManager 11, QuestionFormDialog 8, CreateEvaluationForm 8 (confere), mais src/stories/forms/Inputs.stories.tsx 9 — este é Storybook, não UI de produção, deve sair do escopo.

</details>

---

## Fase 8 — Performance e Core Web Vitals

### 112. [P2] Reduzir /pwa-192x192.png (1024x1024, 935 KB) para um ícone 192x192 real

- **Onde:** `public/pwa-192x192.png:1` · performance/pwa
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
public/pwa-192x192.png: PNG image data, 1024 x 1024, 8-bit/color RGB  (935107 bytes)
vite.config.ts:35: src: "/pwa-192x192.png",
vite.config.ts:91: globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
index.html: <link rel="apple-touch-icon" href="/pwa-192x192.png" />
```

**Problema.** O arquivo chamado 192x192 é na verdade 1024x1024 e pesa 935 KB (o de 512 pesa 19 KB). Ele entra no precache do service worker (globPatterns inclui png), é referenciado no manifest (ícone e 3 shortcuts) e no apple-touch-icon. Todo primeiro acesso/instalação do PWA baixa quase 1 MB só para um ícone, em 4G corporativo ou celular.

**Impacto.** Primeira visita e instalação do PWA mais lentas; gasto de dados do colaborador no celular; precache inflado a cada atualização do SW.

**Correção.**

1. Reexportar `public/pwa-192x192.png` em 192x192 real (PNG, alvo < 15 KB) sobrescrevendo o arquivo — nenhuma referência muda, pois os 5 pontos que o citam (vite.config.ts:35, :68, :75, :82 e index.html:27-28) já declaram 192x192.
2. Em index.html:28, o `sizes="180x180"` passa a mentir sobre um arquivo 192x192: ou remova o atributo (deixando só index.html:27) ou gere um `pwa-180x180.png` dedicado. Diff de 1 linha, evita reescala no iOS.
3. Converter `public/pwa-512x512.png` para PNG real é correto mas é outro item (cosmético/correção de declaração, P3): hoje funciona porque o navegador faz sniffing do conteúdo e JPEG opaco atende bem a `purpose: "any maskable"`. Separe em outra tarefa para o diff ficar mínimo.
4. Ajustar o aceite: `file public/pwa-192x192.png` mostrando "192 x 192" e `ls -l` < 20 KB provam o item 1. O check do Lighthouse "Manifest has maskable icon" NÃO valida esse arquivo — o único ícone com `purpose: "any maskable"` é o 512 (vite.config.ts:42); use-o como aceite apenas do item 3. Para o item 1, o aceite útil é o `dist/sw.js` gerado deixar de listar uma entrada de ~935 KB para pwa-192x192.
5. Não aumente `globPatterns`/`globIgnores` nem mexa em `maximumFileSizeToCacheInBytes` (vite.config.ts:90) para contornar: o comentário ali explica que a margem existe para chunks de vendor, e reduzi-la tiraria chunks legítimos do precache.

**Risco da correção.** Baixo; só confira o resultado visual do ícone maskable.

**Aceite.** `file public/pwa-192x192.png` mostra 192 x 192 e `ls -l` < 20 KB; Lighthouse PWA 'Manifest has maskable icon' continua verde.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (main = 6bde6fc), com severidade reduzida para P2.

Evidência que eu li:
1. `file public/pwa-192x192.png` → "PNG image data, 1024 x 1024, 8-bit/color RGB, non-interlaced"; `ls -l public/` → "-rw-r--r-- 1 root root 935107 Nov 22 13:36 pwa-192x192.png" e, para comparação, "19548 ... pwa-512x512.png". O arquivo batizado de 192x192 é mesmo 1024x1024 e pesa 913 KB.
2. vite.config.ts:35-38 — `src: "/pwa-192x192.png", sizes: "192x192", type: "image/png"` no `manifest.icons`; e nos 3 shortcuts: vite.config.ts:68 (`/goals`), :75 (`/leagues`), :82 (`/trails`), todos `icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }]`. Ou seja, o manifest declara 192x192 para uma imagem 1024x1024 — além do peso, é declaração errada (o Chrome escolhe o ícone pelo `sizes` declarado).
3. vite.config.ts:90-91 — `maximumFileSizeToCacheInBytes: 4 * 1024 * 1024` e `globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"]`. Não existe `globIgnores` em todo o arquivo (grep só retorna as linhas 16, 90, 91), e 935107 < 4 MiB → o arquivo entra no precache do service worker, mesmo sem ninguém abrir o manifest.
4. index.html:27-28 — `<link rel="apple-touch-icon" href="/pwa-192x192.png" />` e `<link rel="apple-touch-icon" sizes="180x180" href="/pwa-192x192.png" />`. Dois apple-touch-icon apontando para o mesmo arquivo de 913 KB.
5. `file public/pwa-512x512.png` → "JPEG image data, JFIF standard 1.01, ... 512x512" — confirmado: é JPEG com extensão .png, declarado em vite.config.ts:39-43 como `type: "image/png", purpose: "any maskable"`.

Por que P2 e não P1:
- Não quebra nada: hoje o PWA instala, o ícone aparece e o Lighthouse não falha por isso. É desperdício de banda, não defeito funcional.
- O item "precache inflado a cada atualização do SW" do impacto está inflado: o Workbox só rebaixa entradas cujo `revision` mudou, então os 913 KB são baixados na primeira visita (e quando o próprio ícone mudar), não a cada deploy. O custo real é ~913 KB por primeiro acesso/instalação por dispositivo — relevante em celular corporativo, mas não P1.
- Não encontrei nenhum guard/wrapper que evite o download (sem `globIgnores`, sem limite de tamanho abaixo de 935 KB, sem lazy no apple-touch-icon).

Nada foi editado, nenhum plano foi criado ou comitado nesta revisão — só leitura.

</details>

### 113. [P2] Trocar o Suspense global por fallback por rota (sidebar/chrome não podem sumir a cada rota lazy)

- **Onde:** `src/App.tsx:324` · performance/ux
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
<Suspense fallback={<PageLoader />}>
  <TopLoadingBar />
  <OfflineIndicator />
  <SkipLinks />
  <KeyboardShortcutsHelp />
  <CommandPalette />
 ...
  <AnimatedRoutes />
</Suspense>
```

**Problema.** Um único Suspense envolve toda a árvore (barra, CommandPalette, rotas). Ao navegar para uma rota lazy ainda não baixada, o React esconde tudo e mostra o PageLoader de tela cheia (min-h-screen, com ~6 motion com repeat Infinity). Cada primeira visita a /loja, /trails etc. pisca a tela inteira e ainda atrasa pela troca com mode="wait".

**Impacto.** Navegação percebida como lenta e com flash em cada primeira visita de rota; maior CLS/INP percebido.

**Correção.**

Mover o Suspense para dentro de AnimatedRoutes, envolvendo só o conteúdo da rota (ex.: `<Suspense fallback={<RouteSkeleton/>}>` em volta de `<Routes>`), com fallback leve (skeleton, sem animação infinita). Manter apenas o PageLoader no boot. Ref: react.dev/reference/react/Suspense#preventing-already-revealed-content-from-hiding.

**Risco da correção.** Baixo.

**Aceite.** Navegar para uma rota lazy não remove CommandPalette/TopLoadingBar do DOM (React DevTools Profiler) e não exibe o PageLoader em tela cheia.

### 114. [P2] Remover key={pathname}+mode=wait+filter blur da transição de página

- **Onde:** `src/components/navigation/PageTransition.tsx:21` · performance/render
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
src/App.tsx:221-222: <AnimatePresence mode="wait">
<Routes location={location} key={location.pathname}>
```

**Problema.** Toda navegação desmonta a árvore, espera a animação de saída (250 ms) e só então monta a rota nova (mode=wait), somando o tempo do chunk lazy. Animar `filter: blur` em uma página inteira força repaint/rasterização da página toda a cada frame, e o estado final 'blur(0px)' fica no style, mantendo `filter` ativo (cria stacking context e containing block para descendentes position:fixed, como o fundo fixed inset-0 do Index).

**Impacto.** INP e fluidez ruins em celulares médios; 250 ms extras em toda troca de página.

**Correção.**

Usar só opacity/transform (`initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}`), sem exit e sem `mode="wait"` (ou `mode="popLayout"`), remover o `key` duplicado em Routes e respeitar prefers-reduced-motion via `<MotionConfig reducedMotion="user">` no Providers. Ref: web.dev/articles/animations-guide (animar só transform/opacity).

**Risco da correção.** Baixo; muda só o visual da transição.

**Aceite.** DevTools Performance na navegação /→/loja mostra sem 'Paint' de página inteira; DOM sem `filter: blur(0px)` no wrapper.

### 115. [P2] Substituir as bolhas blur-[120px]/[150px] animadas infinitamente do dashboard por gradiente estático

- **Onde:** `src/pages/Index.tsx:111` · performance/render
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] rounded-full opacity-20 blur-[120px]"
 animate={{ x: [0, 50, 0], y: [0, 30, 0], scale: [1, 1.1, 1] }}
 transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
className="absolute bottom-[10%] -right-[10%] w-[50%] h-[50%] rounded-full opacity-10 blur-[150px]"
```

**Problema.** Dois elementos gigantes com blur de 120-150 px, em tela cheia fixa, animados para sempre (x/y/scale). Blur grande é caro de rasterizar e a animação roda enquanto o dashboard estiver aberto, drenando GPU/bateria e disputando a main thread com o resto do dashboard (que também tem ~150 animações infinitas no projeto: 156 `repeat: Infinity` em src).

**Impacto.** Dashboard (tela mais usada) consome bateria e trava em notebooks/celulares fracos; piora INP.

**Correção.**

Trocar por um único `div` com `background: radial-gradient(...)` estático (sem filter blur) ou aplicar `will-change: transform` apenas e animar com CSS keyframes + `@media (prefers-reduced-motion: reduce){animation:none}`. Ref: web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count.

**Risco da correção.** Baixo; visual levemente diferente.

**Aceite.** Performance panel do dashboard parado mostra frames ociosos (sem Paint contínuo) e GPU raster perto de 0.

### 116. [P2] Criar public/grid.svg ou remover as referências: hoje o rewrite devolve index.html no lugar da imagem

- **Onde:** `src/pages/Index.tsx:131` · performance/rede
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
src/pages/Index.tsx:131: bg-[url('/grid.svg')] ...
src/components/ui/lucky-drop.tsx:160 e :182: bg-[url('/grid.svg')]
src/components/ui/power-ups.tsx:222: bg-[url('/grid.svg')]
vercel.json:3: "rewrites": [{ "source": "/((?!assets/).*)", "destination": "/index.html" }]
(ls public: sem grid.svg)
```

**Problema.** grid.svg não existe em public/. Como o rewrite do Vercel manda qualquer caminho fora de /assets/ para /index.html, o navegador baixa o HTML da SPA (status 200) como se fosse imagem, em toda abertura do dashboard e dos cards de power-ups/lucky drop, e o background nunca renderiza. Mesmo padrão engole qualquer asset faltante sem 404.

**Impacto.** Requisição inútil por carga do dashboard e efeito visual quebrado; mascara erros de asset em produção.

**Correção.**

Adicionar public/grid.svg (padrão simples) ou remover as 4 classes. Restringir o rewrite para não capturar extensões de arquivo: `"source": "/((?!assets/|.*\\..*).*)"`. Ref: vercel.com/docs/project-configuration#rewrites.

**Risco da correção.** Baixo.

**Aceite.** GET /grid.svg retorna image/svg+xml (ou 404 se removido) e não text/html; aba Network do dashboard sem esse request em HTML.

### 117. [P2] Memoizar o value dos contextos globais (Auth, Theme, Sound, Gamification, Achievement, GlobalMessage, RBAC)

- **Onde:** `src/hooks/useAuth.tsx:127` · performance/re-render
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
useAuth.tsx:127: <AuthContext.Provider value={{ user, session, loading, signIn, signUp, signOut }}>
GlobalMessageProvider.tsx:47: value={{ showMessage, hideMessage }}
useTheme.tsx:66: value={{ theme, setTheme, toggleTheme }}
SoundSettingsContext.tsx:61: value={{ settings, setEnabled, setVolume, toggleSound }}
AchievementNotificationContext.tsx:78: value={{ showAchievementNotification, triggerLevelUp }}
GamificationContext.tsx:103: const value: GamificationContextType = {
```

**Problema.** Os objetos de value são recriados a cada render do provider, então todo consumidor re-renderiza mesmo sem mudança real. useAuth() é chamado em 187 lugares (grep) e o AuthProvider re-renderiza em cada onAuthStateChange (inclusive TOKEN_REFRESHED, que chama setSession com novo objeto) e ao abrir o provider acima dele. Efeito cascata em dashboard, sidebar, ProtectedRoute e AnimatedRoutes.

**Impacto.** Re-renders desnecessários em toda a árvore a cada refresh de token (~1h) e a cada render de provider; jank em telas com muitos widgets.

**Correção.**

`const value = useMemo(() => ({ user, session, loading, signIn, signUp, signOut }), [user, session, loading, signIn, signUp, signOut]);` e o mesmo nos outros providers. Em AuthProvider, ignorar TOKEN_REFRESHED quando user.id não muda (`setSession(prev => prev?.access_token === s?.access_token ? prev : s)`). Ref: react.dev/reference/react/useContext#optimizing-re-renders-when-passing-objects-and-functions.

**Risco da correção.** Baixo; conferir deps dos useCallback.

**Aceite.** React DevTools Profiler: ao disparar um re-render do AuthProvider sem mudar user, consumidores de useAuth não re-renderizam.

### 118. [P2] Eliminar o select('*') em duas etapas do feed social e a leitura duplicada de audit_logs

- **Onde:** `src/services/socialFeedService.ts:72` · performance/rede-supabase
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const { data: logs, error } = await supabase
  .from("audit_logs")
  .select("*")
  .in("action", relevantActions)
  .order("created_at", { ascending: false })
  .limit(limit);
...
const { data: profiles } = await supabase.from("profiles").select("id, display_name, avatar_url").in("id", userIds);
auditService.ts:121: .select("*")  // getRecent
```

**Problema.** O feed lê todas as colunas de audit_logs (incluindo metadata jsonb, ip, user agent) quando só usa id, action, user_id, metadata, created_at, e faz duas viagens (logs, depois profiles). audit_logs é a tabela que mais cresce e o mesmo select('*') se repete em RealTimeAnalytics (limit 1000) e AuditLogs (500). Há 214 `select('*')` em src.

**Impacto.** Payload maior e mais lento a cada refetch do feed (que é disparado por realtime).

**Correção.**

Selecionar colunas: `.select('id, action, user_id, metadata, created_at, profiles:user_id(display_name, avatar_url)')` (join via FK, uma viagem) e em auditService.getRecent selecionar só as colunas exibidas. Ref: supabase.com/docs/guides/api/joins-and-nesting.

**Risco da correção.** Baixo; conferir FK audit_logs.user_id->profiles.

**Aceite.** Feed faz 1 request; tamanho da resposta cai (aba Network).

### 119. [P2] Corrigir as dependências do useMemo do Fuse (índice reconstruído a cada digitação)

- **Onde:** `src/hooks/useFuseSearch.ts:108` · performance/re-render
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
useFuseSearch.ts:99-108: const { minChars = 1, limit = 50, ...fuseOptions } = options || {};
 const fuse = useMemo(() => { ... return new Fuse(items, {...}) }, [items, keys, fuseOptions]);
PeerRecognition.tsx:37: useFuseSearch(otherUsers, ['display_name', 'email'], searchQuery, { ...SEARCH_PRESETS.loose, limit: 20 });
```

**Problema.** `fuseOptions` é um objeto novo a cada render (rest do destructuring) e `keys` chega como array literal inline; as deps nunca se repetem, então o useMemo não memoiza e `new Fuse(items)` reindexa todos os perfis a cada render, isto é, a cada tecla digitada na busca de kudos (e em UsersManager, CommandPalette, GlobalSearch, AdminPanel etc.). Com `includeMatches` e `findAllMatches` ligados, o custo sobe.

**Impacto.** Digitação com lag nas buscas quando há centenas de usuários; CPU desperdiçada.

**Correção.**

Estabilizar as deps: `const keysKey = keys.join('|'); const optsKey = JSON.stringify(fuseOptions);` e `useMemo(..., [items, keysKey, optsKey])` (ou exigir que o chamador passe constantes de módulo). Debounce do query com useDeferredValue. Ref: react.dev/reference/react/useMemo#skipping-re-rendering-with-memo.

**Risco da correção.** Baixo.

**Aceite.** Teste/Profiler: digitar 5 caracteres chama `new Fuse` apenas 1 vez.

### 120. [P2] Carregar as fontes sem @import em CSS (bloqueio em cascata) e reduzir variações

- **Onde:** `src/index.css:1` · performance/fontes
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
src/index.css:1: @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,500&display=swap');
index.html:33-35: <link rel="preconnect" href="https://fonts.googleapis.com"> ... <!-- Fonts loaded via CSS @import in index.css -->
```

**Problema.** O @import dentro do CSS só é descoberto depois que o CSS principal baixa e parseia, criando cadeia HTML → CSS → CSS do Google → woff2 (o preconnect não ajuda a descoberta). Além disso são pedidas 6 espessuras de Outfit + 7 estilos de Plus Jakarta (13 arquivos de fonte), a maioria provavelmente sem uso. O CSP já permite fonts.googleapis.com.

**Impacto.** Texto atrasa (FOUT/FOIT) e LCP pior na primeira visita; bytes extras de fonte.

**Correção.**

Mover para `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?...&display=swap">` em index.html (ou, melhor, self-host com @fontsource-variable/outfit e plus-jakarta-sans, que o SW já cacheia), e reduzir para os pesos usados (ex.: 400/600/700). Ref: web.dev/articles/optimize-webfont-loading.

**Risco da correção.** Baixo; checar que pesos removidos não são usados no Tailwind.

**Aceite.** Waterfall do Lighthouse sem request de CSS de fonte iniciado pelo CSS; número de woff2 baixados cai.

### 121. [P2] Corrigir useIsMobile para inicializar com matchMedia (evita render desktop e troca de layout no mobile)

- **Onde:** `src/hooks/use-mobile.tsx:10` · performance/cls
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined);
React.useEffect(() => { ... setIsMobile(window.innerWidth < MOBILE_BREAKPOINT); ... });
return !!isMobile;
App.tsx MobileGlobalComponents: const isMobile = useIsMobile(); if (!isMobile) return null;
```

**Problema.** No primeiro render o hook devolve false (undefined → !!), então no celular a primeira pintura é a de desktop; só depois do useEffect o estado muda e monta MobileBottomNav/ScrollToTopFAB e troca o layout (Index usa a versão com hydration, mas App/outros usam esta). Dois componentes distintos duplicam a lógica.

**Impacto.** Layout shift e re-render extra em todo carregamento mobile (mobile é o principal dispositivo de colaborador de chão).

**Correção.**

Usar `useSyncExternalStore`: `useSyncExternalStore(cb => { const m = matchMedia('(max-width: 767px)'); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) }, () => matchMedia('(max-width: 767px)').matches, () => false)`. Unificar com useIsMobileWithHydration. Ref: react.dev/reference/react/useSyncExternalStore.

**Risco da correção.** Baixo.

**Aceite.** Em viewport 390 px a primeira pintura já mostra MobileBottomNav, sem shift (Performance Insights: CLS 0).

### 122. [P2] Eliminar polling redundante com realtime e tirar o refetchInterval de 30 s dos widgets do dashboard

- **Onde:** `src/hooks/useQuizScores.ts:18` · performance/react-query
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
useQuizScores.ts:18: refetchInterval: 30000, // Refresh every 30 seconds  (e o mesmo hook assina realtime em :24)
useCombo.ts:37: refetchInterval: 30000,
useAttendance.ts:41: refetchInterval: 60000,
useWeeklyChallenge.ts:137: refetchInterval: 60000 (e realtime em :145)
useDuels.ts:54 e :62: refetchInterval: 30000 (e realtime em :22)
RealTimeAnalytics.tsx:49 e :55: realtime INSERT + setInterval(refetch, 30000)
```

**Problema.** Vários hooks combinam realtime (que já invalida) com polling de 30-60 s sobre as mesmas queries; useCombo/useAttendance fazem polling de dados que só mudam por ação do próprio usuário. Em RealTimeAnalytics cada refetch traz 1000 linhas de audit_logs.

**Impacto.** Requests constantes por aba aberta (N usuários × ~6 widgets) sem ganho de frescor; consumo de bateria/rede móvel.

**Correção.**

Remover refetchInterval onde há assinatura realtime ou onde a mutação já invalida (useCombo, useAttendance, useDuels, useQuizScores, useWeeklyChallenge); manter polling só onde não há realtime, com `refetchIntervalInBackground: false` (padrão) e intervalo >= 5 min. Ref: tanstack.com/query/latest/docs/framework/react/guides/important-defaults.

**Risco da correção.** Baixo; validar que o realtime está entregando (tabelas na publicação supabase_realtime).

**Aceite.** Network com dashboard aberto parado por 5 min mostra < 5 requests periódicos em vez de dezenas.

### 123. [P2] Não cachear respostas autenticadas do Supabase no service worker (profiles etc.) e limpar caches no logout

- **Onde:** `vite.config.ts:123` · performance/pwa
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/(profiles|achievements|departments|learning_trails).*/i,
handler: "StaleWhileRevalidate",
options: { cacheName: "supabase-api-cache", expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 }
vite.config.ts:138: urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/i, handler: "CacheFirst"
useAuth.tsx signOut: await supabase.auth.signOut(); window.location.href = "/auth";  (sem caches.delete)
```

**Problema.** As chamadas REST autenticadas (cabeçalho Authorization) de profiles/achievements/departments/learning_trails entram em StaleWhileRevalidate, cuja chave é só a URL: no PC compartilhado, após logout, o próximo usuário vê imediatamente dados em cache do anterior antes da revalidação, e o signOut não limpa o cache. Também dobra com o cache do React Query (staleTime 5 min) e consome quota do SW por 'maxEntries 50'. O CacheFirst de imagens por extensão casa também com URLs cross-origin de qualquer origem.

**Impacto.** Dados do usuário anterior exibidos por instantes e inconsistência/stale após mudança de XP; manutenção de cache sem ganho porque o React Query já cacheia.

**Correção.**

Remover a regra do supabase.co (ou usar NetworkFirst com `networkTimeoutSeconds: 3` e plugin que descarta respostas com Authorization), e no signOut chamar `caches.keys().then(ks => ks.filter(k => k.includes('supabase-api')).forEach(k => caches.delete(k)))`. Restringir o CacheFirst de imagens a `sameOrigin` ou ao host do Storage. Ref: developer.chrome.com/docs/workbox/caching-strategies-overview.

**Risco da correção.** Baixo; perde-se o modo offline desses endpoints.

**Aceite.** DevTools > Application > Cache Storage sem 'supabase-api-cache' após logout; testes de offline atualizados.

### 124. [P2] Tirar Index e Auth do import estático para não puxar recharts e dashboard inteiro no chunk de entrada

- **Onde:** `src/App.tsx:26` · performance/bundle
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
src/App.tsx:26: import Index from "./pages/Index";
src/App.tsx:27: import Auth from "./pages/Auth";
src/components/dashboard/DashboardRightColumn.tsx:3: import { ComboHistory } from "@/components/ComboHistory";
src/components/ComboHistory.tsx:4: import { Area, AreaChart, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
```

**Problema.** Index (dashboard) e Auth são imports estáticos de App.tsx. O dashboard importa estaticamente DashboardLeft/RightColumn, que trazem ComboHistory/WeeklyPerformanceComparison/AnalyticsWidget (recharts) e micro-quest-card/lucky-drop (canvas-confetti). LazyWidget só adia a renderização, não o download do módulo. Quem abre /auth (login) baixa e parseia o chunk 'charts' e todos os widgets do dashboard antes de ver o formulário.

**Impacto.** LCP/TTI do login e da home piores, principalmente em celular; o primeiro contato de todo colaborador com o sistema é o mais pesado.

**Correção.**

Em src/App.tsx: trocar apenas a linha 26 por `const Index = lazy(() => import("./pages/Index"));` e MANTER `Auth` estático (linha 27). Motivo: Auth é a primeira tela de quem não tem sessão e seu subgrafo é pequeno — 16 módulos na travessia (116 com Auth vs 100 sem) e sem recharts; torná-lo lazy só acrescentaria um round-trip antes do formulário de login. Já existe `<Suspense fallback={<PageLoader />}>` em App.tsx:324 envolvendo as Routes (App.tsx:222), então Index lazy não exige estrutura nova; Index é importado só em App.tsx:26, nenhum outro arquivo (nem teste) depende do import estático. Opcional, e aí sim ataca o custo do `/` para quem já logou: tornar lazy os três widgets de recharts dentro das colunas — ComboHistory (DashboardRightColumn.tsx:4), WeeklyPerformanceComparison (:5) e AnalyticsWidget (:10) — com `lazy(() => import("@/components/ComboHistory").then(m => ({ default: m.ComboHistory })))` e um `<Suspense>` dentro do LazyWidget correspondente; sem isso o chunk "charts" apenas migra do chunk de entrada para o chunk do Index. Aceite corrigido: após `bun run build`, a lista de `modulepreload` do único dist/index.html não inclui mais o chunk "charts" (ele passa a ser dependência do chunk do Index); o JS de entrada cai. NÃO prometa que o confetti sai do preload — `canvas-confetti` chega ao grafo de entrada por src/components/onboarding/index.ts → OnboardingWidget.tsx:9 → OnboardingModal.tsx, independente do Index, e fica no chunk "vendor" (não tem regra própria em vite.config.ts:162-174); se quiser removê-lo também, a mudança é outra: parar de reexportar OnboardingWidget no barrel de onboarding (App.tsx:11 só usa TourSpotlight, TourLauncher e dashboardTour) e importá-lo direto em Index.tsx:11. Risco permanece médio (PageLoader aparece uma vez na home); rodar `bun playwright test tests/e2e/smoke.spec.ts tests/auth-flow.spec.ts`.

**Risco da correção.** Médio: Index passa a suspender; o PageLoader global aparece uma vez. Rodar smoke e auth-flow do Playwright.

**Aceite.** `bun run build` + inspeção de dist/index.html: modulepreload de /auth não lista o chunk 'charts' nem o chunk com confetti; tamanho do JS de entrada cai.

<details><summary>Veredito da verificação</summary>

Confirmado, com ajustes. (1) O trecho existe exatamente como descrito: src/App.tsx:25-27 tem o comentário "// Eagerly loaded routes (critical path)" seguido de `import Index from "./pages/Index";` e `import Auth from "./pages/Auth";`, enquanto as demais 87 rotas usam `lazy()` (App.tsx:30-88+). (2) A cadeia estática também existe: src/pages/Index.tsx:13 `import { DashboardHeader, DashboardLeftColumn, DashboardRightColumn, DashboardFooter } from "@/components/dashboard";` → src/components/dashboard/DashboardRightColumn.tsx:4 `import { ComboHistory } from "@/components/ComboHistory";` (e :5 WeeklyPerformanceComparison, :10 AnalyticsWidget) → src/components/ComboHistory.tsx:4 `import { Area, AreaChart, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";`. (3) A premissa sobre o LazyWidget está certa: src/components/dashboard/LazyWidget.tsx:17-26 e 78-90 só alternam skeleton/children com IntersectionObserver — adiam o render, não o download do módulo. (4) recharts tem chunk próprio por vite.config.ts:164 `if (id.includes("recharts")) return "charts";`, logo o chunk entra como dependência estática do grafo de entrada e é baixado também em /auth. Travessia dos imports estáticos a partir de src/App.tsx (script meu em /tmp/claude-0/-home-user-Task-Gifts-V2/66e8cb40-496b-5300-89d2-448fb43f3155/scratchpad/bfs.mjs): 273 módulos com Index, 116 sem Index; `recharts` só é alcançável via src/components/ComboHistory.tsx, ou seja sai do grafo de entrada quando Index fica lazy. NÃO VERIFICADO por build (a tarefa proíbe rodar build) — é análise de grafo de imports, não de output do rolldown. REFUTAÇÃO PARCIAL, dois pontos do achado estão errados: (a) o aceite diz que o "chunk com confetti" também sai do preload — falso: `canvas-confetti` continua alcançável do App.tsx sem Index, por src/components/onboarding/OnboardingWidget.tsx:9 `import { OnboardingModal } from "./OnboardingModal";` exportado no barrel src/components/onboarding/index.ts que App.tsx:11 importa; além disso canvas-confetti não está no manualChunks (vite.config.ts:162-174), cai em "vendor", não em chunk próprio; (b) o aceite fala de "modulepreload de /auth" como se houvesse HTML por rota — é SPA pura com um único index.html (vercel.json reescreve tudo), então o que muda é a lista de modulepreload do index.html (deps do chunk de entrada). Severidade: P1 inflado. É otimização de performance no caminho crítico, sem quebra de funcionalidade, correção nem segurança; nenhum usuário fica bloqueado. P2. Nada foi editado nem commitado nesta revisão — só leitura.

</details>

### 125. [P2] Calcular o ranking do usuário no banco em vez de baixar todos os profiles a cada 2 minutos

- **Onde:** `src/hooks/useUserRank.ts:31` · performance/rede-supabase
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const { data: profiles, error } = await supabase
  .from("profiles")
  .select("id, xp")
  .order("xp", { ascending: false });
...
staleTime: 60000, // 1 minute
refetchInterval: 120000, // Refetch every 2 minutes
```

**Problema.** Para saber a posição de UM usuário, o hook baixa id+xp de TODOS os profiles (sem limit; PostgREST corta em 1000 linhas por padrão, então o rank fica errado acima disso) e faz findIndex no cliente. Roda no StatsGrid da home (StatsGrid.tsx:243) para cada colaborador e repete a cada 2 min, mesmo com a aba aberta.

**Impacto.** Tráfego e carga de banco crescem com N usuários × tempo de aba aberta; ranking incorreto quando a empresa passar de 1000 perfis.

**Correção.**

Reaproveitar o que já existe no banco em vez de criar cálculo novo:

1. Migration em supabase/migrations/ (fluxo de docs/agentes/banco.md: arquivo → PR → merge → apply; DDL em produção = chamar o dono) criando `public.get_user_rank(p_user_id uuid)` SECURITY DEFINER, `STABLE`, `SET search_path = public`, lendo `public.leaderboard_cache` (que já tem `global_rank` e índice único em user_id):
   select jsonb_build_object('rank', lc.global_rank, 'total_users', (select count(*) from public.leaderboard_cache), 'xp', lc.xp) from public.leaderboard_cache lc where lc.user_id = p_user_id;
   `REVOKE ALL ON FUNCTION ... FROM public, anon; GRANT EXECUTE ... TO authenticated;` — a matview tem grant só para service_role (migration 20261228120000:76-77), então o SECURITY DEFINER é obrigatório. Se a frescura de 5 min do cron `refresh-leaderboard-cache` não servir, usar a variante direta em `profiles` (`count(*) where xp > (...)`), e nesse caso incluir na mesma migration `CREATE INDEX IF NOT EXISTS idx_profiles_xp ON public.profiles (xp DESC);`, porque hoje não existe índice em xp isolado.
2. Em src/hooks/useUserRank.ts:31-34, trocar o select pela chamada `supabase.rpc("get_user_rank", { p_user_id: user.id })` e manter o cálculo de `percentile`/`getRankTier` no cliente a partir de rank/total_users retornados.
3. NÃO remover o refresh sem substituto: como nada invalida `["user-rank"]` hoje, ou (a) manter `refetchInterval` (pode subir para 300000, alinhado ao refresh de 5 min da matview), ou (b) adicionar `queryClient.invalidateQueries({ queryKey: ["user-rank"] })` nos pontos que alteram XP (services/hooks que chamam add_xp: src/hooks/useProfiles.ts, src/services/kudosService.ts, src/services/missionsService.ts, src/services/trailsService.ts, src/services/achievementsService.ts) antes de aumentar o staleTime.
4. Prever a mudança de semântica: com `rank()`, empatados passam a compartilhar posição e a matview exclui status fora de ('confirmed','invited'); src/hooks/useListenToRankChanges.ts compara com o rank em localStorage e pode emitir uma notificação única de "subiu/desceu". Limpar/ignorar a primeira divergência após o deploy (ex.: regravar o rank armazenado sem notificar na primeira carga pós-migração).

Aceite: Network do dashboard mostra um POST /rest/v1/rpc/get_user_rank com payload < 1 KB em vez do GET /profiles?select=id,xp&order=xp.desc, e o rank continua mudando após ganho de XP (invalidate ou intervalo de 5 min).

**Risco da correção.** Médio: exige migration em produção (chamar o dono).

**Aceite.** Network do dashboard mostra uma chamada rpc pequena em vez de GET /profiles?select=id,xp&order=xp.desc; payload < 1 KB.

<details><summary>Veredito da verificação</summary>

Achado procede no núcleo, mas a correção proposta está parcialmente errada e a severidade está inflada.

CONFIRMADO (lido no HEAD 6bde6fc):
- src/hooks/useUserRank.ts:31-34 — `const { data: profiles, error } = await supabase.from("profiles").select("id, xp").order("xp", { ascending: false });` sem `.limit()`; src/hooks/useUserRank.ts:39 — `const userIndex = profiles?.findIndex((p) => p.id === user.id) ?? -1;`; src/hooks/useUserRank.ts:57-58 — `staleTime: 60000,` / `refetchInterval: 120000,`.
- O download inteiro é de fato possível: policy `CREATE POLICY "Authenticated users can view profiles" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING (true);` (supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1184) e `xp` consta no allowlist de colunas de `authenticated` (supabase/migrations/20261226200000_profiles_select_colunas_sensiveis.sql:49). Não há guard, wrapper, RPC ou teste que trate isso: `grep -rn "user-rank" src/` só retorna useUserRank.ts:18 e não existe teste cobrindo o hook.
- Chamadores reais: src/components/StatsGrid.tsx:243 (`const { data: rankData, isLoading: rankLoading } = useUserRank();`), renderizado na home em src/pages/Index.tsx:183 (`<StatsGrid />`), mais src/components/dashboard/DashboardHeader.tsx:46, src/pages/Profile.tsx:71 e src/hooks/useListenToRankChanges.ts:93. Todos compartilham a queryKey `["user-rank", user?.id]`, então o TanStack Query deduplica: é 1 request por usuário por janela de staleTime, não 4.

REFUTADO / AJUSTADO:
1. A correção afirma "o XP já invalida via useAddXp" — FALSO. `grep -rn "user-rank" --include=*.ts --include=*.tsx src/` retorna exclusivamente src/hooks/useUserRank.ts:18; nada invalida essa query, e não existe `useAddXp` (em src/hooks só há useUserRank.ts e useListenToRankChanges.ts casando com xp/rank). Remover o `refetchInterval` e aumentar o `staleTime` como proposto deixaria o rank congelado durante a sessão (só atualizaria em refocus/remount). Essa parte da correção quebra comportamento.
2. "repete a cada 2 min mesmo com a aba aberta" exagera o custo: `refetchIntervalInBackground` do TanStack Query é false por padrão, então o intervalo só dispara com a aba em foco.
3. O corte em 1000 linhas do PostgREST é NÃO VERIFICADO: não há `db-max-rows` em supabase/config.toml nem em docs/, e nesta sessão não há MCP do projeto de produção (eidsaqymojyuhprobfpn) para medir nem a contagem de profiles. É o default da plataforma, plausível, mas não comprovado — e o rank só erra se a empresa passar desse teto.
4. A correção ignora que o cálculo já existe no banco: supabase/migrations/20261228120000_cron_jobs_e_leaderboard_cache.sql:44 tem `rank() OVER (ORDER BY p.xp DESC) AS global_rank` na matview `public.leaderboard_cache`, com índice único por user_id (:64) e refresh a cada 5 min pelo cron `refresh-leaderboard-cache` (:161). Criar um `count(*) where xp > ...` novo é trabalho redundante e, pior, sem índice: só existe `idx_profiles_level ON public.profiles (level DESC, xp DESC)` (supabase/migrations/20261228230000_reaproveita_indices_de_producao.sql:129), nenhum índice em `xp` isolado.
5. Mudança de semântica não prevista: `findIndex` dá posição única entre empatados; `count(*)+1 where xp >` (e o `rank()` da matview) faz empatados compartilharem a posição. Isso alimenta src/hooks/useListenToRankChanges.ts:93-130, que notifica "subiu/desceu N posições" a partir do rank armazenado — a troca pode gerar uma notificação espúria na primeira carga. Além disso a matview filtra `p.status IN ('confirmed','invited')` (migration :62), o que muda `totalUsers`/`percentile` (provavelmente para melhor, mas é mudança visível).

SEVERIDADE: P1 inflado. O payload é só id+xp (~60 B/linha), limitado pelo teto do PostgREST, 1 request por usuário por ≥1 min e só com aba em foco; não há quebra visível hoje. É dívida de performance com risco de correção futura de ranking → P2.

Nada foi editado nem commitado nesta revisão (somente leitura, conforme o escopo).

</details>

### 126. [P2] Agregar o heatmap de atividade no banco e não buscar 1 ano de audit_logs a cada carga do dashboard

- **Onde:** `src/components/ActivityHeatmap.tsx:329` · performance/rede-supabase
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const since = subDays(new Date(), 364).toISOString();
const { data, error } = await supabase
  .from("audit_logs")
  .select("created_at")
  .eq("user_id", user!.id)
  .gte("created_at", since);
...
for (const row of data ?? []) { const day = format(new Date(row.created_at), "yyyy-MM-dd");
DashboardRightColumn.tsx:31: const activityData = useActivityHeatmapData();
```

**Problema.** Um usuário ativo gera milhares de linhas de audit_logs em um ano; o PostgREST devolve no máximo 1000 (heatmap silenciosamente incompleto) e o cliente ainda faz format() linha a linha. O hook é chamado no topo de DashboardRightColumn, então roda na carga da home mesmo com o heatmap abaixo da dobra (fora do LazyWidget).

**Impacto.** Dashboard mais lento e dado do heatmap incorreto para usuários ativos.

**Correção.**

Fase 1 (sem migration, mergeável já): criar `src/components/dashboard/ActivityHeatmapWidget.tsx` que chama `useActivityHeatmapData()` e renderiza `<ActivityHeatmap data={...} />`; usar esse wrapper dentro do `LazyWidget` em `src/components/dashboard/DashboardRightColumn.tsx:110-113` e remover a chamada do hook da linha 31. Isso tira a query da carga da home sem tocar no banco e sem mudar a API pública de `ActivityHeatmap({ data })` (não mover o hook para dentro do componente, como propunha o achado). Enquanto a Fase 2 não vier, adicionar `.order("created_at", { ascending: false })` em `src/components/ActivityHeatmap.tsx:331` para que o corte do PostgREST, se existir, seja determinístico (dias recentes) em vez de arbitrário.

Fase 2 (DDL em produção — chamar o dono): migration idempotente em `supabase/migrations/`:
  create index if not exists idx_audit_logs_user_created on public.audit_logs (user_id, created_at desc);
  create or replace function public.get_activity_heatmap()
  returns table (d date, c bigint)
  language sql stable security invoker set search_path = public as $$
    select (created_at at time zone 'America/Sao_Paulo')::date as d, count(*)
    from public.audit_logs
    where user_id = auth.uid() and created_at >= now() - interval '364 days'
    group by 1
  $$;
  grant execute on function public.get_activity_heatmap() to authenticated;
Depois trocar o `.from("audit_logs")` por `supabase.rpc("get_activity_heatmap")`, mapeando `{ date: row.d, count: Number(row.c) }`.

Correções sobre a receita original do achado:
1. Sem o parâmetro `p_user_id`: a assinatura proposta recebia `p_user_id` e o corpo filtrava por `auth.uid()` — parâmetro ignorado; se fosse respeitado, viraria leitura de audit log de terceiro sem checagem de papel.
2. Faltavam `security invoker` (mantém RLS), `stable`, `set search_path = public` e, principalmente, `grant execute ... to authenticated` — sem o grant a RPC falha com permission denied em produção.
3. Faltava o índice composto `(user_id, created_at)`: `idx_audit_logs_user_id` sozinho (supabase/migrations/20251212235443_...sql:43) ainda lê todas as linhas do usuário no ano.
4. Fuso: hoje o agrupamento é feito no cliente com `format()` (hora local do navegador); agrupar em UTC no banco deslocaria dias — daí o `at time zone 'America/Sao_Paulo'`.

Aceite ajustado: ≤ 365 linhas na resposta, a chamada de rede só dispara ao rolar até o widget (aba Network), e o total do heatmap confere com `select count(*) from audit_logs where user_id = ... and created_at >= now() - interval '364 days'`.

**Risco da correção.** Médio: migration (chamar o dono).

**Aceite.** Resposta do heatmap < 400 linhas (uma por dia) e a chamada só ocorre ao rolar até o widget.

<details><summary>Veredito da verificação</summary>

Confirmado, com severidade rebaixada e correção ajustada.

O trecho existe literalmente em src/components/ActivityHeatmap.tsx:322-345 no HEAD atual (6bde6fc): `const since = subDays(new Date(), 364).toISOString();` seguido de `.from("audit_logs").select("created_at").eq("user_id", user!.id).gte("created_at", since)`, sem `.limit()`, sem `.order()` e sem agregação no banco; o `format(new Date(row.created_at), "yyyy-MM-dd")` por linha está em 335.

O caller também bate: src/components/dashboard/DashboardRightColumn.tsx:31 `const activityData = useActivityHeatmapData();` no corpo do componente. A ressalva do achado é imprecisa num ponto: o COMPONENTE está dentro do LazyWidget (DashboardRightColumn.tsx:110-113, `<LazyWidget fallbackHeight="200px" variant="chart">` → `<ActivityHeatmap data={activityData} />`), e LazyWidget só monta children após IntersectionObserver (src/components/dashboard/LazyWidget.tsx:38-51, 75-93). Mas isso não gateia o HOOK, que está no pai e roda no mount da home — a conclusão do achado continua válida.

Nada trata o problema em outro lugar: RLS permite a leitura (supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:768 `CREATE POLICY "Users can view own audit logs" ON public.audit_logs ... USING ((auth.uid() = user_id))`), não existe RPC de heatmap, e não há teste nem story de ActivityHeatmap (nenhum match em src/test, tests, .storybook).

Por que P2 e não P1:
- A query é indexada: supabase/migrations/20251212235443_...sql:43 `CREATE INDEX idx_audit_logs_user_id ON public.audit_logs(user_id);` (+ created_at DESC na linha 46). Não é table scan.
- O payload é uma coluna só; no pior caso do teto são ~1000 strings (~30 KB), em paralelo com dezenas de outras queries da home. O ganho de latência é marginal.
- O dado errado é o sombreado de um widget decorativo abaixo da dobra, não XP, saldo, resgate ou ranking — não corrompe dado nem engana decisão de negócio.
- NÃO VERIFICADO: o teto de 1000 linhas é default de plataforma do Supabase (Settings > API > Max rows), não está fixado em arquivo deste repo e eu não tenho MCP do projeto eidsaqymojyuhprobfpn nesta sessão para ler o setting. Sem `.order()`, se o teto existir o corte é arbitrário (heatmap incompleto em silêncio); se estiver aberto, sobra só o custo de rede.

Não refutado porque o problema é real e verificável no código; o que estava errado era a severidade e a receita da correção.

</details>

### 127. [P2] Dois useRecentKudos na mesma tela usam o mesmo nome de canal e baixam 100 kudos

- **Onde:** `src/hooks/useKudos.ts:35` · performance/realtime
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
useKudos.ts:35: .channel("kudos-realtime")
PeerRecognition.tsx:96: const { data: recentKudos = [], isLoading } = useRecentKudos(10);
KudosRanking.tsx:27: const { data: allKudos = [], isLoading } = useRecentKudos(100);
```

**Problema.** No dashboard, PeerRecognition e KudosRanking montam o hook ao mesmo tempo. Cada instância abre um canal com o MESMO nome 'kudos-realtime' e, no cleanup, chama removeChannel(channel); o invalidate só atinge a query do próprio limit. O ranking carrega 100 kudos só para contar por usuário, no cliente.

**Impacto.** Assinaturas duplicadas/ambíguas (cleanup de um pode derrubar o outro), 2 queries de kudos na home e agregação feita no navegador.

**Correção.**

Extrair a assinatura para um único hook/provider (`useKudosRealtime()` chamado uma vez em DashboardRightColumn/Providers) com `queryClient.invalidateQueries({ queryKey: kudosKeys.all })`, e criar RPC/view de contagem para KudosRanking (`select to_user_id, count(*) ... group by ... limit 5`).

**Risco da correção.** Baixo-médio.

**Aceite.** Dashboard abre exatamente 1 canal kudos-realtime (supabase.getChannels().length) e 1 request de kudos.

### 128. [P2] Corrigir N+1 sequencial em getActiveSurveyForUser (dashboard) e nos agregados de eNPS

- **Onde:** `src/services/enpsService.ts:273` · performance/n+1
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
enpsService.ts:273-274: for (const survey of surveys || []) {
  const hasResponded = await this.hasResponded(survey.id, userId);
enpsService.ts:84-93: await Promise.all((data || []).map(async (survey) => { ... .from("enps_responses").select("*", { count: "exact", head: true }) ... .rpc("calculate_enps_score", ...)
oneOnOnePreparationService.ts:190-195: typedKudos.map(async (k) => { ... supabase.from("profiles").select("display_name").eq("id", k.from_user_id).maybeSingle()
```

**Problema.** O widget eNPS do dashboard (ENPSSurveyWidget) chama getActiveSurveyForUser, que faz um await por pesquisa ativa, em série. getSurveys faz 2 queries por pesquisa (count + rpc) e a preparação de 1:1 faz 1 query de profile por kudos (inclusive para o mesmo remetente repetido).

**Impacto.** Latência cresce linearmente com o número de pesquisas/kudos; muitas requisições pequenas na home e nas telas de gestão.

**Correção.**

Uma query só: `supabase.from('enps_responses').select('survey_id').eq('user_id', userId).in('survey_id', ids)` e filtrar no cliente; para stats, uma RPC agregada ou `select('survey_id, count:id.count()')`; para kudos, `.select('message, created_at, from:profiles!from_user_id(display_name)')`. Ref: supabase.com/docs/guides/database/joins-and-nesting.

**Risco da correção.** Baixo.

**Aceite.** Network mostra 1-2 requests por tela independentemente do número de pesquisas/kudos.

### 129. [P2] Quebrar o AdminPanel em imports lazy por aba e parar de baixar 5 listas inteiras só para contar

- **Onde:** `src/pages/AdminPanel.tsx:14` · performance/bundle
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
AdminPanel.tsx:14-35: import { UsersManager } ...; import { NineBoxMatrix } ...; import { RBACDashboard } from "@/components/rbac"; ... (24 managers estáticos)
AdminPanel.tsx:83-87: const { data: profiles } = useProfiles(); const { data: departments } = useDepartments(); const { data: rewards } = useAdminRewards(); const { data: questions } = useQuizQuestions(); const { data: trails } = usePublishedTrails();
AdminPanel.tsx:89: const stats = { users: profiles?.length || 0, ...
```

**Problema.** Os 24 gerenciadores das abas são importados de forma estática; o Radix só monta a aba ativa, mas todo o JS (NineBox, RBAC, SurveyCreator, etc.) entra no chunk de /admin. Além disso, cinco listas completas (profiles, departments, rewards admin, quiz_questions com select '*', trilhas) são baixadas apenas para exibir contadores.

**Impacto.** Primeira abertura do /admin lenta (chunk grande + 5 requests pesadas) para o gestor.

**Correção.**

`const NineBoxMatrix = lazy(() => import("@/components/admin/NineBoxMatrix").then(m => ({ default: m.NineBoxMatrix })))` para cada aba, com `<Suspense>` dentro de cada TabsContent; para os contadores usar `select('id', { count: 'exact', head: true })` ou uma RPC `admin_counts()`.

**Risco da correção.** Baixo.

**Aceite.** Chunk do AdminPanel reduz de tamanho (vite build) e a aba 'overview' faz requests com `head` / count apenas.

### 130. [P2] Revisar manualChunks: o 'vendor' catch-all arrasta dependências de recharts/jspdf/exceljs para o carregamento inicial

- **Onde:** `vite.config.ts:162` · performance/bundle
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
manualChunks(id: string) {
  if (!id.includes("node_modules")) return undefined;
  if (id.includes("recharts")) return "charts";
  ...
  if (id.includes("jspdf")) return "pdf";
  if (id.includes("exceljs")) return "excel";
  ...
  return "vendor";
}
```

**Problema.** Só o pacote que contém o nome é separado; as dependências transitivas (d3-*/victory-vendor do recharts, html2canvas/canvg/fflate do jspdf, jszip/fast-csv do exceljs, dompurify) não casam e caem em 'vendor', que é carregado por todas as páginas. Isso anula o lazy de relatórios (certificatePdf, nr1Export, campaignImport usam import() dinâmico) e deixa o chunk vendor grande. React/react-dom também ficam no mesmo bucket das libs de nicho. NÃO VERIFICADO com build (não rodei); confira com rollup-plugin-visualizer.

**Impacto.** Mais JS no caminho crítico de toda página; pior LCP/TBT em celulares.

**Correção.**

Casar por pasta de pacote e incluir transitivas: `/node_modules\/(recharts|d3-[^/]+|victory-vendor|react-smooth)\//` → charts; `(jspdf|html2canvas|canvg|fflate|jspdf-autotable)` → pdf; `(exceljs|jszip|fast-csv|papaparse)` → excel; e criar `react` (react, react-dom, scheduler). Para libs só usadas em rotas lazy, preferir não forçar chunk (deixar o Rollup dividir por import dinâmico). Ref: rollupjs.org/configuration-options/#output-manualchunks.

**Risco da correção.** Médio: ciclos entre chunks; validar com build + smoke e comparar tamanhos.

**Aceite.** Relatório do visualizer: 'vendor' sem d3/html2canvas/jszip; JS carregado em /auth cai.

### 131. [P2] Evitar a cascata de 3 consultas sequenciais do RBAC antes de renderizar rotas protegidas por role

- **Onde:** `src/hooks/useRBAC.ts:111` · performance/react-query
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
useRBAC.ts:111-115: useQuery({ queryKey: ["rbac-user-roles", user?.id], ... enabled: !!user?.id
:124-128: queryKey: ["rbac-role-infos", roleKeys], enabled: roleKeys.length > 0
:137-141: queryKey: ["rbac-permissions", roleIds], enabled: roleIds.length > 0
```

**Problema.** Roles do usuário → informações das roles → permissões das roles são três queries dependentes (waterfall). ProtectedRoute chama useRBAC em cada rota com requiredRole, e em reload direto de /admin, /manager, /loja/admin o gate só libera após 3 round-trips em série.

**Impacto.** Telas de admin/gestor demoram ~3 RTT a mais para aparecer (spinner do ProtectedRoute).

**Correção.**

Uma única query/RPC `get_my_access()` que devolva roles, nível e permissões em um JSON (ou `select('role, roles(id,key,level, role_permissions(permissions(key)))')` com embed), com `staleTime: 5 min`. Ref: supabase.com/docs/guides/database/joins-and-nesting.

**Risco da correção.** Médio: não pode afrouxar a checagem de segurança; RLS inalterada.

**Aceite.** Network ao abrir /admin mostra 1 request de RBAC em vez de 3 em série.

### 132. [P2] Limitar/paginar compras da loja (getUserPurchases e getAllPurchasesAdmin) e selecionar só colunas usadas

- **Onde:** `src/services/shopService.ts:322` · performance/rede-supabase
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
shopService.ts:323-326: .from("shop_purchases")
  .select("*, reward:shop_rewards(*), profile:profiles(display_name)")
  .order("created_at", { ascending: false });
shopService.ts:109-112: .select("*, reward:shop_rewards(*)").eq("user_id", userId).order("created_at", { ascending: false });
shopService.ts:84: .from("shop_rewards").select("*")
```

**Problema.** A listagem admin de resgates não tem limit nem range: devolve todos os pedidos históricos com o reward inteiro embutido (repetido em cada linha). O histórico do colaborador também é sem limite. A loja carrega todas as recompensas ativas de uma vez e filtra por categoria no cliente (Shop.tsx:46).

**Impacto.** Tela de pedidos do admin degrada com o tempo (payload cresce sem teto); histórico de resgates lento para usuários antigos.

**Correção.**

`.range(from, to)` com paginação (ou `.limit(50)` + 'carregar mais' com useInfiniteQuery), `select('id, status, created_at, price_paid, reward:shop_rewards(id,name,image_url)')` e filtro por status no servidor. Ref: tanstack.com/query/latest/docs/framework/react/guides/infinite-queries.

**Risco da correção.** Baixo.

**Aceite.** Network da tela admin de pedidos devolve <= 50 linhas por página e payload cai de forma mensurável.

---

## Fase 9 — Responsividade e mobile

### 133. [P2] Limitar altura do DialogContent base e permitir scroll interno

- **Onde:** `src/components/ui/dialog.tsx:39` · dialog-viewport
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
"fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg ..."  (nenhum max-h/overflow-y no arquivo: grep -c max-h = 0)
```

**Problema.** O dialog e centralizado por translate -50% sem max-height. Em celular (360x640), landscape ou com teclado virtual aberto, formularios mais altos que a viewport ficam cortados em cima e embaixo, sem scroll: o botao Salvar/Confirmar fica inalcancavel. 72 dos 95 <DialogContent> nao passam max-h/overflow (ex.: admin/users/UserDialogs.tsx:76,115,189,231; RolePermissionsManager.tsx:523; PasswordResetApprovalPanel.tsx:306,382).

**Impacto.** Gestor/admin nao consegue concluir cadastro, aprovacao de senha ou troca de role no celular; colaborador nao fecha formularios em landscape.

**Correção.**

Em `src/components/ui/dialog.tsx:39` (é `cn(...)`, não `cva` — corrigir a redação do achado), acrescentar ao final da string base, antes de `sm:rounded-lg`:

`max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain`

Por que é seguro (verificado, não suposto):
- `cn` = `twMerge(clsx(...))` com tailwind-merge ^3.7.1 (`src/lib/utils.ts:1-6`, `package.json:101`). No bundle, `conflictingClassGroups` tem `overflow: ['overflow-x','overflow-y']` (`node_modules/tailwind-merge/dist/bundle-mjs.mjs:3283`). Logo: os 21 call sites que já passam `max-h-[80vh] overflow-y-auto` (ex.: `src/components/admin/SurveyCreator.tsx:325`, `src/components/admin/NineBoxMatrix.tsx:157`) sobrescrevem a base — **não há scroll duplo**; e `src/components/ui/command.tsx:29` (`overflow-hidden p-0`) continua sem scroll próprio, como hoje.

Ajuste adicional que o achado não previu: o botão X é `absolute right-4 top-4` (`dialog.tsx:45`). Dentro de um container com `overflow-y-auto` ele rola junto com o conteúdo e sai da tela em formulário longo. Trocar para `sticky` quebra o layout do `grid`; o caminho de diff mínimo é manter `absolute` (Esc e clique no overlay continuam fechando) ou, se quiser o X sempre visível, mover o scroll para um wrapper interno — isso já é mudança maior que S e não vale no mesmo PR.

Aceite ajustado: usar `src/components/admin/PositionsManager.tsx:261` como alvo (13 campos + `DialogFooter` com "Salvar", linhas 266-339, sem `max-h`), não `UserDialogs.tsx:76` — esse é um confirm de ~4 elementos que não comprova o corte em 360x640.

**Risco da correção.** Baixo: dialogs com p-0/overflow-hidden proprios (Shop, Command) continuam sobrescrevendo via className; conferir visual de dialogs que ja tem scroll interno para nao ter scroll duplo.

**Aceite.** Em viewport 360x500 e 640x360 (landscape) abrir UserDialogs.tsx:76 e alcançar o botao de confirmar rolando dentro do dialog; Playwright com page.setViewportSize confirma botao visivel apos scroll.

<details><summary>Veredito da verificação</summary>

O trecho existe literalmente. `src/components/ui/dialog.tsx:36-41`: `<DialogPrimitive.Content ... className={cn("fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 ... sm:rounded-lg", className)}` — sem `max-h` e sem `overflow` em nenhuma das 95 linhas do arquivo.

Não há tratamento em outro lugar: `grep -n 'data-radix\|role="dialog"\|DialogContent' src/index.css` → zero resultados (o único utilitário relacionado, `.max-h-screen-safe` em `src/index.css:1234-1236`, é opt-in e não é usado pelo Dialog). `src/components/ui/responsive-dialog.tsx:133` repassa `className` cru para o `DialogContent` (`<DialogContent className={className}>`), ou seja, também não corrige a base; e só vira Drawer quando `useIsMobile()` é true — não cobre landscape de 640x360 nem o desktop estreito.

Contagem real: 95 `<DialogContent` fora de `ui/dialog.tsx`, 21 com `max-h` → **74 sem** (o achado disse 72; diferença irrelevante, erra para menos).

Exemplo que prova o corte (o achado não citou o melhor): `src/components/admin/PositionsManager.tsx:261` → `<DialogContent className="max-w-2xl">` com 13 campos (Select cargo, Título, Textarea descrição, Frequência, Prioridade, Prazo, Duração, XP, Moedas, 2 penalidades) e `DialogFooter` com "Salvar"/"Criar" em `PositionsManager.tsx:334-339`, sem nenhum wrapper de scroll — passa de 640px de altura com folga, então em celular o botão fica inalcançável de fato.

Severidade rebaixada para P2, não P1, por três motivos lidos no código: (1) os exemplos citados no achado são justamente os dialogs CURTOS — `src/components/admin/users/UserDialogs.tsx:76` tem só título, descrição, um Select e o footer; `RolePermissionsManager.tsx:523` e `PasswordResetApprovalPanel.tsx:306` são confirmações de 3-4 elementos, que caem dentro de 360x640 sem corte; (2) os formulários realmente altos em grande parte já foram tratados caso a caso (`DemographicAttributesManager.tsx:408`, `ENPSDashboard.tsx:219`, `DevelopmentPlanManager.tsx:163`, `SurveyCreator.tsx:325`, `GoalBetDialog.tsx:174`), restando um resíduo como `PositionsManager.tsx:261`; (3) o público afetado é admin/gestor em tela de administração, sem perda de dado nem risco de segurança. É defeito real e vale o fix de 1 linha, mas não é P1.

</details>

### 134. [P2] Dialog de confirmar resgate da loja corta botoes com overflow-hidden sem max-h

- **Onde:** `src/pages/Shop.tsx:196` · dialog-viewport
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
<DialogContent className="max-w-md bg-[#0d0e14] border-white/10 p-0 overflow-hidden rounded-[2rem] shadow-[0_0_50px_rgba(0,0,0,0.8)]">
  ...<div className="p-8 space-y-8 relative">
```

**Problema.** O conteudo tem p-8, space-y-8, titulo text-3xl, card de item e dois botoes h-14 (linha 252-260). Soma bem mais que 640px de altura. Com overflow-hidden e sem max-h, em celular pequeno ou landscape o rodape com 'CONFIRMAR AQUISICAO' fica fora da tela e nao rola.

**Impacto.** Colaborador nao consegue concluir resgate na loja pelo celular em telas baixas: perda direta de conversao da principal acao de gamificacao.

**Correção.**

Diff mínimo em src/pages/Shop.tsx, sem tocar na primitiva nem adicionar sticky: (1) linha 196 — trocar `overflow-hidden` por `max-h-[90vh] overflow-y-auto`, alinhando à convenção já usada em PromotionFormDialog.tsx:94 e Checkins.tsx:130; o clipping dos cantos arredondados se mantém porque com `overflow-y:auto` o `overflow-x: visible` computa para `auto`, então o gradiente `absolute inset-0` (linha 197) continua clipado pelo `rounded-[2rem]`. (2) linha 199 — `p-8 space-y-8` para `p-5 space-y-6 sm:p-8 sm:space-y-8`, reduzindo ~60px de altura em tela baixa. (3) linha 205 — `text-3xl` para `text-2xl sm:text-3xl`. NÃO adicionar `sticky bottom-0` no DialogFooter: ele não é sticky hoje e, dentro do wrapper com padding e sem fundo opaco, o conteúdo rolado apareceria atrás dos botões. Aceite: viewport 640x360 (paisagem), abrir Resgatar em qualquer item, rolar dentro do dialog e clicar CONFIRMAR AQUISIÇÃO; em 360x640 o rodapé deve ficar visível sem rolagem.

**Risco da correção.** Baixo; so visual desse dialog.

**Aceite.** Viewport 360x600: abrir Resgatar, rolar e clicar Confirmar; botao totalmente visivel em 640x360.

<details><summary>Veredito da verificação</summary>

Trecho confere literalmente em src/pages/Shop.tsx:196 e o problema existe, mas o achado erra a causa e infla a severidade. (1) A causa NÃO é o `overflow-hidden`: num box de altura automática ele não corta o próprio conteúdo (o box cresce); está ali para clipar o gradiente `absolute inset-0` (Shop.tsx:197) dentro do `rounded-[2rem]`. Quem corta é o viewport, porque a primitiva src/components/ui/dialog.tsx:39 é `fixed left-[50%] top-[50%] ... translate-y-[-50%]` sem `max-h` e sem `overflow-y-auto`. (2) Não há guard em outro lugar: src/index.css define só `.max-h-screen-safe` (linhas 1223-1266), nada alcançando `[role=dialog]`; src/tests/unit/shop.test.ts é teste do shopService com mock de supabase, não cobre o dialog. (3) Severidade inflada: altura somada do conteúdo (p-8=64 + header ~90 + space-y-8 2x=64 + card 112 + space-y-6 24 + 2 linhas de custo 132 + footer 144) fica em ~620-660px a 360px de largura; em 360x640 o excesso é de dezenas de px e, por ser `translate-y-[-50%]`, metade sai pelo topo, cortando padding e não o botão. Só em paisagem (640x360) o corte passa de 150px e o `CONFIRMAR AQUISIÇÃO` (Shop.tsx:257-263, último elemento no `flex-col` do mobile) fica inalcançável — fluxo minoritário. Logo P2. (4) A correção proposta erra em dois pontos: "manter o botão em `sticky bottom-0`" é falso (ele não é sticky hoje) e `sticky` dentro do wrapper `p-8` sem fundo opaco deixa o conteúdo rolado aparecer atrás; e `92dvh` ignora a convenção do repo, `max-h-[90vh] overflow-y-auto` usada em 9 dialogs (src/components/shop-admin/PromotionFormDialog.tsx:94, src/components/prediction/GoalBetDialog.tsx:174, src/pages/Checkins.tsx:130).

</details>

### 135. [P2] Bottom nav duplicada em paginas que usam MobilePageLayout

- **Onde:** `src/components/mobile/MobilePageLayout.tsx:198` · layout-mobile
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
{!hideBottomNav && <MobileBottomNav />}   (e em src/App.tsx:201: {!hideBottomNav && <MobileBottomNav />} dentro de MobileGlobalComponents, montado em App.tsx:333)
```

**Problema.** MobileGlobalComponents ja renderiza a MobileBottomNav global em todo o app no mobile. MobilePageLayout renderiza outra (hideBottomNav default false, linha 50) e nenhuma das 12 paginas que o usam (ContinuousEngagement.tsx:74, Attendance.tsx:168, ActionPlans.tsx:168...) passa hideBottomNav (grep = 0). Resultado: duas barras fixed bottom-0 sobrepostas, DOM/aria-labels duplicados e dois handlers de haptic/navigate.

**Impacto.** Ponto/check-in e Engajamento no celular: barra duplicada (sombra/transparencia dobrada, leitor de tela anuncia nav duas vezes, 'Mais' abre duas sheets).

**Correção.**

Em src/components/mobile/MobilePageLayout.tsx: remover a linha 198 ('{!hideBottomNav && <MobileBottomNav />}'), a linha 201 ('<ScrollToTopFAB />' — tambem duplicado com App.tsx:202), o import da linha 12 e o da linha 13, e a prop hideBottomNav (declaracao na linha 30 e default na linha 50) — nenhum consumidor a passa, logo remover nao quebra chamador. Manter o 'pb-20' da linha 85 (80px cobre os 68px da nav + margem de MobileBottomNav.tsx:175-177). Deixar so a global de App.tsx:201. No mesmo PR, remover src/pages/Index.tsx:217 ('{isMobile && <MobileBottomNav />}') e o import da linha 8, que duplicam a nav na rota / (App.tsx:223). NAO adotar a alternativa "default true": deixaria prop e import mortos. Aceite corrigido: em /ponto (nao /attendance) a 390px, document.querySelectorAll('nav[class*="fixed bottom-0"]').length === 1, e o mesmo em / e em /engajamento.

**Risco da correção.** Baixo; conferir que o pb-20 (linha 85) continua reservando espaco.

**Aceite.** Em /attendance a 390px, document.querySelectorAll('nav[class*="fixed bottom-0"]').length === 1.

<details><summary>Veredito da verificação</summary>

Confirmado no HEAD 6bde6fc. MobilePageLayout.tsx:50 ('hideBottomNav = false,') e :198 ('{!hideBottomNav && <MobileBottomNav />}') coexistem com App.tsx:201 ('{!hideBottomNav && <MobileBottomNav />}') dentro de MobileGlobalComponents (App.tsx:188), montada em App.tsx:333 fora de AnimatedRoutes; o hideBottomNav do App só cobre /auth, /forgot-password e /reset-password (App.tsx:192-195). 'grep -rn hideBottomNav src/' devolve apenas as 3 linhas do MobilePageLayout e 2 do App: nenhuma pagina passa a prop. 12 usos em JSX (ContinuousEngagement.tsx:74, Attendance.tsx:168, ActionPlans.tsx:168, Announcements.tsx:27, Surveys.tsx:32, ClimateDiagnostics.tsx:328, Profile.tsx:143, Checkins.tsx:168, OpinionChannel.tsx:156, Nr1Risks.tsx:180, ClimateSurveys.tsx:198, ClimateSurveyAdmin.tsx:257), todos sob 'isMobile ? <MobilePageLayout...'. MobileBottomNav.tsx:166-173 e literalmente '<nav className={cn("fixed bottom-0 left-0 right-0 z-30", ...)}>' — as duas instancias tem posicao e z-index identicos. Nenhum teste em src/components/mobile/. DETALHES NOVOS: a duplicacao tambem atinge o ScrollToTopFAB (MobilePageLayout.tsx:201 e App.tsx:202) e existe um terceiro ponto em src/pages/Index.tsx:217 ('{isMobile && <MobileBottomNav />}') na rota / (App.tsx:223); MobileBottomNav.tsx:203 usa layoutId="navPill", que passa a existir duas vezes (conflito de shared layout do framer-motion) — NAO VERIFICADO em runtime. REFUTO DUAS AFIRMACOES DO ACHADO: (1) "'Mais' abre duas sheets" e "dois handlers de haptic/navigate" sao falsos — showMore e estado local de cada instancia (MobileBottomNav.tsx:41) e um toque atinge so o elemento no topo do DOM, logo abre uma sheet e dispara um handler; o sintoma real e visual (pill 'bg-card/70 backdrop-blur-[32px]' + 'shadow-[0_15px_40px_rgba(0,0,0,0.2)]' sobrepostos) e de a11y (dois landmarks nav, aria-label/aria-current duplicados). (2) O aceite usa rota inexistente: a rota e /ponto (App.tsx:239), nao /attendance.

</details>

### 136. [P2] Tabela de IncidentMetrics sem wrapper de overflow horizontal

- **Onde:** `src/pages/IncidentMetrics.tsx:236` · tabela-mobile
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
          ) : (
            <table className="w-full text-sm">
              <thead ...>
                  <th className="text-left py-2 px-2">Semana</th> ... <th ...>P95 MTTR</th>
```

**Problema.** Tabela de 8+ colunas (Semana, Tipo, Incidentes, Ack, Resolved, MTTA, MTTR, P95 MTTR) renderizada direto no CardContent. As outras tabelas cruas do repo (TelemetryTable.tsx:28, BIDepartmentsTab.tsx:137, AdminTelemetria.tsx:330, ExecutiveMonthlyReport.tsx:628) usam <div className="overflow-x-auto">; esta nao. No celular a tabela estoura o Card e gera scroll horizontal da pagina inteira.

**Impacto.** Gestor ve layout quebrado (pagina inteira rola para o lado) ao abrir metricas de incidentes no celular.

**Correção.**

Envolver em `<div className="overflow-x-auto">` e dar `min-w-[640px]` ao <table>; ou usar o componente ui/table.tsx (ja tem `relative w-full overflow-auto`, table.tsx:7).

**Risco da correção.** Nenhum.

**Aceite.** Em 360px o body nao tem scrollWidth > clientWidth; a tabela rola dentro do card.

### 137. [P2] Substituir min-h-screen/h-screen por dvh (100vh quebra no Safari iOS)

- **Onde:** `src/components/navigation/PageShell.tsx:82` · viewport-unit
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
<div className={cn("min-h-screen", className)}>   | AppSidebar.tsx:145 className="h-screen bg-sidebar/70 ..." | Auth.tsx:236 "min-h-screen flex bg-background" | MobilePageLayout.tsx:85 "min-h-screen bg-background pb-20"
```

**Problema.** 100vh no iOS/Android Chrome inclui a area atras da barra de URL: paginas ficam maiores que a area visivel, empurrando rodape/CTA (Auth, PageShell) para baixo da dobra e gerando scroll extra. O proprio repo definiu a solucao em src/index.css:1229 (.min-h-screen-safe com 100dvh) mas ela tem 0 usos em .tsx (grep).

**Impacto.** Login e telas principais no celular ficam com 'pulo' ao rolar e botao final parcialmente escondido.

**Correção.**

Substituir por `min-h-dvh` (Tailwind >=3.4) ou `min-h-screen-safe` ja existente nos 15+ pontos (PageShell:82, Auth:236, AuthScreens:15/45/96, MobilePageLayout:85, SwipeablePage:44, ProtectedRoute:57/86/107). Referencia: web.dev 'The large, small, and dynamic viewport units'.

**Risco da correção.** Baixo; dvh tem fallback no CSS ja existente.

**Aceite.** Safari iOS: tela de login sem scroll vertical em 390x664 visivel; nenhum min-h-screen restante nas rotas principais.

### 138. [P2] TabsList com grid-cols-4..7 fixo estoura/espreme no celular

- **Onde:** `src/pages/SecurityDashboard.tsx:120` · tabs-mobile
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
<TabsList className="grid w-full grid-cols-7">
  <TabsTrigger value="overview" className="flex items-center gap-2"><Eye className="w-4 h-4" />Visão Geral</TabsTrigger>
```

**Problema.** 7 abas com icone + texto em 328px (~46px cada) truncam ou transbordam. Mesmo padrao: RateLimitDashboard.tsx:248 (grid-cols-5), AvatarCustomizer.tsx:191 (grid-cols-5), rbac/RBACDashboard.tsx:28, ExecutiveDashboard.tsx:119, BIDashboard.tsx:143 (grid-cols-4).

**Impacto.** Admin nao le o nome das abas de seguranca no celular; troca de aba por tentativa e erro.

**Correção.**

Usar `<TabsList className="flex w-full justify-start overflow-x-auto md:grid md:grid-cols-7">` e `shrink-0` nos triggers, ou esconder o texto em <sm (`<span className="hidden sm:inline">`).

**Risco da correção.** Baixo.

**Aceite.** Em 360px todas as abas acessiveis por scroll horizontal e rotulos legiveis.

### 139. [P2] LuckyWheel com tamanho fixo de 320px

- **Onde:** `src/components/luckywheel/LuckyWheel.tsx:16` · largura-fixa
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const SIZE = 320;  ...  <div className={cn("relative mx-auto", className)} style={{ width: SIZE, height: SIZE + 24 }}>  | linha 74: "flex h-[320px] w-[320px] items-center justify-center rounded-full ..."
```

**Problema.** Largura em px fixa via style inline. Em 320-360px, com padding lateral da pagina (PageShell px-6 = 48px), a roleta de 320px ultrapassa o container e gera scroll horizontal; nao escala em landscape (altura 320+24 em viewport de ~360).

**Impacto.** Roleta da sorte (engajamento diario) cortada ou com scroll lateral em celulares pequenos.

**Correção.**

Usar `style={{ width: 'min(320px, 100%)', aspectRatio: '1' }}` e o SVG com `width="100%"` (ja tem viewBox, linha 92) em vez de width={SIZE}.

**Risco da correção.** Baixo; calcular posicao dos rotulos em % (viewBox) e nao em px.

**Aceite.** Em 320px a roleta cabe sem scroll horizontal.

### 140. [P2] Toasts fixos no topo sem safe-area em celular com notch

- **Onde:** `src/components/ui/toast.tsx:17` · safe-area
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
"fixed top-0 z-[100] flex max-h-screen w-full flex-col-reverse p-4 sm:bottom-0 sm:right-0 sm:top-auto sm:flex-col md:max-w-[420px]"
```

**Problema.** index.html:5 usa viewport-fit=cover, entao o conteudo vai ate sob o notch/Dynamic Island; o ToastViewport usa apenas p-4 (16px) e nao soma env(safe-area-inset-top). Em PWA standalone o toast fica atras da barra de status. Tambem usa max-h-screen (100vh).

**Impacto.** Mensagens de sucesso/erro (resgate, kudos) parcialmente cobertas no iPhone/PWA.

**Correção.**

Adicionar `pt-[max(1rem,env(safe-area-inset-top))]` e `max-h-dvh` ao viewport; referencia: MDN env() / WebKit 'Designing Websites for iPhone X'.

**Risco da correção.** Baixo.

**Aceite.** iOS standalone: toast comeca abaixo da barra de status.

### 141. [P2] Manifest PWA bloqueia orientacao em portrait

- **Onde:** `vite.config.ts:24` · landscape
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
        display: "standalone",
        orientation: "portrait",
```

**Problema.** O app instalado nao gira. Em tablet com teclado, em celular apoiado ou quando o teclado virtual cobre metade da tela em portrait (pouca altura util), o usuario nao pode usar landscape; viola WCAG 1.3.4 (Orientation). Nenhum CSS de landscape existe no repo (grep 'landscape' = so carousel).

**Impacto.** Usuarios de tablet de recepcao/ponto e quem usa dock nao conseguem girar o app.

**Correção.**

Trocar para `orientation: "any"` (ou remover) e tratar landscape nos dialogs (finding de max-h dvh).

**Risco da correção.** Baixo; PWA ja instalado so pega o novo manifest apos update.

**Aceite.** Manifest sem lock; app instalado gira.

### 142. [P2] Sheet top/bottom e MobileBottomNav 'Mais' sem altura maxima

- **Onde:** `src/components/ui/sheet.tsx:36` · dialog-viewport
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
top: "inset-x-0 top-0 border-b data-[state=closed]:slide-out-to-top ...",
 bottom:
 "inset-x-0 bottom-0 border-t ..."   | MobileBottomNav.tsx:98 "fixed bottom-0 left-0 right-0 z-50 bg-card rounded-t-[28px] shadow-2xl touch-none"
```

**Problema.** Sheets top/bottom nao tem max-h nem overflow-y-auto; qualquer conteudo longo (filtros, listas) passa da tela e nao rola. A sheet 'Mais' do menu tem 8 itens em grade (moreNavItems) mais handle + padding minimo de 20px, sem max-h e com touch-none: em landscape (altura ~360) o fim da lista fica fora da tela e o gesto de arrastar impede rolar.

**Impacto.** No celular em landscape o colaborador nao alcanca 'Painel Admin'/'Pesquisas' no menu Mais.

**Correção.**

Adicionar `max-h-[85dvh] overflow-y-auto` as variantes top/bottom e ao container da sheet 'Mais'; restringir `touch-none` ao handle (dragListener=false + dragControls ja existem, linha 102).

**Risco da correção.** Baixo.

**Aceite.** Landscape 640x360: todos os itens do menu Mais acessiveis.

### 143. [P2] Header sticky do PageShell consome altura no mobile (pt-8 pb-8 mb-8)

- **Onde:** `src/components/navigation/PageShell.tsx:89` · layout-mobile
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
"px-6 md:px-12 pt-8 pb-8 border-b border-border/30 mb-8 sticky top-0 z-20 transition-all duration-500 shadow-xl shadow-black/5",
```

**Problema.** O header e sticky em todas as larguras com 64px de padding vertical + titulo/descricao + acoes; no celular ele fica grudado ocupando ~150-200px (25-30% de 667px, mais da metade em landscape), enquanto isMobile ainda renderiza um MobileHeader acima (linha 85). Sticky nao respeita safe-area-inset-top.

**Impacto.** Area util de listas (loja, trilhas, ligas) minuscula ao rolar; sensacao de app 'preso'.

**Correção.**

`sticky top-0` so a partir de md (`md:sticky`), `pt-4 pb-4 mb-4 md:pt-8 md:pb-8 md:mb-8`, e `pt-[env(safe-area-inset-top)]` no mobile.

**Risco da correção.** Medio: muda aparencia do header; validar em paginas que dependem do sticky.

**Aceite.** 390x664: ao rolar, header fixo ocupa <=64px.

### 144. [P2] Acoes escondidas por group-hover:opacity-100 ficam invisiveis/inacessiveis no touch

- **Onde:** `src/components/NotificationCenter.tsx:137` · hover-only
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
<div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
```

**Problema.** Em telas touch nao existe hover real; botoes (marcar como lida/excluir) ficam opacity-0 ate um tap casual os 'ativar' (hover pegajoso no iOS) e nao ha dica visual. Mesmo padrao: social/ActivityItem.tsx:66, SocialFeed.tsx:406, manager/QuestCard.tsx:77 (menu Opcoes), admin/pdi/PlanDetailView.tsx:207 (excluir acao, h-6 w-6), ActivityComments.tsx:123, quest-builder/QuestStepEditor.tsx:148, search/SearchResultsList.tsx:106 (18 ocorrencias no total).

**Impacto.** Colaborador no celular nao descobre como apagar notificacao ou interagir com item do feed; gestor nao acha o menu da missao.

**Correção.**

Trocar, em src/components/NotificationCenter.tsx:137, a classe `opacity-0 group-hover:opacity-100 transition-opacity` por:

`opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity`

Três ajustes em relação ao proposto:
- `group-focus-within:opacity-100` é obrigatório e fica FORA do `[@media(hover:hover)]:` (resolve o Tab invisível no desktop, WCAG 2.4.7 — não 2.5.1). Padrão já usado em src/components/ui/sidebar.tsx:499.
- Descartar a alternativa `max-md:opacity-100`: é largura, não hover; esconderia os botões em tablet touch ≥768px.
- Aplicar o mesmo só nos 7 controles de ação restantes (social/ActivityItem.tsx:66, pages/SocialFeed.tsx:406, manager/QuestCard.tsx:77, admin/pdi/PlanDetailView.tsx:207, ActivityComments.tsx:123, quest-builder/QuestStepEditor.tsx:148, search/SearchResultsList.tsx:106). NÃO tocar nos overlays decorativos (ProfileAvatarSection.tsx:251, LiveLeaderboard.tsx:246, AchievementGrid.tsx:108, shop/RewardCard.tsx:182, shop/PurchaseHistory.tsx:82, LeagueCard.tsx:208, AvatarPreview.tsx:181, SeasonalEventBanner.tsx:124, ui/micro-quest-card.tsx:129) nem em ui/toast.tsx:70 (já tem `focus:opacity-100`).

Aceite revisado: (a) emulação touch (hover:none) mostra os botões sem tocar; (b) desktop mantém o comportamento atual; (c) Tab no desktop revela os botões via focus-within; (d) com a mudança, o tap na borda direita no celular passa a ter alvo visível — hoje ele exclui a notificação sem confirmação e sem pista visual (botão invisível inflado a 44x44 por src/styles/accessibility.css:89, e handleDelete em NotificationCenter.tsx:185-187 não confirma).

**Risco da correção.** Baixo; so muda visibilidade em dispositivos sem hover.

**Aceite.** Emulacao touch (Chrome DevTools, hover:none) mostra os botoes sem tocar; desktop mantem comportamento atual.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc), com severidade reduzida e correção/justificativa ajustadas.

1) Trecho idêntico ao citado: src/components/NotificationCenter.tsx:137 — `<div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">`, envolvendo os botões "Marcar como lida" (linhas 139-150, aria-label linha 147) e "Excluir notificação" (152-163, aria-label linha 160). O `group` vem do item pai em NotificationCenter.tsx:80 (`"... hover:bg-white/5 transition-all group relative overflow-hidden"`).

2) NÃO há tratamento em outro lugar. Único bloco touch do projeto é src/index.css:1182 `@media (hover: none) and (pointer: coarse) {` e ele só define `.touch-highlight` (tap-highlight-color e `:active`) — nada de opacity. src/styles/accessibility.css:89 `@media (pointer: coarse) {` só força `min-height: 44px; min-width: 44px` em `button, a, input, ...`. Não existe teste para este componente (`find src -name "*NotificationCenter*"` retorna só o .tsx).

3) Agravante que o achado NÃO menciona: `opacity-0` não remove pointer-events, e accessibility.css:89 infla esses botões a 44x44 no touch. Logo, no celular existe uma área invisível de ~44px na borda direita de cada notificação que dispara exclusão sem confirmação (`handleDelete` em NotificationCenter.tsx:185-187 chama `deleteNotification.mutate(id)` direto, sem diálogo). Risco de exclusão acidental, não só de descoberta.

4) Atenuante que derruba de P1 para P2: no mesmo popover há alternativas VISÍVEIS para as duas ações em massa — "Ler todas" (NotificationCenter.tsx:259-268) e "Limpar todas" (313-321). Não há beco sem saída; o que se perde é a ação por item. Portanto o impacto escrito ("não descobre como apagar notificação") está exagerado: ele apaga todas, só não uma.

5) A referência WCAG 2.5.1 (Pointer Gestures = gestos de caminho/multiponto) está errada. O critério que realmente falha é 2.4.7 Focus Visible: os `<Button>` são focáveis por Tab e ficam em opacity-0, sem indicador. O próprio repo já resolve isso em dois lugares — src/components/ui/toast.tsx:70 usa `...group-hover:opacity-100 ... focus:opacity-100` e src/components/ui/sidebar.tsx:499 usa `group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 ... md:opacity-0`. Ou seja, há precedente interno para o padrão da correção.

6) Contagem: `grep -rn "group-hover:opacity-100" src/ | wc -l` = 18, confere. Mas só ~8 são controles de ação (NotificationCenter.tsx:137, social/ActivityItem.tsx:66, pages/SocialFeed.tsx:406, manager/QuestCard.tsx:77, admin/pdi/PlanDetailView.tsx:207, ActivityComments.tsx:123, quest-builder/QuestStepEditor.tsx:148, search/SearchResultsList.tsx:106). As outras 10 são overlay decorativo/gradiente (ProfileAvatarSection.tsx:251, LiveLeaderboard.tsx:246, AchievementGrid.tsx:108, shop/RewardCard.tsx:182, shop/PurchaseHistory.tsx:82, LeagueCard.tsx:208, AvatarPreview.tsx:181, SeasonalEventBanner.tsx:124, ui/micro-quest-card.tsx:129) ou já tratadas (ui/toast.tsx:70 tem `focus:opacity-100`) — não devem entrar no fix.

7) A correção proposta funciona: package.json:139 traz `"tailwindcss": "^3.4.17"`, e variante arbitrária `[@media(hover:hover)]:` com empilhamento existe desde Tailwind 3.1. Já `max-md:opacity-100` (alternativa citada) é por largura, não por hover — esconderia os botões em tablet touch ≥768px; descartar.

</details>

### 145. [P2] Filtros com Select de largura fixa em flex sem wrap estouram em 360px

- **Onde:** `src/components/admin/AdminChangeHistory.tsx:205` · largura-fixa
- **Esforço:** M · **Verificação:** não verificado individualmente

**Evidência**

```
<div className="flex items-center gap-2">
  <Select value={actionFilter} onValueChange={setActionFilter}>
    <SelectTrigger className="w-[180px]">  (e linha 220: <SelectTrigger className="w-[180px]">)
```

**Problema.** Dois selects de 180px + gap = 368px num container sem flex-wrap: passam de 360-16*2. Mesmo padrao em ENPSTrendChart.tsx:107/121, PDIAlertsPanel.tsx:138/151, NineBoxMatrix.tsx:115/119, DevelopmentPlanManager.tsx:69-72, ProfileKudosSection.tsx:140/159, DepartmentRankings.tsx:250, UsersManager.tsx:166/175 (este com flex-wrap, ok).

**Impacto.** Telas de admin/gestor ganham scroll horizontal ou controles cortados no celular.

**Correção.**

Trocar `w-[180px]` por `w-full sm:w-[180px]` e o container por `flex flex-col sm:flex-row flex-wrap gap-2`.

**Risco da correção.** Baixo.

**Aceite.** 360px: sem scrollWidth > clientWidth em Historico de Alteracoes, ENPS e PDI.

---

## Fase 10 — SEO, meta e PWA

### 146. [P2] Icone de notificacao push aponta para /icon-192.png que nao existe

- **Onde:** `public/push-sw.js:16` · pwa-push
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
      icon: "/icon-192.png",
      badge: "/icon-192.png",
// public/ contem: pwa-192x192.png, pwa-512x512.png (nao ha icon-192.png)
```

**Problema.** O arquivo icon-192.png nao existe em public/. Pelo rewrite de vercel.json:3 ("/((?!assets/).*)" -> /index.html) a URL devolve HTML com 200, nao 404: o navegador tenta decodificar HTML como imagem e a notificacao sai sem icone/badge. Alem disso 'badge' deve ser PNG monocromatico pequeno (Android recorta em silhueta), nao o icone colorido.

**Impacto.** Todas as notificacoes push (kudos, missoes, check-in) aparecem com icone generico do navegador, parecendo spam e reduzindo cliques.

**Correção.**

Em public/push-sw.js:16, trocar icon para "/pwa-192x192.png" (único PNG válido de 192-ish em public/, confirmado por `file`: PNG 1024x1024). Atenção: esse arquivo tem 935107 bytes e 1024x1024 px — baixar ~913 KB por notificação; ideal é substituí-lo por um PNG real de 192x192 no mesmo PR (ou criar public/notification-icon-192.png) antes/junto da troca. NÃO usar "/pwa-512x512.png": é um JPEG renomeado para .png (file: "JPEG image data ... 512x512") e vercel.json:6-8 manda X-Content-Type-Options: nosniff em /(.*). Para o badge (public/push-sw.js:17), o diff mínimo é remover a linha `badge: "/icon-192.png",` — sem badge o Android usa o padrão, em vez de tentar decodificar HTML; criar public/badge-72.png monocromático (72x72, alpha) é melhoria desejável mas pode ir num segundo passo. Aceite sem depender de rede externa: `grep -n "icon\|badge" public/push-sw.js` não deve citar icon-192.png, e o arquivo referenciado deve existir em public/ com `file` reportando PNG.

**Risco da correção.** Nenhum funcional.

**Aceite.** curl -sI https://task-gifts-v2.vercel.app/<icon> retorna content-type image/png; push de teste mostra o logo do Task Gifts.

<details><summary>Veredito da verificação</summary>

Trecho confirmado literalmente em public/push-sw.js:16-17 ("icon: \"/icon-192.png\"," / "badge: \"/icon-192.png\","), e `ls public/` não contém icon-192.png (só favicon.ico, offline.html, og-image.jpg, placeholder.svg, push-sw.js, pwa-192x192.png, pwa-512x512.png, robots.txt, sw-push.js, sw.js). Nada gera esse arquivo no build: o manifest em vite.config.ts:28-45 referencia só /favicon.ico, /pwa-192x192.png e /pwa-512x512.png, e includeAssets (vite.config.ts:16) lista apenas favicon.ico, placeholder.svg, og-image.jpg. Não é código morto: src/services/pushSubscriptionService.ts:44 define `const SW_URL = "/push-sw.js";` e :82 faz `navigator.serviceWorker.register(SW_URL, { scope: "/" })`, chamado por src/hooks/usePushSubscription.ts:24 (`pushSubscriptionService.subscribe()`). O hardcode é efetivo porque public/push-sw.js:12 só desestrutura `const { title, message, url, data } = payload;` — icon/badge enviados pelo remetente são descartados. O rewrite de vercel.json:3 ("/((?!assets/).*)" -> /index.html) de fato captura /icon-192.png (Vercel só reescreve o que não existe no filesystem), então vem HTML; NÃO VERIFICADO em produção (HEAD para task-gifts-v2.vercel.app bloqueado pelo proxy: "403 Forbidden (agent proxy: no rule or network setting allows this host)"), mas o resultado visível é o mesmo com 404 ou HTML: notificação sem ícone. Severidade reduzida de P1 para P2: é puramente cosmético — o push funciona, a notificação aparece com o ícone padrão do navegador; não há perda de dado, falha de fluxo nem risco de segurança. Ressalva de alcance: NÃO VERIFICADO se push-public-key está na allowlist de produção (leitura da env do Vercel negada pelo classificador e rede externa bloqueada); .env.example:28 a lista, mas .env.example não é produção — se não estiver, o impacto real é zero. Correção precisa de ajuste: `file public/*.png` mostra que pwa-192x192.png é PNG 1024x1024 de 935107 bytes e pwa-512x512.png é na verdade um JPEG com extensão .png (512x512, 19548 bytes). Como vercel.json:6-8 envia X-Content-Type-Options: nosniff em /(.*), apontar para pwa-512x512.png seria pior (JPEG servido como image/png). O badge monocromático é recomendação válida da spec, mas é polimento opcional, não defeito.

</details>

### 147. [P2] Icones do manifest com tipo/tamanho falsos: pwa-192x192.png e 1024x1024 (935 KB) e pwa-512x512.png e um JPEG

- **Onde:** `vite.config.ts:35` · pwa-manifest
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
src: "/pwa-192x192.png", sizes: "192x192", type: "image/png",
...
src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any maskable"
// file: pwa-192x192.png: PNG image data, 1024 x 1024 ... 935107 bytes
// file: pwa-512x512.png: JPEG image data, JFIF ... 512x512 (19548 bytes)
```

**Problema.** O manifest declara 192x192 mas o arquivo e 1024x1024 e pesa 935 KB (e e usado como apple-touch-icon em index.html:27-28 e em todos os shortcuts); o 512 tem extensao e type PNG mas e JPEG (sem alpha, fundo opaco). O Chrome pode rejeitar o criterio de installability/ignorar o icone por mismatch e o Lighthouse 'Manifest icons' falha; o precache tambem carrega 935 KB so de icone.

**Impacto.** Instalacao como app pode nao ser oferecida ou mostrar icone cortado/pixelado; 1 MB extra no primeiro precache em celular com 4G.

**Correção.**

Fonte: usar o próprio `public/pwa-192x192.png` atual (é um PNG 1024x1024 legítimo) como imagem-fonte — não existe SVG de logo no repo.

Assets a gerar em `public/`:
- `pwa-192x192.png` → PNG real 192x192 (alvo < 20 KB)
- `pwa-512x512.png` → PNG real 512x512 (hoje é JPEG; regerar como PNG)
- `pwa-maskable-512x512.png` → 512x512 com safe zone de 80% (logo dentro de 410px centrais, fundo chapado)
- `apple-touch-icon-180x180.png` → 180x180

Código que PRECISA acompanhar (senão os novos arquivos ficam mortos):
- vite.config.ts:33-43 — separar os purposes: entrada `/pwa-512x512.png` com `purpose: "any"` e nova entrada `/pwa-maskable-512x512.png` com `sizes: "512x512"`, `type: "image/png"`, `purpose: "maskable"` (hoje é um único `purpose: "any maskable"` em arquivo sem alfa).
- index.html:27-28 — apontar os dois `apple-touch-icon` para `/apple-touch-icon-180x180.png` (hoje ambos apontam para o arquivo de 935 KB; a linha 27 sem `sizes` é redundante com a 28).
- vite.config.ts:45-59 (screenshots) — ou trocar por screenshots reais da UI, ou remover o bloco: declarar o ícone 512 como screenshot `form_factor: "wide"` não habilita a UI rica de instalação.

Aceite ajustado: `file public/pwa-*.png public/apple-touch-icon-180x180.png` mostra "PNG image data" nas dimensões exatas declaradas; `ls -la public` mostra o 192 abaixo de ~20 KB; `grep -n "pwa-\|apple-touch" vite.config.ts index.html` não referencia mais arquivo inexistente; DevTools > Application > Manifest sem aviso de ícone. Não prometer "Lighthouse installable verde" como critério — ele já pode estar verde hoje.

**Risco da correção.** Baixo; so troca de assets.

**Aceite.** 'file public/pwa-*.png' mostra PNG nas dimensoes certas; DevTools > Application > Manifest sem avisos de icone; Lighthouse PWA installable verde.

<details><summary>Veredito da verificação</summary>

Fatos confirmados por leitura direta (nada foi editado nem commitado por mim nesta revisão).

1) vite.config.ts:33-43 (literal): `src: "/pwa-192x192.png", sizes: "192x192", type: "image/png",` e `src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any maskable",`.
2) `file public/*` (saída literal): `public/pwa-192x192.png: PNG image data, 1024 x 1024, 8-bit/color RGB, non-interlaced` e `public/pwa-512x512.png: JPEG image data, JFIF standard 1.01 ... 512x512, components 3`. `ls -la public/`: 935107 bytes e 19548 bytes. Ou seja: o 192 é 1024x1024 e pesa 935 KB; o 512 é JPEG com extensão/type PNG e sem canal alfa.
3) index.html:27-28 (literal): `<link rel="apple-touch-icon" href="/pwa-192x192.png" />` e `<link rel="apple-touch-icon" sizes="180x180" href="/pwa-192x192.png" />` — o arquivo de 935 KB é o ícone do iOS.
4) Precache confirmado: vite.config.ts:91 `globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"]` e vite.config.ts:90 `maximumFileSizeToCacheInBytes: 4 * 1024 * 1024` — 935 KB < 4 MB, logo o ícone entra no precache do SW (o 512, sendo JPEG, não casa com o glob `png`... casa sim, pela extensão: também entra).
5) Shortcuts: vite.config.ts:68, 75, 82 usam `/pwa-192x192.png` com `sizes: "192x192"`; screenshots (vite.config.ts:45-59) declaram `type: "image/png"` para um arquivo JPEG.
6) Nenhuma guarda existente: tests/e2e/smoke.spec.ts:77-91 só checa que o manifest é JSON com `name` ("manifest é opcional"); smoke.spec.ts:19 inclusive filtra erros de console com /manifest|favicon|sw\.js/, então um aviso de ícone é engolido. Nada em `src/`, CI ou lint valida dimensão/tipo dos assets.

O que REFUTO no achado:
- "O Chrome pode rejeitar o critério de installability" — não verificado e provavelmente falso. O critério do Chrome é ter ícone declarado >= 192px e que ele decodifique; os dois arquivos decodificam (PNG válido de 1024, JPEG válido de 512) e o Chrome identifica imagem por sniffing de bytes, não pelo `type` do manifest. Não há evidência de rejeição; sem reprodução no DevTools isso é especulação. Idem "Lighthouse Manifest icons falha": a auditoria de maskable só checa a presença de `purpose: "maskable"` na declaração, que existe.
- Severidade P1 inflada: o dano comprovado não é "app não instala", é peso (935 KB de ícone baixado/precacheado por usuário móvel) e aparência (maskable sem safe zone e sem alfa → logo cortado/fundo opaco na máscara do Android). Rebaixado para P2.
- "risco_da_correcao: baixo; só troca de assets" está errado: a correção proposta cria `pwa-maskable-512x512.png` e `apple-touch-icon.png` que não são referenciados em lugar nenhum — sem editar vite.config.ts e index.html eles ficam assets mortos. A correção obriga mudança de código, não só de binário. Também não há SVG fonte no repo (`ls public/*.svg` → só `placeholder.svg`), então `pwa-assets-generator` não roda como descrito sem definir a fonte.

</details>

### 148. [P2] SEOHead usa dominio e imagem diferentes do index.html e a imagem /og-image.png nao existe

- **Onde:** `src/components/SEOHead.tsx:38` · seo-og
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
const BASE_URL = 'https://taskgifts.app';
const DEFAULT_IMAGE = `${BASE_URL}/og-image.png`;
// index.html:42: <meta property="og:image" content="https://taskgifts.promobrindes.com.br/og-image.jpg">
// public/: so existe og-image.jpg
```

**Problema.** Ha 3 dominios no repo (producao, promobrindes, taskgifts.app). Nas ~44 paginas que montam SEOHead, o JS reescreve canonical, og:url e og:image para taskgifts.app/og-image.png (arquivo que nao existe, extensao diferente do og-image.jpg real). Como scrapers de preview (WhatsApp, Slack, LinkedIn) nao executam JS, veem o index.html; navegadores/crawlers que executam JS veem outro dominio/imagem quebrada. Detalhe novo alem do canonical ja sabido: SEOHead.tsx e fonte propria de URL errada.

**Impacto.** Compartilhar link do app gera preview sem imagem ou canonical apontando para dominio que nao e do produto; sinais de SEO divididos.

**Correção.**

A correção proposta está quase certa, mas invertida na prioridade e com um risco não declarado.

Risco não declarado: `%VITE_SITE_URL%` no index.html só funciona se a var existir no build. Se `VITE_SITE_URL` não estiver definida no Vercel, o Vite emite warning e deixa o literal `%VITE_SITE_URL%` no HTML — as meta tags de produção passam a conter texto inválido, pior que hoje. Então definir a env var não é "risco baixo", é pré-requisito bloqueante.

Correção mínima e sem risco (fazer nesta ordem):
1. Perguntar ao dono qual é o domínio canônico do produto (hoje produção é task-gifts-v2.vercel.app; o index.html aponta para taskgifts.promobrindes.com.br, que pode ser domínio planejado). Isso é decisão de negócio, não de engenharia.
2. Com a resposta, criar `src/lib/siteConfig.ts` com `export const SITE_URL = import.meta.env.VITE_SITE_URL ?? '<domínio decidido>';` (fallback literal, NÃO `window.location.origin` — origin faz canonical/og variarem por preview deploy do Vercel, gerando canonical de URL efêmera; e em jsdom/vitest resolveria para localhost).
3. Trocar src/components/SEOHead.tsx:38-39 por `SITE_URL` e `og-image.jpg` (extensão real do arquivo em public/).
4. index.html: só usar `%VITE_SITE_URL%` (linhas 24, 39, 42, 51) DEPOIS de criar a env var em Production/Preview/Development no Vercel; enquanto não existir, corrigir o domínio literal no index.html — o resultado final é o mesmo e não arrisca placeholder cru em produção.
5. Não mexer em src/hooks/useSEO.ts:143 no mesmo PR a menos que vá removê-lo: é código morto (sem chamadores) e trocar o default por SITE_URL é churn.

Aceite ajustado: em produção, `document.querySelector('link[rel=canonical]').href` e a meta `og:image` apontam para o domínio decidido; `curl -I <domínio>/og-image.jpg` devolve 200 com `content-type: image/jpeg`; e `curl -s <domínio>/ | grep -c '%VITE_'` devolve 0 (garante que nenhum placeholder ficou cru).

**Risco da correção.** Baixo; definir VITE_SITE_URL no Vercel.

**Aceite.** Em producao 'document.querySelector("link[rel=canonical]").href' e 'og:image' apontam para o dominio real e a URL da imagem retorna 200 image/jpeg.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fca73ace43af0e5c9ea699dcdf32b183615), com dois ajustes.

Evidência lida:
- src/components/SEOHead.tsx:38-39 — `const BASE_URL = 'https://taskgifts.app';` / `const DEFAULT_IMAGE = `${BASE_URL}/og-image.png`;`
- src/components/SEOHead.tsx:48 — `image = DEFAULT_IMAGE,` (default do prop) e :60 — `const currentUrl = canonical || `${BASE_URL}${location.pathname}`;`
- src/components/SEOHead.tsx:93-94, 103, 112 — o efeito grava `og:image`, `og:url`, `twitter:image` e `link[rel=canonical]` com esses valores.
- index.html:24 `<link rel="canonical" href="https://taskgifts.promobrindes.com.br" />`, :39 `og:url` e :42/:51 `og:image`/`twitter:image` = `https://taskgifts.promobrindes.com.br/og-image.jpg`.
- `ls public/` → só `og-image.jpg` (não existe `og-image.png`).
- Nenhum chamador sobrescreve: `grep -rn "og-image" src` retorna apenas SEOHead.tsx:39, e `grep -rn "canonical=" src/pages` retorna vazio. Ou seja, as 44 páginas que renderizam `<SEOHead …>` (ex.: src/pages/Index.tsx:134-138, que passa só title/description/keywords) herdam taskgifts.app + og-image.png.
- Detalhe extra: src/hooks/useSEO.ts:143 `export function useCanonicalUrl(baseUrl = 'https://taskgifts.app')` repete o hardcode — porém sem chamadores (grep só acha a definição), logo é código morto; não conta como impacto.

Por que não refuto: o trecho existe literalmente na linha indicada, não há guard/wrapper/teste cobrindo (não existe teste de SEOHead: `grep -rln SEOHead` em *.test.* e tests/ = vazio) e o default é efetivamente aplicado em produção.

Por que baixo de P1 para P2: não há quebra de funcionalidade nem risco de segurança/dado. Scrapers de preview (WhatsApp/Slack/LinkedIn) não executam JS, então o preview compartilhado hoje é governado pelo index.html — que já é o item "canonical/og apontando para taskgifts.promobrindes.com.br" marcado como JÁ SABIDO. A contribuição nova do SEOHead atinge apenas crawlers que executam JS (Google) e o canonical do DOM. Impacto real: sinal de SEO dividido em 3 domínios; não muda experiência de uso.

Observação sobre o estado atual da URL da imagem: por `vercel.json:3` (`"rewrites": [{ "source": "/((?!assets/).*)", "destination": "/index.html" }]`), `/og-image.png` não retorna 404 — cai no rewrite e devolve o index.html com 200 text/html. Ou seja, o crawler recebe HTML no lugar de imagem, o que é igualmente inválido; o aceite precisa checar content-type (o aceite proposto já checa).

</details>

### 149. [P2] Icone 'any maskable' no mesmo arquivo e favicon.ico 256x256 declarado como 64x64

- **Onde:** `vite.config.ts:43` · pwa-manifest
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
purpose: "any maskable",
...
src: "/favicon.ico",
            sizes: "64x64",
            type: "image/x-icon",
// favicon.ico: MS Windows icon resource - 1 icon, 256x256 PNG
```

**Problema.** 'any maskable' combinado no mesmo icone e desaconselhado: em Android o mascara circular corta o logo porque nao ha safe zone. O favicon.ico tem 1 unica imagem 256x256, mas o manifest anuncia 64x64; alem disso .ico nao deve ser listado como icone de instalacao.

**Impacto.** Icone do app instalado cortado/desproporcional na tela inicial Android.

**Correção.**

Separar em dois icones: {src:'/pwa-512x512.png', purpose:'any'} e {src:'/pwa-maskable-512x512.png', purpose:'maskable'}; remover o favicon.ico da lista icons (manter so no <link rel=icon>) e gerar um .ico multi-resolucao 16/32/48. Ref: web.dev/articles/maskable-icon.

**Risco da correção.** Nenhum.

**Aceite.** Maskable.app mostra o logo inteiro dentro do circulo; manifest.webmanifest sem o .ico.

### 150. [P2] Screenshots do manifest reutilizam o icone 512 como print 'wide' e 'narrow'

- **Onde:** `vite.config.ts:46` · pwa-manifest
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
screenshots: [
  { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", form_factor: "wide", label: "Task Gifts Dashboard" },
  { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", form_factor: "narrow", label: "Task Gifts Mobile" }
```

**Problema.** Para o 'richer install UI' do Chrome o screenshot 'wide' precisa ser largo (ex.: 1280x720, proporcao entre 1:2.3 e 2.3:1 e ao menos 320px) e 'narrow' vertical; um quadrado 512x512 (alias JPEG) e ignorado ou gera aviso no DevTools, e o label diz 'Dashboard' mas mostra o logo.

**Impacto.** Dialogo de instalacao sem preview real do produto (menos conversao para instalar no desktop/Android); aviso permanente no painel de manifest.

**Correção.**

Capturar 2 screenshots reais: public/screenshots/home-wide-1280x720.png e home-narrow-720x1280.png e apontar sizes/form_factor corretos; ou remover o bloco screenshots ate existirem. Ref: developer.chrome.com/docs/pwa/richer-install-ui.

**Risco da correção.** Nenhum.

**Aceite.** Application > Manifest sem avisos em 'Screenshots' e o dialogo de instalar mostra os prints.

### 151. [P2] Manifest sem id/lang e orientation travada em portrait (quebra tablet/desktop)

- **Onde:** `vite.config.ts:24` · pwa-manifest
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
```

**Problema.** orientation:'portrait' bloqueia rotacao no app instalado: dashboards e ligas em tablet/paisagem (gestores) ficam travados. Falta 'id' (identidade estavel do app; sem ele mudar start_url cria app duplicado) e 'lang':'pt-BR' / 'dir'.

**Impacto.** Gestor com tablet/PC no PWA nao consegue usar paisagem; reinstalacoes duplicadas se start_url mudar.

**Correção.**

Remover orientation (ou usar 'any'), adicionar id: '/', lang: 'pt-BR', dir: 'ltr'. Ref: developer.mozilla.org/en-US/docs/Web/Manifest/id e /orientation.

**Risco da correção.** Nenhum.

**Aceite.** manifest.webmanifest contem id e lang e o app instalado gira em paisagem.

### 152. [P2] Aviso de nova versao inexistente: registerType autoUpdate sem 'virtual:pwa-register'

- **Onde:** `vite.config.ts:15` · pwa-atualizacao
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
VitePWA({
      registerType: "autoUpdate",
// grep 'virtual:pwa-register|useRegisterSW|onNeedRefresh' em src/ = 0 ocorrencias de codigo (so SEO/offline hooks nao relacionados)
```

**Problema.** O SW novo assume o controle em silencio (skipWaiting+clientsClaim) enquanto a aba aberta continua com chunks JS antigos: apos deploy, rotas lazy (89 rotas com lazy()) pedem hashes que o precache novo ja removeu e podem falhar com 'Loading chunk failed' (main.tsx:48-49 ate ignora esse erro no Sentry). Ninguem avisa o usuario para recarregar.

**Impacto.** Apos cada merge em main, colaboradores com a aba aberta veem tela de erro ao navegar para paginas ainda nao carregadas.

**Correção.**

Em main.tsx: import { registerSW } from 'virtual:pwa-register'; const update = registerSW({ onNeedRefresh(){ toast('Nova versao disponivel', { action:{label:'Atualizar', onClick:()=>update(true)} }) } }); trocar registerType para 'prompt'. Ref: vite-pwa-org.netlify.app/guide/prompt-for-update.

**Risco da correção.** Baixo; adicionar tipo 'vite-plugin-pwa/client' ao tsconfig.

**Aceite.** Deploy novo com aba aberta mostra toast de atualizacao e clicar recarrega sem erro de chunk.

### 153. [P2] Prompt de instalacao PWA e barra de rede so existem no mobile; desktop nunca instala nem sabe que esta offline

- **Onde:** `src/App.tsx:197` · pwa-ux
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
function MobileGlobalComponents() {
  const isMobile = useIsMobile();
  ...
  if (!isMobile) return null;
  ...
      <NetworkStatusBar />
      <PWAInstallPrompt />
```

**Problema.** Gestores/RH usam PC e Chrome desktop suporta instalacao PWA e beforeinstallprompt, mas PWAInstallPrompt e NetworkStatusBar so montam em mobile. Em desktop offline nenhuma barra avisa. Tambem PWAInstallPrompt.tsx:27 le localStorage sem try/catch (quebra em modo privado/bloqueado).

**Impacto.** Menor adocao do app instalado no desktop; usuarios desktop sem feedback de conexao.

**Correção.**

Montar NetworkStatusBar fora do guard isMobile (ou em layout global) e permitir PWAInstallPrompt no desktop quando isInstallable; envolver localStorage em try/catch.

**Risco da correção.** Baixo; ajustar layout da barra em desktop.

**Aceite.** No Chrome desktop, apos 20 s aparece o convite de instalar e, ao desligar a rede, aparece a barra offline.

### 154. [P2] Todas as paginas autenticadas saem com robots 'index, follow'; so NotFound/Auth deveriam ser tratadas

- **Onde:** `src/components/SEOHead.tsx:88` · seo-robots
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
updateMeta('robots', noindex ? 'noindex, nofollow' : 'index, follow');
// grep 'noindex' em src/pages = 0 usos; index.html:22: <meta name="robots" content="index, follow" />
// public/robots.txt:13-14: User-agent: *  Allow: /
```

**Problema.** Ninguem passa noindex. Rotas protegidas (/admin, /security, /manager, /shop/admin, /reset-password, /certificates...) declaram-se indexaveis e robots.txt libera tudo; o crawler so enxerga o shell vazio/login, gerando soft-404 e URLs de area interna (reset-password) no indice.

**Impacto.** URLs privadas e telas de login/reset indexadas no Google; ruido e exposicao de rotas administrativas do produto.

**Correção.**

Default de SEOHead noindex=true para tudo exceto uma landing publica (se houver); em robots.txt adicionar Disallow: /admin /security /manager /reset-password /auth e Sitemap. Ref: developers.google.com/search/docs/crawling-indexing/robots-meta-tag.

**Risco da correção.** Baixo; confirmar se alguma rota (ex.: verificacao publica de certificado) deve continuar indexavel.

**Aceite.** curl em robots.txt mostra Disallow das rotas privadas; DOM de /profile tem meta robots 'noindex, nofollow'.

### 155. [P2] robots.txt sem Sitemap e nao existe sitemap.xml; arquivos inexistentes respondem 200 com HTML

- **Onde:** `public/robots.txt:13` · seo-sitemap
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
User-agent: *
Allow: /
// ls public/sitemap* -> No such file
// vercel.json:3: "rewrites": [{ "source": "/((?!assets/).*)", "destination": "/index.html" }]
```

**Problema.** Nao ha linha 'Sitemap:' nem sitemap.xml. Pelo rewrite, /sitemap.xml, /icon-192.png, /manifest.json, /grid.svg, /og-image.png devolvem index.html com status 200 (soft 404): crawlers e o Search Console interpretam como pagina valida, e o SW (public/sw.js:9) 'cacheia' /manifest.json como se existisse. Os blocos Googlebot/Bingbot/Twitterbot sao redundantes com User-agent: *.

**Impacto.** Descoberta de SEO fraca; relatorios de cobertura cheios de soft 404; assets quebrados passam despercebidos em producao.

**Correção.**

Gerar public/sitemap.xml so com rotas publicas e adicionar 'Sitemap: https://<dominio>/sitemap.xml'. No vercel.json restringir o rewrite a rotas sem extensao: "source": "/((?!assets/|.*\\..*).*)" para que arquivos inexistentes retornem 404 real. Remover blocos redundantes.

**Risco da correção.** Medio-baixo: conferir que nenhuma rota do SPA contem ponto (ex.: /trails/1.2).

**Aceite.** curl -sI /sitemap.xml = 200 application/xml; curl -sI /icon-192.png = 404; rotas SPA continuam 200.

### 156. [P2] 404 do SPA responde HTTP 200 e NotFound nao marca noindex nem titulo

- **Onde:** `src/pages/NotFound.tsx:6` · seo-404
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const NotFound = () => {
  const location = useLocation();
  // Log 404 only in development
  ... (sem SEOHead/document.title/meta robots no arquivo)
```

**Problema.** Com o rewrite de vercel.json:3 toda URL inexistente volta 200; NotFound renderiza no cliente sem robots noindex e sem titulo proprio (herda o titulo da ultima pagina). Para crawlers e soft-404.

**Impacto.** Links quebrados (ex.: rota fantasma, notificacoes antigas) sao indexados como paginas validas; aba do navegador mostra titulo errado ao usuario.

**Correção.**

Em NotFound.tsx: <SEOHead title="Pagina nao encontrada" noindex /> e, no vercel.json, adicionar header X-Robots-Tag para respostas de fallback via rota explicita /404 ou usar o regex do achado de sitemap para devolver 404 para caminhos com extensao.

**Risco da correção.** Nenhum.

**Aceite.** Abrir /rota-que-nao-existe mostra titulo 'Pagina nao encontrada | Task Gifts' e meta robots noindex.

### 157. [P2] ThemeInjector sobrescreve o titulo de todas as rotas com o nome da organizacao

- **Onde:** `src/components/theme/ThemeInjector.tsx:32` · seo-titulo
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
    if (org.name) document.title = org.name;
  }, [org]);
```

**Problema.** O efeito roda quando o org carrega (assincrono, depois do SEOHead da pagina) e troca o titulo por 'Nome da Org' puro, apagando 'Loja | Task Gifts'. Outras paginas usam formatos diferentes ('| Gamificacao', '| Campanhas', '| Task Gifts'), entao nao ha convencao.

**Impacto.** Titulo muda sozinho segundos depois do carregamento e perde o nome da tela; atrapalha o historico e leitor de tela.

**Correção.**

Remover a linha 32 (ou guardar o nome da org em um template do SEOHead: `${title} | ${orgName}`) e padronizar o sufixo em uma constante unica em SEOHead.tsx:56-58.

**Risco da correção.** Baixo.

**Aceite.** Navegando para /shop o titulo permanece 'Loja ... | Task Gifts' apos o carregamento da organizacao.

### 158. [P2] vercel.json nao define Cache-Control para sw.js, manifest e icones

- **Onde:** `vercel.json:9` · pwa-cache-http
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
"source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
// (unico bloco de headers; nenhum Cache-Control)
```

**Problema.** Sem regra, o Vercel serve arquivos de public/ com cache padrao (max-age=0, must-revalidate para estaticos nao-hash), o que e ok, mas nao ha garantia explicita para /sw.js (a spec do browser limita a 24h o cache do script) nem Cache-Control imutavel para /assets/* e icones PWA pesados (935 KB). Tambem falta Service-Worker-Allowed se o SW passar a ficar fora da raiz.

**Impacto.** Icones pesados rebaixados a cada visita; risco de SW antigo ser servido de cache intermediario apos deploy.

**Correção.**

Adicionar em headers: {source:'/sw.js', Cache-Control:'no-cache, no-store, must-revalidate'}, {source:'/assets/(.*)', Cache-Control:'public, max-age=31536000, immutable'}, {source:'/(pwa-.*\\.png|favicon.ico)', Cache-Control:'public, max-age=86400'}. Ref: web.dev/articles/service-worker-lifecycle#updates.

**Risco da correção.** Baixo; header de workflow/CI nao e tocado (vercel.json e config de front).

**Aceite.** curl -sI /sw.js mostra no-cache e /assets/<hash>.js mostra immutable.

### 159. [P2] Registrar push-sw.js com scope "/" substitui o service worker do PWA e mata cache/offline

- **Onde:** `src/services/pushSubscriptionService.ts:82` · pwa-service-worker
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
const registration = await navigator.serviceWorker.register(SW_URL, { scope: "/" });
// SW_URL = "/push-sw.js"  (linha 44)
// public/push-sw.js:1: // Dedicated Web Push service worker (messaging only — no app-shell caching).
```

**Problema.** So existe 1 service worker ativo por scope. O vite-plugin-pwa registra o Workbox (precache + runtimeCaching) em "/". Quando o colaborador ativa notificacoes push, o push-sw.js assume o mesmo scope "/" (skipWaiting + clients.claim) e o Workbox deixa de controlar a pagina: sem precache, sem fallback offline, sem cache de fontes/API. Alem disso o proximo registro do plugin tenta trocar de volta, gerando ping-pong de SW.

**Impacto.** Quem aceita push (o publico-alvo do engajamento) perde o comportamento offline/PWA e pode ver tela branca sem rede; quem nao aceita mantem o app shell. Inconsistencia dificil de reproduzir.

**Correção.**

Direção certa (um único SW no scope "/"), mas a correção e o risco estão errados em três pontos:

1. Risco superestimado: `navigator.serviceWorker.getRegistration(url)` recebe URL de **cliente/documento**, não do script. `getRegistration("/push-sw.js")` devolve a registration de scope "/" qualquer que seja o script ativo — as linhas 162, 236, 331, 409 e 452 continuam funcionando sem alteração (e continuam funcionando se SW_URL virar "/sw.js").
2. "Exige reinscrever push de quem já tem subscription" está errado: a `PushSubscription` pertence à ServiceWorkerRegistration (scope "/"), não ao script. Trocar o script preserva endpoint/keys — nenhum backfill em `push_subscriptions` é necessário.
3. Migrar para `strategies: "injectManifest"` + `src/sw.ts` é diff maior do que o problema pede. Fix mínimo, preservando o `workbox{}` já configurado em vite.config.ts:86:
   a. Criar `public/push-handlers.js` com apenas os listeners `push` e `notificationclick` de public/push-sw.js (corrigindo o ícone para `/pwa-192x192.png`, que existe).
   b. Em vite.config.ts, dentro do bloco `workbox`, adicionar `importScripts: ["/push-handlers.js"]` — o SW gerado passa a tratar push sem perder precache/runtimeCaching.
   c. Em src/services/pushSubscriptionService.ts, **parar de registrar um segundo SW**: remover o `register(SW_URL, { scope: "/" })` da linha 82 e usar a registration do plugin — `const registration = await navigator.serviceWorker.ready;` (mantendo `SW_URL` só como argumento de `getRegistration`, ou trocando-o por "/" para ficar explícito).
   d. Apagar public/push-sw.js e também os órfãos public/sw.js e public/sw-push.js — public/sw.js colide com o `sw.js` gerado pelo VitePWA no dist e nenhum deles é referenciado por src/ (grep confirmou zero referências).
Aceite: adicionar ao critério do achado que, após ativar push, uma notificação de teste ainda renderiza título/corpo (não a notificação genérica de background do Chrome).

**Risco da correção.** Mudar o SW exige reinscrever push de quem ja tem subscription no push-sw.js (getRegistration(SW_URL) nas linhas 162/236/331/409/452 deve ser atualizado junto) e testar em Chrome/Safari.

**Aceite.** Em DevTools > Application so aparece 1 SW em scope "/"; apos ativar push, 'navigator.serviceWorker.controller.scriptURL' continua sendo o SW com precache; desligar a rede e recarregar abre o shell; push de teste ainda chega.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (main), com severidade reduzida para P2 e correção ajustada.

Evidência lida:
1. src/services/pushSubscriptionService.ts:44 — `const SW_URL = "/push-sw.js";` e :82 — `const registration = await navigator.serviceWorker.register(SW_URL, { scope: "/" });` (trecho literal, idêntico ao achado).
2. public/push-sw.js:1-3 — `// Dedicated Web Push service worker (messaging only — no app-shell caching).` + `self.addEventListener("install", () => self.skipWaiting());` + `activate → event.waitUntil(self.clients.claim())`. Não há listener `fetch` no arquivo: quem é controlado por ele fica sem cache/offline.
3. vite.config.ts:14-15 — `VitePWA({ registerType: "autoUpdate",` e vite.config.ts:86-148 — bloco `workbox:` com `globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"]` e `runtimeCaching` (fontes Google/gstatic, REST do Supabase, imagens). Não existe `injectRegister`, `strategies`, `srcDir` nem `filename` no arquivo (grep só retornou `workbox` na linha 86) e não existe nenhum import de `virtual:pwa-register` em src/ nem tag de SW em index.html (grep de "registerSW|pwa-register|serviceWorker.register" só achou as linhas do pushSubscriptionService). Logo o plugin fica no `injectRegister: "auto"` e injeta o registro de `/sw.js` com scope `/` no build — ou seja, há de fato dois scripts disputando o mesmo scope `/`, e `register()` com outro scriptURL no mesmo scope troca o worker da registration (push-sw.js assume de imediato por skipWaiting+clients.claim).
4. Caminho é alcançável em produção: src/pages/Profile.tsx:17 e :235 renderizam `<PushNotificationToggle />`, que usa o serviço.

Não achei nenhum guard que neutralize: `isSupported()` (linha 61) só barra preview/iframe; não há teste cobrindo registro de SW (grep por "register" em src/test/pushFlow.simulation.test.ts: zero ocorrências).

Por que P2 e não P1:
- Auto-cura: no próximo carregamento o registerSW injetado re-registra `/sw.js` e o Workbox volta a controlar — a perda de offline é intermitente, não permanente, e não há perda de dado.
- Dependência não verificada: `subscribe()` só chega à linha 82 se `getPublicKey()` retornar chave, e isso passa por `invokeEdgeSafe("push-public-key")`, que é curto-circuitado por `isFunctionDeployed` (src/lib/requestId.ts:131) — a allowlist só tem piso `VERIFIED_DEPLOYED = ["passkey-auth"]` (src/lib/edgeAvailability.ts:38). `push-public-key` aparece em .env.example:28, mas **NÃO VERIFICADO** se está na env real do Vercel; se não estiver, o bug nem dispara em produção.

Detalhe novo que reforça o lado oposto (o achado subestimou isto): o SW gerado pelo generateSW não tem handler `push`; quando o Workbox retoma o scope, o push chega numa registration sem listener e o Chrome cai na notificação genérica de background — ou seja, o ping-pong degrada também a própria notificação, não só o offline.

Erro adjacente observado: public/push-sw.js:16-17 usa `icon: "/icon-192.png"` e `badge: "/icon-192.png"`, e `ls public/` não tem esse arquivo (só pwa-192x192.png) — ícone quebrado na notificação.

</details>

### 160. [P3] Remover os 3 service workers soltos em public/ (sw.js, sw-push.js, push-sw.js) ou unificar

- **Onde:** `public/sw.js:1` · pwa-service-worker
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
// Task Gifts Service Worker - Push Notifications & Offline Support
const CACHE_NAME = 'task-gifts-v1';
...
// public/sw-push.js:2: const CACHE_NAME = 'gamification-push-v1';  (nenhuma referencia em src/)
```

**Problema.** public/sw.js usa o mesmo nome (sw.js) que o vite-plugin-pwa gera por padrao; no build o arquivo gerado e escrito sobre a copia de public/ (inferencia a confirmar no dist, NAO verificado), entao todo o codigo de push/sync/periodicsync desse arquivo e codigo morto. public/sw-push.js nao e registrado por ninguem (grep em src: 0 ocorrencias). Tres SWs com 3 CACHE_NAME diferentes e 3 conjuntos de handlers push divergentes (sw.js mapeia type->rota; push-sw.js usa payload.url) confundem quem mantem e podem ser publicados por engano.

**Impacto.** Mudancas nos handlers de notificacao 'nao fazem efeito' em producao; risco de regressao quando alguem editar o arquivo errado.

**Correção.**

Apagar `public/sw.js` e `public/sw-push.js`. Nada em `src/`, `tests/`, `index.html` ou `vercel.json` aponta para eles, e `public/sw.js` já é sobrescrito no build.

NÃO migrar a lógica `switch (notificationData.type)` de `public/sw.js:112-137`: ela é obsoleta. O contrato vigente manda `url` (`supabase/functions/_shared/contracts/send-campaign-push.ts:20`, `push-device-revoked.ts:8`) e `public/push-sw.js:27` já resolve o destino por `event.notification.data?.url`.

NÃO usar `workbox: { filename: ... }` — `filename` é opção de topo do `VitePWA` (default `"sw.js"`, `node_modules/vite-plugin-pwa/dist/index.js:801`), e passá-la dentro de `workbox` quebra o workbox-build. Renomear é desnecessário: removido `public/sw.js`, a colisão deixa de existir e `vite.config.ts` não muda.

Aceite (sem depender de build): `ls public/*.js` lista apenas `push-sw.js`; `grep -rn "sw-push\|/sw\.js" src tests index.html vercel.json` retorna 0. Opcional: atualizar `docs/estado/06-integracoes.md:38,223` e `docs/estado/09-validacao-e-errata.md:226-228`, que descrevem os 3 SWs.

Pode ir em PR isolada (risco baixo, diff = 2 deleções); a decisão do SW único é independente.

**Risco da correção.** Baixo se feito junto com o achado do SW unico; isolado, apagar sw.js pode quebrar quem apontar para ele (nada em src/ aponta).

**Aceite.** ls public/*.js nao lista SWs duplicados; build gera 1 sw.js e 'grep -rn "sw-push\|push-sw" src public' retorna so a referencia vigente.

<details><summary>Veredito da verificação</summary>

Fatos confirmados, e a parte que o achado marcava "NÃO VERIFICADO" eu verifiquei — mas a severidade está inflada e a correção tem dois erros.

CONFIRMADO (lido agora):
1. `/home/user/Task_Gifts_V2/public/sw.js:1-2` é literalmente `// Task Gifts Service Worker - Push Notifications & Offline Support` / `const CACHE_NAME = 'task-gifts-v1';`. `/home/user/Task_Gifts_V2/public/sw-push.js:2`: `const CACHE_NAME = 'gamification-push-v1';`. Os 3 arquivos existem (`ls public/`: `push-sw.js` 1213 B, `sw-push.js` 2597 B, `sw.js` 8588 B).
2. Colisão de nome: não é mais inferência. `node_modules/vite-plugin-pwa/dist/index.js:801` → `filename = "sw.js"` é o default, e a geração roda em `closeBundle` (`dist/index.js:416`), depois da cópia de `public/` pelo Vite. Logo o `dist/sw.js` gerado sobrescreve a cópia de `public/sw.js` → todo o conteúdo de `public/sw.js` é código morto.
3. Órfãos: única referência a service worker em `src/` é `src/services/pushSubscriptionService.ts:44` (`const SW_URL = "/push-sw.js";`) e `:82` (`navigator.serviceWorker.register(SW_URL, { scope: "/" })`). `grep -rn "/sw\.js|sw-push\.js" src tests scripts index.html vercel.json` → 0 ocorrências (só `docs/estado/06-integracoes.md:38` e `docs/estado/09-validacao-e-errata.md:226-228`, que já documentam isso).

SEVERIDADE INFLADA: nada quebra hoje. O push funciona por `push-sw.js`; o cache offline funciona pelo `sw.js` gerado. O "impacto" descrito ("mudanças nos handlers não fazem efeito em produção") é condicional — só se alguém editar o arquivo errado. São ~11 KB de arquivo morto + risco de confusão: P3, não P1.

CORREÇÃO ERRADA em dois pontos:
a) `workbox: { filename: 'workbox-sw.js' }` é inválido — `filename` é opção de topo do `VitePWA`, não de `workbox` (o objeto `workbox` é repassado ao workbox-build, que rejeita chave desconhecida). E renomear é desnecessário: sem `public/sw.js` não há colisão.
b) "mover a lógica de rota por type para ele" migraria lógica obsoleta. `public/sw.js:112-137` usa `switch (notificationData.type)` (`achievement`→`/achievements`, `kudos`→`/profile`, …), mas o contrato vigente de push manda `url`: `supabase/functions/_shared/contracts/send-campaign-push.ts:20` (`url: destinoUrl().optional()`) e `push-device-revoked.ts:8` (idem) — exatamente o que `public/push-sw.js:27` já consome (`const target = event.notification.data?.url ?? "/";`). Migrar o mapeamento por `type` reintroduziria código que nenhum emissor alimenta.

NOTA (achado separado, não relatado aqui): há de fato dois SWs disputando o escopo "/" — `injectRegister` resolve para `"script"` porque nada em `src/` importa `virtual:pwa-register` (`dist/index.js:253-254`), então o `registerSW.js` injetado registra `/sw.js`, e `pushSubscriptionService.ts:82` registra `/push-sw.js` no mesmo escopo. Esse é o item com impacto real; esta limpeza não depende dele.

</details>

---

## Fase 11 — Arquitetura e manutenibilidade

### 161. [P2] Corrigir 16 invalidações de queryKey ["profile"] que não casam com nenhuma query

- **Onde:** `src/hooks/useBingo.ts:37` · bug/cache
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
// src/hooks/useProfiles.ts:8
export const profileKeys = { all: ["profiles"] as const, ... detail: (id) => [...details(), id] }
// src/hooks/useBingo.ts:37
void queryClient.invalidateQueries({ queryKey: ["profile"] });
```

**Problema.** As queries de perfil usam o prefixo plural ["profiles", ...] (useProfile, useCurrentProfile, leaderboard). 16 mutations invalidam o singular ["profile"], que não tem nenhuma query registrada (grep por useQuery com ["profile"] = 0 ocorrências): useSeasonalEvents:109, useSequenceGame:51, useTradingCards:98, useBingo:37, useOnboarding:74, useBoardTrail:36 e 84, useTournaments:35, useScratchCards:26, useDailyWager:40, useAuctions:62, usePredictionMarkets:76, useMemoryGame:76, useAutoChallenges:47, useLightningQuiz:39, useDepartmentWars:108.

**Impacto.** Após ganhar XP/moedas em Bingo, Raspadinha, Leilão, Quiz etc. o saldo no topo, na Loja e no perfil só atualiza depois do staleTime global de 5 min: o usuário vê saldo antigo e pode achar que não ganhou ou tentar comprar com saldo errado.

**Correção.**

Trocar nas 16 linhas o literal `["profile"]` por `["profiles"]` — e nada além disso.

Por que não `profileKeys.all` nem `useInvalidateProfile()`: `src/hooks/useProfiles.ts:1-5` importa `useSoundEffects` e `@/contexts/AchievementNotificationContext`, que por sua vez importa o componente `AchievementContainer` (`AchievementNotificationContext.tsx:2`: `import { AchievementContainer } from "@/components/AchievementSystem";`). Importar `profileKeys` nos 16 hooks de jogo arrasta esse módulo de UI para cada um deles sem necessidade. O literal `["profiles"]` já é a convenção estabelecida do repo nos 9 hooks que acertaram (useShop.ts:61, useAchievements.ts:36, useAvatar.ts:69, useQuests.ts:220, useAttendance.ts:66, useCombo.ts:80, usePositions.ts:182/218, useLuckyWheel.ts:77, useBehavioralBadges.ts:29) e produz o diff mínimo: 16 linhas, 1 caractere cada.

Cortar da correção original: a regra ESLint `no-restricted-syntax` e o novo hook `useInvalidateProfile()` são churn fora do escopo (AGENTS.md: "diff mínimo, zero churn"). Se quiser blindar contra reincidência, o caminho barato é um único teste em `src/hooks/__tests__/` que falhe se `grep` por `queryKey: ["profile"]` voltar a aparecer — não uma regra nova de lint.

Aceite: `grep -rn 'queryKey: \["profile"\]' src` retorna 0 (hoje retorna 16); `grep -rn 'queryKey: \["profiles"\]' src` passa de 11 para 27 ocorrências. `npx vitest run` nos hooks tocados + `bun run typecheck`.

**Risco da correção.** Baixo; invalidar o prefixo inteiro dispara refetch de leaderboard/listas, aceitável.

**Aceite.** `grep -rn 'queryKey: \["profile"\]' src` retorna 0; teste vitest de um hook (ex.: useBingo) verifica que invalidateQueries é chamado com profileKeys.all.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc). Verificado item por item:

1) O trecho existe literalmente. `src/hooks/useBingo.ts:37`: `void queryClient.invalidateQueries({ queryKey: ["profile"] });` (dentro de `useSyncBingoCard`, logo após `invalidateQueries({ queryKey: bingoKeys.all })`).

2) A chave plural é a real. `src/hooks/useProfiles.ts:7-8`: `export const profileKeys = { all: ["profiles"] as const, ...`; todas as queries de perfil derivam dela — `profileKeys.current()` (`useProfiles.ts:41`, = `["profiles","current"]`), `profileKeys.detail(id)` (:31), `profileKeys.lists()` (:49), `profileKeys.leaderboard(limit)` (:56).

3) Nenhuma query registrada no singular: `grep -rn 'queryKey:' src | grep -i profile` → 0 `useQuery` com `["profile"...]`; as 16 ocorrências do singular são TODAS `invalidateQueries`. Contagem confirmada = 16, exatamente nos arquivos:linhas do achado (useSeasonalEvents:109, useSequenceGame:51, useTradingCards:98, useBingo:37, useOnboarding:74, useBoardTrail:36 e 84, useTournaments:35, useScratchCards:26, useDailyWager:40, useAuctions:62, usePredictionMarkets:76, useMemoryGame:76, useAutoChallenges:47, useLightningQuiz:39, useDepartmentWars:108).

4) A inconsistência é interna ao repo (prova de que o singular é erro de digitação, não convenção): 9 outros hooks usam o plural correto — `useShop.ts:61`, `useAchievements.ts:36` e `:66`, `useAvatar.ts:69`, `useQuests.ts:220`, `useAttendance.ts:66`, `useCombo.ts:80`, `usePositions.ts:182` e `:218`, `useLuckyWheel.ts:77`, `useBehavioralBadges.ts:29` — todos `invalidateQueries({ queryKey: ["profiles"] })`.

5) Não há mitigação em nenhum outro lugar. `src/components/Providers.tsx:18-26`: `staleTime: 1000*60*5`, `gcTime: 1000*60*30`, `refetchOnWindowFocus: false` — sem refetch oportunista. Não existe canal realtime na tabela `profiles` (`grep '\.channel('` → kudos, notificações, duelos, ligas, feed, department-wars etc., nenhum de profiles). Nos 16 hooks, a única invalidação de perfil é a morta (ex.: `useScratchCards.ts:25-26`, `useLightningQuiz.ts:38-39`, `useTournaments.ts:34-35` só invalidam a própria key do jogo + o singular). Nenhum teste cobre isso (`grep -rln invalidateQueries src --include=*.test.*` → vazio) e não há `no-restricted-syntax` no eslint.config.

6) O caminho de impacto é real: o saldo do topo/sidebar lê `useCurrentProfile()` → `profileKeys.current()`, em `src/components/sidebar/SidebarUserStats.tsx:14` com `const coins = profile?.coins || 0;` e `const xp = profile?.xp || 0;` (:21-23); também `RewardsShop.tsx:52`, `StatsGrid.tsx:242`, `MobileDrawer.tsx:67`, `PersonalStats.tsx:84`. Invalidar o prefixo `["profiles"]` atinge todas; `["profile"]` não atinge nenhuma.

RESSALVA (parte do "impacto" está inflada): "pode tentar comprar com saldo errado" não procede. `src/services/shopService.ts:149-154` desconta via RPC SECURITY DEFINER com saldo validado no banco (`// Deduct coins atomically via RPC (SECURITY DEFINER) — saldo validado no banco` / `.rpc("spend_coins", { p_user_id, p_amount: totalCost })`), e o cache velho é sempre o saldo MENOR (anterior ao ganho) — o usuário é subinformado, nunca gasta mais do que tem. O dano real é só visual: saldo/XP congelados por até 5 min depois de ganhar em 16 features.

</details>

### 162. [P2] Unificar a fórmula de nível/XP (hoje 3 no front e 1 no banco)

- **Onde:** `src/pages/Profile.tsx:99` · consistência de regra de negócio
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
// Profile.tsx:99
const xpForNextLevel = (level: number) => level * 500 + 500;
// MobileDrawer.tsx:79
const xpForLevel = (lvl: number) => Math.floor(100 * Math.pow(1.5, lvl - 1));
// manager/ManagerComponents.tsx:113
export const calculateXpToNext = (level: number): number => level * 500 + 500;
// migrations/20261230000000...sql:287
level = GREATEST(pr.level, floor((pr.xp + v_amount) / 1000) + 1)
```

**Problema.** O mesmo usuário vê barras de progresso diferentes: Perfil e ManagerDashboard usam (level*500+500) com módulo; MobileDrawer e SidebarUserStats:37 usam 100*1.5^(lvl-1) (esta última com caso lvl<=1 → 0, a do drawer sem); o banco sobe de nível a cada 1000 XP. Nenhuma das três UIs bate com a regra real que define `level`.

**Impacto.** Progresso exibido contradiz o nível real (ex.: XP 1500 → banco nível 2, Perfil mostra 1500 % 1000 = 500/1000, sidebar mostra outro percentual). Gera ticket de suporte e desconfiança no ranking.

**Correção.**

Criar `src/lib/levelProgress.ts` com UMA função pura que mantém `profile.level` (coluna do banco) como verdade e só deriva o progresso DENTRO do nível, espelhando o passo de 1000 XP das RPCs:

export const XP_PER_LEVEL = 1000;
export function xpProgress(xp: number, level: number) {
  const floorXp = (Math.max(1, level) - 1) * XP_PER_LEVEL;
  const into = Math.min(XP_PER_LEVEL, Math.max(0, xp - floorXp));
  return { xpIntoLevel: into, xpForNext: XP_PER_LEVEL, percent: (into / XP_PER_LEVEL) * 100 };
}

Por que assim e não `levelFromXp(xp)`: o banco faz `level = GREATEST(level, floor((xp + v)/1000) + 1)` (migrations/20261230000000_economia_valor_no_servidor.sql:287) e o XP pode cair (`xp = GREATEST(0, xp - p_xp_deducted)` em migrations/20251223002456...:187); recalcular o nível no front mostraria nível menor que o real. O clamp em [0, 1000] cobre exatamente esse caso (XP abaixo do piso do nível → 0%, acima → 100%).

Substituir:
- src/pages/Profile.tsx:99-101 (apagar `xpForNextLevel` local; usar `xpIntoLevel`/`xpForNext` em Profile.tsx:199-200).
- src/components/MobileDrawer.tsx:78-88 (o useMemo inteiro).
- src/components/sidebar/SidebarUserStats.tsx:36-49 (o useMemo inteiro).
- src/components/manager/ManagerComponents.tsx:113 + o campo `xpToNext` em :14 e em ManagerDashboard.tsx:67: APAGAR em vez de migrar — o valor nunca é renderizado (código morto). Se o dono quiser mostrar XP para o próximo no Manager, usar a mesma `xpProgress`.

Teste vitest novo (ex. `src/lib/levelProgress.test.ts`) com as amostras que casam com o SQL: (xp 0, level 1) → 0/1000, 0%; (xp 1500, level 2) → 500/1000, 50%; (xp 999, level 1) → 999/1000; (xp 1000, level 2) → 0/1000; e o caso de penalidade (xp 500, level 3) → 0/1000, 0% sem NaN nem negativo.

Aceite ajustado: `grep -rn "level \* 500\|Math.pow(1.5" src/` retorna 0; os 3 lugares que renderizam barra de XP (Profile.tsx:200, MobileDrawer.tsx:169, SidebarUserStats.tsx:147) importam de `@/lib/levelProgress`; `npx vitest run src/lib/levelProgress.test.ts` verde.

Decisão de negócio que fica para o dono (não presumir): 1000 XP por nível é a regra oficial? Hoje é a única que realmente define `level` no banco, então é a única defensável — mas confirmar antes de mergear, porque a barra muda de valor para todo mundo.

**Risco da correção.** Barras mudam de valor para todos; avisar o dono. Decisão de negócio: qual fórmula é a oficial.

**Aceite.** grep por `level * 500` e `Math.pow(1.5` em src retorna 0; um teste compara levelFromXp com amostras do SQL; Perfil, Sidebar, Drawer e Manager mostram o mesmo percentual para o mesmo usuário.

<details><summary>Veredito da verificação</summary>

Nota ao dono: eu sou o subagente revisor desta etapa, em modo somente-leitura — NÃO criei nem commitei nada neste repositório (nenhum plano, nenhum arquivo, nenhuma branch). Só li código no commit 6bde6fc.

ACHADO CONFIRMADO no núcleo, com 3 correções de fato e severidade reduzida para P2.

Confirmado (lido agora em 6bde6fc):
1. src/pages/Profile.tsx:99-101 — literal: `const xpForNextLevel = (level: number) => level * 500 + 500;` / `const currentLevelXP = profile ? profile.xp % xpForNextLevel(profile.level) : 0;` / `const xpProgress = profile ? (currentLevelXP / xpForNextLevel(profile.level)) * 100 : 0;`. Exibido em Profile.tsx:199-200 ("Nível X" + `{currentLevelXP} / {xpForNextLevel(...)} XP` + barra).
2. src/components/MobileDrawer.tsx:79-88 — `const xpForLevel = (lvl: number) => Math.floor(100 * Math.pow(1.5, lvl - 1));` ... `inCurrent = xp - xpForCurrentLevel`, `xpProgress: neededForNext > 0 ? Math.min(100, (inCurrent / neededForNext) * 100) : 0`. Sem guarda de piso: no nível 1 com xp=0, xpForLevel(1)=100 → inCurrent=-100, needed=50 → xpProgress = -200, e MobileDrawer.tsx:169 usa `animate={{ width: `${xpProgress}%` }}` → largura negativa. Bug concreto de render, não só divergência.
3. src/components/sidebar/SidebarUserStats.tsx:37-48 — mesma potência 1.5, mas com `if (lvl <= 1) return 0;` e `Math.max(0, inCurrent)`. Terceira fórmula efetiva.
4. Banco: 12 migrations com a MESMA regra, ex. supabase/migrations/20261230000000_economia_valor_no_servidor.sql:287 `level = GREATEST(pr.level, floor((pr.xp + v_amount) / 1000) + 1)` (também em 20261218000000_profiles_economia_rpcs.sql:44, 20260727230544...:496, 20260806232000_bingo_rpcs_only.sql:296 e mais 8). Nenhuma das UIs usa 1000.
5. Não existe helper compartilhado: `grep -rn "levelFromXp|xp_into_level|xpToNext"` em src/ não acha nada além das cópias; `ls src/lib/` não tem nada de nível/XP.

Divergência real, com números que eu recalculei: xp=1500, level=2 (banco). Profile → xpForNextLevel(2)=1500, 1500 % 1500 = 0 → "0 / 1500 XP", barra 0%. SidebarUserStats → xpForLevel(2)=150, xpForLevel(3)=225, inCurrent=1350, needed=75 → barra travada em 100%. Mesmo usuário, mesma tela aberta: 0% no Perfil e 100% na sidebar.

REFUTADO EM 3 PONTOS do achado:
a) O exemplo do campo "impacto" está errado em aritmética: "Perfil mostra 1500 % 1000 = 500/1000" — Profile não usa 1000; com level=2 o divisor é 1500 e o resultado é 0/1500. O problema existe, o número citado não.
b) "ManagerDashboard usa (level*500+500) com módulo" está errado: `calculateXpToNext` (ManagerComponents.tsx:113) é calculado em ManagerDashboard.tsx:67 e guardado no tipo `TeamMember` (ManagerComponents.tsx:14), mas NUNCA é renderizado — a única barra de TeamMemberRow é `const progressPercent = (member.questsCompleted / member.questsTotal) * 100;` (ManagerComponents.tsx:41). Ou seja: são 3 barras divergentes (Perfil, Drawer, Sidebar) + 1 código morto no Manager, não 4 UIs divergentes.
c) A correção proposta está tecnicamente errada: `levelFromXp(xp) = floor(xp/1000)+1` vai contradizer a coluna `level`, porque o banco usa `GREATEST(level, ...)` (nível nunca cai) enquanto o XP CAI em várias RPCs — ex. supabase/migrations/20251223002456...:187 `xp = GREATEST(0, xp - p_xp_deducted),` e supabase/migrations/20251223004907...:295 `xp = GREATEST(0, xp + v_xp_earned - v_xp_penalty),`. Com penalidade, o front recalculado mostraria nível MENOR que o nível real do ranking — trocaria o bug de barra por bug de nível.

Severidade: P1 inflado. É inconsistência de exibição (barra/rótulo de progresso), sem perda de dado, sem impacto em XP/coins/ranking reais, sem segurança. O único defeito funcional é a largura negativa do MobileDrawer no nível 1. P2.

</details>

### 163. [P2] Usar useCurrentProfile na página de Perfil em vez de fetch manual com useState

- **Onde:** `src/pages/Profile.tsx:81` · hook misturando fetch e UI / duplicação
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const fetchProfile = async () => {
  ...
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_SAFE_COLUMNS)
    .eq("id", user.id)
// ...
setProfile({ ...profile, display_name: trimmed });  // linha 118
```

**Problema.** O perfil é lido e gravado por supabase direto na página, guardado em useState local e atualizado com setProfile. O cache do React Query (useCurrentProfile/useProfile, usado por Sidebar, StatsGrid, Shop) não é invalidado ao renomear: o novo nome só aparece no resto do app depois de recarregar. Também duplica a fórmula de nível (achado de fórmulas).

**Impacto.** Usuário troca o nome e continua vendo o antigo no menu lateral e nos rankings até dar F5.

**Correção.**

Usar `useCurrentProfile()` para leitura e criar `useUpdateDisplayName()` em useProfiles.ts (profilesService.updateDisplayName) com `onSuccess: invalidateQueries({ queryKey: profileKeys.all })`. Remover useEffect/useState/fetchProfile da página.

**Risco da correção.** Baixo.

**Aceite.** Renomear em /profile atualiza imediatamente o nome na sidebar sem reload; Profile.tsx não importa mais @/integrations/supabase/client.

### 164. [P2] Apagar ou ligar 11 componentes que ninguém importa

- **Onde:** `src/components/dashboard/DashboardTabs.tsx:33` · código morto
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
export const DashboardTabs = memo(function DashboardTabs({ ... })  // 0 importadores em src
```

**Problema.** Script de importadores (por nome de arquivo) achou sem nenhum import: components/dashboard/DashboardTabs.tsx (163 linhas), admin/permissions/PermissionModuleAccordion.tsx, admin/telemetry/TelemetryTable.tsx, admin/metrics/AdminMetricsCharts.tsx, social/FeedFilters.tsx, social/FeedStatsBar.tsx, weekly/WeeklyMetricCards.tsx, MobilePullToRefresh.tsx, copilot/CopilotAlertCard.tsx, analytics/AnalyticsBottomSection.tsx e social/ActivityItem.tsx (só usado por outros mortos). ~1.100 linhas. O SocialFeed (460 linhas) reimplementa filtros e stats inline em vez de usar FeedFilters/FeedStatsBar.

**Impacto.** Manutenção em cima de código que não roda; devs corrigem o arquivo errado achando que afeta o feed.

**Correção.**

Confirmar com `graphify query` e `git grep` e deletar os 11 arquivos (e histórias/testes órfãos) numa PR `chore`. Para SocialFeed, decidir: extrair FeedFilters/FeedStatsBar de lá (reduz a página) ou apagar os componentes.

**Risco da correção.** Baixo; checar import dinâmico por string e Storybook antes de apagar.

**Aceite.** `bun run typecheck` e `bun run build` passam sem os arquivos; script de órfãos retorna 0 componentes.

### 165. [P2] Colocar o seletor de idioma para valer ou removê-lo (i18n de 944 linhas sem consumidor)

- **Onde:** `src/hooks/useI18n.ts:152` · feature inalcançável
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
export function useI18nContext(): I18nContextValue {  // 0 chamadas em src
// sidebar/SidebarFooter.tsx:26
<LanguageSelector compact={false} className="w-full" />
```

**Problema.** A sidebar exibe o seletor pt-BR/en-US/es-ES, que grava o locale em localStorage, mas nenhum componente consome `useI18nContext` nem `translations` (grep: só LanguageSelector e Providers usam useI18n; não há `t(...)` em tsx). Todo o texto continua hardcoded em português; trocar idioma não muda nada. O dicionário (src/i18n/translations.ts, 944 linhas, 3 locales) é incluído no bundle principal via Providers.

**Impacto.** Usuário escolhe 'English' e nada muda: parece bug; ~944 linhas de dicionário pesam no bundle inicial sem retorno.

**Correção.**

Opção A (recomendada se o produto é só PT-BR): remover LanguageSelector do SidebarFooter, I18nBridge do Providers.tsx e o dicionário. Opção B: adotar de fato (useI18nContext nas telas principais) com import dinâmico por locale (`import(`./locales/${locale}.ts`)`) para não carregar 3 idiomas.

**Risco da correção.** Decisão de produto (dono): o produto precisa de multi-idioma?

**Aceite.** Ou o seletor some, ou trocar para en-US muda os rótulos de ao menos Sidebar/Dashboard/Loja; bundle inicial sem os 3 dicionários.

### 166. [P2] Revisar o guard de /reset-password que redireciona usuário já autenticado

- **Onde:** `src/App.tsx:226` · bug provável/guard duplicado
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
<Route path="/reset-password" element={user ? <Navigate to="/" replace /> : <PageTransition><ResetPassword /></PageTransition>} />
// ResetPassword.tsx:41  // Only redirect if authenticated AND not in a recovery session
```

**Problema.** O link de recuperação do Supabase cria uma sessão (PASSWORD_RECOVERY) — `user` fica truthy em segundos. O App.tsx redireciona para '/' antes/independente de a própria página decidir (ResetPassword.tsx:41-50 tem lógica própria para NÃO redirecionar em recuperação), então há dois guards contraditórios; o de App.tsx não consulta `loading` nem o evento de recuperação. NÃO VERIFICADO em navegador real: depende da ordem em que a sessão chega vs. o render da rota.

**Impacto.** Se o redirect vencer, quem clica 'esqueci a senha' cai no dashboard logado sem ter trocado a senha.

**Correção.**

Remover o ternário em /reset-password (deixar só `<ResetPassword />`) e manter a decisão dentro da página, que já trata isRecovery. Validar com teste Playwright: abrir `/reset-password#access_token=...&type=recovery` com sessão simulada e esperar o formulário de nova senha. O mesmo ternário em /forgot-password pode ficar.

**Risco da correção.** Usuário logado normal acessando /reset-password verá a página (já tratada por ResetPassword.tsx:46).

**Aceite.** Teste e2e do fluxo de recuperação chega ao formulário de nova senha e consegue salvar.

---

## Fase 12 — Testes, CI e qualidade

### 167. [P2] Corrigir o gate de bun audit que nunca reprova

- **Onde:** `.github/workflows/ci.yml:38` · ci
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
bun audit --audit-level=high 2>&1 | tee /tmp/audit_out.txt || true
if grep -qE '^(critical|high)' /tmp/audit_out.txt 2>/dev/null; then
```

**Problema.** Rodei 'bun audit --audit-level=high' e a saída é ' high: ws: Memory exhaustion DoS ...' (linha indentada) mais '1 vulnerability (1 high)'. O regex '^(critical|high)' ancora no início da linha e nunca casa; com '|| true' o passo fica sempre verde. Hoje existe 1 high (ws via storybook/md-to-pdf, só dev) e o CI passa sem avisar.

**Impacto.** Um CVE high/critical de runtime entraria em produção sem bloquear PR, apesar de o passo se anunciar como bloqueante.

**Correção.**

Em `.github/workflows/ci.yml:33-45`, substituir o bloco inteiro do passo por um comando único que confia no exit code (comprovado: `--audit-level` afeta o exit code e `--production` zera o ruído de devDep):

```yaml
      - name: Security Audit
        # Falha em vulnerabilidade high/critical de RUNTIME (--production exclui
        # devDeps como storybook/md-to-pdf). O exit code do bun audit respeita
        # --audit-level; sem `|| true` e sem grep, que nunca casava (linhas vêm
        # indentadas: "  high: ...").
        run: bun audit --audit-level=high --production
```

Não usar grep nem `|| true`. Não adicionar override de `ws` no package.json: com `--production` o `ws` (só devDep) sai do escopo e o passo já fica verde hoje.

Aceite verificável sem simular CVE: `bun audit --audit-level=high` → exit 1 (ws dev); `bun audit --audit-level=high --production` → exit 0. Se amanhã uma dep de runtime tiver high, o passo falha pelo próprio exit code.

Observação para o PR: o comentário atual do passo cita `--omit=dev quando suportado` e `RELATORIO_CI.md §4` — a flag já é suportada na bun 1.4.4 (`--omit=dev` e `--production`), então o comentário deve ser atualizado junto, senão fica mentindo.

**Risco da correção.** Pode ficar vermelho de imediato por causa do ws de dev; usar --prod ou override resolve.

**Aceite.** Com uma dependência de runtime vulnerável simulada o passo falha; sem ela passa; com o ws de dev o resultado é decidido por --prod.

<details><summary>Veredito da verificação</summary>

CONFIRMADO, com duas correções ao achado.

1) Trecho existe, literal, em `/home/user/Task_Gifts_V2/.github/workflows/ci.yml:33-45` (lido agora):
```
      - name: Security Audit
        run: |
          bun audit --audit-level=high 2>&1 | tee /tmp/audit_out.txt || true
          if grep -qE '^(critical|high)' /tmp/audit_out.txt 2>/dev/null; then
```

2) O gate realmente nunca reprova. Rodei `bun audit --audit-level=high` (bun 1.4.4) e conferi com `cat -A`: a única linha de severidade é indentada — `  high: ws: Memory exhaustion DoS via unbounded automatic pong responses (>=8.0.0 <8.23.0) - .../GHSA-37g9-w4hg-h9qr$` — e o resumo é `1 vulnerability (1 high)$`. Nenhuma linha começa com `critical`/`high`, então `grep -qE '^(critical|high)'` nunca casa. O `bun audit` em si saiu com código 1 (`EXIT=1` via PIPESTATUS), mas o `|| true` descarta, e o `if` é a única coisa que poderia falhar o passo. Resultado: passo sempre verde, apesar do nome "Security Audit" e do `continue-on-error: false`.

3) Não há tratamento em outro lugar: `.github/dependabot.yml` só tem `updates:` (bun semanal + github-actions), sem `security-updates`, e alerta do Dependabot não bloqueia PR. O `quality` é o único check obrigatório (AGENTS.md), logo nenhum outro passo cobre CVE de runtime.

4) Severidade inflada: P1 → P2. Hoje não existe vulnerabilidade de runtime (ver abaixo), nada está quebrado em produção e nenhum usuário é afetado; é guarda morta/risco latente, fix de 2 linhas.

5) `risco_da_correcao` do achado está errado: a correção NÃO fica vermelha. Rodei `bun audit --audit-level=high --production` → `No vulnerabilities found (checked 359 packages)`, `EXIT=0`. O `ws` é só de devDep (`storybook > ws`, `md-to-pdf > puppeteer > puppeteer-core > ws`) e sai do escopo com `--production`. Logo o override de `ws` no package.json é desnecessário.

6) Confirmei também que o exit code respeita o nível (ponto que o achado deixava em dúvida): `--audit-level=critical` → `EXIT=0` ("3 below --audit-level=critical"); `--audit-level=high` → `EXIT=1`. E `bun audit --help` na 1.4.4 lista `-p, --production  Skip packages that are only needed by devDependencies (alias: --prod)`, então a flag existe.

</details>

### 168. [P2] Definir coverage.include para o threshold medir o código todo

- **Onde:** `vitest.config.ts:31` · testes
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
coverage: {
  provider: "v8",
  ...
  thresholds: {
    statements: 30,
    branches: 25,
```

**Problema.** Não há 'include' em coverage (grep de 'include' só acha o include dos testes, linha 11). Sem ele, o v8 do Vitest 5 só reporta arquivos importados por algum teste, então 87 páginas, 131 hooks e 62 de 99 services nunca entram no denominador. O 30% passa sobre o subconjunto já testado (não medi o valor real).

**Impacto.** O gate de cobertura dá falsa segurança: pode subir ou ficar verde enquanto telas inteiras seguem sem teste.

**Correção.**

Severidade baixada de P1 para P2: é gate de qualidade, não defeito em produção — nenhum usuário é afetado, nenhuma rota quebra, nenhum dado vaza. O efeito é só "o CI não avisa o que devia". P1 fica para o que quebra ou expõe o produto.

Correção ajustada (a original está certa no essencial, mas tem duas imprecisões):

1. Adicionar em `coverage` (`vitest.config.ts:31`): `include: ["src/**/*.{ts,tsx}"]`.
2. **Não** adicionar exclude de `*.stories` nem dos tipos gerados — já estão lá, em `vitest.config.ts:37-38` (`"src/integrations/supabase/types.ts"` e `"src/**/*.stories.*"`). Acrescentar de novo é churn.
3. O que **falta** no exclude, e passa a importar quando o `include` entrar (hoje esses arquivos nem são vistos): `src/main.tsx`, `src/vite-env.d.ts` (coberto pelo `*.d.ts`) e os barris/`index.ts` de reexport, além de `src/**/*.stories.tsx` se existir com outra extensão. Vale checar o primeiro relatório e excluir só o que for ruído real.
4. Recalibrar o threshold **no mesmo PR** é obrigatório, não opcional: com 913 arquivos no denominador em vez de 230, os 30% atuais muito provavelmente reprovam de imediato (os 65,22% medidos hoje são sobre ~1/4 do código). Rodar `bun run test:ci` uma vez, ler `coverage/coverage-summary.json` e fixar o número 2-3 pontos abaixo do medido.
5. Preferir a alternativa que a própria correção cita: além do threshold global, `thresholds` por glob (`"src/services/**"`, `"src/lib/**"`) para o gate não ser diluído pelas 87 páginas sem teste. Sem isso, o número global volta a ser quase ruído.

Aceite ajustado: após o PR, `coverage/coverage-summary.json` deve listar ~900 arquivos (hoje 230), incluindo as 87 páginas de `src/pages` e os 131 hooks, com os não testados em 0% — e o threshold recalculado deve passar no CI no mesmo commit.

**Risco da correção.** A cobertura medida cai e o CI pode reprovar até o threshold ser recalibrado no mesmo PR.

**Aceite.** coverage-summary.json lista arquivos de src/pages e src/hooks com 0% e o threshold é calculado sobre eles.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (commit 6bde6fc), com três evidências que eu li:

1) `vitest.config.ts:31-52` tem `coverage` com `provider`, `reporter`, `reportsDirectory`, `exclude` e `thresholds` — e **nenhum `include`**. O único `include` do arquivo é o dos testes, em `vitest.config.ts:11-17`. Trecho literal (linhas 31-51):
```
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "json-summary"],
      reportsDirectory: "./coverage",
      // Exclui arquivos gerados, tipos e arquivos de configuração
      exclude: [
        "src/integrations/supabase/types.ts",
        "src/**/*.stories.*",
        ...
      ],
      // Thresholds progressivos — aumentar em cada Sprint
      thresholds: {
        statements: 30,
        branches: 25,
        functions: 25,
        lines: 30,
      },
    },
```

2) O comportamento alegado é o do pacote instalado (`vitest@5.1.1`, confirmado em `node_modules/vitest/package.json` e `package.json:144`). A typedoc do próprio pacote, em `node_modules/vitest/dist/chunks/plugin.d.Du7hHZwb.d.ts:1909-1915`, diz literalmente:
```
	* List of files included in coverage as glob patterns.
	* By default only files covered by tests are included.
	...
	include?: string[];
```
Ou seja: sem `include`, só entra no denominador o que algum teste importou. Não existe `coverage.all` no Vitest 5 para compensar.

3) Prova empírica, do `coverage/coverage-summary.json` gerado no repo (22/11, pelo `bun run test:ci` — `.github/workflows/ci.yml:91`): **230 arquivos** no relatório, sendo **1 de `src/pages` (só `src/pages/Shop.tsx`) de 87**, **17 de `src/hooks` de 131** e **37 de `src/services` de 99**. O total de arquivos `.ts/.tsx` elegíveis em `src/` (fora teste/stories/types gerado) é **913** — ~75% do código nunca entra na conta.

Bônus que reforça: nesse subconjunto o `total.statements.pct` é **65,22** contra threshold de 30. Isto é, hoje o gate está folgado em 35 pontos até no subconjunto medido — ele não reprova nada e não funciona nem como catraca.

Nada trata isso em outro lugar: `vite.config.ts` não define `test`/`coverage`, não há segundo config de vitest, e o CI só roda `bun run test:ci` com este arquivo.

</details>

### 169. [P2] Adicionar `vite build` ao CI e rodar o E2E contra `vite preview`

- **Onde:** `playwright.config.ts:20` · ci
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
webServer: {
  command: 'bun run dev',
  url: 'http://localhost:8080',
```

**Problema.** O ci.yml não tem passo de build (grep de 'build' só acha comentários) e o E2E sobe 'vite dev'. Erro de bundle (chunk, import dinâmico, PWA, minificação) só aparece no deploy do Vercel, depois do merge na main. O dev server também difere do bundle de produção (sem service worker real, sem tree-shaking).

**Impacto.** O merge é produção (AGENTS.md), então um build quebrado derruba o deploy depois de o CI ficar verde.

**Correção.**

Adicionar só o passo de build ao CI, e NÃO mexer no playwright.config.ts.

1. Em `.github/workflows/ci.yml`, depois do passo "Guarda das envs Supabase no build" e antes do cache do Playwright:

      - name: Build de produção (pega erro de bundle/PWA que tsc não vê)
        run: |
          node scripts/ci/check-supabase-env.mjs --allow-placeholder
          bunx vite build

   Por que assim e não `bun run build`: o script `build` encadeia o guard sem `--allow-placeholder` e o flag não é repassável por `bun run build -- ...`; com o fallback placeholder do `ci.yml` o passo falharia em todo PR do Dependabot. Chamando o guard e o `vite build` separados, o guard continua validando presença/formato das envs e o build roda com placeholder em PR e com secret real no push da `main`. Alternativa equivalente: criar `"build:ci": "node scripts/ci/check-supabase-env.mjs --allow-placeholder && vite build"` em package.json e usar `bun run build:ci`.

2. Manter `webServer.command: 'bun run dev'` no `playwright.config.ts`. Trocar para `bun run build && bun run preview --port 8080` duplica o build no CI, torna o E2E local lento (perde `reuseExistingServer`) e coloca o service worker do VitePWA (`registerType: "autoUpdate"`) no caminho do teste — flake por precache/atualização automática. O objetivo do achado (erro de bundle vermelho antes do merge) é 100% atendido pelo passo 1.

3. Aceite correto (o do achado já passa hoje via typecheck): trocar `manualChunks` em `vite.config.ts` por um valor não suportado pelo rolldown (ex.: objeto em vez de função) e confirmar que o CI fica vermelho no novo passo de build — hoje esse erro passa verde e só aparece no Vercel.

Custo: +1-2 min de CI, um passo, zero mudança em config de teste.

**Risco da correção.** +1-2 min de CI; build com placeholders precisa de --allow-placeholder ou do env do job.

**Aceite.** Introduzir um import quebrado em src/App.tsx deixa o CI vermelho antes do merge.

<details><summary>Veredito da verificação</summary>

Fato central CONFIRMADO por leitura direta, mas com dois erros no achado (severidade e correção/aceite).

CONFIRMADO:
1. `playwright.config.ts:20-23` é literal: `webServer: { command: 'bun run dev', url: 'http://localhost:8080', reuseExistingServer: !process.env.CI }`. O E2E sobe o dev server do Vite, não o bundle.
2. `.github/workflows/ci.yml` (job único `quality`) não tem nenhum passo de build. Os passos são: checkout, setup-bun, `bun install --frozen-lockfile`, `bun audit`, `bun run lint`, `bun run typecheck`, GA02, guardas de contexto, guarda do MCP, guarda de migrations, `bun run test:ci`, `bun run test:guard-env`, `bun vitest run src/test/rpcAccess.test.ts`, cache/install do Playwright, `bun playwright test tests/e2e/smoke.spec.ts tests/auth-flow.spec.ts`, happy-paths (continue-on-error), PDF, upload. O passo "Guarda das envs Supabase no build" é só `bun run test:guard-env` = `node --test scripts/ci/check-supabase-env.unit.mjs` (package.json:15) — teste unitário do guard, não build.
3. O risco de falha só-no-build é real e já aconteceu duas vezes, pelos próprios comentários em `vite.config.ts`: `// Vite 8 (rolldown) exige manualChunks como função` (vite.config.ts:~157) e `// Margem acima do default (2 MiB) para que chunks legítimos de libs (vendor/radix) não fiquem fora do precache` em `workbox.maximumFileSizeToCacheInBytes` (vite.config.ts:~83). Nenhum dos dois é detectável por `tsc`/vitest.

REFUTADO no achado:
a) O ACEITE está errado: "introduzir um import quebrado em src/App.tsx deixa o CI vermelho" JÁ é verdade hoje. `tsconfig.app.json` tem `"include": ["src"]` e o CI roda `bun run typecheck` = `tsc --noEmit -p tsconfig.app.json && tsc --noEmit -p tsconfig.node.json` (package.json:16). Import quebrado em `src/App.tsx` quebra no Type Check, antes do merge. O buraco real é só o que o `tsc` não vê: rolldown/manualChunks, workbox/PWA, minificação, assets.
b) O IMPACTO está inflado: "um build quebrado derruba o deploy" é falso para esse setup. `docs/agentes/vercel-deploy.md:11` confirma que o build do Vercel é `bun run build` → `dist/`. Build que falha no Vercel não substitui o deploy de produção vigente: produção continua servindo a versão anterior (fica desatualizada em silêncio), não cai. Não é P1 (sem outage, sem perda de dado); é P2.
c) A CORREÇÃO proposta quebra o CI como escrita: `build` é `node scripts/ci/check-supabase-env.mjs && vite build` (package.json:13) e `check-supabase-env.mjs:37-45` dá `exit 1` quando o valor é placeholder, a menos que receba `--allow-placeholder`. O `ci.yml` usa justamente `'https://placeholder.supabase.co'` e `'...placeholder'` como fallback em PR sem secret (Dependabot/fork). E o flag não é repassável: `bun run build -- --allow-placeholder` anexa o argumento ao `vite build`, não ao script node da primeira metade da cadeia. Ou seja, `run: bun run build` deixaria todo PR do Dependabot vermelho.
d) Risco omitido: com build real, o `VitePWA({ registerType: "autoUpdate", ... })` (vite.config.ts:14-15) gera service worker com precache; rodar o E2E contra `vite preview` com SW ativo introduz cache/atualização automática no meio do teste — fonte clássica de flake. Mudar o gate inteiro para preview é troca de risco, não ganho puro.

</details>

### 170. [P2] Endurecer os testes RLS/RPC (asserções que aceitam qualquer resultado) e a condição que os pula

- **Onde:** `src/test/rls.test.ts:28` · teste-fragil
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
if (error) {
  console.log('RLS blocked anon read as expected or due to no data');
} else {
  expect(data).toBeDefined();
}
...
if (data) { expect(data.length).toBe(0); } else if (error) { expect(error.code).toBe('42501'); }
```

**Problema.** Os dois ramos do 1º teste passam; no teste de kudos, se data for null e error for null, nenhuma asserção roda. rls.test.ts:18 e rpcAccess.test.ts:22 usam 'describeIf = hasEnv ? describe : describe.skip', e no CI só o step 'RPC Security Tests' tem env real; rls.test.ts roda skip no 'Unit Tests com Coverage'. Também 'expect(error).toBeDefined()' passa para null.

**Impacto.** Uma policy RLS aberta para anon (vazamento de kudos/perfis) pode passar com o teste verde.

**Correção.**

Substituir por asserções determinísticas: `expect(error).not.toBeNull()` + code esperado, ou `expect(data).toEqual([])`. Falhar (não pular) quando CI=true e faltar env: `if (process.env.CI && !hasEnv) throw ...`. Rodar rls.test.ts também no step RPC do ci.yml.

**Risco da correção.** Pode expor policies realmente abertas e deixar o CI vermelho; é o objetivo.

**Aceite.** Com policy permissiva simulada o teste falha; sem env em CI o job falha em vez de pular.

### 171. [P2] Alinhar o nome do secret da chave anon entre o env do job e o step de RPC

- **Onde:** `.github/workflows/ci.yml:111` · ci
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
VITE_SUPABASE_PUBLISHABLE_KEY: ${{ secrets.VITE_SUPABASE_PUBLISHABLE_KEY || 'eyJ...placeholder' }}
...
VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY || '' }}
```

**Problema.** O build usa o secret ...PUBLISHABLE_KEY, e o step 'RPC Security Tests' e o E2E não bloqueante (linha 147) usam o secret ...ANON_KEY, outro nome. Se só um existir, rpcAccess.test.ts e o happy-path pulam sem sinal, porque hasEnv vira false.

**Impacto.** A checagem de que anon não chama add_coins/spend_coins pode estar desligada sem ninguém perceber.

**Correção.**

Usar um só nome (PUBLISHABLE_KEY) nos dois lugares e adicionar ao step 'run: test -n "$VITE_SUPABASE_ANON_KEY" || echo ::warning::RPC tests pulados'. Confirmar em Settings > Secrets (não consegui verificar).

**Risco da correção.** Baixo.

**Aceite.** O log do step mostra os testes de RPC executados (não skipped).

### 172. [P2] Fazer o teste de ProtectedRoute provar o redirecionamento para /auth

- **Onde:** `src/tests/unit/access.test.tsx:20` · teste-fragil
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
(useAuth as any).mockReturnValue({ user: null, loading: false });
...
expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
```

**Problema.** O teste chamado 'should redirect to login if not authenticated' só afirma que o conteúdo não aparece; passaria também com tela em branco ou spinner. Não há Route '/auth' no MemoryRouter para verificar a navegação. Usa 'as any' em 9 arquivos de teste, o que esconde mudança de assinatura de useAuth.

**Impacto.** Quebra do guard de rota (a barreira de acesso das 89 rotas) pode passar despercebida.

**Correção.**

Renderizar <Routes><Route path='/auth' element={<div>login</div>}/><Route path='/protected' element={<ProtectedRoute>...}/></Routes> e assertar `screen.getByText('login')`. Tipar com vi.mocked(useAuth).

**Risco da correção.** Baixo.

**Aceite.** Remover o <Navigate> do ProtectedRoute faz o teste falhar.

### 173. [P2] Endurecer ci.yml: permissions, concurrency, timeout, versões fixas

- **Onde:** `.github/workflows/ci.yml:24` · ci
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
runs-on: ubuntu-latest
...
- uses: actions/checkout@v7.0.1
- uses: oven-sh/setup-bun@v2
  with:
    bun-version: latest
```

**Problema.** Em ci.yml não há 'permissions', 'concurrency' nem 'timeout-minutes' (grep vazio), ao contrário de deno.yml e deploy-edge-functions.yml. Os actions usam tag móvel (v2, @v6), enquanto os demais workflows fixam SHA. bun-version: latest troca o gerenciador sem aviso (AGENTS.md pede bun 1.4). O job roda 'sudo apt-get' e secrets em repo público.

**Impacto.** Pushes seguidos acumulam runs; uma tag comprometida roda com o token padrão (que pode ser de escrita); um bun novo pode quebrar o CI do nada.

**Correção.**

Adicionar `permissions: { contents: read }`, `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`, `timeout-minutes: 25`, `bun-version: 1.4.4` e pinar actions por SHA como em deno.yml (o dependabot de actions já está configurado).

**Risco da correção.** Mexe em workflow, o dono precisa aprovar (AGENTS.md).

**Aceite.** Run sem permissions de escrita; dois pushes seguidos cancelam o primeiro; bun fixo no log.

### 174. [P2] Fechar o gate de lint: 325 warnings sem limite

- **Onde:** `eslint.config.js:43` · lint
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
"react-hooks/set-state-in-effect": "warn",
"react-hooks/purity": "warn",
...
"@typescript-eslint/no-explicit-any": "warn",
"lint": "eslint ."
```

**Problema.** Rodei eslint em src: 325 warnings e 0 erros (react-refresh 85, set-state-in-effect 76, no-explicit-any 52, purity 48, exhaustive-deps 21). 'eslint .' não tem --max-warnings, então warning novo nunca reprova. O comentário diz 'meta de restaurar error quando zeradas' sem prazo. exhaustive-deps (21) e purity (48) apontam bugs reais de stale closure/render impuro.

**Impacto.** O número de avisos só cresce; bugs de hooks entram no PR sem fricção.

**Correção.**

Congelar o teto: `"lint": "eslint . --max-warnings 325"` e baixar a cada PR. Subir 'react-hooks/exhaustive-deps' para error depois de corrigir os 21. Usar o relatório com `eslint -f json` por regra.

**Risco da correção.** Baixo; o teto não muda o comportamento atual.

**Aceite.** Adicionar um warning novo reprova o passo Lint.

### 175. [P2] Incluir tests/, playwright.config.ts e vitest.config.ts no typecheck

- **Onde:** `tsconfig.node.json:21` · tsconfig
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
"include": ["vite.config.ts"]
// tsconfig.app.json: "include": ["src"]
// tests/e2e/happy-paths.spec.ts:25
async function signOutFromServer(page) {
```

**Problema.** O typecheck cobre só src e vite.config.ts. Os 3 specs de tests/ (260 linhas) e os configs de vitest/playwright nunca passam pelo tsc; já há parâmetro 'page' sem tipo (happy-paths.spec.ts:25 e :60), o que daria erro com noImplicitAny. Erro de API do Playwright só aparece em runtime no CI.

**Impacto.** Spec E2E quebrado por erro de tipo só descoberto ao rodar.

**Correção.**

Criar tsconfig.e2e.json com include ['tests','playwright.config.ts','vitest.config.ts'], types ['node','@playwright/test'], e anexar `&& tsc --noEmit -p tsconfig.e2e.json` ao script typecheck. Tipar `page: Page` importando de '@playwright/test'.

**Risco da correção.** Pode mostrar poucos erros em specs; correção simples.

**Aceite.** `bun run typecheck` falha ao trocar um método do Playwright por um inexistente.

### 176. [P2] Fazer deploy-edge-functions esperar CI/deno verdes e corrigir a doc que diz que não há deploy

- **Onde:** `.github/workflows/deploy-edge-functions.yml:6` · ci
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
push:
  branches: [main]
  paths:
    - "supabase/functions/**"
...
- uses: supabase/setup-cli@v3
  with:
    version: latest
```

**Problema.** Todo push na main que toca supabase/functions faz deploy de TODAS as funções (supabase functions deploy sem nome), em paralelo com o ci.yml e o deno.yml, sem 'needs' nem workflow_run. Se o deno check falhar, o deploy sai assim mesmo. setup-cli usa 'latest'. AGENTS.md (seção Serviços) afirma 'Não há workflow de deploy': a doc ficou desatualizada.

**Impacto.** Função com erro de tipo vai ao ar em produção antes de o check vermelho ser visto.

**Correção.**

Trocar o gatilho por `on: workflow_run: workflows: ['Edge Functions (Deno)'] types: [completed]` com `if: github.event.workflow_run.conclusion == 'success'`, ou mover o deploy para um job com `needs: deno`. Fixar a versão do supabase CLI. Corrigir AGENTS.md e docs/agentes/edge-functions.md no mesmo PR.

**Risco da correção.** Mexe em workflow e deploy: pede aprovação do dono (AGENTS.md).

**Aceite.** PR com tipo quebrado em uma função não dispara deploy; AGENTS.md descreve o workflow.

### 177. [P2] Criar teste de renderização das telas diárias (Auth, Index, Profile, Checkins, Leagues, Attendance)

- **Onde:** `src/pages/Auth.tsx:1` · testes
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
src/components/shop/__tests__/ProductGridLoading.test.tsx:3:import Shop from '@/pages/Shop';
src/test/climateSurveysFlow.test.tsx:7:import { ClimateSurveyCard } from "@/pages/ClimateSurveys";
```

**Problema.** Só 2 arquivos de teste importam algo de src/pages (grep em 164 testes): Shop (só loading) e um card de ClimateSurveys. Auth (317 linhas), Index (222), Profile (253), Checkins (183), Leagues (196) e Attendance (187) não têm render, estados de erro ou vazio cobertos.

**Impacto.** Regressão na tela de login ou na home só aparece em produção; o único gate E2E cobre apenas o redirecionamento anônimo.

**Correção.**

Rebaixar para P2 e reescrever o escopo:

1) `src/pages/__tests__/Auth.test.tsx` — montar com `MemoryRouter` apenas (Auth não usa react-query; `QueryClientProvider` é dispensável aqui). Mocks necessários: `@/hooks/useAuth` (retornar `{ signIn, signUp, user: null, loading: false }`), `@/integrations/supabase/client` (precisa de `auth.signInWithPassword`, `auth.setSession`, `auth.signOut`), `@/hooks/useLoginLockout` (`checkLockout` → `{ is_locked: false }`, `logFailedAttempt`, `resetAttempts`, `formatRemainingTime`), `@/services/twoFactorService`, `@/integrations/lovable/index` e `sonner` (os erros de login saem por `toast.error`, não inline — `src/pages/Auth.tsx:153-158`). Casos:
   - submit com email/senha válidos chama `supabase.auth.signInWithPassword` (NÃO `signIn`);
   - erro `Invalid login credentials` → `toast.error("Email ou senha incorretos")`;
   - validação: email inválido mostra a mensagem inline do `loginSchema` (`src/lib/authValidations.ts`) sem chamar o Supabase;
   - view signup chama `signUp` do hook (`Auth.tsx:183`).
   Usar `getByRole`.

2) Em vez de um teste de render de `Index` (casca sem query), cobrir onde há lógica e estados: `src/pages/Leagues.tsx` e `src/pages/Checkins.tsx` (verificar antes quais hooks de dados cada uma chama e mockar só esses), e adicionar `src/components/auth/__tests__/AuthFormContent.test.tsx` cobrindo `disabled` com `loading` e com `isLocked` (`AuthFormContent.tsx:170`) — barato e sem árvore de providers.

3) Aceite realista: `npx vitest run src/pages src/components/auth` verde, com Auth cobrindo submit válido / erro de credencial / erro de validação, e AuthFormContent cobrindo botão desabilitado. Não prometer "loading, erro e sucesso" para telas que não têm fetch próprio.

**Risco da correção.** Baixo; só adiciona testes. Mocks de hook ficam frágeis se divergirem da assinatura real.

**Aceite.** vitest run src/pages lista um arquivo por tela com pelo menos os estados loading, erro e sucesso.

<details><summary>Veredito da verificação</summary>

CONFIRMADO o fato central, REFUTADOS o impacto e a correção.

Confirmado (lido agora, HEAD 6bde6fc):
- `grep -rl "pages/" --include=*.test.ts* src/` devolve exatamente 2 arquivos: `src/components/shop/__tests__/ProductGridLoading.test.tsx` e `src/test/climateSurveysFlow.test.tsx` (de 164 arquivos de teste). Não existe `src/pages/__tests__/`.
- `src/components/auth/` tem 7 componentes (AuthFormContent.tsx, AuthScreens.tsx, PasskeyLogin.tsx…) e nenhum `__tests__`. Nenhum teste importa `authValidations`, `useLoginLockout` nem `AuthFormContent`.
- Tamanhos conferem: Auth 317, Index 222, Profile 253, Checkins 183, Leagues 196, Attendance 187 linhas.

REFUTADO — impacto exagerado: "o único gate E2E cobre apenas o redirecionamento anônimo" é falso. `tests/e2e/smoke.spec.ts` (gate do CI) tem o teste "carrega /auth sem erros de console críticos": `page.on('pageerror', …)` + `await expect(page.locator('input[type="email"]')).toBeVisible()` e `expect(critical, …).toHaveLength(0)`; mais "/auth tem landmark e labels", "responsividade mobile no /auth", "meta tags essenciais" e "404 renderiza NotFound". `tests/auth-flow.spec.ts` ainda checa título "Task Gifts" + input de email + input de senha. Ou seja: regressão de render/crash na tela de login QUEBRA o CI hoje. O que de fato não tem cobertura nenhuma são as telas autenticadas (Index, Profile, Checkins, Leagues, Attendance) — o smoke declara "Não depende de credenciais reais" e só testa `/profile` para redirecionamento.

REFUTADO — a correção está errada no ponto que carrega o teste: "submit válido chama signIn" não acontece. `src/pages/Auth.tsx:150` faz `const { error, data } = await supabase.auth.signInWithPassword({ email, password });`. O `signIn` do `useAuth` (desestruturado em :46) só é usado em `src/pages/Auth.tsx:205`, dentro de `handle2FAVerify`. Um teste que mocke `useAuth` e asserte `signIn` chamado falha. O signup sim usa o hook (`:183 const { error } = await signUp(...)`).

Também errado: "Index (skeleton/vazio/dados)" — `src/pages/Index.tsx` não tem nenhuma query (`grep useQuery` em Index.tsx: zero); é casca que monta PageShell/Dashboard*/AppSidebar e depende de `useTour` (`@/contexts/OnboardingTourContext`). Não há estado de loading/erro/vazio no nível da página para cobrir, e o esforço "M" é otimista por causa da árvore de providers.

Ponto a favor da viabilidade (confirmado): o gate de IP de Auth não trava o teste. `src/lib/edgeAvailability.ts:57-59` — `if (allowlist.size === 0) return false;` com `VITE_DEPLOYED_EDGE_FUNCTIONS` ausente no `src/test/setup.ts`, então `isFunctionDeployed("verify-ip")` é false e `checkIpAccess` sai sem rede (`src/pages/Auth.tsx:51-56`). E `disabled={loading || (view === "login" && isLocked)}` existe de verdade em `src/components/auth/AuthFormContent.tsx:170`.

</details>

### 178. [P2] Testar os hooks de dados do dia a dia (useAuth, useShop, useQuests, useMissions, useKudos, useCheckins)

- **Onde:** `src/hooks/useAuth.tsx:1` · testes
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
$ find src/hooks -name "*.test.*"   -> (vazio)
src/hooks/useAuth.tsx useShop.ts useQuests.ts useMissions.ts useKudos.ts useCheckins.ts useLeagues.ts useTrails.ts
```

**Problema.** 131 arquivos em src/hooks e nenhum teste dentro da pasta. renderHook aparece em só 5 testes (useTypePreferences, useUnsavedChanges, useDemographicValuesCache, device, weeklyChallenge). useAuth (sessão, loading, logout) e os hooks de loja, missões e kudos, que orquestram React Query, não têm cobertura.

**Impacto.** Bugs de cache/invalidate (saldo de moedas não atualiza depois de resgatar) passam despercebidos.

**Correção.**

Dois testes, com montagem diferente para cada hook:

1. `src/hooks/__tests__/useAuth.test.tsx` — `renderHook(() => useAuth(), { wrapper })` com wrapper = `<GlobalMessageProvider><AuthProvider>{children}</AuthProvider></GlobalMessageProvider>` (sem QueryClientProvider: `src/hooks/useAuth.tsx` não usa React Query). Mockar `@/integrations/supabase/client` expondo `auth.getSession`, `auth.onAuthStateChange` (devolvendo `{ data: { subscription: { unsubscribe: vi.fn() } } }`, usado em `useAuth.tsx:38-44`), `auth.signInWithPassword` e `auth.signOut`; mockar `@/hooks/useDeviceDetection` (`registerDevice: vi.fn()`) e `@/services/loggingService`. Casos: sessão nula → `user === null` e `loading === false` depois do flush; sessão válida → `user` populado; `onAuthStateChange` disparado com `null` → limpa `user`/`session`; `signIn` com erro → retorna `{ error }` e chama `showMessage`; `signOut`.

2. `src/hooks/__tests__/useShop.test.tsx` — `renderHook` com `QueryClientProvider` (`defaultOptions: { queries: { retry: false }, mutations: { retry: false } }`), mock de `@/services/shopService`, de `@/hooks/useAuth` (`useAuth: () => ({ user: { id: 'u1' } })`) e de `sonner`. Caso central: `usePurchaseReward().mutate(...)` com spy em `queryClient.invalidateQueries` provando as duas chamadas de `src/hooks/useShop.ts:60-61` (`["shop"]` e `["profiles"]`) e o `toast.success`; mais o caminho de erro (`onError` → `toast.error`) e `useUserPurchases` desabilitado quando `user` é nulo (`enabled: !!user`, L46).

Observação de convenção: o repo concentra testes em `src/test/` (145 arquivos) — se quiser manter o padrão, use `src/test/useAuth.test.tsx` e `src/test/useShop.test.tsx`; o include do vitest aceita os dois caminhos.

**Risco da correção.** Baixo.

**Aceite.** Existe src/hooks/__tests__/useAuth.test.tsx e useShop.test.ts cobrindo loading, erro e invalidateQueries após mutation.

<details><summary>Veredito da verificação</summary>

CONFIRMADO nos fatos, com severidade inflada e correção parcialmente errada.

Verificado no HEAD atual (6bde6fc):
1) `find src/hooks -name "*.test.*" -o -name "*.spec.*"` → saída vazia. Os 131 arquivos de `src/hooks` não têm nenhum teste dentro da pasta. Os 164 arquivos de teste de `src` ficam em `src/test` (145), `src/tests/unit` (17) e `src/components/shop/__tests__` (2).
2) `src/hooks/useAuth.tsx:1` existe e é o trecho citado (`import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from "react";`); o arquivo tem 139 linhas, define `AuthProvider` (L19) com `getSession`/`onAuthStateChange` (L28-L50) e `signIn` (L53).
3) `renderHook` aparece em exatamente 5 arquivos: `src/test/useTypePreferences.test.tsx`, `src/test/useUnsavedChanges.test.tsx`, `src/test/useDemographicValuesCache.test.tsx`, `src/tests/unit/device.test.ts`, `src/tests/unit/weeklyChallenge.test.tsx`. Confere com o achado.
4) Nenhum teste exercita o código real de `useAuth`/`useShop` — todos substituem por mock: `src/tests/unit/access.test.tsx:10` `vi.mock('../../hooks/useAuth', () => ({ useAuth: vi.fn() }))`; `src/components/shop/__tests__/ProductGridLoading.test.tsx:13` `vi.mock('@/hooks/useShop', ...)` e `:24` `vi.mock('@/hooks/useAuth', ...)`; `src/test/useTypePreferences.test.tsx:17` `vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }))`. `grep -rn "AuthProvider" --include="*.test.*" src` → vazio: o provider nunca é montado em teste.
5) `@testing-library/react` ^16.3.3 já está em `package.json:115` e o include do vitest (`vitest.config.ts`: `"src/**/*.{test,spec}.{ts,tsx}"`) aceita `src/hooks/__tests__/`, então o aceite é executável sem mexer em config.

Por que a severidade cai para P2: é lacuna de cobertura, não defeito demonstrado. O impacto alegado ("saldo de moedas não atualiza depois de resgatar") já está tratado no código: `src/hooks/useShop.ts:60-61` invalida `shopKeys.all` e `["profiles"]` no `onSuccess` do `usePurchaseReward`. Não achei nenhum caminho de resgate sem invalidação, então o cenário citado é hipotético. Thresholds de coverage em `vitest.config.ts` (statements 30 / lines 30) já passam hoje sem esses testes, logo nada está quebrado nem bloqueado.

Erro na correção proposta: `useAuth` não usa React Query (nenhum `useQuery`/`useQueryClient` em `src/hooks/useAuth.tsx`), então `QueryClientProvider` não serve para ele, e mock de `@/services/*` não cobre sua dependência real — ele importa `@/integrations/supabase/client` (L3), `./useDeviceDetection` (L4) e `useGlobalMessage` de `@/components/GlobalMessageProvider` (L6), que lança se o provider não estiver montado. `useShop.ts:2-11` importa `shopService` de `@/services/shopService`, aí o mock de serviço está correto.

</details>

### 179. [P2] Colocar autenticado no gate E2E (hoje só rota anônima bloqueia o merge)

- **Onde:** `.github/workflows/ci.yml:140` · e2e
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
- name: E2E Gate (rotas publicas e guardas de auth)
  run: bun playwright test tests/e2e/smoke.spec.ts tests/auth-flow.spec.ts
- name: E2E Nao-Bloqueante (happy paths ...)
  run: bun playwright test tests/e2e/happy-paths.spec.ts
  continue-on-error: true
```

**Problema.** O gate bloqueante só valida /auth, 404, forgot-password e redirecionamentos. O login real, a loja e o resto autenticado estão em happy-paths.spec.ts, que é continue-on-error e usa test.skip(!HAS_CREDENTIALS) (linhas 79 e 109). Dashboard, resgate, missões, trilhas, kudos e ligas não têm nenhum E2E; os testes 2-5 de happy-paths repetem o redirecionamento anônimo.

**Impacto.** Uma tela branca depois do login chega à produção com CI verde.

**Correção.**

A correção proposta está na direção certa mas quebraria o CI como está escrita. Ajustes obrigatórios:

1. Env do app no passo novo: o `env` do job (`ci.yml:17-18`) define `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com fallback de placeholder, e `VITE_DEPLOYED_EDGE_FUNCTIONS` com fallback `''` (`ci.yml:22`). O Playwright sobe o próprio dev server (`playwright.config.ts:20-24`, `command: bun run dev`), então sem os secrets reais o app aponta para `https://placeholder.supabase.co` e nenhum login é possível, além de todas as edge functions ficarem bloqueadas. O passo autenticado precisa dos secrets reais de URL/key E de `VITE_DEPLOYED_EDGE_FUNCTIONS`, senão a home autenticada renderiza estados degradados e o spec vira flaky. Atenção ao nome: o app usa `VITE_SUPABASE_PUBLISHABLE_KEY`, enquanto `happy-paths` recebe `E2E_SUPABASE_ANON_KEY: secrets.VITE_SUPABASE_ANON_KEY` (`ci.yml:147`) — são dois secrets de nome diferente, confirme qual existe antes de escrever o passo.

2. Não torne o passo bloqueante incondicional: em PR do Dependabot e de fork os secrets vêm vazios (comentário em `ci.yml:13-16` reconhece isso), então um passo de login obrigatório deixaria essas PRs vermelhas para sempre. Use `if: ${{ secrets.E2E_EMAIL != '' }}` no passo (ou um job separado com o mesmo guard) e aceite que o gate autenticado só vale para PR do próprio repo — que é de onde vêm as branches dos agentes.

3. `storageState` não pode vazar: o repo é público e o passo `Upload Artifacts` (`ci.yml:162-170`) publica `playwright-report/` e `coverage/`. O arquivo de storageState contém o JWT da conta de teste; grave-o fora desses diretórios e mantenha o cuidado que já existe em `happy-paths.spec.ts:18` (`trace: 'off'` com credenciais, para não gravar senha em artefato público).

4. Conta de teste: não existe projeto Supabase de staging neste repo (`AGENTS.md` > Banco: em uso só `eidsaqymojyuhprobfpn`, produção). Então é usuário de teste em produção sob RLS — decisão do dono, chame-o. Preveja também o lockout por tentativas (a mensagem "Conta bloqueada" é esperada em `happy-paths.spec.ts:121`): logins repetidos do CI podem travar a conta.

5. Asserções: assertar login → home com saldo → `/loja` → `/trails` é razoável, mas não assertar widget que dependa de edge function fora da allowlist, para o gate não quebrar por motivo alheio ao PR.

6. Limpeza junto (diff mínimo, mesmo PR): remover os testes 2-5 de `happy-paths.spec.ts` (92-106), que só repetem o redirecionamento anônimo já coberto em `smoke.spec.ts:24-33` e `auth-flow.spec.ts:108-118`.

Critério de aceite revisado: PR do próprio repo que quebra a home autenticada fica vermelha no job `quality`; PR de Dependabot/fork continua verde com o passo autenticado pulado (skipped), não falhando.

**Risco da correção.** Depende de conta de teste dedicada (decisão do dono) e pode ser instável por dependência de rede ao Supabase.

**Aceite.** PR que quebra a home autenticada fica vermelha no job quality.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (commit 6bde6fc), com dois ajustes.

1) Trecho existe, mas a linha está trocada: `.github/workflows/ci.yml:137-138` é o passo bloqueante (`- name: E2E Gate (rotas publicas e guardas de auth)` / `run: bun playwright test tests/e2e/smoke.spec.ts tests/auth-flow.spec.ts`); a linha 140 é o passo NÃO bloqueante (`- name: E2E Nao-Bloqueante (happy paths exigem conta de teste dedicada)`, `continue-on-error: true` em 142). O achado citou a evidência certa com a âncora errada.

2) O conteúdo do gate confere: `tests/e2e/smoke.spec.ts` cobre só bootstrap de `/auth` (linhas 8-22), redirecionamento anônimo (24-33 e 35-46), 404 (48-53), meta tags (55-61), `/forgot-password` (63-66), viewport mobile (68-75), manifest (77-91) e label do input (95-104); `tests/auth-flow.spec.ts` cobre redirecionamento anônimo (108-118), formulário de `/auth` (120-130) e `/forgot-password` (132-136). Nada autenticado.

3) O login real está só em `tests/e2e/happy-paths.spec.ts:72-90`, com `test.skip(!HAS_CREDENTIALS, ...)` em 79 (e 109), e o passo que o roda é `continue-on-error: true` (ci.yml:142). Os testes 2-5 (linhas 92-106) chamam `assertProtectedRoute` (60-69), que é exatamente o redirecionamento anônimo já coberto pelo gate — duplicação confirmada.

4) Não há cobertura substituta: dos 164 arquivos de teste em `src`, apenas `src/components/shop/__tests__/ProductGridLoading.test.tsx` importa de `@/pages/*`/renderiza `<App`; nenhum teste renderiza a home autenticada, `/loja`, `/trails`, missões, kudos ou ligas.

Por que P2 e não P1: é lacuna de teste, não defeito em produção, e a classe de falha citada ("tela branca") já tem duas barreiras parciais — o gate falha em erro de console em `/auth` (smoke.spec.ts:18-21), o que pega bundle quebrado, e `bun run test:guard-env` (ci.yml:100) barra justamente a causa do incidente de 2026-11-11 (env placeholder → `createClient("",...)`). O que fica descoberto é regressão de componente dentro das rotas autenticadas.

NÃO VERIFICADO: se os secrets `E2E_EMAIL`/`E2E_PASSWORD` já existem no repo — `gh api repos/adm01-debug/Task_Gifts_V2/actions/secrets` volta HTTP 403 pelo proxy desta sessão. Se não existirem, hoje o login nunca roda (skip na linha 79) e o critério de aceite do achado é inalcançável até o dono criá-los.

</details>

---

## Fase 13 — Dependências, build e deploy

### 180. [P2] Corrigir o gate de bun audit que nunca falha (regex ancorada em ^ não casa a saída indentada)

- **Onde:** `.github/workflows/ci.yml:39` · build-ci
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
bun audit --audit-level=high 2>&1 | tee /tmp/audit_out.txt || true
if grep -qE '^(critical|high)' /tmp/audit_out.txt 2>/dev/null; then
  echo "::error::Vulnerabilidade HIGH/CRITICAL encontrada em dependências de RUNTIME"
```

**Problema.** Rodei `bun audit` no repo agora e a saída traz a severidade indentada (' high: ws: Memory exhaustion DoS ... (>=8.0.0 <8.23.0)', via storybook > ws e md-to-pdf > puppeteer > ws). Existe 1 high hoje e o grep com '^(critical|high)' não casa porque a linha começa com espaços. O passo imprime 'Audit OK' e o CI fica verde mesmo com vulnerabilidade high. O `|| true` também mascara falha do próprio bun audit (por exemplo, registry fora do ar).

**Impacto.** O gestor acredita que há barreira de segurança de dependências, mas ela nunca bloqueia. Um CVE high/critical em dependência de runtime chega à produção sem aviso.

**Correção.**

Substituir todo o `run:` do passo "Security Audit" (.github/workflows/ci.yml:37-44) por uma única linha que usa o exit code do bun e filtra devDeps no próprio bun — sem `tee`, sem `grep`, sem `|| true`:

      - name: Security Audit
        # Falha em high/critical de dependências de RUNTIME. --omit=dev (bun >= 1.2)
        # exclui advisories que só chegam por devDeps (storybook, md-to-pdf).
        run: bun audit --audit-level=high --omit=dev

Motivos: `bun audit --audit-level=high` já retorna 1 quando encontra algo (verificado: EXIT=1) e `--omit=dev` entrega exatamente a semântica que o comentário atual declara (verificado: EXIT=0, "No vulnerabilities found (checked 359 packages)"). Elimina a âncora `^` frágil de vez, em vez de remendá-la com `^\s*(critical|high):`.

NÃO adicionar override de `"ws": "^8.23.0"` em `overrides` (package.json:155) e não aceitar o high explicitamente: é desnecessário, porque o ws só entra por devDependencies e `--omit=dev` já o ignora. Mantém a main verde no mesmo PR, sem bump de dependência.

Opcional no mesmo PR (visibilidade, não bloqueio) — um segundo passo informativo logo abaixo:
      - name: Audit de devDeps (informativo)
        run: bun audit --audit-level=high || true
        continue-on-error: true

Validação, sem precisar esperar o CI:
  bun audit --audit-level=high --omit=dev; echo $?   # espera-se 0 na main atual
  bun audit --audit-level=high; echo $?              # espera-se 1 (o high do ws via devDeps)

Aceite corrigido: uma dependência de RUNTIME com advisory high passa a derrubar o job `quality` (exit code do bun, não grep); advisory que chega só por devDeps não derruba, e a main atual fica verde sem nenhuma outra mudança.

Observação de escopo (regra do dono em AGENTS.md): mexer em `.github/workflows/` é caso de "deixe a PR aberta e chame o dono" — não mergear sozinho.

**Risco da correção.** O CI passa a ficar vermelho até o high atual ser tratado. Resolver o ws no mesmo PR.

**Aceite.** Um PR de teste que adiciona dependência com advisory high derruba o job `quality`; na main atual o job fica verde só depois do override do ws.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (HEAD 6bde6fc), com a correção reescrita e a severidade baixada.

Trecho literal, .github/workflows/ci.yml:33-45:
  - name: Security Audit
    # Falha apenas em vulnerabilidades de runtime (high/critical).
    # DevDeps como eslint/storybook com CVEs transitivas de build não bloqueiam
    # (documentado em RELATORIO_CI.md §4). Usar --omit=dev quando suportado.
    run: |
      bun audit --audit-level=high 2>&1 | tee /tmp/audit_out.txt || true
      if grep -qE '^(critical|high)' /tmp/audit_out.txt 2>/dev/null; then
        echo "::error::Vulnerabilidade HIGH/CRITICAL encontrada em dependências de RUNTIME"
        cat /tmp/audit_out.txt
        exit 1
      fi
      echo "Audit OK — nenhuma vulnerabilidade high/critical em runtime."

Prova que rodei (bun 1.4.4, no repo):
1) `bun audit --audit-level=high` → EXIT=1 e a linha de severidade vem indentada: `  high: ws: Memory exhaustion DoS via unbounded automatic pong responses (>=8.0.0 <8.23.0)` (via `storybook > ws` e `md-to-pdf > puppeteer > puppeteer-core > ws`), mais `1 vulnerability (1 high)`.
2) `cat -A` da linha: `6:  high: ws: ...$` — começa com dois espaços.
3) `grep -qE '^(critical|high)' audit_out.txt` → grep_exit=1 (NÃO casa). `grep -qE '^\s*(critical|high):'` → grep_fix_exit=0. Logo o passo imprime "Audit OK" e o job `quality` fica verde com 1 advisory high presente. O `|| true` descarta o exit 1 do próprio bun audit.

Por que NÃO refutei: o trecho existe idêntico, o gate realmente nunca dispara, e não há outro check obrigatório cobrindo isso (ci.yml tem um único job `quality`; `.github/dependabot.yml` só abre PRs semanais de minor/patch — não bloqueia merge).

Dois pontos do achado que estão ERRADOS e corrigi:
a) A correção proposta (`grep -qE '^\s*(critical|high):'`, ou exit code sem filtro) contradiz a intenção documentada do próprio passo (linhas 34-36: devDeps não devem bloquear) — passaria a derrubar o CI por advisory de storybook/md-to-pdf, que são devDependencies (package.json:135 e :138, ambos dentro do bloco `devDependencies` que começa na linha 106).
b) O `risco_da_correcao` e o `aceite` ("na main atual o job fica verde só depois do override do ws") são falsos: `bun audit --help` em 1.4.4 lista `--omit=<dev|optional|peer>` e `-p/--production` — o "quando suportado" do comentário já aconteceu. Rodei `bun audit --audit-level=high --omit=dev` → `No vulnerabilities found (checked 359 packages)`, EXIT=0. Ou seja, a correção certa deixa a main verde HOJE, sem override de `ws` e sem tocar em `overrides` (package.json:155-169).

Severidade: P1 → P2. É um controle de CI quebrado (real), mas a exposição atual é zero (0 high em dependências de runtime) e o "sem aviso" do impacto é exagerado: Dependabot semanal e os alertas de segurança do GitHub ainda avisam; só não bloqueiam o merge. Esforço S mantido.

</details>

### 181. [P2] Fazer o CI rodar `vite build` com o guard de env (hoje só testa em dev server)

- **Onde:** `.github/workflows/ci.yml:138` · build-ci
- **Esforço:** S · **Verificação:** confirmado

**Evidência**

```
- name: E2E Gate (rotas publicas e guardas de auth)
  run: bun playwright test tests/e2e/smoke.spec.ts tests/auth-flow.spec.ts
// playwright.config.ts:21
    command: 'bun run dev',
```

**Problema.** Nenhum passo do ci.yml executa `bun run build` ou `vite build`. O E2E sobe `bun run dev`, e o passo 'Guarda das envs' roda só `test:guard-env` (testes unitários do script), não o script contra o build. Erros que existem só no build de produção passam verdes: manualChunks com dependência circular, falha do workbox no precache, import dinâmico quebrado pelo rolldown do Vite 8. O Vercel descobre isso em produção.

**Impacto.** Merge na main dispara deploy automático. Um build quebrado só aparece no Vercel, depois do merge, e deixa o último deploy bom como produção. Se houver auto-promoção, vai a produção com o bundle defeituoso.

**Correção.**

Em `.github/workflows/ci.yml`, inserir UM passo após o "Type Check" (hoje linhas 50-51), antes do GA02:

```yaml
      - name: Build de producao (prova que o bundle compila)
        # `bun run build` chamaria check-supabase-env.mjs sem --allow-placeholder e
        # falharia com o fallback placeholder das envs (ci.yml:17-18) em PR do
        # Dependabot. Rodamos o guard em modo permissivo + vite build.
        run: |
          node scripts/ci/check-supabase-env.mjs --allow-placeholder
          bunx vite build
```

Por que assim, e não `bun run build`: `package.json:13` encadeia o guard estrito ao `vite build`; com placeholder o guard sai 1 (`scripts/ci/check-supabase-env.mjs:23,46`). `VITE_SUPABASE_ANON_KEY` não está no `env:` do job, mas isso só gera aviso e exit 0 (linhas 39-49), então o passo não fica vermelho por causa dela.

NÃO fazer a parte opcional da proposta (apontar o `webServer` do Playwright para `bun run preview`): dobra o tempo do gate obrigatório e passa a servir o service worker do PWA, que o dev server não registra igual — risco de flake no único check obrigatório (`quality`). Se o dono quiser testar o artefato real, isso é tarefa separada, em job próprio não-bloqueante.

Procedimento: mexe em `.github/workflows/`, então pelo AGENTS.md a PR fica ABERTA para o dono, sem merge pelo agente. Aceite: o job `quality` mostra o passo "Build de producao" verde na PR; uma mudança que quebre `manualChunks` (`vite.config.ts:162`) ou o precache do workbox (`vite.config.ts:86`) reprova nele antes do merge.

**Risco da correção.** Aumenta o CI em cerca de 1 minuto. Mexe em workflow, então segundo AGENTS.md o PR fica aberto para o dono.

**Aceite.** O job `quality` mostra o passo 'build' verde; um PR que quebra o manualChunks falha nele.

<details><summary>Veredito da verificação</summary>

CONFIRMADO no código atual (branch main).

1) O trecho existe literalmente. `.github/workflows/ci.yml:137-138`:
```
      - name: E2E Gate (rotas publicas e guardas de auth)
        run: bun playwright test tests/e2e/smoke.spec.ts tests/auth-flow.spec.ts
```
`playwright.config.ts:20-24`: `webServer: { command: 'bun run dev', url: 'http://localhost:8080', ... }` — o E2E sobe dev server, não o artefato.

2) Nenhum build no CI. Li `ci.yml` inteiro (171 linhas): os passos são checkout, setup-bun, install, Security Audit, Lint, Type Check (`bun run typecheck`, linha 51), GA02, guardas de contexto/MCP/migrations, `test:ci`, `test:guard-env` (linha 100), rpcAccess, Playwright install, E2E Gate, E2E não-bloqueante, PDF, artifacts. `grep -rn "vite build|run build|bun run build" .github/` → zero ocorrências em todos os 7 workflows (automation-local, ci, contexto, db-migrate, deno, dependency-review, deploy-edge-functions).

3) O "Guarda das envs" realmente só roda teste unitário, não o script contra o build. `package.json:17`: `"test:guard-env": "node --test scripts/ci/check-supabase-env.unit.mjs"` — suíte do script, não o script.

4) Os modos de falha citados são plausíveis neste repo, não genéricos: `vite.config.ts:158-172` tem `manualChunks(id: string)` como função (comentário no próprio arquivo: "Vite 8 (rolldown) exige manualChunks como função") e `vite.config.ts:86-92` tem workbox com `globPatterns`/`maximumFileSizeToCacheInBytes` — ambos só executam em `vite build`, nunca no dev server.

5) `docs/agentes/vercel-deploy.md:11` confirma que o build de produção é `bun run build` — ou seja, hoje esse comando nunca roda antes do merge; só na Vercel.

AJUSTE DE SEVERIDADE (P1 → P2): o campo "impacto" está inflado em um ponto verificável. `package.json:13`: `"build": "node scripts/ci/check-supabase-env.mjs && vite build"` — um build que falha não gera `dist/`, logo não existe bundle defeituoso para ser promovido; a Vercel mantém o deploy anterior em produção. A frase "Se houver auto-promoção, vai a produção com o bundle defeituoso" é falsa. O prejuízo real é outro e menor: main fica quebrada, os deploys congelam no último bom sem ninguém ser avisado, e o conserto exige nova PR — perda de tempo, não incidente de produção.

AJUSTE DA CORREÇÃO (a proposta, como escrita, quebra o CI): `bun run build` chama `scripts/ci/check-supabase-env.mjs` sem `--allow-placeholder`, e o job define fallback placeholder (`ci.yml:17-18`: `'https://placeholder.supabase.co'` e `'...JWT9.placeholder'`). O script rejeita exatamente esses valores — `scripts/ci/check-supabase-env.mjs:23`: `if (!allowPlaceholder && /placeholder\.supabase\.co|\.placeholder/i.test(valor))` → `process.exit(1)` (linha 46). Em PR do Dependabot (sem secrets) o passo ficaria vermelho por env, não por build. A correção tem de ser incondicional com `--allow-placeholder`.

Também recomendo descartar a parte opcional (Playwright em `bun run preview`): além de dobrar o tempo do gate, o preview serve o service worker do vite-plugin-pwa (`vite.config.ts:14,86`), que o dev server não registra do mesmo jeito — risco de flake por cache no gate obrigatório. Isso é julgamento de engenharia, NÃO VERIFICADO por execução (não rodei build nem Playwright, conforme a instrução da tarefa).

</details>

### 182. [P2] Remover o override glob@14.0.2, que fixa versão com advisory moderate

- **Onde:** `package.json:160` · dependencias
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
"@joshwooding/vite-plugin-react-docgen-typescript": {
  "glob": "14.0.2"
},
"workbox-build": {
  "glob": "14.0.2"
},
```

**Problema.** `bun audit` hoje reporta 'glob@14.0.2, 7.2.3 ... moderate: Glob: `ignore` patterns lack the braceExpandMax limit (>=13.0.5 <=14.0.5)' via vite-plugin-pwa > workbox-build > glob e storybook. O override de versão exata mantém a versão vulnerável e impede o Dependabot de atualizar. workbox-build 7.4.1 declara `glob ^11.0.1`, então o override também é um major fora do range do pacote.

**Impacto.** Dependência de build com advisory conhecido e travada fora do alcance de atualização automática. Risco real baixo (só roda no build), mas o override não se justifica.

**Correção.**

Trocar `"glob": "14.0.2"` por `"glob": "^14.0.6"` (ou remover o override do workbox-build, já que ele pede ^11 e o range aceita a correção), rodar `bun install` e `bun audit`. Atualizar bun.lock.

**Risco da correção.** Confirmar que `vite build` continua gerando o precache; como o CI não builda (achado 2), rodar o build localmente.

**Aceite.** `bun audit` não lista mais a advisory do glob e `bun run build` gera dist/sw.js com o precache.

### 183. [P2] Corrigir ou remover o patch-recharts.cjs: o anchor não existe mais no recharts 3.11.0

- **Onde:** `scripts/patch-recharts.cjs:30` · postinstall
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const ANCHOR = "console.warn(msg);";
...
if (!src.includes(ANCHOR)) {
  console.warn(`[patch-recharts] anchor missing in ${rel}, skipping`);
  continue;
}
```

**Problema.** Em node_modules/recharts/es6/util/LogUtils.js (recharts 3.11.0) a contagem de 'console.warn(msg)' é 0, e o arquivo usa `console.warn(format.replace(/%s/g, ...))`. O postinstall roda em todo `bun install`, tenta mutar node_modules, não acha o anchor e só avisa. O patch é código morto que não cumpre o objetivo (calar o aviso do ResponsiveContainer), e a mutação de node_modules continua no fluxo.

**Impacto.** O console de dev continua com o aviso que o patch devia silenciar, e uma quebra futura do script ficaria invisível. Há ainda a promessa de uma mutação de node_modules que não acontece.

**Correção.**

Remover o script `postinstall` e o arquivo. Se o aviso ainda incomoda, tratar no setup de testes: `vi.spyOn(console, 'warn').mockImplementation(...)` filtrando a mensagem em src/test/setup.ts. Atualizar o trecho de AGENTS.md que cita o patch (no mesmo PR).

**Risco da correção.** Nenhum para produção; só volta o aviso de dev, se ele existir.

**Aceite.** `bun install` não imprime '[patch-recharts] anchor missing' e package.json não tem `postinstall`.

### 184. [P2] Serviços SW órfãos em public/ (sw.js, sw-push.js) colidem com o sw.js do plugin e apontam para manifest inexistente

- **Onde:** `public/sw.js:9` · pwa-sw
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
// Task Gifts Service Worker - Push Notifications & Offline Support
const STATIC_ASSETS = [
  '/',
  '/favicon.ico',
  '/manifest.json',
];
```

**Problema.** public/sw.js (315 linhas) e public/sw-push.js (96 linhas) não são registrados por nenhum arquivo de src; o único register é /push-sw.js. Como arquivos de public/ são copiados para dist/, o public/sw.js disputa o caminho /sw.js com o que o VitePWA gera. O VitePWA emite /manifest.webmanifest, não /manifest.json: se esse SW legado for instalado, `cache.addAll` rejeita com 404 e a instalação falha. Também mantém `CACHE_NAME = 'task-gifts-v1'` com estratégia cache-first sem versionamento.

**Impacto.** Risco de o navegador receber um sw.js sem precache de hash (cache-first eterno) e o usuário ficar preso numa versão antiga do app. Além disso há 3 SWs onde 1 bastaria, o que confunde quem mexe em push.

**Correção.**

Apagar public/sw.js e public/sw-push.js (conferir com `grep -rn "sw.js\|sw-push" src` que só restam referências em docs). Manter só um SW conforme o achado do conflito de escopo.

**Risco da correção.** Clientes que ainda tenham o sw.js legado registrado: o plugin com autoUpdate substitui no próximo load.

**Aceite.** `ls dist/` mostra um único sw.js, vindo do workbox, e `git grep -n "sw-push"` não retorna código.

### 185. [P2] Adicionar Cache-Control imutável para /assets e no-cache para sw.js/index.html no vercel.json

- **Onde:** `vercel.json:4` · deploy-cache
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
"headers": [
  {
    "source": "/(.*)",
    "headers": [
      { "key": "X-Content-Type-Options", "value": "nosniff" },
```

**Problema.** O único bloco de headers casa '/(.*)' e só define segurança. O Vite emite /assets/*-[hash].js com hash de conteúdo, mas sem Cache-Control explícito o Vercel serve estáticos com `max-age=0, must-revalidate`, então toda navegação refaz requisição condicional de dezenas de chunks. O sw.js e o index.html, por outro lado, precisam de revalidação garantida para o autoUpdate funcionar.

**Impacto.** Mais round-trips e abertura mais lenta do app em rede móvel no uso diário. Um proxy corporativo pode reter sw.js/index.html e atrasar a propagação de correções.

**Correção.**

Acrescentar: `{ "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] }` e `{ "source": "/(sw.js|index.html|manifest.webmanifest)", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] }`. Referência: web.dev/articles/http-cache#versioned-urls.

**Risco da correção.** Se algum arquivo em /assets não tiver hash, ficaria cacheado por 1 ano. O Vite sempre põe hash, mas conferir public/.

**Aceite.** `curl -I https://task-gifts-v2.vercel.app/assets/<chunk>.js` retorna `immutable` e /sw.js retorna `no-cache`.

### 186. [P2] Tratar falha de chunk lazy após deploy (vite:preloadError) nas 87 páginas carregadas com lazy()

- **Onde:** `src/App.tsx:96` · build-runtime
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
const AdminTelemetria = lazy(() => import("./pages/AdminTelemetria"));
// busca por 'preloadError|ChunkLoadError|dynamically imported module' em src/*.ts(x), fora de testes: 0 ocorrências
```

**Problema.** Cada deploy troca os hashes de /assets e o Vercel remove os chunks antigos. Quem está com a aba aberta (gestor com dashboard o dia todo) e navega para uma rota lazy pede um chunk que dá 404, que o rewrite devolve como index.html ou 404. O `import()` rejeita com 'Failed to fetch dynamically imported module', e sem tratamento a tela fica branca ou cai no ErrorBoundary genérico. Não há listener para `vite:preloadError`.

**Impacto.** Após cada merge na main, usuários com sessão aberta veem erro ao trocar de página até recarregar manualmente.

**Correção.**

Em src/main.tsx: `window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); if (!sessionStorage.getItem('chunk-reload')) { sessionStorage.setItem('chunk-reload','1'); location.reload(); } });` (guarda contra loop). Referência: vite.dev/guide/build#load-error-handling.

**Risco da correção.** Pode perder formulário não salvo no reload; a guarda de sessão evita loop.

**Aceite.** Com uma aba aberta antes de um deploy, navegar para uma rota lazy recarrega e abre a página em vez de erro.

### 187. [P2] Aplicar o plugin @tailwindcss/typography: classes `prose` do ModuleViewer não geram CSS

- **Onde:** `tailwind.config.ts:258` · build-css
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
plugins: [tailwindcssAnimate],
// src/components/lms/ModuleViewer.tsx:153
className="prose prose-invert max-w-none"
// package.json:112
"@tailwindcss/typography": "^0.5.20",
```

**Problema.** O pacote está instalado em devDependencies (e há override para ele), mas só tailwindcssAnimate está em `plugins`. Sem o plugin, `prose` e `prose-invert` não existem: o conteúdo do módulo de trilha (HTML sanitizado com DOMPurify) renderiza sem estilo de título, lista, link e código (o preflight do Tailwind zera tudo).

**Impacto.** O colaborador que faz a trilha vê o conteúdo do módulo como texto cru, sem hierarquia de títulos nem marcadores de lista, o que prejudica a leitura e o engajamento da área de Trilhas.

**Correção.**

Em tailwind.config.ts: `import typography from "@tailwindcss/typography";` e `plugins: [tailwindcssAnimate, typography]`. Conferir ModuleViewer.tsx:153 e :160 no navegador. Referência: tailwindcss.com/docs/typography-plugin.

**Risco da correção.** Mexe no CSS global e pode alterar o visual de outros usos de `prose`; só ModuleViewer.tsx usa hoje.

**Aceite.** Um módulo com `<h2>`, `<ul>` e `<a>` aparece com tipografia no /trails/:id, e o CSS gerado contém `.prose`.

### 188. [P2] Alinhar o .env.example ao que o build exige (falta PUBLISHABLE_KEY e SENTRY_DSN; há variáveis mortas)

- **Onde:** `.env.example:8` · env
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
VITE_SUPABASE_ANON_KEY=sua-anon-key-aqui
...
VITE_BITRIX_WEBHOOK_URL=https://promobrindes.bitrix24.com.br/rest/1/seu-webhook/
VITE_APP_NAME=Sistema Empresarial
VITE_ENABLE_ANALYTICS=true
VITE_ENABLE_DEBUG=false
```

**Problema.** O build exige VITE_SUPABASE_PUBLISHABLE_KEY (scripts/ci/check-supabase-env.mjs:18) e o client lê só ela (client.ts:5). O .env.example não a lista e instrui a preencher ANON_KEY, que o próprio script chama de 'não usada em runtime'. Quem copia o exemplo toma `check-supabase-env: FAIL`. VITE_SENTRY_DSN e VITE_APP_VERSION, de fato lidos em src/main.tsx:14 e :22, também não aparecem. Já VITE_BITRIX_WEBHOOK_URL, VITE_APP_NAME, VITE_APP_ENV, VITE_ENABLE_ANALYTICS e VITE_ENABLE_DEBUG não têm leitura em src/ (grep sem resultado). Um webhook Bitrix em VITE_* iria para o bundle público.

**Impacto.** Onboarding de dev e configuração do Vercel erram a variável certa (o incidente de 11/11 repetível), e o exemplo induz a colocar um webhook secreto numa variável pública.

**Correção.**

Reescrever o .env.example com as variáveis realmente lidas: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_SENTRY_DSN (opcional), VITE_APP_VERSION (opcional), VITE_DEPLOYED_EDGE_FUNCTIONS. Apagar as 5 mortas e a seção Bitrix.

**Risco da correção.** Nenhum; é arquivo de documentação de env.

**Aceite.** `cp .env.example .env` com valores reais passa em `node scripts/ci/check-supabase-env.mjs`, e todas as chaves listadas aparecem em `grep -rn import.meta.env src`.

### 189. [P2] Carregar as fontes sem @import em CSS (cadeia bloqueante: HTML > CSS > fonts.googleapis > gstatic)

- **Onde:** `src/index.css:1` · build-perf
- **Esforço:** S · **Verificação:** não verificado individualmente

**Evidência**

```
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,500&display=swap');
// index.html:35
<!-- Fonts loaded via CSS @import in index.css -->
```

**Problema.** O index.html faz preconnect, mas as fontes vêm de um @import dentro do CSS empacotado. O navegador só descobre a requisição ao Google Fonts depois de baixar e parsear o CSS principal, o que torna a cadeia sequencial e atrasa o primeiro render do texto (LCP) no dashboard/home. Há 6 pesos de Outfit e 5 do Plus Jakarta, mais do que costuma ser usado.

**Impacto.** A home abre com atraso de fonte em rede móvel e o texto troca de fonte (CLS) quando o arquivo chega.

**Correção.**

Mover para index.html um `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?...&display=swap">` (o preconnect já existe) e remover a linha 1 do CSS; ou self-host com `@fontsource-variable/outfit` e `@fontsource-variable/plus-jakarta-sans`, o que também permite apertar a CSP (font-src 'self'). Reduzir os pesos para os realmente usados.

**Risco da correção.** Baixo; o fallback do `display=swap` já existe.

**Aceite.** O Lighthouse mostra a requisição das fontes iniciada a partir do HTML e a fonte aparece sem a cadeia @import.

### 190. [P2] Login Google (Lovable OAuth) cai no rewrite SPA do Vercel: /~oauth/initiate vira index.html

- **Onde:** `vercel.json:3` · deploy-auth
- **Esforço:** M · **Verificação:** confirmado

**Evidência**

```
{ "rewrites": [{ "source": "/((?!assets/).*)", "destination": "/index.html" }],
// node_modules/@lovable.dev/cloud-auth-js/dist/index.js:3
const DEFAULT_OAUTH_BROKER_URL = "/~oauth/initiate";
// src/pages/Auth.tsx:225
const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
```

**Problema.** O SDK inicia o login em `${origin}/~oauth/initiate`, rota que só existe no host da Lovable. Em task-gifts-v2.vercel.app o rewrite devolve index.html (200 HTML) para qualquer caminho fora de /assets/, então o broker nunca roda. O app só protege /~oauth no navegateFallbackDenylist do workbox (vite.config.ts:87), o que não ajuda no Vercel. Inferido do código; confirmar com `curl -si https://task-gifts-v2.vercel.app/~oauth/initiate` e ver content-type text/html. Se o botão Google estiver visível, falha com 'Erro ao fazer login com Google'.

**Impacto.** O botão 'Entrar com Google' da tela de Auth provavelmente não funciona em produção, e o colaborador que depende dele fica sem acesso.

**Correção.**

Fix viável e de baixo risco técnico (src/integrations/supabase/client.ts:11-17 não desliga detectSessionInUrl, default true + PKCE, então o retorno em window.location.origin é processado sozinho). Passos: (1) imediato, sem depender do dono — esconder o botão atrás do mesmo padrão do passkey (flag de env, ex. VITE_GOOGLE_OAUTH_ENABLED, ou remover <GoogleOAuthButton> de src/pages/Auth.tsx:302) para não deixar botão morto na tela de login; (2) definitivo — habilitar o provider Google no Supabase eidsaqymojyuhprobfpn e cadastrar os redirect URLs (https://task-gifts-v2.vercel.app e localhost), e trocar Auth.tsx:225 por supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } }); (3) só então remover src/integrations/lovable/index.ts e a dep "@lovable.dev/cloud-auth-js" de package.json:43 — ATUALIZANDO bun.lock (CI e Vercel usam bun.lock) — e NÃO tocar em "lovable-tagger" (package.json:134, plugin do Vite, dep diferente). Observar que src/integrations/lovable/index.ts:1 diz "auto-generated by Lovable", então o arquivo pode ser recriado se o editor da Lovable rodar sobre o repo. Não é preciso mexer em vercel.json nem no navigateFallbackDenylist de vite.config.ts:87.

**Risco da correção.** Exige configuração do provider no painel do Supabase (decisão do dono) e dos redirect URLs permitidos.

**Aceite.** Clique em 'Entrar com Google' em produção abre o consentimento do Google e volta autenticado. `curl` em /~oauth/initiate deixa de ser relevante.

<details><summary>Veredito da verificação</summary>

Trecho confirmado literalmente: vercel.json:3 tem "rewrites": [{ "source": "/((?!assets/).*)", "destination": "/index.html" }] (só exclui assets/); node_modules/@lovable.dev/cloud-auth-js/dist/index.js:3 define DEFAULT_OAUTH_BROKER_URL = "/~oauth/initiate", usado em :87 (config.oauthBrokerUrl ?? DEFAULT), e createLovableAuth em :181 só faz createAuth(config) — src/integrations/lovable/index.ts:5 chama createLovableAuth() sem config, então a URL é relativa ao host. Nenhuma rota /~oauth em src/App.tsx (grep sem resultado) e nenhum guard: o botão em src/pages/Auth.tsx:302 é renderizado sem flag, ao contrário do passkey em :305 (isFunctionDeployed("passkey-auth")). Logo o login Google em task-gifts-v2.vercel.app navega para o index.html do SPA e morre no NotFound. Duas imprecisões do achado: (a) no caminho normal (fora de iframe) o SDK faz window.location.href = `${oauthBrokerUrl}?...` e retorna { error: null, redirected: true }, portanto NÃO aparece o toast "Erro ao fazer login com Google" (Auth.tsx:226 só dispara em iframe/popup) — o usuário cai no NotFound; (b) o impacto "colaborador fica sem acesso" não se sustenta: o mesmo broker quebrado serve cadastro e login, então nenhuma conta só-Google pode existir em produção, e e-mail/senha funciona na mesma tela. Confirmação por HTTP real NÃO VERIFICADA (curl à produção bloqueado pelo proxy, código 000), mas o rewrite + ausência de rota bastam.

</details>

---

## Anexo A — backlog fora das 190 etapas

Mesma auditoria, severidade menor; nenhum passou por verificação individual.

| # | Sev | Esf | Etapa | Onde |
| --- | --- | --- | --- | --- |
| A1 | P2 | M | Grids com grid-cols-3/4/7 sem breakpoint responsivo | `src/components/auth/TwoFactorSetup.tsx:179` |
| A2 | P2 | M | Touch targets abaixo de 24/44px: icon-xs, botoes h-6 e Checkbox 16px | `src/components/ui/button.tsx:35` |
| A3 | P2 | M | Textos de 8-10px em CTAs e rotulos principais (387 ocorrencias) | `src/pages/Shop.tsx:260` |
| A4 | P2 | M | Titulo por rota ausente em ~43 das 87 paginas, incluindo Auth, recuperar/redefinir senha e detalhe de trilha | `src/pages/Auth.tsx:94` |
| A5 | P2 | M | Fontes do Google via @import em CSS bloqueiam renderizacao e nao sao precacheadas | `src/index.css:1` |
| A6 | P2 | M | Streak de pontualidade: regra de fim de semana/feriado e leitura-escrita não atômica | `src/services/attendanceService.ts:193` |
| A7 | P2 | M | Tipar as RPCs de economia e regenerar types.ts em vez de (supabase as any) | `src/services/profilesService.ts:174` |
| A8 | P2 | M | Registrar goal_templates (e demais tabelas fora do types.ts) em vez de `as never` | `src/components/admin/GoalsManager.tsx:50` |
| A9 | P2 | M | Padronizar contrato de erro dos services (hoje alguns lançam, outros devolvem [] ou null) | `src/services/profilesService.ts:147` |
| A10 | P2 | M | Remover as 3 camadas paralelas de notificação de conquista (Gamification/AchievementNotification/useAchievements local) | `src/contexts/GamificationContext.tsx:115` |
| A11 | P2 | M | Calcular o ranking do usuário no banco, não baixando todos os perfis | `src/hooks/useUserRank.ts:31` |
| A12 | P2 | M | Criar um registro único de navegação (rotas + rótulo + ícone) para sidebar, drawer, paleta e busca | `src/components/AppSidebar.tsx:71` |
| A13 | P2 | M | Decidir o destino de 8 módulos de lib/services só referenciados por testes (feature inalcançável) | `src/lib/warAutoHooks.ts:17` |
| A14 | P2 | M | Não tratar o lockout de login como controle de segurança no cliente | `src/hooks/useLoginLockout.ts:28` |
| A15 | P2 | M | Trocar os testes que reimplementam a função dentro do próprio teste por imports do código real | `src/test/external-db-bridge.test.ts:5` |
| A16 | P2 | M | Trocar o mock encadeado por fila de resultados (mockResolvedValueOnce) por um builder do supabase por tabela | `src/tests/unit/shop.test.ts:6` |
| A17 | P2 | M | Ativar noUnusedLocals/noUnusedParameters (468 erros medidos) e reativar no-unused-vars | `tsconfig.app.json:20` |
| A18 | P2 | M | Definir VITE_APP_VERSION e publicar source maps no Sentry (release hoje é undefined e o bundle é minificado) | `src/main.tsx:22` |
| A19 | P2 | M | Revisar manualChunks e precache: 'vendor' catch-all e pdf/excel entram no precache de todo usuário | `vite.config.ts:91` |
| A20 | P2 | L | Mover a orquestração de kudos (XP, notificação, missão do destinatário) para o servidor | `src/services/kudosService.ts:169` |
| A21 | P2 | L | react-hook-form + zod só em 2 telas; schemas centrais quase sem uso | `src/lib/validations.ts:1` |
| A22 | P2 | L | Tirar a orquestração de 7 passos do giveKudos do cliente | `src/services/kudosService.ts:169` |
| A23 | P2 | L | Cobrir os 62 de 99 services sem nenhum teste, começando por questsService, attendanceService, socialFeedService e luckyWheelService | `src/services/questsService.ts:1` |
| A24 | P3 | S | Endurecer o CSP: faltam object-src, base-uri e form-action, e frame-src permite youtube.com padrão | `vercel.json:15` |
| A25 | P3 | S | Não armazenar o JWT do Supabase em localStorage sem mitigação de XSS e sem limpar caches no logout | `src/integrations/supabase/client.ts:12` |
| A26 | P3 | S | Limpar o arquivo do bucket quando a criação do job do AI Course Builder falha | `src/services/aiCourseBuilderService.ts:52` |
| A27 | P3 | S | Remover o setSession manual do hash e deixar o supabase-js tratar o callback | `src/pages/Auth.tsx:89` |
| A28 | P3 | S | Envolver o acesso ao kill-switch em try/catch como o resto do módulo | `src/lib/edgeAvailability.ts:104` |
| A29 | P3 | S | Não semear o cache de notificações com lista de um item antes do carregamento inicial | `src/hooks/useNotifications.ts:53` |
| A30 | P3 | S | Validar o destino de ?redirect= para ser caminho interno | `src/pages/Auth.tsx:107` |
| A31 | P3 | S | Revisar swipe-back que duplica o gesto nativo e usa goBack obsoleto | `src/hooks/useSwipeNavigation.ts:48` |
| A32 | P3 | S | Restringir atalhos G+tecla (modificadores, diálogos, rotas de gestão) | `src/hooks/useKeyboardShortcuts.ts:97` |
| A33 | P3 | S | Check-ins: loading em texto puro 'Carregando...' e nenhum estado de erro | `src/pages/Checkins.tsx:110` |
| A34 | P3 | S | Dialog de confirmação de resgate pode ser fechado enquanto a compra está em andamento | `src/pages/Shop.tsx:195` |
| A35 | P3 | S | GlobalErrorBoundary mostra error.message a todos em produção apesar do rótulo '(dev)' | `src/components/GlobalErrorBoundary.tsx:53` |
| A36 | P3 | S | Não forçar scroll-behavior: smooth quando o usuário pede menos movimento | `src/index.css:150` |
| A37 | P3 | S | Definir width/height (e decoding/fetchpriority) nas imagens do catálogo da loja e do logo para evitar layout shift | `src/components/shop/RewardCard.tsx:109` |
| A38 | P3 | S | Trocar a barra de progresso fake do TopLoadingBar por indicador de transição real | `src/components/navigation/TopLoadingBar.tsx:31` |
| A39 | P3 | S | Regra global anti-zoom iOS com !important so cobre <=768px e tipos parciais | `src/index.css:1199` |
| A40 | P3 | S | Sem tratamento de teclado virtual (visualViewport / interactive-widget) | `index.html:5` |
| A41 | P3 | S | Grafico de pizza ENPS em caixa fixa de 200x200 ao lado de legenda | `src/components/admin/enps/ENPSSubComponents.tsx:220` |
| A42 | P3 | S | Hover de framer-motion/onMouseEnter usado para estado visual critico sem equivalente touch | `src/components/shop/RewardCard.tsx:37` |
| A43 | P3 | S | Padding da area principal no mobile e inconsistente (pb-20 vs pb-24, sem safe-area) | `src/components/mobile/MobilePageLayout.tsx:85` |
| A44 | P3 | S | theme_color incoerente: laranja no HTML, indigo no manifest, roxo na pagina offline | `index.html:23` |
| A45 | P3 | S | Imagem OG sem dimensoes/alt e twitter:image:alt ausentes; SEOHead tambem nao os atualiza | `index.html:42` |
| A46 | P3 | S | JSON-LD global declara 'WebApplication' gratuita (price 0) para um app interno autenticado | `index.html:58` |
| A47 | P3 | S | Fundo /grid.svg referenciado em 3 componentes UI nao existe em public/ | `src/components/ui/lucky-drop.tsx:160` |
| A48 | P3 | S | Titulos manuais com sufixos inconsistentes (Gamificacao / Campanhas / Task Gifts) e sem escape de contexto | `src/pages/SalesCampaigns.tsx:31` |
| A49 | P3 | S | Tirar toast/UI das camadas de service e centralizar mensagens de erro | `src/services/activityReactionsService.ts:100` |
| A50 | P3 | S | Extrair defaults e números mágicos de recompensa (XP/moedas) para constantes | `src/components/admin/PositionsManager.tsx:52` |
| A51 | P3 | S | Evitar console.warn direto e upsert de perfil no cliente em leaguesService | `src/services/leaguesService.ts:108` |
| A52 | P3 | S | Quebrar skeleton.tsx (700 linhas, 35 exports) por domínio | `src/components/ui/skeleton.tsx:5` |
| A53 | P3 | S | Remover opções mortas do tsconfig.json raiz (files: [] ignora noUnusedLocals: true) | `tsconfig.json:5` |
| A54 | P3 | S | Corrigir o nome e a cadência do workflow de contexto (10 min declarado, cron de hora em hora) | `.github/workflows/contexto.yml:45` |
| A55 | P3 | S | Tirar Sentry/analytics/manifest do filtro de erros de console do smoke | `tests/e2e/smoke.spec.ts:18` |
| A56 | P3 | S | Revisar vmThreads e testTimeout de 60 s no vitest | `vitest.config.ts:18` |
| A57 | P3 | S | Rodar typecheck no pre-commit e alinhar com bun | `.husky/pre-commit:2` |
| A58 | P3 | S | Regravar dependabot.yml sem BOM e sem mojibake nos comentários | `.github/dependabot.yml:1` |
| A59 | P3 | S | Fixar versões de runtime (engines, .nvmrc, bun do CI) alinhadas ao Vercel Node 24 | `package.json:119` |
| A60 | P3 | S | Remover dependências mortas: lovable-tagger, @types/dompurify (stub) e o md-to-pdf que arrasta puppeteer | `package.json:134` |
| A61 | P3 | S | Remover `poolOptions.vmThreads.useAtomics` do vitest.config.ts (opção inexistente no Vitest 5) | `vitest.config.ts:23` |
| A62 | P3 | S | Dar ao guard de build um bloqueio para allowlist de edge vazia e cobrir build:dev | `scripts/ci/check-supabase-env.mjs:18` |
| A63 | P3 | S | Completar a CSP com base-uri, form-action e object-src e conferir o manifest PWA (theme_color, ícones maskable) | `vercel.json:18` |
| A64 | P3 | M | Tipar as RPCs em vez de usar (supabase as any).rpc | `src/services/profilesService.ts:120` |
| A65 | P3 | M | Consolidar /security e /security-dashboard | `src/App.tsx:230` |
| A66 | P3 | M | Fazer o scroll da Index funcionar com restauração por window | `src/pages/Index.tsx:167` |
| A67 | P3 | M | Reações no feed sem tratamento de erro nem atualização otimista | `src/components/ActivityReactions.tsx:34` |
| A68 | P3 | M | Toast: botão de fechar só aparece com hover; há dois Toasters montados | `src/components/Providers.tsx:52` |
| A69 | P3 | M | Eliminar texto informativo de 8-11px (468 usos em 133 arquivos) | `src/components/StatsGrid.tsx:199` |
| A70 | P3 | M | Quebrar o componente Pdi() de 440 linhas e o ExecutiveMonthlyReport() de 625 linhas | `src/pages/Pdi.tsx:58` |
| A71 | P3 | M | Trocar supabase.auth.getUser() por userId do contexto nos services | `src/services/checkinsService.ts:70` |
| A72 | P3 | M | Reduzir boilerplate de rotas em App.tsx (83x ProtectedRoute + PageTransition) e o re-mount por pathname | `src/App.tsx:223` |
| A73 | P3 | M | Revisar a política de retries/projetos do Playwright (retries 2 escondem flake; só Chromium desktop) | `playwright.config.ts:7` |
| A74 | P3 | M | Unificar src/test e src/tests/unit e padronizar nomes (simulation/test) | `vitest.config.ts:39` |
| A75 | P3 | L | Tirar acessos diretos ao supabase de páginas, componentes e hooks (94 .from() fora de services) | `src/pages/PersonalStats.tsx:33` |
| A76 | P3 | L | Habilitar noUncheckedIndexedAccess em etapas (1105 erros medidos) nas pastas de dinheiro | `tsconfig.app.json:18` |

## Anexo B — achados descartados na verificação

O revisor cético refutou (trecho inexistente, já tratado em outro lugar, severidade inflada ou correção errada). Ficam registrados para não voltarem como achado novo.

### B1. Gerar backup codes com crypto.getRandomValues em vez de Math.random

`src/services/twoFactorService.ts`

O trecho existe e é literalmente o citado — `/home/user/Task_Gifts_V2/src/services/twoFactorService.ts:29`: `const code = Math.random().toString(36).substring(2, 8).toUpperCase();` (6 chars base36 ≈ 31 bits; medi 200k gerações em node, tamanho mínimo 6). Mas a severidade P1 e o impacto descrito não se sustentam neste código:

1) Não existe caminho para um atacante adivinhar o código de OUTRO usuário. A validação é 100% client-side e lê a própria linha: `twoFactorService.ts:138-159` faz `supabase.from("user_two_factor").select("totp_secret, backup_codes, is_enabled").eq("user_id", userId).single()` e compara em JS (`data.backup_codes?.includes(token.toUpperCase())`, linha 149). O RLS permite só a própria linha: `supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1354` — `CREATE POLICY "Users can view their own 2FA settings" ON public.user_two_factor ... FOR SELECT TO authenticated USING ((auth.uid() = user_id));`. Sem leitura/validação server-side da linha alheia, não há oráculo para brute-force dos códigos.

2) O fator de reserva que o achado quer proteger já é nulo por um bug muito maior, no mesmo arquivo: `twoFactorService.ts:144-146` — `if (error || !data?.is_enabled) { return true; // 2FA not enabled, allow access }`. E em `/home/user/Task_Gifts_V2/src/pages/Auth.tsx:160-166` o login faz `await supabase.auth.signOut(); setPendingUserId(data.user.id); setView("2fa-verify")` ANTES de verificar — ou seja, quando `handle2FAVerify` (Auth.tsx:203) chama `verifyToken`, a sessão já não existe, `auth.uid()` é null, o `.single()` volta erro e a função retorna `true` para QUALQUER código; em seguida `signIn(email, password)` (Auth.tsx:204-205) conclui o login. O gate de 2FA no login é fail-open e, por ser client-side, contornável só com a senha. Trocar o PRNG não muda nada desse risco.

3) A correção proposta está incompleta/imprecisa: `crypto.getRandomValues` exige contexto seguro (ok em produção HTTPS, mas quebraria em `http://` não-localhost) e não garante unicidade — o aceite exige "8 códigos únicos", que o laço atual não checa (`twoFactorService.ts:26-33`). O aceite também fala em ">=10 caracteres" sem que nada no app valide tamanho; é critério arbitrário, não requisito do sistema.

Conclusão: a troca de `Math.random` por `crypto.getRandomValues` é higiene válida e barata (S), mas é P3 — não P1 — enquanto a verificação de 2FA continuar client-side e fail-open. Priorizar o PRNG antes disso dá falsa sensação de correção.

Sobre a pergunta do dono: NADA foi criado nem comitado. Esta execução foi somente leitura (Read/grep/node) no commit 6bde6fc da `main`; nenhuma branch, commit, PR ou arquivo de plano foi gerado no repositório.

### B2. Tornar o resgate de missão atômico e idempotente (claim condicional + RPC)

`src/services/missionsService.ts`

Nota ao pedido do dono: nada foi criado nem commitado nesta execução — só leitura de código/migrations.

O trecho existe literalmente (`src/services/missionsService.ts:204` `if (typedProgress.claimed) throw new Error("Already claimed");` e `:210-213` `await supabase.from("user_mission_progress").update({ claimed: true }).eq("id", progressId);`), mas as DUAS consequências centrais do achado são falsas no banco atual:

1) "Resgata a mesma recompensa duas vezes" — IMPOSSÍVEL. `supabase/migrations/20261230000000_economia_valor_no_servidor.sql:43-50` cria `public.economy_grants (... UNIQUE (user_id, kind, source_id, credit))`, e `economy_credit` (mesma migration, :241-251) começa com `INSERT INTO public.economy_grants (...) VALUES (p_user_id, p_kind, p_source_id, p_credit, 0) ON CONFLICT (user_id, kind, source_id, credit) DO NOTHING;` + `IF NOT FOUND THEN ... RETURN QUERY SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE`. `claimReward` chama `addXp(..., { kind: 'mission', sourceId: progressId })` (:217) e `addCoins(..., { kind: 'mission', sourceId: progressId })` (:220), que viram `rpc("add_xp"/"add_coins", { p_kind, p_source_id })` (`src/services/profilesService.ts:174-181` e `:205-209`). Dois cliques/duas abas = mesma chave `(user, 'mission', progressId, 'xp'|'coins')` → o 2º resgate paga zero. O valor também não vem mais do cliente: `add_xp`/`add_coins` perderam o parâmetro de valor (`DROP FUNCTION IF EXISTS public.add_xp(uuid, integer, text);`, :315) e o valor é lido de `department_missions` dentro de `economy_reward_source` (:125-131).

2) "Se o UPDATE for barrado por RLS (0 linhas, sem erro), o crédito ocorre mesmo assim" — FALSO. `economy_reward_source(p_kind='mission')` exige o fato: `FROM public.user_mission_progress ump JOIN public.department_missions m ... WHERE ump.id::text = p_source_id AND ump.claimed` (:127-131); se `claimed` continuar `false`, `v_owner IS NULL` e `economy_credit` faz `DELETE FROM public.economy_grants ...` e retorna `0, TRUE` (:257-266). Sem claim, sem crédito.

Também cai o risco implícito de progresso duplicado: a tabela tem `UNIQUE(user_id, mission_id, period_start)` (`supabase/migrations/20251213020807_83148b3d-b345-40e8-9a18-ba77584c933a.sql:33`).

O que SOBRA de real (e por isso P2, não P1):
- Erro do UPDATE não checado (:210-213, sem `error`/`select`): se o update falhar, o código segue, os créditos são recusados pelo banco e o `onSuccess` do hook mostra `toast.success("🎉 Recompensa coletada! +X XP")` (`src/hooks/useMissions.ts:85-87`) sem nenhum crédito. Mentira na UI.
- Crédito parcial irrecuperável: se `addXp` passar e `addCoins` falhar (ou o navegador cair entre as duas), a linha fica `claimed=true` e a retentativa morre em `:204` com "Already claimed" — as coins são perdidas para sempre, embora `economy_credit` seja idempotente e aceitaria a retentativa. É perda de recompensa (1 missão), não pagamento dobrado.
- `current_value` em read-modify-write (`:174` `Math.min(progress.current_value + increment, target_value)`): perda de incremento sob concorrência real (p.ex. `kudosService.ts:252-253` incrementando dois usuários, `trailsService.ts:268-269` duas chamadas em sequência). Progresso mais lento, sem efeito em dinheiro.

Achado colateral que vale mais que este (não relatado antes, mesmo arquivo de migration): `economy_reward_source` para `'mission'` checa só `ump.claimed` e NÃO `completed_at IS NOT NULL` (:131) — diferente de `'seasonal'`, que checa `usp.claimed AND usp.completed_at IS NOT NULL` (:116-117) e de `'quest'` (`qa.completed_at IS NOT NULL`, :123). Como o RLS de UPDATE é `USING ((user_id = auth.uid()))` sem `WITH CHECK` (`supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1337`), quem sabe usar a API pode marcar `claimed=true` na própria linha e cobrar XP/coins de missão não concluída. NÃO VERIFICADO se `GRANT UPDATE ... TO authenticated` existe em produção (a migration de congelamento só lista `GRANT DELETE`, :1522) — exige query no banco para fechar. Esse é o item que merece P1, não o race do claim.

### B3. Criar um mapeador central de PostgrestError (23505, 42501, PGRST116) e usá-lo nos fluxos do dia a dia

`src/services/trailsService.ts`

O trecho existe literal em src/services/trailsService.ts:167-174 ("async enrollInTrail(...)" ... "if (error) throw error;"), mas a premissa central do achado — "a UI mostra a mensagem crua do Postgres ('duplicate key value violates unique constraint ...')" — é FALSA. Já existe mapeador central: src/lib/errorMessages.ts:30 tem `"duplicate key": "Este registro já existe."` e errorMessages.ts:25 `"permission denied": "Você não tem permissão para esta ação."`, aplicados por `getErrorMessage` (linhas 41-62, match por substring, case-insensitive) via `showErrorToast` (linhas 66-74). O caminho do enroll usa exatamente isso: src/hooks/useTrails.ts:69-71 `onError: (error: Error) => { showErrorToast(error, "inscrever na trilha"); }` — logo o 23505 já vira "Erro ao inscrever na trilha / Este registro já existe." em PT-BR. Os outros 3 pontos citados também não vazam texto cru: useKudos.ts:113-119 `onError: () => { toast({ title: "Erro ao enviar reconhecimento", description: "Tente novamente mais tarde." ...` (texto fixo PT-BR, giveKudos em kudosService.ts:169-180); useTrails.ts:126-128 `onError: () => { toast.error("Erro ao completar módulo"); }` cobre o PGRST116 de completeModule (trailsService.ts:239-250); e getOrCreateProgress (missionsService.ts:143-157) é chamado dentro de try/catch em trailsService.ts:267-270. O duplo clique também já tem guarda de UI: TrailDetail.tsx:391 `disabled={enrollMutation.isPending}` e LearningTrails.tsx:36/216 `isEnrolling={enrollingTrailId === trail.id}`. Dois erros factuais adicionais no achado: (1) "grep por 42501 em src/ retorna zero" é falso — src/test/rls.test.ts:44 `expect(['42501','PGRST204']).toContain(error?.code)`, rls.test.ts:59 e src/test/rpcAccess.test.ts:34-96 usam o código; (2) assignQuest (questsService.ts:182-186) não sofre corrida de 23505: em supabase/migrations/20251212195545_...sql:39-40 `CREATE TABLE public.quest_assignments` só tem PRIMARY KEY, sem UNIQUE(quest_id,user_id) — ao contrário de trail_enrollments, que tem `UNIQUE(user_id, trail_id)` em supabase/migrations/20251213011346_...sql:50. Ou seja, a correção proposta (tratar 23505 como idempotente em assignQuest) não se aplica, e o aceite "duas inscrições simultâneas ... uma só linha" para quests exigiria migration, não mapeamento de erro. Resíduo real e estreito: a variante de RLS cujo texto é "new row violates row-level security policy for table ..." não casa com nenhum padrão de ERROR_MESSAGES e escapa pelo fallback de errorMessages.ts:58-60 (`if (errorString.length < 100 && !errorString.includes("Error:")`) aparecendo em inglês; idem "JSON object requested, multiple (or no) rows returned" nos hooks que usam showErrorToast. Além disso useAssignQuest (src/hooks/useQuests.ts:187-196) não tem `onError` nenhum. Isso é cobertura faltante em um mapeador que já existe, não ausência de mapeador: P3, não P1, e criar src/lib/postgrestError.ts duplicaria errorMessages.ts.

### B4. Filtrar ou remover o realtime sem filtro em audit_logs que refaz o feed a cada evento do sistema

`src/hooks/useSocialFeed.ts`

O trecho existe como descrito (src/hooks/useSocialFeed.ts:23-37: `.channel("social-feed-realtime").on("postgres_changes", { event: "INSERT", schema: "public", table: "audit_logs" }, () => { queryClient.invalidateQueries({ queryKey: socialFeedKeys.all }); })`), e o feed está montado no dashboard de todo usuário (src/components/dashboard/DashboardLeftColumn.tsx:75 `<SocialFeed limit={10} />`) — logo a premissa "muitos clientes com o canal aberto" é real. Mas o MECANISMO do achado está errado em dois pontos, e a magnitude não se sustenta:

1) "Todo cliente recebe o evento de qualquer usuário" é falso. `audit_logs` tem RLS e as políticas de produção limitam SELECT ao próprio registro para usuário comum — supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:768 `CREATE POLICY "Users can view own audit logs" ON public.audit_logs AS PERMISSIVE FOR SELECT TO public USING ((auth.uid() = user_id));`, com amplo só para admin (linha 762, `has_role(auth.uid(), 'admin')`) e time para manager (linha 764). O Realtime aplica RLS por assinante em `postgres_changes`, então o usuário comum no dashboard recebe INSERT apenas dos SEUS próprios eventos — não N × eventos/min do sistema. A explosão ficaria restrita a admin (e manager, no escopo do time), que são poucos.

2) Não há evidência de que o canal entregue qualquer evento: `audit_logs` não aparece em nenhum `ALTER PUBLICATION supabase_realtime ADD TABLE` do repo (grep em supabase/migrations/: 20 tabelas adicionadas — activity_reactions, notifications, kudos, security_alerts etc. — e zero ocorrências de audit_logs). Sem estar na publication, o `.on("postgres_changes", ... table: "audit_logs")` é código morto e o impacto é zero. NÃO VERIFICADO em produção: nesta sessão não há MCP do projeto `eidsaqymojyuhprobfpn` (só os MCPs de CRM/Catálogo/Zapp, que são outros bancos), então não pude consultar `pg_publication_tables`.

3) Metade da correção proposta já existe. O parte "em RealTimeAnalytics, só ligar o canal para admin" é redundante: a rota é admin-only em src/App.tsx:236 `<Route path="/analytics" element={<ProtectedRoute requiredRole="admin">...<RealTimeAnalytics /></ProtectedRoute>} />`, o canal é gated por `isLive` (src/pages/RealTimeAnalytics.tsx:47-48) e já existe fallback de polling de 30s (linhas 54-57 `setInterval(() => { refetch(); ... }, 30000)`). A linha 49 citada confere, inclusive o `useRecentAuditLogs(1000)` na linha 43.

4) A sugestão de "trocar por uma tabela/visão própria de atividades" é desproporcional e esconde o problema maior que está no mesmo arquivo: pela mesma RLS, `socialFeedService.getRecentActivities` (src/services/socialFeedService.ts:69-74, `.from("audit_logs").select("*").in("action", relevantActions)`) devolve só os registros do próprio usuário para quem não é admin/manager — ou seja, o feed "social" não é social em produção. Isso sim é achado separado, não este.

Resta um defeito real, mas pequeno: ausência de debounce no invalidate. Sem evidência de entrega do evento e com a amplificação restrita a admin, P1 é inflado.

Observação ao pedido do dono: nada foi criado nem commitado nesta etapa — este passo é só revisão, não houve edição, branch, commit ou PR.

### B5. Remover o redirect cego de /reset-password para quem tem sessão

`src/App.tsx`

Observação sobre o pedido do dono: eu não criei nem comitei plano nenhum nesta execução — sou subagente de revisão, `git status --porcelain` em `main` (6bde6fc) voltou vazio e nenhum arquivo foi tocado.

O trecho existe literal em `/home/user/Task_Gifts_V2/src/App.tsx:226`: `<Route path="/reset-password" element={user ? <Navigate to="/" replace /> : <PageTransition><ResetPassword /></PageTransition>} />`. O que é falso é a premissa e, com ela, a severidade e o impacto.

1) Não existe fluxo de recuperação por e-mail do Supabase neste app. `grep -rn "resetPasswordForEmail" src supabase` não retorna nada; o único `generateLink` é `type: "magiclink"` em `supabase/functions/passkey-auth/index.ts:417`. `src/pages/ForgotPassword.tsx:45` chama a RPC `request_password_reset_by_email` ("A RPC registra o pedido e não informa se o e-mail tem conta") e a tela diz "Quem libera a redefinição é o seu gestor" (`ForgotPassword.tsx:85-86`). O link entregue é `?token=`: `src/components/admin/PasswordResetApprovalPanel.tsx:79` → `setApprovedLink(`${window.location.origin}/reset-password?token=${result.reset_token}`)` (igual em :202). Logo nunca há evento PASSWORD_RECOVERY nem hash `type=recovery` em produção — "a recuperação por e-mail fica inutilizável" e "cai logado no dashboard sem ter trocado a senha" não acontecem.

2) O caso normal já funciona: quem pede reset está deslogado (`ForgotPassword.tsx:26-28` também manda logado para "/"), e com `user === null` o ternário renderiza `ResetPassword`, que trata o token em `src/pages/ResetPassword.tsx:73-76` e redefine via RPC em :126-139.

3) Sobra um bug real, mas estreito: usuário com sessão viva em outra aba/dispositivo que abre `/reset-password?token=<uuid>` é jogado para "/" por App.tsx:226 antes de o componente ver o token. `src/hooks/useAuth.tsx:29-46` seta `user` tanto no `getSession()` inicial quanto em qualquer `onAuthStateChange`, então o `Navigate` dispara de fato. Isso é P2, não P0 — não bloqueia o fluxo principal e não há perda de dado.

4) A correção proposta está errada para o único caso que sobra. Ela delega a decisão ao `ResetPassword.tsx:40-51`, cujo `isRecovery` é `session?.user && (hash type === "recovery" || session.user.recovery_sent_at)` — no fluxo `?token=` não há hash e `recovery_sent_at` não é setado (nada chama recovery do Supabase), então `checkAuth` faria `navigate("/", { replace: true })` igual. O redirect continuaria. A alternativa de ouvir `PASSWORD_RECOVERY` em `useAuth` também não resolve, porque esse evento nunca ocorre aqui.

Não há teste cobrindo isso: `grep -rln "ResetPassword" src/**/*.test.* tests` não retorna nada.

### B6. Fazer requiredRole respeitar hierarquia (admin satisfaz manager)

`src/hooks/useRBAC.ts`

Nesta execução eu NÃO criei nem comitei nada no repositório (só leitura; nenhuma branch, commit ou PR) — a revisão abaixo é o resultado.

O trecho existe literalmente, mas o achado está (a) tratado em produção por outro caminho e (b) com correção errada.

1) Trecho confere. src/hooks/useRBAC.ts:172-174: `const hasRole = useCallback((role: AppRole): boolean => { return roleKeys.includes(role); }, [roleKeys]);` e :164-167 `const isManager = useMemo(() => roleKeys.includes("admin") || roleKeys.includes("manager") || highestLevel >= 40, ...)`. canAccess usa igualdade exata em :219-221 (`if (requiredRole) { checks.push(hasRole(requiredRole)); }`), e ProtectedRoute delega tudo a canAccess (src/components/rbac/ProtectedRoute.tsx:52 e :103 `const hasAccess = canAccess(accessOptions);`). Rotas manager confirmadas em src/App.tsx:232-234, 271, 276-278, 284.

2) Já é tratado: canAccess tem bypass em useRBAC.ts:206 `if (permissions.includes("admin.full")) return true;`, e o seed do RBAC dá TODAS as permissões ao role admin — supabase/migrations/20251231125900_49faed3d-039a-4937-836e-021eda0dc415.sql:129-134: `-- Admin recebe todas as permissões / INSERT INTO role_permissions (role_id, permission_id) SELECT v_admin_id, id FROM permissions ON CONFLICT DO NOTHING;` (com `('admin.full', ...)` na linha :111). Logo um usuário com role 'admin' carrega admin.full via useRBAC.ts:68-96 e passa em qualquer requiredRole. O próprio achado admite isso ("a menos que tenha a permissão admin.full") e marca o impacto como NÃO VERIFICADO. NÃO VERIFICADO do meu lado também: o MCP do banco de produção (eidsaqymojyuhprobfpn) não está disponível nesta sessão, então não confirmei role_permissions ao vivo; AGENTS.md avisa que o ledger de migrations não é rastreado. Sobra uma inconsistência de código (hasRole exato vs isManager hierárquico), sem impacto provado → P3, não P1.

3) A correção proposta está errada: `roleInfos` NÃO contém o nível de todos os roles, só dos roles do usuário — useRBAC.ts:55-61 `fetchRoleInfos` faz `.from("roles").select("id, key, name, description, level").in("key", roleKeys)`. Então `levelOf("manager")` sai undefined justamente para quem não é manager, que é o caso a resolver. Comparar por nível também amplia além do pedido: pelo seed (migration 20251225230238, linhas :110-115) hr_manager tem level 60 e passaria em todas as rotas 'manager'. E mexer em hasRole('manager') quebraria a semântica usada em src/pages/SalesCampaigns.tsx:28 e src/pages/BoardTrailPage.tsx:206.

### B7. Corrigir deep link de push de segurança que cai em rota só-admin

`src/hooks/useSecurityPushNotifications.ts`

O trecho existe (src/hooks/useSecurityPushNotifications.ts:77-81: `data: { type: 'new_device', alertId: alert.id, url: '/security?tab=devices' },`), mas o PROBLEMA e o IMPACTO descritos são falsos nas duas pontas:

1) Esse `data.url` é inerte nesse caminho. A notificação é criada em primeiro plano por `showNotification` de src/hooks/usePushNotifications.ts:73-88, que faz `const notification = new Notification(title, {...options})` e `notification.onclick = () => { window.focus(); notification.close(); };` — nunca lê `data.url` nem navega. Notificação criada com `new Notification()` na página não dispara o `notificationclick` do service worker (public/sw.js:106, public/push-sw.js:24). Logo o clique não leva a lugar nenhum, muito menos a "Acesso Negado".

2) O colaborador comum nunca roda esse hook. `useSecurityPushNotifications` só é montado em src/pages/SecurityDashboard.tsx:52 e, indiretamente, em src/components/security/SecurityNotificationsToggle.tsx:12, usado apenas em src/pages/SecurityDashboard.tsx:146 — e `/security-dashboard` é `<ProtectedRoute requiredRole="admin">` (src/App.tsx:287). Só admin, já dentro da tela de segurança, recebe "Novo dispositivo detectado".

O que sobra de verdade (menor): `/security` é admin-only (src/App.tsx:230 → RateLimitDashboard) e src/pages/RateLimitDashboard.tsx:247 usa `<Tabs defaultValue="alerts">` com abas apenas `alerts|blocked|attempts|sessions|rules` (l.249-273), sem `useSearchParams` e sem aba `devices` nem `admin` — então `?tab=devices` (l.80) e `?tab=admin` (l.155, l.183) são strings mortas e `?tab=alerts` (l.66, l.107) acerta a aba só por coincidência do default. Para o admin, nada visível quebra hoje.

O único caso com impacto real de usuário NÃO está na linha 80: src/lib/pushDevices.ts:435 (`url: "/security?tab=devices"` em `buildRevocationBroadcast`) chega a src/services/pushSubscriptionService.ts:388-399, que invoca a edge `push-device-revoked` (presente em VITE_DEPLOYED_EDGE_FUNCTIONS no .env) passando `url`. Esse é push real, consumido por public/push-sw.js:26 (`const target = event.notification.data?.url ?? "/"`), e vai para o dono do dispositivo — que pode ser colaborador comum, já que a lista de dispositivos dele fica em `/profile` (src/pages/Profile.tsx:239 `<PushDeviceList />`, rota sem role em src/App.tsx:231). Aí sim o clique cai em rota admin. Severidade rebaixada para P2 e correção reescrita para esse caminho.

### B8. Quiz diário: falha ao salvar pontuação é totalmente silenciosa

`src/hooks/useQuizScores.ts`

O trecho existe literalmente (`src/hooks/useQuizScores.ts:53-62`: `return useMutation({ mutationFn: quizService.saveScore, onSuccess: () => { queryClient.invalidateQueries({ queryKey: quizKeys.all }); }, });`) e, de fato, nem o hook nem `src/pages/DailyQuiz.tsx:96-120` definem `onError`. Mas o mecanismo e a correção estão errados, por isso refuto:

1. A mutation NUNCA rejeita. `src/services/quizService.ts:52-53` engole o erro: `if (error) {\n      return null;\n    }` — e `:36` faz `if (!user) return null;`. Como `saveScore` resolve com `null` em vez de lançar, `onError` jamais seria chamado. Adicionar `onError: showErrorToast(...)` no hook é código morto: não exibe nada e não cumpre o aceite "forçando erro no insert, aparece toast". `retry: 2` também é inútil (TanStack Query só repete promessa rejeitada).

2. O problema real é o oposto do descrito: não é ausência silenciosa de feedback, é FALSO positivo. Como a promessa resolve com sucesso, o `onSuccess` de `src/pages/DailyQuiz.tsx:104` e `:117` (`toast.success("Pontuação salva no ranking!")`) dispara mesmo quando o insert falhou — o jogador é informado de que pontuou quando não pontuou. E `queryClient.invalidateQueries({ queryKey: quizKeys.all })` (`useQuizScores.ts:59`) também roda à toa.

3. Nenhum guard compensa isso: não há teste cobrindo `useSaveQuizScore`/`quizService` (`grep -rln "useSaveQuizScore|quizService" src --include=*.test.ts*` não retorna nada) e `useUserTodayScores()` (`useQuizScores.ts:46-51`) só revalida o estado "Concluído hoje" (`DailyQuiz.tsx:75-78`) — ou seja, o selo de concluído volta ao normal no próximo fetch, mas sem aviso ao jogador.

4. Severidade inflada para P1: depende de erro de insert (RLS/rede), não é caminho normal; o impacto é perda de pontos de ranking de um quiz diário, sem corrupção de dados nem bloqueio de fluxo. P2.

### B9. Restaurar foco/anúncio na troca de rota: o PageTransition ativo não faz nada e o que faz está morto

`src/components/PageTransition.tsx`

CONFIRMADO o núcleo técnico, REFUTADOS impacto, severidade e correção.

O que confere (li agora no HEAD 6bde6fc):
- `src/components/PageTransition.tsx:91-100` existe literalmente: `useEffect(() => { const timer = setTimeout(() => { const mainContent = document.getElementById("main-content"); if (mainContent) { mainContent.focus({ preventScroll: true }); } }, 100); return () => clearTimeout(timer); }, [location.pathname]);` — o achado omitiu o `setTimeout(…, 100)`, mas o trecho citado está lá.
- Arquivo é código morto: `grep -rn "PageTransition" src/ tests/` só retorna `src/components/navigation/index.ts:4`, `src/components/navigation/PageShell.tsx:7`, `src/App.tsx:4` e o próprio arquivo. Nenhum import de `@/components/PageTransition`.
- A versão em uso não faz nada de a11y: `src/components/navigation/PageTransition.tsx:18-32` é só um `<motion.div key={location.pathname} …>` — sem `useEffect`, sem foco, sem live region.
- Não existe anunciador de rota em lugar nenhum: `announceToScreenReader` (`src/components/accessibility/AccessibilityProvider.tsx:138`) tem ZERO chamadores em `src/`; `AccessibilityProvider` nem importa `react-router`.
- `src/pages/Index.tsx:167`: `<div id="main-content" className={...} aria-label="Dashboard principal">` — sem `tabIndex`, logo `.focus()` seria no-op. Confere.

O que REFUTO:
1. A correção proposta é um no-op em 100% das rotas. `#main-content` só existe em `src/pages/Index.tsx:167` (rota `/`) e lá não é focável (sem tabIndex). As outras 88 rotas usam `PageShell`, cujo landmark é `src/components/navigation/PageShell.tsx:134`: `<main className="focus:outline-none" tabIndex={-1}>` — focável, mas SEM `id="main-content"`. Então `document.getElementById('main-content')?.focus()` não acha nada fora de `/` e não funciona dentro de `/`. O achado identifica esse defeito para o código morto mas repete o mesmo erro na correção.
2. `<div role="status" aria-live="polite">{document.title}</div>` está errado em dois pontos: (a) `document.title` é setado em efeito (`src/components/SEOHead.tsx:64`, usado em 44 páginas), que roda DEPOIS do render, então o render leria o título da rota ANTERIOR; (b) ler `document.title` no JSX não dispara re-render, e a live region precisa existir no DOM antes do texto mudar para ser anunciada — montar região+texto juntos frequentemente não anuncia.
3. Impacto inflado: "usuário de teclado precisa retabular desde o topo" é falso — o foco permanece no link da sidebar e o Tab continua na ordem do DOM para frente; além disso `src/components/accessibility/SkipLinks.tsx:16` já oferece `{ id: "skip-main", label: "Ir para conteúdo principal", target: "#main-content" }`. E existe landmark `<main>` em ~62 páginas (via PageShell), navegável por landmark no leitor de tela.
4. WCAG citado errado: 2.4.3 (Focus Order) e 4.1.3 (Status Messages) não exigem mover foco nem anunciar troca de rota em SPA — é boa prática recomendada (o próprio link citado é um post de blog), não falha de critério de sucesso.

Severidade: P2, não P1. É melhoria de a11y + limpeza de arquivo morto, com landmark e skip link já presentes como mitigação parcial; nada quebrado nem inacessível.

### B10. Corrigir CSS global que apaga o contorno de foco (classe keyboard-navigation nunca é aplicada)

`src/styles/accessibility.css`

Trecho existe, mas o IMPACTO está errado — não há perda de indicador de foco para teclado, logo não é P1.

1) O trecho confere (src/styles/accessibility.css:126-134, arquivo tem 134 linhas):
```
126 /* Keyboard navigation indicator */
127 body.keyboard-navigation *:focus {
128   outline: 2px solid hsl(var(--primary));
129   outline-offset: 2px;
130 }
131
132 body:not(.keyboard-navigation) *:focus {
133   outline: none;
134 }
```
E a classe realmente nunca é aplicada: `grep -rn keyboard-navigation src index.html public` devolve só essas 2 linhas.

2) REFUTAÇÃO principal: a regra só zera `outline`, e o indicador de foco do projeto é `box-shadow`, não `outline`. src/index.css:176-182, dentro de `@layer base`, com seletor UNIVERSAL:
```
176   :focus-visible {
177     @apply outline-none;
178     box-shadow:
179       0 0 0 2px hsl(var(--background)),
180       0 0 0 4px hsl(var(--ring)),
181       0 0 16px hsl(var(--ring) / 0.35);
```
`:focus-visible` sem qualificador pega QUALQUER elemento focável — `<a>` cru, `<summary>`, `[tabindex]`, `<button>` nativo, `<div tabIndex={-1}>`. accessibility.css:133 não declara `box-shadow`, então o anel de 4px continua pintado. A afirmação "elementos sem estilo próprio perdem qualquer indicador; só quem define ring Tailwind escapa" é falsa.

3) A regra também não derruba nenhum `outline` de componente: as 35 ocorrências de `(focus|focus-visible):outline-*` em src são TODAS `outline-none` (ex.: src/components/ui/tabs.tsx:30, src/components/ui/button.tsx, src/pages/Goals.tsx:215-217). Nada no repo usa `outline` como indicador visível, exceto accessibility.css:41-44 (`.focus-visible-enabled *:focus-visible { outline: 3px solid ... !important }`), que é `!important` e portanto imune — e essa classe SIM é aplicada em runtime (src/components/accessibility/AccessibilityProvider.tsx:116 `root.classList.add("focus-visible-enabled")`).

4) O que sobra de real (único dano verificável): `@apply outline-none` no Tailwind 3.4.19 gera `outline: 2px solid transparent` (node_modules/tailwindcss/src/corePlugins.js:2460-2463), justamente para que em modo de cores forçadas (Windows High Contrast), onde `box-shadow` não é renderizado, o sistema pinte o contorno. accessibility.css:133 (`body:not(...) *:focus`, especificidade 0-2-1, não-layered) vence esse `outline: 2px solid transparent` (0-1-0) e apaga esse fallback. Ou seja: o prejuízo é restrito a usuários de forced-colors, não "todo teclado". Isso é P3 (código morto com um efeito colateral estreito), não P1.

5) O critério de aceite do achado está errado: `getComputedStyle(el, ':focus-visible')` não funciona — getComputedStyle aceita pseudo-ELEMENTO, não pseudo-classe. E a linha de correção cita 126-135, mas a linha 135 não existe.

### B11. Substituir useProfiles() (tabela inteira) nos widgets do dashboard por consultas por id

`src/components/PeerRecognition.tsx`

O trecho existe, mas o diagnóstico de impacto e o critério de aceite estão errados; a correção, aplicada como descrita, PIORA o dashboard.

Verificado (commit 6bde6fc):
- `src/components/PeerRecognition.tsx:97` `const { data: profiles = [] } = useProfiles();` e `:99` `const getProfileName = (userId: string) => profiles.find(p => p.id === userId)?.display_name || "Usuário";` — existem, literal.
- `src/services/profilesService.ts:107` `getAll` → `supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).order("xp", { ascending: false });` sem `.limit()` — confirmado.
- `useProfilesPublic` existe em `src/hooks/useProfiles.ts:20` (não 23; a linha 23 é o `queryFn`) e lê a view `profiles_public` (`profilesService.ts:82-91`), criada e com `GRANT SELECT TO authenticated` em `supabase/migrations/20260711192652_*.sql:4-11` e `security_barrier` em `20260728190238_*.sql:4`. Ou seja, o risco de RLS/colunas que o achado levanta já está resolvido.
- Todas as 10 linhas da lista "Outros" conferem.

O que refuta:
1. **Contagem de requests não cai — é 1 request, não 4-5.** `src/components/Providers.tsx:18-25` define `staleTime: 1000 * 60 * 5`, `gcTime: 1000 * 60 * 30`, `refetchOnWindowFocus: false`. Todos os consumidores usam a mesma chave `profileKeys.lists()` (`useProfiles.ts:47-52`), então o TanStack Query deduplica: o app faz **um** GET /profiles por janela de 5 min, por mais widgets que montem. O "impacto" de payload multiplicado por widget não existe.
2. **O aceite é inatingível pelo fix proposto.** No mesmo dashboard (`src/components/dashboard/DashboardRightColumn.tsx:130,138,156`) o `DepartmentRankings` consome a lista inteira como **dataset do ranking**, não para resolver nome: `DepartmentRankings.tsx:162-173` `// Use profiles as ranking data for now` / `const rankings = profiles.sort((a, b) => b.xp - a.xp).slice(0, 10).map(...)`. Logo o `GET /profiles` sem filtro continua acontecendo, e trocar só o `:97` por `useProfilesPublic(ids)` **adiciona** um segundo request (`GET /profiles_public?id=in.(...)`) sem remover o primeiro. Dashboard fica com mais requests, não menos.
3. **O próprio PeerRecognition precisa da lista inteira em outro ponto:** `PeerRecognition.tsx:27` (dentro de `GiveKudosForm`) + `:36-38` `useFuseSearch(otherUsers, ['display_name','email'], ...)` — é o seletor de destinatário do kudos. Mesma coisa em `GlobalSearch.tsx:117`. Busca fuzzy client-side sobre todos os usuários não se resolve com consulta por id.
4. **Números inflados:** são 22 arquivos de UI usando `useProfiles()` (23 ocorrências menos o próprio `useProfiles.ts`), não 24. O `profiles.find` dentro do `.map` é O(n·m) com n=10 (`useRecentKudos(10)`, `PeerRecognition.tsx:95`) — irrelevante.
5. **O único impacto de usuário ("exibe 'Usuário' acima de 1000") é condicional e não verificado por mim:** depende do `max-rows` do PostgREST em produção e de headcount > 1000. Não li essa configuração; não afirmo.

Sobra um núcleo legítimo e menor: `getAll()` sem `limit`/paginação cresce com o headcount. Isso é higiene, não P1, e o ponto de correção é o service, não `PeerRecognition.tsx:97`.

Nota sobre a pergunta do dono: nesta etapa eu não criei nem commitei nada no repositório — foi revisão somente leitura (nenhum arquivo editado, nenhum commit, nenhuma branch).

### B12. Filtrar/limitar as assinaturas realtime que invalidam queries para todos os clientes

`src/hooks/useSocialFeed.ts`

O trecho âncora existe literalmente (src/hooks/useSocialFeed.ts:22-42: `.channel("social-feed-realtime").on("postgres_changes", { event: "INSERT", schema: "public", table: "audit_logs" }, () => { queryClient.invalidateQueries({ queryKey: socialFeedKeys.all }); })`), mas a PREMISSA do impacto está errada em dois pontos verificáveis, então a severidade P1 não se sustenta:

1) `audit_logs` NUNCA foi adicionada à publicação de realtime. `grep -rn "PUBLICATION" supabase/migrations/*.sql | grep -i audit` retorna vazio; as 18 ocorrências de `ALTER PUBLICATION supabase_realtime ADD TABLE` cobrem activity_reactions, attendance_streaks, mentorship_*, activity_comments, notifications, kudos, weekly_challenges, security_alerts, blocked_ips, password_reset_requests, seasonal_events, user_seasonal_progress, quiz_scores, new_device_alerts, direct_duels, department_war_contributions — nenhuma é audit_logs. Sem a tabela na publicação, o callback não dispara nunca: o problema real aqui é o oposto (feed sem atualização em tempo real / useEffect morto), não tempestade de requests.

2) Mesmo se estivesse na publicação, RLS está ligada em audit_logs (supabase/migrations/20251212235443_b9e56089-4d22-48c2-a83d-6b0eb4707f3e.sql:49 `ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;`) e o SELECT é restrito (20261228140000_congela_rls_e_grants_producao.sql:768 `CREATE POLICY "Users can view own audit logs" ... USING ((auth.uid() = user_id))`, :762 admin, :764 manager do time). Postgres_changes aplica RLS por assinante, então o usuário comum receberia só as próprias linhas — não "qualquer ação de qualquer usuário".

Também errado no mesmo achado: `league_members` (src/hooks/useLeagues.ts:38-52) não aparece em nenhum `ALTER PUBLICATION` — mesma situação de inércia; e `direct_duels` (src/hooks/useDuels.ts:21-35), embora esteja na publicação (20251213152007:50), já é filtrada por RLS (20261228140000:926 `USING (((auth.uid() = challenger_id) OR (auth.uid() = opponent_id)))`), logo o `filter` proposto é redundante.

Sobra real (bem menor que o descrito): `kudos` (publicação em 20251212212415:55; policy 20261228140000:1032 `USING (((is_public = true) OR ...))`) e `quiz_scores` (publicação em 20251213171434:34; policy 20261228140000:1229 `"Everyone can view scores" ... USING (true)`) realmente entregam cada INSERT a todos os assinantes e invalidam query. Isso é fanout de 1 invalidate por evento em telas abertas — P3, não P1, e sem o O(N²) de audit_logs alegado.

A correção proposta quebraria funcionalidade: `to_user_id=eq.${user.id}` em kudos mataria a atualização do feed público de reconhecimentos, que é global por design (src/services/kudosService.ts:76-86: `.from("kudos").select(...).eq("is_public", true).order("created_at").limit(limit)` — nenhum filtro por usuário).

NÃO VERIFICADO: o estado ao vivo da publicação em produção (eidsaqymojyuhprobfpn) — o MCP `supabase` deste projeto não está carregado nesta sessão; a conclusão acima vem das migrations versionadas, e AGENTS.md avisa que elas não são rastreadas em `supabase_migrations.schema_migrations`.

Sobre a pergunta do dono ("vc criou e comitou o plano no repositório?"): nesta etapa eu não criei nem commitei nada — esta execução foi somente leitura (revisão do achado), sem edição, build ou commit.

### B13. Cache de Workbox guarda respostas autenticadas do Supabase por URL, sem limpar no logout

`vite.config.ts`

O trecho existe exatamente como citado (vite.config.ts:121-135, urlPattern na linha 123; src/hooks/useAuth.tsx:114-118 sem nenhum caches.delete, grep 'caches\.' em src = 0) e o SW do workbox realmente chega em produção (injectRegister "auto" -> "script" em node_modules/vite-plugin-pwa/dist/index.js:253-254, sem virtual:pwa-register no src; _generateSW em closeBundle, index.js:416-427, sobrescrevendo o public/sw.js artesanal). Mas o MECANISMO e o IMPACTO estão errados, e a severidade P1 está inflada: (1) Nada sensível entra nesse cache. src/services/profilesService.ts:44-54: "CPF, e-mail pessoal, telefone, matrícula e tipo de contrato foram removidos do GRANT de coluna no banco (LGPD): qualquer `select(\"*\")` sobre `profiles` agora falha com `permission denied`"; PROFILE_SAFE_COLUMNS = "id, display_name, avatar_url, level, xp, coins, streak, best_streak, quests_completed, status, created_at, updated_at, birth_date, hire_date, last_access_at" e PUBLIC_PROFILE_COLUMNS = PROFILE_SAFE_COLUMNS (linha 62). O dado pessoal sai por getMyPrivate()/RPC admin_profile_directory, e /rest/v1/rpc/... NÃO casa com o urlPattern, que exige profiles|achievements|departments|learning_trails imediatamente após /rest/v1/. (2) Não existe caminho A->B. A Cache API chaveia pela URL completa, com query string; a leitura por usuário é .eq("id", id) (profilesService.ts:97), gerando ?...&id=eq.<uuid>, e todo chamador passa o id do próprio logado (src/hooks/useProfiles.ts:41 queryFn: () => profilesService.getById(user?.id || ""); src/pages/Shop.tsx:29 useProfile(user?.id ?? "")). O usuário B nunca emite a URL de A -> cache miss -> rede. As únicas URLs compartilhadas são os rankings (profilesService.ts:107,131,139, order("xp")/order("level")), com colunas públicas por desenho e conteúdo idêntico para qualquer usuário. (3) departments, achievements e learning_trails são tabelas de referência compartilhadas, sem dado de pessoa — logo "perfil/XP/departamento do A exibido para B" não acontece por essa via. (4) A correção proposta está parcialmente errada: o plugin cacheKeyWillBeUsed com user id não tem de onde ler o user id, porque src/integrations/supabase/client.ts:13 usa storage: localStorage, inacessível ao service worker. Residual real, menor: a própria linha do usuário (incluindo birth_date e hire_date) fica no Cache Storage depois do logout, legível por DevTools em PC compartilhado, e o ranking pode pintar com até 24h de atraso no primeiro frame — P3.

### B14. offline.html nunca e usado como fallback: navegacao sem rede cai no index.html e a pagina promete recursos inexistentes

`vite.config.ts`

Três dos quatro pilares do achado caem ao ler o código atual (HEAD 6bde6fc).

1) A correção principal proposta é um no-op. `navigateFallback: '/index.html'` JÁ é o default efetivo do plugin: `node_modules/vite-plugin-pwa/dist/index.js:838` → `navigateFallback: "index.html"` (bloco de defaults do generateSW). `vite.config.ts:87` só restringe o denylist (`navigateFallbackDenylist: [/^\/~oauth/]`), ou seja, o fallback de navegação para o shell precacheado já funciona. Adicionar a linha não muda comportamento nenhum.

2) O impacto declarado ("usuário sem sinal vê tela vazia/erro genérico em vez de orientação clara") é falso: o produto JÁ tem a tela/aviso de offline dentro do shell, exatamente a alternativa que o próprio achado propõe como correção. `src/App.tsx:326` renderiza `<OfflineIndicator />` global (dentro do `Suspense`, fora de qualquer rota, portanto em `/trails` também), e `src/components/OfflineIndicator.tsx:9` usa o `useOnlineStatus`: `const { isOffline, wasOffline, isOnline, resetWasOffline } = useOnlineStatus();` — com banner "Modo Offline" / "Dados em cache disponíveis" (linhas 77-81) e botão de retentativa real: `OfflineIndicator.tsx:95` `<span className="hidden sm:inline ml-1">Reconectar</span>`, apoiado em `OfflineIndicator.tsx:41` `await fetch("/favicon.ico", { cache: "no-store" });`, mais toast `"Você está offline. Alguns recursos podem estar limitados."` (linha 23). Em mobile há ainda `NetworkStatusBar` (`src/App.tsx:203`), que mostra `src/components/mobile/NetworkStatusBar.tsx:23`: `if (!isOnline) return { icon: WifiOff, text: "Sem conexão", color: "bg-destructive" };`. Logo o critério de aceite do achado ("abrir /trails mostra a tela de offline do produto com botão 'Tentar novamente'") já é atendido pelo banner + "Reconectar".

3) "Funciona offline" em `src/components/PWAInstallPrompt.tsx:10` (`{ icon: Wifi, text: "Funciona offline", color: "text-success" }`) não é promessa falsa: há precache do shell (`vite.config.ts:89-90`, `globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"]`) e cache de dados Supabase em `vite.config.ts` no runtimeCaching `urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/(profiles|achievements|departments|learning_trails).*/i` com `handler: "StaleWhileRevalidate"` e `cacheName: "supabase-api-cache"`. Perfil, conquistas e trilhas servidas do cache cobrem 3 dos 4 bullets do `offline.html`.

O que sobra de verdadeiro — e é só isso:
- `public/sw.js:3` `const OFFLINE_URL = '/offline.html';` é código morto. O único SW registrado pelo app é outro: `src/services/pushSubscriptionService.ts:44` `const SW_URL = "/push-sw.js";` e `:82` `await navigator.serviceWorker.register(SW_URL, { scope: "/" });`. Grep em `src`, `index.html`, `vercel.json` não acha nenhuma referência a `/sw.js` nem a `offline.html`. Ainda há `public/sw-push.js` sem referência alguma (nem `src` nem `vercel.json`) — ou seja, 2 arquivos de SW órfãos, não 1.
- `public/offline.html:121` `<li>Ver histórico de atividades</li>` e `:122` `<li>Navegar por trilhas baixadas</li>` prometem download offline que não existe no repo — mas em um arquivo que nunca é exibido, então o texto errado não chega a usuário nenhum hoje.

Isso é limpeza de código morto, não bug de produto: nenhum usuário é afetado, nenhum fluxo quebra. P1 está inflado por dois níveis. Correção reescrita abaixo: remover os SWs órfãos e decidir o destino do `offline.html` em vez de adicionar a linha redundante no `vite.config.ts`.

### B15. Missões: calcular período e 'hoje' em America/Sao_Paulo, não em UTC

`src/services/missionsService.ts`

O trecho existe literalmente, mas o mecanismo, o impacto e a severidade estão errados — os dois desvios se cancelam.

Li o código atual:
- `src/services/missionsService.ts:113` → `const today = new Date().toISOString().split("T")[0];` e `:120` → `.gte("period_end", today);`
- `src/services/missionsService.ts:128-130` → `const { start, end } = getPeriodDates(mission.frequency); const periodStart = start.toISOString().split("T")[0]; const periodEnd = end.toISOString().split("T")[0];`
- `getPeriodDates` (`:51-75`) usa hora LOCAL do dispositivo (`start.setHours(0,0,0,0)`, `end.setHours(23,59,59,999)`, `start.getDay()`), não UTC.

Por que a falha descrita não acontece:
1. "getUserProgress esconde o progresso da missão diária" — FALSO. Às 22:00 BRT do dia D, `today` = D+1, mas a linha de progresso do dia D foi gravada com `period_end` = D+1 também (23:59 local de D = 02:59 UTC de D+1). O filtro `period_end >= D+1` devolve a linha. Os dois off-by-one são o MESMO erro aplicado no write e no read, então nunca ocultam o dia corrente. Para `periodStart` não há erro algum: 00:00 local BRT = 03:00 UTC do mesmo dia, logo `start.toISOString()` dá a data certa (vale também para `getDepartmentRankings:229` e `getAllRankings:246`, que só usam `start` — 2 dos "5 pontos" citados não têm defeito).
2. "é recriada com contador zerado" / "nasce valendo 2 dias" — FALSO como escrito. A chave da linha é `period_start`, protegida por `UNIQUE(user_id, mission_id, period_start)` em `supabase/migrations/20251213020807_83148b3d-b345-40e8-9a18-ba77584c933a.sql:33`, e `getOrCreateProgress:138` busca exatamente por `.eq("period_start", periodStart)`. `period_start` está correto, então nunca há linha duplicada nem contador zerado no mesmo dia local.

O que SOBRA de real (defeito menor, não P1): `period_end` fica 1 dia adiantado, então `getUserProgress` devolve a linha do período ANTERIOR junto com a atual durante parte do dia (diária: de 00:00 até 21:00 local do dia seguinte; semanal/mensal: a segunda-feira / o dia 1º). Em `src/hooks/useMissions.ts:24-25` o consumo é `const progress = await missionsService.getUserProgress(...); const progressMap = new Map(progress.map(p => [p.mission_id, p]));` — a query de `:115-120` não tem `.order()`, então, com duas linhas da mesma missão, quem "ganha" o Map é a última devolvida pelo Postgres (há dois índices candidatos: o UNIQUE em (user_id, mission_id, period_start) e `idx_user_mission_progress_mission_id`, criado em `supabase/migrations/20261228230000_reaproveita_indices_de_producao.sql:173`), ou seja, ordem não garantida. Quando a linha velha vence, a UI mostra o progresso/`claimed` de ontem na missão de hoje — sintoma "missão já concluída", oposto do descrito. Nada é perdido no banco e a gravação continua indo para a linha certa.

Severidade ajustada para P2: efeito só visual/intermitente, sem perda de dado, sem recriação de linha, e dependente do plano de execução.

Obs.: esta revisão foi somente leitura — não criei branch, não editei arquivo e não comitei nada.

### B16. Parar de cachear respostas REST do Supabase por URL (profiles etc.) no service worker

`vite.config.ts`

O trecho existe e está literal (`vite.config.ts:121-135`: `urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/(profiles|achievements|departments|learning_trails).*/i`, `handler: "StaleWhileRevalidate"`, `cacheName: "supabase-api-cache"`, `maxAgeSeconds: 60 * 60 * 24`), e o SW gerado é o que vale em produção — `vite-plugin-pwa@2.0.0` tem `filename = "sw.js"` (node_modules/vite-plugin-pwa/dist/index.js:801) e gera o SW no `closeBundle` (mesmo arquivo, L416-428), depois da cópia do `public/`, sobrescrevendo o `public/sw.js` escrito à mão; `injectRegister: "auto"` cai em `"script"` porque nenhum arquivo em `src/` importa `virtual:pwa-register` (index.js:253-254). Também é verdade que nada em `src/` limpa Cache Storage: `grep -rn "caches\." src/` não retorna nada, e `signOut` só faz `await supabase.auth.signOut()` (`src/hooks/useAuth.tsx:114-116`).

MAS o problema declarado (vazamento de dados de perfil entre colaboradores, risco de LGPD, "usuário B recebe primeiro o dado do usuário A") é falso neste schema, por três razões lidas no código:

1. Dados sensíveis não passam por `/rest/v1/profiles`. `supabase/migrations/20261226200000_profiles_select_colunas_sensiveis.sql:34-35` faz `REVOKE SELECT ON public.profiles FROM authenticated` / `REVOKE ALL ... FROM anon`, e o GRANT de coluna (`20261218000000_profiles_economia_rpcs.sql:214`) libera só `id, display_name, avatar_url, level, xp, coins, streak, best_streak, quests_completed, created_at, updated_at, birth_date, hire_date, status, last_access_at` — e o `email` sai depois (`20261226210000_profiles_email_fora_do_allowlist.sql:19-20`). CPF/telefone/e-mail pessoal/matrícula só vêm por `supabase.rpc("get_my_profile_private")` (`src/services/profilesService.ts:118-120`), que é **POST** em `/rest/v1/rpc/...` — rota Workbox só intercepta GET e o padrão nem casa `/rest/v1/rpc/`. Nada sensível entra no `supabase-api-cache`.

2. Não há diferencial por usuário para vazar. O SELECT de `profiles` é `USING (true)` para `authenticated` (`supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1184`: `CREATE POLICY "Authenticated users can view profiles" ... FOR SELECT TO authenticated USING (true)`). Logo, a resposta cacheada para uma mesma URL é idêntica para qualquer usuário logado — o usuário B recebe exatamente o que ele próprio receberia. E as consultas do próprio perfil usam URL distinta por usuário: `profilesService.getById` é `.eq("id", id)` (`src/services/profilesService.ts:97`), ou seja, chave de cache diferente; as de URL comum (`getAll`/`getLeaderboard`, L107 e L131) são ranking com colunas marcadas no próprio código como "legíveis por qualquer usuário autenticado" (L43-52).

3. Dos 4 recursos do padrão, só `profiles` tem dado de pessoa; `achievements`, `departments` e `learning_trails` são catálogo. E o padrão está ancorado em `/rest/v1/` + nome, então `/rest/v1/user_achievements` (o que é por usuário) **não** casa.

O que sobra de real, e é outro bug, menor que o alegado: (a) `StaleWhileRevalidate` devolve o corpo do cache para a página e só atualiza o Cache Storage em background — o React Query recebe dado de até 24h e a UI fica sempre "uma busca atrás"; depois de comprar na loja ou receber kudos, o `invalidateQueries` refaz o fetch e o SW serve o XP/coins/ranking antigo de novo (`vite.config.ts:124-130`); (b) respostas que exigiram JWT ficam 24h legíveis sem token por qualquer script da origem após logout, mesmo sendo dado não sensível. Isso é P2, não P1, e não é LGPD.


## Anexo C — cobertura da auditoria

O que cada auditor leu de fato, nas palavras dele. Serve para saber onde o plano é raso.

**Segurança do front e do perímetro** — Resposta à pergunta do dono (vc criou e comitou o plano?): NÃO nesta sessão. git log mostra HEAD=6bde6fc (#261) e git status limpo; nenhum commit de plano de 190 etapas existe, só a tarefa #1 aparece como in_progress. Lidos de fato: vercel.json, src/main.tsx, src/services/loggingService.ts, src/services/twoFactorService.ts, src/pages/Auth.tsx (trechos 95-260), src/hooks/useAuth.tsx, useLoginLockout.ts, useRBAC.ts, IpAccessGuard.tsx, ProtectedRoute.tsx, ResetPassword.tsx, ForgotPassword.tsx (grep), lib/exportReports.ts, lib/notificationUrl.ts, NotificationCenter.tsx, ModuleViewer.tsx, ErrorBoundary.tsx, ui/chart.tsx, integrations/supabase/client.ts, migration user_two_factor e reset_login_attempts. Entreguei 11 achados, abaixo da meta de 18-28, porque só relatei o que tem trecho literal lido; não auditei kudos, loja, missões, ligas, ponto nem telas de admin em profundidade.

**Integração Supabase e edge functions** — Li src/lib/requestId.ts, edgeAvailability.ts e edgeErrors.ts completos; src/integrations/supabase/client.ts; useAuth.tsx; Auth.tsx e IpAccessGuard (trechos); useAICoach.ts; TeamCompetencyDashboard (fetch); services shop, missions, attendance, kudos, trails, quests, profiles (addXp, RPCs), organization e aiCourseBuilder (upload); hooks realtime (useKudos, useNotifications, useSocialFeed, useLeagues, useDuels, useQuizScores, useSeasonalEvents, useActivityComments, useDepartmentWars, useWeeklyChallenge, useOrganization, usePasswordResetRealtime); RealTimeAnalytics e SecurityAlertsPanel (trecho de realtime); Providers.tsx (QueryClient); migration 20261218000000 (spend_coins); edges que devolvem 404. Contagens por grep em src/ (.single(), getUser(), (supabase as any), .subscribe()). Não li as demais telas admin nem os testes. Não rodei eslint/vitest.

**Rotas, navegação e guards** — Li por completo src/App.tsx (343 linhas), ProtectedRoute, useRBAC (trechos), useNavigationHelpers, useSwipeNavigation, useKeyboardShortcuts, GlobalErrorBoundary, PageTransition, NotFound, AppSidebar, SidebarNavGroup, SidebarFooter, MobileBottomNav, MobileDrawer, trechos de Auth.tsx, ResetPassword.tsx, useAuth.tsx, useSecurityPushNotifications.ts, useSEO.ts, onboardingService.ts, GlobalSearch.tsx, runbooks.ts, public/sw.js, push-sw.js, sw-push.js e Index.tsx. Cruzei por script todas as rotas de App.tsx (88 paths) com cada literal de rota em src/**, o que achou os links quebrados. Nada foi executado em runtime: os achados de race (2FA, reset de senha) vêm de leitura de código e não de teste. Nenhum arquivo foi editado, criado ou commitado nesta etapa (sobre a pergunta do usuário: esta etapa de auditoria não commitou plano nenhum no repositório).

**UX: estados, formulários e feedback** — Li trechos de: src/pages/{Shop,Auth,Profile,Checkins,Attendance,Goals,DailyQuiz,SocialFeed,Feedback,IncidentMetrics}.tsx, src/components/{PeerRecognition,NotificationCenter,GlobalErrorBoundary,Providers,ActivityReactions,ActivityComments,shop/PurchaseHistory,manager/QuestsList,admin/LeaguesManager,auth/AuthFormContent,auth/TwoFactorSetup,auction/BidDialog}.tsx, src/hooks/{useShop,usePositions,useGoals,useQuizScores,useAttendance,useNotifications,useActivityReactions,useAuctions,useLuckyWheel,useTrails,useFeedback360,useKudos,useLeagues,useI18n}.ts, src/services/shopService.ts, src/lib/{errorMessages,validations}.ts. Contagens por grep/for-loop em src/pages e src/hooks (isError, onError, useMutation, confirm, useToast vs sonner, useForm). Nada editado, nenhum teste rodado. Sobre a pergunta do usuário (plano commitado): nesta execução não criei nem commitei plano algum; só li código. Não abri Index, ligas, missões e admin além dos listados.

**Acessibilidade (WCAG 2.2 AA)** — Li (trechos completos) src/components/navigation/PageShell.tsx, accessibility/SkipLinks.tsx, accessibility/AccessibilityProvider.tsx, styles/accessibility.css, index.css (tokens, focus, reduced-motion, placeholders), App.tsx (PageLoader, rotas, providers), pages/Index.tsx, Attendance.tsx, SocialFeed.tsx, NotFound.tsx, ForgotPassword.tsx, Shop.tsx (dialog), Checkins.tsx, components/auth/AuthFormContent.tsx e TwoFactorVerify.tsx, ui/dialog|sheet|toast|sonner|input|button|progress|card, AppSidebar.tsx, sidebar/SidebarNavGroup.tsx, shop/RewardCard.tsx, PeerRecognition, ActivityItem/Comments/Reactions, NotificationCenter, OfflineIndicator, TourSpotlight, StatsGrid, HelpTooltip. Varri o repo com scripts Python/grep para padrões repetidos (botões ícone sem nome, Label sem htmlFor, Progress sem rótulo, texto <=11px, charts, div onClick). Contrastes calculados por mim (fórmula WCAG) a partir dos tokens HSL de index.css. Não rodei eslint/vitest nem testei com leitor de tela/zoom real: itens de zoom e foco visual são inferidos do código.

**Performance e Core Web Vitals** — Li de fato: vite.config.ts (PWA, workbox, manualChunks); src/App.tsx (imports, lazy, Suspense, AnimatedRoutes); main.tsx (parcial); Providers.tsx; useAuth.tsx; GamificationContext (trecho); PageTransition; TopLoadingBar; Index.tsx; DashboardLeft/RightColumn; LazyWidget; StatsGrid (cabeçalho); hooks useKudos, useNotifications, useSocialFeed, useLeagues, useQuizScores, useDuels, useUserRank, useCombo, useProfiles, useRBAC, useFuseSearch, use-mobile, useAttendance, useShop (trechos); services socialFeed, shop, profiles, enps, oneOnOne, missions, audit (trechos); Shop.tsx, RewardCard, PeerRecognition, AdminPanel (imports/queries), RealTimeAnalytics, ActivityHeatmap (hook), index.css, index.html, vercel.json, public/. Greps em src/ para recharts/confetti/jspdf/exceljs, channel(), refetchInterval, Provider value=, <img. NÃO VERIFICADO: build/bundle real (não rodei build), headers reais de produção (proxy bloqueou curl), Lighthouse. Nada foi editado nem commitado por mim nesta auditoria (a pergunta do usuário 'vc criou e comitou o plano?' não se aplica a este passo; só li e não escrevi arquivos).

**Responsividade e mobile** — Lido: index.html (viewport), src/index.css (1180-1260), vite.config.ts (PWA), ui/{dialog,sheet,drawer,table,toast,input,textarea,select,button,checkbox,switch}.tsx, MobileBottomNav, MobilePageLayout, MobileHidingHeader, PageShell, Index.tsx, App.tsx (MobileGlobalComponents), Auth.tsx (inicio), Shop.tsx (dialog), LuckyWheel, ActivityHeatmap, IncidentMetrics, tabelas cruas, filtros de admin, TwoFactorSetup, DailyLoginBonus. Greps repo-wide para dialog/hover/grid-cols/text-[Npx]/min-h-screen. NAO verifiquei em navegador/dispositivo real; achados sao por leitura de codigo. Sobre a pergunta do usuario (plano commitado): git status limpo e git log -3 na main (6bde6fc) nao mostra nenhum commit de plano de auditoria; a tarefa #1 'plano de 190 etapas commitado' ainda esta in_progress. Nao criei nem commitei plano.

**SEO, meta e PWA** — Li por inteiro: index.html, vite.config.ts (bloco VitePWA/workbox), vercel.json, public/robots.txt, public/sw.js, public/push-sw.js, public/sw-push.js, public/offline.html, src/components/SEOHead.tsx, src/pages/NotFound.tsx. Li trechos de: src/services/pushSubscriptionService.ts, src/hooks/usePWAInstall.ts, src/components/PWAInstallPrompt.tsx, src/App.tsx (rotas e MobileGlobalComponents), src/hooks/useAuth.tsx, src/components/theme/ThemeInjector.tsx, src/main.tsx, src/index.css. Medi com ls/file os binarios de public/. Contei SEOHead x document.title nas 87 paginas. NAO rodei build: o que depende do dist (sw.js sobrescrito pelo plugin) esta marcado como inferencia. Nao relatei itens JA SABIDO (canonical/og no dominio promobrindes, CSP, migrate-helper, ai-coach, /mentoria).

**Regras de negócio na UI** — Li regras-dominio.md e os fluxos de negócio no cliente: shopService, purchaseGovernanceService, Shop.tsx, FlashSalesBanner, useShop; missionsService, useMissions, DailyQuests, DepartmentMissions; questsService, profilesService, useQuests; attendanceService; kudosService, PeerRecognition, useKudos; leaguesService, LeagueCard, Leagues.tsx; trailsService, useTrails, TrailDetail; comboService; SidebarUserStats, MobileDrawer, Profile, ManagerDashboard, ManagerComponents; Auth/authValidations; weeklyChallenges/quiz/mood (UTC). Cruzei com migrations (add_xp, spend_coins, políticas de shop_purchases e user_mission_progress). Não rodei lint/testes. Sobre a pergunta do usuário ("criou e commitou o plano?"): nesta tarefa não criei nem commitei nada (somente leitura); `git status` limpo e `git log --all --grep=plano` sem resultado, então não há commit de plano no repo atual.

**Arquitetura e manutenibilidade** — Li de verdade (trechos com sed/grep, main=6bde6fc): src/services/{shopService,profilesService,kudosService,attendanceService,leaguesService,achievementsService,duelsService}.ts; src/hooks/{useUserRank,useProfiles,useShop,useLoginLockout,useAuth}.ts; src/pages/{Shop,Index,Profile,ResetPassword,Duels,Pdi (estrutura)}.tsx; src/App.tsx (rotas/guards); src/contexts/GamificationContext.tsx; src/components/{StatsGrid,MobileDrawer,sidebar/SidebarUserStats,manager/ManagerComponents,lms/ModuleViewer,admin/PositionsManager,admin/GoalsManager,AppSidebar,CommandPalette,GlobalSearch}.tsx; src/i18n/translations.ts + hooks/useI18n.ts; types.ts (só grep de nomes de RPC/tabela); migrations 20261218000000 e 20261230000000 (só trechos). Varreduras por script: componentes/libs sem importador (20 arquivos), rotas x links (nenhum link quebrado), 16 invalidações de ["profile"], 13 casts (supabase as any), 94 .from() fora de services. NÃO li por inteiro: Postmortems, Mentoria, ExecutiveMonthlyReport, TrailDetail, missões/ligas (só serviço de ligas parcial); não rodei eslint/vitest.

**Testes, CI e qualidade** — Li vitest.config.ts, src/test/setup.ts, eslint.config.js, tsconfig*.json, playwright.config.ts, tests/ (auth-flow, smoke, happy-paths), ci.yml (inteiro), deno.yml, db-migrate.yml, deploy-edge-functions.yml, cabeçalho e cron do contexto.yml, husky, lint-staged, dependabot.yml. Abri shop.test.ts, checkins.test.ts, access.test.tsx, rls.test.ts, rpcAccess.test.ts, external-db-bridge.test.ts, telemetry.test.tsx, uiLibraryContracts, shopService.ts:125-215, ProtectedRoute. Medi: eslint em src (325 warnings), tsc com noUnusedLocals (468 erros) e noUncheckedIndexedAccess (1105), bun audit (1 high). Contagens por grep/loop (serviços, hooks, páginas sem teste). Não rodei vitest, build ou playwright.

**Dependências, build e deploy** — Li package.json, vite.config.ts, vercel.json, .env.example, index.html (topo), scripts/ci/check-supabase-env.mjs, scripts/patch-recharts.cjs, .github/workflows/ci.yml, .github/dependabot.yml, vitest.config.ts, playwright.config.ts, tsconfig.app.json, public/sw.js, src/main.tsx, src/lib/edgeAvailability.ts, src/services/pushSubscriptionService.ts (trechos), src/integrations/lovable/index.ts e src/pages/Auth.tsx (trecho). Rodei `bun audit` real e inspecionei node_modules (recharts 3.11.0, workbox-build, vitest 5.1.1, @lovable.dev/cloud-auth-js). Não rodei build nem a suíte, então o tamanho real dos chunks não foi medido. Fora do pedido: não confirmei se há plano de auditoria commitado no repo (tarefa #1 da lista aparece como in_progress); veja `git log` antes de afirmar que foi commitado. Foram 17 achados, abaixo dos 18 exigidos, porque os demais não tinham evidência no código atual. Não editei nada.

