import { useState } from "react";
import { MessageCircle, Inbox, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFeedback360 } from "@/hooks/useFeedback360";
import { useRBAC } from "@/hooks/useRBAC";
import { Badge } from "@/components/ui/badge";
import { PageShell } from "@/components/navigation";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
import { EmptyState } from "@/components/ui/states";
import { Skeleton } from "@/components/ui/skeleton";
import { FeedbackRequestForm } from "@/components/feedback/FeedbackRequestForm";
import { FeedbackSummaryCard } from "@/components/feedback/FeedbackSummaryCard";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import type { FeedbackCycle, FeedbackRequest } from "@/services/feedbackService";
import { ErrorState } from "@/components/ui/error-state";

const SITUACAO_DO_CICLO: Record<FeedbackCycle["status"], string> = {
  draft: "Rascunho",
  active: "Em andamento",
  review: "Em revisão",
  completed: "Concluído",
};

export default function Feedback() {
  const { cycles, pendingRequests, isLoading, isError, refetch, submitFeedback, isSubmitting } = useFeedback360();
  const { isAdmin, isManager } = useRBAC();
  const canManageRequests = isAdmin || isManager;
  const seoData = useSEO();
  const [activeRequest, setActiveRequest] = useState<FeedbackRequest | null>(null);
  const [isRequestFormOpen, setIsRequestFormOpen] = useState(false);
  const [strengths, setStrengths] = useState("");
  const [improvements, setImprovements] = useState("");
  const [overallRating, setOverallRating] = useState<"1" | "2" | "3" | "4" | "5">("5");
  const [isAnonymous, setIsAnonymous] = useState(false);

  const openRespond = (req: FeedbackRequest) => {
    setActiveRequest(req);
    setStrengths("");
    setImprovements("");
    setOverallRating("5");
    setIsAnonymous(false);
  };

  const handleSubmit = () => {
    if (!activeRequest) return;
    submitFeedback(
      {
        requestId: activeRequest.id,
        answers: {},
        strengths,
        improvements,
        overallRating: Number(overallRating),
        isAnonymous,
      },
      {
        onSuccess: () => setActiveRequest(null),
      }
    );
  };

   if (isLoading) {
     return (
       <PageShell margemPropria title="Feedback 360°">
         <div className="container mx-auto px-4 py-8 space-y-4">
           {[0, 1, 2].map((i) => (
             <Skeleton key={i} className="h-28 w-full" />
           ))}
         </div>
       </PageShell>
     );
   }

   if (isError) {
     return (
       <PageShell margemPropria title="Feedback 360°">
         <div className="container mx-auto px-4 py-8">
           <ErrorState
             title="Não foi possível carregar o Feedback 360°"
             description="Verifique a conexão e tente de novo."
             onRetry={() => void refetch()}
           />
         </div>
       </PageShell>
     );
   }

  return (
    <PageShell margemPropria title="Feedback 360°" icon={<MessageCircle className="h-6 w-6" />}>
      <div className="bg-background">
        <SEOHead {...seoData} />
        <div className="mb-2 flex shrink-0 items-center gap-2 px-4 pt-4 md:px-6">
          {canManageRequests && (
            <Button
              size="sm"
              onClick={() => setIsRequestFormOpen(true)}
            >
              <UserPlus className="h-4 w-4 mr-2" />
              Solicitar feedback
            </Button>
          )}
        </div>

      <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Ciclos ativos</CardTitle>
          </CardHeader>
          <CardContent>
            {cycles.length === 0 ? (
              <EmptyState 
                icon={Inbox}
                title="Nenhum ciclo ativo"
                description="Não há ciclos de feedback ativos no momento"
              />
            ) : (
              <div className="space-y-3">
                {cycles.map((cycle: FeedbackCycle) => (
                  <div key={cycle.id} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium">{cycle.name}</h3>
                      <Badge variant="secondary">{SITUACAO_DO_CICLO[cycle.status]}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 break-words">{cycle.description}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Feedbacks Pendentes ({pendingRequests.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {pendingRequests.length === 0 ? (
              <EmptyState 
                icon={MessageCircle}
                title="Nenhum feedback pendente"
                description="Você não possui feedbacks para responder"
              />
            ) : (
              <div className="space-y-2">
                {pendingRequests.map((req: FeedbackRequest) => (
                  <div key={req.id} className="p-3 border rounded-lg flex justify-between items-center gap-3">
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        Feedback para {req.to_user?.display_name || "colaborador"}
                      </p>
                      {req.cycle?.name && (
                        <p className="text-sm text-muted-foreground truncate">{req.cycle.name}</p>
                      )}
                    </div>
                    <Button size="sm" onClick={() => openRespond(req)}>
                      Responder
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <FeedbackSummaryCard />
      </div>

      <Dialog open={!!activeRequest} onOpenChange={(open) => !open && setActiveRequest(null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Responder feedback</DialogTitle>
            <DialogDescription>
              {activeRequest?.to_user?.display_name || "Colaborador"} — {activeRequest?.cycle?.name || "Ciclo 360°"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="text-sm font-medium leading-none">Pontuação geral</span>
              <RadioGroup value={overallRating} onValueChange={(v) => setOverallRating(v as "1" | "2" | "3" | "4" | "5")} className="flex gap-2">
                {["1", "2", "3", "4", "5"].map((v) => (
                  <div key={v} className="flex items-center gap-1">
                    <RadioGroupItem value={v} id={`rating-${v}`} />
                    <Label htmlFor={`rating-${v}`} className="cursor-pointer">{v}★</Label>
                  </div>
                ))}
              </RadioGroup>
            </div>
            <div className="space-y-2">
              <Label htmlFor="strengths">Pontos fortes</Label>
              <Textarea
                id="strengths"
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
                placeholder="O que essa pessoa faz bem?"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="improvements">Pontos a melhorar</Label>
              <Textarea
                id="improvements"
                value={improvements}
                onChange={(e) => setImprovements(e.target.value)}
                placeholder="O que essa pessoa pode desenvolver?"
                rows={3}
              />
            </div>
            <div className="flex items-center gap-3">
              <Switch id="anonymous" checked={isAnonymous} onCheckedChange={setIsAnonymous} />
              <Label htmlFor="anonymous" className="cursor-pointer">Enviar anonimamente</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActiveRequest(null)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={isSubmitting}>
              {isSubmitting ? "Enviando…" : "Enviar Feedback"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FeedbackRequestForm
        open={isRequestFormOpen}
        onOpenChange={setIsRequestFormOpen}
        cycles={cycles}
      />
    </div>
  </PageShell>
  );
}
