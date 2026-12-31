import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Save,
  Copy,
  Eye,
  EyeOff,
  Sparkles,
  CheckCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/sonner";
import { useAuth } from "@/hooks/useAuth";
import { useRBAC } from "@/hooks/useRBAC";
import { useQuest, useCreateQuest, useUpdateQuest } from "@/hooks/useQuests";
import { QuestPreview } from "@/components/quest-builder/QuestPreview";
import { PageShell, BackLink } from "@/components/navigation";
import { logger } from "@/services/loggingService";
import {
  BasicInfoSection,
  AdvancedSection,
  StepsSection,
} from "@/components/quest-builder/QuestFormSections";
import { useNavigationGuardContext } from "@/contexts/NavigationGuardContext";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { useDraftAutosave } from "@/hooks/useDraftAutosave";
import { useFlow } from "@/hooks/useFlow";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { questFormSchema } from "@/lib/validations";
import { getErrorMessage } from "@/lib/errorMessages";

interface QuestStep {
  id: string;
  title: string;
  description: string;
  xpReward: number;
}

/**
 * Etapa 157: o formulario longo virou 3 etapas. Cada uma valida so os proprios
 * campos, com erro no lugar do campo e foco no primeiro que falta.
 */
const ETAPAS = [
  { id: "basico", rotulo: "Básico" },
  { id: "recompensas", rotulo: "Recompensas e limites" },
  { id: "passos", rotulo: "Passos e revisão" },
] as const;

interface ErroDaEtapa {
  campo: string;
  mensagem: string;
}

function validarEtapa(
  indice: number,
  dados: { title: string; description: string },
): ErroDaEtapa[] {
  const erros: ErroDaEtapa[] = [];
  if (indice === 0) {
    if (!dados.title.trim())
      erros.push({
        campo: "title",
        mensagem: "Informe um título para a missão.",
      });
    if (!dados.description.trim())
      erros.push({
        campo: "description",
        mensagem: "Descreva o objetivo da missão.",
      });
  }
  return erros;
}

/** Foca o primeiro campo invalido, ja com o aria-invalid aplicado. */
function focarCampoDoErro(campo: string) {
  window.requestAnimationFrame(() => {
    document.getElementById(campo)?.focus();
  });
}

/** Formato do rascunho local (etapa 149): versao propria, independente do banco. */
interface RascunhoDaQuest {
  title: string;
  description: string;
  icon: string;
  difficulty: string;
  xpReward: number;
  coinReward: number;
  hasDeadline: boolean;
  deadlineDays: number | null;
  hasMaxParticipants: boolean;
  maxParticipants: number | null;
  tags: string[];
  steps: { title: string; description: string; xpReward: number }[];
}

