import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calculator, Gavel, ListChecks, Scale } from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/navigation";
import { PageContainer } from "@/components/navigation/PageContainer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useRBAC } from "@/hooks/useRBAC";
import {
  FAIXAS_DO_DANO,
  GRAUS_DA_NATUREZA,
  pesoDeTarefaService,
  type ContaDoAtraso,
  type GrauDaNatureza,
  type NovoPeso,
} from "@/services/pesoDeTarefaService";

const NOTAS = ["data", "dinheiro", "cliente", "cascata", "irreversivel"] as const;
type CampoDeNota = (typeof NOTAS)[number];
const ROTULO_DA_NOTA: Record<CampoDeNota, string> = {
  data: "Prazo do cliente",
  dinheiro: "Dinheiro",
  cliente: "Cliente",
  cascata: "Efeito em cascata",
  irreversivel: "Irreversível",
};
const NOTA_ZERO: Record<CampoDeNota, number> = { data: 0, dinheiro: 0, cliente: 0, cascata: 0, irreversivel: 0 };

const formatarData = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));

const numero = (v: number | null | undefined, casas = 2) =>
  new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas }).format(v ?? 0);

const VISTO_DE_PONTOS = (peso: number) => peso * 10;

/** E456 — cada tarefa tem peso 1..5 e o atraso tem natureza e dano. Tudo calculado no servidor. */
export default function PesosDeTarefa() {
  const { isAdmin, isManager } = useRBAC();
  const podeEditar = isAdmin || isManager;

  return (
    <PageShell
      title="Peso das tarefas"
      subtitle="Quanto vale cada tarefa e quanto custa o atraso, conforme a natureza e o dano real"
      icon={<Scale className="h-6 w-6" />}
      backFallback="/admin"
    >
      <PageContainer>
        <div className="space-y-6">
          <Card className="border-dashed">
            <CardContent className="pt-6 text-sm text-muted-foreground">
              Os pontos aqui são <strong>reconhecimento</strong>, nunca desconto em salário. O atraso entra como
              <strong> simulação</strong> (não abate saldo) até o parecer do jurídico/contador. Causa de fora não conta
              contra ninguém.
            </CardContent>
          </Card>

          <Tabs defaultValue="tabela">
            <TabsList>
              <TabsTrigger value="tabela">Tabela de pesos</TabsTrigger>
              <TabsTrigger value="calculadora">Calculadora do atraso</TabsTrigger>
              <TabsTrigger value="atrasos">Atrasos a classificar</TabsTrigger>
              {podeEditar && <TabsTrigger value="novo">Novo peso</TabsTrigger>}
            </TabsList>

            <TabsContent value="tabela" className="mt-4">
              <TabelaDePesos />
            </TabsContent>
            <TabsContent value="calculadora" className="mt-4">
              <Calculadora />
            </TabsContent>
            <TabsContent value="atrasos" className="mt-4">
              <AtrasosAClassificar podeClassificar={podeEditar} />
            </TabsContent>
            {podeEditar && (
              <TabsContent value="novo" className="mt-4">
                <NovoPesoForm onSalvo={() => undefined} />
              </TabsContent>
            )}
          </Tabs>
        </div>
      </PageContainer>
    </PageShell>
  );
}

