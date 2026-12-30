import { useState } from "react";
import { Link2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { buildVerificationUrl } from "@/lib/certificatePdf";
import type { UserCertification } from "@/services/certificationsService";

export interface CertificateActionsProps {
  userCert: UserCertification;
}

/**
 * Ação do certificado: cópia do link público de validação. O certificado não é
 * baixado — a validação é feita pela tela pública, com o código (E183).
 */
export function CertificateActions({ userCert }: CertificateActionsProps) {
  const [copied, setCopied] = useState(false);

  const code = userCert.certificate_code;
  const cert = userCert.certification;
  if (!code || !cert) return null;

  const handleCopy = async () => {
    const url = buildVerificationUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: "Link copiado", description: "Compartilhe para validação pública." });
    } catch {
      toast({ title: "Copie manualmente", description: url });
    }
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button size="sm" variant="ghost" onClick={handleCopy} aria-label="Copiar link de verificação">
        {copied ? (
          <Check className="mr-2 h-4 w-4 text-primary" aria-hidden="true" />
        ) : (
          <Link2 className="mr-2 h-4 w-4" aria-hidden="true" />
        )}
        Link de verificação
      </Button>
      <span className="font-mono text-xs text-muted-foreground">{code}</span>
    </div>
  );
}
