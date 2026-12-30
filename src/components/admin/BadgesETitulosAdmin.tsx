import { useMemo, useState } from "react";
import { Award, Crown, Medal, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useAuth } from "@/hooks/useAuth";
import { useGamificationAppearance } from "@/hooks/useGamificationAppearance";
import {
  ORIGENS_DO_TITULO,
  RARIDADES,
  rotuloOrigem,
  rotuloRaridade,
  tituloCompleto,
  type CustomBadge,
  type CustomTitle,
  type GamificationTheme,
} from "@/services/gamificationAppearanceService";

const SEM_TEMA = "__sem_tema__";
// Valores iniciais das cores: sao DADO gravado na coluna, nao estilo de tela —
// por isso nao usam token do tema (o eslint so barra cor em classe de estilo).
/* eslint-disable no-restricted-syntax */
const COR_SELO_PADRAO = "#fbbf24";
const COR_TITULO_PADRAO = "#fbbf24";
/* eslint-enable no-restricted-syntax */

/**
 * Administração da aparencia de jogo: temas, selos e titulos.
 *
 * Estas tres tabelas existiam no banco desde a migration 20251223013914 e nao
 * tinham nenhuma tela — o admin nao conseguia cadastrar nada e o colaborador
 * nao via nada. Aqui elas ficam administraveis, somando-se as 48 conquistas
 * que ja existiam (`achievements`), sem substitui-las.
 */
