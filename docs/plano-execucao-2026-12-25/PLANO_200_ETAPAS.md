# Plano de execução em 200 etapas — Task Gifts V2

## 1. Cabeçalho

- **Sistema:** Task Gifts V2, repositório `adm01-debug/Task_Gifts_V2`, branch base `main`. Marca do plano em ramos e PRs: `P200`, porque o repositório e o ecossistema já usam outras numerações com "E".
- **Auditoria usada:** `docs/estado/` 01 a 10, `22-auditoria-de-resgate-20261229.md` e README (auditoria de estado de 16/08/2026, revalidada até 15/12); `docs/pendencias/`; `docs/prod-readiness.md`; `ESTADO_ATUAL.md`; `docs/garimpo/INVENTARIO.md`; os Anexos A de `PLANO-190-ETAPAS-FRONTEND.md` e `PLANO-200-ETAPAS-UX-NAVEGACAO.md`; e os documentos de incidente, avisos do Zapp, dados reais, UX, agentes e do contrato `indicadores-360`. O repositório não tem um documento único "Planejado × Não executado"; este conjunto é o equivalente.
- **HEAD auditado:** `b30f52b`, `6ff726dc` e `6bde6fc`, citados nos próprios documentos. **HEAD atual:** `2411c77f` (31/12/2026). Todos os itens abertos foram reconferidos no código desse HEAD e no banco em 31/12, por isso nenhum traz a marca `🔄 revalidar`.
- **Data do plano:** 31/12/2026 (iniciado em 25/12, data da pasta).
- **Itens em aberto:** 364 IDs · **Excluídos:** 723 · **Etapas:** 200 · **Ondas:** 7, mais preparação e fechamento · **Decisões do dono:** 33 · **Etapas R3:** 61.
- **Fora deste plano:** `docs/auditoria-design/PLANO-150.md`, que tem execução própria e está concluído. A exportação de relatórios foi retirada por ordem do dono e não volta.
- **Como está dividido:** este arquivo traz decisões, regras e mapa; as etapas ficam em `etapas/`, com o diagrama de cada onda; a matriz e os excluídos ficam em [`MATRIZ_RASTREABILIDADE.md`](MATRIZ_RASTREABILIDADE.md); o andamento é [`plano_200_etapas.csv`](plano_200_etapas.csv).

## 2. Resumo para o dono

1. **Parar de prometer o que o sistema não cumpre:** Erro ou promessa falsa que o colaborador vê, regra de leitura das pesquisas e a porta do Promo 360, que estreia em 05/01/2027.
2. **Mostrar só número verdadeiro:** Painéis e avisos que hoje exibem zero, risco ou média sem dado por trás.
3. **Fazer rodar o que deveria rodar:** Rotinas, integrações e IA que existem e não têm prova de funcionamento.
4. **Preparar a base do banco e dos dados:** Regras, tabelas e cadastros de que as próximas ondas dependem.
5. **Completar o que ficou pela metade:** Funções úteis que param no meio do caminho.
6. **Entregar o que falta e tirar o que ninguém usa:** Itens novos já previstos e código sem consumidor.
7. **Deixar a casa em ordem:** Limpeza, testes e documentos que evitam retrabalho.

Depende de você: as 33 decisões abaixo, cada uma com recomendação, e o seu sim antes de aplicar cada uma das 61 etapas R3 (banco, permissão, segredo, CI ou custo).

## 3. Decisões pendentes

Responda pelo número, por exemplo "D01 A, D02 A". Sem resposta, vale a última linha de cada decisão.

### D01 — Podemos ligar os números do Task Gifts no Promo 360 na estreia de 05/01/2027?

- **Itens afetados:** I360-03
- **Opções:** (A) Sim: você cria a chave na tela de chaves e ela fica no cofre do Promo 360. (B) Esperar a equipe usar o Task Gifts primeiro.
- **Recomendação:** (A), porque leva minutos e sem dado o painel mostra vazio, não zero.
- **Etapas bloqueadas:** E008
- **Se não houver resposta:** A porta fica fechada e o Promo 360 sem os números.

### D02 — O bônus de combo do dia deve valer XP de verdade?

- **Itens afetados:** P17, P17-a, P17-b
- **Opções:** (A) Pagar: 3 ações no dia = 1,5x e 5 ou mais = 2x; o XP de quem usa bastante pode dobrar. (B) Não pagar: a tela deixa de falar em multiplicador.
- **Recomendação:** (A), porque a promessa já está na tela e o teto de 2x segura o exagero.
- **Etapas bloqueadas:** E027, E124, E125
- **Se não houver resposta:** A tela para de prometer multiplicador e o XP fica como está.

