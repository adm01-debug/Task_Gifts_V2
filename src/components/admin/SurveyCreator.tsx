import { useState } from "react";
import { motion } from "framer-motion";
import {
  BarChart3,
  Plus,
  Trash2,
  Save,
  X,
  Play,
  Pause,
  Eye,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { usePulseSurveys } from "@/hooks/usePulseSurveys";
import { useFormTelemetry } from "@/hooks/useFormTelemetry";
import { META_SUS, PERGUNTAS_SUS, rotuloSUS, susMedio } from "@/lib/sus";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import {
  SurveyQuestion,
  PulseSurvey,
  SurveyAnalytics,
} from "@/services/pulseSurveysService";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useDirtyDialog } from "@/hooks/useUnsavedChanges";
import { EmptyState } from "@/components/ui/empty-state";

export function SurveyCreator() {
  const {
    activeSurveys: surveys,
    isLoading,
    createSurvey,
    closeSurvey,
    reopenSurvey,
    deleteSurvey,
    getSurveyAnalytics,
  } = usePulseSurveys();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [excluirPesquisa, setExcluirPesquisa] = useState<PulseSurvey | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analyticsSurvey, setAnalyticsSurvey] = useState<PulseSurvey | null>(
    null,
  );
  const [analytics, setAnalytics] = useState<SurveyAnalytics | null>(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    is_anonymous: true,
    starts_at: "",
    ends_at: "",
  });
  // Etapa 187: a pesquisa de SUS segue o formato fixo das 10 afirmações.
  const [modoSus, setModoSus] = useState(false);

  const rascunhoSujo =
    formData.title.trim() !== "" || formData.description.trim() !== "";
  const telemetria = useFormTelemetry("survey_creator", { dirty: rascunhoSujo });
  const fecharSemCriar = () => {
    setIsDialogOpen(false);
    setFormData({
      title: "",
      description: "",
      is_anonymous: true,
      starts_at: "",
      ends_at: "",
    });
  };
  const { onOpenChange: aoFecharDialogo, confirmDialog: avisoDescartar } =
    useDirtyDialog(rascunhoSujo, {
      close: fecharSemCriar,
      title: "Descartar a pesquisa?",
      description: "O título e a descrição que você escreveu serão perdidos.",
      confirmText: "Descartar",
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    telemetria.iniciar("title");

    if (!formData.title.trim()) {
      telemetria.falhou("title");
      toast.error("Título é obrigatório");
      return;
    }

    if (!formData.ends_at) {
      telemetria.falhou("ends_at");
      toast.error("Data de término é obrigatória");
      return;
    }

    setIsSubmitting(true);

    try {
      // Etapa 187: SUS tem texto e ordem fixos; sem isto o score nao e comparavel.
      if (modoSus) {
        createSurvey({
          title: formData.title,
          description:
            formData.description ||
            "Avaliação de usabilidade (SUS). Escala de 1 (discordo totalmente) a 5 (concordo totalmente).",
          questions: PERGUNTAS_SUS.map((pergunta) => ({
            id: crypto.randomUUID(),
            question: pergunta,
            type: "rating" as const,
            required: true,
          })),
          is_anonymous: true,
          starts_at: formData.starts_at || undefined,
          ends_at: formData.ends_at,
        });
        setIsDialogOpen(false);
        setModoSus(false);
        setFormData({
          title: "",
          description: "",
          is_anonymous: true,
          starts_at: "",
          ends_at: "",
        });
        return;
      }

      // Create default questions for pulse survey
      const defaultQuestions: SurveyQuestion[] = [
        {
          id: crypto.randomUUID(),
          question:
            "Como você avalia seu nível de satisfação no trabalho hoje?",
          type: "rating",
          required: true,
        },
        {
          id: crypto.randomUUID(),
          question:
            "Em uma escala de 0-10, qual a probabilidade de você recomendar a empresa como um bom lugar para trabalhar?",
          type: "nps",
          required: true,
        },
        {
          id: crypto.randomUUID(),
          question: "Há algo que gostaria de compartilhar ou sugerir?",
          type: "text",
          required: false,
        },
      ];

      createSurvey({
        title: formData.title,
        description: formData.description || undefined,
        questions: defaultQuestions,
        is_anonymous: formData.is_anonymous,
        starts_at: formData.starts_at || undefined,
        ends_at: formData.ends_at,
      });

      setIsDialogOpen(false);
      setFormData({
        title: "",
        description: "",
        is_anonymous: true,
        starts_at: "",
        ends_at: "",
      });
      telemetria.enviado();
    } catch {
      telemetria.falhou();
      toast.error("Erro ao criar pesquisa");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = (surveyId: string, currentStatus: string) => {
    if (currentStatus === "active") {
      closeSurvey(surveyId);
    } else {
      reopenSurvey(surveyId);
    }
  };

  const handleViewAnalytics = async (survey: PulseSurvey) => {
    setAnalyticsSurvey(survey);
    setAnalytics(null);
    setIsLoadingAnalytics(true);
    try {
      const data = await getSurveyAnalytics(survey.id);
      setAnalytics(data);
    } catch {
      toast.error("Erro ao carregar resultados");
      setAnalyticsSurvey(null);
    } finally {
      setIsLoadingAnalytics(false);
    }
  };

  const handleDelete = (survey: PulseSurvey) => {
    setExcluirPesquisa(survey);
    deleteSurvey(survey.id);
  };

  const statusColors: Record<string, string> = {
    draft: "bg-gray-500/10 text-gray-500",
    active: "bg-success/10 text-success",
    completed: "bg-blue-500/10 text-blue-500",
    closed: "bg-blue-500/10 text-blue-500",
    paused: "bg-warning/10 text-warning-strong",
  };

  if (isLoading) {
    return (
      <Card className="animate-pulse">
        <CardContent className="p-8">
          <div className="h-40 bg-muted rounded-lg" />
        </CardContent>
      </Card>
    );
  }

  // Etapa 187: quando a pesquisa e SUS, o painel troca o NPS pelo score.
  const pesquisaTemSus = Boolean(analytics?.sus_scores);
  const scoreSus = analytics?.sus_scores ? susMedio(analytics.sus_scores) : null;

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Pulse surveys</h2>
          <p className="text-muted-foreground">
            Crie e gerencie pesquisas de clima
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={aoFecharDialogo}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              Nova pesquisa
            </Button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>Nova pesquisa</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="title">Título</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  placeholder="Ex: pesquisa de Clima Q4"
                  required
                />
              </div>
              <div>
                <Label htmlFor="description">Descrição</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Descreva o objetivo da pesquisa..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="starts_at">Data de início</Label>
                  <Input
                    id="starts_at"
                    type="date"
                    value={formData.starts_at}
                    onChange={(e) =>
                      setFormData({ ...formData, starts_at: e.target.value })
                    }
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="ends_at">Data de término</Label>
                  <Input
                    id="ends_at"
                    type="date"
                    value={formData.ends_at}
                    onChange={(e) =>
                      setFormData({ ...formData, ends_at: e.target.value })
                    }
                    required
                  />
                </div>
              </div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Label htmlFor="modo-sus">Pesquisa de usabilidade (SUS)</Label>
                  <p className="text-xs text-muted-foreground">
                    Cria as 10 afirmações padrão (nota de 1 a 5) e calcula o
                    score de 0 a 100, comparável à média de mercado {META_SUS}.
                  </p>
                </div>
                <Switch
                  id="modo-sus"
                  checked={modoSus}
                  onCheckedChange={setModoSus}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="anonymous">Respostas anônimas</Label>
                <Switch
                  id="anonymous"
                  checked={formData.is_anonymous}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_anonymous: checked })
                  }
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <Spinner className="mr-2 inline-block h-4 w-4" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  {isSubmitting ? "Criando…" : "Criar"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        {avisoDescartar}
      </div>

      {surveys.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <BarChart3 className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              Nenhuma pesquisa criada
            </h3>
            <p className="text-muted-foreground mb-4">
              Crie sua primeira pesquisa de clima
            </p>
            <Button onClick={() => setIsDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Criar pesquisa
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {surveys.map((survey, index) => (
            <motion.div
              key={survey.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="hover:border-primary/40 transition-colors">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <CardTitle className="text-base">
                          {survey.title}
                        </CardTitle>
                        <Badge
                          className={
                            statusColors[survey.status] ||
                            "bg-gray-500/10 text-gray-500"
                          }
                          variant="secondary"
                        >
                          {survey.status === "active"
                            ? "Ativo"
                            : survey.status === "draft"
                              ? "Rascunho"
                              : survey.status === "closed"
                                ? "Encerrado"
                                : "Pausado"}
                        </Badge>
                      </div>
                      <CardDescription>{survey.description}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground mb-3">
                    <p>
                      Início:{" "}
                      {format(new Date(survey.starts_at), "dd/MM/yyyy", {
                        locale: ptBR,
                      })}
                    </p>
                    <p>
                      Término:{" "}
                      {format(new Date(survey.ends_at), "dd/MM/yyyy", {
                        locale: ptBR,
                      })}
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <Badge variant="outline">
                      {survey.is_anonymous ? "Anônimo" : "Identificado"}
                    </Badge>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Ver resultados de ${survey.title}`}
                        onClick={() => handleViewAnalytics(survey)}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      {survey.status === "active" ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={
                            survey.status === "active"
                              ? `Pausar pesquisa ${survey.title}`
                              : `Ativar pesquisa ${survey.title}`
                          }
                          onClick={() =>
                            handleToggleStatus(survey.id, survey.status)
                          }
                        >
                          <Pause className="w-4 h-4" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ativar pesquisa ${survey.title}`}
                          onClick={() =>
                            handleToggleStatus(survey.id, survey.status)
                          }
                        >
                          <Play className="w-4 h-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Excluir pesquisa ${survey.title}`}
                        onClick={() => handleDelete(survey)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <Dialog
        open={analyticsSurvey !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAnalyticsSurvey(null);
            setAnalytics(null);
          }
        }}
      >
        <DialogContent aria-describedby={undefined} size="lg">
          <DialogHeader>
            <DialogTitle>Resultados · {analyticsSurvey?.title}</DialogTitle>
          </DialogHeader>
          {isLoadingAnalytics ? (
            <div className="space-y-3">
              <div className="h-16 bg-muted rounded-lg animate-pulse" />
              <div className="h-16 bg-muted rounded-lg animate-pulse" />
            </div>
          ) : !analytics ? (
            <p className="text-sm text-muted-foreground">
              Não foi possível carregar os resultados.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">Respostas</p>
                    <p className="text-2xl font-bold">
                      {analytics.total_responses}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">
                      {scoreSus ? "SUS" : "NPS"}
                    </p>
                    <p className="text-2xl font-bold">
                      {scoreSus
                        ? scoreSus.score
                        : analytics.nps_score !== undefined
                          ? analytics.nps_score
                          : "—"}
                    </p>
                    {scoreSus && (
                      <p className="text-xs text-muted-foreground">
                        {rotuloSUS(scoreSus.score)}
                      </p>
                    )}
                    {!scoreSus && pesquisaTemSus && (
                      <p className="text-xs text-muted-foreground">
                        Aguardando {5 - analytics.total_responses} resposta
                        {5 - analytics.total_responses === 1 ? "" : "s"} para
                        calcular (mínimo de 5)
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>
              {scoreSus && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Score SUS por rodada</span>
                    <span>Média de mercado {META_SUS}</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-muted relative overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${scoreSus.score}%` }}
                    />
                    <div
                      className="absolute top-0 h-full w-px bg-foreground/60"
                      style={{ left: `${META_SUS}%` }}
                      aria-hidden="true"
                    />
                  </div>
                </div>
              )}

              {analytics.total_responses === 0 ? (
                <EmptyState
                  compact className="min-h-0 py-3"
                  title="Nenhuma resposta coletada ainda"
                  description="Os resultados aparecem quando os colaboradores responderem à pesquisa."
                />
              ) : (
                Object.values(analytics.question_stats).map((stat) => (
                  <Card key={stat.question_id}>
                    <CardContent className="p-4 space-y-1">
                      <p className="text-sm font-medium">
                        {stat.question_text}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {stat.responses} resposta
                        {stat.responses === 1 ? "" : "s"}
                        {stat.average !== undefined &&
                          ` · média ${stat.average.toFixed(1)}`}
                      </p>
                      {stat.distribution && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {Object.entries(stat.distribution).map(
                            ([option, count]) => (
                              <Badge key={option} variant="outline">
                                {option}: {count}
                              </Badge>
                            ),
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}

              <div className="flex justify-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    setAnalyticsSurvey(null);
                    setAnalytics(null);
                  }}
                >
                  <X className="w-4 h-4 mr-2" />
                  Fechar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!excluirPesquisa}
        onOpenChange={(open) => !open && setExcluirPesquisa(null)}
        title="Excluir pesquisa?"
        description={`A pesquisa "${excluirPesquisa?.title ?? ""}" e as respostas coletadas serão removidas.`}
        confirmText="Excluir pesquisa"
        cancelText="Manter"
        variant="danger"
        onConfirm={() => {
          if (!excluirPesquisa) return;
          deleteSurvey(excluirPesquisa.id);
          setExcluirPesquisa(null);
        }}
        onCancel={() => setExcluirPesquisa(null)}
      />
    </>
  );
}
