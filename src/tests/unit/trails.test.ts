import { describe, it, expect, vi, beforeEach } from 'vitest';
import { trailsService } from '../../services/trailsService';
import { supabase } from '../../integrations/supabase/client';
import { comboService } from '../../services/comboService';
import { profilesService } from '../../services/profilesService';

const mockSingle = vi.fn();
const mockMaybeSingle = vi.fn();
// Cadeia única: eq/is/limit devolvem a si próprios e select expõe as
// terminações (maybeSingle/single) — é o formato que o serviço consome.
const encadeavel: any = {};
encadeavel.eq = () => encadeavel;
encadeavel.is = vi.fn(() => encadeavel);
// O serviço relê a linha existente com limit(1), que devolve lista.
encadeavel.limit = vi.fn(async () => ({ data: [], error: null }));
encadeavel.select = () => ({ maybeSingle: mockMaybeSingle, single: mockSingle });
const mockEq: any = () => encadeavel;
const mockSelect = () => encadeavel;

vi.mock('../../integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: () => encadeavel,
      eq: mockEq,
      update: () => encadeavel,
      single: mockSingle,
    })),
  },
}));

vi.mock('../../services/comboService', () => ({
  comboService: {
    registerAction: vi.fn(),
  },
}));

vi.mock('../../services/profilesService', () => ({
  profilesService: {
    addXp: vi.fn(),
  },
}));

vi.mock('../../services/missionsService', () => ({
  missionsService: {
    incrementByMetricKey: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../../services/achievementsService', () => ({
  achievementsService: {
    checkTrailAchievements: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../../services/auditService', () => ({
  auditService: {
    log: vi.fn().mockResolvedValue({}),
  },
}));

describe('trailsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    encadeavel.limit.mockResolvedValue({ data: [], error: null });
  });

  describe('completeModule', () => {
    it('should register action in comboService and add XP to profile', async () => {
      const userId = 'u1';
      const moduleId = 'm1';
      const xpReward = 100;

      mockMaybeSingle.mockResolvedValueOnce({ data: { id: 'p1', completed_at: new Date().toISOString() }, error: null });
      (comboService.registerAction as any).mockResolvedValue({ finalXp: 150, bonusXp: 50, combo: { current_multiplier: 1.5 } });

      const result = await trailsService.completeModule(userId, moduleId, undefined, xpReward);

      expect(comboService.registerAction).toHaveBeenCalledWith(userId, xpReward);
      expect(profilesService.addXp).toHaveBeenCalledWith(userId, 150, 'module_completed', {
        kind: 'trail',
        sourceId: moduleId,
      });
      expect(result.comboResult.multiplier).toBe(1.5);
    });
  });

  describe('completeModule repetido', () => {
    it('módulo já concluído devolve a linha existente sem creditar XP nem missão', async () => {
      // O update filtra completed_at IS NULL: a reconclusão não acha linha.
      mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
      encadeavel.limit.mockResolvedValueOnce({
        data: [{ id: 'p1', module_id: 'm1', completed_at: '2026-12-01T10:00:00Z' }],
        error: null,
      });

      const result = await trailsService.completeModule('u1', 'm1', 90, 100);

      expect(encadeavel.is).toHaveBeenCalledWith('completed_at', null);
      expect(result.already).toBe(true);
      expect(result.comboResult.finalXp).toBe(0);
      expect(comboService.registerAction).not.toHaveBeenCalled();
      expect(profilesService.addXp).not.toHaveBeenCalled();
    });
  });
});