### D03 — O resgate da loja feito em 20/11 deve ser aprovado ou recusado?

- **Itens afetados:** UX-05
- **Opções:** (A) Aprovar pela tela de administração da loja. (B) Recusar, devolvendo as moedas.
- **Recomendação:** (A) se foi pedido real; (B) se foi teste.
- **Etapas bloqueadas:** E028
- **Se não houver resposta:** Continua pendente.

### D04 — O gestor deve ver o painel de BI com números da empresa inteira?

- **Itens afetados:** OBS-E01-03
- **Opções:** (A) Sim, mas só da equipe dele: exige recortar as funções por equipe, cerca de 1 semana, risco médio. (B) Não: BI fica só para administradores, ajuste imediato, sem custo.
- **Recomendação:** (B), porque hoje o gestor só vê zeros e nenhum gestor está cadastrado; o recorte pode vir quando houver.
- **Etapas bloqueadas:** E029
- **Se não houver resposta:** Vale a (B): a tela fecha para gestor até você decidir.

### D05 — Como uma certificação vencida deve ser renovada?

- **Itens afetados:** OBS-E02-08
- **Opções:** (A) Administrador ou gestor renova na tela da equipe: já funciona, sem custo. (B) Colaborador pede e o gestor aprova: tela e fila novas, cerca de 3 dias. (C) Renova sozinho ao refazer a trilha: cerca de 2 dias.
- **Recomendação:** (A) agora, e (C) quando houver treinamentos com validade em uso, porque hoje não há certificado emitido.
- **Etapas bloqueadas:** E030
- **Se não houver resposta:** Vale a (A): o colaborador vê a data e a orientação, sem botão.

### D06 — As permissões marcadas nas telas de papéis devem passar a valer de verdade?

- **Itens afetados:** OBS-E01-05, OBS-E02M-11
- **Opções:** (A) Sim: ligar permissão a telas e regras do banco, 2 a 3 semanas, risco de bloquear gente por engano. (B) Não por enquanto: manter só os papéis administrador, gestor e colaborador e avisar isso na tela, 1 dia.
- **Recomendação:** (B), porque há 1 administrador cadastrado e os três papéis cobrem o uso atual.
- **Etapas bloqueadas:** E031
- **Se não houver resposta:** Vale a (B): o aviso entra e nada muda no acesso.

### D07 — Quer ver no ranking os indicadores de cada área (vendas, layouts, conferências)?

- **Itens afetados:** E02-L72
- **Opções:** (A) Sim: integrar com os sistemas que têm esses dados (vendas, artes, compras, gravação, expedição), 2 a 4 semanas, depende dos outros sistemas. (B) Não agora: tirar os cartões vazios, imediato.
- **Recomendação:** (B) agora; a (A) só depois que o ranking por XP estiver em uso.
- **Etapas bloqueadas:** E032
- **Se não houver resposta:** Vale a (B): os cartões vazios saem da tela.

### D08 — O quiz diário deve pagar XP a quem joga?

- **Itens afetados:** OBS-E02M-21
- **Opções:** (A) Não: corrigir o texto da tela, que hoje promete XP sem pagar; sai na hora, sem custo. (B) Sim: definir XP por acerto e limite por dia; exige mudança no banco com sua aprovação e aumenta o XP em circulação.
- **Recomendação:** (A), porque acaba com a promessa falsa já; o prêmio pode vir depois com regra definida.
- **Etapas bloqueadas:** E033
- **Se não houver resposta:** Corrigir só o texto e não pagar nada.

### D09 — O seletor de idioma deve continuar no menu?

- **Itens afetados:** E03-L133, OBS-E03-53, OBS-F190-165
- **Opções:** (A) Tirar por enquanto, guardando as traduções prontas: 1 etapa, reversível. (B) Traduzir o app inteiro para inglês e espanhol: várias semanas e revisão a cada tela nova. (C) Deixar como está: só menu e login mudam.
- **Recomendação:** (A), porque a equipe usa português e hoje a troca muda só o menu.
- **Etapas bloqueadas:** E034
- **Se não houver resposta:** Seguir com (A).

### D10 — Algum sistema de fora precisa receber avisos ou ler dados do Task Gifts por chave própria?

- **Itens afetados:** E06-L45, OBS-E06-02
- **Opções:** (A) Ainda não: as telas de webhook e de chave de API avisam que não estão em uso, 2 etapas pequenas. (B) Sim: diga qual sistema e quais eventos; ligar os eventos reais leva de 6 a 10 etapas e envia dado para fora.
- **Recomendação:** (A), porque não há nenhuma assinatura nem chave cadastrada, e Promo 360 e Zapp já têm caminho próprio.
- **Etapas bloqueadas:** E035
- **Se não houver resposta:** Aplica-se só o aviso nas telas; nenhum dado sai.

