import { useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, RotateCcw, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useBulkImportWagerQuestions } from "@/hooks/useWagerAdmin";
import {
  parseWagerImportCsv,
  WAGER_IMPORT_MAX_ROWS,
  WAGER_IMPORT_TEMPLATE,
  type WagerImportReport,
  type WagerImportRow,
} from "@/lib/wagerBulkImport";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/lib/errorMessages";

interface WagerBulkImportDialogProps {
  /** Datas já agendadas no banco, para sinalizar conflitos antes do envio. */
  existingDates: string[];
}

export function WagerBulkImportDialog({ existingDates }: WagerBulkImportDialogProps) {
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [report, setReport] = useState<WagerImportReport | null>(null);
  // Etapa 154: motivo devolvido pelo servidor por data, para o reenvio só das falhas.
  const [motivosDoServidor, setMotivosDoServidor] = useState<Record<string, string>>({});
  const inputRef = useRef<HTMLInputElement | null>(null);
  const importMutation = useBulkImportWagerQuestions();

  const importable = useMemo(
    () => (report?.valid ?? []).filter((row) => !row.conflict),
    [report],
  );

  const falhas = report?.rows.filter((row) => row.errors.length > 0 || row.retryReason).length ?? 0;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const content = await file.text();
      setFileName(file.name);
      setMotivosDoServidor({});
      setReport(parseWagerImportCsv(content, existingDates));
    } catch {
      toast.error("Não foi possível ler o arquivo selecionado.");
    }
  };

  const handleImport = async () => {
    if (importable.length === 0) return;
    try {
      const enviadas = importable;
      const result = await importMutation.mutateAsync(enviadas.map((row) => row.draft));
      if (result.failures.length === 0) {
        toast.success(`${result.saved} pergunta(s) agendada(s) com sucesso.`);
        setOpen(false);
        setReport(null);
        setMotivosDoServidor({});
        setFileName(null);
        return;
      }

      // Etapa 154: as salvas saem do relatório e as falhas ganham o motivo do servidor.
      const salvos = result.saved > 0 ? enviadas.slice(0, result.saved) : [];
      const linhasSalvas = new Set(salvos.map((row) => row.line));
      const motivoPorData = new Map(result.failures.map((f) => [f.date, f.reason]));
      const motivoPorLinha = new Map<number, string>();
      enviadas
        .filter((row) => !linhasSalvas.has(row.line))
        .forEach((row) => {
          const motivo = motivoPorData.get(row.draft.scheduledDate);
          if (motivo) motivoPorLinha.set(row.line, motivo);
        });

      const restantes = report?.rows.filter((row) => !linhasSalvas.has(row.line)) ?? [];
      // O motivo do servidor não é erro de validação: fica separado para não bloquear o reenvio.
      const comMotivo = restantes.map((row) =>
        motivoPorLinha.has(row.line)
          ? { ...row, retryReason: motivoPorLinha.get(row.line)! }
          : row,
      );
      const linhasComFalha = new Set(motivoPorLinha.keys());

      setMotivosDoServidor((prev) => {
        const proximos = { ...prev };
        motivoPorLinha.forEach((motivo, line) => {
          proximos[String(line)] = motivo;
        });
        return proximos;
      });
      setReport(
        report
          ? {
              ...report,
              rows: comMotivo,
              valid: comMotivo.filter(
                (row) => linhasComFalha.has(row.line) || (row.errors.length === 0 && !row.conflict),
              ),
              invalid: comMotivo.filter(
                (row) => row.errors.length > 0 && !linhasComFalha.has(row.line),
              ),
            }
          : report,
      );
      toast.warning(
        `${result.saved} salva(s); ${result.failures.length} falharam e seguem na lista com o motivo. Reenvie só elas.`,
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? getErrorMessage(err) : "Falha na importação em lote.");
    }
  };

  const baixarCsvDeFalhas = () => {
    const falhas = report?.rows.filter((row) => row.errors.length > 0 || row.retryReason) ?? [];
    if (falhas.length === 0) return;
    baixarCsv(
      falhas,
      "falhas-perguntas-do-dia.csv",
      "data,pergunta,opcoes,alternativa_correta,motivo",
      (row) =>
        [
          row.draft.scheduledDate,
          row.draft.question,
          row.draft.options.map((option) => option.label).join(" | "),
          row.draft.options.find((option) => option.id === row.draft.correctOption)?.label ??
            row.draft.correctOption,
          row.errors.length > 0 ? row.errors.join("; ") : (row.retryReason ?? ""),
        ]
          .map(celulaCsv)
          .join(","),
    );
  };

  const baixarCsv = (rows: WagerImportRow[], nome: string, cabecalho: string, linha: (row: WagerImportRow) => string) => {
    const conteudo = [cabecalho, ...rows.map(linha)].join("\n");
    const blob = new Blob([`\uFEFF${conteudo}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = nome;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const celulaCsv = (valor: string) => `"${valor.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;

  const downloadTemplate = () => {
    const blob = new Blob([`\uFEFF${WAGER_IMPORT_TEMPLATE}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "modelo-perguntas-do-dia.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Upload className="h-4 w-4" />
          Importar CSV
        </Button>
      </DialogTrigger>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Agendamento em lote</DialogTitle>
          <DialogDescription>
            Envie um CSV com até {WAGER_IMPORT_MAX_ROWS} perguntas. Nada é salvo antes da revisão
            abaixo.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => {
              void handleFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
            Selecionar arquivo
          </Button>
          <Button variant="ghost" size="sm" className="gap-2" onClick={downloadTemplate}>
            <Download className="h-4 w-4" />
            Baixar modelo
          </Button>
          {fileName && <span className="text-xs text-muted-foreground">{fileName}</span>}
        </div>

        {report && (
          <div className="space-y-3">
            {report.fatal.length > 0 ? (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {report.fatal.map((message) => (
                  <p key={message}>{message}</p>
                ))}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Badge variant="outline" className="gap-1">
                    <CheckCircle2 className="h-3 w-3 text-success" />
                    {importable.length} prontas
                  </Badge>
                  {falhas > 0 && (
                    <Badge variant="outline" className="gap-1 text-destructive">
                      {falhas} falharam no envio — reenvie só elas
                    </Badge>
                  )}
                  <Badge variant="outline" className="gap-1">
                    <AlertTriangle className="h-3 w-3 text-warning-strong" />
                    {report.valid.length - importable.length} em conflito de data
                  </Badge>
                  <Badge variant="outline" className="gap-1">
                    <AlertTriangle className="h-3 w-3 text-destructive" />
                    {report.invalid.length} com erro
                  </Badge>
                </div>

                <ScrollArea className="h-64 rounded-lg border">
                  <ul className="divide-y">
                    {report.rows.map((row) => (
                      <li key={row.line} className="p-3 text-sm">
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-medium">
                            L{row.line} · {row.draft.scheduledDate || "sem data"}
                          </span>
                          <span
                            className={cn(
                              "text-xs",
                              row.errors.length > 0
                                ? "text-destructive"
                                : row.conflict
                                  ? "text-warning-strong"
                                  : "text-success",
                            )}
                          >
                            {row.errors.length > 0
                              ? "Erro"
                              : row.conflict
                                ? "Data já agendada"
                                : "Pronta"}
                          </span>
                        </div>
                        <p className="truncate text-muted-foreground">
                          {row.draft.question || "(sem enunciado)"}
                        </p>
                        {row.errors.map((error) => (
                          <p key={error} className="text-xs text-destructive">
                            {error}
                          </p>
                        ))}
                        {row.retryReason && (
                          <p className="text-xs text-destructive">Falhou no envio: {row.retryReason}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
              </>
            )}
          </div>
        )}

        <DialogFooter className="flex-wrap gap-2">
          {falhas > 0 && (
            <>
              <Button variant="ghost" size="sm" className="gap-2" onClick={baixarCsvDeFalhas}>
                <Download className="h-4 w-4" />
                Baixar CSV das {falhas} falha(s)
              </Button>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => setReport(null)}>
                <RotateCcw className="h-4 w-4" />
                Começar outro arquivo
              </Button>
            </>
          )}
          <Button
            onClick={handleImport}
            disabled={importable.length === 0 || importMutation.isPending}
          >
            {importMutation.isPending
              ? "Importando…"
              : falhas > 0
                ? `Reenviar ${importable.length} que falharam`
                : `Importar ${importable.length} pergunta(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default WagerBulkImportDialog;