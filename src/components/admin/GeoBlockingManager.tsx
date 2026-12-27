import { useState } from "react";
import { useGeoBlocking } from "@/hooks/useGeoBlocking";
import { geoBlockingService } from "@/services/geoBlockingService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Globe, Plus, Trash2, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * Configuração do geobloqueio. A regra vive no banco (`geo_settings` +
 * `geo_allowed_countries`) e é aplicada pela edge `verify-ip`; esta tela é o
 * único lugar que liga o recurso — sem ela, a allowlist de países não tinha
 * efeito nenhum.
 */
export function GeoBlockingManager() {
  const {
    settings,
    countries,
    accessLogs,
    isLoading,
    settingsError,
    countriesError,
    logsError,
    updateSettings,
    isSavingSettings,
    addCountry,
    isAddingCountry,
    toggleCountry,
    deleteCountry,
    refetch,
  } = useGeoBlocking();

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [novoCodigo, setNovoCodigo] = useState("");
  const [novoNome, setNovoNome] = useState("");
  const [erroFormulario, setErroFormulario] = useState<string | null>(null);

  const ativos = countries.filter((pais) => pais.is_active).length;
  const ligado = settings?.is_enabled === true;

  const alterarConfiguracao = (campo: 'is_enabled' | 'block_unknown_countries' | 'log_all_access', valor: boolean) => {
    void updateSettings({ [campo]: valor });
  };

  const handleAddCountry = async () => {
    if (!geoBlockingService.validateCountryCode(novoCodigo)) {
      setErroFormulario('Use o código do país com 2 letras (ex.: BR, US, PT).');
      return;
    }
    if (novoNome.trim().length < 2) {
      setErroFormulario('Informe o nome do país.');
      return;
    }
    setErroFormulario(null);
    await addCountry({ code: novoCodigo, name: novoNome });
    setNovoCodigo("");
    setNovoNome("");
    setIsAddDialogOpen(false);
  };

  if (settingsError) {
    return (
      <Alert variant="destructive">
        <ShieldAlert className="h-4 w-4" />
        <AlertTitle>Não foi possível ler a configuração de geobloqueio</AlertTitle>
        <AlertDescription>
          O acesso por país não pode ser editado agora. Tente novamente em instantes.
          <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-2 gap-2">
            <RefreshCw className="h-4 w-4" />
            Tentar de novo
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-medium">Bloqueio por país</h3>
            <p className="text-sm text-muted-foreground">
              Aplicado pela verificação de acesso antes de qualquer outra regra de IP.
            </p>
          </div>
          <Badge variant={ligado ? "default" : "secondary"}>
            {ligado ? "Ligado" : "Desligado"}
          </Badge>
        </div>

        <div className="flex items-start justify-between gap-4 rounded-md border p-3">
          <div className="space-y-1">
            <Label htmlFor="geo-ativo">Ativar bloqueio por país</Label>
            <p className="text-sm text-muted-foreground">
              Desligado, nenhum país é bloqueado — a lista abaixo fica só como registro.
            </p>
          </div>
          <Switch
            id="geo-ativo"
            aria-label="Ativar bloqueio por país"
            checked={ligado}
            disabled={isSavingSettings || !settings}
            onCheckedChange={(valor) => alterarConfiguracao('is_enabled', valor)}
          />
        </div>

        <div className="flex items-start justify-between gap-4 rounded-md border p-3">
          <div className="space-y-1">
            <Label htmlFor="geo-desconhecido">Bloquear países não identificados</Label>
            <p className="text-sm text-muted-foreground">
              Vale quando a rede não informa a origem (VPN, proxy ou Tor). Ligado junto com o bloqueio,
              visitantes sem país identificado são recusados.
            </p>
          </div>
          <Switch
            id="geo-desconhecido"
            aria-label="Bloquear países não identificados"
            checked={settings?.block_unknown_countries ?? false}
            disabled={isSavingSettings || !settings}
            onCheckedChange={(valor) => alterarConfiguracao('block_unknown_countries', valor)}
          />
        </div>

        <div className="flex items-start justify-between gap-4 rounded-md border p-3">
          <div className="space-y-1">
            <Label htmlFor="geo-logs">Registrar todos os acessos verificados</Label>
            <p className="text-sm text-muted-foreground">
              Ainda sem efeito: a verificação grava no histórico abaixo só as recusas.
            </p>
          </div>
          <Switch
            id="geo-logs"
            aria-label="Registrar todos os acessos verificados"
            checked={settings?.log_all_access ?? false}
            disabled={isSavingSettings || !settings}
            onCheckedChange={(valor) => alterarConfiguracao('log_all_access', valor)}
          />
        </div>

        {!ligado && (
          <Alert>
            <ShieldCheck className="h-4 w-4" />
            <AlertTitle>Bloqueio inativo</AlertTitle>
            <AlertDescription>
              Enquanto estiver desligado, o acesso de qualquer país continua liberado. Ligue a chave
              acima para valer ({ativos} país(es) na lista de permitidos).
            </AlertDescription>
          </Alert>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-medium">Países permitidos ({ativos} de {countries.length})</h3>
            <p className="text-sm text-muted-foreground">
              Com o bloqueio ligado, só os países ativos aqui entram.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => refetch()} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Atualizar
            </Button>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-2">
                  <Plus className="h-4 w-4" />
                  Liberar país
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Liberar país</DialogTitle>
                  <DialogDescription>
                    Use o código de 2 letras (ISO 3166-1), como BR, US ou PT.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="geo-novo-codigo">Código</Label>
                    <Input
                      id="geo-novo-codigo"
                      value={novoCodigo}
                      maxLength={2}
                      placeholder="BR"
                      onChange={(evento) => setNovoCodigo(evento.target.value.toUpperCase())}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="geo-novo-nome">Nome do país</Label>
                    <Input
                      id="geo-novo-nome"
                      value={novoNome}
                      placeholder="Brasil"
                      onChange={(evento) => setNovoNome(evento.target.value)}
                    />
                  </div>
                  {erroFormulario && <p className="text-sm text-destructive">{erroFormulario}</p>}
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={() => void handleAddCountry()} disabled={isAddingCountry}>
                    {isAddingCountry ? "Liberando..." : "Liberar"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {countriesError ? (
          <p className="text-sm text-destructive">Não foi possível carregar os países.</p>
        ) : countries.length === 0 ? (
          <EmptyState
            compact
            icon={Globe}
            title="Nenhum país na lista"
            description="Com o bloqueio ligado, nenhum visitante identificado entraria. Libere os países com acesso."
            action={{ label: "Liberar país", onClick: () => setIsAddDialogOpen(true) }}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>País</TableHead>
                <TableHead>Permitido</TableHead>
                <TableHead>Criado</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {countries.map((pais) => (
                <TableRow key={pais.id}>
                  <TableCell className="font-mono">{pais.country_code}</TableCell>
                  <TableCell>{pais.country_name}</TableCell>
                  <TableCell>
                    <Switch
                      aria-label={`Permitir ${pais.country_name}`}
                      checked={pais.is_active}
                      onCheckedChange={(valor) => void toggleCountry({ id: pais.id, isActive: valor })}
                    />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(pais.created_at), "dd/MM/yyyy", { locale: ptBR })}
                  </TableCell>
                  <TableCell className="text-right">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label={`Remover ${pais.country_name}`}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remover {pais.country_name}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Com o bloqueio ligado, visitantes deste país deixam de entrar.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => void deleteCountry(pais.id)}>
                            Remover
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <div className="space-y-3">
        <div>
          <h3 className="font-medium">Últimos acessos ({accessLogs.length})</h3>
          <p className="text-sm text-muted-foreground">
            Só as recusas são registradas pela verificação de acesso.
          </p>
        </div>
        {logsError ? (
          <p className="text-sm text-destructive">Não foi possível carregar o histórico.</p>
        ) : accessLogs.length === 0 ? (
          <EmptyState
            compact
            title="Nenhuma recusa registrada ainda"
            description={
              ligado
                ? "Aparece aqui quando a verificação barrar o acesso de um país fora da lista."
                : "Com o bloqueio desligado, nenhum país é recusado. Ligue o bloqueio por país para registrar recusas."
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quando</TableHead>
                <TableHead>País</TableHead>
                <TableHead>Resultado</TableHead>
                <TableHead>Motivo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accessLogs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(log.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                  </TableCell>
                  <TableCell>
                    {log.country_code
                      ? `${log.country_code}${log.country_name ? ` — ${log.country_name}` : ""}`
                      : "não identificado"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={log.was_allowed ? "secondary" : "destructive"}>
                      {log.was_allowed ? "Liberado" : "Recusado"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{log.reason || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