### D11 — De onde devem vir turnover, faltas, custo por contratação e retorno financeiro do painel da diretoria?

- **Itens afetados:** E01-L70
- **Opções:** (A) Integrar com Departamento Pessoal e Promo Finance: 2 a 3 semanas, precisa de acesso aos dois. (B) Digitação mensal por um administrador: cerca de 3 dias, depende de alguém lançar. (C) Deixar separado como "depende de integração", sem custo.
- **Recomendação:** (C) agora e (A) quando os dois sistemas tiverem esses números confiáveis, porque digitar à mão costuma parar.
- **Etapas bloqueadas:** E060
- **Se não houver resposta:** Vale a (C): nada é estimado e os cartões ficam num bloco à parte.

### D12 — O que conta como "sequência de dias" do colaborador?

- **Itens afetados:** E03-L163, OBS-E03-07, OBS-E03-47
- **Opções:** (A) Entrar no sistema em dias úteis seguidos: fim de semana não quebra; ~1 dia. (B) Todos os dias corridos: simples, mas quase todo mundo zera na segunda-feira. (C) Dias de ponto pontual: só vale para quem registra ponto aqui (hoje ninguém).
- **Recomendação:** (A), porque combina com a rotina de trabalho e o ponto ainda não tem registro.
- **Etapas bloqueadas:** E061, E110 (e E136, E185, que dependem delas)
- **Se não houver resposta:** Seguir com (A).

### D13 — O sistema deve voltar a guardar tentativas de login com senha errada para o administrador ver?

- **Itens afetados:** E02-L801, OBS-E03-50, OBS-E03-58, OBS-E09-01
- **Opções:** (A) Não: tirar o painel parado; o bloqueio de senha errada segue com o Supabase; custo zero. (B) Sim, registrando pelo servidor: ~1 semana, pode exigir plano pago do Supabase para o gancho de senha.
- **Recomendação:** (A) agora, porque são 8 perfis; reavaliar (B) quando toda a empresa entrar.
- **Etapas bloqueadas:** E062, E063
- **Se não houver resposta:** O painel passa a dizer "Sem coleta desde 12/12" e nada é desligado no banco.

### D14 — O radar de competências deve ser uma avaliação da pessoa ou só um retrato do uso do sistema?

- **Itens afetados:** E03-L521
- **Opções:** (A) Retrato do uso: mudar o nome para "Índice de atividade por área" e explicar a conta; 1 etapa, sem custo. (B) Avaliação de verdade: o gestor dá nota por competência a cada ciclo; 3 a 4 semanas e rotina nova para os gestores. (C) Tirar o radar das telas.
- **Recomendação:** (A), porque hoje a nota sai de contagem de cursos, elogios e ponto, e pode ser lida como julgamento da pessoa.
- **Etapas bloqueadas:** E064
- **Se não houver resposta:** Seguir com (A).

### D15 — Podemos tirar dos rankings as 4 contas de demonstração criadas para testar o torneio?

- **Itens afetados:** OBS-E04-03, OBS-E04-06
- **Opções:** (A) Tirar com possibilidade de restaurar: some do ranking, do leilão e do torneio de teste. (B) Manter: os nomes fictícios seguem aparecendo ao lado da equipe.
- **Recomendação:** (A), porque ninguém real entrou por elas e elas têm XP que a equipe não consegue explicar.
- **Etapas bloqueadas:** E065, E066
- **Se não houver resposta:** As contas ficam como estão.

### D16 — Quando fechamos as rotações pendentes dos itens P01-a, INC-02, INC-03 e OBS-E08-01?

- **Itens afetados:** P01-a, INC-02, INC-03, INC-04
- **Opções:** (A) Marcar uma janela de cerca de 1 hora nesta semana, com um agente conferindo tudo depois; sem custo. (B) Deixar para depois.
- **Recomendação:** (A), porque é rápido, não tem custo e encerra quatro itens de uma vez.
- **Etapas bloqueadas:** E076
- **Se não houver resposta:** Nada é trocado e os itens seguem abertos.

### D17 — Podemos trocar os 12 colaboradores de teste pelo cadastro real do Departamento Pessoal?

- **Itens afetados:** ZAPP-03, DADOS-01, DADOS-02
- **Opções:** (A) Sim, com nome, telefone e departamento vindos do DP. (B) Manter o aviso só pelos grupos de departamento.
- **Recomendação:** (A), porque hoje nenhum aviso individual chega.
- **Etapas bloqueadas:** E077 (e E100, E150, que dependem delas)
- **Se não houver resposta:** O aviso segue só por grupo e nada é enviado a telefone.

