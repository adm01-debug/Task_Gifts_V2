import { describe, it, expect, vi, beforeEach } from 'vitest';
import { leaguesService } from '../../services/leaguesService';
import { supabase } from '../../integrations/supabase/client';

const mockMaybeSingle = vi.fn();
const mockSingle = vi.fn();
const mockEq = vi.fn().mockReturnThis();
const mockSelect = vi.fn().mockReturnThis();
const mockInsert = vi.fn().mockReturnThis();
const mockUpdate = vi.fn().mockReturnThis();
const mockRpc = vi.fn();

vi.mock('../../integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: (...args: any[]) => {
        mockSelect(...args);
        return {
          eq: (...args2: any[]) => {
            mockEq(...args2);
            return {
              maybeSingle: mockMaybeSingle,
              single: mockSingle,
              update: mockUpdate,
              order: () => ({ limit: () => ({ maybeSingle: mockMaybeSingle }) })
            }
          },
          maybeSingle: mockMaybeSingle
        }
      },
      insert: (...args: any[]) => {
        mockInsert(...args);
        return {
          select: () => ({ single: mockSingle })
        }
      },
      update: (...args: any[]) => {
        mockUpdate(...args);
        return {
          eq: mockEq
        }
      }
    })),
    rpc: (...args: any[]) => mockRpc(...args),
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' } }, error: null }),
    },
  },
}));

describe('leaguesService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('addWeeklyXP', () => {
    it('credita pelo servidor em vez de escrever weekly_xp no cliente', async () => {
      // user_leagues nao tem policy nem GRANT de UPDATE: o read-modify-write
      // antigo devolvia 0 linhas sem erro e o XP semanal ficava em zero.
      mockRpc.mockResolvedValueOnce({ data: [{ weekly_xp: 150 }], error: null });

      await leaguesService.addWeeklyXP('u1', 50);

      expect(mockRpc).toHaveBeenCalledWith('add_league_weekly_xp', { p_user_id: 'u1', p_xp: 50 });
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });
});

describe("ordem do ranking é estável", () => {
  it("o leaderboard desempata por created_at e user_id, não só por weekly_xp", async () => {
    const ordem: Array<[string, { ascending: boolean }]> = [];
    const chain: any = {
      eq: () => chain,
      order: (coluna: string, opcoes: { ascending: boolean }) => {
        ordem.push([coluna, opcoes]);
        return chain;
      },
      limit: async () => ({ data: [], error: null }),
    };
    const from = vi.fn(() => ({ select: () => chain }));
    (supabase as any).from = from;

    await leaguesService.getLeagueLeaderboard("liga-1");

    expect(ordem.map(([coluna]) => coluna)).toEqual(["weekly_xp", "created_at", "user_id"]);
    expect(ordem[0][1].ascending).toBe(false);
  });
});
