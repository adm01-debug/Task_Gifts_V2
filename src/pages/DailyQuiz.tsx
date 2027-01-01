import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Sparkles, Trophy, Gamepad2, X, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { MagicCardQuiz, QuizQuestion } from "@/components/quiz/MagicCardQuiz";
import { MillionaireQuiz, MillionaireQuestion } from "@/components/quiz/MillionaireQuiz";
import { QuizDailyRanking } from "@/components/quiz/QuizDailyRanking";
import { useSaveQuizScore, useUserTodayScores } from "@/hooks/useQuizScores";
import { useQuizPlaySet } from "@/hooks/useQuizQuestions";
import { QuizPlayQuestion } from "@/services/quizQuestionsService";
import { toast } from "sonner";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
import { PageContainer } from "@/components/navigation/PageContainer";
 import { PageShell } from "@/components/navigation";

// Transform database questions to MagicCardQuiz format (sem gabarito no cliente)
function transformToMagicQuestions(dbQuestions: QuizPlayQuestion[]): QuizQuestion[] {
  return dbQuestions.map(q => ({
    id: q.id,
    question: q.question,
    options: (q.options || []).map(opt => ({
      id: opt.id,
      text: opt.text,
    })),
    explanation: q.explanation || undefined,
    points: q.points,
  }));
}

// Transform database questions to MillionaireQuiz format
function transformToMillionaireQuestions(dbQuestions: QuizPlayQuestion[]): MillionaireQuestion[] {
  // Sort by difficulty: easy -> medium -> hard
  const difficultyOrder = { easy: 0, medium: 1, hard: 2 };
  const sorted = [...dbQuestions].sort((a, b) => 
    (difficultyOrder[a.difficulty as keyof typeof difficultyOrder] || 0) - 
    (difficultyOrder[b.difficulty as keyof typeof difficultyOrder] || 0)
  );

  return sorted.map(q => ({
    id: q.id,
    question: q.question,
    options: (q.options || []).map(opt => ({
      id: opt.id,
      text: opt.text,
    })),
    difficulty: (q.difficulty as "easy" | "medium" | "hard") || "easy",
    explanation: q.explanation || undefined,
  }));
}

