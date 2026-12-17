# Roteiro de teste de usabilidade (etapa 182)

Roteiro padrao para rodar teste de usabilidade com pessoas reais nos fluxos que
o app realmente tem. Uma sessao dura 45 minutos, com 5 pessoas por perfil
(NN/g: 5 people acharam ~85% dos problemas) e duas rodadas — a segunda depois
de corrigir o que a primeira revelar.

Este documento e o **aceite** da etapa 182: tarefas, criterio de sucesso,
termo de consentimento e modelo de planilha de achados. A execucao da rodada
piloto depende do RH/dono (agendar pessoa e horario); nao e tarefa de agente.

## Perfis

| Perfil | Quem                                       | Onde roda                       |
| ------ | ------------------------------------------ | ------------------------------- |
| A      | colaborador comum, no celular do dia a dia | celular real, tela ~360x640     |
| B      | gestor de equipe                           | desktop, 1366x768               |
| C      | admin                                      | desktop, tela densa (1920x1080) |

## Tarefas

Formato: **tarefa** -> criterio de sucesso -> tempo-alvo. O moderador le a
tarefa e nao diz onde clicar.

### Perfil A (celular)

- **A1. Entrar na conta e chegar ao inicio** — autenticado com 2FA, na tela
  inicial. Alvo < 60 s, medindo separado o tempo de espera de rede
  (`verify-ip` roda por edge function e o 2FA acontece no login) e o tempo de
  hesitacao da pessoa: sem essa separacao o numero mede deploy, nao usabilidade.
- **A2. Resgatar uma recompensa com o saldo atual** — recompensa resgatada,
  saldo conferido. Alvo < 90 s, 0 ajuda. A conta de teste precisa de recompensa
  com `price_coins` menor ou igual ao saldo, porque o resgate passa por um
  dialogo de confirmacao que mostra o saldo que sobra.
- **A3. Registrar o ponto** — registro do dia concluido. Alvo < 20 s.
- **A4. Dar um kudos a um colega** — kudos enviado. Alvo < 40 s.
- **A5. Concluir um modulo de trilha e voltar para a lista** — modulo
  concluido, de volta a lista. Alvo < 2 min, sem se perder.
- **A6. Achar a Liga e a propria posicao** — liga aberta e posicao lida em voz
  alta. Alvo < 30 s.

### Perfil B (desktop, gestor)

- **B1. Criar uma missao e atribuir a equipe** — missao publicada. Alvo < 4 min.
- **B2. Aprovar um resgate pendente** — resgate aprovado.
- **B3. Achar o relatorio da equipe** — relatorio aberto.

### Perfil C (admin)

- **C1. Criar uma campanha com meta** — campanha criada.
- **C2. Achar quem alterou o papel de alguem** — linha de auditoria lida.
- **C3a. No celular, encontrar a Loja e ver o proprio saldo** — mede o custo de
  a Loja nao estar na barra inferior: hoje ela so aparece pelo menu "mais"
  (gaveta). Sucesso = chegou a Loja e leu o saldo; registre quantos toques a
  pessoa precisou e quantas vezes ela tentou a barra de baixo primeiro.
- **C3b. Encontrar o Admin da Loja** — tela administrativa da loja aberta
  (rota `/loja/admin`, so para admin).

## Metodo

1. Pensar em voz alta; moderador neutro, sem dar dica e sem defender o produto.
2. Registrar por tarefa: **S** (sucesso) / **P** (sucesso com ajuda) / **F**
   (falhou), tempo, quantos erros, quantos toques no Voltar, frases literais.
3. Fechar com SUS (10 perguntas) e a pergunta unica: "o que foi mais confuso?".
4. Achado vira linha na planilha com severidade 0-4 (Nielsen) e dono.

## Termo de consentimento (modelo)

> Voce esta participando de um teste de usabilidade do nosso sistema de
> reconhecimento. A sessao dura cerca de 45 minutos. Estamos avaliando o
> sistema, nao voce: nao existe resposta errada. Vamos observar e anotar o que
> acontece e, com sua autorizacao, gravar audio da sua fala. Nao gravamos seu
> rosto sem autorizacao separada. Suas anotacoes ficam fora deste repositorio,
> guardadas apenas com um codigo (P1, P2, ...), sem seu nome, e-mail ou CPF.
> Voce pode parar a qualquer momento, sem precisar justificar, e pedir que
> apaguemos o que foi registrado.
>
> Participante: `<nome>` — Codigo: `P__` — Data: `__/__/____`
> Autorizo gravacao de audio: ( ) sim ( ) nao
> Autorizo gravacao de imagem: ( ) sim ( ) nao
> Assinatura: `______________________`

O moderador guarda o termo assinado fora do repositorio (LGPD: dado pessoal
nao entra no git). O repositorio e **publico**: nada de nome real, e-mail,
CPF, telefone ou credencial de participante — nem da conta de teste — em
commit, PR, issue ou print. Transcricoes e achados brutos tambem ficam fora do
repo; aqui so entra o achado agregado.

## Conta de teste

- Conta dedicada, criada pelo admin, com nome ficticio e dados inventados
  (missao, saldo de moedas, resgate pendente, trilha com modulo aberto).
- Credenciais entregues na sessao pelo moderador, nunca escritas no repo.
- Saldo suficiente para a tarefa A2 e um resgate pendente para a B2.

## Modelo de planilha de achados

| #   | Tarefa | Perfil | Resultado (S/P/F) | Tempo | Erros             | Frase literal                  | Achado                                 | Severidade (0-4) | Dono  |
| --- | ------ | ------ | ----------------- | ----- | ----------------- | ------------------------------ | -------------------------------------- | ---------------- | ----- |
| 1   | C3a    | A      | F                 | 140 s | 3 toques na barra | "a loja nao esta aqui embaixo" | Loja fora da barra inferior no celular | 3                | front |
| 2   |        |        |                   |       |                   |                                |                                        |                  |       |

Severidade: 0 = nao e problema; 1 = cosmetico; 2 = pequeno; 3 = grande (a
pessoa erra ou demora muito); 4 = catastrofico (nao consegue concluir). A
planilha preenchida fica fora do repo; o resumo agregado entra como issue.

## Referencias

- NN/g, _Why You Only Need to Test with 5 Users_: <https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/>
- NN/g, _Usability Testing 101_: <https://www.nngroup.com/articles/usability-testing-101/>
- NN/g, _How to Rate the Severity of Usability Problems_: <https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/>
