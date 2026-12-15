-- Mensagens aos colaboradores da Promo Brindes saem pelo Zapp Web V2.
--
-- Regra de negocio (dono, 14/12/2026): toda mensagem para colaborador da Promo
-- Brindes - contato individual ou grupo de trabalho - sai pelo Zapp Web V2,
-- nunca por outro canal. Este arquivo cria o lado Task_Gifts_V2 dessa regra:
--
--   * `zapp_grupos_trabalho` - quais grupos de WhatsApp de trabalho existem e a
--                              que departamento pertencem. O JID `...@g.us` e o
--                              endereco que o WhatsApp entrega, entao ele e
--                              guardado e validado aqui, nao digitado solto na
--                              tela a cada envio;
--   * `zapp_mensagens`       - o pedido e a resposta do Zapp. Sem esse registro
--                              o administrador nao prova entrega nem diagnostica
--                              falha (o "enviou e nao chegou" fica invisivel).
--
-- Quem entrega e a edge `zapp-mensagens`, que chama a porta unica de envio do
-- Zapp (`external-send-message`, autenticada por `x-cron-secret`). O front nunca
-- fala com o Zapp: o segredo fica em secret da edge e a edge e o unico papel com
-- permissao de escrita nessas tabelas.

-- 1) Grupos de trabalho --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.zapp_grupos_trabalho (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome            text NOT NULL,
  -- Chave do grupo no Zapp (`external_groups.group_key`): e por ela que o envio
  -- resolve o JID. Sem ela o grupo existiria so na tela.
  group_key       text NOT NULL,
  jid             text NOT NULL,
  departamento_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  ativo           boolean NOT NULL DEFAULT true,
  observacao      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zapp_grupos_trabalho_nome_unico      UNIQUE (nome),
  CONSTRAINT zapp_grupos_trabalho_group_key_unico UNIQUE (group_key),
  CONSTRAINT zapp_grupos_trabalho_nome_tamanho CHECK (length(btrim(nome)) BETWEEN 2 AND 80),
  CONSTRAINT zapp_grupos_trabalho_chave_formato CHECK (group_key ~ '^[a-z0-9][a-z0-9_-]{1,79}$'),
  CONSTRAINT zapp_grupos_trabalho_jid_formato  CHECK (jid ~ '^[0-9]{10,25}(-[0-9]{1,25})?@g\.us$')
);

-- 2) Log/outbox das mensagens -------------------------------------------------
CREATE TABLE IF NOT EXISTS public.zapp_mensagens (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canal           text NOT NULL CHECK (canal IN ('contato', 'grupo')),
  destino         text NOT NULL,
  destino_nome    text,
  texto           text NOT NULL CHECK (length(btrim(texto)) > 0 AND length(texto) <= 4096),
  grupo_id        uuid REFERENCES public.zapp_grupos_trabalho(id) ON DELETE SET NULL,
  usuario_id      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  departamento_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  solicitante_id  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notificacao_id  uuid REFERENCES public.notifications(id) ON DELETE SET NULL,
  status          text NOT NULL DEFAULT 'pendente'
                  CHECK (status IN ('pendente', 'enviado', 'falhou', 'sem_destino', 'zapp_indisponivel')),
  erro            text,
  id_externo      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  -- Formato tem que casar com o canal: grupo carrega `@g.us`, contato e telefone
  -- (so digitos) ou o e-mail de `external_collaborators` quando o colaborador
  -- nao tem telefone.
  CONSTRAINT zapp_mensagens_destino_coerente CHECK (
    (canal = 'grupo'   AND destino ~ '^[0-9]{10,25}(-[0-9]{1,25})?@g\.us$')
    OR (canal = 'contato' AND destino ~ '^[0-9]{8,15}$')
    OR (canal = 'contato' AND destino ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
    -- Colaborador sem telefone: a linha fica registrada com destino '-' para o
    -- painel mostrar quem nao recebeu, sem inventar numero.
    OR (status = 'sem_destino' AND destino = '-')
  )
);

-- Uma notificacao interna vira no maximo UMA mensagem de WhatsApp: retry do
-- chamador nao duplica o que o colaborador recebe.
CREATE UNIQUE INDEX IF NOT EXISTS zapp_mensagens_notificacao_unica
  ON public.zapp_mensagens (notificacao_id) WHERE notificacao_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS zapp_mensagens_created_at_idx
  ON public.zapp_mensagens (created_at DESC);
CREATE INDEX IF NOT EXISTS zapp_mensagens_pendentes_idx
  ON public.zapp_mensagens (status) WHERE status <> 'enviado';

DROP TRIGGER IF EXISTS trg_zapp_grupos_trabalho_updated_at ON public.zapp_grupos_trabalho;
CREATE TRIGGER trg_zapp_grupos_trabalho_updated_at
  BEFORE UPDATE ON public.zapp_grupos_trabalho
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_zapp_mensagens_updated_at ON public.zapp_mensagens;
CREATE TRIGGER trg_zapp_mensagens_updated_at
  BEFORE UPDATE ON public.zapp_mensagens
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) RLS ----------------------------------------------------------------------
ALTER TABLE public.zapp_grupos_trabalho ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zapp_mensagens        ENABLE ROW LEVEL SECURITY;

