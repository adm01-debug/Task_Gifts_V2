import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Link2, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  tarefaPontuacaoService,
  type TarefaPontuacaoConfig,
} from "@/services/tarefaPontuacaoService";
import { getErrorMessage } from "@/lib/errorMessages";

/**
 * Aba "Tarefas": o dono decide quanto vale uma tarefa do kit promo-tarefas e
 * amarra o colaborador do Departamento Pessoal ao perfil daqui. Sem o vinculo
 * o evento chega sem dono e a conclusao fica pendente.
 */

type Formulario = Omit<TarefaPontuacaoConfig, "atualizado_em" | "atualizado_por">;

const VALORES_PADRAO: Formulario = {
  xp_padrao: 50,
  coins_padrao: 25,
  xp_por_hora_util_atraso: 10,
  bonus_antecipacao_percent: 10,
  percentual_xp_em_atraso: 100,
  percentual_moedas_em_atraso: 50,
};

const CAMPOS: Array<{ chave: keyof Formulario; rotulo: string; ajuda: string; max: number }> = [
  { chave: "xp_padrao", rotulo: "XP por tarefa", ajuda: "XP pago quando a tarefa é concluída no prazo.", max: 10000 },
  { chave: "coins_padrao", rotulo: "Moedas por tarefa", ajuda: "Moedas pagas quando a tarefa é concluída no prazo.", max: 10000 },
  {
    chave: "xp_por_hora_util_atraso",
    rotulo: "XP perdido por hora util de atraso",
    ajuda: "O sistema dono manda as horas uteis de atraso; cada uma desconta este valor.",
    max: 10000,
  },
  {
    chave: "bonus_antecipacao_percent",
    rotulo: "Bônus de antecipação (%)",
    ajuda: "Percentual de XP a mais quando a entrega vem antes do prazo.",
    max: 100,
  },
  {
    chave: "percentual_xp_em_atraso",
    rotulo: "XP pago na conclusao atrasada (%)",
    ajuda: "Quanto do XP padrão a conclusão atrasada ainda paga.",
    max: 100,
  },
  {
    chave: "percentual_moedas_em_atraso",
    rotulo: "Moedas pagas na conclusao atrasada (%)",
    ajuda: "Quanto das moedas padrão a conclusão atrasada ainda paga.",
    max: 100,
  },
];

/** `null` = usa o que veio do banco; ao digitar, o rascunho manda. */
type Rascunho = { valores: Formulario } | null;

function formDoRascunho(config: TarefaPontuacaoConfig | null | undefined, rascunho: Rascunho): Formulario {
  if (rascunho) return rascunho.valores;
  if (!config) return VALORES_PADRAO;
  return {
    xp_padrao: config.xp_padrao,
    coins_padrao: config.coins_padrao,
    xp_por_hora_util_atraso: config.xp_por_hora_util_atraso,
    bonus_antecipacao_percent: config.bonus_antecipacao_percent,
    percentual_xp_em_atraso: config.percentual_xp_em_atraso,
    percentual_moedas_em_atraso: config.percentual_moedas_em_atraso,
  };
}