### D18 — Podemos registrar por quais telas a equipe navega dentro do Task Gifts?

- **Itens afetados:** OBS-E09-02, OBS-E09-18
- **Opções:** (A) Sim: liga a medição que já está pronta, sem custo; grava tela, horário e usuário, sem texto digitado. Avisar a equipe. (B) Não: o painel de uso, os funis e o teste A/B ficam vazios.
- **Recomendação:** (A), com aviso à equipe, porque sem isso não há como saber o que é usado.
- **Etapas bloqueadas:** E078, E189
- **Se não houver resposta:** A medição continua desligada.

### D19 — Ligamos o aviso automático de erros (Sentry) no Task Gifts publicado?

- **Itens afetados:** E06-L36, E06-L37, E06-L103, E07-L255, F190-A18, OBS-E09-19
- **Opções:** (A) Ligar: 1 dia de trabalho, dado pessoal já é filtrado antes do envio; usa a conta Sentry existente e pode consumir a cota do plano. (B) Deixar desligado: sem custo, mas erro de tela só aparece quando alguém reclama.
- **Recomendação:** (A), porque o código e o filtro de privacidade já estão prontos e só falta o endereço.
- **Etapas bloqueadas:** E079, E128
- **Se não houver resposta:** Fica desligado; nada é enviado para fora.

### D20 — Quanto XP uma pessoa precisa para subir de nível?

- **Itens afetados:** P15-b
- **Opções:** (A) Manter 1.000 XP por nível, como o sistema calcula hoje, e acertar a tabela. (B) Usar a tabela cadastrada (100 no nível 2, 300 no 3), que faz subir bem mais rápido no começo e exige recalcular os níveis.
- **Recomendação:** (A), porque não mexe no nível de ninguém.
- **Etapas bloqueadas:** E096, E110
- **Se não houver resposta:** Continua 1.000 XP por nível.

### D21 — As metas dos painéis (ativos no dia, pontualidade 95%, treinamento 95%, nível 5+) devem ser mudadas por você pela tela? E a meta de nível 5+ é 20% ou 50%?

- **Itens afetados:** E02-L366, OBS-E02-29, OBS-E02-30, OBS-E02M-13
- **Opções:** (A) Tela de metas para o administrador: cerca de 3 dias, cria uma tabela nova. (B) Metas fixas num arquivo só: 1 dia, mudar exige pedir ao time.
- **Recomendação:** (A), com nível 5+ em 20%, porque hoje a mesma meta vale 50 numa tela e 20 na outra.
- **Etapas bloqueadas:** E097, E147–E149
- **Se não houver resposta:** Só a unificação é feita, com 20%; a tela de metas espera.

### D22 — O comparativo de clima com o mercado fica sem números ou você fornece uma pesquisa com fonte?

- **Itens afetados:** E02-L628, OBS-E02M-06, OBS-E02M-07
- **Opções:** (A) Remover os 20 números atuais, que não têm fonte citada, e mostrar "sem referência de mercado". (B) Você indica uma pesquisa confiável e nós cadastramos com a fonte visível; depende de você ter ou comprar o estudo.
- **Recomendação:** (A), porque comparar o time com número sem origem leva a decisão errada; (B) fica aberta.
- **Etapas bloqueadas:** E098, E099
- **Se não houver resposta:** A tela diz que não há referência; os números ficam no banco sem aparecer.

### D23 — Quais jogos e cadastros entram primeiro em uso com o time?

- **Itens afetados:** E02-L478, E02-L519, E02-L671, OBS-E02M-22
- **Opções:** (A) Piloto pequeno: ligar as pessoas a departamento e cargo, 20 perguntas do dia e 1 batalha de chefão, com teto de moedas definido por você. (B) Ligar tudo de uma vez (previsões, trocas, campanhas em equipe). (C) Não ativar jogos novos agora.
- **Recomendação:** (A), porque mostra em um mês o que o time usa, com custo de moedas controlado.
- **Etapas bloqueadas:** E100, E150
- **Se não houver resposta:** Nada é ativado; os recursos continuam prontos e vazios.

### D24 — Podemos tirar do Vercel as variáveis de servidor que o app não usa?

- **Itens afetados:** AG-07, OBS-AG-01
- **Opções:** (A) Retirar depois de conferir os nomes. (B) Deixar.
- **Recomendação:** (A), porque o app publicado não precisa delas.
- **Etapas bloqueadas:** E101, E187
- **Se não houver resposta:** Só a conferência por nome é feita; nada é retirado.

