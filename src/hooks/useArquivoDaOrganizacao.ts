import { useQuery } from "@tanstack/react-query";
import { organizationService } from "@/services/organizationService";

/**
 * Etapa 34 — `logo_url`/`favicon_url` guardam o caminho do arquivo no bucket
 * privado `org-assets`, nao uma URL. Assinar sob demanda evita a URL de 1 ano
 * que expirava e deixava a organizacao sem logo.
 *
 * URL http(s) (valor legado) passa direto: nao ha o que assinar.
 */
export function useArquivoDaOrganizacao(valor: string | null | undefined) {
  const precisaAssinar = !!valor && !/^https?:\/\//i.test(valor);

  return useQuery({
    queryKey: ["org-asset", valor ?? ""],
    enabled: precisaAssinar,
    // Assinatura de 1 ano: renovar de 30 em 30 min so custa um request por sessao.
    staleTime: 1000 * 60 * 30,
    retry: 1,
    queryFn: () => organizationService.assinarLogo(valor as string),
  });
}

/** Caminho pronto para `<img src>`: URL legada, assinatura pronta ou nada. */
export function useUrlDoArquivo(valor: string | null | undefined): string | null {
  const { data: assinada } = useArquivoDaOrganizacao(valor);
  if (!valor) return null;
  if (/^https?:\/\//i.test(valor)) return valor;
  return assinada ?? null;
}
