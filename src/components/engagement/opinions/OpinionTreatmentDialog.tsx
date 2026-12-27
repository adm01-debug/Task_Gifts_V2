import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardList } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  OPINION_STATUSES,
  STATUS_LABELS,
  type OpinionFeedEntry,
  type OpinionStatus,
} from "@/lib/opinionChannel";
import {
  useAddOpinionTag,
  useGenerateOpinionActionPlan,
  useOpinionResponses,
  useOpinionTags,
  useRemoveOpinionTag,
  useRespondToOpinion,
  useSetOpinionStatus,
} from "@/hooks/useOpinions";
import { Spinner } from "@/components/ui/spinner";
import { X } from "lucide-react";

const ETIQUETAS_SUGERIDAS = ["clima", "sobrecarga", "remuneracao", "uniforme", "processo"] as const;

/**
 * Etiquetas de uma manifestação. Existe para juntar casos do mesmo tema e
 * achar o padrão entre reclamações parecidas: a tabela `opinion_tags` já
 * tinha permissão de escrita para quem trata, mas nenhuma tela gravava.
 */
function OpinionTagField({ opinionId }: { opinionId: string }) {
  const [texto, setTexto] = useState("");
  const tags = useOpinionTags(opinionId);
  const addTag = useAddOpinionTag();
  const removeTag = useRemoveOpinionTag();
  const atuais = tags.data ?? [];

  const enviar = (valor: string) => {
    const limpo = valor.trim();
    if (!limpo) return;
    addTag.mutate(
      { opinionId, tag: limpo },
      { onSuccess: () => setTexto("") },
    );
  };

  return (
    <div className="space-y-2">
      {tags.isLoading ? (
        <div className="flex gap-2" aria-hidden>
          <div className="h-6 w-16 animate-pulse rounded-full bg-muted" />
          <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
        </div>
      ) : tags.isError ? (
        <p className="text-xs text-destructive">
          Não foi possível carregar as etiquetas.{" "}
          <button
            type="button"
            className="underline underline-offset-2"
            onClick={() => void tags.refetch()}
          >
            Tentar novamente
          </button>
        </p>
      ) : atuais.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma etiqueta ainda.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {atuais.map((tag) => (
            <li key={tag.id}>
              <Badge variant="secondary" className="gap-1 pr-1 text-caption">
                {tag.tag}
                <button
                  type="button"
                  className="rounded-full p-0.5 hover:bg-background/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Remover etiqueta ${tag.tag}`}
                  disabled={removeTag.isPending}
                  onClick={() => removeTag.mutate({ tagId: tag.id, opinionId })}
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <Input
          id="opinion-tag"
          value={texto}
          maxLength={40}
          placeholder="Digite um tema e tecle Enter"
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              enviar(texto);
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={!texto.trim() || addTag.isPending}
          onClick={() => enviar(texto)}
        >
          Adicionar
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {ETIQUETAS_SUGERIDAS.filter((s) => !atuais.some((t) => t.tag === s)).map((sugestao) => (
          <button
            key={sugestao}
            type="button"
            className="rounded-full border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
            disabled={addTag.isPending}
            onClick={() => enviar(sugestao)}
          >
            + {sugestao}
          </button>
        ))}
      </div>
    </div>
  );
}

export interface OpinionTreatmentDialogProps {
  entry: OpinionFeedEntry | null;
  onClose: () => void;
}

/** Tratativa do RH/gestor: resposta oficial, nota interna, situação e plano 5W2H. */
export function OpinionTreatmentDialog({ entry, onClose }: OpinionTreatmentDialogProps) {
  const navigate = useNavigate();
  const [content, setContent] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [status, setStatus] = useState<OpinionStatus>("in_progress");
  const respond = useRespondToOpinion();
  const changeStatus = useSetOpinionStatus();
  const generatePlan = useGenerateOpinionActionPlan();
  const responses = useOpinionResponses(entry?.id ?? null);

  const handleClose = () => {
    setContent("");
    setIsInternal(false);
    setStatus("in_progress");
    onClose();
  };

  const handleRespond = () => {
    if (!entry || content.trim().length < 5) return;
    respond.mutate(
      { opinionId: entry.id, content, isInternal, status },
      { onSuccess: handleClose },
    );
  };

  const handleStatus = (value: string) => {
    if (!entry || value === entry.status) return;
    const novo = value as OpinionStatus;
    changeStatus.mutate(
      { opinionId: entry.id, status: novo },
      {
        // A lista é recarregada pelo invalidador do hook; aqui só acompanha a escolha.
        onSuccess: () => setStatus(novo),
      },
    );
  };

  return (
    <Dialog open={entry !== null} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{entry?.subject ?? "Manifestação"}</DialogTitle>
          <DialogDescription>
            {entry?.authorName} · {entry?.categoryLabel} · {entry?.sla.label}
          </DialogDescription>
          {entry && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Badge variant="secondary" className="text-caption">
                Situação atual: {entry.statusLabel}
              </Badge>
            </div>
          )}
        </DialogHeader>

        {entry && (
          <div className="space-y-4">
            <p className="whitespace-pre-line rounded-lg border border-border/60 bg-card/40 p-3 text-sm">
              {entry.content}
            </p>

            {(responses.data ?? []).length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Histórico de tratativa</p>
                {(responses.data ?? []).map((r) => (
                  <div key={r.id} className="rounded-lg border border-border/60 p-3 text-sm">
                    <div className="mb-1 flex items-center gap-2">
                      <Badge variant={r.isInternal ? "outline" : "secondary"} className="text-caption">
                        {r.isInternal ? "Nota interna" : "Resposta oficial"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {new Date(r.createdAt).toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                    <p className="whitespace-pre-line text-muted-foreground">{r.content}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="opinion-tag">Etiquetas da manifestação</Label>
              <OpinionTagField opinionId={entry.id} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="opinion-response">Resposta</Label>
              <Textarea
                id="opinion-response"
                rows={4}
                value={content}
                maxLength={4000}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Escreva o retorno para quem registrou a manifestação."
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 p-3">
              <Label htmlFor="opinion-internal" className="text-sm">
                Nota interna (não visível ao autor)
              </Label>
              <Switch id="opinion-internal" checked={isInternal} onCheckedChange={setIsInternal} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="opinion-move">Mover situação agora (sem responder)</Label>
              <Select
                value={entry.status}
                onValueChange={handleStatus}
                disabled={changeStatus.isPending}
              >
                <SelectTrigger id="opinion-move" className="min-h-11" aria-label="Nova situação da manifestação">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPINION_STATUSES.map((key) => (
                    <SelectItem key={key} value={key}>
                      {STATUS_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Use para reconhecer o recebimento ou colocar em espera antes de escrever a resposta.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="opinion-status">Situação após a resposta</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as OpinionStatus)}>
                <SelectTrigger id="opinion-status" className="min-h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPINION_STATUSES.map((key) => (
                    <SelectItem key={key} value={key}>
                      {STATUS_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 sm:mr-auto"
            disabled={!entry || generatePlan.isPending}
            onClick={() =>
              entry &&
              generatePlan.mutate(entry.id, {
                onSuccess: () => {
                  handleClose();
                  navigate("/planos-acao");
                },
              })
            }
          >
            {generatePlan.isPending ? (
              <Spinner className="h-4 w-4" aria-hidden />
            ) : (
              <ClipboardList className="mr-2 h-4 w-4" aria-hidden />
            )}
            Gerar plano 5W2H
          </Button>
          <Button type="button" variant="ghost" className="min-h-11" onClick={handleClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-h-11"
            disabled={content.trim().length < 5 || respond.isPending}
            onClick={handleRespond}
          >
            {respond.isPending ? "Registrando…" : "Registrar resposta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}