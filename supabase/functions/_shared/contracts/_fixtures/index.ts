import type { ContractFixtures } from "./types.ts";
import { UUID_A, UUID_B } from "./types.ts";

/**
 * Para funções SEM corpo (EmptyBodySchema): aceitam ausência/null/{}/objeto qualquer,
 * rejeitam string, número e array.
 */
export function emptyBodyFixtures(): ContractFixtures {
  return {
    valid: [
      { nome: "sem corpo (undefined)", payload: undefined },
      { nome: "null", payload: null },
      { nome: "objeto vazio", payload: {} },
      { nome: "objeto qualquer (ignorado)", payload: { foo: "bar", n: 1 } },
    ],
    missing: [],
    wrongType: [],
    empty: [],
    notObject: [
      { nome: "string", payload: "abc", field: "(body)", code: "invalid_type" },
      { nome: "número", payload: 42, field: "(body)", code: "invalid_type" },
      { nome: "array", payload: [1, 2], field: "(body)", code: "invalid_type" },
    ],
  };
}

const webhookDispatchFixtures: ContractFixtures = {
  valid: [
    {
      nome: "v1 ping do admin (WebhooksAdmin.tsx)",
      payload: { subscription_id: UUID_A, event_type: "test.ping", payload: { source: "webhooks-admin", message: "Payload de teste" } },
    },
    {
      nome: "v2 envelope completo",
      payload: { version: "v2", subscription_id: UUID_A, event: { type: "order.created", id: "evt_1", occurred_at: "2026-11-22T12:00:00Z" }, payload: { order_id: 10 }, metadata: { source: "erp" } },
    },
    { nome: "v2 mínimo", payload: { version: "v2", subscription_id: UUID_A, event: { type: "test.ping" }, payload: {} } },
    {
      nome: "v1 com version declarada explicitamente",
      payload: { version: "v1", subscription_id: UUID_A, event_type: "order.created", payload: { order_id: 10 } },
    },
  ],
  missing: [
    { nome: "v1 sem event_type", payload: { subscription_id: UUID_A, payload: {} }, field: "event_type", code: "invalid_type" },
    { nome: "v1 sem payload", payload: { subscription_id: UUID_A, event_type: "test.ping" }, field: "payload", code: "invalid_type" },
    { nome: "v2 sem event.type", payload: { version: "v2", subscription_id: UUID_A, event: {}, payload: {} }, field: "event.type", code: "invalid_type" },
    { nome: "v2 sem subscription_id", payload: { version: "v2", event: { type: "a.b" }, payload: {} }, field: "subscription_id", code: "invalid_type" },
  ],
  wrongType: [
    { nome: "v1 subscription_id não-uuid", payload: { subscription_id: "sub-1", event_type: "test.ping", payload: {} }, field: "subscription_id", code: "invalid_string" },
    { nome: "v1 payload como array", payload: { subscription_id: UUID_A, event_type: "test.ping", payload: [1] }, field: "payload", code: "invalid_type" },
    { nome: "v1 event_type fora do padrão", payload: { subscription_id: UUID_A, event_type: "ping test!", payload: {} }, field: "event_type", code: "invalid_string" },
    { nome: "v2 occurred_at inválido", payload: { version: "v2", subscription_id: UUID_A, event: { type: "a.b", occurred_at: "ontem" }, payload: {} }, field: "event.occurred_at", code: "invalid_string" },
    { nome: "v2 campo desconhecido no envelope", payload: { version: "v2", subscription_id: UUID_A, event: { type: "a.b" }, payload: {}, extra: 1 }, field: "(body)", code: "unrecognized_keys" },
  ],
  empty: [
    { nome: "v1 event_type vazio", payload: { subscription_id: UUID_A, event_type: "", payload: {} }, field: "event_type", code: "too_small" },
    { nome: "v2 event.type vazio", payload: { version: "v2", subscription_id: UUID_A, event: { type: "" }, payload: {} }, field: "event.type", code: "too_small" },
  ],
  notObject: [{ nome: "string", payload: "ping", field: "(body)", code: "invalid_type" }],
};

