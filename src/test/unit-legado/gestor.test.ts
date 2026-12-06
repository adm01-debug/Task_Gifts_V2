import { describe, it, expect } from 'vitest';
import { calculateRiskLevel, diasDesdeAcesso } from '../../components/manager/ManagerComponents';

const hoje = new Date().toISOString();
const diasAtras = (d: number) => new Date(Date.now() - d * 24 * 60 * 60 * 1000).toISOString();

describe('risco da equipe no dashboard do gestor', () => {
  it('acesso hoje nao vira risco alto, mesmo com streak zerado e updated_at antigo', () => {
    expect(calculateRiskLevel({ streak: 0, lastAccessAt: hoje, hireDate: diasAtras(200) })).not.toBe('high');
    expect(calculateRiskLevel({ streak: 10, lastAccessAt: hoje, hireDate: diasAtras(200) })).toBe('low');
  });

  it('sem data de acesso cai em risco medio, nao alto', () => {
    expect(calculateRiskLevel({ streak: 5, lastAccessAt: null })).toBe('medium');
  });

  it('mais de 7 dias sem acessar e risco alto', () => {
    expect(calculateRiskLevel({ streak: 10, lastAccessAt: diasAtras(9), hireDate: diasAtras(300) })).toBe('high');
  });

  it('quem entrou ha menos de 7 dias e tratado como novo', () => {
    expect(calculateRiskLevel({ streak: 0, lastAccessAt: null, hireDate: diasAtras(2) })).toBe('low');
  });

  it('data invalida nao derruba a pagina', () => {
    expect(diasDesdeAcesso('nao e data')).toBeNull();
    expect(diasDesdeAcesso(undefined)).toBeNull();
  });
});
