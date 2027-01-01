-- E456: o evento do kit abre o rito do atraso.
-- Confere que `tarefa.atrasada` chega ao dossie pelo receptor (o caminho real
-- do kit promo-tarefas) e que `tarefa.reaberta` estorna o rito ainda proposto,
-- sem tocar em rito ja decidido. Roda em banco descartavel.
-- Uso: scripts/db-tests/rodar.sh --sem-sugestao scripts/db-tests/esquema-e456-receptor.sql \
--        scripts/db-tests/e456-receptor-rito.sql \
--        supabase/migrations/20261305160000_rito_da_natureza_do_atraso.sql:supabase/migrations/20261305180000_evento_do_kit_abre_o_rito.sql

BEGIN;

-- 0) Papeis de mentira e a funcao antiga economy_credit (so a assinatura:
--    o rito nao chama creditos; o receptor chama, e devolve already=true).
CREATE TABLE IF NOT EXISTS public.prova_papeis (user_id uuid NOT NULL, papel text NOT NULL);
CREATE OR REPLACE FUNCTION public.has_role(p_user uuid, p_role text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$ SELECT EXISTS (SELECT 1 FROM public.prova_papeis x WHERE x.user_id = p_user AND x.papel = p_role); $fn$;

CREATE OR REPLACE FUNCTION public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer DEFAULT 0)
RETURNS TABLE(id uuid, xp integer, level integer, coins integer, amount integer, already boolean)
LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $fn$ SELECT pr.id, pr.xp, 0, pr.coins, 0, true FROM public.profiles pr WHERE pr.id = p_user_id; $fn$;

DO $prova$
DECLARE
  v_ana    uuid := gen_random_uuid();
  v_gestor uuid := gen_random_uuid();
  v_dono   uuid := gen_random_uuid();
  v_dono2  uuid := gen_random_uuid();
  v_dono3  uuid := gen_random_uuid();
  v_dono4  uuid := gen_random_uuid();
  v_atr    public.atraso_pendente_do_gestor;
  v_dias   integer;
  v_ev     jsonb;
  v_n      integer;