### D25 — A pesquisa contínua segue em 2027 com perguntas novas aprovadas por você? O ciclo atual acaba em 31/12.

- **Itens afetados:** E02-L622, E02-L625, E02-L633, OBS-E02M-04
- **Opções:** (A) Sim: preparamos de 28 a 56 perguntas cobrindo os 28 fatores, você aprova e abrimos ciclo trimestral. (B) Só prorrogar o ciclo atual com as 6 perguntas; clima por fator e NR-1 continuam vazios. (C) Pausar a pesquisa.
- **Recomendação:** (A), porque sem perguntas ligadas aos fatores o diagnóstico e a matriz NR-1 nunca terão dado.
- **Etapas bloqueadas:** E126, E127, E129, E130
- **Se não houver resposta:** Construir as telas e o rascunho das perguntas; não abrir ciclo novo.

### D26 — Podemos abrir uma pesquisa de 10 perguntas sobre a facilidade de uso do sistema?

- **Itens afetados:** UX-04
- **Opções:** (A) Sim, em janeiro, por 14 dias. (B) Só depois que mais gente estiver usando.
- **Recomendação:** (B), porque com 8 contas e 2 ativas o resultado não teria massa.
- **Etapas bloqueadas:** E146
- **Se não houver resposta:** A pesquisa não é criada.

### D27 — Quer que a equipe entre com a conta Google?

- **Itens afetados:** E07-L233, OBS-F190-190
- **Opções:** (A) Não: remove o botão que nunca aparece e o resto da Lovable, 1 etapa. (B) Sim: integração nova pelo Supabase, precisa de cadastro no Google e de regra para limitar ao domínio da empresa, cerca de 1 semana.
- **Recomendação:** (A), porque o login por senha e por digital já funciona e ninguém usa o Google hoje.
- **Etapas bloqueadas:** E151 (e E178, que dependem delas)
- **Se não houver resposta:** O botão continua escondido e nada muda para a equipe.

### D28 — O colaborador deve receber e-mail quando a conta dele entrar em um aparelho novo?

- **Itens afetados:** E05-L57, E06-L41, E06-L43
- **Opções:** (A) Não: ele passa a ser avisado no sino do sistema e o código de e-mail sai, 1 etapa. (B) Sim, além do sino: precisa de conta no Resend e do domínio da empresa verificado, custo zero no volume atual.
- **Recomendação:** (A), porque o aviso no sino resolve sem conta nova; hoje o colaborador não é avisado de jeito nenhum.
- **Etapas bloqueadas:** E152
- **Se não houver resposta:** Faz-se só o aviso no sino; nenhum e-mail é enviado.

### D29 — Por onde você quer receber um alerta grave do sistema quando não estiver com ele aberto?

- **Itens afetados:** E06-L52
- **Opções:** (A) WhatsApp, pelo Zapp que já está ligado: sem custo novo, 1 etapa. (B) Slack: exige ter Slack na empresa. (C) Só dentro do Task Gifts, como hoje.
- **Recomendação:** (A), porque a ligação com o Zapp já existe e é onde a equipe está.
- **Etapas bloqueadas:** E153
- **Se não houver resposta:** Continua só dentro do Task Gifts.

### D30 — Podemos retirar a cópia do canal de envio do Zapp que ficou publicada sem uso?

- **Itens afetados:** CAN-01
- **Opções:** (A) Retirar, guardando o código em arquivo. (B) Manter publicada como reserva.
- **Recomendação:** (A), se os registros confirmarem 30 dias sem chamada.
- **Etapas bloqueadas:** E188
- **Se não houver resposta:** A cópia fica como está e o aviso segue pelo canal oficial.

### D31 — Manter o mínimo de 5 respostas para mostrar resultado de clima?

- **Itens afetados:** OBS-E02M-01
- **Opções:** (A) Manter 5: protege o anonimato; com 8 pessoas aparece só o resultado geral. (B) Baixar para 3: libera algum recorte, mas fica fácil adivinhar quem respondeu.
- **Recomendação:** (A), porque num time de 8 pessoas um número menor revela quem respondeu.
- **Etapas bloqueadas:** nenhuma; a resposta é registrada em E192
- **Se não houver resposta:** Continua 5.

### D32 — Vamos observar 5 pessoas de cada perfil usando o Task Gifts com o roteiro pronto?

