/**
 * Etapa 161: onde cada tour parou, por usuario.
 *
 * O "concluido" ja' vive no localStorage e no perfil (`profiles.tour_completed`,
 * etapa 177). Falta distinguir "concluido" de "pulado no passo 4": o pulo guarda
 * `dismissed` com o passo, e o TourLauncher oferece retomar dali.
 */

export type StatusDoTour = "completed" | "dismissed";

export interface ProgressoDeUmTour {
  status: StatusDoTour;
  lastStep: number;
}

export type ProgressoDosTours = Record<string, ProgressoDeUmTour>;

const CHAVE = "onboarding-tours-progresso";

export function lerProgresso(chaveUsuario: string): ProgressoDosTours {
  try {
    const bruto = localStorage.getItem(`${CHAVE}:${chaveUsuario}`);
    if (!bruto) return {};
    const dados = JSON.parse(bruto) as unknown;
    if (!dados || typeof dados !== "object") return {};
    const saida: ProgressoDosTours = {};
    for (const [tourId, valor] of Object.entries(dados as Record<string, unknown>)) {
      const item = valor as Partial<ProgressoDeUmTour> | null;
      if (!item || typeof item !== "object") continue;
      if (item.status !== "completed" && item.status !== "dismissed") continue;
      const passo = Number(item.lastStep);
      saida[tourId] = {
        status: item.status,
        lastStep: Number.isFinite(passo) && passo > 0 ? Math.floor(passo) : 0,
      };
    }
    return saida;
  } catch {
    // storage indisponivel ou lista corrompida conta como vazia
    return {};
  }
}

export function gravarProgresso(chaveUsuario: string, progresso: ProgressoDosTours): void {
  try {
    localStorage.setItem(`${CHAVE}:${chaveUsuario}`, JSON.stringify(progresso));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Passo em que o tour deve abrir. So retoma o que foi pulado no meio: tour
 * concluido recomeca do zero, e passo fora do intervalo cai no primeiro.
 */
export function passoParaRetomar(
  progresso: ProgressoDosTours,
  tourId: string,
  totalDePassos: number,
): number {
  const item = progresso[tourId];
  if (!item || item.status !== "dismissed") return 0;
  if (totalDePassos <= 0) return 0;
  return Math.min(item.lastStep, totalDePassos - 1);
}