export function BadgesETitulosAdmin() {
  const {
    temas,
    selos,
    titulos,
    pessoas,
    concedidos,
    carregando,
    carregandoConcedidos,
    erro,
    recarregar,
    salvarTema,
    excluirTema,
    salvarSelo,
    excluirSelo,
    salvarTitulo,
    excluirTitulo,
    concederTitulo,
    revogarTitulo,
  } = useGamificationAppearance();
  const { user } = useAuth();

  const [busca, setBusca] = useState("");
  const [editandoTema, setEditandoTema] = useState<GamificationTheme | null>(null);
  const [editandoSelo, setEditandoSelo] = useState<CustomBadge | null>(null);
  const [editandoTitulo, setEditandoTitulo] = useState<CustomTitle | null>(null);
  const [abrirTema, setAbrirTema] = useState(false);
  const [abrirSelo, setAbrirSelo] = useState(false);
  const [abrirTitulo, setAbrirTitulo] = useState(false);
  const [tema, setTema] = useState({ name: "", description: "", color_primary: "", color_secondary: "", icon: "" });
  const [selo, setSelo] = useState({ name: "", description: "", icon: "🏆", color: COR_SELO_PADRAO, rarity: "common", category: "", xp_reward: "0", coin_reward: "0", theme_id: SEM_TEMA });
  const [titulo, setTitulo] = useState({ name: "", prefix: "", suffix: "", description: "", icon: "👑", color: COR_TITULO_PADRAO, unlock_type: "manual", unlock_amount: "", is_limited: false, max_holders: "", theme_id: SEM_TEMA });
  const [confirmar, setConfirmar] = useState<{ titulo: string; texto: string; acao: () => void } | null>(null);
  const [concessao, setConcessao] = useState({ userId: "", titleId: "" });

  const nomePorId = useMemo(() => new Map(pessoas.map((p) => [p.id, p.display_name])), [pessoas]);

  const filtrar = <T extends { name: string }>(lista: T[]) => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return lista;
    return lista.filter((item) => item.name.toLowerCase().includes(termo));
  };
  const abrirNovoTema = () => {
    setEditandoTema(null);
    setTema({ name: "", description: "", color_primary: "", color_secondary: "", icon: "" });
    setAbrirTema(true);
  };

  const abrirEdicaoTema = (item: GamificationTheme) => {
    setEditandoTema(item);
    setTema({
      name: item.name,
      description: item.description ?? "",
      color_primary: item.color_primary ?? "",
      color_secondary: item.color_secondary ?? "",
      icon: item.icon ?? "",
    });
    setAbrirTema(true);
  };

  const abrirNovoSelo = () => {
    setEditandoSelo(null);
    setSelo({ name: "", description: "", icon: "🏆", color: COR_SELO_PADRAO, rarity: "common", category: "", xp_reward: "0", coin_reward: "0", theme_id: SEM_TEMA });
    setAbrirSelo(true);
  };

  const abrirEdicaoSelo = (item: CustomBadge) => {
    setEditandoSelo(item);
    setSelo({
      name: item.name,
      description: item.description ?? "",
      icon: item.icon ?? "🏆",
      color: item.color ?? COR_SELO_PADRAO,
      rarity: item.rarity ?? "common",
      category: item.category ?? "",
      xp_reward: String(item.xp_reward ?? 0),
      coin_reward: String(item.coin_reward ?? 0),
      theme_id: item.theme_id ?? SEM_TEMA,
    });
    setAbrirSelo(true);
  };

  const abrirNovoTitulo = () => {
    setEditandoTitulo(null);
    setTitulo({ name: "", prefix: "", suffix: "", description: "", icon: "👑", color: COR_TITULO_PADRAO, unlock_type: "manual", unlock_amount: "", is_limited: false, max_holders: "", theme_id: SEM_TEMA });
    setAbrirTitulo(true);
  };

  const abrirEdicaoTitulo = (item: CustomTitle) => {
    setEditandoTitulo(item);
    setTitulo({
      name: item.name,
      prefix: item.prefix ?? "",
      suffix: item.suffix ?? "",
      description: item.description ?? "",
      icon: item.icon ?? "👑",
      color: item.color ?? COR_TITULO_PADRAO,
      unlock_type: item.unlock_type ?? "manual",
      unlock_amount: item.unlock_requirement ? String(item.unlock_requirement.level ?? item.unlock_requirement.count ?? "") : "",
      is_limited: item.is_limited ?? false,
      max_holders: item.max_holders == null ? "" : String(item.max_holders),
      theme_id: item.theme_id ?? SEM_TEMA,
    });
    setAbrirTitulo(true);
  };

  if (erro) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-corpo text-muted-foreground">Não foi possível carregar os badges e títulos.</p>
          <Button variant="outline" onClick={() => recarregar()}>
            <RotateCcw className="h-4 w-4" aria-hidden />
            Tentar novamente
          </Button>
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      <div className="relative w-full sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          aria-label="Buscar por nome"
          placeholder="Buscar por nome"
          className="pl-9"
          value={busca}
          onChange={(evento) => setBusca(evento.target.value)}
        />
      </div>

      <Tabs defaultValue="selos">
        <TabsList>
          <TabsTrigger value="selos">Selos ({selos.length})</TabsTrigger>
          <TabsTrigger value="titulos">Títulos ({titulos.length})</TabsTrigger>
          <TabsTrigger value="temas">Temas ({temas.length})</TabsTrigger>
          <TabsTrigger value="concessoes">Concedidos ({concedidos.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="selos" className="mt-4 space-y-3">
          <div className="flex justify-end">
            <Button onClick={abrirNovoSelo}>
              <Plus className="h-4 w-4" aria-hidden />
              Novo selo
            </Button>
          </div>
          {carregando ? (
            <p className="text-corpo text-muted-foreground">Carregando…</p>
          ) : filtrar(selos).length === 0 ? (
            <EmptyState
              icon={Medal}
              title={busca ? "Nenhum selo com esse nome" : "Nenhum selo cadastrado"}
              description="Os selos são as insígnias que o colaborador coleciona além das conquistas."
              action={{ label: "Criar selo", onClick: abrirNovoSelo }}
            />
          ) : (
            <ul className="space-y-2">
              {filtrar(selos).map((item) => (
                <li key={item.id}>
                  <Card>
                    <CardContent className="flex flex-wrap items-center gap-3 py-3">
                      <span className="text-2xl" aria-hidden>
                        {item.icon ?? "🏆"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-bloco">{item.name}</p>
                        {item.description && <p className="text-caption text-muted-foreground">{item.description}</p>}
                      </div>
                      <Badge variant="neutral">{rotuloRaridade(item.rarity)}</Badge>
                      <Badge variant="info">+{item.xp_reward ?? 0} XP</Badge>
                      <Badge variant={item.is_active ? "success" : "neutral"}>{item.is_active ? "Ativo" : "Inativo"}</Badge>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Editar ${item.name}`} onClick={() => abrirEdicaoSelo(item)}>
                          <Pencil className="h-4 w-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Excluir ${item.name}`}
                          onClick={() =>
                            setConfirmar({
                              titulo: "Excluir selo",
                              texto: `O selo "${item.name}" será apagado. Quem já o recebeu perde o registro.`,
                              acao: () => excluirSelo.mutate(item.id),
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
        <TabsContent value="titulos" className="mt-4 space-y-3">
          <div className="flex justify-end">
            <Button onClick={abrirNovoTitulo}>
              <Plus className="h-4 w-4" aria-hidden />
              Novo título
            </Button>
          </div>
          {carregando ? (
            <p className="text-corpo text-muted-foreground">Carregando…</p>
          ) : filtrar(titulos).length === 0 ? (
            <EmptyState
              icon={Crown}
              title={busca ? "Nenhum título com esse nome" : "Nenhum título cadastrado"}
              description="Títulos aparecem ao lado do nome da pessoa no perfil e no ranking."
              action={{ label: "Criar título", onClick: abrirNovoTitulo }}
            />
          ) : (
            <ul className="space-y-2">
              {filtrar(titulos).map((item) => (
                <li key={item.id}>
                  <Card>
                    <CardContent className="flex flex-wrap items-center gap-3 py-3">
                      <span className="text-2xl" aria-hidden>
                        {item.icon ?? "👑"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-bloco">{tituloCompleto(item)}</p>
                        {item.description && <p className="text-caption text-muted-foreground">{item.description}</p>}
                      </div>
                      <Badge variant="neutral">{rotuloOrigem(item.unlock_type)}</Badge>
                      {(item.unlock_requirement?.level || item.unlock_requirement?.count) && (
                        <Badge variant="neutral">
                          {item.unlock_requirement.level ? `Nível ${item.unlock_requirement.level}` : `${item.unlock_requirement.count} conquistas`}
                        </Badge>
                      )}
                      {item.is_limited && <Badge variant="warning">Limitado</Badge>}
                      <Badge variant={item.is_active ? "success" : "neutral"}>{item.is_active ? "Ativo" : "Inativo"}</Badge>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Editar ${item.name}`} onClick={() => abrirEdicaoTitulo(item)}>
                          <Pencil className="h-4 w-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Excluir ${item.name}`}
                          onClick={() =>
                            setConfirmar({
                              titulo: "Excluir título",
                              texto: `O título "${item.name}" será apagado e sai de quem já o recebeu.`,
                              acao: () => excluirTitulo.mutate(item.id),
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="temas" className="mt-4 space-y-3">
          <div className="flex justify-end">
            <Button onClick={abrirNovoTema}>
              <Plus className="h-4 w-4" aria-hidden />
              Novo tema
            </Button>
          </div>
          {carregando ? (
            <p className="text-corpo text-muted-foreground">Carregando…</p>
          ) : filtrar(temas).length === 0 ? (
            <EmptyState
              icon={Award}
              title={busca ? "Nenhum tema com esse nome" : "Nenhum tema cadastrado"}
              description="O tema é a identidade visual que agrupa selos e títulos de uma mesma campanha."
              action={{ label: "Criar tema", onClick: abrirNovoTema }}
            />
          ) : (
            <ul className="space-y-2">
              {filtrar(temas).map((item) => (
                <li key={item.id}>
                  <Card>
                    <CardContent className="flex flex-wrap items-center gap-3 py-3">
                      <span
                        className="h-6 w-6 rounded-full border border-border"
                        style={{ backgroundColor: item.color_primary ?? "transparent" }}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-bloco">{item.name}</p>
                        {item.description && <p className="text-caption text-muted-foreground">{item.description}</p>}
                      </div>
                      <Badge variant={item.is_active ? "success" : "neutral"}>{item.is_active ? "Ativo" : "Inativo"}</Badge>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Editar ${item.name}`} onClick={() => abrirEdicaoTema(item)}>
                          <Pencil className="h-4 w-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Excluir ${item.name}`}
                          onClick={() =>
                            setConfirmar({
                              titulo: "Excluir tema",
                              texto: `O tema "${item.name}" será apagado. Selos e títulos ligados a ele ficam sem tema.`,
                              acao: () => excluirTema.mutate(item.id),
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
        <TabsContent value="concessoes" className="mt-4 space-y-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-secao">Conceder título</CardTitle>
              <CardDescription>Escolha a pessoa e o título. Só o admin consegue conceder.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="concessao-pessoa">Pessoa</Label>
                <Select value={concessao.userId} onValueChange={(valor) => setConcessao((atual) => ({ ...atual, userId: valor }))}>
                  <SelectTrigger id="concessao-pessoa" aria-label="Pessoa">
                    <SelectValue placeholder="Escolha a pessoa" />
                  </SelectTrigger>
                  <SelectContent>
                    {pessoas.map((pessoa) => (
                      <SelectItem key={pessoa.id} value={pessoa.id}>
                        {pessoa.display_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="concessao-titulo">Título</Label>
                <Select value={concessao.titleId} onValueChange={(valor) => setConcessao((atual) => ({ ...atual, titleId: valor }))}>
                  <SelectTrigger id="concessao-titulo" aria-label="Título">
                    <SelectValue placeholder="Escolha o título" />
                  </SelectTrigger>
                  <SelectContent>
                    {titulos
                      .filter((item) => item.is_active)
                      .map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {tituloCompleto(item)}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                disabled={!concessao.userId || !concessao.titleId || concederTitulo.isPending}
                onClick={() => {
                  concederTitulo.mutate({ userId: concessao.userId, titleId: concessao.titleId });
                  setConcessao({ userId: "", titleId: "" });
                }}
              >
                Conceder
              </Button>
            </CardContent>
          </Card>

          {carregandoConcedidos ? (
            <p className="text-corpo text-muted-foreground">Carregando…</p>
          ) : concedidos.length === 0 ? (
            <EmptyState icon={Crown} title="Ninguém recebeu título ainda" description="As concessões aparecem aqui com a data." />
          ) : (
            <ul className="space-y-2">
              {concedidos.map((item) => (
                <li key={item.id}>
                  <Card>
                    <CardContent className="flex flex-wrap items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-bloco">{nomePorId.get(item.user_id) ?? "Colaborador"}</p>
                        <p className="text-caption text-muted-foreground">
                          {item.title ? tituloCompleto(item.title) : "Título removido do catálogo"}
                          {item.earned_at ? ` · desde ${new Date(item.earned_at).toLocaleDateString("pt-BR")}` : ""}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setConfirmar({
                            titulo: "Revogar título",
                            texto: "A pessoa deixa de ter este título.",
                            acao: () => revogarTitulo.mutate(item.id),
                          })
                        }
                      >
                        Revogar
                      </Button>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
      <Dialog open={abrirSelo} onOpenChange={setAbrirSelo}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>{editandoSelo ? "Editar selo" : "Novo selo"}</DialogTitle>
            <DialogDescription>O nome e o ícone são o que o colaborador vê na coleção.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="selo-nome">Nome</Label>
              <Input id="selo-nome" value={selo.name} onChange={(e) => setSelo({ ...selo, name: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="selo-descricao">Descrição</Label>
              <Textarea id="selo-descricao" value={selo.description} onChange={(e) => setSelo({ ...selo, description: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="selo-icone">Ícone (emoji)</Label>
              <Input id="selo-icone" value={selo.icon} onChange={(e) => setSelo({ ...selo, icon: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="selo-cor">Cor</Label>
              <Input id="selo-cor" type="color" value={selo.color} onChange={(e) => setSelo({ ...selo, color: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="selo-raridade">Raridade</Label>
              <Select value={selo.rarity} onValueChange={(valor) => setSelo({ ...selo, rarity: valor })}>
                <SelectTrigger id="selo-raridade" aria-label="Raridade">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RARIDADES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {rotuloRaridade(r)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="selo-categoria">Categoria</Label>
              <Input id="selo-categoria" value={selo.category} onChange={(e) => setSelo({ ...selo, category: e.target.value })} placeholder="Ex.: vendas" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="selo-xp">XP de recompensa</Label>
              <Input id="selo-xp" type="number" min="0" value={selo.xp_reward} onChange={(e) => setSelo({ ...selo, xp_reward: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="selo-moedas">Moedas de recompensa</Label>
              <Input id="selo-moedas" type="number" min="0" value={selo.coin_reward} onChange={(e) => setSelo({ ...selo, coin_reward: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="selo-tema">Tema</Label>
              <Select value={selo.theme_id} onValueChange={(valor) => setSelo({ ...selo, theme_id: valor })}>
                <SelectTrigger id="selo-tema" aria-label="Tema">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_TEMA}>Sem tema</SelectItem>
                  {temas.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setAbrirSelo(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!selo.name.trim() || salvarSelo.isPending}
              onClick={() =>
                salvarSelo.mutate(
                  {
                    id: editandoSelo?.id,
                    name: selo.name.trim(),
                    description: selo.description || null,
                    icon: selo.icon || null,
                    color: selo.color || null,
                    rarity: selo.rarity,
                    category: selo.category || null,
                    xp_reward: Number(selo.xp_reward) || 0,
                    coin_reward: Number(selo.coin_reward) || 0,
                    theme_id: selo.theme_id === SEM_TEMA ? null : selo.theme_id,
                    is_active: editandoSelo ? editandoSelo.is_active ?? true : true,
                  },
                  { onSuccess: () => setAbrirSelo(false) },
                )
              }
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={abrirTitulo} onOpenChange={setAbrirTitulo}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>{editandoTitulo ? "Editar título" : "Novo título"}</DialogTitle>
            <DialogDescription>Prefixos e sufixos aparecem colados ao nome, como "Mestre dos Duelos".</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="titulo-nome">Nome</Label>
              <Input id="titulo-nome" value={titulo.name} onChange={(e) => setTitulo({ ...titulo, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="titulo-prefixo">Prefixo</Label>
              <Input id="titulo-prefixo" value={titulo.prefix} onChange={(e) => setTitulo({ ...titulo, prefix: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="titulo-sufixo">Sufixo</Label>
              <Input id="titulo-sufixo" value={titulo.suffix} onChange={(e) => setTitulo({ ...titulo, suffix: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="titulo-descricao">Descrição</Label>
              <Textarea id="titulo-descricao" value={titulo.description} onChange={(e) => setTitulo({ ...titulo, description: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="titulo-icone">Ícone (emoji)</Label>
              <Input id="titulo-icone" value={titulo.icon} onChange={(e) => setTitulo({ ...titulo, icon: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="titulo-cor">Cor</Label>
              <Input id="titulo-cor" type="color" value={titulo.color} onChange={(e) => setTitulo({ ...titulo, color: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="titulo-como-ganha">Como se ganha</Label>
              <Select value={titulo.unlock_type} onValueChange={(valor) => setTitulo({ ...titulo, unlock_type: valor })}>
                <SelectTrigger id="titulo-como-ganha" aria-label="Como se ganha">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ORIGENS_DO_TITULO.map((o) => (
                    <SelectItem key={o} value={o}>
                      {rotuloOrigem(o)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {(titulo.unlock_type === "level" || titulo.unlock_type === "achievement") && (
              <div className="space-y-1.5">
                <Label htmlFor="titulo-requisito">
                  {titulo.unlock_type === "level" ? "Nível que libera" : "Quantas conquistas liberam"}
                </Label>
                <Input
                  id="titulo-requisito"
                  type="number"
                  min="1"
                  value={titulo.unlock_amount}
                  onChange={(e) => setTitulo({ ...titulo, unlock_amount: e.target.value })}
                />
                <p className="text-caption text-muted-foreground">
                  Sem este número o título não é entregue sozinho — só pelo botão Conceder.
                </p>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="titulo-tema">Tema</Label>
              <Select value={titulo.theme_id} onValueChange={(valor) => setTitulo({ ...titulo, theme_id: valor })}>
                <SelectTrigger id="titulo-tema" aria-label="Tema">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_TEMA}>Sem tema</SelectItem>
                  {temas.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between gap-3 sm:col-span-2">
              <Label htmlFor="titulo-limitado">Título limitado a poucas pessoas</Label>
              <Switch id="titulo-limitado" checked={titulo.is_limited} onCheckedChange={(v) => setTitulo({ ...titulo, is_limited: v })} />
            </div>
            {titulo.is_limited && (
              <div className="space-y-1.5">
                <Label htmlFor="titulo-max">Quantas pessoas podem ter</Label>
                <Input id="titulo-max" type="number" min="1" value={titulo.max_holders} onChange={(e) => setTitulo({ ...titulo, max_holders: e.target.value })} />
              </div>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setAbrirTitulo(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!titulo.name.trim() || salvarTitulo.isPending}
              onClick={() =>
                salvarTitulo.mutate(
                  {
                    id: editandoTitulo?.id,
                    name: titulo.name.trim(),
                    prefix: titulo.prefix || null,
                    suffix: titulo.suffix || null,
                    description: titulo.description || null,
                    icon: titulo.icon || null,
                    color: titulo.color || null,
                    unlock_type: titulo.unlock_type,
                    unlock_requirement:
                      titulo.unlock_amount && Number(titulo.unlock_amount) > 0
                        ? titulo.unlock_type === "level"
                          ? { level: Number(titulo.unlock_amount) }
                          : { count: Number(titulo.unlock_amount) }
                        : {},
                    max_holders: titulo.is_limited && titulo.max_holders ? Number(titulo.max_holders) : null,
                    theme_id: titulo.theme_id === SEM_TEMA ? null : titulo.theme_id,
                    is_active: editandoTitulo ? editandoTitulo.is_active ?? true : true,
                  },
                  { onSuccess: () => setAbrirTitulo(false) },
                )
              }
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={abrirTema} onOpenChange={setAbrirTema}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>{editandoTema ? "Editar tema" : "Novo tema"}</DialogTitle>
            <DialogDescription>O tema agrupa selos e títulos de uma campanha com a mesma identidade.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="tema-name">Nome</Label>
              <Input id="tema-name" value={tema.name} onChange={(e) => setTema({ ...tema, name: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="tema-description">Descrição</Label>
              <Textarea id="tema-description" value={tema.description} onChange={(e) => setTema({ ...tema, description: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tema-color_primary">Cor principal</Label>
              <Input id="tema-color_primary" type="color" value={tema.color_primary} onChange={(e) => setTema({ ...tema, color_primary: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tema-color_secondary">Cor secundária</Label>
              <Input id="tema-color_secondary" type="color" value={tema.color_secondary} onChange={(e) => setTema({ ...tema, color_secondary: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tema-icon">Ícone (emoji)</Label>
              <Input id="tema-icon" value={tema.icon} onChange={(e) => setTema({ ...tema, icon: e.target.value })} />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setAbrirTema(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!tema.name.trim() || salvarTema.isPending}
              onClick={() =>
                salvarTema.mutate(
                  {
                    id: editandoTema?.id,
                    name: tema.name.trim(),
                    created_by: user?.id ?? "",
                    description: tema.description || null,
                    color_primary: tema.color_primary || null,
                    color_secondary: tema.color_secondary || null,
                    icon: tema.icon || null,
                    is_active: editandoTema ? editandoTema.is_active ?? true : true,
                  },
                  { onSuccess: () => setAbrirTema(false) },
                )
              }
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmar}
        onOpenChange={(v) => !v && setConfirmar(null)}
        title={confirmar?.titulo ?? ""}
        description={confirmar?.texto ?? ""}
        confirmText="Excluir"
        variant="danger"
        onConfirm={() => {
          confirmar?.acao();
          setConfirmar(null);
        }}
        onCancel={() => setConfirmar(null)}
      />
    </div>
  );
}