- **Itens afetados:** OBS-E09-17
- **Opções:** (A) Sim: cerca de 30 minutos por pessoa, com alguém do RH acompanhando. (B) Depois que a equipe toda estiver usando.
- **Recomendação:** (B), porque hoje há só 8 contas e 2 pessoas ativas na semana.
- **Etapas bloqueadas:** nenhuma; a resposta é registrada em E192
- **Se não houver resposta:** O roteiro fica guardado em docs/ux/roteiro-usabilidade.md.

### D33 — Quer usar competências por cargo e avaliação de competência neste sistema?

- **Itens afetados:** P15-a
- **Opções:** (A) Sim: você define a lista, o nível por cargo e quem avalia; depois vem a tela (obra grande). (B) Não agora: as tabelas ficam vazias.
- **Recomendação:** (B), porque avaliação de pessoas pede regra sua antes de tela.
- **Etapas bloqueadas:** nenhuma; a resposta é registrada em E192
- **Se não houver resposta:** Fica como está, sem tela nova.

## 4. Regras globais de execução

1. Uma etapa por vez por agente. Marque no CSV `em andamento — <agente> — <data/hora>` antes de começar; não pegue etapa já marcada por outro.
2. Antes de começar, liste as PRs abertas. Se houver PR aberta tocando os mesmos arquivos, pare e reporte.
3. Branch nova a partir da `main` atualizada: `claude/<tipo>-P200-E<NNN>-<slug>-<AAMMDD-HHMM>` (tipo = fix, feat, chore, infra ou docs). Nunca commit na `main`. Nunca escrever em branch de outro agente.
4. Diff mínimo: só o que a etapa pede. Achou outro problema? Anote em "Achados fora de escopo" e não corrija.
5. Commits curtos com prefixo do tipo, em português e sem ponto final. PR com a etapa, os IDs, o que mudou e o que foi verificado de verdade, no modelo `.github/PULL_REQUEST_TEMPLATE.md`.
6. Risco R3 (banco, dado, permissão, segredo, CI, infra, custo, arquitetura): abra a PR com a volta escrita e **não faça o merge** sem a aprovação do dono registrada (quem e quando).
7. Nunca afirme que testou o que não rodou. Sem prova, marque `não verificado — motivo`.
8. Ao concluir, marque os checkboxes, anexe as evidências, atualize a matriz e o status (`✅ concluída`, `⛔ bloqueada — motivo`, `↩️ revertida`).
9. As restrições do dono e o `AGENTS.md` prevalecem sobre este plano.
10. O retrato é de 31/12. Reconfirme a evidência na `main` do dia antes de mexer; se já foi resolvido, feche como `resolvido por terceiros` com a prova.
11. Travou por acesso, erro ou dependência: escreva o erro exato na etapa, marque `⛔ bloqueada` e pare. Não pule a dependência nem amplie o escopo.
12. O merge na `main` publica o site (Vercel) e as funções do servidor. Migration só entra pelo workflow manual `db-migrate.yml` (mode=check, depois mode=apply), rodado na `main`. O merge publica a tela antes do banco: quando a preparação também muda tela ou função, faça o merge e a aplicação na mesma janela. Função nova de banco só conta como entregue depois de executada uma vez no banco real.
13. Só apague arquivo, método ou coluna depois de repetir a busca do contexto da etapa e ver zero uso.
14. O repositório é público. Segredo, dado pessoal e detalhe de falha aberta não entram em plano, commit ou PR; onde a etapa diz "detalhe com o dono", fale com ele antes de mexer.
15. Etapa com decisão pendente fica bloqueada até a resposta, exceto a parte descrita em "Se não houver resposta".
16. `⚠️ confirmar` marca o que não foi conferido no código: confirme antes de usar.

## 5. Mapa de ondas

| Onda | Objetivo | Etapas | Depende de | Paralelismo |
| --- | --- | --- | --- | --- |
| Preparação | Conferir o ponto de partida, as respostas do dono e os acessos | E001–E005 | nenhuma | 0 com par paralelo, 5 em sequência |
| Onda 1: Parar de prometer o que o sistema não cumpre | Erro ou promessa falsa que o colaborador vê, regra de leitura das pesquisas e a porta do Promo 360, que estreia em 05/01/2027 | E006–E036 | preparação | 28 com par paralelo, 3 em sequência |
| Onda 2: Mostrar só número verdadeiro | Painéis e avisos que hoje exibem zero, risco ou média sem dado por trás | E037–E067 | preparação | 28 com par paralelo, 3 em sequência |
| Onda 3: Fazer rodar o que deveria rodar | Rotinas, integrações e IA que existem e não têm prova de funcionamento | E068–E080 | preparação | 12 com par paralelo, 1 em sequência |
| Onda 4: Preparar a base do banco e dos dados | Regras, tabelas e cadastros de que as próximas ondas dependem | E081–E102 | preparação, onda 3 | 17 com par paralelo, 5 em sequência |
| Onda 5: Completar o que ficou pela metade | Funções úteis que param no meio do caminho | E103–E131 | preparação, onda 1, onda 2, onda 3, onda 4 | 28 com par paralelo, 1 em sequência |
| Onda 6: Entregar o que falta e tirar o que ninguém usa | Itens novos já previstos e código sem consumidor | E132–E154 | preparação, onda 1, onda 2, onda 4 | 21 com par paralelo, 2 em sequência |
| Onda 7: Deixar a casa em ordem | Limpeza, testes e documentos que evitam retrabalho | E155–E190 | preparação, onda 3, onda 4, onda 5, onda 6 | 35 com par paralelo, 1 em sequência |
| Fechamento | Provar o que fechou, corrigir os documentos e prestar contas | E191–E200 | preparação, onda 1, onda 2, onda 3, onda 4, onda 5, onda 6, onda 7 | 4 com par paralelo, 6 em sequência |

