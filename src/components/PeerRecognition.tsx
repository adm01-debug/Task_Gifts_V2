import { useState, forwardRef, useCallback, useMemo, useRef, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/ui/responsive-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useKudosBadges, useRecentKudos, useGiveKudos } from "@/hooks/useKudos";
import { useProfiles } from "@/hooks/useProfiles";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { SkeletonKudosList } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { kudosMessageSchema } from "@/lib/validations";
import { useFuseSearch, SEARCH_PRESETS } from "@/hooks/useFuseSearch";
import { useFlow } from "@/hooks/useFlow";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import type { KudosBadge } from "@/services/kudosService";

interface GiveKudosFormProps {
  onSuccess: () => void;
}

const GiveKudosForm = forwardRef<HTMLDivElement, GiveKudosFormProps>(({ onSuccess }, ref) => {
  const { user } = useAuth();
  const { isOffline } = useOnlineStatus();
  // Etapa 199: funil do kudos — do envio ate' o reconhecimento publicado.
  const funilDoKudos = useFlow("kudos");
  const { data: badges = [] } = useKudosBadges();
  const { data: profiles = [] } = useProfiles();
  
  const [selectedBadge, setSelectedBadge] = useState<KudosBadge | null>(null);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const otherUsers = useMemo(() => profiles.filter(p => p.id !== user?.id), [profiles, user?.id]);
  const selectedName = useMemo(
    () => otherUsers.find((p) => p.id === selectedUser)?.display_name ?? "",
    [otherUsers, selectedUser],
  );
  const enviandoRef = useRef(false);
  const ultimoEnvio = useRef<Parameters<ReturnType<typeof useGiveKudos>["mutate"]>[0] | null>(null);
  const giveKudos = useGiveKudos({
    onReenviar: () => {
      if (ultimoEnvio.current) giveKudos.mutate(ultimoEnvio.current);
    },
  });
  const searchResults = useFuseSearch(otherUsers, ['display_name', 'email'], searchQuery, { ...SEARCH_PRESETS.loose, limit: 20 });
  const filteredUsers = searchResults.map(r => r.item);

  const validateMessage = useCallback((value: string) => {
    const result = kudosMessageSchema.safeParse(value);
    if (!result.success) {
      setMessageError(result.error.issues[0].message);
      return false;
    }
    setMessageError(null);
    return true;
  }, []);

  const handleSubmit = useCallback(() => {
    if (giveKudos.isPending || enviandoRef.current) return;
    if (!user?.id || !selectedUser) return;
    if (!validateMessage(message)) return;

    ultimoEnvio.current = {
      from_user_id: user.id,
      to_user_id: selectedUser,
      toName: selectedName,
      badge_id: selectedBadge?.id ?? null,
      message: message.trim(),
      is_public: true,
    };
    // Duplo toque nao pode publicar dois kudos: o flag fecha a janela antes do render.
    enviandoRef.current = true;
    funilDoKudos.start();
    giveKudos.mutate(ultimoEnvio.current, {
      onSettled: () => { enviandoRef.current = false; },
      onSuccess: () => {
        ultimoEnvio.current = null;
        setSelectedBadge(null);
        setSelectedUser(null);
        setMessage("");
        funilDoKudos.done();
        onSuccess();
      },
      // Sem isto, falha no envio contava como abandono no funil.
      onError: (erro: unknown) => {
        funilDoKudos.fail(erro instanceof Error ? erro.message.slice(0, 80) : "desconhecido");
      },
    });
  }, [user?.id, selectedUser, selectedName, message, selectedBadge?.id, giveKudos, onSuccess, validateMessage, funilDoKudos]);

  return (
    <div ref={ref} className="space-y-4">
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto pr-1">
        {badges.map((badge) => (
          <button
            key={badge.id}
            type="button"
            onClick={() => setSelectedBadge(badge)}
            aria-pressed={selectedBadge?.id === badge.id}
            title={`${badge.name} · +${badge.xp_value} XP`}
            className={cn(
              "p-2 rounded border text-center flex flex-col items-center gap-1",
              selectedBadge?.id === badge.id ? "bg-primary/10 border-primary" : "border-border hover:border-primary/50",
            )}
          >
            <span className="text-xl">{badge.icon}</span>
            <span className="text-caption leading-tight text-muted-foreground line-clamp-2">{badge.name}</span>
            <span className="text-caption font-semibold text-primary">+{badge.xp_value} XP</span>
          </button>
        ))}
      </div>
      <Label htmlFor="kudos-para">Para quem?</Label>
      <Input
        id="kudos-para"
        type="text"
        role="combobox"
        aria-expanded={filteredUsers.length > 0}
        aria-controls="kudos-resultados"
        placeholder="Para quem?"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="text-sm"
      />
      <ScrollArea className="h-32">
        <div
          id="kudos-resultados"
          role="listbox"
          aria-label="Colegas encontrados"
          aria-live="polite"
        >
        {filteredUsers.slice(0, 5).map(p => (
           <button
             key={p.id}
             type="button"
             role="option"
             aria-selected={selectedUser === p.id}
             onClick={() => setSelectedUser(p.id)}
             className={cn("w-full p-2 flex items-center justify-between gap-2 text-left text-sm rounded", selectedUser === p.id ? "bg-primary/10 font-medium" : "hover:bg-muted")}
           >
             <span>{p.display_name}</span>
             {selectedUser === p.id && <span className="text-caption text-primary">destinatário</span>}
           </button>
        ))}
        </div>
      </ScrollArea>
      <Label htmlFor="kudos-mensagem">Mensagem</Label>
      <Textarea
        id="kudos-mensagem"
        placeholder="Mensagem..."
        value={message}
        onChange={e => {
          setMessage(e.target.value);
          if (messageError) setMessageError(null);
        }}
        maxLength={500}
        aria-invalid={!!messageError}
        aria-describedby={messageError ? "kudos-msg-erro" : undefined}
        className="text-sm"
      />
      {messageError && (
        <p id="kudos-msg-erro" role="alert" className="text-sm text-destructive">
          {messageError}
        </p>
      )}
      {giveKudos.isError && (
        <p role="status" className="text-sm text-muted-foreground">
          Seu texto foi mantido. Use “Tentar de novo” no aviso para reenviar.
        </p>
      )}
      <Button
        onClick={handleSubmit}
        disabled={isOffline || !selectedUser || !message.trim() || giveKudos.isPending}
        className="w-full"
      >
        {isOffline
          ? "Sem conexão"
          : giveKudos.isPending
            ? "Enviando…"
            : selectedName
              ? `Enviar kudos para ${selectedName} (visível no feed)`
              : "Escolha um colega para enviar"}
      </Button>
    </div>
  );
});
GiveKudosForm.displayName = "GiveKudosForm";

