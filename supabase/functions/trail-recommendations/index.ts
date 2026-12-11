import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { 
  checkRateLimit, 
  getRateLimitIdentifier, 
  createRateLimitResponse,
  RATE_LIMITS 
} from "../_shared/rate-limiter.ts";
import { corsHeaders, verifyUser, errorResponse, HttpError } from "../_shared/security.ts";
import { withSentry, captureException, addBreadcrumb } from "../_shared/sentry.ts";
import { parseJsonBody } from "../_shared/validation.ts";
import {
  TrailRecommendationsRequestSchema,
  TrailRecommendationsResponseSchema,
} from "../_shared/contracts/trail-recommendations.ts";

import {
  extrairJson,
  montarRecomendacoesHeuristicas,
  normalizarRespostaModelo,
} from "./recomendacoes.ts";
import type { TrilhaDisponivel } from "./recomendacoes.ts";

/** Falha do provedor de IA (nao do nosso banco): o produto responde com heuristica. */
class ErroDoProvedor extends HttpError {}

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_MODEL = "google/gemini-2.5-flash-lite";

// Type definitions for query results
interface TeamMemberWithDept {
  department_id: string | null;
  is_manager: boolean;
  departments: { name: string } | null;
}

interface EnrollmentWithTrail {
  trail_id: string;
  progress_percent: number | null;
  completed_at: string | null;
  learning_trails: { title: string } | null;
}

interface QuestAssignmentWithQuest {
  quest_id: string;
  completed_at: string | null;
  custom_quests: { title: string; tags: string[] | null } | null;
}

interface ModuleProgressWithModule {
  module_id: string;
  score: number | null;
  completed_at: string | null;
  trail_modules: { title: string; content_type: string } | null;
}

type AvailableTrail = TrilhaDisponivel;

