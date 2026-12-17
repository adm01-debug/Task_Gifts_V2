import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { weeklyChallengesService, WeeklyChallenge } from "@/services/weeklyChallengesService";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState, useCallback } from "react";
import { profilesService } from "@/services/profilesService";
import { notificationsService } from "@/services/notificationsService";
import { diaLocal } from "@/lib/diaLocal";

interface ChallengeWithProfiles extends WeeklyChallenge {
  challengerProfile: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    xp: number;
    level: number;
  } | null;
  opponentProfile: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    xp: number;
    level: number;
  } | null;
}

export interface VictoryData {
  opponentName: string;
  xpGained: number;
  opponentXpGained: number;
  xpReward: number;
  coinReward: number;
}

export function useWeeklyChallenge() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showVictory, setShowVictory] = useState(false);
  const [victoryData, setVictoryData] = useState<VictoryData | null>(null);

  const { data: challenge, isLoading, refetch } = useQuery({
    queryKey: ["weekly-challenge", user?.id],
    queryFn: async (): Promise<ChallengeWithProfiles | null> => {
      if (!user?.id) return null;

      // O servidor cria (ou devolve) o duelo da semana: ele escolhe o oponente
      // mais proximo em XP e grava o XP inicial.
      const started = await weeklyChallengesService
        .startChallenge()
        .catch((error: unknown) => {
          const mensagem = String((error as Error)?.message ?? error);
          // Sem oponente nesta semana o duelo simplesmente nao acontece.
          if (mensagem.includes("sem oponente")) return null;
          throw error;
        });

      if (!started) return null;

      const currentChallenge = started.challenge;

      if (started.created) {
        await notificationsService.create({
          user_id: user.id,
          type: "challenge",
          title: "🎯 novo desafio semanal!",
          message: "Um novo desafio semanal começou! Ganhe mais XP que seu oponente para vencer.",
          data: { challenge_id: currentChallenge.id },
        });

        // A RLS de notifications so aceita INSERT com user_id = auth.uid() (ou admin);
        // recusa do aviso ao oponente nao pode derrubar o desafio.
        try {
          await notificationsService.create({
            user_id: currentChallenge.opponent_id,
            type: "challenge",
            title: "🎯 novo desafio semanal!",
            message: "Você foi desafiado! Ganhe mais XP que seu oponente para vencer.",
            data: { challenge_id: currentChallenge.id },
          });
        } catch (error) {
          console.warn("aviso do desafio semanal nao entregue ao oponente", error);
        }
      }

      const [challengerProfile, opponentProfile] = await Promise.all([
        profilesService.getById(currentChallenge.challenger_id),
        profilesService.getById(currentChallenge.opponent_id),
      ]);

      return {
        ...currentChallenge,
        challengerProfile,
        opponentProfile,
      };
    },
    enabled: !!user?.id,
    staleTime: 30000,
  });

  // Subscribe to realtime updates
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel("weekly-challenges-updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "weekly_challenges",
          filter: `challenger_id=eq.${user.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["weekly-challenge"] });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "weekly_challenges",
          filter: `opponent_id=eq.${user.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["weekly-challenge"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  // Apuracao do duelo vencido: calculo, vencedor e premio sao do servidor.
  const apurados = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!challenge || !user?.id) return;
    if (challenge.status !== "active") return;
    if (!(diaLocal(new Date()) > challenge.week_end)) return;

    const isChallenger = user.id === challenge.challenger_id;
    const isOpponent = user.id === challenge.opponent_id;
    if (!isChallenger && !isOpponent) return;
    if (apurados.current.has(challenge.id)) return;
    apurados.current.add(challenge.id);

    weeklyChallengesService
      .settleChallenge(challenge.id)
      .then((result) => {
        if (result.winner_id !== user.id) return;

        const victoryKey = `victory-shown-${challenge.id}`;
        if (localStorage.getItem(victoryKey)) return;

        const opponentProfile = isChallenger
          ? challenge.opponentProfile
          : challenge.challengerProfile;

        setVictoryData({
          opponentName: opponentProfile?.display_name || "Oponente",
          xpGained: isChallenger ? result.challenger_xp_gained : result.opponent_xp_gained,
          opponentXpGained: isChallenger ? result.opponent_xp_gained : result.challenger_xp_gained,
          xpReward: challenge.xp_reward,
          coinReward: challenge.coin_reward,
        });
        setShowVictory(true);
        localStorage.setItem(victoryKey, "true");

        notificationsService.create({
          user_id: user.id,
          type: "victory",
          title: "🏆 desafio semanal vencido!",
          message: `Você venceu ${opponentProfile?.display_name || "seu oponente"} e ganhou ${challenge.xp_reward} XP e ${challenge.coin_reward} moedas!`,
          data: { challenge_id: challenge.id },
        });
      })
      .catch((error) => {
        console.warn("apuracao do desafio semanal nao concluida", error);
      });
  }, [challenge, user?.id]);

  const closeVictory = useCallback(() => {
    setShowVictory(false);
    setVictoryData(null);
  }, []);

  const pastChallenges = useQuery({
    queryKey: ["past-challenges", user?.id],
    queryFn: () => weeklyChallengesService.getPastChallenges(user!.id),
    enabled: !!user?.id,
  });

  return {
    challenge,
    isLoading,
    refetch,
    pastChallenges: pastChallenges.data || [],
    isLoadingPast: pastChallenges.isLoading,
    showVictory,
    victoryData,
    closeVictory,
  };
}
