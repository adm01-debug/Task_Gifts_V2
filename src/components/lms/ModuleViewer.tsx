import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import DOMPurify from "dompurify";
import { 
   X, CheckCircle2, ChevronLeft, ChevronRight, ArrowLeft, ArrowRight,
   Video, FileText, HelpCircle, Layers, Play, Clock, Star, Trophy
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import type { TrailModule } from "@/services/trailsService";
import { useAuth } from "@/hooks/useAuth";
import {
  clearResume,
  describeResume,
  loadResume,
  safeResumePosition,
  saveResume,
  type ResumableContentType,
  type ResumeState,
} from "@/lib/playerResume";

/** Estado parcial reportado pelos conteúdos para persistência de retomada. */
interface ProgressSnapshot {
  position: number;
  answers?: number[];
  checked?: number[];
}

/**
 * Atalhos de teclado do player. Ignora eventos originados em campos editáveis
 * para não sequestrar a digitação do usuário.
 */
function useContentShortcuts(handler: (key: string) => void, enabled = true) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable) return;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      handlerRef.current(event.key);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}

interface QuizQuestion {
  question: string;
  options: string[];
  correct: number;
}

interface FlashCard {
  front: string;
  back: string;
}

interface ChecklistItem {
  text: string;
  checked?: boolean;
}

interface ModuleViewerProps {
  module: TrailModule;
  onComplete: (score?: number) => void;
  onClose: () => void;
  /** Titulo do proximo modulo, quando existe: vira o CTA "Proximo". */
  nextModuleTitle?: string;
  onNext?: () => void;
}


/**
 * Id do vídeo quando a URL é mesmo do YouTube.
 *
 * O teste anterior era `videoUrl.includes("youtube.com")`, que aceita
 * `https://site-qualquer.com/?x=youtube.com`, e o id saía de
 * `split("/").pop()` ou de `searchParams.get("v")` sem validação nenhuma —
 * indo direto para dentro da URL do iframe. Além disso, `new URL()` em valor
 * inválido lança e derruba o viewer inteiro.
 *
 * Aqui o host é comparado inteiro e o id tem de ter o formato do YouTube
 * (11 caracteres de [A-Za-z0-9_-]). Qualquer outra coisa devolve null e o
 * componente cai no player de vídeo comum.
 */
