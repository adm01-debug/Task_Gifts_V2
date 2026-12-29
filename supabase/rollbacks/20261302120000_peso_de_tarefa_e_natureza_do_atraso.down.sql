-- Volta da 20261302120000_peso_de_tarefa_e_natureza_do_atraso.sql (E456).
-- Uso: psql -v ON_ERROR_STOP=1 -f 20261302120000_peso_de_tarefa_e_natureza_do_atraso.down.sql
-- Ordem importa: as tabelas saem primeiro, porque levam o gatilho junto.
-- O gatilho de imutabilidade do extrato depende de public.extrato_pontos_imutavel();
-- deixar a funcao para o fim evita erro de "other objects depend on it".

DROP TABLE IF EXISTS public.extrato_pontos CASCADE;
DROP TABLE IF EXISTS public.atraso_pendente_do_gestor CASCADE;
DROP TABLE IF EXISTS public.pesos_tarefa CASCADE;

DROP FUNCTION IF EXISTS public.meu_extrato_de_pontos(integer);
DROP FUNCTION IF EXISTS public.classificar_atraso_da_tarefa(uuid, text, text);
DROP FUNCTION IF EXISTS public.atrasos_a_classificar(integer);
DROP FUNCTION IF EXISTS public.abrir_atraso_do_gestor(text, text, uuid, uuid, text, numeric, smallint, text);
DROP FUNCTION IF EXISTS public.listar_pesos_tarefa(text);
DROP FUNCTION IF EXISTS public.cadastrar_peso_tarefa(text, text, text, smallint, smallint, smallint, smallint, smallint, boolean, boolean, boolean, text, integer);
DROP FUNCTION IF EXISTS public.bonus_da_entrega(integer, boolean, boolean, integer, boolean);
DROP FUNCTION IF EXISTS public.simular_atraso_da_tarefa(text, text, numeric, smallint, text, numeric, integer);
DROP FUNCTION IF EXISTS public.fator_da_natureza(text);
DROP FUNCTION IF EXISTS public.fator_do_dano(smallint);
DROP FUNCTION IF EXISTS public.atraso_do_dia_util(numeric, boolean, numeric);
DROP FUNCTION IF EXISTS public.extrato_pontos_imutavel();
DROP FUNCTION IF EXISTS public.pesos_tarefa_antes_de_gravar();
DROP FUNCTION IF EXISTS public.peso_do_caso(public.pesos_tarefa);
DROP FUNCTION IF EXISTS public.faixa_do_peso(integer);