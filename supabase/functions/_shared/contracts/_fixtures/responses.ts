// Amostras do CORPO de resposta de cada função, copiadas do `return` real do handler. Servem para o
// `registry.contract.spec.ts` provar que o `response` do contrato descreve o que a função devolve
// (o teste anterior só checava que uma string não passa no schema — não provava nada).
//
// O schema de resposta descreve o corpo, não o status: o `webhook-dispatcher` usa o MESMO corpo em
// 200 e em 502 (`success: false` quando a entrega falhou), então as duas amostras são válidas aqui.
// Nenhum destes testes executa o handler nem verifica status HTTP.
import { UUID_A, UUID_B, UUID_C } from "./types.ts";

export interface ResponseFixtures {
  /** Corpos que o handler realmente devolve em resposta de sucesso da função (devem passar). */
  valid: Array<{ nome: string; payload: unknown }>;
  /** Corpos fora do contrato (devem falhar). */
  invalid: Array<{ nome: string; payload: unknown }>;
}

const RESPONSES: Record<string, ResponseFixtures> = {
  // indicadores-360/index.ts -> devolve o envelope que a RPC `indicadores_360_gifts` monta
  "indicadores-360": {
    valid: [
      {
        nome: "envelope versao 1 sem itens (janela vazia)",
        payload: {
          contrato_versao: "1",
          fonte: "gifts",
          gerado_em: "2026-12-30T12:00:00-03",
          sinal_de_vida: "2026-12-30T12:00:00-03",
          data_de_estreia: "2027-01-05",
          itens: [],
        },
      },
    ],
    invalid: [
      { nome: "contrato versao errada", payload: { contrato_versao: "2", fonte: "gifts", gerado_em: "x", sinal_de_vida: "x", data_de_estreia: "2027-01-05", itens: [] } },
      { nome: "sem itens", payload: { contrato_versao: "1", fonte: "gifts", gerado_em: "x", sinal_de_vida: "x", data_de_estreia: "2027-01-05" } },
    ],
  },

  // admin-alerts/index.ts:200 → new Response(JSON.stringify({ alerts }))
  "admin-alerts": {
    valid: [
      { nome: "alertas ordenados por severidade", payload: { alerts: [
        { type: "inactive_users", severity: "high", title: "Usuários Inativos", message: "12 usuário(s) não acessam há mais de 7 dias", affectedUsers: 12, data: { users: [] } },
        { type: "low_attendance", severity: "medium", title: "Taxa de Check-in Baixa", message: "Apenas 41.0% fizeram check-in hoje", data: { rate: 41, checkins: 9, total: 22 } },
      ] } },
      { nome: "sem alertas", payload: { alerts: [] } },
    ],
    invalid: [
      { nome: "severidade fora do enum", payload: { alerts: [{ type: "x", severity: "urgente", title: "t", message: "m" }] } },
      { nome: "sem a chave alerts", payload: {} },
    ],
  },

  // ai-coach/index.ts:116 → { suggestions }
  "ai-coach": {
    valid: [
      { nome: "3 sugestões de follow-up", payload: { suggestions: ["Como ganho XP?", "Quais trilhas fazer?", "Como subir de liga?"] } },
      { nome: "falha do provedor devolve lista vazia", payload: { suggestions: [] } },
    ],
    invalid: [{ nome: "suggestions como string", payload: { suggestions: "Como ganho XP?" } }],
  },

  // ai-course-builder/index.ts:300 → { success: true, trail_id, modules, questions }
  "ai-course-builder": {
    valid: [{ nome: "trilha gerada", payload: { success: true, trail_id: UUID_A, modules: 5, questions: 10 } }],
    invalid: [
      { nome: "success false (o handler devolve erro, não 2xx)", payload: { success: false, trail_id: UUID_A, modules: 0, questions: 0 } },
      { nome: "contadores negativos", payload: { success: true, trail_id: UUID_A, modules: -1, questions: 3 } },
    ],
  },

  // churn-prediction/index.ts:290 → JSON do tool call (predictions + summary)
  "churn-prediction": {
    valid: [{ nome: "predições com resumo", payload: {
      predictions: [{ userId: UUID_A, displayName: "Ana", riskLevel: "high", riskScore: 82, riskIndicators: ["7 dias inativa"], interventionSuggestions: ["Convidar para trilha"], metrics: { daysInactive: 7, streak: 0 } }],
      summary: { totalAnalyzed: 22, highRiskCount: 1, mediumRiskCount: 3, overallHealthScore: 71 },
    } }],
    invalid: [
      { nome: "riskLevel low não é reportado", payload: { predictions: [{ userId: UUID_A, displayName: "Ana", riskLevel: "low", riskScore: 10, riskIndicators: [], interventionSuggestions: [] }], summary: {} } },
      { nome: "riskScore acima de 100", payload: { predictions: [{ userId: UUID_A, displayName: "Ana", riskLevel: "high", riskScore: 120, riskIndicators: [], interventionSuggestions: [] }], summary: {} } },
    ],
  },

  // competency-alerts/index.ts:345 → { success: true, analyzed, results }
  "competency-alerts": {
    valid: [{ nome: "análise de um usuário", payload: { success: true, analyzed: 1, results: [{ userId: UUID_A, gaps: ["Colaboração"], notificationsCreated: 1 }] } }],
    invalid: [{ nome: "results como objeto", payload: { success: true, analyzed: 1, results: { userId: UUID_A } } }],
  },

  // detect-new-device/index.ts:185 → { is_new_device, device_id, is_trusted }
  "detect-new-device": {
    valid: [
      { nome: "dispositivo novo", payload: { is_new_device: true, device_id: UUID_B, is_trusted: false } },
      { nome: "dispositivo conhecido sem id", payload: { is_new_device: false, device_id: null, is_trusted: true } },
    ],
    invalid: [{ nome: "is_new_device como string", payload: { is_new_device: "yes", is_trusted: false } }],
  },

  // generate-quiz-questions/index.ts:214 → { trail, quizType, questions }
  "generate-quiz-questions": {
    valid: [{ nome: "perguntas geradas", payload: {
      trail: { id: UUID_A, title: "Atendimento ao cliente" },
      quizType: "magic_cards",
      questions: [{ question: "Qual o primeiro passo?", difficulty: "easy", category: "Processos", explanation: "Porque…", options: [{ text: "A", is_correct: true }, { text: "B", is_correct: false }] }],
    } }],
    invalid: [
      { nome: "dificuldade fora do enum", payload: { trail: { id: UUID_A, title: "t" }, quizType: "magic_cards", questions: [{ question: "q", difficulty: "insana", options: [{ text: "A", is_correct: true }, { text: "B", is_correct: false }] }] } },
      { nome: "pergunta com uma só opção", payload: { trail: { id: UUID_A, title: "t" }, quizType: "magic_cards", questions: [{ question: "q", difficulty: "easy", options: [{ text: "A", is_correct: true }] }] } },
    ],
  },

  // push-device-revoked/index.ts:112 → { sent, targets, invalidated }
  "push-device-revoked": {
    valid: [{ nome: "enviado para os outros aparelhos", payload: { sent: 2, targets: 3, invalidated: 1 } }, { nome: "nenhum aparelho ativo", payload: { sent: 0, targets: 0 } }],
    invalid: [{ nome: "sent negativo", payload: { sent: -1, targets: 2 } }],
  },

  // push-outbox-dispatcher/index.ts:132 → { processed, sent, failed, skipped }
  "push-outbox-dispatcher": {
    valid: [{ nome: "lote processado", payload: { processed: 7, sent: 5, failed: 1, skipped: 1 } }, { nome: "fila vazia", payload: { processed: 0 } }],
    invalid: [{ nome: "processed ausente", payload: { sent: 5 } }],
  },

  // push-public-key/index.ts:6 → { publicKey }
  "push-public-key": {
    valid: [{ nome: "chave configurada", payload: { publicKey: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U" } }, { nome: "VAPID não configurada", payload: { publicKey: null } }],
    invalid: [{ nome: "sem a chave publicKey", payload: {} }],
  },

  // reward-approval-review/index.ts:225 → score/level/factors/summary/recommendation/…
  "reward-approval-review": {
    valid: [{ nome: "parecer de risco", payload: { score: 42, level: "medium", factors: [{ label: "Saldo recente", points: 10, detail: "ganhou 500 moedas em 2 dias" }], summary: "Risco moderado…", recommendation: "review", requires_dual_approval: false, ai_available: true } }],
    invalid: [
      { nome: "recomendação fora do enum", payload: { score: 10, level: "low", factors: [], summary: "s", recommendation: "talvez", requires_dual_approval: false, ai_available: false } },
      { nome: "score fora da faixa", payload: { score: 180, level: "high", factors: [], summary: "s", recommendation: "reject", requires_dual_approval: true, ai_available: false } },
    ],
  },

  // send-campaign-push/index.ts:124 e :63 (dois formatos de 2xx)
  "send-campaign-push": {
    valid: [
      { nome: "envio com invalidações", payload: { sent: 4, invalidated: 1, failed: 0 } },
      { nome: "todos filtrados por preferência", payload: { sent: 0, skipped: 6, reason: "prefs" } },
    ],
    invalid: [{ nome: "formato misturado", payload: { sent: 4, reason: "prefs" } }],
  },

  // security-weekly-digest/index.ts → { ok, week, total, resolved, pending, critical, high, sla_pct, avg_mttr_min, top, slack_status, notified_admins }
  "security-weekly-digest": {
    valid: [
      { nome: "digest sem alertas", payload: { ok: true, week: "2026-W47", total: 0, resolved: 0, pending: 0, critical: 0, high: 0, sla_pct: 100, avg_mttr_min: null, top: [], slack_status: null, notified_admins: 1 } },
      { nome: "digest com alertas resolvidos", payload: { ok: true, week: "2026-W47", total: 7, resolved: 5, pending: 2, critical: 1, high: 2, sla_pct: 71.4, avg_mttr_min: 340, top: [{ type: "login_anomaly", count: 3 }, { type: "rate_limit_breach", count: 2 }], slack_status: 200, notified_admins: 1 } },
    ],
    invalid: [
      { nome: "ok false (handler de erro, não 2xx)", payload: { ok: false, error: "digest_failed", details: "x" } },
      { nome: "top como array de strings", payload: { ok: true, week: "2026-W47", total: 0, resolved: 0, pending: 0, critical: 0, high: 0, sla_pct: 100, avg_mttr_min: null, top: ["a"], slack_status: null, notified_admins: 0 } },
      { nome: "sla_pct negativo", payload: { ok: true, week: "2026-W47", total: 0, resolved: 0, pending: 0, critical: 0, high: 0, sla_pct: -5, avg_mttr_min: null, top: [], slack_status: null, notified_admins: 0 } },
    ],
  },

  // trail-recommendations/index.ts:300 → JSON da IA (recommendations + analysis)
  "trail-recommendations": {
    valid: [{ nome: "recomendações com análise", payload: {
      recommendations: [{ trailId: UUID_A, title: "Liderança na prática", reason: "É gestor e não concluiu trilhas de liderança", priority: "alta", skillGap: "Liderança" }],
      analysis: { strengths: ["Pontualidade"], gaps: ["Liderança"], nextSteps: "Começar pela trilha de liderança." },
    } }],
    invalid: [
      { nome: "prioridade em inglês", payload: { recommendations: [{ trailId: UUID_A, title: "t", reason: "r", priority: "high" }] } },
      { nome: "recommendations ausente", payload: { analysis: { strengths: [], gaps: [], nextSteps: "x" } } },
    ],
  },

  // verify-ip/index.ts (todos os returns usam allowed/ip/reason/message)
  "verify-ip": {
    valid: [
      { nome: "IP liberado", payload: { allowed: true, ip: "203.0.113.10", reason: "whitelisted", message: "Acesso permitido - Escritório" } },
      { nome: "whitelist vazia libera tudo", payload: { allowed: true, ip: "203.0.113.10", reason: "whitelist_empty", message: "Whitelist vazia, todos os IPs permitidos" } },
      { nome: "origem não confiável (fail closed)", payload: { allowed: false, ip: "unknown", reason: "untrusted_source_ip", message: "Não foi possível validar a origem da sua conexão" } },
    ],
    invalid: [{ nome: "motivo inventado", payload: { allowed: false, ip: "1.2.3.4", reason: "porque_sim", message: "m" } }],
  },

  // webhook-dispatcher/index.ts:245 → success/attempts/duration_ms/status/error
  "webhook-dispatcher": {
    valid: [
      { nome: "entrega no primeiro envio", payload: { success: true, attempts: 1, duration_ms: 412, status: 200, error: null } },
      { nome: "falhou após as tentativas (mesmo corpo, devolvido com status 502)", payload: { success: false, attempts: 3, duration_ms: 31000, status: null, error: "Request timeout" } },
    ],
    invalid: [{ nome: "attempts como string", payload: { success: true, attempts: "1", duration_ms: 10, status: 200, error: null } }],
  },

  // webhook-ping delega ao webhook-dispatcher: mesmo corpo de resposta
  "webhook-ping": {
    valid: [
      { nome: "entrega no primeiro envio", payload: { success: true, attempts: 1, duration_ms: 412, status: 200, error: null } },
      { nome: "falha apos as tentativas (mesmo corpo, devolvido com status 502)", payload: { success: false, attempts: 3, duration_ms: 31000, status: null, error: "Request timeout" } },
    ],
    invalid: [{ nome: "attempts como string", payload: { success: true, attempts: "1", duration_ms: 10, status: 200, error: null } }],
  },

    // burn-rate-monitor/index.ts → { ok: true, triggered, evaluated_at, slo }
    "burn-rate-monitor": {
      valid: [
        { nome: "sem burn rate excedido", payload: { ok: true, triggered: [], evaluated_at: "2026-11-22T12:00:00.000Z", slo: 99.9 } },
        { nome: "alertas no limite critical e high", payload: { ok: true, triggered: [{ alertType: "burn_rate_fast", severity: "critical", id: UUID_A }, { alertType: "burn_rate_slow", severity: "high", id: null }], evaluated_at: "2026-11-22T12:00:00.000Z", slo: 99.9 } },
      ],
      invalid: [
        { nome: "ok false (handler de erro, nao 2xx)", payload: { ok: false, error: "rpc failed", triggered: [], slo: 99.9 } },
        { nome: "triggered como objeto", payload: { ok: true, triggered: {}, evaluated_at: "2026-11-22T12:00:00.000Z", slo: 99.9 } },
        { nome: "alertType ausente num item", payload: { ok: true, triggered: [{ severity: "high", id: null }], evaluated_at: "2026-11-22T12:00:00.000Z", slo: 99.9 } },
      ],
    },

    // error-budget-monitor/index.ts → { ok: true, ...results, generated_at }
    "error-budget-monitor": {
      valid: [
        { nome: "nenhum bucket excedido", payload: { ok: true, evaluated: [{ target: "webhooks", burn_pct: 12.0, bucket: null }, { target: "external_api", burn_pct: 8.0, bucket: null }], created: 0, dispatched: 0, skipped: 0, generated_at: "2026-11-22T12:00:00.000Z" } },
        { nome: "burn alto/critico com dedupe", payload: { ok: true, evaluated: [{ target: "webhooks", burn_pct: 82.0, bucket: "high" }, { target: "external_api", burn_pct: 5.0, bucket: null }], created: 1, dispatched: 1, skipped: 0, generated_at: "2026-11-22T12:00:00.000Z" } },
      ],
      invalid: [
        { nome: "bucket inventado", payload: { ok: true, evaluated: [{ target: "webhooks", burn_pct: 82.0, bucket: "severe" }], created: 0, dispatched: 0, skipped: 0, generated_at: "2026-11-22T12:00:00.000Z" } },
        { nome: "created negativo", payload: { ok: true, evaluated: [], created: -1, dispatched: 0, skipped: 0, generated_at: "2026-11-22T12:00:00.000Z" } },
      ],
    },

    // webhook-health-monitor/index.ts → { checked, degraded, threshold_pct, min_sample, degraded_subscriptions, requestId }
    "webhook-health-monitor": {
      valid: [
        { nome: "todas as assinaturas saudaveis", payload: { checked: 3, degraded: 0, threshold_pct: 90, min_sample: 5, degraded_subscriptions: [], requestId: "req_abc" } },
        { nome: "assinatura degradada com amostra insuficiente ignorada", payload: { checked: 2, degraded: 1, threshold_pct: 90, min_sample: 5, degraded_subscriptions: [{ id: UUID_A, name: "Zapp ERP", success_rate_pct: 71.4, total: 7, failed: 2 }], requestId: "req_abc" } },
      ],
      invalid: [
        { nome: "checked negativo", payload: { checked: -1, degraded: 0, threshold_pct: 90, min_sample: 5, degraded_subscriptions: [], requestId: "req_abc" } },
        { nome: "item sem total", payload: { checked: 1, degraded: 1, threshold_pct: 90, min_sample: 5, degraded_subscriptions: [{ id: UUID_A, name: "x", success_rate_pct: 50, failed: 2 }], requestId: "req_abc" } },
      ],
    },

    // dispatch-critical-alert/index.ts → 2xx: escalonado OU ignorado (discriminador `skipped`)
    "dispatch-critical-alert": {
      valid: [
        { nome: "escalonado (Slack + notificacoes in-app)", payload: { success: true, skipped: false, severity: "critical", results: { slack: "sent", in_app_notifications: 2 } } },
        { nome: "Slack nao configurado", payload: { success: true, skipped: false, severity: "high", results: { slack: "skipped", in_app_notifications: 1 } } },
        { nome: "severity abaixo do limiar", payload: { success: true, skipped: true, reason: "severity_below_threshold" } },
      ],
      invalid: [
        { nome: "erro (nao 2xx)", payload: { success: false, error: "unauthorized" } },
        { nome: "escalonado sem results", payload: { success: true, skipped: false, severity: "high" } },
        { nome: "skipped sem reason", payload: { success: true, skipped: true } },
      ],
    },
    // passkey-auth/index.ts:171 → { ok:true, challenge, rpId, allowCredentials, timeout, userVerification }
    // passkey-auth/index.ts:296 → { ok:true, tokenHash, email, userId }
    "passkey-auth": {
      valid: [
        {
          nome: "challenge com credenciais do e-mail",
          payload: {
            ok: true,
            challenge: "kQ3n7c2m9pXr1sV0aB4dE6fG8hJ0kL2mN4oP6qR8sT0",
            rpId: "app.exemplo.com",
            allowCredentials: [{ id: "Y3JlZC1kZS1leGVtcGxvLTEyMw", type: "public-key" }],
            timeout: 60000,
            userVerification: "required",
          },
        },
        {
          nome: "challenge sem credenciais (e-mail sem passkey)",
          payload: {
            ok: true,
            challenge: "kQ3n7c2m9pXr1sV0aB4dE6fG8hJ0kL2mN4oP6qR8sT0",
            rpId: "app.exemplo.com",
            allowCredentials: [],
            timeout: 60000,
            userVerification: "required",
          },
        },
        {
          nome: "sessão emitida após assinatura válida",
          payload: { ok: true, tokenHash: "3f2b8c9e1d4a5f60718293a4b5c6d7e8f90a1b2c3d4e5f", email: "ana@empresa.com", userId: UUID_A },
        },
      ],
      invalid: [
        { nome: "ok false (o handler devolve erro, não 2xx)", payload: { ok: false, error: "challenge_invalido" } },
        { nome: "challenge sem rpId", payload: { ok: true, challenge: "abc", allowCredentials: [], timeout: 60000, userVerification: "required" } },
        { nome: "sem tokenHash nem challenge", payload: { ok: true, email: "ana@empresa.com", userId: UUID_A } },
      ],
    },

  // zapp-mensagens/index.ts: enviar (200) / diagnosticar (200) / notificar_pendentes (200) /
  // grupo_salvar e grupo_excluir (200).
  // `falhou` (502), `sem_destino` (422) e `zapp_indisponivel` (503) NAO entram como validos:
  // o schema de resposta descreve corpo 2xx, e estas amostras provariam o contrario.
  // tarefa-eventos/index.ts: criada (200), concluida (200), reaberta/cancelada (200).
  "tarefa-eventos": {
    valid: [
      { nome: "tarefa criada abre a linha sem pontuar", payload: { ok: true, aplicado: true, motivo: "aplicado", tipo: "tarefa.criada", tarefa_dono_id: UUID_B, versao_dono: 1, external_task_id: UUID_A, user_id: UUID_C, pontuou: false } },
      {
        nome: "tarefa concluida no prazo com bonus",
        payload: {
          ok: true,
          aplicado: true,
          motivo: "aplicado",
          tipo: "tarefa.concluida",
          tarefa_dono_id: UUID_A,
          versao_dono: 5,
          external_task_id: UUID_B,
          user_id: UUID_C,
          pontuou: true,
          xp_earned: 55,
          early_bonus: 5,
          coins_earned: 25,
          already: false,
        },
      },
      {
        nome: "reentrega do mesmo evento",
        payload: { ok: true, aplicado: false, motivo: "repetido", tipo: "tarefa.concluida" },
      },
      {
        nome: "entrega fora de ordem",
        payload: { ok: true, aplicado: false, motivo: "fora_de_ordem", tipo: "tarefa.concluida", versao_dono: 4, versao_aplicada: 5 },
      },
      {
        nome: "aviso de atraso descontou",
        payload: { ok: true, aplicado: true, motivo: "aplicado", tipo: "tarefa.atrasada", tarefa_dono_id: UUID_A, versao_dono: 6, xp_penalty: 40, late_hours: 4, is_late: true, dia: "2026-12-21", already: false },
      },
      {
        nome: "tarefa reaberta desfazendo a pontuacao",
        payload: { ok: true, aplicado: true, motivo: "aplicado", tipo: "tarefa.reaberta", tarefa_dono_id: UUID_B, versao_dono: 7, desfez_pontuacao: true },
      },
    ],
    invalid: [
      { nome: "sem ok", payload: { aplicado: true, motivo: "aplicado", tipo: "tarefa.criada" } },
      { nome: "motivo desconhecido", payload: { ok: true, aplicado: true, motivo: "duplicado", tipo: "tarefa.criada" } },
      { nome: "xp negativo", payload: { ok: true, aplicado: true, motivo: "aplicado", tipo: "tarefa.concluida", xp_earned: -5 } },
      { nome: "ok falso em corpo 2xx", payload: { ok: false, aplicado: false, motivo: "repetido", tipo: "tarefa.criada" } },
    ],
  },
  "zapp-mensagens": {
    valid: [
      { nome: "mensagem enviada pelo Zapp", payload: { status: "enviado", mensagemId: UUID_A, destino: "5511999998888", erro: null } },
      { nome: "diagnostico com conexao aberta", payload: { ok: true, conexao: "conectada", provedor: "zapp", colaboradores: 8, grupos: 2 } },
      { nome: "grupo gravado no Zapp", payload: { ok: true, id: UUID_B, erro: null } },
      { nome: "cron sem nada pendente", payload: { tentadas: 0, enviadas: 0, semDestino: 0 } },
    ],
    invalid: [
      { nome: "status fora do enum", payload: { status: "queued", mensagemId: UUID_A, destino: "5511999998888", erro: null } },
      { nome: "sem status nem resumo do cron", payload: { mensagemId: UUID_A } },
      { nome: "contador negativo", payload: { tentadas: -1, enviadas: 0, semDestino: 0 } },
    ],
  },
  // zapp-mensagens-canal/index.ts: `return jsonResponse({ ok, project, audience, delivered, failed,
  // duplicate, instance_id, results }, 200)` depois do lote.
  "zapp-mensagens-canal": {
    valid: [
      {
        nome: "lote enviado a um colaborador",
        payload: {
          ok: true,
          request_id: UUID_B,
          project: "promo_gifts",
          audience: "collaborator",
          instance_id: "PRINCIPAL",
          delivered: 1,
          failed: 0,
          duplicate: 0,
          results: [{ ref: UUID_A, status: "sent", message_id: "3EB0ABC" }],
        },
      },
      {
        nome: "lote todo duplicado (ok false em 200)",
        payload: {
          ok: false,
          request_id: UUID_B,
          project: "promo_gifts",
          audience: "group",
          instance_id: null,
          delivered: 0,
          failed: 0,
          duplicate: 1,
          results: [{ ref: "comercial", status: "duplicate" }],
        },
      },
    ],
    invalid: [
      { nome: "status fora do enum", payload: { ok: true, project: "p", audience: "group", delivered: 1, failed: 0, duplicate: 0, results: [{ ref: "x", status: "queued" }] } },
      { nome: "contador negativo", payload: { ok: true, project: "p", audience: "group", delivered: -1, failed: 0, duplicate: 0, results: [] } },
      { nome: "sem contadores", payload: { ok: true, project: "p", audience: "group", results: [] } },
    ],
  },
};

export function responsesFor(name: string): ResponseFixtures | undefined {
  return RESPONSES[name];
}
