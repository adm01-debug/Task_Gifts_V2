import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Users,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useDepartments } from "@/hooks/useDepartments";
import {
  zappMensagensService,
  type GrupoTrabalho,
  type MensagemZapp,
  type ResultadoEnvioZapp,
  type StatusMensagemZapp,
} from "@/services/zappMensagensService";
import { getErrorMessage } from "@/lib/errorMessages";

const LIMITE_TEXTO = 4096;

/** Linha da tela: colaborador com o canal que de fato recebe o aviso dele. */
interface LinhaColaborador {
  id: string;
  display_name: string | null;
  email: string | null;
  phone: string | null;
  departamento: string | null;
  grupo: string | null;
  /** Id do departamento (so vem pela RPC, quando a tela tem permissao). */
  departamento_id?: string | null;
  /** Colaborador do Departamento Pessoal que ainda nao tem conta aqui. */
  semConta?: boolean;
}

const ROTULO_STATUS: Record<StatusMensagemZapp, string> = {
  pendente: "Pendente",
  enviado: "Enviado",
  falhou: "Falhou",
  sem_destino: "Sem destino",
  zapp_indisponivel: "Zapp fora do ar",
};

const ICONE_STATUS: Record<"pendente" | "enviado" | "falhou" | "sem_destino" | "zapp_indisponivel", typeof Clock> = {
  pendente: Clock,
  enviado: CheckCircle2,
  falhou: XCircle,
  sem_destino: AlertTriangle,
  zapp_indisponivel: AlertTriangle,
};

const VARIANTE_STATUS: Record<
  StatusMensagemZapp,
  "neutral" | "success" | "danger" | "warning"
> = {
  pendente: "neutral",
  enviado: "success",
  falhou: "danger",
  sem_destino: "warning",
  zapp_indisponivel: "warning",
};

