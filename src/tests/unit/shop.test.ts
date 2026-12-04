import { describe, it, expect, vi, beforeEach } from 'vitest';
import { shopService } from '../../services/shopService';
import { supabase } from '../../integrations/supabase/client';
import { notificationsService } from '../../services/notificationsService';
import { auditService } from '../../services/auditService';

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
    // A compra é decidida inteiramente pela RPC purchase_shop_reward: preço,
    // promoção, estoque e débito acontecem no banco. Estes casos cobrem o que o
    // serviço faz com a resposta — e que ele nunca volta ao caminho antigo
    // (spend_coins + INSERT pelo browser), que permitia comprar por qualquer preço.
    const rpcResponde = (resultado: unknown, erro: unknown = null) =>
      mockRpc.mockImplementation((nome: string) =>
        nome === 'purchase_shop_reward'
          ? Promise.resolve({ data: resultado, error: erro })
          : Promise.reject(new Error(`RPC inesperada no teste: ${nome}`)),
      );

    it('registra a compra no servidor e não debita moedas pelo cliente', async () => {
      const compra = { id: 'p1', user_id: 'u1', reward_id: 'r1', quantity: 1, total_coins: 80, status: 'pending' };
      rpcResponde([{ purchase_id: 'p1', total_coins: 80, unit_price: 80, coins_restantes: 20, promotion_id: null }]);
      mockMaybeSingle.mockResolvedValueOnce({ data: compra, error: null });
      mockMaybeSingle.mockResolvedValueOnce({ data: { name: 'Caneca' }, error: null }); // nome para auditoria/notificação

      const result = await shopService.purchaseReward('u1', 'r1', 1, 'chave-idem');

      expect(result.purchase).toEqual(compra);
      expect(result.alreadyProcessed).toBe(false);
      // A chave de idempotencia viaja junto: repetir a operacao nao cobra duas vezes.
      expect(mockRpc).toHaveBeenCalledWith('purchase_shop_reward', { p_reward_id: 'r1', p_quantity: 1, p_request_id: 'chave-idem' });
      expect(mockRpc).not.toHaveBeenCalledWith('spend_coins', expect.anything());
      expect(mockUpdate).not.toHaveBeenCalled();
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it('reconhece a repeticao da operacao e nao repete auditoria nem notificacao', async () => {
      const compra = { id: 'p1', user_id: 'u1', reward_id: 'r1', quantity: 1, total_coins: 80, status: 'pending' };
      rpcResponde([{ purchase_id: 'p1', total_coins: 80, unit_price: 80, coins_restantes: 20, promotion_id: null, already_processed: true }]);
      mockMaybeSingle.mockResolvedValueOnce({ data: compra, error: null });
      const auditLog = vi.mocked(auditService.log);

      const result = await shopService.purchaseReward('u1', 'r1', 1, 'chave-idem');

      expect(result.alreadyProcessed).toBe(true);
      expect(result.purchase.id).toBe('p1');
      expect(auditLog).not.toHaveBeenCalled();
    });

    it('propaga o motivo do servidor quando falta estoque', async () => {
      rpcResponde(null, { code: '22023', message: 'estoque insuficiente' });

      await expect(shopService.purchaseReward('u1', 'r1')).rejects.toThrow('Estoque insuficiente.');
      expect(mockRpc).toHaveBeenCalledTimes(1);
    });

    it('propaga o motivo do servidor quando faltam moedas', async () => {
      rpcResponde(null, { code: '22023', message: 'coins insuficientes' });

      await expect(shopService.purchaseReward('u1', 'r1')).rejects.toThrow('Moedas insuficientes.');
      expect(mockRpc).toHaveBeenCalledTimes(1);
    });

    it('gera notificações distintas ao comprar o mesmo prêmio duas vezes', async () => {
      rpcResponde([{ purchase_id: 'p1', total_coins: 100, unit_price: 100, coins_restantes: 0, promotion_id: null }]);
      mockMaybeSingle.mockResolvedValueOnce({ data: { id: 'p1', user_id: 'u1', reward_id: 'r1', total_coins: 100 }, error: null });
      mockMaybeSingle.mockResolvedValueOnce({ data: { name: 'Caneca' }, error: null });
      await shopService.purchaseReward('u1', 'r1');

      rpcResponde([{ purchase_id: 'p2', total_coins: 100, unit_price: 100, coins_restantes: 0, promotion_id: null }]);
      mockMaybeSingle.mockResolvedValueOnce({ data: { id: 'p2', user_id: 'u1', reward_id: 'r1', total_coins: 100 }, error: null });
      mockMaybeSingle.mockResolvedValueOnce({ data: { name: 'Caneca' }, error: null });
      await shopService.purchaseReward('u1', 'r1');

      const payloads = vi.mocked(notificationsService.create).mock.calls.map(([arg]) => JSON.stringify(arg.data));
      expect(payloads).toHaveLength(2);
      expect(new Set(payloads).size).toBe(2);
    });
  });
});