export default function QuestBuilder() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { hasRole } = useRBAC();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get("edit");
  const isAdmin = hasRole("admin");

  const {
    data: quest,
    isLoading: isLoadingQuest,
    error: questError,
  } = useQuest(editId ?? "");
  const createQuest = useCreateQuest();
  const updateQuest = useUpdateQuest();
  // Etapa 199: funil da criacao de quest — do Salvar ate' a quest gravada.
  const funilDaMissao = useFlow("missao_criar");
  const hydratedIdRef = useRef<string | null>(null);
  const navegacaoTimer = useRef<number | undefined>(undefined);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("\ud83d\udcda");
  const [difficulty, setDifficulty] = useState("medium");
  const [xpReward, setXpReward] = useState(100);
  const [coinReward, setCoinReward] = useState(50);
  const [deadlineDays, setDeadlineDays] = useState<number | null>(null);
  const [maxParticipants, setMaxParticipants] = useState<number | null>(null);
  const [hasDeadline, setHasDeadline] = useState(false);
  const [hasMaxParticipants, setHasMaxParticipants] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [steps, setSteps] = useState<QuestStep[]>([]);
  const [showPreview, setShowPreview] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  // Anexo A14: publicada troca o redirecionamento cego de 1,5 s por um painel
  // com o proximo passo. Quem publica escolhe entre ver as quests, criar outra
  // ou continuar editando; nada navega pelas costas.
  const [questPublicada, setQuestPublicada] = useState(false);
  // Retrato do formulario depois de carregar/salvar; comparar com o atual diz
  // se ha alteracao a perder no Voltar.
  const [retrato, setRetrato] = useState("");

  const snapshotFormulario = JSON.stringify({
    title,
    description,
    icon,
    difficulty,
    xpReward,
    coinReward,
    hasDeadline,
    deadlineDays,
    hasMaxParticipants,
    maxParticipants,
    tags,
    steps: steps.map((s) => [s.title, s.description, s.xpReward]),
  });
  const isDirty = !saveSuccess && snapshotFormulario !== retrato;

  // Rascunho local separado por pessoa e por quest: a mesma tela serve para
  // criar (new) e editar (editId), entao os dois nao podem dividir chave.
  const chaveDoRascunho = `quest-draft:v1:${user?.id ?? "anon"}:${editId ?? "new"}`;
  const dadosDoRascunho: RascunhoDaQuest = {
    title,
    description,
    icon,
    difficulty,
    xpReward,
    coinReward,
    hasDeadline,
    deadlineDays,
    hasMaxParticipants,
    maxParticipants,
    tags,
    steps: steps.map((s) => ({
      title: s.title,
      description: s.description,
      xpReward: s.xpReward,
    })),
  };
  // Nao grava antes do formulario estar completo (hidratacao da quest, base do
  // retrato) nem depois de salvar; senao o "restaurar" apagaria a quest real.
  const {
    rascunho,
    limpar: limparRascunho,
    descartar: descartarRascunho,
  } = useDraftAutosave(
    chaveDoRascunho,
    dadosDoRascunho,
    !!retrato && !saveSuccess,
  );
  // Fechar/recarregar a aba e o que o beforeunload cobre; Voltar e links do app
  // passam pela guarda de navegacao acima.
  useUnsavedChanges(isDirty);

  const retomarRascunho = () => {
    if (!rascunho) return;
    const d = rascunho.dados;
    setTitle(d.title ?? "");
    setDescription(d.description ?? "");
    setIcon(d.icon || "\ud83d\udcda");
    setDifficulty(d.difficulty ?? "medium");
    setXpReward(d.xpReward ?? 100);
    setCoinReward(d.coinReward ?? 50);
    setHasDeadline(!!d.hasDeadline);
    setDeadlineDays(d.deadlineDays ?? null);
    setHasMaxParticipants(!!d.hasMaxParticipants);
    setMaxParticipants(d.maxParticipants ?? null);
    setTags(d.tags ?? []);
    setSteps(
      (d.steps ?? []).map((passo, indice) => ({
        id: `rascunho-${indice}`,
        title: passo.title,
        description: passo.description,
        xpReward: passo.xpReward,
      })),
    );
    descartarRascunho();
  };

  // Sem o cleanup, sair da tela durante o toast ainda dispararia a navegacao.
  useEffect(
    () => () => {
      window.clearTimeout(navegacaoTimer.current);
    },
    [],
  );

  const addTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput("");
    }
  };
  const removeTag = (tag: string) => setTags(tags.filter((t) => t !== tag));
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addTag();
    }
  };
  const calculateTotalXP = () =>
    xpReward + steps.reduce((acc, step) => acc + step.xpReward, 0);

  // getById devolve null para id inexistente e a RLS permite ler quests ativas de outros gestores.
  const isOwner = !!quest && !!user && quest.created_by === user.id;
  const canEdit = isOwner || isAdmin;
  const loadFailed = !!editId && !isLoadingQuest && (!quest || !canEdit);
  const isEditing = !!editId && !!quest;

  // Ao abrir uma quest existente, tudo ja esta preenchido: nenhuma etapa trava.
  useEffect(() => {
    if (isEditing) setMaiorEtapaVisitada(ETAPAS.length - 1);
  }, [isEditing]);

  useEffect(() => {
    if (!quest || hydratedIdRef.current === quest.id) return;
    hydratedIdRef.current = quest.id;
    setTitle(quest.title ?? "");
    setDescription(quest.description ?? "");
    setIcon(quest.icon || "\ud83d\udcda");
    setDifficulty(quest.difficulty ?? "medium");
    setXpReward(quest.xp_reward ?? 100);
    setCoinReward(quest.coin_reward ?? 50);
    setHasDeadline(quest.deadline_days != null);
    setDeadlineDays(quest.deadline_days ?? null);
    setHasMaxParticipants(quest.max_participants != null);
    setMaxParticipants(quest.max_participants ?? null);
    setTags(quest.tags ?? []);
    const orderedSteps = [...(quest.quest_steps ?? [])].sort(
      (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0),
    );
    setSteps(
      orderedSteps.map((step) => ({
        id: step.id,
        title: step.title,
        description: step.description ?? "",
        xpReward: step.xp_reward ?? 25,
      })),
    );
  }, [quest]);

  // Retrato novo so quando muda a base (formulario vazio ou quest carregada) e
  // sempre depois que a hidratacao do quest rodou - por isso vem depois dela.
  useEffect(() => {
    if (isLoadingQuest || loadFailed) return;
    setRetrato(snapshotFormulario);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quest?.id, isLoadingQuest, loadFailed]);

  // Voltar/swipe com alteracao pendente abre o dialogo; "Descartar" confirma e
  // sai. O interruptor fica no useSmartBack, entao este dialogo cobre Voltar
  // do desktop, do mobile e o swipe.
  const [dialogoDescarteAberto, setDialogoDescarteAberto] = useState(false);
  // Etapa 157: etapa atual do formulario e a mais avancada ja liberada. Em
  // edicao todas ficam clicaveis no topo.
  const [etapaAtual, setEtapaAtual] = useState(0);
  const [maiorEtapaVisitada, setMaiorEtapaVisitada] = useState(0);
  const [errosDaEtapa, setErrosDaEtapa] = useState<ErroDaEtapa[]>([]);

  const irParaEtapa = (indice: number) => {
    setEtapaAtual(indice);
    setErrosDaEtapa([]);
  };

  const errosPorCampo = Object.fromEntries(
    errosDaEtapa.map((erro) => [erro.campo, erro.mensagem]),
  );

  // Avancar valida apenas os campos desta etapa: erro aparece no campo e o
  // foco vai para o primeiro que falta.
  const avancar = () => {
    const erros = validarEtapa(etapaAtual, { title, description });
    setErrosDaEtapa(erros);
    if (erros.length > 0) {
      focarCampoDoErro(erros[0].campo);
      return;
    }
    const proxima = Math.min(ETAPAS.length - 1, etapaAtual + 1);
    setMaiorEtapaVisitada((atual) => Math.max(atual, proxima));
    setEtapaAtual(proxima);
  };
  const {
    registrarInterceptador,
    continuarNavegacao,
    cancelarNavegacao,
    registrarSaidaPendente,
  } = useNavigationGuardContext();
  // Sai sem passar pela guarda (ja respondida no dialogo) e prefere a tela de
  // origem, como o Voltar do cabecalho.
  const navegarParaOrigem = useCallback(() => {
    if (location.key !== "default") navigate(-1);
    else navigate("/manager", { replace: true });
  }, [navigate, location.key]);

  const fecharDialogoDescarte = useCallback(
    (aberto: boolean) => {
      setDialogoDescarteAberto(aberto);
      // Esc e clique fora "cancelam" a navegacao que o router interceptou.
      if (!aberto) cancelarNavegacao();
    },
    [cancelarNavegacao],
  );
  useEffect(() => {
    if (!isDirty) return;
    return registrarInterceptador(() => setDialogoDescarteAberto(true));
  }, [isDirty, registrarInterceptador]);

  // Dialogo aberto libera a saida: o Voltar do app ja foi barrado antes
  // (tentarSaida) e o link/sidebar ja teve a rota guardada pelo router.
  useEffect(() => {
    registrarSaidaPendente(dialogoDescarteAberto);
  }, [dialogoDescarteAberto, registrarSaidaPendente]);

  // Saida confirmada no dialogo.
  const [saindo, setSaindo] = useState(false);
  const descartarESair = () => {
    setDialogoDescarteAberto(false);
    setRetrato(snapshotFormulario);
    setSaindo(true);
  };

  // Limpar a sujeira no mesmo clique que fecha o dialogo ainda deixa o router
  // com o bloqueio antigo ate o proximo render; por isso a saida acontece
  // depois, ja sem nada para barrar. Link/sidebar/Voltar do navegador deixam
  // a rota pedida guardada, que continuaNavegacao refaz; sem bloqueio, segue
  // para a tela de origem.
  useEffect(() => {
    if (!saindo) return;
    continuarNavegacao();
    navegarParaOrigem();
  }, [saindo, continuarNavegacao, navegarParaOrigem]);

  const rascunhoESair = async () => {
    setDialogoDescarteAberto(false);
    setRetrato(snapshotFormulario);
    await handleSave("draft");
    navegarParaOrigem();
  };

  // Etapa 151: "Salvar e criar outro" grava e limpa o formulario para a proxima quest,
  // preservando dificuldade, recompensas e prazos (o que costuma se repetir).
  const limparParaProximaQuest = () => {
    setTitle("");
    setDescription("");
    setTags([]);
    setTagInput("");
    setSteps([]);
    setRetrato("");
    setSaveSuccess(false);
    setSearchParams({}, { replace: true });
  };

  const handleSalvarECriarOutra = async () => {
    const salvou = await handleSave("draft", { manterAberto: true });
    if (salvou) {
      limparParaProximaQuest();
      toast({
        title: "Rascunho salvo!",
        description: "Formulário pronto para a próxima missão.",
      });
    }
  };

  const handleSave = async (
    status: "draft" | "active",
    opcoes?: { manterAberto?: boolean },
  ) => {
    if (!user) {
      toast({
        title: "Erro",
        description: "Voc\u00ea precisa estar logado.",
        variant: "destructive",
      });
      return false;
    }
    // Anexo A21: os limites (t\u00edtulo 3-100, descri\u00e7\u00e3o 10-1000, XP 0-50.000,
    // moedas, prazo, participantes, tags) v\u00eam do schema central em vez de
    // checagem s\u00f3 de vazio; a mensagem do primeiro erro vira o toast.
    const validacao = questFormSchema.safeParse({
      title,
      description,
      icon,
      difficulty,
      xpReward,
      coinReward,
      deadlineDays: hasDeadline ? deadlineDays : null,
      maxParticipants: hasMaxParticipants ? maxParticipants : null,
      tags,
      steps: [],
    });
    if (!validacao.success) {
      toast({
        title: "Revise o formul\u00e1rio",
        description:
          validacao.error.issues[0]?.message ??
          "H\u00e1 campos inv\u00e1lidos.",
        variant: "destructive",
      });
      return false;
    }

    setIsSaving(true);
    // Etapa 164: se a falha vier depois de a quest existir, a pagina passa a
    // editar esse id para o proximo clique nao criar uma quest duplicada.
    let criadaId: string | null = null;
    try {
      const fields = {
        title: title.trim(),
        description: description.trim(),
        icon,
        difficulty: difficulty as "easy" | "medium" | "hard" | "expert",
        xp_reward: xpReward,
        coin_reward: coinReward,
        status: status as "draft" | "active" | "archived",
        deadline_days: hasDeadline ? deadlineDays : null,
        max_participants: hasMaxParticipants ? maxParticipants : null,
        tags,
      };
      const mappedSteps = steps.map((step) => ({
        title: step.title,
        description: step.description,
        xp_reward: step.xpReward,
      }));

      if (editId) {
        await updateQuest.mutateAsync({
          id: editId,
          updates: fields,
          steps: mappedSteps,
        });
      } else {
        funilDaMissao.start();
        const created = await createQuest.mutateAsync({
          quest: { ...fields, created_by: user.id },
          steps: mappedSteps,
        });
        funilDaMissao.done();
        criadaId = created.id;
        // Promove a p\u00e1gina para modo edi\u00e7\u00e3o: sem isso, cada novo clique em salvar criaria outro rascunho.
        // Com "Salvar e criar outro" a pagina volta a ser "nova quest" logo depois.
        if (status === "draft" && !opcoes?.manterAberto)
          setSearchParams({ edit: created.id }, { replace: true });
      }

      setRetrato(snapshotFormulario);
      limparRascunho();
      setSaveSuccess(true);
      toast({
        title: status === "active" ? "Missão publicada!" : "Rascunho salvo!",
        description:
          status === "active"
            ? "A miss\u00e3o est\u00e1 dispon\u00edvel."
            : "Voc\u00ea pode continuar editando.",
      });
      // replace: o Voltar depois de publicar vai para a tela de origem, nao
      // para o formulario preenchido. O timer e limpo no unmount.
      if (status === "active") setQuestPublicada(true);
      else if (!opcoes?.manterAberto) {
        navegacaoTimer.current = window.setTimeout(
          () => setSaveSuccess(false),
          1500,
        );
      }
      return true;
    } catch (err: unknown) {
      funilDaMissao.fail(
        err instanceof Error ? err.message.slice(0, 80) : "desconhecido",
      );
      logger.apiError("handleSave", err, "QuestBuilder");
      if (criadaId && !opcoes?.manterAberto) {
        hydratedIdRef.current = criadaId;
        setSearchParams({ edit: criadaId }, { replace: true });
      }
      toast({
        title: "Erro ao salvar",
        description: err instanceof Error ? getErrorMessage(err) : "Ocorreu um erro.",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  if (editId && isLoadingQuest) {
    return (
      <PageShell margemPropria title="Editar missão" backFallback="/manager">
        <div className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
          <Spinner className="h-5 w-5" />
          <span>Carregando missão...</span>
        </div>
      </PageShell>
    );
  }

  if (loadFailed) {
    return (
      <PageShell margemPropria title="Editar missão" backFallback="/manager">
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <AlertTriangle className="mx-auto mb-4 h-10 w-10 text-destructive" />
          <h2 className="text-xl font-semibold">Missão não encontrada</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {questError
              ? "N\u00e3o foi poss\u00edvel carregar a missão."
              : "Ela pode ter sido exclu\u00edda ou voc\u00ea n\u00e3o tem permiss\u00e3o para edit\u00e1-la."}
          </p>
          <BackLink className="mt-6" to="/manager" label="missões" />
        </div>
      </PageShell>
    );
  }

  const pageTitle = isEditing ? "Editar missão" : "Nova missão";

  return (
    <PageShell
      margemPropria
      title={pageTitle}
      subtitle="Monte uma missão para sua equipe"
      backFallback="/manager"
    >
      <div className="sticky top-0 z-40 flex items-center justify-end gap-4 border-b border-border/50 bg-background/50 px-4 py-2 backdrop-blur-lg">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowPreview(!showPreview)}
            className="hidden gap-2 md:flex"
          >
            {showPreview ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
            {showPreview ? "Ocultar prévia" : "Mostrar prévia"}
          </Button>
          <Button
            variant="outline"
            onClick={() => handleSave("draft")}
            disabled={isSaving || saveSuccess}
            className="gap-2"
          >
            {saveSuccess ? (
              <CheckCircle className="h-4 w-4" />
            ) : isSaving ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Salvar rascunho
          </Button>
          {!isEditing && (
            <Button
              variant="outline"
              onClick={() => void handleSalvarECriarOutra()}
              disabled={isSaving || saveSuccess}
              className="hidden gap-2 sm:flex"
            >
              <Copy className="h-4 w-4" />
              Salvar e criar outra
            </Button>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 pb-24">
        {questPublicada && (
          <div
            role="status"
            aria-live="polite"
            data-testid="quest-publicada"
            className="mb-6 rounded-xl border border-success/40 bg-success/10 px-4 py-4"
          >
            <div className="flex items-start gap-3">
              <CheckCircle
                className="mt-0.5 h-5 w-5 flex-shrink-0 text-success"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">
                  Missão publicada
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ela já aparece para a equipe na lista de missões. O que você
                  faz agora?
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => navigate("/manager", { replace: true })}
                    className="gap-2"
                  >
                    Ver missões
                  </Button>
                  {!isEditing && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        limparParaProximaQuest();
                        setEtapaAtual(0);
                        setQuestPublicada(false);
                      }}
                      className="gap-2"
                    >
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      Criar outra
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setQuestPublicada(false)}
                  >
                    Continuar nesta
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
        {rascunho && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm"
          >
            <AlertTriangle
              className="h-4 w-4 shrink-0 text-warning-strong"
              aria-hidden="true"
            />
            <span>
              Rascunho de{" "}
              {rascunho.quando.toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              encontrado. Retomar o que você digitou?
            </span>
            <div className="ml-auto flex gap-2">
              <Button size="sm" onClick={retomarRascunho}>
                Retomar
              </Button>
              <Button size="sm" variant="outline" onClick={limparRascunho}>
                Descartar
              </Button>
            </div>
          </div>
        )}
        <div
          className={`grid gap-8 ${showPreview ? "lg:grid-cols-2" : "lg:grid-cols-1 max-w-3xl mx-auto"}`}
        >
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-8"
          >
            <nav aria-label="Progresso da missão" className="space-y-2">
              <ol className="flex flex-wrap gap-2">
                {ETAPAS.map((etapa, indice) => {
                  const atual = indice === etapaAtual;
                  const liberada = isEditing || indice <= maiorEtapaVisitada;
                  return (
                    <li key={etapa.id} className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-current={atual ? "step" : undefined}
                        aria-disabled={!liberada}
                        title={
                          liberada
                            ? undefined
                            : "Avance até esta etapa para liberá-la"
                        }
                        onClick={() => {
                          // aria-disabled (em vez de disabled) mantém o botão focável
                          // para leitores de tela explicarem por que ainda não abre.
                          if (liberada) irParaEtapa(indice);
                        }}
                        className={cn(
                          "flex min-h-[44px] items-center gap-2 rounded-lg border px-3 text-sm transition-colors",
                          atual
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-border/60 text-muted-foreground",
                          !liberada && "cursor-not-allowed opacity-60",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                            atual
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted",
                          )}
                        >
                          {indice + 1}
                        </span>
                        {etapa.rotulo}
                      </button>
                      {indice < ETAPAS.length - 1 && (
                        <ChevronRight
                          className="h-4 w-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
              <Progress
                value={((etapaAtual + 1) / ETAPAS.length) * 100}
                aria-label="Progresso do formulário"
              />
              <p
                className="sr-only"
                role="status"
                aria-label={`Passo ${etapaAtual + 1} de ${ETAPAS.length}`}
              >
                Passo {etapaAtual + 1} de {ETAPAS.length}:{" "}
                {ETAPAS[etapaAtual].rotulo}
              </p>
            </nav>

            {errosDaEtapa.length > 0 && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>Faltam informações nesta etapa</AlertTitle>
                <AlertDescription>
                  Veja os campos destacados abaixo.
                </AlertDescription>
              </Alert>
            )}

            {etapaAtual === 0 && (
              <BasicInfoSection
                icon={icon}
                setIcon={setIcon}
                title={title}
                setTitle={setTitle}
                description={description}
                setDescription={setDescription}
                difficulty={difficulty}
                setDifficulty={setDifficulty}
                xpReward={xpReward}
                setXpReward={setXpReward}
                coinReward={coinReward}
                setCoinReward={setCoinReward}
                erros={errosPorCampo}
              />
            )}
            {etapaAtual === 1 && (
              <AdvancedSection
                hasDeadline={hasDeadline}
                setHasDeadline={setHasDeadline}
                deadlineDays={deadlineDays}
                setDeadlineDays={setDeadlineDays}
                hasMaxParticipants={hasMaxParticipants}
                setHasMaxParticipants={setHasMaxParticipants}
                maxParticipants={maxParticipants}
                setMaxParticipants={setMaxParticipants}
                tags={tags}
                tagInput={tagInput}
                setTagInput={setTagInput}
                addTag={addTag}
                removeTag={removeTag}
                handleKeyDown={handleKeyDown}
              />
            )}
            {etapaAtual === 2 && (
              <div className="space-y-8">
                <StepsSection
                  steps={steps}
                  onStepsChange={setSteps}
                  totalXP={calculateTotalXP()}
                />
                <section
                  aria-labelledby="resumo-publicacao"
                  className="space-y-3 rounded-xl border border-border/50 bg-card p-6"
                >
                  <h2
                    id="resumo-publicacao"
                    className="text-lg font-semibold text-foreground"
                  >
                    Resumo da publicação
                  </h2>
                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-muted-foreground">Título</dt>
                      <dd className="font-medium text-foreground">
                        {title.trim() || "Sem título"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Dificuldade</dt>
                      <dd className="font-medium text-foreground">
                        {difficulty}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Recompensa</dt>
                      <dd className="font-medium text-foreground">
                        {xpReward} XP · {coinReward} moedas
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Prazo</dt>
                      <dd className="font-medium text-foreground">
                        {hasDeadline && deadlineDays
                          ? `${deadlineDays} dias`
                          : "Sem prazo"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Vagas</dt>
                      <dd className="font-medium text-foreground">
                        {hasMaxParticipants && maxParticipants
                          ? maxParticipants
                          : "Sem limite"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Passos</dt>
                      <dd className="font-medium text-foreground">
                        {steps.length || "Nenhum passo adicionado"}
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-4">
              <Button
                variant="ghost"
                onClick={() => irParaEtapa(Math.max(0, etapaAtual - 1))}
                disabled={etapaAtual === 0}
              >
                <ChevronLeft className="mr-1 h-4 w-4" aria-hidden="true" />
                Voltar
              </Button>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowPreview(!showPreview)}
                  className="md:hidden"
                >
                  {showPreview ? (
                    <EyeOff className="mr-1 h-4 w-4" />
                  ) : (
                    <Eye className="mr-1 h-4 w-4" />
                  )}
                  {showPreview ? "Ocultar prévia" : "Ver prévia"}
                </Button>
                {etapaAtual < ETAPAS.length - 1 ? (
                  <Button onClick={avancar}>Avançar</Button>
                ) : (
                  <Button
                    onClick={() => void handleSave("active")}
                    disabled={isSaving || saveSuccess}
                    className="gap-2 bg-gradient-to-r from-primary to-accent hover:opacity-90"
                  >
                    {saveSuccess ? (
                      <CheckCircle className="h-4 w-4" />
                    ) : isSaving ? (
                      <Spinner className="h-4 w-4" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    Publicar missão
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
          <AnimatePresence>
            {showPreview && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className={cn(
                  "lg:sticky lg:top-24 lg:self-start",
                  etapaAtual < ETAPAS.length - 1 && "hidden lg:block",
                )}
              >
                <div className="mb-4 flex items-center gap-2">
                  <Eye className="h-5 w-5 text-muted-foreground" />
                  <h2 className="text-secao text-foreground">
                    Prévia da missão
                  </h2>
                </div>
                <QuestPreview
                  title={title}
                  description={description}
                  icon={icon}
                  difficulty={difficulty}
                  xpReward={xpReward}
                  coinReward={coinReward}
                  deadlineDays={hasDeadline ? deadlineDays : null}
                  maxParticipants={hasMaxParticipants ? maxParticipants : null}
                  tags={tags}
                  steps={steps}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <AlertDialog
        open={dialogoDescarteAberto}
        onOpenChange={fecharDialogoDescarte}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Você tem alterações não salvas</AlertDialogTitle>
            <AlertDialogDescription>
              Se sair agora, o que você preencheu nesta missão será perdido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuar editando</AlertDialogCancel>
            <Button
              variant="outline"
              onClick={() => void rascunhoESair()}
              disabled={isSaving}
            >
              Salvar rascunho e sair
            </Button>
            <AlertDialogAction onClick={descartarESair}>
              Descartar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  );
}