function TabelaDePesos() {
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["pesos-tarefa"],
    queryFn: () => pesoDeTarefaService.listar(),
  });

  if (isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (isError) {
    return (
      <Card>
        <ErrorState title="Não foi possível carregar os pesos" onRetry={() => void refetch()} />
      </Card>
    );
  }
  if (data.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={ListChecks}
          title="Nenhum peso cadastrado"
          description="Enquanto não houver peso, toda tarefa entra com peso 2 e recebe o aviso de tipo sem peso definido."
        />
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Pesos vigentes</CardTitle>
        <CardDescription>Mudar a regra abre versão nova; o passado nunca é recalculado.</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-2 pr-3">Sistema</th>
              <th className="py-2 pr-3">Tarefa</th>
              <th className="py-2 pr-3">Peso</th>
              <th className="py-2 pr-3">Vale</th>
              <th className="py-2 pr-3">Cargo</th>
              <th className="py-2 pr-3">Dano típico</th>
              <th className="py-2 pr-3">Prazo</th>
              <th className="py-2 pr-3">Marca</th>
              <th className="py-2 pr-3">Vigente desde</th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.id} className="border-t border-border/60">
                <td className="py-2 pr-3 text-muted-foreground">{p.sistema}</td>
                <td className="py-2 pr-3">
                  <div className="font-medium">{p.rotulo}</div>
                  <div className="text-xs text-muted-foreground">{p.codigo ? `${p.codigo} · ${p.tipo}` : p.tipo}</div>
                </td>
                <td className="py-2 pr-3">
                  <Badge variant={p.peso >= 4 ? "danger" : p.peso >= 3 ? "warning" : "secondary"}>{p.peso}</Badge>
                </td>
                <td className="py-2 pr-3">{p.valor_pontos} pts</td>
                <td className="py-2 pr-3">{p.cargo ?? "—"}</td>
                <td className="py-2 pr-3">
                  {p.dano_tipico === undefined
                    ? "—"
                    : (FAIXAS_DO_DANO[p.dano_tipico]?.rotulo ?? p.dano_tipico)}
                  {p.causa_externa !== "nao" && (
                    <span className="ml-1 text-xs text-muted-foreground">· causa de fora</span>
                  )}
                </td>
                <td className="py-2 pr-3">{p.prazo_minutos ? `${numero(p.prazo_minutos / 60, 1)} h` : "—"}</td>
                <td className="py-2 pr-3 space-x-1">
                  {p.ajuste_resposta_rapida && <Badge variant="success">+1R</Badge>}
                  {p.conta_na_mae && <Badge variant="neutral">dentro de outra</Badge>}
                  {p.pontua_por === "time" && <Badge variant="neutral">time</Badge>}
                </td>
                <td className="py-2 pr-3 text-muted-foreground">{formatarData(p.vigente_de)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function Calculadora() {
  const [sistema, setSistema] = useState("");
  const [tipo, setTipo] = useState("");
  const [horas, setHoras] = useState(16);
  const [dano, setDano] = useState(0);
  const [grau, setGrau] = useState<GrauDaNatureza>("G1");
  const [circunstancia, setCircunstancia] = useState(1);
  const [ganhoNoMes, setGanhoNoMes] = useState(0);

  const simular = useMutation({
    mutationFn: () =>
      pesoDeTarefaService.simular({
        sistema: sistema.trim(),
        tipo: tipo.trim(),
        horasUteis: horas,
        dano,
        grau,
        circunstancia,
        ganhoNoMes,
      }),
    onError: (e) => {
      console.error("[pesos] simulação falhou", e);
      toast.error("Não foi possível simular. Confira sistema e tipo.");
    },
  });

  const conta: ContaDoAtraso | undefined = simular.data;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dados do atraso</CardTitle>
          <CardDescription>Sistema e tipo como estão cadastrados na tabela de pesos.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="calc-sistema">Sistema</Label>
              <Input id="calc-sistema" value={sistema} onChange={(e) => setSistema(e.target.value)} placeholder="Promo_Gifts_V4" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="calc-tipo">Tipo da tarefa</Label>
              <Input id="calc-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} placeholder="cotar_item" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="calc-horas">Horas úteis de atraso</Label>
              <Input id="calc-horas" type="number" min={0} value={horas} onChange={(e) => setHoras(Number(e.target.value))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="calc-ganho">Pontos ganhos no mês</Label>
              <Input id="calc-ganho" type="number" min={0} value={ganhoNoMes} onChange={(e) => setGanhoNoMes(Number(e.target.value))} />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Dano real</Label>
            <Select value={String(dano)} onValueChange={(v) => setDano(Number(v))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FAIXAS_DO_DANO.map((d) => (
                  <SelectItem key={d.valor} value={String(d.valor)}>
                    {d.rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Natureza</Label>
            <Select value={grau} onValueChange={(v) => setGrau(v as GrauDaNatureza)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GRAUS_DA_NATUREZA.map((g) => (
                  <SelectItem key={g.grau} value={g.grau}>
                    {g.grau} · {g.rotulo} ({g.fator})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="calc-circ">Circunstância (0,25 a 1,5)</Label>
            <Input
              id="calc-circ"
              type="number"
              step={0.05}
              min={0.25}
              max={1.5}
              value={circunstancia}
              onChange={(e) => setCircunstancia(Number(e.target.value))}
            />
            <p className="text-xs text-muted-foreground">Avisou antes, primeira vez e sobrecarga atenuam; ignorou avisos agrava.</p>
          </div>

          <Button
            className="w-full"
            onClick={() => simular.mutate()}
            disabled={simular.isPending || !sistema.trim() || !tipo.trim()}
          >
            <Calculator className="mr-2 h-4 w-4" />
            Calcular
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Conta aberta</CardTitle>
          <CardDescription>Calculada pelo servidor, com o mesmo código de produção.</CardDescription>
        </CardHeader>
        <CardContent>
          {!conta ? (
            <p className="text-sm text-muted-foreground">Preencha e calcule para ver a conta passo a passo.</p>
          ) : (
            <div className="space-y-2 text-sm">
              <Linha rotulo="Peso da tarefa" valor={`${conta.peso} (vale ${conta.valor_pontos} pts)`} />
              {conta.tipo_sem_peso && (
                <p className="rounded-md bg-muted p-2 text-xs">
                  Tipo sem peso cadastrado: entrou com peso 2. Cadastre o peso para a conta ficar exata.
                </p>
              )}
              <Linha rotulo="Fator tempo" valor={numero(conta.fator_tempo)} />
              <Linha rotulo="Fator dano" valor={numero(conta.fator_dano)} />
              <Linha rotulo="Fator natureza" valor={numero(conta.fator_natureza)} />
              <Linha rotulo="Fator circunstância" valor={numero(conta.fator_circunstancia)} />
              <Linha rotulo="Perda que a conta daria" valor={`${numero(conta.perda_bruta, 0)} pts`} />
              <Linha rotulo="Cortado pelo teto" valor={`${numero(conta.perda_cortada_pelo_teto, 0)} pts`} />
              <div className="flex items-center justify-between border-t border-border/60 pt-2 font-semibold">
                <span>Perda simulada</span>
                <span>{numero(conta.perda_aplicada, 0)} pts</span>
              </div>
              <p className="pt-2 text-xs text-muted-foreground">
                Perda simulada não abate saldo: só é gravada como simulação até a fase de perdas ser liberada.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{rotulo}</span>
      <span className="font-medium">{valor}</span>
    </div>
  );
}

function AtrasosAClassificar({ podeClassificar }: { podeClassificar: boolean }) {
  const queryClient = useQueryClient();
  const [motivo, setMotivo] = useState<Record<string, string>>({});

  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["atrasos-a-classificar"],
    queryFn: () => pesoDeTarefaService.atrasosPendentes(),
  });

  const classificar = useMutation({
    mutationFn: ({ id, grau }: { id: string; grau: GrauDaNatureza }) =>
      pesoDeTarefaService.classificar(id, grau, motivo[id]),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["atrasos-a-classificar"] });
      toast.success("Atraso classificado. A perda entra como simulação.");
    },
    onError: (e) => {
      console.error("[pesos] classificação falhou", e);
      toast.error("Não foi possível classificar o atraso.");
    },
  });

  if (isLoading) return <Skeleton className="h-48 w-full rounded-xl" />;
  if (isError) {
    return (
      <Card>
        <ErrorState title="Não foi possível carregar os atrasos" onRetry={() => void refetch()} />
      </Card>
    );
  }
  if (data.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={Gavel}
          title="Nenhum atraso esperando classificação"
          description="Quando um sistema avisar 'tarefa.atrasada', o dossiê aparece aqui para o gestor decidir a natureza."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {data.map((a) => (
        <Card key={a.id}>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base">{a.titulo}</CardTitle>
                <CardDescription>
                  {a.sistema} · {a.tipo} · {numero(a.atraso_horas_uteis, 1)} h úteis de atraso
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1">
                <Badge variant="secondary">peso {a.peso}</Badge>
                <Badge variant="secondary">vale {a.valor_pontos} pts</Badge>
                <Badge variant="warning">simulação {numero(a.perda_simulada, 0)} pts</Badge>
                {a.grau_decidido && <Badge variant="success">{a.grau_decidido}</Badge>}
              </div>
            </div>
          </CardHeader>
          {podeClassificar && (
            <CardContent className="space-y-2">
              <Textarea
                value={motivo[a.id] ?? ""}
                onChange={(e) => setMotivo((m) => ({ ...m, [a.id]: e.target.value }))}
                placeholder="O que foi apurado com a pessoa (opcional)"
                rows={2}
              />
              <div className="flex flex-wrap gap-2">
                {GRAUS_DA_NATUREZA.map((g) => (
                  <Button
                    key={g.grau}
                    size="sm"
                    variant={g.grau === "G0" ? "outline" : "secondary"}
                    disabled={classificar.isPending}
                    onClick={() => classificar.mutate({ id: a.id, grau: g.grau })}
                  >
                    {g.grau} · {g.rotulo}
                  </Button>
                ))}
              </div>
            </CardContent>
          )}
        </Card>
      ))}
    </div>
  );
}

const FORM_INICIAL = {
  sistema: "",
  tipo: "",
  rotulo: "",
  prazoHoras: "",
  pontuaPor: "pessoa" as "pessoa" | "time",
  contaNaMae: false,
  respostaRapida: false,
  aceitaAntecipacao: true,
};

function NovoPesoForm({ onSalvo }: { onSalvo: () => void }) {
  const queryClient = useQueryClient();
  const [campos, setCampos] = useState(FORM_INICIAL);
  const [notas, setNotas] = useState(NOTA_ZERO);

  const soma = useMemo(() => NOTAS.reduce((s, n) => s + notas[n], 0), [notas]);
  const previsao = useMemo(() => {
    if (campos.contaNaMae) return 0;
    if (soma >= 8) return 5;
    if (soma >= 6) return 4;
    if (soma >= 4) return 3;
    if (soma >= 2) return 2;
    return 1;
  }, [soma, campos.contaNaMae]);

  const salvar = useMutation({
    mutationFn: (novo: NovoPeso) => pesoDeTarefaService.cadastrar(novo),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["pesos-tarefa"] });
      toast.success("Peso cadastrado. Vale a partir de agora; o passado não muda.");
      setCampos(FORM_INICIAL);
      setNotas(NOTA_ZERO);
      onSalvo();
    },
    onError: (e) => {
      console.error("[pesos] cadastro falhou", e);
      toast.error("Não foi possível cadastrar. Só admin ou gestor cadastra peso.");
    },
  });

  const enviar = () => {
    salvar.mutate({
      sistema: campos.sistema,
      tipo: campos.tipo,
      rotulo: campos.rotulo,
      data: notas.data,
      dinheiro: notas.dinheiro,
      cliente: notas.cliente,
      cascata: notas.cascata,
      irreversivel: notas.irreversivel,
      contaNaMae: campos.contaNaMae,
      respostaRapida: campos.respostaRapida,
      aceitaAntecipacao: campos.aceitaAntecipacao,
      pontuaPor: campos.pontuaPor,
      prazoMinutos: campos.prazoHoras ? Math.round(Number(campos.prazoHoras) * 60) : null,
    });
  };

  const valido = campos.sistema.trim() && campos.tipo.trim() && campos.rotulo.trim();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cadastrar peso</CardTitle>
        <CardDescription>
          Cada nota vai de 0 a 2. A soma vira peso de 1 a 5: o mesmo peso vale sempre {VISTO_DE_PONTOS(1)} a{" "}
          {VISTO_DE_PONTOS(5)} pontos.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="np-sistema">Sistema</Label>
            <Input id="np-sistema" value={campos.sistema} onChange={(e) => setCampos({ ...campos, sistema: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="np-tipo">Tipo</Label>
            <Input id="np-tipo" value={campos.tipo} onChange={(e) => setCampos({ ...campos, tipo: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="np-rotulo">Nome na tela</Label>
            <Input id="np-rotulo" value={campos.rotulo} onChange={(e) => setCampos({ ...campos, rotulo: e.target.value })} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {NOTAS.map((n) => (
            <div key={n} className="space-y-1">
              <Label htmlFor={`np-nota-${n}`}>{ROTULO_DA_NOTA[n]}</Label>
              <Select value={String(notas[n])} onValueChange={(v) => setNotas({ ...notas, [n]: Number(v) })}>
                <SelectTrigger id={`np-nota-${n}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">0</SelectItem>
                  <SelectItem value="1">1</SelectItem>
                  <SelectItem value="2">2</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="np-prazo">Prazo padrão (horas)</Label>
            <Input
              id="np-prazo"
              type="number"
              min={1}
              value={campos.prazoHoras}
              onChange={(e) => setCampos({ ...campos, prazoHoras: e.target.value })}
              placeholder="vazio = usa o prazo da tarefa"
            />
          </div>
          <div className="space-y-1">
            <Label>Pontua</Label>
            <Select value={campos.pontuaPor} onValueChange={(v) => setCampos({ ...campos, pontuaPor: v as "pessoa" | "time" })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pessoa">Pessoa</SelectItem>
                <SelectItem value="time">Time</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={campos.respostaRapida}
              onCheckedChange={(v) => setCampos({ ...campos, respostaRapida: v === true })}
            />
            Primeira resposta ao cliente (+1 no peso)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={campos.contaNaMae}
              onCheckedChange={(v) => setCampos({ ...campos, contaNaMae: v === true })}
            />
            Conta dentro de outra tarefa
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={campos.aceitaAntecipacao}
              onCheckedChange={(v) => setCampos({ ...campos, aceitaAntecipacao: v === true })}
            />
            Paga bônus por antecipação
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 p-3">
          <span className="text-sm text-muted-foreground">
            Soma das notas {soma} → peso previsto <strong>{previsao}</strong> ({VISTO_DE_PONTOS(previsao)} pts)
          </span>
          <Button onClick={enviar} disabled={!valido || salvar.isPending}>
            Cadastrar peso
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}