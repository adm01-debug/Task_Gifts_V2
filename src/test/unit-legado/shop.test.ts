import { describe, it, expect, vi, beforeEach } from 'vitest';
import { shopService } from '../../services/shopService';
import { supabase } from '../../integrations/supabase/client';
import { notificationsService } from '../../services/notificationsService';
import { auditService } from '../../services/auditService';

// Anexo A / A16: um único builder encadeado para todas as tabelas escondia
// qual tabela era consultada e obrigava a enfileirar respostas na ordem exata.
// Aqui cada tabela tem seu próprio builder e a fila é por `tabela:operação`.
type Resultado = { data: unknown; error: unknown };
const ok = (data: unknown): Resultado => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = {
    fila: new Map<string, { data: unknown; error: unknown }[]>(),
    chamadas: [] as Array<{ tabela: string; op: string; payload: unknown; filtros: Array<[string, unknown]> }>,
  };
  return {
    state,
    enfileirar: (tabela: string, op: string, ...resultados: { data: unknown; error: unknown }[]) => {
      const chave = `${tabela}:${op}`;
      state.fila.set(chave, [...(state.fila.get(chave) ?? []), ...resultados]);
    },
    limpar: () => {
      state.fila.clear();
      state.chamadas.length = 0;
    },
    de: (tabela: string, op: string) => state.chamadas.filter((c) => c.tabela === tabela && c.op === op),
  };
});

const mockRpc = vi.hoisted(() => vi.fn());

vi.mock('../../integrations/supabase/client', () => {
  const build = (tabela: string) => {
    const chamada = { tabela, op: 'select', payload: undefined as unknown, filtros: [] as Array<[string, unknown]> };
    db.state.chamadas.push(chamada);

    const resolver = async (): Promise<{ data: unknown; error: unknown }> => {
      const pendentes = db.state.fila.get(`${tabela}:${chamada.op}`) ?? [];
      return pendentes.shift() ?? ok(null);
    };

    const builder = {
      select: () => builder,
      insert: (payload: unknown) => { chamada.op = 'insert'; chamada.payload = payload; return builder; },
      update: (payload: unknown) => { chamada.op = 'update'; chamada.payload = payload; return builder; },
      delete: () => { chamada.op = 'delete'; return builder; },
      upsert: (payload: unknown) => { chamada.op = 'upsert'; chamada.payload = payload; return builder; },
      eq: (col: string, valor: unknown) => { chamada.filtros.push([col, valor]); return builder; },
      in: (col: string, valor: unknown) => { chamada.filtros.push([col, valor]); return builder; },
      order: () => builder,
      limit: () => builder,
      single: async () => resolver(),
      maybeSingle: async () => resolver(),
      then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) =>
        resolver().then(resolve, reject),
    };
    return builder;
  };

  return { supabase: { from: vi.fn((tabela: string) => build(tabela)), rpc: mockRpc } };
});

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
    db.limpar();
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
      db.enfileirar('shop_purchases', 'select', ok(compra));
      db.enfileirar('shop_rewards', 'select', ok({ name: 'Caneca' })); // nome para auditoria/notificação

      const result = await shopService.purchaseReward('u1', 'r1', 1, 'chave-idem');

      expect(result.purchase).toEqual(compra);
      expect(result.alreadyProcessed).toBe(false);
      // A chave de idempotencia viaja junto: repetir a operacao nao cobra duas vezes.
      expect(mockRpc).toHaveBeenCalledWith('purchase_shop_reward', { p_reward_id: 'r1', p_quantity: 1, p_request_id: 'chave-idem' });
      expect(mockRpc).not.toHaveBeenCalledWith('spend_coins', expect.anything());
      expect(db.de('shop_purchases', 'update')).toHaveLength(0);
      expect(db.de('shop_purchases', 'insert')).toHaveLength(0);
      expect(db.de('shop_rewards', 'update')).toHaveLength(0);
    });

    it('reconhece a repeticao da operacao e nao repete auditoria nem notificacao', async () => {
      const compra = { id: 'p1', user_id: 'u1', reward_id: 'r1', quantity: 1, total_coins: 80, status: 'pending' };
      rpcResponde([{ purchase_id: 'p1', total_coins: 80, unit_price: 80, coins_restantes: 20, promotion_id: null, already_processed: true }]);
      db.enfileirar('shop_purchases', 'select', ok(compra));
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
      db.enfileirar('shop_purchases', 'select', ok({ id: 'p1', user_id: 'u1', reward_id: 'r1', total_coins: 100 }));
      db.enfileirar('shop_rewards', 'select', ok({ name: 'Caneca' }));
      await shopService.purchaseReward('u1', 'r1');

      rpcResponde([{ purchase_id: 'p2', total_coins: 100, unit_price: 100, coins_restantes: 0, promotion_id: null }]);
      db.enfileirar('shop_purchases', 'select', ok({ id: 'p2', user_id: 'u1', reward_id: 'r1', total_coins: 100 }));
      db.enfileirar('shop_rewards', 'select', ok({ name: 'Caneca' }));
      await shopService.purchaseReward('u1', 'r1');

      const payloads = vi.mocked(notificationsService.create).mock.calls.map(([arg]) => JSON.stringify(arg.data));
      expect(payloads).toHaveLength(2);
      expect(new Set(payloads).size).toBe(2);
    });
  });
});
