import { useCallback, useEffect, useMemo, useState } from "react";
import { comRegiaoPrincipal } from "@/components/navigation/comRegiaoPrincipal";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { KeyRound, RefreshCw, Save, Webhook, Copy, Check } from "lucide-react";
import { BackLink } from "@/components/navigation/BackLink";
import { useSmartBack } from "@/hooks/useNavigationHelpers";
import { useNavigationGuardContext } from "@/contexts/NavigationGuardContext";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { getErrorMessage } from "@/lib/errorMessages";

const COMMON_EVENTS = [
  "task.completed",
  "task.overdue",
  "user.level_up",
  "user.achievement_unlocked",
  "attendance.check_in",
  "quest.completed",
  "kudos.given",
  "test.ping",
];

function generateSecret(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function WebhookSubscriptionNew() {
  const navigate = useNavigate();
  const { goBack } = useSmartBack("/admin/webhooks");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState(() => generateSecret());
  const [copied, setCopied] = useState(false);
  const [events, setEvents] = useState<string[]>([]);
  const [customEvent, setCustomEvent] = useState("");
  const [timeout, setTimeoutSec] = useState(30);
  const [retryCount, setRetryCount] = useState(3);
  const [headersText, setHeadersText] = useState("{}");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);


  // Assinatura ja criada: salvar de novo duplicaria o webhook, entao nada a
  // confirmar ao sair.
  const [assinaturaCriada, setAssinaturaCriada] = useState(false);
  const temConteudo = !assinaturaCriada && (name.trim() !== "" || url.trim() !== "" || events.length > 0);
  const [dialogoDescarteAberto, setDialogoDescarteAberto] = useState(false);
  const { registrarInterceptador, continuarNavegacao, cancelarNavegacao, registrarSaidaPendente } = useNavigationGuardContext();
  const fecharDialogoDescarte = useCallback((aberto: boolean) => {
    setDialogoDescarteAberto(aberto);
    // Esc e clique fora "cancelam" a navegacao que o router interceptou.
    if (!aberto) cancelarNavegacao();
  }, [cancelarNavegacao]);

  useEffect(() => {
    if (!temConteudo) return;
    return registrarInterceptador(() => setDialogoDescarteAberto(true));
  }, [temConteudo, registrarInterceptador]);

  // Dialogo aberto libera a saida ja barrada (Voltar do app ou rota guardada
  // pelo router); fechar pelo Esc volta a barrar.
  useEffect(() => {
    registrarSaidaPendente(dialogoDescarteAberto);
  }, [dialogoDescarteAberto, registrarSaidaPendente]);

  // Saida ja confirmada no dialogo.
  const [saindo, setSaindo] = useState(false);
  const descartarESair = () => {
    setDialogoDescarteAberto(false);
    setAssinaturaCriada(true);
    setSaindo(true);
  };

  // Limpar a sujeira no mesmo clique que fecha o dialogo ainda deixa o router
  // com o bloqueio antigo ate o proximo render; por isso a saida acontece
  // depois, ja sem nada para barrar.
  useEffect(() => {
    if (!saindo) return;
    continuarNavegacao();
    goBack();
  }, [saindo, continuarNavegacao, goBack]);

  const headersValid = useMemo(() => {
    try {
      const parsed = JSON.parse(headersText || "{}");
      return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed);
    } catch {
      return false;
    }
  }, [headersText]);

  const urlValid = useMemo(() => {
    try {
      const u = new URL(url);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }, [url]);

  const toggleEvent = (evt: string) => {
    setEvents((prev) => (prev.includes(evt) ? prev.filter((e) => e !== evt) : [...prev, evt]));
  };

  const addCustomEvent = () => {
    const v = customEvent.trim();
    if (!v) return;
    if (!events.includes(v)) setEvents((prev) => [...prev, v]);
    setCustomEvent("");
  };

  const copySecret = async () => {
    await navigator.clipboard.writeText(secret);
    setCopied(true);
    toast.success("Secret copiado — guarde em local seguro (não será exibido novamente)");
    setTimeout(() => setCopied(false), 2000);
  };

  const canSave = name.trim().length >= 3 && urlValid && headersValid && events.length > 0 && secret.length >= 32 && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const headers = JSON.parse(headersText || "{}");
      const { data, error } = await supabase
        .from("webhook_subscriptions")
        .insert({
          name: name.trim(),
          url: url.trim(),
          secret,
          events,
          timeout_seconds: Math.max(5, Math.min(120, timeout)),
          retry_count: Math.max(0, Math.min(10, retryCount)),
          headers,
          is_active: isActive,
        })
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data?.id) throw new Error("A assinatura foi criada, mas o identificador nao retornou. Recarregue a lista de webhooks.");
      toast.success("Assinatura criada com sucesso");
      setAssinaturaCriada(true);
      // replace: o formulario de criacao nao deve voltar com o Voltar.
      navigate(`/admin/webhooks/${data.id}`, { replace: true });
    } catch (e) {
      toast.error(`Falha ao criar: ${getErrorMessage(e)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="container mx-auto px-4 py-8 max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <BackLink to="/admin/webhooks" />
      </div>

      <header className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
          <Webhook className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Nova assinatura de Webhook</h1>
          <p className="text-sm text-muted-foreground">Configure endpoint, eventos e credenciais HMAC.</p>
        </div>
      </header>

      <Card>
        <CardHeader><CardTitle className="text-base">Identificação</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="name">Nome</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Zapp · Produção" />
          </div>
          <div>
            <Label htmlFor="url">URL de destino</Label>
            <Input id="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://exemplo.com/webhooks/taskgifts" />
            {url && !urlValid && <p className="text-xs text-destructive mt-1">URL inválida (use http/https).</p>}
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <Label htmlFor="active" className="cursor-pointer">Assinatura ativa</Label>
              <p className="text-xs text-muted-foreground">Desative para pausar entregas sem excluir.</p>
            </div>
            <Switch id="active" checked={isActive} onCheckedChange={setIsActive} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><KeyRound className="w-4 h-4" />Secret HMAC</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Este valor é usado para assinar o header <code className="text-foreground">X-Signature</code> (HMAC-SHA256). Copie e guarde em local seguro — depois de salvo, você não conseguirá vê-lo novamente.
          </p>
          <div className="flex items-center gap-2">
            <Input readOnly value={secret} className="font-mono text-xs" />
            <Button variant="outline" size="sm" onClick={copySecret} aria-label="Copiar segredo" className="shrink-0">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setSecret(generateSecret())} className="shrink-0" title="Gerar novo secret" aria-label="Gerar novo segredo">
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Eventos ({events.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {COMMON_EVENTS.map((evt) => {
              const active = events.includes(evt);
              return (
                <button
                  key={evt}
                  type="button"
                  onClick={() => toggleEvent(evt)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-transparent hover:bg-muted border-border text-muted-foreground"
                  }`}
                >
                  {evt}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <Input
              value={customEvent}
              onChange={(e) => setCustomEvent(e.target.value)}
              aria-label="Nome do evento personalizado"
              placeholder="evento.customizado"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustomEvent(); } }}
            />
            <Button variant="outline" onClick={addCustomEvent} disabled={!customEvent.trim()}>Adicionar</Button>
          </div>
          {events.filter((e) => !COMMON_EVENTS.includes(e)).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {events.filter((e) => !COMMON_EVENTS.includes(e)).map((e) => (
                <Badge key={e} variant="secondary" className="cursor-pointer" onClick={() => toggleEvent(e)}>
                  {e} ✕
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Entrega</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="timeout">Timeout (s)</Label>
              <Input id="timeout" type="number" min={5} max={120} value={timeout} onChange={(e) => setTimeoutSec(Number(e.target.value))} />
            </div>
            <div>
              <Label htmlFor="retry">Tentativas</Label>
              <Input id="retry" type="number" min={0} max={10} value={retryCount} onChange={(e) => setRetryCount(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <Label htmlFor="headers">Headers adicionais (JSON)</Label>
            <Textarea
              id="headers"
              value={headersText}
              onChange={(e) => setHeadersText(e.target.value)}
              rows={4}
              className={`font-mono text-xs ${!headersValid ? "border-destructive" : ""}`}
              aria-label="Cabeçalhos personalizados"
              placeholder='{"X-Custom-Header": "valor"}'
            />
            {!headersValid && <p className="text-xs text-destructive mt-1">JSON inválido (deve ser objeto).</p>}
          </div>
        </CardContent>
      </Card>

      {/* Barra de ação que gruda no rodapé da viewport. O `bottom-4` antigo
          deixava 16px de buraco por onde o último campo aparecia, e em 375px os
          dois botões não cabiam lado a lado. */}
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col-reverse items-stretch gap-2 rounded-xl border bg-background/95 p-3 backdrop-blur sm:-mx-0 sm:flex-row sm:items-center sm:justify-end">
        <Button variant="ghost" onClick={goBack} className="sm:w-auto">Cancelar</Button>
        <Button onClick={save} disabled={!canSave} className="sm:w-auto">
          <Save className="w-4 h-4 mr-2" />
          {saving ? "Salvando…" : "Criar assinatura"}
        </Button>
      </div>

      <AlertDialog open={dialogoDescarteAberto} onOpenChange={fecharDialogoDescarte}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar alterações?</AlertDialogTitle>
            <AlertDialogDescription>
              A assinatura de webhook ainda não foi criada. O que você preencheu será perdido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuar editando</AlertDialogCancel>
            <AlertDialogAction onClick={descartarESair}>Descartar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

export default comRegiaoPrincipal(WebhookSubscriptionNew);
