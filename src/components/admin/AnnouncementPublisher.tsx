import { useState } from "react";
import { motion } from "framer-motion";
import {
  Megaphone,
  Plus,
  Edit2,
  Trash2,
  Save,
  X,
  Pin,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import type { Announcement } from "@/services/announcementsService";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useDirtyDialog } from "@/hooks/useUnsavedChanges";
import { useFormTelemetry } from "@/hooks/useFormTelemetry";

const emptyForm = {
  title: "",
  content: "",
  category: "general",
  is_pinned: false,
  expires_at: "",
};

export function AnnouncementPublisher() {
  const {
    announcements,
    isLoading,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    isCreating,
  } = useAnnouncements();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [excluirAnuncio, setExcluirAnuncio] = useState<Announcement | null>(
    null,
  );

  const closeDialog = () => {
    setIsDialogOpen(false);
    setEditingId(null);
    setFormData(emptyForm);
  };

  const rascunhoSujo =
    formData.title.trim() !== "" ||
    formData.content.trim() !== "" ||
    formData.expires_at !== "";
  const telemetria = useFormTelemetry("announcement_publisher", {
    dirty: rascunhoSujo,
  });
  const { onOpenChange: aoFecharDialogo, confirmDialog: avisoDescartar } =
    useDirtyDialog(rascunhoSujo, {
      close: closeDialog,
      title: "Descartar o anúncio?",
      description:
        "O título e o texto que você escreveu não foram publicados e serão perdidos.",
      confirmText: "Descartar",
    });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    telemetria.iniciar("title");
    const payload = {
      title: formData.title,
      content: formData.content,
      category: formData.category as
        "general" | "urgent" | "event" | "policy" | "achievement",
      is_pinned: formData.is_pinned,
      expires_at: formData.expires_at || undefined,
    };

    if (editingId) {
      updateAnnouncement(
        { id: editingId, updates: payload },
        {
          onSuccess: () => {
            telemetria.enviado();
            closeDialog();
          },
          onError: () => telemetria.falhou("title"),
        },
      );
    } else {
      createAnnouncement(payload, {
        onSuccess: () => {
          telemetria.enviado();
          closeDialog();
        },
        onError: () => telemetria.falhou("title"),
      });
    }
  };

  const handleEdit = (announcement: Announcement) => {
    setEditingId(announcement.id);
    setFormData({
      title: announcement.title,
      content: announcement.content,
      category: announcement.category,
      is_pinned: announcement.is_pinned,
      expires_at: announcement.expires_at
        ? announcement.expires_at.slice(0, 10)
        : "",
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (announcement: Announcement) => {
    setExcluirAnuncio(announcement);
  };

  const categoryColors: Record<string, string> = {
    general: "bg-blue-500/10 text-blue-500",
    urgent: "bg-destructive/10 text-destructive",
    event: "bg-purple-500/10 text-purple-500",
    achievement: "bg-success/10 text-success",
    policy: "bg-warning/10 text-warning-strong",
  };

  const categoryLabels: Record<string, string> = {
    general: "Geral",
    urgent: "Urgente",
    event: "Evento",
    achievement: "Conquista",
    policy: "Política",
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

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Anúncios</h2>
          <p className="text-muted-foreground">
            Publique comunicados para toda a empresa
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={aoFecharDialogo}>
          <DialogTrigger asChild>
            <Button
              className="gap-2"
              onClick={() => {
                setEditingId(null);
                setIsDialogOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              Novo anúncio
            </Button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>
                {editingId ? "Editar Anúncio" : "Novo anúncio"}
              </DialogTitle>
            </DialogHeader>
            <form
              onSubmit={handleSubmit}
              onFocus={() => telemetria.iniciar("title")}
              className="space-y-4"
            >
              <div>
                <Label htmlFor="title">Título</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  placeholder="Título do anúncio"
                  required
                />
              </div>
              <div>
                <Label htmlFor="content">Conteúdo</Label>
                <Textarea
                  id="content"
                  value={formData.content}
                  onChange={(e) =>
                    setFormData({ ...formData, content: e.target.value })
                  }
                  placeholder="Escreva o conteúdo do anúncio..."
                  rows={4}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="category">Categoria</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) =>
                      setFormData({ ...formData, category: value })
                    }
                  >
                    <SelectTrigger id="category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">Geral</SelectItem>
                      <SelectItem value="urgent">Urgente</SelectItem>
                      <SelectItem value="event">Evento</SelectItem>
                      <SelectItem value="achievement">Conquista</SelectItem>
                      <SelectItem value="policy">Política</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="expires_at">Expira em</Label>
                  <Input
                    id="expires_at"
                    type="date"
                    value={formData.expires_at}
                    onChange={(e) =>
                      setFormData({ ...formData, expires_at: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="pinned">Fixar no topo</Label>
                <Switch
                  id="pinned"
                  checked={formData.is_pinned}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_pinned: checked })
                  }
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={closeDialog}>
                  <X className="w-4 h-4 mr-2" />
                  Cancelar
                </Button>
                <Button type="submit" disabled={isCreating}>
                  <Save className="w-4 h-4 mr-2" />
                  {editingId
                    ? "Salvar"
                    : isCreating
                      ? "Publicando..."
                      : "Publicar"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        {avisoDescartar}
      </div>

      {announcements.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Megaphone className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nenhum anúncio</h3>
            <p className="text-muted-foreground mb-4">
              Publique seu primeiro comunicado
            </p>
            <Button
              onClick={() => {
                setEditingId(null);
                setFormData(emptyForm);
                setIsDialogOpen(true);
              }}
            >
              <Plus className="w-4 h-4 mr-2" />
              Criar anúncio
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {announcements.map((announcement, index) => (
            <motion.div
              key={announcement.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="hover:border-primary/40 transition-colors">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      {announcement.is_pinned && (
                        <Pin className="w-4 h-4 text-primary mt-1" />
                      )}
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <CardTitle className="text-base">
                            {announcement.title}
                          </CardTitle>
                          <Badge
                            className={categoryColors[announcement.category]}
                            variant="secondary"
                          >
                            {categoryLabels[announcement.category]}
                          </Badge>
                        </div>
                        <CardDescription className="text-xs">
                          Publicado em{" "}
                          {format(
                            new Date(
                              announcement.published_at ||
                                announcement.created_at,
                            ),
                            "dd/MM/yyyy 'às' HH:mm",
                            { locale: ptBR },
                          )}
                          {announcement.expires_at && (
                            <>
                              {" "}
                              · Expira em{" "}
                              {format(
                                new Date(announcement.expires_at),
                                "dd/MM/yyyy",
                                { locale: ptBR },
                              )}
                            </>
                          )}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Editar anúncio ${announcement.title}`}
                        onClick={() => handleEdit(announcement)}
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Excluir anúncio ${announcement.title}`}
                        onClick={() => handleDelete(announcement)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {announcement.content}
                  </p>
                  <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {announcement.view_count} visualizações
                    </span>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={!!excluirAnuncio}
        onOpenChange={(open) => !open && setExcluirAnuncio(null)}
        title="Excluir anúncio?"
        description={`O anúncio "${excluirAnuncio?.title ?? ""}" deixa de aparecer para todos.`}
        confirmText="Excluir anúncio"
        cancelText="Manter"
        variant="danger"
        onConfirm={() => {
          if (!excluirAnuncio) return;
          deleteAnnouncement(excluirAnuncio.id);
          setExcluirAnuncio(null);
        }}
        onCancel={() => setExcluirAnuncio(null)}
      />
    </>
  );
}