-- Grupos: admin e manager mantem a lista. Colaborador nao precisa ver JID.
DROP POLICY IF EXISTS "grupos zapp leitura gestao"     ON public.zapp_grupos_trabalho;
DROP POLICY IF EXISTS "grupos zapp insercao gestao"    ON public.zapp_grupos_trabalho;
DROP POLICY IF EXISTS "grupos zapp atualizacao gestao" ON public.zapp_grupos_trabalho;
DROP POLICY IF EXISTS "grupos zapp exclusao admin"     ON public.zapp_grupos_trabalho;

CREATE POLICY "grupos zapp leitura gestao" ON public.zapp_grupos_trabalho
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

CREATE POLICY "grupos zapp insercao gestao" ON public.zapp_grupos_trabalho
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

CREATE POLICY "grupos zapp atualizacao gestao" ON public.zapp_grupos_trabalho
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

CREATE POLICY "grupos zapp exclusao admin" ON public.zapp_grupos_trabalho
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Log: gestao le tudo; o colaborador le o que foi enviado para ele. Escrita so
-- pela edge (service_role), porque e ela quem conversa com o Zapp.
DROP POLICY IF EXISTS "mensagens zapp leitura gestao"  ON public.zapp_mensagens;
DROP POLICY IF EXISTS "mensagens zapp leitura propria" ON public.zapp_mensagens;

CREATE POLICY "mensagens zapp leitura gestao" ON public.zapp_mensagens
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

CREATE POLICY "mensagens zapp leitura propria" ON public.zapp_mensagens
  FOR SELECT TO authenticated
  USING (usuario_id = auth.uid());

-- 4) Grants -------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON public.zapp_grupos_trabalho TO authenticated;
GRANT SELECT ON public.zapp_mensagens TO authenticated;
GRANT ALL ON public.zapp_grupos_trabalho TO service_role;
GRANT ALL ON public.zapp_mensagens        TO service_role;

COMMENT ON TABLE public.zapp_grupos_trabalho IS
  'Grupos de WhatsApp de trabalho da Promo Brindes (JID ...@g.us) enderecados pelo Zapp Web V2.';
COMMENT ON TABLE public.zapp_mensagens IS
  'Pedido e resposta de cada mensagem enviada ao colaborador pelo Zapp Web V2 (log/outbox).';
COMMENT ON COLUMN public.zapp_mensagens.status IS
  'enviado = Zapp aceitou; falhou = Zapp recusou; sem_destino = colaborador sem telefone; zapp_indisponivel = API do Zapp fora do ar ou sem secret.';