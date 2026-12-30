import { Award, Crown, Lock, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGamificationAppearance, useMyTitles } from "@/hooks/useGamificationAppearance";
import { rotuloRaridade, tituloCompleto } from "@/services/gamificationAppearanceService";
import { cn } from "@/lib/utils";

/**
 * O que o administrador cadastra em Selos e Titulos, mostrado ao colaborador.
 *
 * As tabelas `custom_badges` e `custom_titles` existem desde a migration
 * 20251223013914 e so tinham tela de administracao: quem recebia o selo nao
 * via nada. Aqui eles aparecem ao lado das conquistas de `achievements`,
 * sem substituilas.
 */
export function ColecaoDeSelos() {
  const { selos, titulos, carregando, erro } = useGamificationAppearance();
  const meusTitulos = useMyTitles();

  if (carregando) {
    return <Skeleton className="h-32 w-full rounded-xl" />;
  }

  if (erro) {
    return (
      <Card className="border-border bg-card">
        <CardContent className="py-6 text-center text-corpo text-muted-foreground">
          Nao foi possivel carregar os selos.
        </CardContent>
      </Card>
    );
  }

  if (selos.length === 0 && titulos.length === 0) return null;

  const recebidos = new Set((meusTitulos.data ?? []).map((t) => t.title_id));

  return (
    <Card className="border-border bg-card shadow-lg">
      <CardHeader className="pb-4">
        <div className="space-y-1">
          <p className="text-caption font-semibold tracking-wider text-primary">Colecao</p>
          <CardTitle className="flex items-center gap-2 text-xl font-bold text-foreground">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden />
            Selos e titulos da empresa
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="selos" className="space-y-4">
          <TabsList>
            <TabsTrigger value="selos" className="gap-1.5">
              <Award className="h-4 w-4" aria-hidden />
              Selos ({selos.length})
            </TabsTrigger>
            <TabsTrigger value="titulos" className="gap-1.5">
              <Crown className="h-4 w-4" aria-hidden />
              Titulos ({titulos.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="selos" className="mt-0 focus-visible:outline-none">
            <ul className="grid gap-3 sm:grid-cols-2">
              {selos.map((selo) => (
                <li key={selo.id} className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl"
                    style={
                      selo.color
                        ? { backgroundColor: `color-mix(in srgb, ${selo.color} 10%, transparent)` }
                        : undefined
                    }
                    aria-hidden
                  >
                    {selo.icon ?? "🏆"}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-bloco font-semibold text-foreground">{selo.name}</p>
                      {selo.rarity && <Badge variant="neutral">{rotuloRaridade(selo.rarity)}</Badge>}
                    </div>
                    {selo.description && <p className="text-caption text-muted-foreground">{selo.description}</p>}
                    <p className="text-caption text-primary">
                      +{selo.xp_reward ?? 0} XP
                      {(selo.coin_reward ?? 0) > 0 && ` / +${selo.coin_reward} moedas`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </TabsContent>

          <TabsContent value="titulos" className="mt-0 focus-visible:outline-none">
            <ul className="grid gap-3 sm:grid-cols-2">
              {titulos.map((titulo) => {
                const tem = recebidos.has(titulo.id);
                return (
                  <li
                    key={titulo.id}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-4",
                      tem ? "border-primary/40 bg-primary/5" : "border-border bg-muted/40",
                    )}
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl"
                      style={
                      titulo.color
                        ? { backgroundColor: `color-mix(in srgb, ${titulo.color} 10%, transparent)` }
                        : undefined
                    }
                      aria-hidden
                    >
                      {tem ? (titulo.icon ?? "👑") : <Lock className="h-4 w-4 text-muted-foreground" />}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-bloco font-semibold text-foreground">{tituloCompleto(titulo)}</p>
                        {tem ? <Badge variant="success">Conquistado</Badge> : <Badge variant="neutral">A conquistar</Badge>}
                      </div>
                      {titulo.description && <p className="text-caption text-muted-foreground">{titulo.description}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