const FIXTURES: Record<string, ContractFixtures> = {
  "admin-alerts": emptyBodyFixtures(),
  "burn-rate-monitor": emptyBodyFixtures(),
  "churn-prediction": emptyBodyFixtures(),
  "error-budget-monitor": emptyBodyFixtures(),
  "push-outbox-dispatcher": emptyBodyFixtures(),
  "push-public-key": emptyBodyFixtures(),
  "security-weekly-digest": emptyBodyFixtures(),
  "verify-ip": emptyBodyFixtures(),
  "webhook-health-monitor": emptyBodyFixtures(),

  // passkey-auth/index.ts → action:options devolve challenge+rpId; action:verify devolve tokenHash
  "passkey-auth": {
    valid: [
      {
        nome: "pedido de challenge com e-mail (webauthnService.authenticate)",
        payload: { action: "options", email: "ana@empresa.com" },
      },
      { nome: "challenge sem e-mail (credencial descoberta pelo autenticador)", payload: { action: "options" } },
      {
        nome: "asserção do autenticador para verificar",
        payload: {
          action: "verify",
          credentialId: "Y3JlZC1kZS1leGVtcGxvLTEyMw",
          clientDataJSON: "eyJ0eXBlIjoid2ViYXV0aG4uZ2V0In0",
          authenticatorData: "y2Z9YxNDMgAAAAE",
          signature: "MEUCIQD-exemplo_assinatura",
        },
      },
    ],
    missing: [
      { nome: "sem action", payload: {}, field: "action", code: "invalid_type" },
      { nome: "verify sem credentialId", payload: { action: "verify" }, field: "credentialId", code: "too_small" },
      {
        nome: "verify sem signature",
        payload: { action: "verify", credentialId: "abc", clientDataJSON: "x", authenticatorData: "y" },
        field: "signature",
        code: "too_small",
      },
    ],
    wrongType: [
      { nome: "action desconhecida", payload: { action: "reset" }, field: "action", code: "invalid_enum_value" },
      { nome: "action como número", payload: { action: 1 }, field: "action", code: "invalid_type" },
      { nome: "email como número", payload: { action: "options", email: 42 }, field: "email", code: "invalid_type" },
      {
        nome: "credentialId como número",
        payload: { action: "verify", credentialId: 123, clientDataJSON: "x", authenticatorData: "y", signature: "z" },
        field: "credentialId",
        code: "invalid_type",
      },
    ],
    empty: [
      { nome: "action vazia", payload: { action: "" }, field: "action", code: "invalid_enum_value" },
      {
        nome: "credentialId vazio em verify",
        payload: { action: "verify", credentialId: "", clientDataJSON: "x", authenticatorData: "y", signature: "z" },
        field: "credentialId",
        code: "too_small",
      },
      {
        nome: "clientDataJSON vazio em verify",
        payload: { action: "verify", credentialId: "abc", clientDataJSON: "", authenticatorData: "y", signature: "z" },
        field: "clientDataJSON",
        code: "too_small",
      },
    ],
    notObject: [
      { nome: "string", payload: "verify", field: "(body)", code: "invalid_type" },
      { nome: "array", payload: [{ action: "options" }], field: "(body)", code: "invalid_type" },
    ],
  },

  "ai-coach": {
    valid: [
      {
        nome: "chat com contexto (useAICoach.sendMessage)",
        payload: {
          messages: [{ role: "user", content: "Como ganho XP?" }],
          userContext: {
            displayName: "Ana", level: 3, xp: 1200, coins: 40, questsCompleted: 7, streak: 4,
            competencies: [{ area: "Colaboração", value: 55, maxValue: 100, icon: "🤝" }],
            availableTrails: [{ id: UUID_A, title: "Onboarding", description: null, icon: "📚", estimated_hours: 2, xp_reward: 100, enrolled: true, completed: false, progress: 30 }],
            completedTrailsCount: 1,
          },
        },
      },
      {
        nome: "pedido de sugestões (generateSuggestions)",
        payload: { messages: [{ role: "user", content: "oi" }, { role: "assistant", content: "olá" }], generateSuggestions: true },
      },
      { nome: "sem userContext", payload: { messages: [{ role: "user", content: "x" }] } },
    ],
    missing: [
      { nome: "sem messages", payload: { generateSuggestions: true }, field: "messages", code: "invalid_type" },
      { nome: "mensagem sem content", payload: { messages: [{ role: "user" }] }, field: "messages.0.content", code: "invalid_type" },
      { nome: "mensagem sem role", payload: { messages: [{ content: "x" }] }, field: "messages.0.role", code: "invalid_type" },
    ],
    wrongType: [
      { nome: "messages como string", payload: { messages: "oi" }, field: "messages", code: "invalid_type" },
      { nome: "role inválido", payload: { messages: [{ role: "robot", content: "x" }] }, field: "messages.0.role", code: "invalid_enum_value" },
      { nome: "generateSuggestions como string", payload: { messages: [{ role: "user", content: "x" }], generateSuggestions: "yes" }, field: "generateSuggestions", code: "invalid_type" },
      { nome: "userContext.level como string", payload: { messages: [{ role: "user", content: "x" }], userContext: { level: "3" } }, field: "userContext.level", code: "invalid_type" },
    ],
    empty: [
      { nome: "messages vazio", payload: { messages: [] }, field: "messages", code: "too_small" },
    ],
    notObject: [
      { nome: "array", payload: [{ role: "user", content: "x" }], field: "(body)", code: "invalid_type" },
    ],
  },

  "ai-course-builder": {
    valid: [{ nome: "job_id uuid (aiCourseBuilderService.triggerBuild)", payload: { job_id: UUID_A }, esperado: { job_id: UUID_A } }],
    missing: [{ nome: "sem job_id", payload: {}, field: "job_id", code: "invalid_type" }],
    wrongType: [
      { nome: "job_id número", payload: { job_id: 123 }, field: "job_id", code: "invalid_type" },
      { nome: "job_id não-uuid", payload: { job_id: "abc" }, field: "job_id", code: "invalid_string" },
    ],
    empty: [{ nome: "job_id vazio", payload: { job_id: "" }, field: "job_id", code: "invalid_string" }],
    notObject: [{ nome: "string", payload: UUID_A, field: "(body)", code: "invalid_type" }],
  },

  "competency-alerts": {
    valid: [
      { nome: "próprio usuário (useCompetencyAlerts.triggerAnalysis)", payload: { userId: UUID_A }, esperado: { userId: UUID_A } },
      { nome: "lote admin (triggerBatchAnalysis)", payload: { checkAllUsers: true }, esperado: { checkAllUsers: true } },
      { nome: "corpo vazio = usuário autenticado", payload: {}, esperado: {} },
    ],
    missing: [],
    wrongType: [
      { nome: "userId não-uuid", payload: { userId: "ana" }, field: "userId", code: "invalid_string" },
      { nome: "checkAllUsers string", payload: { checkAllUsers: "true" }, field: "checkAllUsers", code: "invalid_type" },
    ],
    empty: [{ nome: "userId vazio", payload: { userId: "" }, field: "userId", code: "invalid_string" }],
    notObject: [{ nome: "array", payload: [UUID_A], field: "(body)", code: "invalid_type" }],
  },

  "detect-new-device": {
    valid: [
      {
        nome: "registro completo (useDeviceDetection)",
        payload: { userId: UUID_A, fingerprint: "fp_abc123", userAgent: "Mozilla/5.0", browser: "Chrome", os: "Android", deviceType: "mobile" },
      },
      { nome: "mínimo (fingerprint + userAgent)", payload: { fingerprint: "fp", userAgent: "UA" }, esperado: { fingerprint: "fp", userAgent: "UA" } },
    ],
    missing: [
      { nome: "sem fingerprint", payload: { userAgent: "UA" }, field: "fingerprint", code: "invalid_type" },
      { nome: "sem userAgent", payload: { fingerprint: "fp" }, field: "userAgent", code: "invalid_type" },
    ],
    wrongType: [
      { nome: "fingerprint número", payload: { fingerprint: 1, userAgent: "UA" }, field: "fingerprint", code: "invalid_type" },
      { nome: "deviceType fora do enum", payload: { fingerprint: "fp", userAgent: "UA", deviceType: "tv" }, field: "deviceType", code: "invalid_enum_value" },
      { nome: "userId não-uuid", payload: { userId: "x", fingerprint: "fp", userAgent: "UA" }, field: "userId", code: "invalid_string" },
    ],
    empty: [
      { nome: "fingerprint vazio", payload: { fingerprint: "", userAgent: "UA" }, field: "fingerprint", code: "too_small" },
      { nome: "fingerprint só espaços", payload: { fingerprint: "   ", userAgent: "UA" }, field: "fingerprint", code: "too_small" },
    ],
    notObject: [{ nome: "string", payload: "fp", field: "(body)", code: "invalid_type" }],
  },

    "dispatch-critical-alert": {
      valid: [
        { nome: "burn-rate-monitor (envia message, sem title)", payload: { alert_id: UUID_A, severity: "critical", alert_type: "burn_rate_fast", message: "Qualquer descrição" } },
        { nome: "error-budget-monitor (envia title + description)", payload: { alert_id: UUID_A, severity: "high", alert_type: "error_budget_high_webhooks", title: "Error Budget ALTO", description: "detalhe", metadata: { burn_pct: 85 } } },
        { nome: "trigger do banco (envia title)", payload: { alert_id: UUID_A, severity: "critical", alert_type: "webhook_health_degraded", title: "Assinatura degradada", description: "x" } },
      ],
      missing: [
        { nome: "sem alert_type", payload: { severity: "high" }, field: "alert_type", code: "invalid_type" },
        { nome: "sem severity", payload: { alert_type: "burn_rate_fast" }, field: "severity", code: "invalid_type" },
      ],
      wrongType: [
        { nome: "severity número", payload: { alert_type: "a", severity: 3 }, field: "severity", code: "invalid_type" },
        { nome: "alert_type vazio de espaços", payload: { alert_type: "   ", severity: "high" }, field: "alert_type", code: "too_small" },
        { nome: "title acima de 300", payload: { alert_type: "a", severity: "high", title: "x".repeat(301) }, field: "title", code: "too_big" },
        { nome: "metadata como array", payload: { alert_type: "a", severity: "high", metadata: [1] }, field: "metadata", code: "invalid_type" },
      ],
      empty: [
        { nome: "alert_type vazio", payload: { alert_type: "", severity: "high" }, field: "alert_type", code: "too_small" },
        { nome: "severity vazio", payload: { alert_type: "a", severity: "   " }, field: "severity", code: "too_small" },
      ],
      notObject: [{ nome: "string", payload: "alerta", field: "(body)", code: "invalid_type" }],
    },

  "generate-quiz-questions": {
    valid: [
      { nome: "completo (AIQuestionGenerator)", payload: { trailId: UUID_A, quizType: "millionaire", questionCount: 7 }, esperado: { trailId: UUID_A, quizType: "millionaire", questionCount: 7 } },
      { nome: "só trailId (defaults)", payload: { trailId: UUID_A }, esperado: { trailId: UUID_A, quizType: "magic_cards", questionCount: 5 } },
    ],
    missing: [{ nome: "sem trailId", payload: { quizType: "magic_cards" }, field: "trailId", code: "invalid_type" }],
    wrongType: [
      { nome: "questionCount string", payload: { trailId: UUID_A, questionCount: "5" }, field: "questionCount", code: "invalid_type" },
      { nome: "questionCount decimal", payload: { trailId: UUID_A, questionCount: 5.5 }, field: "questionCount", code: "invalid_type" },
      { nome: "questionCount acima do limite", payload: { trailId: UUID_A, questionCount: 50 }, field: "questionCount", code: "too_big" },
      { nome: "quizType desconhecido", payload: { trailId: UUID_A, quizType: "trivia" }, field: "quizType", code: "invalid_enum_value" },
    ],
    empty: [{ nome: "trailId vazio", payload: { trailId: "" }, field: "trailId", code: "invalid_string" }],
    notObject: [{ nome: "número", payload: 5, field: "(body)", code: "invalid_type" }],
  },

  "push-device-revoked": {
    valid: [
      {
        nome: "broadcast de revogação (pushSubscriptionService)",
        payload: { exclude_subscription_id: UUID_A, title: "Dispositivo removido", message: "Um aparelho foi desconectado da sua conta.", url: "/security?tab=devices", data: { device: "iPhone" } },
      },
      { nome: "mínimo", payload: { exclude_subscription_id: UUID_A, title: "t", message: "m" }, esperado: { exclude_subscription_id: UUID_A, title: "t", message: "m" } },
    ],
    missing: [
      { nome: "sem exclude_subscription_id", payload: { title: "t", message: "m" }, field: "exclude_subscription_id", code: "invalid_type" },
      { nome: "sem message", payload: { exclude_subscription_id: UUID_A, title: "t" }, field: "message", code: "invalid_type" },
    ],
    wrongType: [
      { nome: "data como array", payload: { exclude_subscription_id: UUID_A, title: "t", message: "m", data: [1] }, field: "data", code: "invalid_type" },
      { nome: "exclude_subscription_id não-uuid", payload: { exclude_subscription_id: "1", title: "t", message: "m" }, field: "exclude_subscription_id", code: "invalid_string" },
      { nome: "title acima de 120", payload: { exclude_subscription_id: UUID_A, title: "x".repeat(121), message: "m" }, field: "title", code: "too_big" },
      { nome: "url com esquema javascript", payload: { exclude_subscription_id: UUID_A, title: "t", message: "m", url: "javascript:alert(1)" }, field: "url", code: "custom" },
    ],
    empty: [
      { nome: "title vazio", payload: { exclude_subscription_id: UUID_A, title: "", message: "m" }, field: "title", code: "too_small" },
      { nome: "message só espaços", payload: { exclude_subscription_id: UUID_A, title: "t", message: "  " }, field: "message", code: "too_small" },
      { nome: "url de destino só com espaços", payload: { exclude_subscription_id: UUID_A, title: "t", message: "m", url: "   " }, field: "url", code: "too_small" },
    ],
    notObject: [{ nome: "null", payload: null, field: "(body)", code: "invalid_type" }],
  },

  "reward-approval-review": {
    valid: [{ nome: "purchase_id (purchaseGovernanceService.analyzeRisk)", payload: { purchase_id: UUID_B }, esperado: { purchase_id: UUID_B } }],
    missing: [{ nome: "sem purchase_id", payload: {}, field: "purchase_id", code: "invalid_type" }],
    wrongType: [
      { nome: "purchase_id número", payload: { purchase_id: 7 }, field: "purchase_id", code: "invalid_type" },
      { nome: "purchase_id não-uuid", payload: { purchase_id: "pedido-1" }, field: "purchase_id", code: "invalid_string" },
    ],
    empty: [{ nome: "purchase_id vazio", payload: { purchase_id: "" }, field: "purchase_id", code: "invalid_string" }],
    notObject: [{ nome: "array", payload: [UUID_B], field: "(body)", code: "invalid_type" }],
  },

  "send-campaign-push": {
    valid: [
      {
        nome: "campanha completa (salesCampaignsService.ts:449 — url relativa, caso real)",
        payload: { user_ids: [UUID_A, UUID_B], type: "campaign_completed", title: "Meta batida!", message: "Sua equipe atingiu 100%.", url: `/campanhas/${UUID_A}`, data: { campaign_id: UUID_A } },
      },
      {
        nome: "url absoluta https",
        payload: { user_ids: [UUID_A], type: "t", title: "ti", message: "me", url: "https://task-gifts-v2.vercel.app/campanhas" },
      },
      { nome: "mínimo", payload: { user_ids: [UUID_A], type: "t", title: "ti", message: "me" }, esperado: { user_ids: [UUID_A], type: "t", title: "ti", message: "me" } },
    ],
    missing: [
      { nome: "sem user_ids", payload: { type: "t", title: "ti", message: "me" }, field: "user_ids", code: "invalid_type" },
      { nome: "sem title", payload: { user_ids: [UUID_A], type: "t", message: "me" }, field: "title", code: "invalid_type" },
    ],
    wrongType: [
      { nome: "user_ids string", payload: { user_ids: UUID_A, type: "t", title: "ti", message: "me" }, field: "user_ids", code: "invalid_type" },
      { nome: "user_ids com não-uuid", payload: { user_ids: [UUID_A, "x"], type: "t", title: "ti", message: "me" }, field: "user_ids.1", code: "invalid_string" },
      { nome: "url que não é caminho nem http(s)", payload: { user_ids: [UUID_A], type: "t", title: "ti", message: "me", url: "nao-e-url" }, field: "url", code: "custom" },
      { nome: "url com esquema javascript (XSS no clique do push)", payload: { user_ids: [UUID_A], type: "t", title: "ti", message: "me", url: "javascript:alert(1)" }, field: "url", code: "custom" },
      { nome: "url só com esquema, sem host", payload: { user_ids: [UUID_A], type: "t", title: "ti", message: "me", url: "https://" }, field: "url", code: "custom" },
      { nome: "url protocol-relative (sai do app)", payload: { user_ids: [UUID_A], type: "t", title: "ti", message: "me", url: "//evil.example.com/x" }, field: "url", code: "custom" },
      { nome: "mais de 500 destinatários", payload: { user_ids: Array.from({ length: 501 }, () => UUID_A), type: "t", title: "ti", message: "me" }, field: "user_ids", code: "too_big" },
    ],
    empty: [
      { nome: "user_ids vazio", payload: { user_ids: [], type: "t", title: "ti", message: "me" }, field: "user_ids", code: "too_small" },
      { nome: "message vazia", payload: { user_ids: [UUID_A], type: "t", title: "ti", message: "" }, field: "message", code: "too_small" },
    ],
    notObject: [{ nome: "string", payload: "push", field: "(body)", code: "invalid_type" }],
  },

  "trail-recommendations": {
    valid: [
      { nome: "userId (TrailRecommendations / TeamCompetencyDashboard)", payload: { userId: UUID_A }, esperado: { userId: UUID_A } },
      { nome: "corpo vazio = usuário autenticado", payload: {}, esperado: {} },
    ],
    missing: [],
    wrongType: [
      { nome: "userId número", payload: { userId: 1 }, field: "userId", code: "invalid_type" },
      { nome: "userId não-uuid", payload: { userId: "ana" }, field: "userId", code: "invalid_string" },
    ],
    empty: [{ nome: "userId vazio", payload: { userId: "" }, field: "userId", code: "invalid_string" }],
    notObject: [{ nome: "array", payload: [], field: "(body)", code: "invalid_type" }],
  },

  "zapp-mensagens": {
    valid: [
      {
        nome: "enviar para colaborador (MensagensColaboradores)",
        payload: { acao: "enviar", canal: "contato", texto: "Bom dia, equipe!", usuario_id: UUID_A },
      },
      {
        nome: "enviar para grupo de trabalho",
        payload: { acao: "enviar", canal: "grupo", texto: "Aviso do RH", grupo_id: UUID_B },
      },
      { nome: "diagnosticar conexao", payload: { acao: "diagnosticar" } },
      { nome: "cron de pendentes", payload: { acao: "notificar_pendentes" } },
      {
        nome: "cadastrar grupo de trabalho no Zapp (MensagensColaboradores)",
        payload: {
          acao: "grupo_salvar",
          nome: "Comercial",
          group_key: "comercial",
          jid: "5511999999999-1600000000@g.us",
          departamento_id: UUID_A,
          ativo: true,
          observacao: null,
        },
      },
      { nome: "excluir grupo de trabalho", payload: { acao: "grupo_excluir", grupo_id: UUID_B } },
    ],
    missing: [
      { nome: "sem acao", payload: { texto: "oi" }, field: "acao", code: "invalid_type" },
    ],
    wrongType: [
      { nome: "acao fora do enum", payload: { acao: "spammar_todos" }, field: "acao", code: "invalid_enum_value" },
      { nome: "canal fora do enum", payload: { acao: "enviar", canal: "sms", texto: "oi" }, field: "canal", code: "invalid_enum_value" },
      { nome: "usuario_id nao-uuid", payload: { acao: "enviar", texto: "oi", usuario_id: "ana" }, field: "usuario_id", code: "invalid_string" },
      { nome: "grupo_id nao-uuid", payload: { acao: "enviar", texto: "oi", grupo_id: "grupo-1" }, field: "grupo_id", code: "invalid_string" },
      { nome: "campo desconhecido", payload: { acao: "enviar", texto: "oi", broadcast: true }, field: "(body)", code: "unrecognized_keys" },
    ],
    empty: [
      { nome: "acao vazia", payload: { acao: "" }, field: "acao", code: "invalid_enum_value" },
      { nome: "texto vazio", payload: { acao: "enviar", texto: "   " }, field: "texto", code: "too_small" },
    ],
    notObject: [{ nome: "string", payload: "enviar", field: "(body)", code: "invalid_type" }],
  },

  "tarefa-eventos": {
    valid: [
      {
        nome: "tarefa criada pelo kit (abre a pontuacao)",
        payload: {
          event: "tarefa.criada",
          system: "promo_tarefas",
          task_id: "T-1",
          title: "Relatorio semanal",
          assignee_email: "ana@promo.com",
          deadline_at: "2026-12-20T18:00:00Z",
          xp_reward: 100,
          coin_reward: 40,
        },
      },
      {
        nome: "tarefa concluida no prazo",
        payload: { event: "tarefa.concluida", system: "promo_tarefas", task_id: "T-1", outcome: "on_time" },
      },
      { nome: "tarefa reaberta", payload: { event: "tarefa.reaberta", system: "promo_tarefas", task_id: "T-1" } },
      { nome: "tarefa cancelada", payload: { event: "tarefa.cancelada", system: "promo_tarefas", task_id: "T-2" } },
      { nome: "aviso de atraso", payload: { event: "tarefa.atrasada", system: "promo_tarefas", task_id: "T-3" } },
    ],
    missing: [
      { nome: "sem evento", payload: { system: "promo_tarefas", task_id: "T-1" }, field: "event", code: "invalid_type" },
    ],
    wrongType: [
      {
        nome: "evento fora do enum",
        payload: { event: "tarefa.comentada", system: "promo_tarefas", task_id: "T-1" },
        field: "event",
        code: "invalid_enum_value",
      },
      {
        nome: "resultado fora do enum",
        payload: { event: "tarefa.concluida", system: "s", task_id: "T-1", outcome: "talvez" },
        field: "outcome",
        code: "invalid_enum_value",
      },
      {
        nome: "email invalido",
        payload: { event: "tarefa.criada", system: "s", task_id: "T-1", title: "x", assignee_email: "ana" },
        field: "assignee_email",
        code: "invalid_string",
      },
      {
        nome: "campo desconhecido",
        payload: { event: "tarefa.concluida", system: "s", task_id: "T-1", bitrix_id: 9 },
        field: "(body)",
        code: "unrecognized_keys",
      },
    ],
    empty: [
      {
        nome: "sistema vazio",
        payload: { event: "tarefa.concluida", system: "   ", task_id: "T-1" },
        field: "system",
        code: "too_small",
      },
      {
        nome: "task_id vazio",
        payload: { event: "tarefa.concluida", system: "s", task_id: "" },
        field: "task_id",
        code: "too_small",
      },
    ],
    notObject: [{ nome: "string", payload: "tarefa.concluida", field: "(body)", code: "invalid_type" }],
  },

  "webhook-dispatcher": webhookDispatchFixtures,  "webhook-ping": webhookDispatchFixtures,
};

export function fixturesFor(name: string): ContractFixtures | undefined {
  return FIXTURES[name];
}

export const FIXTURE_NAMES = Object.keys(FIXTURES).sort();
