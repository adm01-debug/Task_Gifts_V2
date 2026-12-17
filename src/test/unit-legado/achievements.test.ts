import { describe, it, expect, vi, beforeEach } from 'vitest';
import { achievementsService } from '../../services/achievementsService';
import { supabase } from '../../integrations/supabase/client';

const { mockRpc, mockSelect, mockEq, mockMaybeSingle, mockInsert } = vi.hoisted(() => ({
  mockRpc: vi.fn().mockResolvedValue({ error: null }),
  mockSelect: vi.fn().mockReturnThis(),
  mockEq: vi.fn().mockReturnThis(),
  mockMaybeSingle: vi.fn(),
  mockInsert: vi.fn().mockReturnThis(),
}));

vi.mock('../../integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: mockSelect,
      eq: mockEq,
      maybeSingle: mockMaybeSingle,
      insert: mockInsert,
      update: vi.fn(),
    })),
    rpc: mockRpc,
  },
}));

describe('achievementsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelect.mockReturnThis();
    mockEq.mockReturnThis();
  });

  describe('unlockAchievement', () => {
    it('grava o fato e credita pelo servidor quando a condicao e atendida', async () => {
      const achievement = { id: 'a1', key: 'test_ach', name: 'Test', xp_reward: 100, coin_reward: 50 };
      mockRpc.mockResolvedValueOnce({
        data: { success: true, achievement },
        error: null,
      });

      const result = await achievementsService.unlockAchievement('u1', 'test_ach');

      expect(result.success).toBe(true);
      expect(result.achievement).toEqual(achievement);
      expect(mockRpc).toHaveBeenCalledWith('unlock_achievement_secure', { p_key: 'test_ach' });
      // o cliente nao escreve mais em user_achievements nem credita XP/moedas
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it('devolve alreadyUnlocked quando o servidor ja tinha o fato', async () => {
      mockRpc.mockResolvedValueOnce({
        data: { success: false, alreadyUnlocked: true },
        error: null,
      });

      const result = await achievementsService.unlockAchievement('u1', 'test_ach');
      expect(result.alreadyUnlocked).toBe(true);
    });
  });
});
