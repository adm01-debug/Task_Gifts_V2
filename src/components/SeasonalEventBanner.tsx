import { motion } from "framer-motion";
import { differenceInDays, differenceInHours } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Clock, Gift, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useActiveSeasonalEvents } from "@/hooks/useSeasonalEvents";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { aoPressionarTecla } from "@/lib/teclado";

export function SeasonalEventBanner() {
  const { events, isLoading } = useActiveSeasonalEvents();
  const navigate = useNavigate();

  if (isLoading || events.length === 0) return null;

  const event = events[0]; // Show first active event
  const endsAt = new Date(event.ends_at);
  const now = new Date();
  const daysRemaining = differenceInDays(endsAt, now);
  const hoursRemaining = differenceInHours(endsAt, now) % 24;

  const timeText = daysRemaining > 0 
    ? `${daysRemaining}d ${hoursRemaining}h restantes`
    : `${hoursRemaining}h restantes`;

   return (
     <motion.div
       initial={{ opacity: 0, scale: 0.95 }}
       animate={{ opacity: 1, scale: 1 }}
       whileHover={{ scale: 1.01 }}
       className="w-full perspective-1000"
     >
       <Card
         className="overflow-hidden cursor-pointer group relative border border-border shadow-sm bg-card rounded-lg"
         role="button"
         tabIndex={0}
         aria-label={`Abrir evento: ${event.title}`}
         onClick={() => navigate(`/eventos/${event.id}`)}
         onKeyDown={aoPressionarTecla(() => navigate(`/eventos/${event.id}`))}
       >
         {/* Matiz do evento: 15% basta para nao competir com o texto */}
         <div
           className="absolute inset-0 pointer-events-none opacity-15"
           style={{
             background: `radial-gradient(circle at 20% 50%, ${event.banner_color}, transparent 70%)`,
           }}
         />
         <div
           className="absolute top-0 left-0 right-0 h-1"
           style={{ background: `linear-gradient(90deg, transparent, ${event.banner_color}, transparent)` }}
         />
         
         <CardContent className="p-6 relative z-20">
           <div className="flex items-center gap-6">
             {/* Icon with Glowing Orbit */}
             <div className="shrink-0 text-2xl" aria-hidden="true">
               {event.icon}
             </div>
 
             {/* Content */}
             <div className="flex-1 min-w-0 space-y-2">
               <div className="flex flex-wrap items-center gap-2">
                 <h3 className="min-w-0 truncate text-lg font-semibold group-hover:text-primary transition-colors">
                   {event.title}
                 </h3>
                 <span
                   className="shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-caption font-semibold"
                   style={{
                     backgroundColor: `color-mix(in srgb, ${event.banner_color} 18%, transparent)`,
                     color: 'hsl(var(--foreground))',
                     border: `1px solid ${event.banner_color}`,
                   }}
                 >
                   {event.xp_multiplier}x XP
                 </span>
               </div>
               <p className="text-sm text-muted-foreground line-clamp-2">
                 <span className="font-semibold text-foreground">Evento ativo: </span>
                 {event.description}
               </p>
               <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2">
                 <div className="flex items-center gap-2 rounded-md px-2.5 py-1 text-caption font-semibold bg-muted text-foreground border border-border">
                   <Clock className="h-4 w-4 shrink-0" />
                   <span className="whitespace-nowrap">{timeText}</span>
                 </div>
                 <div className="flex items-center gap-2 text-caption font-semibold text-muted-foreground">
                   <Gift className="h-4 w-4 shrink-0" />
                   <span>Drops lendarios detectados</span>
                 </div>
               </div>
             </div>
 
             {/* Action Visual */}
             <div className="hidden shrink-0 items-center gap-1 text-primary transition-transform group-hover:translate-x-1 sm:flex">
               <ChevronRight className="h-6 w-6" strokeWidth={3} />
               <span className="text-caption font-semibold uppercase tracking-wide">Ver</span>
             </div>
           </div>
         </CardContent>
       </Card>
     </motion.div>
   );
}
