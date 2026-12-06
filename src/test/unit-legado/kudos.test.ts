import { describe, it, expect, vi, beforeEach } from 'vitest';
import { kudosService } from '../../services/kudosService';
import { supabase } from '../../integrations/supabase/client';



const mockSelect = vi.fn().mockReturnThis();
const mockEq = vi.fn().mockReturnThis();
const mockMaybeSingle = vi.fn();
const mockSingle = vi.fn();
const mockInsert = vi.fn().mockReturnThis();
const mockRpc = vi.fn();

vi.mock('../../integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: vi.fn(() => ({
      select: mockSelect,
      eq: mockEq,
      maybeSingle: mockMaybeSingle,
      insert: mockInsert,
      single: mockSingle,
    })),
  },
}));


vi.mock('../../services/profilesService', () => ({
  profilesService: {
    getById: vi.fn().mockResolvedValue({ display_name: 'Sender' }),
    addXp: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../../services/notificationsService', () => ({
  notificationsService: {
    create: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../../services/missionsService', () => ({
  missionsService: {
    incrementByMetricKey: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../../services/achievementsService', () => ({
  achievementsService: {
    checkKudosGivenAchievements: vi.fn().mockResolvedValue({}),
    checkKudosReceivedAchievements: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../../services/auditService', () => ({
  auditService: {
    logKudosGiven: vi.fn().mockResolvedValue({}),
    logKudosReceived: vi.fn().mockResolvedValue({}),
  },
}));

describe('kudosService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockReturnValue({ select: vi.fn().mockReturnThis(), single: mockSingle });
  });

  describe('giveKudos', () => {
    it('usa a RPC give_kudos e devolve o XP efetivo creditado pelo banco', async () => {
      const fromId = 'u1';
      const toId = 'u2';
      const kudosInput = { from_user_id: fromId, to_user_id: toId, message: 'Great job!', is_public: true };
      const mockSavedKudos = { id: 'k1', ...kudosInput };

      mockRpc.mockResolvedValueOnce({ data: [{ kudos_id: 'k1', enviados_hoje: 1, xp_creditado: 30, xp_repetido: false }], error: null });
      mockSingle.mockResolvedValueOnce({ data: mockSavedKudos, error: null });

      const result = await kudosService.giveKudos(kudosInput);

      expect(mockRpc).toHaveBeenCalledWith('give_kudos', {
        p_to_user_id: toId,
        p_message: 'Great job!',
        p_badge_id: null,
        p_is_public: true,
      });
      expect(mockInsert).not.toHaveBeenCalled();
      expect(result.xpCreditado).toBe(30);
      expect(result.xpRepetido).toBe(false);
      expect(result.kudos.id).toBe('k1');
    });

    it('propaga o erro de limite diário vindo do banco', async () => {
      mockRpc.mockResolvedValueOnce({ data: null, error: new Error('limite diario de kudos atingido (5)') });

      await expect(
        kudosService.giveKudos({ from_user_id: 'u1', to_user_id: 'u2', message: 'Great job!' }),
      ).rejects.toThrow('limite diario');
    });
  });
});
