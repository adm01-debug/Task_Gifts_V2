import { describe, it, expect, vi, beforeEach } from 'vitest';
import { shopService } from '../../services/shopService';
import { supabase } from '../../integrations/supabase/client';
import { notificationsService } from '../../services/notificationsService';

const mockSelect = vi.fn().mockReturnThis();
const mockEq = vi.fn().mockReturnThis();
const mockMaybeSingle = vi.fn();
const mockUpdate = vi.fn().mockReturnThis();
const mockInsert = vi.fn().mockReturnThis();
const mockRpc = vi.hoisted(() => vi.fn());

vi.mock('../../integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: mockSelect,
      eq: mockEq,
      maybeSingle: mockMaybeSingle,
      update: mockUpdate,
      insert: mockInsert,
    })),
    rpc: mockRpc,
  },
}));

vi.mock('../../services/notificationsService', () => ({
  notificationsService: {
    create: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../../services/auditService', () => ({
  auditService: {
    log: vi.fn().mockResolvedValue({}),
  },
}));

describe('shopService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('purchaseReward', () => {
    // Estes casos exercitam o CAMINHO LEGADO: a RPC transacional
    // purchase_shop_reward ainda não existe no banco (42883) e o serviço cai no
    // fluxo antigo. O caminho novo está em src/test/shopPurchaseRpc.test.ts.
    const semRpcTransacional = () =>
      mockRpc.mockImplementation((nome: string) =>
        nome === 'purchase_shop_reward'
          ? Promise.resolve({
              data: null,
              error: { code: '42883', message: 'function public.purchase_shop_reward(uuid, integer) does not exist' },
            })
          : Promise.resolve({ data: [{ id: 'u1', coins: 100 }], error: null }),
      );

    it('should throw error if item is out of stock', async () => {
      const mockReward = { id: 'r1', name: 'Cool Item', price_coins: 100, stock: 0 };
      semRpcTransacional();
      mockMaybeSingle.mockResolvedValueOnce({ data: mockReward, error: null });

      await expect(shopService.purchaseReward('u1', 'r1')).rejects.toThrow('Estoque insuficiente');
      expect(mockRpc).toHaveBeenCalledTimes(1); // só a tentativa da RPC nova
      expect(mockRpc).not.toHaveBeenCalledWith('spend_coins', expect.anything());
    });

    it('should throw error if spend_coins fails (insufficient coins)', async () => {
      const mockReward = { id: 'r1', name: 'Cool Item', price_coins: 100, stock: 10 };
      mockMaybeSingle.mockResolvedValueOnce({ data: mockReward, error: null });
      mockRpc.mockImplementation((nome: string) =>
        nome === 'purchase_shop_reward'
          ? Promise.resolve({ data: null, error: { code: '42883', message: 'function public.purchase_shop_reward(uuid, integer) does not exist' } })
          : Promise.resolve({ data: null, error: { message: 'coins insuficientes' } }),
      );

      await expect(shopService.purchaseReward('u1', 'r1')).rejects.toThrow('Moedas insuficientes');
      expect(mockRpc).toHaveBeenCalledWith('spend_coins', {
        p_user_id: 'u1',
        p_amount: 100,
      });
    });

    it('should complete purchase successfully if coins and stock are available', async () => {
      const mockReward = { id: 'r1', name: 'Cool Item', price_coins: 100, stock: 10 };
      const mockPurchase = { id: 'p1', user_id: 'u1', reward_id: 'r1', total_coins: 100 };

      semRpcTransacional();
      mockMaybeSingle.mockResolvedValueOnce({ data: mockReward, error: null }); // Reward
      mockMaybeSingle.mockResolvedValueOnce({ data: mockPurchase, error: null }); // Insert Purchase Result

      const result = await shopService.purchaseReward('u1', 'r1');

      expect(result).toEqual(mockPurchase);
      expect(notificationsService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ purchase_id: 'p1', reward_id: 'r1' }),
        }),
      );
      expect(mockRpc).toHaveBeenCalledWith('spend_coins', {
        p_user_id: 'u1',
        p_amount: 100,
      });
    });

    it('gera notificações distintas ao comprar o mesmo prêmio duas vezes', async () => {
      const mockReward = { id: 'r1', name: 'Cool Item', price_coins: 100, stock: 10 };
      semRpcTransacional();

      mockMaybeSingle.mockResolvedValueOnce({ data: mockReward, error: null });
      mockMaybeSingle.mockResolvedValueOnce({ data: { id: 'p1', user_id: 'u1', reward_id: 'r1', total_coins: 100 }, error: null });
      await shopService.purchaseReward('u1', 'r1');

      mockMaybeSingle.mockResolvedValueOnce({ data: mockReward, error: null });
      mockMaybeSingle.mockResolvedValueOnce({ data: { id: 'p2', user_id: 'u1', reward_id: 'r1', total_coins: 100 }, error: null });
      await shopService.purchaseReward('u1', 'r1');

      const payloads = vi.mocked(notificationsService.create).mock.calls.map(([arg]) => JSON.stringify(arg.data));
      expect(payloads).toHaveLength(2);
      expect(new Set(payloads).size).toBe(2);
    });
  });
});