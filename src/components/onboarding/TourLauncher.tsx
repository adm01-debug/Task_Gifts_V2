import { memo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HelpCircle, Play, Check, RotateCcw, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOnboardingTour } from "@/contexts/OnboardingTourContext";
import { cn } from "@/lib/utils";

interface TourLauncherProps {
  className?: string;
  variant?: "floating" | "inline" | "minimal";
}

/**
 * TourLauncher - Button/menu to start available tours
 */
export const TourLauncher = memo(function TourLauncher({
  className,
  variant = "floating",
}: TourLauncherProps) {
  const { availableTours, completedTours, startTour, resetTourProgress, isActive, passoDeRetomada } = useOnboardingTour();
  const [isOpen, setIsOpen] = useState(false);

  const incompleteTours = availableTours.filter((t) => !completedTours.includes(t.id));
  const hasIncompleteTours = incompleteTours.length > 0;
  // Etapa 161: o primeiro tour pulado no meio vira "Retomar tour (4/7)".
  const primeiroRetomavel = incompleteTours.find((t) => passoDeRetomada(t.id) > 0);
  const passoInicial = primeiroRetomavel ? passoDeRetomada(primeiroRetomavel.id) : 0;

  if (availableTours.length === 0 || isActive) return null;

  if (variant === "minimal") {
    return (
      <Button
        data-tour-launcher
        variant="ghost"
        size="sm"
        className={cn("gap-2", className)}
        onClick={() => {
          const alvo = primeiroRetomavel ?? incompleteTours[0];
          if (alvo) startTour(alvo.id);
        }}
        disabled={!hasIncompleteTours}
      >
        <HelpCircle className="h-4 w-4" />
        {primeiroRetomavel
          ? `Retomar tour (${passoInicial + 1}/${primeiroRetomavel.steps.length})`
          : "Iniciar tour"}
      </Button>
    );
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        {variant === "floating" ? (
          <motion.button
            data-tour-launcher
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            aria-label={hasIncompleteTours ? `Ajuda e tours (${incompleteTours.length} pendentes)` : "Ajuda e tours"}
            className={cn(
              // Deixa de flutuar sobre o conteudo: fica ancorado no rodape da area,
              // sem cobrir botoes e cards das telas.
              "relative w-11 h-11 rounded-full",
              "bg-primary text-primary-foreground shadow-sm",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              "flex items-center justify-center",
              "hover:shadow-md transition-shadow",
              className
            )}
          >
            <HelpCircle className="h-6 w-6" />
            {hasIncompleteTours && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground text-xs font-bold rounded-full flex items-center justify-center">
                {incompleteTours.length}
              </span>
            )}
          </motion.button>
        ) : (
          <Button data-tour-launcher variant="outline" size="sm" className={cn("gap-2", className)}>
            <HelpCircle className="h-4 w-4" />
            Tours disponíveis
            {hasIncompleteTours && (
              <Badge variant="secondary" className="ml-1">
                {incompleteTours.length}
              </Badge>
            )}
          </Button>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="flex items-center justify-between">
          Tours Guiados
          {completedTours.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-xs"
              onClick={() => resetTourProgress()}
            >
              <RotateCcw className="h-3 w-3 mr-1" />
              Resetar
            </Button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <AnimatePresence>
          {availableTours.map((tour, index) => {
            const isCompleted = completedTours.includes(tour.id);
            const passoDeRetomadaDoTour = passoDeRetomada(tour.id);
            
            return (
              <motion.div
                key={tour.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <DropdownMenuItem
                  onClick={() => {
                    startTour(tour.id);
                    setIsOpen(false);
                  }}
                  className="flex items-start gap-3 p-3 cursor-pointer"
                >
                  <div
                    className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                      isCompleted
                        ? "bg-success/10 text-success"
                        : "bg-primary/10 text-primary"
                    )}
                  >
                    {isCompleted ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm truncate">{tour.name}</span>
                      {isCompleted && (
                        <Badge variant="secondary" className="text-caption px-1.5">
                          Concluído
                        </Badge>
                      )}
                      {!isCompleted && passoDeRetomadaDoTour > 0 && (
                        <Badge variant="secondary" className="text-caption px-1.5">
                          Retomar ({passoDeRetomadaDoTour + 1}/{tour.steps.length})
                        </Badge>
                      )}
                    </div>
                    {tour.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                        {tour.description}
                      </p>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {tour.steps.length} passos
                    </span>
                  </div>

                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </DropdownMenuItem>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {availableTours.length === 0 && (
          <div className="p-4 text-center text-muted-foreground text-sm">
            Nenhum tour disponível
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