const PeerRecognitionComponent = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { data: recentKudos = [], isLoading } = useRecentKudos(10);
  const { data: profiles = [] } = useProfiles();

  const getProfileName = (userId: string) => profiles.find(p => p.id === userId)?.display_name || "Usuário";

  if (isLoading) return <SkeletonKudosList count={3} />;

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="p-4 pb-2 flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <Heart className="h-4 w-4 text-pink-500" />
          <CardTitle className="text-sm">Kudos</CardTitle>
        </div>
        <ResponsiveDialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <ResponsiveDialogTrigger asChild><Button size="icon-xs" variant="ghost" className="h-7 w-auto px-2 text-caption">Dar kudos</Button></ResponsiveDialogTrigger>
          <ResponsiveDialogContent>
            <ResponsiveDialogHeader>
              <ResponsiveDialogTitle>Dar kudos</ResponsiveDialogTitle>
              <ResponsiveDialogDescription className="sr-only">Escolha a pessoa e escreva o reconhecimento.</ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            <GiveKudosForm onSuccess={() => setDialogOpen(false)} />
          </ResponsiveDialogContent>
        </ResponsiveDialog>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-y-auto max-h-[300px]">
        {recentKudos.length === 0 ? <EmptyState icon={Users} title="Sem kudos" compact /> : (
          <div className="divide-y divide-border">
            {recentKudos.map((k) => (
              <div key={k.id} className="p-3 text-caption">
                <p><strong>{getProfileName(k.from_user_id)}</strong> → {getProfileName(k.to_user_id)}</p>
                <p className="text-muted-foreground mt-0.5 line-clamp-2">{k.message}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export const PeerRecognitionLazy = memo(PeerRecognitionComponent);
export const PeerRecognition = PeerRecognitionLazy;
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
