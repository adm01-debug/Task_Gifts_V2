import { useState } from "react";
import { Link2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { useCurrentProfile } from "@/hooks/useProfiles";
import { useOrganization } from "@/hooks/useOrganization";
import { buildVerificationUrl } from "@/lib/certificateUrl";
import type { UserCertification } from "@/services/certificationsService";

export interface CertificateActionsProps {
  userCert: UserCertification;
}

/**
 * Ações de emissão do certificado: download do PDF (com QR de verificação)
 * e cópia do link público de validação.
 */
export function CertificateActions({ userCert }: CertificateActionsProps) {
  useCurrentProfile();
  useOrganization();
  const [] = useState(false);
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