Uma etapa começa quando as dependências dela fecharem, mesmo que outra da onda anterior espere decisão. Cada onda termina com uma verificação em produção.

## 6. As 200 etapas

- **Preparação:** [E001 a E005](etapas/onda-0-preparacao.md) · 0 R3
- **Onda 1: Parar de prometer o que o sistema não cumpre:** [E006 a E015](etapas/onda-1-promessas-1.md), [E016 a E025](etapas/onda-1-promessas-2.md), [E026 a E036](etapas/onda-1-promessas-3.md) · 11 R3
- **Onda 2: Mostrar só número verdadeiro:** [E037 a E046](etapas/onda-2-numeros-verdadeiros-1.md), [E047 a E056](etapas/onda-2-numeros-verdadeiros-2.md), [E057 a E067](etapas/onda-2-numeros-verdadeiros-3.md) · 6 R3
- **Onda 3: Fazer rodar o que deveria rodar:** [E068 a E073](etapas/onda-3-rotinas-e-integracoes-1.md), [E074 a E080](etapas/onda-3-rotinas-e-integracoes-2.md) · 7 R3
- **Onda 4: Preparar a base do banco e dos dados:** [E081 a E090](etapas/onda-4-base-do-banco-1.md), [E091 a E102](etapas/onda-4-base-do-banco-2.md) · 16 R3
- **Onda 5: Completar o que ficou pela metade:** [E103 a E112](etapas/onda-5-completar-o-parcial-1.md), [E113 a E121](etapas/onda-5-completar-o-parcial-2.md), [E122 a E131](etapas/onda-5-completar-o-parcial-3.md) · 13 R3
- **Onda 6: Entregar o que falta e tirar o que ninguém usa:** [E132 a E142](etapas/onda-6-entregar-e-remover-1.md), [E143 a E154](etapas/onda-6-entregar-e-remover-2.md) · 3 R3
- **Onda 7: Deixar a casa em ordem:** [E155 a E163](etapas/onda-7-casa-em-ordem-1.md), [E164 a E173](etapas/onda-7-casa-em-ordem-2.md), [E174 a E181](etapas/onda-7-casa-em-ordem-3.md), [E182 a E190](etapas/onda-7-casa-em-ordem-4.md) · 5 R3
- **Fechamento:** [E191 a E200](etapas/onda-8-fechamento.md) · 0 R3

## 7. Matriz de rastreabilidade e excluídos

Em [`MATRIZ_RASTREABILIDADE.md`](MATRIZ_RASTREABILIDADE.md): cada ID em aberto com as etapas que o resolvem e cada excluído com o motivo.

## 8. Autoverificação

- [x] Arquivos da auditoria lidos (tabela abaixo), com as leituras parciais declaradas.
- [x] 200 etapas, de E001 a E200, sem etapa genérica.
- [x] 364 IDs em aberto, todos na matriz com etapa ou decisão; nenhuma etapa sem origem.
- [x] Nenhum item abandonado voltou sem decisão do dono.
- [x] 61 etapas R3, todas com aprovação no checklist e volta descrita.
- [x] Dependências sem ciclo e nenhuma para etapa posterior.
- [x] Etapas marcadas como paralelas não tocam os mesmos arquivos; migrations ficam em sequência.
- [x] Arquivos citados existem em `2411c77f`, são novos ou trazem `⚠️ confirmar`.
- [x] 33 decisões com recomendação e etapas bloqueadas.

