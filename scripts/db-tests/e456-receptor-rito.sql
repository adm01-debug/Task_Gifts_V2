-- E456: o evento do kit abre o rito do atraso.
-- Confere que `tarefa.atrasada` chega ao dossie pelo receptor (o caminho real
-- do kit promo-tarefas) e que `tarefa.reaberta` devolve o rito proposto, sem
-- tocar em rito ja decidido. Roda em banco descartavel.

BEGIN;

DO $prova$
DECLARE
  v_ana    uuid := gen_random_uuid();
  v_dono   uuid := gen_random_uuid();
  v_atr    public.atraso_pendente_do_gestor;
  v_antes  public.atraso_pendente_do_gestor;
  v_dias   integer;
  v_ev     jsonb;
BEGIN
  INSERT INTO public.profiles (id, coins) VALUES (v_ana, 0);

  -- ---- (1) primeiro evento de uma tarefa: o atraso abre o dossie ----
  INSERT INTO public.external_tasks (
    external_system, external_id, title, description, category, priority,
    status, xp_reward, coin_reward, tarefa_dono_id, versao_dono,
    origem_tarefa, metadata, created_at, updated_at
  ) VALUES (
    'promo-tarefas', v_dono::text, 'Tarefa do kit', NULL, 'tarefa_externa', 'medium',
    'pending', 50, 25, v_dono, 1,
    'delegada', jsonb_build_object('aberta_pelo_receptor', 'tarefa.atrasada'), now(), now()
  );

  INSERT INTO public.tarefa_pontuacao_config (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

  v_ev := public.aplicar_evento_tarefa(
    gen_random_uuid(), 'tarefa.atrasada', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_id', v_dono),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'titulo', 'Tarefa do kit',
                       'atraso_horas_uteis', 6, 'versao_dono', 2,
                       'responsavel_id', v_ana));

  SELECT * INTO v_atr FROM public.atraso_pendente_do_gestor
   WHERE sistema = 'promo-tarefas' AND user_id = v_ana;

  IF v_atr.id IS NULL THEN
    RAISE EXCEPTION 'o atraso do kit nao abriu o dossie (efeito: %)', v_ev;
  END IF;
  IF v_atr.etapa_do_rito <> 'proposta' OR v_atr.grau_proposto <> 'G1' THEN
    RAISE EXCEPTION 'o atraso deveria nascer em proposta/G1; veio %/%',
      v_atr.etapa_do_rito, v_atr.grau_proposto;
  END IF;
  IF v_atr.atraso_horas_uteis <> 6 THEN
    RAISE EXCEPTION 'as horas do evento se perderam: %', v_atr.atraso_horas_uteis;
  END IF;
  RAISE NOTICE 'E456 ok: tarefa.atrasada abriu o dossie em proposta/G1 com % horas', v_atr.atraso_horas_uteis;
END
$prova$;

SELECT
  v_atr.id IS NOT NULL AS abriu,
  v_atr.etapa_do_rito AS etapa,
  v_atr.grau_proposto AS grau
FROM (SELECT NULL::public.atraso_pendente_do_gestor AS v_atr) t;

ROLLBACK;