BEGIN
  INSERT INTO public.profiles (id, coins) VALUES (v_ana, 0), (v_gestor, 0);
  INSERT INTO public.prova_papeis (user_id, papel) VALUES (v_gestor, 'manager');
  INSERT INTO public.tarefa_pontuacao_config (id, xp_padrao, coins_padrao, xp_por_hora_util_atraso,
    bonus_antecipacao_percent, percentual_xp_em_atraso, percentual_moedas_em_atraso)
  VALUES (true, 50, 25, 10, 10, 100, 50);

  INSERT INTO public.external_tasks (external_system, external_id, title, user_email, status, user_id,
    tarefa_dono_id, versao_dono, origem_tarefa)
  VALUES
    ('promo-tarefas', v_dono::text,  'Tarefa 1', 'a@x', 'pending', v_ana, v_dono, 1, 'delegada'),
    ('promo-tarefas', v_dono2::text, 'Tarefa 2', 'a@x', 'pending', v_ana, v_dono2, 1, 'delegada'),
    ('promo-tarefas', v_dono3::text, 'Tarefa 3', 'a@x', 'pending', v_ana, v_dono3, 1, 'delegada');

  v_dias := GREATEST(0, COALESCE((public.regra_de_pontos_em_vigor() ->> 'dias_ouvir')::integer, 2));

  -- (1) tarefa.atrasada do kit abre o dossie, ja ouvido e manifestado (sem manifestacao).
  v_ev := public.aplicar_evento_tarefa(gen_random_uuid(), 'tarefa.atrasada', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'titulo', 'Tarefa 1', 'versao_dono', 2,
                       'atraso_horas_uteis', 6, 'dia', now(), 'responsavel_id', v_ana,
                       'responsavel_colaborador_id', v_ana));
  SELECT * INTO v_atr FROM public.atraso_pendente_do_gestor
   WHERE sistema = 'promo-tarefas' AND tarefa_dono_id = v_dono;
  IF v_atr.id IS NULL THEN
    RAISE EXCEPTION 'o atraso do kit nao abriu o dossie (efeito: %)', v_ev;
  END IF;
  IF v_atr.etapa_do_rito <> 'ouvida' OR v_atr.grau_proposto <> 'G1' THEN
    RAISE EXCEPTION 'o atraso deveria estar em ouvida/G1; veio %/%', v_atr.etapa_do_rito, v_atr.grau_proposto;
  END IF;
  IF NOT v_atr.sem_manifestacao OR v_atr.manifestado_em IS NULL THEN
    RAISE EXCEPTION 'o dossie do kit deveria ficar manifestado (auto)';
  END IF;
  IF v_atr.atraso_horas_uteis <> 6 THEN
    RAISE EXCEPTION 'as horas do evento se perderam: %', v_atr.atraso_horas_uteis;
  END IF;
  IF v_atr.ouvir_ate IS NULL OR v_atr.ouvir_ate < now() + make_interval(days => v_dias - 1) THEN
    RAISE EXCEPTION 'ouvir_ate fora do prazo (dias_ouvir=%): %', v_dias, v_atr.ouvir_ate;
  END IF;
  IF (v_ev ->> 'rito_atraso_id')::uuid <> v_atr.id OR v_ev ->> 'rito_etapa' <> 'ouvida' THEN
    RAISE EXCEPTION 'o efeito nao registrou o rito: %', v_ev;
  END IF;
  IF v_ev ->> 'rito_erro' IS NOT NULL THEN
    RAISE EXCEPTION 'o rito falhou dentro do receptor: %', v_ev ->> 'rito_erro';
  END IF;
  IF v_ev::text NOT LIKE '%"xp_penalty": 50%' AND (v_ev ->> 'xp_penalty')::int <> 50 THEN
    RAISE EXCEPTION 'a penalidade de XP (6h * 10, teto 50) deveria ser 50: %', v_ev;
  END IF;
  RAISE NOTICE '1 ok: tarefa.atrasada abriu o dossie em ouvida/G1, manifestado, ouvir_ate +% dias, xp_penalty=%', v_dias, v_ev ->> 'xp_penalty';

  -- (2) segunda tarefa.atrasada da mesma tarefa (mais horas) nao duplica o dossie.
  v_ev := public.aplicar_evento_tarefa(gen_random_uuid(), 'tarefa.atrasada', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'titulo', 'Tarefa 1', 'versao_dono', 3,
                       'atraso_horas_uteis', 9, 'dia', now(), 'responsavel_id', v_ana,
                       'responsavel_colaborador_id', v_ana));
  SELECT count(*) INTO v_n FROM public.atraso_pendente_do_gestor WHERE tarefa_dono_id = v_dono;
  IF v_n <> 1 THEN RAISE EXCEPTION 'dossie duplicado: % linhas', v_n; END IF;
  SELECT * INTO v_atr FROM public.atraso_pendente_do_gestor WHERE tarefa_dono_id = v_dono;
  IF v_atr.atraso_horas_uteis <> 9 THEN
    RAISE EXCEPTION 'as horas deveriam subir para 9: %', v_atr.atraso_horas_uteis;
  END IF;
  IF v_atr.etapa_do_rito <> 'ouvida' THEN
    RAISE EXCEPTION 'segunda atrasada nao pode mexer na etapa: %', v_atr.etapa_do_rito;
  END IF;
  RAISE NOTICE '2 ok: segunda atrasada nao duplicou (1 linha, horas=%)', v_atr.atraso_horas_uteis;

  -- (3) tarefa.reaberta antes de decidir: estorna o dossie (encerrado, automatica).
  PERFORM set_config('request.jwt.claim.sub', v_gestor::text, true);
  v_ev := public.aplicar_evento_tarefa(gen_random_uuid(), 'tarefa.reaberta', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'titulo', 'Tarefa 1', 'versao_dono', 4,
                       'responsavel_id', v_ana, 'responsavel_colaborador_id', v_ana));
  SELECT * INTO v_atr FROM public.atraso_pendente_do_gestor WHERE id = v_atr.id;
  IF v_atr.etapa_do_rito <> 'encerrado' THEN
    RAISE EXCEPTION 'reaberta deveria encerrar o dossie proposto; veio %', v_atr.etapa_do_rito;
  END IF;
  IF v_atr.contestacao_resultado <> 'automatica' THEN
    RAISE EXCEPTION 'o resultado deveria ser automatica: %', v_atr.contestacao_resultado;
  END IF;
  IF (v_ev ->> 'rito_estorno_id')::uuid IS NULL OR v_ev ->> 'rito_resultado' <> 'encerrado' THEN
    RAISE EXCEPTION 'o efeito nao registrou o estorno: %', v_ev;
  END IF;
  RAISE NOTICE '3 ok: tarefa.reaberta encerrou o dossie proposto e o efeito registrou o estorno';

  -- (4) dossie ja decidido nao se desfaz por reaberta.
  v_ev := public.aplicar_evento_tarefa(gen_random_uuid(), 'tarefa.atrasada', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono2),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'titulo', 'Tarefa 2', 'versao_dono', 2,
                       'atraso_horas_uteis', 3, 'dia', now(), 'responsavel_id', v_ana,
                       'responsavel_colaborador_id', v_ana));
  SELECT * INTO v_atr FROM public.atraso_pendente_do_gestor WHERE tarefa_dono_id = v_dono2;
  PERFORM public.decidir_atraso(v_atr.id, 'G1', 'atraso confirmado', true, 'doc');
  SELECT * INTO v_atr FROM public.atraso_pendente_do_gestor WHERE id = v_atr.id;
  IF v_atr.etapa_do_rito <> 'decidido' THEN
    RAISE EXCEPTION 'decidir_atraso deveria deixar decidido; veio %', v_atr.etapa_do_rito;
  END IF;
  RAISE NOTICE '4 ok: decidido por gestor (grau decidido=%)', v_atr.grau_decidido;
  PERFORM set_config('request.jwt.claim.sub', v_gestor::text, true);
  v_ev := public.aplicar_evento_tarefa(gen_random_uuid(), 'tarefa.reaberta', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono2),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'titulo', 'Tarefa 2', 'versao_dono', 4,
                       'responsavel_id', v_ana, 'responsavel_colaborador_id', v_ana));
  SELECT * INTO v_atr FROM public.atraso_pendente_do_gestor WHERE id = v_atr.id;
  IF v_atr.etapa_do_rito <> 'decidido' THEN
    RAISE EXCEPTION 'reaberta mexeu em dossie decidido: %', v_atr.etapa_do_rito;
  END IF;
  IF v_ev ->> 'rito_estorno_id' IS NOT NULL THEN
    RAISE EXCEPTION 'reaberta nao deveria estornar dossie decidido: %', v_ev;
  END IF;
  RAISE NOTICE '4 ok: tarefa.reaberta preservou o dossie decidido';

  CREATE FUNCTION pg_temp.falha_ensaiada() RETURNS trigger LANGUAGE plpgsql AS $t$
  BEGIN
    IF NEW.tarefa_dono_id = v_dono4 THEN
      RAISE EXCEPTION 'falha ensaiada do rito';
    END IF;
    RETURN NEW;
  END $t$;
  CREATE TRIGGER falha_ensaiada BEFORE INSERT ON public.atraso_pendente_do_gestor
    FOR EACH ROW EXECUTE FUNCTION pg_temp.falha_ensaiada();
  -- (5) o rito falhando nao derruba o evento: rito_erro no efeito e xp aplicado.
  -- O gatilho acima faz o INSERT do dossie da tarefa 4 estourar dentro do rito.
  PERFORM set_config('request.jwt.claim.sub', v_gestor::text, true);
  v_ev := public.aplicar_evento_tarefa(gen_random_uuid(), 'tarefa.atrasada', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono3),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'titulo', 'Tarefa 3', 'versao_dono', 2,
                       'atraso_horas_uteis', 2, 'dia', now(), 'responsavel_id', v_ana,
                       'responsavel_colaborador_id', v_ana));
  SELECT * INTO v_atr FROM public.atraso_pendente_do_gestor WHERE tarefa_dono_id = v_dono3;
  IF v_atr.id IS NULL THEN
    RAISE EXCEPTION 'sem dossie para a tarefa 3 (efeito: %)', v_ev;
  END IF;

  v_ev := public.aplicar_evento_tarefa(gen_random_uuid(), 'tarefa.atrasada', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono4),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'titulo', 'Tarefa 4', 'versao_dono', 2,
                       'atraso_horas_uteis', 2, 'dia', now(), 'responsavel_id', v_ana,
                       'responsavel_colaborador_id', v_ana));
  IF COALESCE(v_ev ->> 'aplicado', '') <> 'true' THEN
    RAISE EXCEPTION 'rito quebrado derrubou o evento: %', v_ev;
  END IF;
  IF v_ev ->> 'rito_erro' IS NULL THEN
    RAISE NOTICE 'SEM RITO: %', jsonb_pretty(v_ev) ;
  END IF;
  IF (v_ev ->> 'xp_penalty')::int IS DISTINCT FROM 50 THEN
    RAISE EXCEPTION 'xp nao foi aplicado apesar do rito quebrado: %', v_ev;
  END IF;
  RAISE NOTICE '5 ok: rito quebrado nao derruba o evento (aplicado=%, rito_erro=%, xp=%): %', v_ev ->> 'aplicado', left(v_ev ->> 'rito_erro', 60), v_ev ->> 'xp_penalty',
    (SELECT CASE WHEN v_ev ->> 'aplicado' = 'true' AND v_ev ->> 'rito_erro' IS NOT NULL AND (v_ev ->> 'xp_penalty')::int = 50 THEN 'passou' ELSE 'FALHOU' END);
END
$prova$;

SELECT
  (SELECT count(*) FROM public.atraso_pendente_do_gestor) AS dossies,
  (SELECT count(*) FROM public.evento_inbox WHERE processado_em IS NOT NULL) AS eventos_processados;

ROLLBACK;
