import { useState, useEffect, useId } from "react";
import { useTwoFactor } from "@/hooks/useTwoFactor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Shield, ShieldCheck, ShieldOff, Copy, Check, AlertTriangle, Download, KeyRound, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { logger } from "@/services/loggingService";
import QRCode from "qrcode";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useReauth } from "@/components/security/ReauthProvider";
import { cn } from "@/lib/utils";

const PASSOS = ["Escanear", "Confirmar código", "Guardar códigos"] as const;

/** Nome do arquivo com os codigos de backup, para baixar e guardar fora do app. */
const baixarCodigos = (codigos: string[]) => {
  const conteudo = [
    "Códigos de backup da autenticação de dois fatores",
    "",
    "Cada código serve uma única vez, no lugar do código do aplicativo.",
    "",
    ...codigos,
    "",
  ].join("\n");
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "codigos-de-backup-2fa.txt";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export function TwoFactorSetup() {
  const {
    isLoading,
    isEnabled,
    setup,
    isSettingUp,
    setupData,
    verifyAndEnable,
    isVerifying,
    disable,
    isDisabling,
  } = useTwoFactor();

  const [verificationCode, setVerificationCode] = useState("");
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedBackup, setCopiedBackup] = useState(false);
  const [erroCodigo, setErroCodigo] = useState("");
  const [passo, setPasso] = useState(1);
  const [guardeiCodigos, setGuardeiCodigos] = useState(false);
  const [pedindoCancelar, setPedindoCancelar] = useState(false);
  const passoStatusId = useId();
  const codigoErroId = useId();

  useEffect(() => {
    if (setupData?.qrCodeUrl) {
      QRCode.toDataURL(setupData.qrCodeUrl, { width: 200, margin: 2 })
        .then(setQrCodeDataUrl)
        .catch((err: unknown) => logger.apiError('QR code generation', err, 'TwoFactorSetup'));
    }
  }, [setupData?.qrCodeUrl]);

  const handleSetup = async () => {
    try {
      await setup();
      setShowSetup(true);
      setPasso(1);
      setVerificationCode("");
      setErroCodigo("");
      setGuardeiCodigos(false);
    } catch (err: unknown) {
      logger.apiError('2FA setup', err, 'TwoFactorSetup');
    }
  };

  const confirmarCodigo = (codigo: string) => {
    if (codigo.length !== 6) {
      setErroCodigo("Digite os 6 dígitos do aplicativo.");
      return;
    }
    setErroCodigo("");
    verifyAndEnable(codigo, {
      onSuccess: (success) => {
        if (success) {
          // Os codigos de backup so aparecem para quem acabou de ativar.
          setPasso(3);
        } else {
          setVerificationCode("");
          setErroCodigo("Código inválido. Confira o aplicativo e tente de novo.");
        }
      },
    });
  };

  /** Ao completar os 6 digitos o codigo e enviado sozinho, como no login. */
  const handleCodigoCompleto = (valor: string) => {
    setVerificationCode(valor);
    if (valor.length !== 6) {
      setErroCodigo("");
      return;
    }
    window.setTimeout(() => confirmarCodigo(valor), 100);
  };

  const fecharSetup = () => {
    setShowSetup(false);
    setPasso(1);
    setVerificationCode("");
    setErroCodigo("");
    setGuardeiCodigos(false);
  };

  const pedirCancelar = () => setPedindoCancelar(true);

  const { requireReauth } = useReauth();
  const [pedindoDesativar, setPedindoDesativar] = useState(false);
  const handleDisable = () => setPedindoDesativar(true);

  const copySecret = () => {
    if (setupData?.secret) {
      navigator.clipboard.writeText(setupData.secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
      toast.success("Chave copiada!");
    }
  };

  const copyBackupCodes = () => {
    if (setupData?.backupCodes) {
      navigator.clipboard.writeText(setupData.backupCodes.join("\n"));
      setCopiedBackup(true);
      setTimeout(() => setCopiedBackup(false), 2000);
      toast.success("Códigos de backup copiados!");
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64 mt-2" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-10 w-32" />
        </CardContent>
      </Card>
    );
  }

  const passoAtual = PASSOS[passo - 1];

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <CardTitle>Autenticação de Dois Fatores (2FA)</CardTitle>
            </div>
            {isEnabled && passo < 3 ? (
              <Badge variant="default" className="bg-success/10">
                <ShieldCheck className="h-3 w-3 mr-1" />
                Ativado
              </Badge>
            ) : !isEnabled ? (
              <Badge variant="secondary">
                <ShieldOff className="h-3 w-3 mr-1" />
                Desativado
              </Badge>
            ) : null}
          </div>
          <CardDescription>
            Adicione uma camada extra de segurança à sua conta usando um aplicativo autenticador
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {showSetup && setupData ? (
            <div className="space-y-6">
              <div className="space-y-2">
                <nav aria-label="Progresso da configuração">
                  <ol className="flex flex-wrap gap-2 text-sm">
                    {PASSOS.map((rotulo, indice) => {
                      const numero = indice + 1;
                      const atual = numero === passo;
                      const concluido = numero < passo;
                      return (
                        <li key={rotulo}>
                          <span
                            aria-current={atual ? "step" : undefined}
                            className={cn(
                              "flex items-center gap-2 rounded-md border px-3 py-1.5",
                              atual && "border-primary text-foreground font-medium",
                              concluido && "border-success/40 text-muted-foreground",
                              !atual && !concluido && "border-border text-muted-foreground",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "flex h-5 w-5 items-center justify-center rounded-full text-xs",
                                atual && "bg-primary text-primary-foreground",
                                concluido && "bg-success/20 text-success",
                                !atual && !concluido && "bg-muted",
                              )}
                            >
                              {concluido ? <Check className="h-3 w-3" /> : numero}
                            </span>
                            {rotulo}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </nav>
                <Progress
                  aria-label="Progresso da configuração do 2FA"
                  value={(passo / PASSOS.length) * 100}
                  valueText={`${passo} de ${PASSOS.length}`}
                />
                <p id={passoStatusId} role="status" aria-label={`Passo ${passo} de ${PASSOS.length}`} className="text-sm text-muted-foreground">
                  Passo {passo} de {PASSOS.length}: {passoAtual}
                </p>
              </div>

              {passo === 1 && (
                <div className="space-y-4">
                  <div className="bg-muted/50 p-4 rounded-lg">
                    <h4 className="font-medium mb-2 flex items-center gap-2">
                      <Smartphone className="h-4 w-4" aria-hidden="true" />
                      1. Escaneie o QR Code
                    </h4>
                    <p className="text-sm text-muted-foreground mb-4">
                      Use um aplicativo como Google Authenticator, Authy ou 1Password
                    </p>
                    {qrCodeDataUrl && (
                      <div className="flex justify-center bg-white p-4 rounded-lg w-fit mx-auto">
                        <img src={qrCodeDataUrl} alt="QR code 2FA" />
                      </div>
                    )}
                  </div>

                  <div className="bg-muted/50 p-4 rounded-lg">
                    <h4 className="font-medium mb-2 flex items-center gap-2">
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      Não consegue escanear? Use a chave de 2FA
                    </h4>
                    <p className="text-sm text-muted-foreground mb-2">
                      O aplicativo permite digitar a chave manualmente no lugar do QR Code.
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-background p-2 rounded text-sm break-all">
                        {setupData.secret}
                      </code>
                      <Button size="icon" variant="outline" onClick={copySecret} aria-label="Copiar chave de 2FA">
                        {copiedSecret ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => setPasso(2)}>Já escaneei, continuar</Button>
                    <Button variant="ghost" onClick={pedirCancelar}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}

              {passo === 2 && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="verification-code">2. Digite o código do aplicativo</Label>
                    <p className="text-sm text-muted-foreground">
                      O código de 6 dígitos muda a cada 30 segundos. Assim que os 6 dígitos
                      aparecem, a ativação acontece sozinha.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <InputOTP
                        id="verification-code"
                        aria-label="Código do aplicativo autenticador"
                        aria-describedby={erroCodigo ? codigoErroId : passoStatusId}
                        value={verificationCode}
                        onChange={handleCodigoCompleto}
                        maxLength={6}
                        disabled={isVerifying}
                        autoFocus
                      >
                        <InputOTPGroup>
                          {[0, 1, 2, 3, 4, 5].map((i) => (
                            <InputOTPSlot key={i} index={i} />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                      <Button
                        onClick={() => confirmarCodigo(verificationCode)}
                        disabled={isVerifying || verificationCode.length !== 6}
                      >
                        {isVerifying ? "Verificando..." : "Verificar e ativar"}
                      </Button>
                    </div>
                    {erroCodigo && (
                      <p id={codigoErroId} role="alert" className="text-sm font-medium text-destructive">
                        {erroCodigo}
                      </p>
                    )}
                    {isVerifying && <p role="status" className="text-sm text-muted-foreground">Conferindo o código…</p>}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => setPasso(1)}>
                      Voltar
                    </Button>
                    <Button variant="ghost" onClick={pedirCancelar}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}

              {passo === 3 && (
                <div className="space-y-4">
                  <div className="bg-warning/10 border border-warning/40 p-4 rounded-lg">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-5 w-5 text-warning-strong shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="flex-1">
                        <h4 className="font-medium text-warning-strong dark:text-warning-strong">
                          3. Guarde os códigos de backup
                        </h4>
                        <p className="text-sm text-muted-foreground mt-1 mb-3">
                          Cada código serve uma vez, se você perder o celular. Eles não aparecem de novo
                          depois desta tela.
                        </p>
                        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 list-none p-0" aria-label="Códigos de backup">
                          {setupData.backupCodes.map((code) => (
                            <li key={code}>
                              <code className="block bg-background p-1 rounded text-xs text-center">
                                {code}
                              </code>
                            </li>
                          ))}
                        </ul>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" onClick={copyBackupCodes}>
                            {copiedBackup ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                            Copiar códigos
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => baixarCodigos(setupData.backupCodes)}>
                            <Download className="h-4 w-4 mr-2" />
                            Baixar .txt
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <input
                      id="guardei-codigos"
                      type="checkbox"
                      className="mt-1 h-4 w-4"
                      checked={guardeiCodigos}
                      onChange={(e) => setGuardeiCodigos(e.target.checked)}
                    />
                    <Label htmlFor="guardei-codigos" className="text-sm font-normal">
                      Guardei meus códigos em um lugar seguro
                    </Label>
                  </div>

                  <Button onClick={fecharSetup} disabled={!guardeiCodigos}>
                    Concluir
                  </Button>
                </div>
              )}
            </div>
          ) : isEnabled ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Sua conta está protegida com autenticação de dois fatores.
                Ao fazer login, você precisará fornecer um código do seu aplicativo autenticador.
              </p>
              <Button
                variant="destructive"
                onClick={handleDisable}
                disabled={isDisabling}
              >
                {isDisabling ? "Desativando..." : "Desativar 2FA"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Ative a autenticação de dois fatores para proteger sua conta contra acessos não autorizados.
              </p>
              <Button onClick={handleSetup} disabled={isSettingUp}>
                {isSettingUp ? "Configurando..." : "Configurar 2FA"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>


        <ConfirmDialog
          open={pedindoDesativar}
          onOpenChange={setPedindoDesativar}
          variant="danger"
          title="Desativar a verificação em duas etapas?"
          description="Sua conta passa a depender só da senha. Se alguém descobrir a senha, entra sem pedir código."
          confirmText="Desativar"
          cancelText="Manter ativa"
          onConfirm={() => {
            setPedindoDesativar(false);
            // Quem tem a sessao aberta num aparelho alheio nao pode desligar
            // a protecao sem saber a senha.
            requireReauth("desativar a verificação em duas etapas", () => disable());
          }}
          onCancel={() => setPedindoDesativar(false)}
        />

        <ConfirmDialog
          open={pedindoCancelar}
          onOpenChange={setPedindoCancelar}
          variant="warning"
          title="Sair sem ativar o 2FA?"
          description="O código do QR Code deixa de valer. Para ativar depois, é preciso configurar de novo e escanear um novo código."
          confirmText="Sair sem ativar"
          cancelText="Continuar configurando"
          onConfirm={() => {
            setPedindoCancelar(false);
            fecharSetup();
          }}
          onCancel={() => setPedindoCancelar(false)}
        />
    </>
  );
}