serve(withSentry("trail-recommendations", async (req, { requestId }) => {
  // Preenchidos durante o fluxo; o fallback do catch depende deles.
  let trilhasDisponiveis: AvailableTrail[] = [];
  let departamentoDoUsuario: string | null = null;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Apply rate limiting
  const identifier = getRateLimitIdentifier(req, "trail-recommendations");
  const rateLimitResult = await checkRateLimit(identifier, RATE_LIMITS.ai);
  
  if (!rateLimitResult.allowed) {
    console.log(`Rate limit exceeded for ${identifier}`);
    return createRateLimitResponse(rateLimitResult.retryAfter || 60, corsHeaders);
  }

  try {
    // Verify user JWT
    const authenticatedUser = await verifyUser(req);
    const parsed = await parseJsonBody(req, TrailRecommendationsRequestSchema, { headers: corsHeaders, requestId });
    if (!parsed.ok) return parsed.response;
    const { userId: bodyUserId } = parsed.data;
    const userId = bodyUserId || authenticatedUser.id;
    
    // Security: usuário só consulta a si mesmo, exceto admin/gestor.
    if (bodyUserId && bodyUserId !== authenticatedUser.id) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const admin = createClient(supabaseUrl, supabaseKey);
      const { data: roleRows } = await admin
        .from('user_roles').select('role').eq('user_id', authenticatedUser.id);
      const roles = (roleRows ?? []).map((r: { role: string }) => r.role);
      if (!roles.includes('admin') && !roles.includes('manager')) {
        console.warn(`[trail-recommendations] ${authenticatedUser.id} tentou ler dados de ${bodyUserId}`);
        return new Response(JSON.stringify({ error: "Não autorizado a consultar dados de outro usuário" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }


    const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch user profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    // Fetch user's department
    const { data: teamMember } = await supabase
      .from("team_members")
      .select("department_id, is_manager, departments(name)")
      .eq("user_id", userId)
      .maybeSingle() as { data: TeamMemberWithDept | null };

    // Fetch user's completed trails
    const { data: enrollments } = await supabase
      .from("trail_enrollments")
      .select("trail_id, progress_percent, completed_at, learning_trails(title)")
      .eq("user_id", userId) as { data: EnrollmentWithTrail[] | null };

    // Fetch user's completed quests
    const { data: questAssignments } = await supabase
      .from("quest_assignments")
      .select("quest_id, completed_at, custom_quests(title, tags)")
      .eq("user_id", userId) as { data: QuestAssignmentWithQuest[] | null };

    // Fetch user's module progress for skill analysis
    const { data: moduleProgress } = await supabase
      .from("module_progress")
      .select("module_id, score, completed_at, trail_modules(title, content_type)")
      .eq("user_id", userId) as { data: ModuleProgressWithModule[] | null };

    // Fetch available trails
    const { data: availableTrails } = await supabase
      .from("learning_trails")
      .select("id, title, description, department_id, estimated_hours, xp_reward, departments(name)")
      .eq("status", "published") as { data: AvailableTrail[] | null };

    trilhasDisponiveis = availableTrails ?? [];
    departamentoDoUsuario = teamMember?.departments?.name ?? null;

    // Type helpers
    const getDeptName = (tm: TeamMemberWithDept | null) => tm?.departments?.name || "Não definido";
    const getTrailTitle = (e: EnrollmentWithTrail) => e?.learning_trails?.title;
    const getQuestData = (q: QuestAssignmentWithQuest) => ({ title: q?.custom_quests?.title, tags: q?.custom_quests?.tags });
    const getModuleData = (m: ModuleProgressWithModule) => ({ 
      module: m?.trail_modules?.title, 
      type: m?.trail_modules?.content_type, 
      score: m?.score 
    });
    const getAvailableTrailData = (t: AvailableTrail) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      department: t.departments?.name,
      hours: t.estimated_hours,
      xpReward: t.xp_reward
    });

    // Prepare context for AI
    const completedTrailIds = new Set(
      enrollments?.filter(e => e.completed_at).map(e => e.trail_id) || []
    );
    const inProgressTrails = enrollments?.filter(e => !e.completed_at && e.progress_percent && e.progress_percent > 0) || [];
    
    const notStartedTrails = availableTrails?.filter(
      t => !enrollments?.some(e => e.trail_id === t.id)
    ) || [];

    const userContext = {
      level: profile?.level || 1,
      xp: profile?.xp || 0,
      questsCompleted: profile?.quests_completed || 0,
      department: getDeptName(teamMember),
      isManager: teamMember?.is_manager || false,
      completedTrails: enrollments?.filter(e => e.completed_at).map(e => getTrailTitle(e)).filter(Boolean) || [],
      inProgressTrails: inProgressTrails.map(e => ({
        title: getTrailTitle(e),
        progress: e.progress_percent
      })),
      completedQuests: questAssignments?.filter(q => q.completed_at).map(q => getQuestData(q)) || [],
      moduleScores: moduleProgress?.filter(m => m.score !== null).map(m => getModuleData(m)) || [],
      availableTrails: notStartedTrails.map(t => getAvailableTrailData(t))
    };

    const systemPrompt = `Você é um assistente de RH especializado em desenvolvimento de pessoas e trilhas de aprendizagem corporativas.
Sua tarefa é analisar o perfil do colaborador e recomendar as trilhas de aprendizagem mais relevantes.

Considere:
1. Cargo/departamento do colaborador
2. Nível atual e experiência (XP, quests completadas)
3. Trilhas já concluídas (evite repetir)
4. Gaps identificados em scores de módulos (scores baixos indicam áreas para melhorar)
5. Se é gestor, priorize trilhas de liderança
6. Priorize trilhas do departamento do colaborador

Responda SEMPRE em formato JSON válido com esta estrutura exata:
{
  "recommendations": [
    {
      "trailId": "uuid da trilha",
      "title": "nome da trilha",
      "reason": "explicação breve do porquê recomenda",
      "priority": "alta" | "média" | "baixa",
      "skillGap": "competência que desenvolve"
    }
  ],
  "analysis": {
    "strengths": ["pontos fortes identificados"],
    "gaps": ["gaps de competência identificados"],
    "nextSteps": "recomendação geral de desenvolvimento"
  }
}

Retorne no máximo 5 recomendações ordenadas por prioridade.`;

    const userPrompt = `Analise o perfil deste colaborador e recomende trilhas de aprendizagem:

**Perfil do Colaborador:**
- Nível: ${userContext.level}
- XP Total: ${userContext.xp}
- Quests Completadas: ${userContext.questsCompleted}
- Departamento: ${userContext.department}
- É Gestor: ${userContext.isManager ? "Sim" : "Não"}

**Trilhas Concluídas:**
${userContext.completedTrails.length > 0 ? userContext.completedTrails.join(", ") : "Nenhuma"}

**Trilhas em Progresso:**
${userContext.inProgressTrails.length > 0 
  ? userContext.inProgressTrails.map(t => `${t.title} (${t.progress}%)`).join(", ") 
  : "Nenhuma"}

**Scores em Módulos (pode indicar gaps):**
${userContext.moduleScores.length > 0
  ? userContext.moduleScores.map(m => `${m.module}: ${m.score}%`).join(", ")
  : "Sem avaliações ainda"}

**Trilhas Disponíveis para Recomendação:**
${userContext.availableTrails.map(t => 
  `- ID: ${t.id} | Título: ${t.title} | Depto: ${t.department || "Geral"} | ${t.hours}h | ${t.xpReward} XP
   Descrição: ${t.description || "Sem descrição"}`
).join("\n")}

Com base nessas informações, quais trilhas você recomenda e por quê?`;

    const chamarModelo = async (messages: unknown[]) => {
      // Chave lida aqui, e não antes da coleta: com ela ausente o fallback
      // heurístico precisa das trilhas já carregadas. Sem isto o throw caía no
      // catch como erro comum e o colaborador via 500 em vez da reserva local.
      if (!OPENROUTER_API_KEY) {
        throw new ErroDoProvedor(
          503,
          "OPENROUTER_API_KEY is not configured",
          "O assistente de recomendações está temporariamente indisponível.",
        );
      }
      let response: Response;
      try {
        response = await fetch(OPENROUTER_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ model: OPENROUTER_MODEL, messages }),
          // Sem prazo o fetch herda o timeout da edge: o botao gira por minutos
          // antes de o usuario ver qualquer mensagem.
          signal: AbortSignal.timeout(25_000),
        });
      } catch (erroDeRede) {
        // DNS, TLS, conexao derrubada ou aborto por prazo lancam TypeError, que
        // nao era HttpError: caia no catch geral e virava 500 em vez de cair no
        // fallback heuristico com as trilhas que ja estavam carregadas.
        console.error("trail-recommendations: provedor inacessivel", erroDeRede, "requestId:", requestId);
        throw new ErroDoProvedor(
          504,
          `OpenRouter inacessivel: ${String(erroDeRede).slice(0, 300)}`,
          "O assistente está sobrecarregado agora. Tente novamente em alguns minutos.",
        );
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error("AI gateway error:", response.status, errorText, "requestId:", requestId);
        addBreadcrumb("trail-recommendations:openrouter", { status: response.status, requestId }, "error");
        // 429/402 são do provedor, não do nosso banco: repassar o status exato
        // permite ao cliente diferenciar "sem créditos hoje" de "sistema fora".
        const mensagem = response.status === 429
          ? "O assistente está sobrecarregado agora. Tente novamente em alguns minutos."
          : response.status === 402
          ? "O assistente de recomendações está temporariamente indisponível."
          : "Falha ao consultar o assistente de recomendações.";
        throw new ErroDoProvedor(response.status, `OpenRouter ${response.status}: ${errorText.slice(0, 500)}`, mensagem);
      }

      let data: { choices?: { message?: { content?: string } }[] };
      try {
        data = await response.json();
      } catch {
        // 200 com corpo nao-JSON (HTML de gateway, por exemplo) tambem e' falha
        // do provedor: sem isto o SyntaxError virava 500.
        throw new ErroDoProvedor(502, "OpenRouter nao devolveu JSON", "O assistente devolveu uma resposta inválida. Tente novamente.");
      }
      const content: string | undefined = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new ErroDoProvedor(502, "OpenRouter sem conteudo na resposta", "O assistente não devolveu recomendações.");
      }
      return content;
    };

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ];

    let raw = await chamarModelo(messages);
    let respostaModelo: unknown;
    try {
      respostaModelo = JSON.parse(extrairJson(raw));
    } catch (erroJson) {
      // O modelo às vezes escreve prosa em volta do JSON. Uma segunda passada
      // com a instrução explícita evita devolver 500 para o usuário.
      console.warn("trail-recommendations: resposta nao-JSON, repetindo", erroJson, "requestId:", requestId);
      raw = await chamarModelo([
        ...messages,
        { role: "assistant", content: raw },
        { role: "user", content: "Responda apenas com o JSON válido, sem texto antes ou depois." },
      ]);
      try {
        respostaModelo = JSON.parse(extrairJson(raw));
      } catch {
        throw new ErroDoProvedor(502, "Resposta do modelo nao e JSON", "O assistente devolveu uma resposta inválida. Tente novamente.");
      }
    }

    // Normaliza o formato: garante o contrato mesmo quando o modelo omite campos.
    const validado = TrailRecommendationsResponseSchema.safeParse(normalizarRespostaModelo(respostaModelo));
    if (!validado.success) {
      console.error("trail-recommendations: fora do contrato", validado.error.issues.slice(0, 5), "requestId:", requestId);
      throw new ErroDoProvedor(502, "Resposta do modelo fora do contrato", "O assistente devolveu uma resposta inválida. Tente novamente.");
    }

    return new Response(JSON.stringify({ source: "ia", ...validado.data }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    captureException(error, { fn: "trail-recommendations", requestId });

    // Falha do provedor não é falha do produto: entrega recomendações
    // heurísticas com 200 em vez de deixar o botão morto com 500.
    // Qualquer falha do provedor (chave invalida, modelo descontinuado, limite,
    // 5xx) vira heuristica: a lista fixa de status deixava passar 404 do modelo.
    const falhaDoProvedor = error instanceof ErroDoProvedor;

    // Quando o colaborador ainda não tem trilha publicada para receber, a
    // reserva volta com lista vazia e a tela explica o motivo — melhor que 500.
    if (falhaDoProvedor) {
      addBreadcrumb("trail-recommendations:fallback", { requestId, status: (error as HttpError).status }, "warning");
      return new Response(
        JSON.stringify(montarRecomendacoesHeuristicas(trilhasDisponiveis, departamentoDoUsuario)),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return errorResponse(error, requestId, req);
  }
}));
