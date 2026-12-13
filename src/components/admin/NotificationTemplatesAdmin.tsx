import { useMemo, useState } from "react";
import { Bell, Pencil, RotateCcw, Save, Search, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/empty-state";
import { Textarea } from "@/components/ui/textarea";
import { useNotificationTemplates } from "@/hooks/useNotificationTemplates";
import { aplicarVariaveis, CHAVES_EMITIDAS, type NotificationTemplate } from "@/services/notificationTemplatesService";
import { notificationsService } from "@/services/notificationsService";
import { useAuth } from "@/hooks/useAuth";

const textoPadrao = (t: NotificationTemplate) => ({
  subject_template: t.subject_template ?? "",
  body_template: t.body_template ?? "",
});

/** Preview com valores de exemplo, para o admin ver como a mensagem chega. */
function valoresDeExemplo(template: NotificationTemplate): Record<string, string> {
  const vars = template.variables ?? [];
  const exemplo: Record<string, string> = {};
  vars.forEach((v) => {
    if (/level|amount|xp|days|rank|position/i.test(v)) exemplo[v] = "3";
    else if (/date|due/i.test(v)) exemplo[v] = "15/01/2027";
    else if (/name/i.test(v)) exemplo[v] = "Ana";
    else exemplo[v] = "exemplo";
  });
  return exemplo;
}

export function NotificationTemplatesAdmin() {
  const { templates, isLoading, error, recarregar, salvar, alternarAtivo } = useNotificationTemplates();
  const { user } = useAuth();
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<NotificationTemplate | null>(null);
  const [rascunho, setRascunho] = useState({ subject_template: "", body_template: "" });
  const [enviandoTeste, setEnviandoTeste] = useState(false);

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return templates;
    return templates.filter(
      (t) =>
        t.key.toLowerCase().includes(termo) ||
        t.name.toLowerCase().includes(termo) ||
        (t.category ?? "").toLowerCase().includes(termo),
    );
  }, [templates, busca]);

  const abrirEdicao = (template: NotificationTemplate) => {
    setEditando(template);
    setRascunho(textoPadrao(template));
  };

  const fecharEdicao = () => {
    setEditando(null);
    setRascunho({ subject_template: "", body_template: "" });
  };

  const enviarTeste = async () => {
    if (!editando || !user?.id) return;
    setEnviandoTeste(true);
    try {
      await notificationsService.create({
        user_id: user.id,
        type: editando.key,
        title: aplicarVariaveis(rascunho.subject_template || editando.name, valoresDeExemplo(editando)),
        message: aplicarVariaveis(rascunho.body_template, valoresDeExemplo(editando)),
        data: { teste: true, template: editando.key },
      });
    } finally {
      setEnviandoTeste(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Carregando modelos de notificação…
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Modelos de notificação</CardTitle>
          <CardDescription>Não foi possível carregar os modelos.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-destructive">{error.message}</p>
          <Button variant="outline" onClick={() => recarregar()}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Tentar novamente
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="gap-1">
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Modelos de notificação
          </CardTitle>
          <CardDescription>
            O texto enviado ao colaborador vem daqui. Sem modelo ativo para a chave, o sistema usa o texto padrão do
            código — desativar um modelo nunca deixa de notificar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por chave, nome ou categoria"
              className="pl-9"
              aria-label="Buscar modelo de notificação"
            />
          </div>
        </CardContent>
      </Card>

      {lista.length === 0 ? (
        <EmptyState
          variant={busca ? "no-results" : "no-data"}
          icon={Bell}
          title={busca ? `Nenhum modelo para "${busca}"` : "Nenhum modelo cadastrado"}
          description={busca ? "Tente outro termo ou limpe a busca." : "Os modelos padrao aparecem aqui depois da primeira sincronizacao."}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {lista.map((template) => {
            const emissor = CHAVES_EMITIDAS[template.key];
            return (
              <Card key={template.id}>
                <CardHeader className="gap-2 pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{template.name}</CardTitle>
                      <CardDescription className="truncate font-mono text-xs">{template.key}</CardDescription>
                    </div>
                    <Switch
                      checked={Boolean(template.is_active)}
                      onCheckedChange={() => alternarAtivo.mutate(template)}
                      aria-label={`Ativar modelo ${template.name}`}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {template.category && <Badge variant="secondary">{template.category}</Badge>}
                    <Badge variant={template.is_active ? "default" : "outline"}>
                      {template.is_active ? "ativo" : "desativado"}
                    </Badge>
                    {emissor ? (
                      <Badge variant="outline" className="font-mono text-xs">
                        emite como “{emissor}”
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="text-xs">
                        sem emissor no código
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm font-medium">{template.subject_template || "(sem assunto)"}</p>
                  <p className="line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">
                    {template.body_template}
                  </p>
                  {template.variables && template.variables.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Variáveis: {template.variables.map((v) => `{{${v}}}`).join(", ")}
                    </p>
                  )}
                  <Button variant="outline" size="sm" onClick={() => abrirEdicao(template)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Editar texto
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={Boolean(editando)} onOpenChange={(aberto) => { if (!aberto) fecharEdicao(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editando?.name}</DialogTitle>
            <DialogDescription>
              Chave <span className="font-mono">{editando?.key}</span>. Use as variáveis entre chaves duplas; variável
              desconhecida é mantida no texto para você ver o que faltou.
            </DialogDescription>
          </DialogHeader>

          {editando && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="tpl-assunto">Assunto</Label>
                <Input
                  id="tpl-assunto"
                  value={rascunho.subject_template}
                  onChange={(e) => setRascunho((r) => ({ ...r, subject_template: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tpl-corpo">Corpo</Label>
                <Textarea
                  id="tpl-corpo"
                  rows={6}
                  value={rascunho.body_template}
                  onChange={(e) => setRascunho((r) => ({ ...r, body_template: e.target.value }))}
                />
              </div>
              <div className="rounded-md border bg-muted/40 p-3">
                <p className="mb-1 text-xs font-medium text-muted-foreground">Pré-visualização com valores de exemplo</p>
                <p className="text-sm font-medium">
                  {aplicarVariaveis(rascunho.subject_template || editando.name, valoresDeExemplo(editando))}
                </p>
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {aplicarVariaveis(rascunho.body_template, valoresDeExemplo(editando))}
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="ghost"
              onClick={enviarTeste}
              disabled={!editando || !user?.id || enviandoTeste}
              title="Envia uma notificação de teste só para você"
            >
              <Send className="mr-2 h-4 w-4" />
              {enviandoTeste ? "Enviando…" : "Enviar teste para mim"}
            </Button>
            <Button variant="outline" onClick={fecharEdicao}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (!editando) return;
                salvar.mutate(
                  { id: editando.id, patch: rascunho },
                  { onSuccess: () => fecharEdicao() },
                );
              }}
              disabled={salvar.isPending}
            >
              <Save className="mr-2 h-4 w-4" />
              {salvar.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default NotificationTemplatesAdmin;
