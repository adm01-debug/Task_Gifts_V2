import { describe, it, expect, vi, beforeEach } from 'vitest';
import { trailsService } from '../../services/trailsService';
import { supabase } from '../../integrations/supabase/client';

import { profilesService } from '../../services/profilesService';

const mockRpc = vi.fn();

vi.mock('../../integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: (...args: any[]) => mockRpc(...args),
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
  });

  describe('completeModule', () => {
    it('usa o XP devolvido pelo servidor, com o bônus de combo já aplicado', async () => {
      const userId = 'u1';
      const moduleId = 'm1';
      const xpReward = 100;

      mockRpc.mockResolvedValueOnce({
        data: {
          success: true,
          already: false,
          progress: { id: 'p1', module_id: 'm1', completed_at: '2026-12-01T10:00:00Z' },
          xp: 150,
        },
        error: null,
      });

      const result = await trailsService.completeModule(userId, moduleId, undefined, xpReward);

      expect(mockRpc).toHaveBeenCalledWith('complete_trail_module', { p_module_id: 'm1', p_score: null });
      expect(profilesService.addXp).not.toHaveBeenCalled();
      expect(result.comboResult.finalXp).toBe(150);
      expect(result.comboResult.bonusXp).toBe(50);
      expect(result.comboResult.multiplier).toBe(1.5);
    });
  });

  describe('completeModule repetido', () => {
    it('módulo já concluído devolve a linha existente sem creditar XP nem missão', async () => {
      mockRpc.mockResolvedValueOnce({
        data: {
          success: true,
          already: true,
          progress: { id: 'p1', module_id: 'm1', completed_at: '2026-12-01T10:00:00Z' },
          xp: 0,
        },
        error: null,
      });

      const result = await trailsService.completeModule('u1', 'm1', 90, 100);

      expect(result.already).toBe(true);
      expect(result.comboResult.finalXp).toBe(0);
      expect(profilesService.addXp).not.toHaveBeenCalled();
    });
  });
});
