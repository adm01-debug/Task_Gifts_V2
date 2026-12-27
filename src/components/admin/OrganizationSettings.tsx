import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Building2, Upload, RotateCcw, Palette } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrganization } from "@/hooks/useOrganization";
import { useUrlDoArquivo } from "@/hooks/useArquivoDaOrganizacao";
import { useAuth } from "@/hooks/useAuth";
import { organizationService, type OrganizationUpdate } from "@/services/organizationService";
import { getContrastRatio, hexToHslString, meetsWCAG_AA, toHexColor } from "@/utils/colorContrast";
import { getErrorMessage } from "@/lib/errorMessages";

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <span className="text-sm font-medium leading-none">{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-14 rounded-md border border-border cursor-pointer bg-background"
          aria-label={label}
        />
        <Input value={value} onChange={(e) => onChange(e.target.value)} className="font-mono" />
      </div>
    </div>
  );
}

export function OrganizationSettings() {
  const { user } = useAuth();
  const { data: org, isLoading } = useOrganization();
  const qc = useQueryClient();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [primary, setPrimary] = useState("#6366f1");
  const [secondary, setSecondary] = useState("#a855f7");
  const [accent, setAccent] = useState("#10b981");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [faviconUrl, setFaviconUrl] = useState<string | null>(null);
  // `logo_url` guarda o caminho no bucket: a URL exibida vem assinada (etapa 34).
  const logoPreview = useUrlDoArquivo(logoUrl);
  const faviconPreview = useUrlDoArquivo(faviconUrl);

  useEffect(() => {
    if (!org) return;
    setName(org.name);
    setTagline(org.tagline ?? "");
    setCustomDomain(org.custom_domain ?? "");
    setPrimary(toHexColor(org.primary_color, "#6366f1"));
    setSecondary(toHexColor(org.secondary_color, "#a855f7"));
    setAccent(toHexColor(org.accent_color, "#10b981"));
    setLogoUrl(org.logo_url);
    setFaviconUrl(org.favicon_url);
  }, [org]);

  const contrast = getContrastRatio(primary, "#ffffff");
  // Limiar WCAG AA num só lugar: o helper de utils é a fonte da regra.
  const wcagOk = meetsWCAG_AA(primary, "#ffffff");

  // Etapa 123: o campo inválido recebe a mensagem ao lado e o foco, em vez de só um toast.
  const [erroCampo, setErroCampo] = useState<{ campo: "dominio" | "cor"; mensagem: string } | null>(null);
  const dominioRef = useRef<HTMLInputElement | null>(null);
  const corRef = useRef<HTMLDivElement | null>(null);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!org || !user) throw new Error("Sem organização");
      if (!wcagOk) throw new Error("Cor primária não atinge contraste WCAG AA (4.5:1)");
      const domain = customDomain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
      if (domain && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
        throw new Error("Domínio inválido. Ex.: minhaempresa.com");
      }
      const patch: OrganizationUpdate = {
        name,
        tagline: tagline || null,
        custom_domain: domain || null,
        primary_color: hexToHslString(primary),
        secondary_color: hexToHslString(secondary),
        accent_color: hexToHslString(accent),
        // Só vai o que foi trocado nesta tela: o serviço apaga o arquivo substituído,
        // e um formulário desatualizado desfaria (e apagaria) o envio de outra pessoa.
        logo_url: logoUrl !== org.logo_url ? logoUrl : undefined,
        favicon_url: faviconUrl !== org.favicon_url ? faviconUrl : undefined,
      };
      return organizationService.updateOrganization(org.id, patch, user.id);
    },
    onSuccess: () => {
      toast.success("Identidade atualizada com sucesso!");
      qc.invalidateQueries({ queryKey: ["organization"] });
    },
    onError: (err: unknown) => {
      // O campo com problema é descoberto no texto original; o que se mostra é o traduzido.
      const bruto = err instanceof Error ? err.message : "";
      const mensagem = bruto ? getErrorMessage(err) : "Falha ao salvar";
      if (/dom[ií]nio/i.test(bruto)) {
        setErroCampo({ campo: "dominio", mensagem });
        window.setTimeout(() => dominioRef.current?.focus(), 0);
      } else if (/contraste|cor/i.test(bruto)) {
        setErroCampo({ campo: "cor", mensagem });
        window.setTimeout(() => corRef.current?.focus(), 0);
      } else {
        setErroCampo(null);
      }
      toast.error("Não salvamos a identidade.", {
        description: `${mensagem} O que você preencheu foi mantido.`,
        duration: Infinity,
        closeButton: true,
      });
    },
  });

  const handleUpload = async (file: File, kind: "logo" | "favicon") => {
    if (!org) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Arquivo maior que 2MB");
      return;
    }
    try {
      const url = await organizationService.uploadAsset(org.id, file, kind);
      if (kind === "logo") setLogoUrl(url);
      else setFaviconUrl(url);
      toast.success(`${kind === "logo" ? "Logo" : "Favicon"} enviado`);
    } catch (err) {
      toast.error(err instanceof Error ? getErrorMessage(err) : "Upload falhou");
    }
  };

  if (isLoading) {
    // Anexo A1: skeleton com a forma do formulario, nao um texto de "Carregando"
    // para a tela nao pular quando os campos chegam.
    return (
      <Card aria-busy="true" aria-live="polite">
        <CardHeader>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-64" />
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="sr-only">Carregando organização…</p>
          {[0, 1, 2, 3].map((linha) => (
            <div key={linha} className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!org) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-3">
          <Building2 className="w-12 h-12 mx-auto text-muted-foreground" />
          <p className="text-muted-foreground">
            Nenhuma organização configurada. O sistema está usando a identidade padrão Task Gifts.
          </p>
          <p className="text-xs text-muted-foreground">
            Solicite ao suporte para provisionar sua organização white-label.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10">
              <Palette className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle>Identidade visual</CardTitle>
              <CardDescription>Customize logo, cores e marca da sua organização</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="organization-settings-1">Nome</Label>
              <Input id="organization-settings-1" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="organization-settings-2">Slogan</Label>
              <Input id="organization-settings-2" value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={120} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="organization-settings-3">Domínio customizado</Label>
            <Input id="organization-settings-3"
              ref={dominioRef}
              value={customDomain}
              onChange={(e) => { setCustomDomain(e.target.value); if (erroCampo?.campo === "dominio") setErroCampo(null); }}
              placeholder="ex.: portal.minhaempresa.com"
              maxLength={253}
              aria-invalid={erroCampo?.campo === "dominio" ? true : undefined}
              aria-describedby={erroCampo?.campo === "dominio" ? "dominio-erro" : undefined}
              className={erroCampo?.campo === "dominio" ? "border-destructive" : undefined}
            />
            {erroCampo?.campo === "dominio" && (
              <p id="dominio-erro" role="alert" className="text-xs text-destructive">
                {erroCampo.mensagem}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Após configurar o CNAME apontando para a plataforma, o tema desta organização será aplicado automaticamente ao acessar por este domínio (mesmo antes do login).
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="text-sm font-medium leading-none">Logo (máx 2MB)</span>
              <div className="flex items-center gap-3">
                {logoPreview && (
                  <img
                    src={logoPreview}
                    alt="Logo"
                    className="w-16 h-16 rounded-lg border border-border object-contain bg-muted"
                  />
                )}
                <Button variant="outline" size="sm" onClick={() => logoInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2" /> Enviar
                </Button>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0], "logo")}
                />
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-sm font-medium leading-none">Favicon (máx 2MB)</span>
              <div className="flex items-center gap-3">
                {faviconPreview && (
                  <img
                    src={faviconPreview}
                    alt="Favicon"
                    className="w-10 h-10 rounded border border-border object-contain bg-muted"
                  />
                )}
                <Button variant="outline" size="sm" onClick={() => faviconInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2" /> Enviar
                </Button>
                <input
                  ref={faviconInputRef}
                  type="file"
                  accept="image/png,image/x-icon,image/svg+xml"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0], "favicon")}
                />
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <div
              ref={corRef}
              tabIndex={-1}
              aria-describedby={erroCampo?.campo === "cor" ? "cor-primaria-erro" : undefined}
            >
              <ColorField label="Cor primária" value={primary} onChange={setPrimary} />
              {erroCampo?.campo === "cor" && (
                <p id="cor-primaria-erro" role="alert" className="text-xs text-destructive mt-1">
                  {erroCampo.mensagem}
                </p>
              )}
            </div>
            <ColorField label="Cor secundária" value={secondary} onChange={setSecondary} />
            <ColorField label="Cor de destaque" value={accent} onChange={setAccent} />
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/40 border border-border/50">
            <Badge variant={wcagOk ? "default" : "destructive"}>
              Contraste {contrast.toFixed(2)}:1
            </Badge>
            <span className="text-sm text-muted-foreground">
              {wcagOk
                ? "✓ Atende WCAG AA (mín. 4.5:1)"
                : "✗ Contraste insuficiente — ajuste a cor primária"}
            </span>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-border">
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-full border-2 border-border"
                style={{ backgroundColor: primary }}
              />
              <div
                className="w-8 h-8 rounded-full border-2 border-border"
                style={{ backgroundColor: secondary }}
              />
              <div
                className="w-8 h-8 rounded-full border-2 border-border"
                style={{ backgroundColor: accent }}
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  if (!org) return;
                  setName(org.name);
                  setTagline(org.tagline ?? "");
                  setPrimary(toHexColor(org.primary_color, "#6366f1"));
                  setSecondary(toHexColor(org.secondary_color, "#a855f7"));
                  setAccent(toHexColor(org.accent_color, "#10b981"));
                  setLogoUrl(org.logo_url);
                  setFaviconUrl(org.favicon_url);
                }}
              >
                <RotateCcw className="w-4 h-4 mr-2" /> Reverter
              </Button>
              <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !wcagOk}>
                {saveMutation.isPending ? "Salvando…" : "Salvar identidade"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}