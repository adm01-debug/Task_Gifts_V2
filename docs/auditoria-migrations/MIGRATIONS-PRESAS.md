# As oito migrations presas fora da main

Os testes de banco que ficaram na PR #1200 esperam oito migrations que **não estão na `main`**
nem em nenhuma branch publicada. Rastreei cada uma até o commit que a criou (todos no histórico
local, branch `mirror-backup`/objetos soltos). Este documento é a prova de que o trabalho existe
e onde está; a publicação de cada uma é uma PR própria, porque todas são DDL em produção.

| Migration | Origem | O que faz |
|---|---|---|
| `20261301400000_certificado_pelo_servidor.sql` | `fa1eeee58` | certificado de trilha passa a ser emitido pelo banco |
| `20261301100000_combo_calculado_no_servidor.sql` | `474c45deb` | multiplicador do combo do dia calculado no banco |
| `20261301100000_missao_e_kudos_sem_forja.sql` | `a28eba489` | progresso de missão, limite e XP do elogio decididos no banco |
| `20261301200000_dois_fatores_nas_acoes_de_admin.sql` | `26267e9fe` | exige 2FA verificado nas ações de admin |
| `20261301200100_loja_admin_volta_a_gravar.sql` | `a97e80509` | devolve ao painel de admin a gravação de recompensas e promoções |
| `20261301200200_resgate_nao_cobra_acima_do_exibido.sql` | `731829578` | resgate recusa cobrar acima do valor mostrado |
| `20261301300000_missao_e_kudos_sem_forja.sql` | `a28eba489` | versão posterior da de missão/kudos (conferir qual vale) |
| `20261300500000_guarda_do_add_coins.sql` | já na `main` | — |

Três dessas migrations usam a mesma versão `20261301100000`; antes de publicar, cada uma precisa
de versão própria. Os commits também carregam a mudança de front correspondente (serviços, telas e
testes), então a publicação de cada uma leva código junto.
