-- Funcoes do aviso, versao anterior: tambem nasceram abertas para anon ---------
-- O default do schema concede EXECUTE a PUBLIC (e portanto a anon) em toda funcao
-- nova. As duas funcoes criadas em 20261295000000 receberam GRANT para
-- authenticated/service_role mas nao foram fechadas para PUBLIC, entao qualquer
-- visitante sem login chamava. Conferido no banco em 16/12/2026: proacl ainda
-- mostrava "=X/postgres" e "anon=X/postgres" nas duas.
REVOKE ALL ON FUNCTION public.zapp_grupo_do_colaborador(uuid) FROM PUBLIC, anon

REVOKE ALL ON FUNCTION public.zapp_destinos_do_colaborador(uuid) FROM PUBLIC, anon
