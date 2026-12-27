import { useState, useCallback, useEffect, useRef } from "react";
import { useAuth } from "./useAuth";
import { useCurrentProfile } from "./useProfiles";
import { useCompetencies } from "./useCompetencies";
import { usePublishedTrails, useUserEnrollments } from "./useTrails";
import { aiCoachService } from "@/services/aiCoachService";
import { logger } from "@/services/loggingService";
import { newRequestId } from "@/lib/requestId";
import { describeEdgeError } from "@/lib/edgeErrors";
import { supabase } from "@/integrations/supabase/client";
import {
  isFunctionDeployed,
  isEdgeSkillsDisabled,
  isEdgeAvailable,
  markEdgeAvailable,
  markEdgeUnavailable,
} from "@/lib/edgeAvailability";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-coach`;

/**
 * Token do momento da chamada. O access_token guardado no estado do
 * AuthProvider pode estar expirado (ou ainda nulo logo após o load) e virava
 * "Bearer undefined" no header: a edge respondia 401 e a tela mostrava isso
 * como erro do coach. getSession() devolve o token atual, renovando se preciso.
 */
async function tokenAtual(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

// Gate consistente com o resto do app (ver invokeEdgeSafe): se o ai-coach nao
// estiver deployado/desabilitado/indisponivel, nao dispara chamada de rede.
function isCoachUsable(): boolean {
  return (
    isFunctionDeployed("ai-coach") &&
    !isEdgeSkillsDisabled() &&
    isEdgeAvailable("ai-coach") !== false
  );
}

export function useAICoach() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, session } = useAuth();

  // Contador de geracao: bump a cada envio e ao limpar historico. Persistencia
  // so grava se a geracao atual nao foi cancelada por um clear concorrente.
  const generationRef = useRef(0);
  const { data: profile } = useCurrentProfile();
  const { data: competencies } = useCompetencies(user?.id);
  const { data: trails } = usePublishedTrails();
  const { data: enrollments } = useUserEnrollments();

  // Load chat history on mount
  useEffect(() => {
    if (!user?.id) {
      setIsLoadingHistory(false);
      return;
    }

    const loadHistory = async () => {
      setIsLoadingHistory(true);
      const history = await aiCoachService.getMessages(user.id);
      if (history.length > 0) {
        setMessages(history.map(m => ({ role: m.role, content: m.content })));
      }
      setIsLoadingHistory(false);
    };

    loadHistory();
  }, [user?.id]);

  // Generate follow-up suggestions after assistant response
  const generateSuggestions = useCallback(async (conversationMessages: Message[]) => {
    if (conversationMessages.length < 2 || !isCoachUsable()) return;

    try {
      const requestId = newRequestId();
      const token = await tokenAtual();
      if (!token) return;
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-request-id": requestId,
        },
        body: JSON.stringify({ 
          messages: conversationMessages,
          generateSuggestions: true,
        }),
      });

      if (resp.ok) {
        markEdgeAvailable("ai-coach");
        const data = await resp.json();
        setSuggestions(data.suggestions || []);
      } else if (resp.status === 404) {
        markEdgeUnavailable("ai-coach");
      }
    } catch (e) {
      logger.warn("Failed to generate suggestions", e instanceof Error ? e.message : String(e));
    }
  }, [session]);

  const sendMessage = useCallback(async (input: string): Promise<boolean> => {
    if (!input.trim() || isLoading || !user?.id || !isCoachUsable()) return false;

    const generation = ++generationRef.current;

    const userMsg: Message = { role: "user", content: input };
    // Tamanho antes do envio: o rollback do catch precisa voltar exatamente a
    // este ponto. slice(0, -1) removia só a última mensagem, então, se o stream
    // falhasse depois de começar, sobrava a pergunta sem resposta (ou a resposta
    // parcial sem a pergunta).
    const tamanhoAntes = messages.length;
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);
    setError(null);
    setSuggestions([]); // Clear suggestions when sending new message

    let assistantSoFar = "";

    const upsertAssistant = (nextChunk: string) => {
      assistantSoFar += nextChunk;
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant") {
          return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: assistantSoFar } : m));
        }
        return [...prev, { role: "assistant", content: assistantSoFar }];
      });
    };

    try {
      // Build enriched trails data with enrollment status
      const availableTrails = trails?.map(trail => {
        const enrollment = enrollments?.find(e => e.trail_id === trail.id);
        return {
          id: trail.id,
          title: trail.title,
          description: trail.description,
          icon: trail.icon,
          estimated_hours: trail.estimated_hours,
          xp_reward: trail.xp_reward,
          enrolled: !!enrollment,
          completed: !!enrollment?.completed_at,
          progress: enrollment?.progress_percent || 0,
        };
      }) || [];

      const completedTrailsCount = enrollments?.filter(e => e.completed_at).length || 0;

      const userContext = profile ? {
        displayName: profile.display_name,
        level: profile.level,
        xp: profile.xp,
        coins: profile.coins,
        questsCompleted: profile.quests_completed,
        streak: profile.streak,
        competencies: competencies || [],
        availableTrails,
        completedTrailsCount,
      } : undefined;

      const requestId = newRequestId();
      const token = await tokenAtual();
      if (!token) throw new Error("Sessão expirada. Entre novamente para falar com o coach.");
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-request-id": requestId,
        },
        body: JSON.stringify({ 
          messages: [...messages, userMsg],
          userContext,
        }),
      });

      if (!resp.ok) {
        if (resp.status === 404) markEdgeUnavailable("ai-coach");
        const info = await describeEdgeError({ context: resp });
        logger.warn(`ai-coach respondeu ${resp.status} (req ${requestId})`, "AI Coach");
        throw new Error(info.message);
      }
      markEdgeAvailable("ai-coach");

      if (!resp.body) throw new Error("Sem resposta do servidor");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let streamDone = false;

      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;
        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") {
            streamDone = true;
            break;
          }

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) upsertAssistant(content);
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }

      // Final flush
      if (textBuffer.trim()) {
        for (let raw of textBuffer.split("\n")) {
          if (!raw) continue;
          if (raw.endsWith("\r")) raw = raw.slice(0, -1);
          if (raw.startsWith(":") || raw.trim() === "") continue;
          if (!raw.startsWith("data: ")) continue;
          const jsonStr = raw.slice(6).trim();
          if (jsonStr === "[DONE]") continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) upsertAssistant(content);
          } catch { /* ignore */ }
        }
      }

      // Save user and assistant responses to database after streaming completes.
      // So persiste no caminho de sucesso, aguardando a pergunta antes da
      // resposta (preserva a ordem no historico) e descartando se o historico
      // foi limpo durante o stream (geracao alterada) ou se nao houve resposta.
      if (user?.id && generation === generationRef.current) {
        if (assistantSoFar) {
          const savedUser = await aiCoachService.saveMessage(user.id, "user", input);
          if (savedUser) {
            await aiCoachService.saveMessage(user.id, "assistant", assistantSoFar);
          }

          // Generate follow-up suggestions
          const finalMessages: Message[] = [...messages, userMsg, { role: "assistant", content: assistantSoFar }];
          generateSuggestions(finalMessages);
        } else {
          throw new Error("Coach nao retornou resposta");
        }
      }
      return true;
    } catch (e) {
      logger.apiError("sendMessage", e, "AI Coach");
      setError(e instanceof Error ? e.message : "Erro ao enviar mensagem");
      // Desfaz a pergunta e qualquer resposta parcial do stream que falhou.
      setMessages(prev => prev.slice(0, tamanhoAntes));
    } finally {
      setIsLoading(false);
    }
    return false;
  }, [messages, isLoading, profile, competencies, trails, enrollments, user?.id, session, generateSuggestions]);

  const clearMessages = useCallback(async () => {
    // Cancela qualquer persistencia em andamento (o guard de geracao de
    // sendMessage descarta a gravacao da geracao antiga).
    generationRef.current += 1;
    if (user?.id) {
      await aiCoachService.clearHistory(user.id);
    }
    setMessages([]);
    setSuggestions([]);
    setError(null);
  }, [user?.id]);

  return {
    messages,
    suggestions,
    isLoading,
    isLoadingHistory,
    error,
    sendMessage,
    clearMessages,
  };
}
