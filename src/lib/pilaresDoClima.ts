/**
 * Pilares do clima (tipo e r?tulos em pt/en/es).
 * Movido de climateSurveyService para livrar a lib da depend?ncia de servi?os (E184).
 */

export type ClimatePillar = 
  | 'recognition' | 'autonomy' | 'growth' | 'leadership' | 'peers'
  | 'purpose' | 'environment' | 'communication' | 'benefits' | 'balance';

export const PILLAR_LABELS: Record<ClimatePillar, { pt: string; en: string; es: string }> = {
  recognition: { pt: 'Reconhecimento', en: 'Recognition', es: 'Reconocimiento' },
  autonomy: { pt: 'Autonomia', en: 'Autonomy', es: 'Autonomía' },
  growth: { pt: 'Crescimento', en: 'Growth', es: 'Crecimiento' },
  leadership: { pt: 'Liderança', en: 'Leadership', es: 'Liderazgo' },
  peers: { pt: 'Pares', en: 'Peers', es: 'Pares' },
  purpose: { pt: 'Propósito', en: 'Purpose', es: 'Propósito' },
  environment: { pt: 'Ambiente', en: 'Environment', es: 'Ambiente' },
  communication: { pt: 'Comunicação', en: 'Communication', es: 'Comunicación' },
  benefits: { pt: 'Benefícios', en: 'Benefits', es: 'Beneficios' },
  balance: { pt: 'Equilíbrio', en: 'Balance', es: 'Equilibrio' },
};