| Arquivo lido | Bytes | Leitura |
| --- | --- | --- |
| `docs/estado/01-paginas-e-rotas.md` | 49026 | inteira |
| `docs/estado/02-componentes.md` | 211344 | inteira |
| `docs/estado/03-hooks-services-lib.md` | 212467 | inteira |
| `docs/estado/04-dados-e-runtime.md` | 18383 | texto; o inventário nominal, por busca |
| `docs/estado/05-edge-functions.md` | 58062 | inteira |
| `docs/estado/06-integracoes.md` | 38184 | inteira |
| `docs/estado/07-infra-ci-testes.md` | 47203 | inteira |
| `docs/estado/08-migrations.md` | 47349 | em parte: títulos e linhas 756 a 954 |
| `docs/estado/09-validacao-e-errata.md` | 117051 | inteira |
| `docs/estado/10-verificacao-ao-vivo-2026-12-13.md` | 4576 | texto; o inventário nominal, por busca |
| `docs/estado/22-auditoria-de-resgate-20261229.md` | 4704 | inteira |
| `docs/estado/README.md` | 1512 | inteira |
| `docs/estado/anexo-citacoes-inexistentes.md` | 4490 | inteira |
| `docs/pendencias/01-mcp-json-com-segredo.md` | 3564 | inteira |
| `docs/pendencias/02-profiles-update-sem-restricao-de-coluna.md` | 9872 | inteira |
| `docs/pendencias/03-csp-hibp-pwnedpasswords.md` | 2060 | inteira |
| `docs/pendencias/04-navegacao-rotas-sem-entrada-rota-fantasma.md` | 806 | inteira |
| `docs/pendencias/05-lockfiles-triplos-package-manager.md` | 1162 | inteira |
| `docs/pendencias/06-orfaos-frontend-etapa-164.md` | 21087 | inteira |
| `docs/pendencias/06-secret-edge-allowlist-ausente.md` | 3638 | inteira |
| `docs/pendencias/07-fato-da-economia-forjavel-pelo-cliente.md` | 11537 | inteira |
| `docs/pendencias/08-credito-junto-do-fato.md` | 2942 | inteira |
| `docs/pendencias/09-gabarito-do-quiz-fechado.md` | 5530 | inteira |
| `docs/pendencias/10-2fa-sem-enforcement-no-servidor.md` | 7869 | inteira |
| `docs/pendencias/11-auditoria-branches-remotas.md` | 13757 | inteira |
| `docs/pendencias/11-duelo-semanal-sem-apuracao.md` | 3275 | inteira |
| `docs/pendencias/12-resposta-do-quiz-nao-gravava.md` | 4081 | inteira |
| `docs/pendencias/13-caminho-de-security-alerts.md` | 2972 | inteira |
| `docs/pendencias/14-auditoria-prs-fechadas-sem-merge.md` | 7804 | inteira |
| `docs/pendencias/15-backend-sem-ui.md` | 18031 | inteira |
| `docs/pendencias/16-ligas-e-rankings-legiveis-por-visitante.md` | 2123 | inteira |
| `docs/pendencias/17-combo-pago-pelo-banco.md` | 918 | inteira |
| `docs/pendencias/_linha-de-base.md` | 3595 | inteira |
| `docs/pendencias/_ordem.md` | 54972 | inteira |
| `docs/pendencias/_regras-de-negocio.md` | 800 | inteira |
| `docs/pendencias/backlog-herdado-02-12.md` | 7570 | inteira |
| `docs/prod-readiness.md` | 25932 | inteira |
| `ESTADO_ATUAL.md` | 34712 | inteira |
| `docs/garimpo/INVENTARIO.md` | 30009 | inteira |
| `docs/planos/PLANO-190-ETAPAS-FRONTEND.md` | 697773 | Anexo A |
| `docs/planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md` | 803619 | Anexo A e situação |
| `docs/auditoria-migrations/MIGRATIONS-PRESAS.md` | 1682 | inteira |
| `docs/auditoria-rpc-2811.md` | 3967 | inteira |
| `docs/contratos/indicadores-360/gifts.md` | 3132 | inteira |
| `docs/incidente-migrate-helper.md` | 6933 | inteira |
| `docs/zapp-aviso-colaboradores.md` | 9112 | inteira |
| `docs/plano-dados-reais-colaboradores.md` | 1500 | inteira |
| `docs/porta-canal.md` | 1282 | inteira |
| `docs/ux/escala-tipografica.md` | 3626 | inteira |
| `docs/ux/kpis-navegacao.md` | 8375 | inteira |
| `docs/ux/roteiro-usabilidade.md` | 6125 | inteira |

De `docs/agentes/` foram lidos só os trechos que declaram falta.

## 9. Achados fora de escopo

_Vazio. Os executores anotam aqui: data, etapa, o que foi visto e onde._