function idDoYoutube(url: string): string | null {
  let endereco: URL;
  try {
    endereco = new URL(url);
  } catch {
    return null;
  }
  if (endereco.protocol !== "https:" && endereco.protocol !== "http:") return null;

  const host = endereco.hostname.replace(/^www\./, "");
  let id: string | null = null;

  if (host === "youtu.be") {
    id = endereco.pathname.slice(1);
  } else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    id = endereco.searchParams.get("v");
    if (!id && endereco.pathname.startsWith("/embed/")) id = endereco.pathname.slice("/embed/".length);
  }

  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

 function VideoContent({ videoUrl }: { videoUrl: string }) {
   const videoId = idDoYoutube(videoUrl);
   const [isPlaying, setIsPlaying] = useState(false);

   if (videoId) {
    return (
      <div className="group relative aspect-video rounded-2xl overflow-hidden bg-black shadow-lg ring-1 ring-white/10">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          allowFullScreen
        />
        <div className="absolute inset-0 pointer-events-none border-[6px] border-white/5 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="relative group aspect-video rounded-2xl overflow-hidden bg-slate-900 shadow-lg ring-1 ring-white/10">
      {!isPlaying ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-md z-10 transition-all group-hover:bg-black/40">
          <div className="relative">
            <motion.div 
              className="absolute inset-0 rounded-full bg-primary/20"
              animate={{ scale: [1, 1.4], opacity: [1, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <motion.button
              whileHover={{ scale: 1.1, rotate: 5 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setIsPlaying(true)}
              aria-label="Iniciar aula"
              className="relative w-24 h-24 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-[0_0_50px_rgba(var(--primary),0.5)] z-20"
            >
              <Play className="h-10 w-10 ml-1 fill-current" />
            </motion.button>
          </div>
          <motion.p 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute bottom-12 text-white font-bold tracking-wider uppercase text-xs"
          >
            Clique para iniciar
          </motion.p>
        </div>
      ) : null}
      <video 
        src={videoUrl} 
        controls={isPlaying}
        autoPlay={isPlaying}
        className="w-full h-full object-cover" 
      />
      <div className="absolute inset-0 pointer-events-none border-[6px] border-white/5 rounded-2xl" />
    </div>
  );
 }

function TextContent({ content }: { content: { text?: string; html?: string } }) {
  // Sanitize HTML content to prevent XSS attacks
  const sanitizedHtml = useMemo(() => {
    if (!content.html) return null;
    return DOMPurify.sanitize(content.html, {
      ALLOWED_TAGS: ['p', 'b', 'i', 'em', 'strong', 'a', 'ul', 'ol', 'li', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'code', 'pre', 'span', 'div'],
      ALLOWED_ATTR: ['href', 'target', 'rel', 'class', 'style'],
      ALLOW_DATA_ATTR: false,
    });
  }, [content.html]);

  if (sanitizedHtml) {
    return (
      <div 
        className="prose dark:prose-invert max-w-none"
        dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
      />
    );
  }

  return (
    <div className="prose dark:prose-invert max-w-none whitespace-pre-wrap">
      {content.text || "Conteúdo não disponível"}
    </div>
  );
}

function QuizContent({ 
  questions, 
  onComplete,
  initialPosition = 0,
  initialAnswers,
  onProgress,
  onAnswersChange,
}: { 
  questions: QuizQuestion[]; 
  onComplete: (score: number) => void;
  initialPosition?: number;
  initialAnswers?: number[];
  onProgress?: (snapshot: ProgressSnapshot) => void;
  onAnswersChange?: (answeredCount: number) => void;
}) {
  const [currentQuestion, setCurrentQuestion] = useState(initialPosition);
  const [answers, setAnswers] = useState<number[]>(initialAnswers ?? []);
  const [showResults, setShowResults] = useState(false);

  const report = useCallback(
    (position: number, nextAnswers: number[]) => {
      onProgress?.({ position, answers: nextAnswers });
    },
    [onProgress],
  );

  const handleAnswer = (answerIndex: number) => {
    const newAnswers = [...answers];
    newAnswers[currentQuestion] = answerIndex;
    setAnswers(newAnswers);
    report(currentQuestion, newAnswers);
    onAnswersChange?.(newAnswers.filter((a) => a !== undefined && a !== null).length);
  };

  const handleNext = () => {
    if (currentQuestion < questions.length - 1) {
      const next = currentQuestion + 1;
      setCurrentQuestion(next);
      report(next, answers);
    } else {
      setShowResults(true);
    }
  };

  const handlePrev = useCallback(() => {
    setCurrentQuestion((prev) => {
      const next = Math.max(0, prev - 1);
      report(next, answers);
      return next;
    });
  }, [answers, report]);

  // Teclado: 1..9 seleciona alternativa, setas navegam entre questões.
  useContentShortcuts((key) => {
    if (showResults) return;
    const numeric = Number.parseInt(key, 10);
    if (!Number.isNaN(numeric) && numeric >= 1 && numeric <= questions[currentQuestion]?.options.length) {
      handleAnswer(numeric - 1);
      return;
    }
    if (key === "ArrowLeft") handlePrev();
    if (key === "ArrowRight" && answers[currentQuestion] !== undefined) handleNext();
  }, questions.length > 0);

  const calculateScore = () => {
    const correct = questions.reduce((acc, q, i) => {
      return acc + (answers[i] === q.correct ? 1 : 0);
    }, 0);
    return Math.round((correct / questions.length) * 100);
  };

  if (showResults) {
    const score = calculateScore();
    const passed = score >= 70;

    return (
      <div className="text-center py-8">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", bounce: 0.5 }}
          className={`inline-flex items-center justify-center w-24 h-24 rounded-full mb-4 ${
            passed ? "bg-success/10" : "bg-destructive/10"
          }`}
        >
          <span className="text-4xl font-bold">{score}%</span>
        </motion.div>
        
        <h3 className="text-xl font-semibold mb-2">
          {passed ? "🎉 Parabéns!" : "😕 Quase lá!"}
        </h3>
        <p className="text-muted-foreground mb-6">
          {passed 
            ? `Você acertou ${answers.filter((a, i) => a === questions[i].correct).length} de ${questions.length} questões!`
            : "Você precisa de 70% para passar. Tente novamente!"}
        </p>
        
         <Button size="xl" 
           onClick={() => onComplete(score)} 
           disabled={!passed}
            className="w-full font-semibold uppercase tracking-wider text-xs gap-3 shadow-lg rounded-xl"
         >
           <CheckCircle2 className="h-5 w-5" />
           {passed ? "Enviar avaliação" : "Repetir avaliação"}
         </Button>
      </div>
    );
  }

  const question = questions[currentQuestion];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground" aria-live="polite">
          Questão {currentQuestion + 1} de {questions.length}
        </span>
        <Progress
            aria-label="Questões respondidas no módulo" value={(currentQuestion / questions.length) * 100} className="w-32 h-2" />
      </div>

      <h3 className="text-lg font-medium">{question.question}</h3>

      <RadioGroup
        value={answers[currentQuestion]?.toString()}
        onValueChange={(value) => handleAnswer(parseInt(value))}
        className="space-y-3"
      >
        {question.options.map((option, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Label
              htmlFor={`option-${index}`}
              className={`flex items-center gap-3 p-4 rounded-lg border cursor-pointer transition-all ${
                answers[currentQuestion] === index
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <RadioGroupItem value={index.toString()} id={`option-${index}`} />
              <span>{option}</span>
            </Label>
          </motion.div>
        ))}
      </RadioGroup>

      <div className="flex justify-between pt-8 gap-4">
        <Button size="lg"
          variant="outline"
           className="px-6 font-bold tracking-tight rounded-xl border-2"
          onClick={handlePrev}
          disabled={currentQuestion === 0}
        >
          <ChevronLeft className="h-4 w-4 mr-2" />
          Anterior
        </Button>
        <Button size="lg"
           className="flex-1 font-semibold tracking-wider uppercase text-xs shadow-lg shadow-glow-primary rounded-xl"
          onClick={handleNext}
          disabled={answers[currentQuestion] === undefined}
        >
          {currentQuestion === questions.length - 1 ? "Enviar avaliação" : "Próxima pergunta"}
          <ChevronRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </div>
  );
}

function FlashcardsContent({ 
  cards,
  onComplete,
  initialPosition = 0,
  initialReviewed,
  onProgress,
}: { 
  cards: FlashCard[];
  onComplete: () => void;
  initialPosition?: number;
  initialReviewed?: number[];
  onProgress?: (snapshot: ProgressSnapshot) => void;
}) {
  const [currentCard, setCurrentCard] = useState(initialPosition);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewed, setReviewed] = useState<Set<number>>(new Set(initialReviewed ?? []));

  const handleNext = () => {
    const nextReviewed = new Set([...reviewed, currentCard]);
    setReviewed(nextReviewed);
    setIsFlipped(false);

    const next = currentCard < cards.length - 1 ? currentCard + 1 : currentCard;
    setCurrentCard(next);
    onProgress?.({ position: next, checked: [...nextReviewed] });
  };

  const handlePrev = () => {
    setIsFlipped(false);
    const next = Math.max(0, currentCard - 1);
    setCurrentCard(next);
    onProgress?.({ position: next, checked: [...reviewed] });
  };

  // Teclado: espaço/Enter gira o card, setas navegam.
  useContentShortcuts((key) => {
    if (key === " " || key === "Enter") {
      setIsFlipped((flipped) => !flipped);
      return;
    }
    if (key === "ArrowLeft" && currentCard > 0) handlePrev();
    if (key === "ArrowRight" && currentCard < cards.length - 1) handleNext();
  }, cards.length > 0);

  const allReviewed = reviewed.size === cards.length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">
          Card {currentCard + 1} de {cards.length}
        </span>
        <Progress
            aria-label="Cartas revisadas do módulo" value={(reviewed.size / cards.length) * 100} className="w-32 h-2" />
      </div>

      <div 
        role="button"
        tabIndex={0}
        aria-pressed={isFlipped}
        aria-label={`Flashcard ${currentCard + 1} de ${cards.length}. Pressione espaço para girar.`}
        className="relative h-80 cursor-pointer perspective-2000 group rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        onClick={() => setIsFlipped(!isFlipped)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setIsFlipped((flipped) => !flipped);
          }
        }}
      >
        <motion.div
          className="absolute inset-0 rounded-3xl border-2 border-primary/20 bg-gradient-to-br from-card via-card to-primary/5 p-8 flex flex-col items-center justify-center text-center shadow-lg backface-hidden preserve-3d"
          animate={{ 
            rotateY: isFlipped ? 180 : 0,
            z: isFlipped ? 0 : 50
          }}
          transition={{ 
            duration: 0.7,
            type: "spring",
            stiffness: 200,
            damping: 20
          }}
          style={{ backfaceVisibility: "hidden" }}
        >
          <div className="absolute top-6 left-6 flex items-center gap-2 opacity-50">
             <Layers className="h-4 w-4 text-primary" />
             <span className="text-caption font-semibold uppercase tracking-wider">Flashcard</span>          </div>
          <div className="space-y-6 translate-z-20">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold uppercase tracking-wider border border-primary/20">
              Pergunta
            </div>
            <h4 className="text-3xl font-bold leading-tight text-foreground tracking-tight">{cards[currentCard].front}</h4>
            <div className="flex flex-col items-center gap-2 mt-8 animate-bounce">
              <span className="text-caption text-muted-foreground font-bold uppercase tracking-wider">Toque para girar</span>
              <ChevronRight className="h-4 w-4 rotate-90 text-primary" />
            </div>
          </div>
        </motion.div>

        <motion.div
          className="absolute inset-0 rounded-3xl border-2 border-success/40 bg-gradient-to-br from-success/10 via-background to-success/10 p-8 flex flex-col items-center justify-center text-center shadow-lg preserve-3d"
          initial={{ rotateY: 180 }}
          animate={{ 
            rotateY: isFlipped ? 0 : -180,
            z: isFlipped ? 50 : 0
          }}
          transition={{ 
            duration: 0.7,
            type: "spring",
            stiffness: 200,
            damping: 20
          }}
          style={{ backfaceVisibility: "hidden" }}
        >
          <div className="absolute top-6 right-6">
             <CheckCircle2 className="h-8 w-8 text-success/40" />
          </div>
          <div className="space-y-6 translate-z-20">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-success/10 text-success text-xs font-semibold uppercase tracking-wider border border-success/40">
              Resposta
            </div>
            <p className="text-3xl font-bold leading-tight text-foreground tracking-tight">{cards[currentCard].back}</p>
          </div>
        </motion.div>
      </div>

      <div className="flex justify-between pt-4">
        <Button variant="outline" onClick={handlePrev} disabled={currentCard === 0}>
          <ChevronLeft className="h-4 w-4 mr-2" />
          Anterior
        </Button>
        
         {allReviewed ? (
           <Button size="lg" 
             onClick={() => onComplete()} 
              className="flex-1 font-semibold tracking-wider uppercase text-xs shadow-lg shadow-glow-primary rounded-xl gap-2"
           >
             <CheckCircle2 className="h-4 w-4" />
             Avaliação concluída
           </Button>
         ) : (
          <Button onClick={handleNext} disabled={currentCard === cards.length - 1}>
            Próximo
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        )}
      </div>
    </div>
  );
}

function ChecklistContent({ 
  items: initialItems,
  onComplete,
  initialChecked,
  onProgress,
}: { 
  items: ChecklistItem[];
  onComplete: () => void;
  initialChecked?: number[];
  onProgress?: (snapshot: ProgressSnapshot) => void;
}) {
  const [items, setItems] = useState(() =>
    initialItems.map((item, index) => ({ ...item, checked: initialChecked?.includes(index) ?? false })),
  );

  const toggleItem = (index: number) => {
    const newItems = items.map((item, i) => (i === index ? { ...item, checked: !item.checked } : item));
    setItems(newItems);
    onProgress?.({
      position: index,
      checked: newItems.map((item, i) => (item.checked ? i : -1)).filter((i) => i >= 0),
    });
  };

  const allChecked = items.every(i => i.checked);

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground">
        Complete todas as tarefas para avançar:
      </p>

      <div className="space-y-3">
        {items.map((item, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Label
              htmlFor={`checklist-item-${index}`}
              className={`flex items-center gap-3 p-4 rounded-lg border cursor-pointer transition-all ${
                item.checked
                  ? "border-success/40 bg-success/10"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <Checkbox
                id={`checklist-item-${index}`}
                checked={item.checked}
                onCheckedChange={() => toggleItem(index)}
              />
              <span className={item.checked ? "line-through text-muted-foreground" : ""}>
                {item.text}
              </span>
            </Label>
          </motion.div>
        ))}
      </div>

       <Button size="xl" 
         onClick={() => onComplete()} 
         disabled={!allChecked}
          className="w-full font-semibold uppercase tracking-wider text-xs gap-3 shadow-lg shadow-glow-success rounded-xl"
       >
         <CheckCircle2 className="h-5 w-5" />
         Validar checklist
       </Button>
    </div>
  );
}

export default function ModuleViewer({ module, onComplete, onClose, nextModuleTitle, onNext }: ModuleViewerProps) {
  const { user } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const content = module.content as Record<string, unknown>;
  const contentType = module.content_type as ResumableContentType;

  /** Estado salvo lido uma única vez na montagem (sincronia com o storage local). */
  const [savedResume] = useState<ResumeState | null>(() => loadResume(user?.id, module.id));
  const [resumeApplied, setResumeApplied] = useState(false);
  const [resumeDismissed, setResumeDismissed] = useState(false);

  const totalItems = useMemo(() => {
    if (contentType === "quiz") return ((content.questions as QuizQuestion[]) || []).length;
    if (contentType === "flashcard") return ((content.cards as FlashCard[]) || []).length;
    if (contentType === "checklist") return ((content.items as ChecklistItem[]) || []).length;
    return 0;
  }, [content, contentType]);

  const showResumeBanner = Boolean(savedResume) && !resumeApplied && !resumeDismissed && totalItems > 0;
  const startPosition = resumeApplied ? safeResumePosition(savedResume, totalItems) : 0;
  const startAnswers = resumeApplied ? savedResume?.answers : undefined;
  const startChecked = resumeApplied ? savedResume?.checked : undefined;

  const handleProgress = useCallback(
    (snapshot: ProgressSnapshot) => {
      saveResume(user?.id, {
        moduleId: module.id,
        contentType,
        position: snapshot.position,
        answers: snapshot.answers,
        checked: snapshot.checked,
        updatedAt: Date.now(),
      });
    },
    [contentType, module.id, user?.id],
  );

  /** Conclusão limpa a retomada — o módulo deixa de estar "em andamento". */
  /**
   * Tela final depois de concluir. Antes o viewer sumia mudo e a lista da
   * trilha reaparecia sem destaque; agora o colaborador ve que concluiu e
   * tem o proximo passo na mao.
   */
  const [done, setDone] = useState<{ score?: number } | null>(null);
  /** Respostas marcadas no quiz (inclui as da retomada): alimentam a guarda de saida. */
  const [answeredCount, setAnsweredCount] = useState(0);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const doneHeadingRef = useRef<HTMLHeadingElement>(null);
  const exitTriggerRef = useRef<HTMLElement | null>(null);

  const handleComplete = useCallback(
    (score?: number) => {
      clearResume(user?.id, module.id);
      setDone({ score });
      onComplete(score);
    },
    [module.id, onComplete, user?.id],
  );

  /**
   * Quiz com resposta marcada e ainda sem enviar: sair pelo X/ESC perderia o
   * rascunho sem avisar. Conteudos com retomada ja salva nao perguntam,
   * porque "Sair e retomar depois" e justamente o que o app promete.
   */
  const pedeConfirmacao = Boolean(
    contentType === "quiz" && answeredCount > 0 && !savedResume && !done,
  );

  const sair = useCallback(() => {
    if (pedeConfirmacao) {
      exitTriggerRef.current = document.activeElement as HTMLElement | null;
      setConfirmarSaida(true);
      return;
    }
    onClose();
  }, [onClose, pedeConfirmacao]);

  // Acessibilidade: foco inicial, ESC para sair e armadilha de foco no diálogo.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        sair();
        return;
      }
      if (event.key !== "Tab") return;

      const focusables = containerRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, [sair]);

  useEffect(() => {
    if (done) doneHeadingRef.current?.focus();
  }, [done]);

  const renderContent = () => {
    switch (module.content_type) {
      case "video":
        return (
          <div className="space-y-4">
            <VideoContent videoUrl={module.video_url || ""} />
             <Button size="xl" 
               onClick={() => handleComplete()} 
                className="w-full font-semibold uppercase tracking-wider text-xs gap-3 shadow-lg shadow-glow-success rounded-xl"
             >
               <CheckCircle2 className="h-5 w-5" />
               Validar visualização
             </Button>
          </div>
        );

      case "text":
        return (
          <div className="space-y-4">
            <div className="max-h-96 overflow-y-auto p-4 rounded-lg bg-muted/50">
              <TextContent content={content as { text?: string; html?: string }} />
            </div>
             <Button size="xl" 
               onClick={() => handleComplete()} 
                className="w-full font-semibold uppercase tracking-wider text-xs gap-3 shadow-lg shadow-glow-success rounded-xl"
             >
               <CheckCircle2 className="h-5 w-5" />
               Confirmar leitura
             </Button>
          </div>
        );

      case "quiz":
        return (
          <QuizContent 
            questions={(content.questions as QuizQuestion[]) || []} 
            onComplete={handleComplete}
            initialPosition={startPosition}
            initialAnswers={startAnswers}
            onProgress={handleProgress}
            onAnswersChange={setAnsweredCount}
          />
        );

      case "flashcard":
        return (
          <FlashcardsContent 
            cards={(content.cards as FlashCard[]) || []} 
            onComplete={() => handleComplete()}
            initialPosition={startPosition}
            initialReviewed={startChecked}
            onProgress={handleProgress}
          />
        );

      case "checklist":
        return (
          <ChecklistContent 
            items={(content.items as ChecklistItem[]) || []} 
            onComplete={() => handleComplete()}
            initialChecked={startChecked}
            onProgress={handleProgress}
          />
        );

      default:
        return (
          <div className="text-center py-8">
            <p className="text-muted-foreground">Tipo de conteúdo não suportado</p>
            <Button onClick={() => handleComplete()} className="mt-4">
              Pular módulo
            </Button>
          </div>
        );
    }
  };

   return (
     <motion.div
       initial={{ opacity: 0 }}
       animate={{ opacity: 1 }}
       exit={{ opacity: 0 }}
       ref={containerRef}
       role="dialog"
       aria-modal="true"
       aria-labelledby="module-viewer-title"
       data-no-swipe-back
       // z-40: o visualizador fica acima do conteudo e do menu, mas abaixo dos
       // overlays (z-50) — sem isso a confirmacao "Sair e retomar depois?" abria atras.
       className="fixed inset-0 z-40 bg-background/98 backdrop-blur-xl overflow-y-auto"
     >
       <div className="container max-w-4xl mx-auto px-4 py-8 md:py-12">
         {/* Top Navigation */}
         <div className="flex items-center justify-between mb-8">
           <div className="flex items-center gap-4">
             <div className="p-3 rounded-2xl bg-primary/10 text-primary">
               <Layers className="h-6 w-6" />
             </div>
             <div>
               <div className="flex items-center gap-2 mb-1">
                 <span className="text-caption font-semibold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-sm">
                   Módulo em curso
                 </span>
               </div>
               <h2 id="module-viewer-title" className="text-2xl font-bold tracking-tight">{module.title}</h2>
             </div>
           </div>
           
           <TooltipProvider>
           <Tooltip>
             <TooltipTrigger asChild>
               <Button size="lg"
                 ref={closeButtonRef}
                 variant="ghost"
                 onClick={sair}
                 aria-label="Fechar módulo e voltar à trilha"
                 aria-keyshortcuts="Escape"
                  className="gap-2 rounded-full px-3 sm:px-4 hover:bg-destructive/10 hover:text-destructive transition-colors"
               >
                 <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                 <span className="text-xs font-bold uppercase tracking-wider hidden sm:inline">
                   Voltar à trilha
                 </span>
                 <X className="h-4 w-4 opacity-40 hidden sm:block" aria-hidden="true" />
               </Button>
             </TooltipTrigger>
             <TooltipContent>Fechar módulo (Esc)</TooltipContent>
           </Tooltip>
           </TooltipProvider>
         </div>

         {showResumeBanner && savedResume && (
           <div
             role="status"
             className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-4"
           >
             <p className="text-sm font-semibold text-foreground">
               {describeResume(savedResume, totalItems)}
             </p>
             <div className="flex gap-2">
               <Button size="sm" onClick={() => setResumeApplied(true)}>
                 Retomar
               </Button>
               <Button
                 size="sm"
                 variant="ghost"
                 onClick={() => {
                   clearResume(user?.id, module.id);
                   setResumeDismissed(true);
                 }}
               >
                 Começar do início
               </Button>
             </div>
           </div>
         )}

         {done && (
           <div
             role="status"
             className="mb-8 rounded-2xl border border-success/40 bg-success/10 p-6 md:p-8 text-center"
           >
             <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
               <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
             </div>
             <h3
               ref={doneHeadingRef}
               tabIndex={-1}
               className="text-2xl font-bold tracking-tight outline-none"
             >
               Módulo concluído
             </h3>
             <p className="mt-2 text-sm font-semibold text-muted-foreground">
               +{module.xp_reward} XP
               {typeof done.score === "number" ? ` · nota ${done.score}%` : ""}
               {" "}na trilha. Seu progresso foi salvo.
             </p>
             <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
               {nextModuleTitle && onNext && (
                 <Button size="lg" onClick={onNext} className="gap-2">
                   Próximo: {nextModuleTitle}
                   <ArrowRight className="h-4 w-4" aria-hidden="true" />
                 </Button>
               )}
               <Button size="lg" variant="outline" onClick={onClose} className="gap-2">
                 Voltar à trilha
               </Button>
             </div>
           </div>
         )}

         <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
           {/* Main Content Area */}
           <div className="lg:col-span-8 space-y-6">
             <Card className="border-none bg-card/50 shadow-lg shadow-glow-primary ring-1 ring-white/10 overflow-hidden">
               <CardContent className="p-0">
                 {/* A chave força a remontagem ao aplicar a retomada,
                     garantindo que os estados iniciais sejam reaplicados. */}
                 <div className="p-6 md:p-8" key={resumeApplied ? "resumed" : "fresh"} hidden={Boolean(done)}>
                   {renderContent()}
                 </div>
               </CardContent>
             </Card>

             {module.description && (
               <div className="p-6 rounded-2xl bg-muted/30 border border-border/50">
                 <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-2">Sobre este módulo</h4>
                 <p className="text-muted-foreground leading-relaxed">{module.description}</p>
               </div>
             )}
           </div>

           {/* Sidebar Info */}
           <div className="lg:col-span-4 space-y-6">
             <Card className="bg-gradient-to-br from-primary/10 via-background to-background border-primary/20">
               <CardHeader className="pb-4">
                 <CardTitle className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
                   <Trophy className="h-4 w-4 text-primary" />
                   Recompensas
                 </CardTitle>
               </CardHeader>
               <CardContent className="space-y-4">
                 <div className="flex items-center justify-between p-4 rounded-xl bg-background/50 border border-primary/10">
                   <div className="flex items-center gap-3">
                     <div className="w-10 h-10 rounded-full bg-warning/10 flex items-center justify-center">
                       <Star className="h-5 w-5 text-warning-strong fill-warning" />
                     </div>
                     <span className="text-sm font-bold">XP bônus</span>
                   </div>
                   <span className="text-xl font-bold text-warning-strong">+{module.xp_reward}</span>
                 </div>

                 <div className="flex items-center justify-between p-4 rounded-xl bg-background/50 border border-primary/10">
                   <div className="flex items-center gap-3">
                     <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                       <Clock className="h-5 w-5 text-primary" />
                     </div>
                     <span className="text-sm font-bold">Duração</span>
                   </div>
                   <span className="text-lg font-bold">{module.duration_minutes} min</span>
                 </div>
               </CardContent>
             </Card>

             <div className="rounded-2xl bg-success/10 border border-success/40 p-6">
               <div className="flex items-center gap-3 mb-4">
                 <div className="w-8 h-8 rounded-full bg-success/10 text-success flex items-center justify-center">
                   <CheckCircle2 className="h-5 w-5" />
                 </div>
                 <span className="font-bold text-success">Foco total</span>
               </div>
               <p className="text-xs text-success/80 leading-relaxed font-medium">
                 Você está no modo de aprendizagem profunda. Complete as atividades para validar seu progresso na trilha.
               </p>
             </div>
           </div>
         </div>
       </div>

       <AlertDialog
         open={confirmarSaida}
         onOpenChange={(open) => {
           setConfirmarSaida(open);
           if (!open) exitTriggerRef.current?.focus?.();
         }}
       >
         <AlertDialogContent>
           <AlertDialogHeader>
             <AlertDialogTitle>Sair e retomar depois?</AlertDialogTitle>
             <AlertDialogDescription>
               Suas respostas já marcadas ficam guardadas neste dispositivo e o
               módulo continua disponível na trilha para você terminar quando quiser.
             </AlertDialogDescription>
           </AlertDialogHeader>
           <AlertDialogFooter>
             <AlertDialogCancel>Continuar aqui</AlertDialogCancel>
             <AlertDialogAction onClick={onClose}>Sair e retomar depois</AlertDialogAction>
           </AlertDialogFooter>
         </AlertDialogContent>
       </AlertDialog>
     </motion.div>
   );
}

/** Exposto para teste: a validação não tem outro acesso. */
export const __testing = { idDoYoutube };