function formatarData(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Aba "Mensagens": envio de avisos aos colaboradores pelo Zapp Web V2.
 *
 * Toda mensagem da Promo Brindes para colaborador - contato ou grupo de trabalho
 * - passa por aqui (regra do dono, 14/12/2026). O historico nao e enfeite: sem
 * ele o "enviei e nao chegou" nao tem resposta.
 */
export function MensagensColaboradores() {
  const queryClient = useQueryClient();
  const { data: departamentos } = useDepartments();
  const [aba, setAba] = useState<"contato" | "grupo">("contato");
  const [colaboradorId, setColaboradorId] = useState("");
  const [grupoId, setGrupoId] = useState("");
  const [texto, setTexto] = useState("");
  const [ultimoResultado, setUltimoResultado] = useState<ResultadoEnvioZapp | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [grupoAExcluir, setGrupoAExcluir] = useState<{ id: string; nome: string } | null>(null);
  const [novoGrupo, setNovoGrupo] = useState({
    nome: "",
    group_key: "",
    jid: "",
    departamento_id: "",
    ativo: true,
  });

  const mensagens = useQuery({
    queryKey: ["zapp-mensagens", "historico"],
    queryFn: () => zappMensagensService.listarMensagens(50),
    refetchInterval: 60_000,
  });
  const grupos = useQuery({
    queryKey: ["zapp-grupos"],
    queryFn: () => zappMensagensService.listarGrupos(),
  });
  const colaboradores = useQuery({
    queryKey: ["zapp-colaboradores"],
    queryFn: async (): Promise<LinhaColaborador[]> => {
      // A RPC ja resolve departamento e grupo de trabalho (e respeita o opt-out);
      // sem permissão para ela, a tela cai na lista simples de profiles.
      const comDepartamento = await zappMensagensService.listarColaboradoresDoDepartamento();
      if (comDepartamento && comDepartamento.length > 0) {
        return comDepartamento.map((colaborador) => ({
          id: colaborador.usuario_id,
          display_name: colaborador.nome,
          email: colaborador.email,
          phone: colaborador.telefone,
          departamento: colaborador.departamento,
          departamento_id: colaborador.departamento_id ?? null,
          grupo: colaborador.grupo,
          semConta: colaborador.sem_conta,
        }));
      }
      const simples = await zappMensagensService.listarColaboradores();
      return simples.map((colaborador) => ({
        ...colaborador,
        departamento: null,
        departamento_id: null,
        grupo: null,
      }));
    },
  });
  const diagnostico = useMutation({
    mutationFn: () => zappMensagensService.diagnosticar(),
    onSuccess: (resultado) => {
      if (resultado.ok) {
        toast.success(`Zapp respondeu: conexao ${resultado.conexao}.`);
      } else {
        toast.error(resultado.motivo ?? "O Zapp não respondeu.");
      }
    },
    onError: () => toast.error("Não foi possível falar com a edge do Zapp."),
  });

  const enviar = useMutation({
    mutationFn: async () => {
      const conteudo = texto.trim();
      if (!conteudo) throw new Error("Escreva a mensagem antes de enviar.");
      if (aba === "contato") {
        if (!colaboradorId) throw new Error("Escolha o colaborador.");
        const escolhido = (colaboradores.data ?? []).find((c) => c.id === colaboradorId);
        if (escolhido?.semConta) {
          return await zappMensagensService.enviarParaSemConta(colaboradorId, conteudo);
        }
        return await zappMensagensService.enviarParaColaborador(colaboradorId, conteudo);
      }
      if (!grupoId) throw new Error("Escolha o grupo de trabalho.");
      return await zappMensagensService.enviarParaGrupo(grupoId, conteudo);
    },
    onSuccess: (resultado) => {
      setUltimoResultado(resultado);
      if (resultado.status === "enviado") {
        toast.success("Mensagem aceita pelo Zapp.");
        setTexto("");
      } else if (resultado.status === "sem_destino") {
        toast.warning("O colaborador não tem telefone nem e-mail cadastrado.");
      } else {
        toast.error(resultado.erro ?? "O Zapp recusou a mensagem.");
      }
      queryClient.invalidateQueries({ queryKey: ["zapp-mensagens"] });
    },
    onError: (erro) =>
      toast.error(erro instanceof Error ? getErrorMessage(erro) : "Falha ao enviar."),
  });

  const salvarGrupo = useMutation({
    mutationFn: async () => {
      if (!novoGrupo.nome.trim() || !novoGrupo.jid.trim() || !novoGrupo.group_key.trim()) {
        throw new Error("Nome, chave do Zapp e JID do grupo sao obrigatorios.");
      }
      const resultado = await zappMensagensService.salvarGrupo({
        id: editandoId ?? undefined,
        nome: novoGrupo.nome.trim(),
        group_key: novoGrupo.group_key.trim(),
        jid: novoGrupo.jid.trim(),
        departamento_id: novoGrupo.departamento_id || null,
        ativo: novoGrupo.ativo,
        observacao: null,
      });
      if (!resultado.ok) {
        throw new Error(resultado.erro ?? "O Zapp recusou o grupo.");
      }
    },
    onSuccess: () => {
      toast.success(editandoId ? "Grupo atualizado." : "Grupo cadastrado.");
      setEditandoId(null);
      setNovoGrupo({ nome: "", group_key: "", jid: "", departamento_id: "", ativo: true });
      queryClient.invalidateQueries({ queryKey: ["zapp-grupos"] });
    },
    onError: (erro) =>
      toast.error(erro instanceof Error ? getErrorMessage(erro) : "Falha ao salvar o grupo."),
  });

  const excluirGrupo = useMutation({
    mutationFn: (id: string) => zappMensagensService.excluirGrupo(id),
    onSuccess: () => {
      toast.success("Grupo removido.");
      queryClient.invalidateQueries({ queryKey: ["zapp-grupos"] });
    },
    onError: (erro: unknown) =>
      toast.error(erro instanceof Error ? getErrorMessage(erro) : "Falha ao remover o grupo."),
  });

  const colaboradoresOrdenados = useMemo(() => {
    const lista = colaboradores.data ?? [];
    return [...lista].sort((a, b) => {
      const aTem = Boolean(a.phone);
      const bTem = Boolean(b.phone);
      if (aTem === bTem) return (a.display_name ?? "").localeCompare(b.display_name ?? "");
      return aTem ? -1 : 1;
    });
  }, [colaboradores.data]);

  const gruposAtivos = useMemo(
    () => (grupos.data ?? []).filter((grupo) => grupo.ativo),
    [grupos.data],
  );

  // Departamento com grupo ativo e nenhuma pessoa vinculada nunca recebe aviso:
  // a edge acha o grupo pelo departamento do colaborador, e sem colaborador nao
  // ha como chegar la. A tela dizia que estava tudo pronto e o aviso nao saia.
  const departamentosVazios = useMemo(() => {
    const comPessoa = new Set(
      (colaboradores.data ?? [])
        .map((colaborador) => colaborador.departamento_id)
        .filter((id): id is string => Boolean(id)),
    );
    const vistos = new Set<string>();
    const vazios: { departamento: string; grupo: string }[] = [];
    for (const grupo of gruposAtivos) {
      if (!grupo.departamento_id || comPessoa.has(grupo.departamento_id)) continue;
      if (vistos.has(grupo.departamento_id)) continue;
      vistos.add(grupo.departamento_id);
      vazios.push({
        departamento: (departamentos ?? []).find((d) => d.id === grupo.departamento_id)?.name
          ?? "Departamento",
        grupo: grupo.nome,
      });
    }
    return vazios;
  }, [colaboradores.data, departamentos, gruposAtivos]);

  const colaboradorSelecionado = colaboradoresOrdenados.find(
    (colaborador) => colaborador.id === colaboradorId,
  );
  const restante = LIMITE_TEXTO - texto.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Mensagens aos colaboradores
          </h2>
          <p className="text-sm text-muted-foreground">
            Todo aviso para a equipe sai pelo Zapp Web V2 — contato individual ou
            grupo de trabalho.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => diagnostico.mutate()}
          disabled={diagnostico.isPending}
        >
          {diagnostico.isPending ? (
            <Spinner className="mr-2 inline-block h-4 w-4" />
          ) : diagnostico.data?.ok ? (
            <Wifi className="mr-2 h-4 w-4" />
          ) : (
            <WifiOff className="mr-2 h-4 w-4" />
          )}
          Testar conexão
        </Button>
      </div>

      {diagnostico.data && (
        <Card className={diagnostico.data.ok ? "border-success/40" : "border-destructive/40"}>
          <CardContent className="flex items-center gap-2 py-3 text-sm">
            {diagnostico.data.ok ? (
              <CheckCircle2 className="h-4 w-4 text-success" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-destructive" />
            )}
            <span>
              {diagnostico.data.ok
                ? `Conexão do WhatsApp no Zapp: ${diagnostico.data.conexao}. ${
                  diagnostico.data.colaboradores ?? 0
                } colaborador(es) e ${diagnostico.data.grupos ?? 0} grupo(s) de trabalho.`
                : diagnostico.data.motivo ?? "O Zapp não respondeu."}
            </span>
            {diagnostico.data.aviso && (
              <span className="text-muted-foreground">— {diagnostico.data.aviso}</span>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageCircle className="h-4 w-4" /> Nova mensagem
          </CardTitle>
          <CardDescription>
            O texto chega como mensagem de WhatsApp; o colaborador vê o nome do
            sistema como remetente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={aba} onValueChange={(valor) => setAba(valor as "contato" | "grupo")}>
            <TabsList>
              <TabsTrigger value="contato" className="gap-2">
                <Users className="h-4 w-4" /> Colaborador
              </TabsTrigger>
              <TabsTrigger value="grupo" className="gap-2">
                <MessageCircle className="h-4 w-4" /> Grupo de trabalho
              </TabsTrigger>
            </TabsList>

            <TabsContent value="contato" className="space-y-3 pt-3">
              {colaboradores.isLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <Select value={colaboradorId} onValueChange={setColaboradorId}>
                  <SelectTrigger aria-label="Colaborador">
                    <SelectValue placeholder="Escolha o colaborador" />
                  </SelectTrigger>
                  <SelectContent>
                    {colaboradoresOrdenados.map((colaborador) => (
                      <SelectItem key={colaborador.id} value={colaborador.id}>
                        {colaborador.display_name ?? colaborador.email ?? colaborador.id}
                        {colaborador.phone
                          ? ` · ${colaborador.phone}`
                          : colaborador.grupo
                            ? ` · grupo ${colaborador.grupo}`
                            : " · sem telefone"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {colaboradorSelecionado && !colaboradorSelecionado.phone && (
                <p className="flex items-center gap-2 text-sm text-warning-strong">
                  <AlertTriangle className="h-4 w-4" />
                  {colaboradorSelecionado.grupo
                    ? `Este colaborador não tem telefone cadastrado — o aviso vai para o grupo "${colaboradorSelecionado.grupo}", do departamento dele.`
                    : "Este colaborador não tem telefone e o departamento dele não tem grupo de trabalho ativo (ou ele pediu para não receber no grupo) — a mensagem fica registrada como \"sem destino\" e não é entregue."}
                </p>
              )}
            </TabsContent>

            <TabsContent value="grupo" className="space-y-3 pt-3">
              {grupos.isLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : gruposAtivos.length === 0 ? (
                <EmptyState
                  compact
                  variant="no-data"
                  icon={Users}
                  title="Sem grupos de trabalho"
                  description="Cadastre abaixo o nome e o JID do grupo no WhatsApp."
                />
              ) : (
                <Select value={grupoId} onValueChange={setGrupoId}>
                  <SelectTrigger aria-label="Grupo de trabalho">
                    <SelectValue placeholder="Escolha o grupo" />
                  </SelectTrigger>
                  <SelectContent>
                    {gruposAtivos.map((grupo) => (
                      <SelectItem key={grupo.id} value={grupo.id}>
                        {grupo.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </TabsContent>
          </Tabs>

          <div className="space-y-2">
            <Label htmlFor="zapp-texto">Mensagem</Label>
            <Textarea
              id="zapp-texto"
              value={texto}
              onChange={(evento) => setTexto(evento.target.value.slice(0, LIMITE_TEXTO))}
              placeholder="Ex.: a reunião de resultados começa às 9h no salão principal."
              rows={4}
            />
            <p className="text-right text-xs text-muted-foreground">
              {restante} caracteres restantes
            </p>
          </div>

          <Button
            onClick={() => enviar.mutate()}
            disabled={enviar.isPending || !texto.trim()}
          >
            {enviar.isPending ? (
              <Spinner className="mr-2 inline-block h-4 w-4" />
            ) : (
              <Send className="mr-2 h-4 w-4" />
            )}
            Enviar pelo Zapp
          </Button>

          {ultimoResultado?.status === "enviado" && ultimoResultado.viaGrupo && (
            <p className="text-sm text-muted-foreground">
              O colaborador não tem telefone: o aviso saiu pelo grupo de trabalho do
              departamento.
            </p>
          )}
          {ultimoResultado && ultimoResultado.status !== "enviado" && (
            <p className="text-sm text-destructive">
              {ultimoResultado.erro ?? ROTULO_STATUS[ultimoResultado.status]}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" /> Grupos de trabalho
          </CardTitle>
          <CardDescription>
            A chave é o nome do grupo no Zapp e o JID é o endereço no WhatsApp
            (<code className="mx-1 rounded bg-muted px-1">5511999999999-1600000000@g.us</code>).
            Os dois são gravados no Zapp antes de aparecerem aqui.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="grupo-nome">Nome</Label>
              <Input
                id="grupo-nome"
                value={novoGrupo.nome}
                onChange={(evento) =>
                  setNovoGrupo((atual) => ({ ...atual, nome: evento.target.value }))
                }
                placeholder="Comercial"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="grupo-group-key">Chave no Zapp</Label>
              <Input
                id="grupo-group-key"
                value={novoGrupo.group_key}
                onChange={(evento) =>
                  setNovoGrupo((atual) => ({
                    ...atual,
                    group_key: evento.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""),
                  }))
                }
                placeholder="comercial"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="grupo-jid">JID</Label>
              <Input
                id="grupo-jid"
                value={novoGrupo.jid}
                onChange={(evento) =>
                  setNovoGrupo((atual) => ({ ...atual, jid: evento.target.value }))
                }
                placeholder="5511999999999-1600000000@g.us"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="grupo-departamento">Departamento</Label>
              <Select
                value={novoGrupo.departamento_id || "nenhum"}
                onValueChange={(valor) =>
                  setNovoGrupo((atual) => ({
                    ...atual,
                    departamento_id: valor === "nenhum" ? "" : valor,
                  }))
                }
              >
                <SelectTrigger id="grupo-departamento">
                  <SelectValue placeholder="Nenhum" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Nenhum</SelectItem>
                  {(departamentos ?? []).map((departamento) => (
                    <SelectItem key={departamento.id} value={departamento.id}>
                      {departamento.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-3">
              <div className="flex items-center gap-2">
                <Switch
                  id="grupo-ativo"
                  checked={novoGrupo.ativo}
                  onCheckedChange={(valor) =>
                    setNovoGrupo((atual) => ({ ...atual, ativo: valor }))
                  }
                />
                <Label htmlFor="grupo-ativo">Ativo</Label>
              </div>
              <Button
                onClick={() => salvarGrupo.mutate()}
                disabled={salvarGrupo.isPending}
              >
                {editandoId ? (
                  <Pencil className="mr-2 h-4 w-4" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                {editandoId ? "Salvar alterações" : "Cadastrar"}
              </Button>
              {editandoId && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditandoId(null);
                    setNovoGrupo({ nome: "", group_key: "", jid: "", departamento_id: "", ativo: true });
                  }}
                >
                  Cancelar
                </Button>
              )}
            </div>
          </div>

          {departamentosVazios.length > 0 && (
            <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
              <p className="flex items-center gap-2 font-medium text-warning-strong">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Grupo sem ninguém: o aviso não chega
              </p>
              <p className="mt-1 text-muted-foreground">
                O aviso por grupo procura o grupo do departamento de quem vai
                receber. Enquanto ninguém estiver vinculado ao departamento, o
                grupo abaixo fica sem uso.
              </p>
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {departamentosVazios.map((item) => (
                  <li key={`${item.departamento}-${item.grupo}`}>
                    <span className="font-medium text-foreground">{item.departamento}</span>
                    {" — "}
                    {item.grupo}
                    {": vincule colaboradores ao departamento para o aviso chegar."}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(grupos.data ?? []).length === 0 ? (
            <EmptyState
              compact
              variant="no-data"
              icon={Users}
              title="Sem grupos de trabalho"
              description="Cadastre o primeiro grupo para enviar avisos em conjunto."
            />
          ) : (
            <ul className="divide-y divide-border/60">
              {(grupos.data ?? []).map((grupo: GrupoTrabalho) => (
                <li key={grupo.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{grupo.nome}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {grupo.group_key} · {grupo.jid}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={grupo.ativo ? "default" : "secondary"}>
                      {grupo.ativo ? "Ativo" : "Inativo"}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Editar grupo ${grupo.nome}`}
                      onClick={() => {
                        setEditandoId(grupo.id);
                        setNovoGrupo({
                          nome: grupo.nome,
                          group_key: grupo.group_key,
                          jid: grupo.jid,
                          departamento_id: grupo.departamento_id ?? "",
                          ativo: grupo.ativo,
                        });
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Excluir grupo ${grupo.nome}`}
                      onClick={() => setGrupoAExcluir({ id: grupo.id, nome: grupo.nome })}
                      disabled={excluirGrupo.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Histórico de envios</CardTitle>
            <CardDescription>Últimas 50 mensagens enviadas pelo Zapp.</CardDescription>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Atualizar histórico"
            onClick={() => queryClient.invalidateQueries({ queryKey: ["zapp-mensagens"] })}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent>
          {mensagens.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : (mensagens.data ?? []).length === 0 ? (
            <EmptyState
              compact
              variant="no-data"
              icon={MessageCircle}
              title="Sem mensagens no histórico"
              description="As mensagens enviadas pelo Zapp aparecem aqui."
            />
          ) : (
            <ul className="space-y-2">
              {(mensagens.data ?? []).map((mensagem: MensagemZapp) => (
                <li
                  key={mensagem.id}
                  className="rounded-lg border border-border/60 p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={VARIANTE_STATUS[mensagem.status]}
                      icon={ICONE_STATUS[mensagem.status]}
                    >
                      {ROTULO_STATUS[mensagem.status]}
                    </Badge>
                    <span className="font-medium">
                      {mensagem.destino_nome ?? mensagem.destino}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {mensagem.canal === "grupo" ? "grupo" : "contato"} ·{" "}
                      {formatarData(mensagem.created_at)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-muted-foreground">
                    {mensagem.texto}
                  </p>
                  {mensagem.erro && (
                    <p className="mt-1 text-xs text-destructive">{mensagem.erro}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <ConfirmDialog
        open={grupoAExcluir !== null}
        onOpenChange={(open) => !open && setGrupoAExcluir(null)}
        variant="danger"
        title={`Excluir o grupo "${grupoAExcluir?.nome ?? ""}"?`}
        description="O grupo sai desta lista e deixa de receber aviso coletivo no WhatsApp."
        confirmText="Excluir grupo"
        cancelText="Manter"
        loading={excluirGrupo.isPending}
        loadingText="Excluindo…"
        onConfirm={() => {
          if (!grupoAExcluir) return;
          excluirGrupo.mutate(grupoAExcluir.id, {
            onSuccess: () => setGrupoAExcluir(null),
          });
        }}
        onCancel={() => setGrupoAExcluir(null)}
      />
    </div>
  );
}