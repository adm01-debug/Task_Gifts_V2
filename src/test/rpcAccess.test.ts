import { describe, it, expect } from 'vitest';
import { createClient } from '@supabase/supabase-js';

/**
 * Fase 20 — Testes de acesso a RPCs administrativos.
 * Garante que usuários não autenticados (anon) recebem erro `42501`
 * ao chamar funções protegidas por `_require_admin()` / `_require_manager_or_admin()`.
 *
 * Nota: Testes assumem VITE_SUPABASE_URL/VITE_SUPABASE_PUBLISHABLE_KEY no ambiente.
 * Em CI sem esses valores, os testes são pulados para não falhar builds.
 */
const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

// Ver o mesmo gate em rls.test.ts: o setup global troca a env por
// `https://test.supabase.co` quando não há env real, então "URL presente" não
// significa "banco real" — sem isso o teste batia num host inexistente e
// qualquer erro de rede satisfazia `expect(error).toBeDefined()`.
const ehMock =
  !supabaseUrl ||
  !supabaseKey ||
  supabaseUrl.includes('test.supabase.co') ||
  supabaseUrl.includes('placeholder.supabase.co') ||
  supabaseKey === 'test-anon-key';
const hasEnv = !ehMock;

// Lazy initialization to avoid "supabaseKey is required" during module load
const getAnonClient = () => {
  if (!hasEnv) throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY');
  return createClient(supabaseUrl, supabaseKey);
};

// Etapa 170: o pulo tem que aparecer no log do CI.
if (!hasEnv) {
  if (process.env.RLS_TESTS_REQUIRED === '1') {
    throw new Error(
      '[rpcAccess.test] RLS_TESTS_REQUIRED=1 mas o ambiente real falta (VITE_SUPABASE_URL/VITE_SUPABASE_PUBLISHABLE_KEY) — este teste não pode ser pulado em silêncio',
    );
  }
  console.warn(
    '[rpcAccess.test] pulado: VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY ausentes no ambiente',
  );
}

const describeIf = hasEnv ? describe : describe.skip;

describeIf('RPC Access Control — Admin-only functions', () => {
  const adminRpcs = [
    'get_executive_metrics',
    'get_department_metrics',
    'get_monthly_trends',
    'get_security_stats',
    'get_quiz_category_stats',
  ] as const;

  for (const fn of adminRpcs) {
    it(`anon deve receber 42501 ao chamar ${fn}`, async () => {
      const anon = getAnonClient();
      const { error } = await anon.rpc(fn as never);
      // `toBeDefined()` passa para null; `not.toBeNull()` não.
      expect(error).not.toBeNull();
      // Pode ser 42501 (defense in depth) ou 42883/PGRST202 (execute revogado)
      expect(['42501', '42883', 'PGRST202', 'PGRST301']).toContain(error?.code ?? '');
    });
  }
});

describeIf('RPC Access Control — Manager/Admin functions', () => {
  it('anon deve receber erro ao chamar get_leaderboard_api', async () => {
    const anon = getAnonClient();
    const { error } = await anon.rpc('get_leaderboard_api', { p_limit: 10 });
    expect(error).not.toBeNull();
    expect(['42501', '42883', 'PGRST202', 'PGRST301']).toContain(error?.code ?? '');
  });

  it('anon deve receber erro ao chamar get_user_stats_api', async () => {
    const anon = getAnonClient();
    const { error } = await anon.rpc('get_user_stats_api', {
      p_user_email: 'x@x.com',
    });
    expect(error).not.toBeNull();
    expect(['42501', '42883', 'PGRST202', 'PGRST301']).toContain(error?.code ?? '');
  });
});

describeIf('RPC Access Control — Sensitive per-user functions', () => {
  const otherUserId = '00000000-0000-0000-0000-000000000000';

  it('anon deve receber erro ao chamar get_2fa_status de outro usuário', async () => {
    const anon = getAnonClient();
    const { error } = await anon.rpc('get_2fa_status', { p_user_id: otherUserId });
    expect(error).not.toBeNull();
    expect(['42501', '42883', 'PGRST202', 'PGRST301']).toContain(error?.code ?? '');
  });

  it('anon deve receber erro ao chamar validate_reset_token', async () => {
    const anon = getAnonClient();
    const { error } = await anon.rpc('validate_reset_token', {
      p_token: otherUserId,
    });
    expect(error).not.toBeNull();
    expect(['42501', '42883', 'PGRST202', 'PGRST301']).toContain(error?.code ?? '');
  });
});

  describeIf('RPC Access Control — Economy functions (pendência 02)', () => {
    const economyRpcs = [
      ['add_xp', { p_user_id: '00000000-0000-0000-0000-000000000000', p_kind: 'quest', p_source_id: 'sem_evento' }],
      ['add_coins', { p_user_id: '00000000-0000-0000-0000-000000000000', p_kind: 'quest', p_source_id: 'sem_evento' }],
      ['spend_coins', { p_user_id: '00000000-0000-0000-0000-000000000000', p_amount: 10 }],
      ['increment_streak', { p_user_id: '00000000-0000-0000-0000-000000000000' }],
      ['increment_quests_completed', { p_user_id: '00000000-0000-0000-0000-000000000000' }],
    ] as const;

    for (const [fn, params] of economyRpcs) {
      it(`anon deve receber erro 42501/42883 ao chamar ${fn}`, async () => {
        const anon = getAnonClient();
        const { error } = await anon.rpc(fn as never, params as object);
        expect(error).not.toBeNull();
        expect(['42501', '42883', 'PGRST202', 'PGRST301']).toContain(error?.code ?? '');
      });
    }
  });