export function TarefaPontuacaoManager() {
  const qc = useQueryClient();
  const [rascunho, setRascunho] = useState<Rascunho>(null);
  const [dpId, setDpId] = useState("");
  const [email, setEmail] = useState("");

  const config = useQuery({
    queryKey: ["tarefa-pontuacao-config"],
    queryFn: () => tarefaPontuacaoService.carregar(),
  });

  const vinculos = useQuery({
    queryKey: ["tarefa-pontuacao-vinculos"],
    queryFn: () => tarefaPontuacaoService.listarVinculos(),
  });

  const form = formDoRascunho(config.data, rascunho);
  const alterar = (chave: keyof Formulario, valor: number) =>
    setRascunho((r) => ({ valores: { ...formDoRascunho(config.data, r), [chave]: valor } }));

  const salvar = useMutation({
    mutationFn: () => tarefaPontuacaoService.salvar(form),
    onSuccess: () => {
      toast.success("Pontuacao de tarefas salva");
      setRascunho(null);
      void qc.invalidateQueries({ queryKey: ["tarefa-pontuacao-config"] });
    },
    onError: (erro: Error) => toast.error(erro.message ? getErrorMessage(erro) : "Não foi possível salvar a pontuação"),
  });

  const vincular = useMutation({
    mutationFn: () => tarefaPontuacaoService.vincular(dpId.trim(), email.trim()),
    onSuccess: () => {
      toast.success("Colaborador vinculado ao perfil");
      setDpId("");
      setEmail("");
      void qc.invalidateQueries({ queryKey: ["tarefa-pontuacao-vinculos"] });
    },
    onError: (erro: Error) => toast.error(erro.message ? getErrorMessage(erro) : "Não foi possível vincular o colaborador"),
  });

  const invalido =
    dpId.trim().length === 0 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" aria-hidden="true" /> Pontuacao das tarefas
          </CardTitle>
          <CardDescription>
            Estes valores valem para toda tarefa que chega do kit promo-tarefas. A troca so afeta
            tarefas concluídas depois de salvar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {config.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {CAMPOS.map((c) => (
                <Skeleton key={c.chave} className="h-16 w-full" />
              ))}
            </div>
          ) : config.isError ? (
            <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 p-3 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 text-destructive" aria-hidden="true" />
              <span>Não foi possível carregar a pontuação. Tente novamente mais tarde.</span>
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                {CAMPOS.map((c) => (
                  <div key={c.chave} className="space-y-1.5">
                    <Label htmlFor={`tarefa-${c.chave}`}>{c.rotulo}</Label>
                    <Input
                      id={`tarefa-${c.chave}`}
                      type="number"
                      min={0}
                      max={c.max}
                      value={form[c.chave]}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        alterar(c.chave, Number.isFinite(n) ? Math.min(Math.max(n, 0), c.max) : 0);
                      }}
                    />
                    <p className="text-xs text-muted-foreground">{c.ajuda}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {config.data?.atualizado_em
                    ? `Ultima alteracao em ${new Date(config.data.atualizado_em).toLocaleString("pt-BR")}`
                    : "Ainda com os valores padrão"}
                </p>
                <Button onClick={() => salvar.mutate()} disabled={salvar.isPending}>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {salvar.isPending ? "Salvando…" : "Salvar pontuacao"}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" aria-hidden="true" /> Colaborador do DP ligado ao perfil
          </CardTitle>
          <CardDescription>
            O kit envia o id do colaborador do Departamento Pessoal; sem este vinculo a tarefa
            chega sem dono e a conclusao fica pendente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (!invalido) vincular.mutate();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="vinculo-dp-id">Id do colaborador no DP</Label>
              <Input
                id="vinculo-dp-id"
                value={dpId}
                onChange={(e) => setDpId(e.target.value)}
                placeholder="00000000-0000-0000-0000-000000000000"
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vinculo-email">E-mail do perfil aqui</Label>
              <Input
                id="vinculo-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colaborador@promobrindes.com.br"
              />
            </div>
            <Button type="submit" disabled={invalido || vincular.isPending}>
              {vincular.isPending ? "Vinculando…" : "Vincular"}
            </Button>
          </form>

          {vinculos.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : vinculos.isError ? (
            <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 p-3 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 text-destructive" aria-hidden="true" />
              <span>Não foi possível carregar os vínculos.</span>
            </div>
          ) : (vinculos.data ?? []).length === 0 ? (
            <EmptyState
              icon={Link2}
              title="Nenhum colaborador vinculado"
              description="Enquanto nenhum colaborador estiver vinculado, as tarefas do kit chegam sem dono e nao pontuam."
            />
          ) : (
            <ul className="divide-y divide-border">
              {(vinculos.data ?? []).map((v) => (
                <li key={v.dp_colaborador_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span className="font-medium">{v.email}</span>
                  <span className="font-mono text-xs text-muted-foreground">{v.dp_colaborador_id}</span>
                  <span className="text-xs text-muted-foreground">
                    desde {new Date(v.vinculado_em).toLocaleDateString("pt-BR")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