// Shuffle array helper
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export default function DailyQuiz() {
  const seoConfig = useSEO();
  const [activeQuiz, setActiveQuiz] = useState<"magic" | "millionaire" | null>(null);
  const saveScore = useSaveQuizScore();
  const { data: todayScores } = useUserTodayScores();

  // "✓ Concluído hoje" persistido em `quiz_scores` (resiste ao reload).
  const completedToday = {
    magic: (todayScores ?? []).some(s => s.quiz_type === 'magic_cards'),
    millionaire: (todayScores ?? []).some(s => s.quiz_type === 'millionaire'),
  };

  // Fetch questions from database
  const { data: magicDbQuestions, isLoading: loadingMagic, isError: erroMagic, refetch: refetchMagic } = useQuizPlaySet('magic_cards', 10);
  const { data: millionaireDbQuestions, isLoading: loadingMillionaire, isError: erroMillionaire, refetch: refetchMillionaire } = useQuizPlaySet('millionaire', 15);

  // Transform and shuffle questions
  const magicQuestions = useMemo(() => {
    if (!magicDbQuestions?.length) return [];
    return shuffleArray(transformToMagicQuestions(magicDbQuestions)).slice(0, 5);
  }, [magicDbQuestions]);

  const millionaireQuestions = useMemo(() => {
    if (!millionaireDbQuestions?.length) return [];
    return transformToMillionaireQuestions(millionaireDbQuestions).slice(0, 8);
  }, [millionaireDbQuestions]);

  const handleMagicComplete = () => {
    saveScore.mutate({
      quiz_type: 'magic_cards',
      question_ids: magicQuestions.map(q => q.id),
    }, {
      onSuccess: () => {
        toast.success("Pontuação salva no ranking!");
      },
      onError: () => {
        toast.error("Não foi possível salvar sua pontuação. Tente de novo em instantes.");
      },
    });
  };

  const handleMillionaireComplete = () => {
    saveScore.mutate({
      quiz_type: 'millionaire',
      question_ids: millionaireQuestions.map(q => q.id),
    }, {
      onSuccess: () => {
        toast.success("Pontuação salva no ranking!");
      },
      onError: () => {
        toast.error("Não foi possível salvar sua pontuação. Tente de novo em instantes.");
      },
    });
  };

  const isLoading = loadingMagic || loadingMillionaire;
  const isError = erroMagic || erroMillionaire;
  const refetch = () => Promise.all([refetchMagic(), refetchMillionaire()]);
  const hasMagicQuestions = magicQuestions.length >= 3;
  const hasMillionaireQuestions = millionaireQuestions.length >= 5;

   return (
     <PageShell title="Quiz diário" margemPropria subtitle="Aprenda jogando e ganhe XP" icon={<Gamepad2 className="h-6 w-6" />}>
       <SEOHead title={seoConfig.title} description={seoConfig.description} keywords={seoConfig.keywords} />
       <PageContainer className="px-4 pb-24">
         {activeQuiz && (
           <div className="mb-4 flex items-center justify-end">
             <Button variant="outline" size="sm" onClick={() => setActiveQuiz(null)} className="gap-2">
               <X className="w-4 h-4" aria-hidden="true" />
               Cancelar quiz
             </Button>
           </div>
         )}
          {isLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="min-w-0 lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2].map((i) => (
                <Card key={i} className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-14 w-14 rounded-xl" />
                    <Skeleton className="h-4 w-20" />
                  </div>
                  <Skeleton className="h-8 w-40" />
                  <Skeleton className="h-16 w-full" />
                  <div className="space-y-2">
                    {[1, 2, 3].map((j) => (
                      <div key={j} className="flex items-center gap-2">
                        <Skeleton className="h-2 w-2 rounded-full" />
                        <Skeleton className="h-4 flex-1" />
                      </div>
                    ))}
                  </div>
                  <Skeleton className="h-10 w-full" />
                </Card>
              ))}
            </div>
            <Card className="p-6 space-y-4">
              <Skeleton className="h-6 w-32" />
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="flex-1 space-y-1">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                  <Skeleton className="h-6 w-12" />
                </div>
              ))}
            </Card>
          </div>
        ) : isError ? (
          <ErrorState
            compact
            title="Não foi possível carregar as perguntas do quiz"
            description="Verifique a conexão e tente de novo."
            onRetry={() => void refetch()}
          />
        ) : !activeQuiz ? (
          /* Quiz Selection + Ranking */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="min-w-0 lg:col-span-2 grid grid-cols-1 items-start content-start md:grid-cols-2 gap-6"
            >
              {/* Magic Cards Quiz */}
              <Card 
                className={`overflow-hidden border transition-all ${
                  hasMagicQuestions 
                    ? "border-primary/20 bg-card hover:border-primary/40 cursor-pointer group"
                    : "border-muted bg-muted/30 opacity-60"
                }`}
                onClick={() => hasMagicQuestions && setActiveQuiz("magic")}
              >
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-md ${hasMagicQuestions ? 'bg-primary/15' : 'bg-muted'}`}>
                      <Sparkles className={`h-5 w-5 ${hasMagicQuestions ? 'text-primary' : 'text-muted-foreground'}`} />
                    </div>
                    {completedToday.magic && (
                      <span className="text-xs text-success font-medium">✓ Concluído hoje</span>
                    )}
                    {!hasMagicQuestions && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        Sem perguntas
                      </span>
                    )}
                  </div>
                  <CardTitle className="text-secao mt-3">Cartas mágicas</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-4">
                    Vire as cartas para revelar perguntas! Cada carta esconde um desafio com pontuação baseada na dificuldade.
                  </p>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary" />
                      Cartas que viram
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary" />
                      Sequência de acertos vale bônus
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary" />
                      Explicações após cada resposta
                    </li>
                  </ul>
                  <div className="mt-6">
                    <Button 
                      className="w-full gap-2" 
                      disabled={!hasMagicQuestions}
                    >
                      <Sparkles className="w-4 h-4" />
                      {hasMagicQuestions ? 'Jogar Cartas mágicas' : 'Indisponível hoje'}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Millionaire Quiz */}
              <Card 
                className={`overflow-hidden border transition-all ${
                  hasMillionaireQuestions 
                    ? "border-warning/40 bg-card hover:border-warning/40 cursor-pointer group"
                    : "border-muted bg-muted/30 opacity-60"
                }`}
                onClick={() => hasMillionaireQuestions && setActiveQuiz("millionaire")}
              >
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-md ${hasMillionaireQuestions ? 'bg-warning/15' : 'bg-muted'}`}>
                      <Trophy className={`h-5 w-5 ${hasMillionaireQuestions ? 'text-warning-strong' : 'text-muted-foreground'}`} />
                    </div>
                    {completedToday.millionaire && (
                      <span className="text-xs text-success font-medium">✓ Concluído hoje</span>
                    )}
                    {!hasMillionaireQuestions && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        Sem perguntas
                      </span>
                    )}
                  </div>
                  <CardTitle className="text-secao mt-3">Show do milhão</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-4">
                    Responda perguntas de dificuldade crescente e acumule pontos! Use suas ajudas com sabedoria.
                  </p>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-warning" />
                      Escada de prêmios progressiva
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-warning" />
                      3 ajudas: 50/50, Plateia, Telefone
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-warning" />
                      Tempo por pergunta e pontos de segurança
                    </li>
                  </ul>
                  <div className="mt-6">
                    <Button
                      variant="warning"
                      className="w-full gap-2"
                      disabled={!hasMillionaireQuestions}
                    >
                      <Trophy className="w-4 h-4" />
                      {hasMillionaireQuestions ? 'Jogar Show do milhão' : 'Indisponível hoje'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Daily Ranking */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              <QuizDailyRanking />
            </motion.div>
          </div>
        ) : activeQuiz === "magic" ? (
          /* Magic Cards Game */
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <MagicCardQuiz 
              questions={magicQuestions} 
              title="Quiz diário - cartas mágicas"
              onComplete={handleMagicComplete}
            />
          </motion.div>
        ) : (
          /* Millionaire Game */
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <MillionaireQuiz 
              questions={millionaireQuestions}
              title="Show do milhão - promo brindes"
              onComplete={handleMillionaireComplete}
            />
          </motion.div>
        )}
       </PageContainer>
     </PageShell>
   );
}
