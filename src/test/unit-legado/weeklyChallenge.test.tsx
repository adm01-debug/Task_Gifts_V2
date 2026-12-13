import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useWeeklyChallenge } from '../../hooks/useWeeklyChallenge';

const mockCreateNotification = vi.hoisted(() => vi.fn());
const mockStartChallenge = vi.hoisted(() => vi.fn());
const mockSettleChallenge = vi.hoisted(() => vi.fn());
const mockGetById = vi.hoisted(() => vi.fn());

vi.mock('../../services/notificationsService', () => ({
  notificationsService: { create: mockCreateNotification },
}));

vi.mock('../../services/weeklyChallengesService', () => ({
  weeklyChallengesService: {
    startChallenge: mockStartChallenge,
    settleChallenge: mockSettleChallenge,
    getPastChallenges: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../../services/profilesService', () => ({
  profilesService: {
    getById: mockGetById,
  },
}));

vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

vi.mock('../../integrations/supabase/client', () => {
  const channel: Record<string, unknown> = {};
  channel.on = () => channel;
  channel.subscribe = () => channel;
  return {
    supabase: {
      channel: () => channel,
      removeChannel: vi.fn(),
    },
  };
});

const profile = { id: 'u1', xp: 100, display_name: 'Eu', avatar_url: null, level: 1 };

const buildChallenge = (id: string) => ({
  id,
  challenger_id: 'u1',
  opponent_id: 'u2',
  challenger_xp_start: 100,
  opponent_xp_start: 100,
  challenger_xp_gained: 0,
  opponent_xp_gained: 0,
  xp_reward: 50,
  coin_reward: 10,
  status: 'active',
  week_start: '2026-11-23',
  week_end: '2026-11-29',
  created_at: '2026-11-23T00:00:00Z',
});

const makeWrapper = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
};

async function startChallengeAndCollectPayloads(challengeId: string) {
  mockGetById.mockResolvedValue(profile);
  mockStartChallenge.mockResolvedValue({ created: true, challenge: buildChallenge(challengeId) });
  mockCreateNotification.mockReset();
  mockCreateNotification.mockResolvedValue({ id: 'n1' });

  const { unmount } = renderHook(() => useWeeklyChallenge(), { wrapper: makeWrapper() });
  await waitFor(() => expect(mockCreateNotification).toHaveBeenCalledTimes(2));
  const payloads = mockCreateNotification.mock.calls.map(([arg]) => JSON.stringify(arg.data));
  unmount();
  return payloads;
}

beforeEach(() => {
  vi.clearAllMocks();
  // Padrao: duelo em andamento, sem apuracao pendente.
  mockSettleChallenge.mockResolvedValue({
    success: true,
    already: false,
    winner_id: null,
    challenger_xp_gained: 0,
    opponent_xp_gained: 0,
  });
});

describe('useWeeklyChallenge - notificacao do desafio', () => {
  it('inclui o id do desafio no payload das notificacoes', async () => {
    const payloads = await startChallengeAndCollectPayloads('c1');

    expect(payloads).toEqual([
      JSON.stringify({ challenge_id: 'c1' }),
      JSON.stringify({ challenge_id: 'c1' }),
    ]);
  });

  it('mantem o desafio quando o aviso ao oponente e recusado pela RLS', async () => {
    mockGetById.mockResolvedValue(profile);
    mockStartChallenge.mockResolvedValue({ created: true, challenge: buildChallenge('c9') });
    mockCreateNotification.mockReset();
    mockCreateNotification
      .mockResolvedValueOnce({ id: 'n1' })
      .mockRejectedValueOnce(new Error('new row violates row-level security policy'));

    const { result } = renderHook(() => useWeeklyChallenge(), { wrapper: makeWrapper() });

    await waitFor(() => expect(result.current.challenge?.id).toBe('c9'));
    expect(mockCreateNotification).toHaveBeenCalledTimes(2);
  });

  it('nao renotifica quando o servidor devolve um duelo que ja existia', async () => {
    mockGetById.mockResolvedValue(profile);
    mockStartChallenge.mockResolvedValue({ created: false, challenge: buildChallenge('c3') });
    mockCreateNotification.mockReset();

    const { result } = renderHook(() => useWeeklyChallenge(), { wrapper: makeWrapper() });

    await waitFor(() => expect(result.current.challenge?.id).toBe('c3'));
    expect(mockCreateNotification).not.toHaveBeenCalled();
  });

  it('gera payloads distintos em desafios de semanas diferentes (nao colide no indice unico)', async () => {
    const semana1 = await startChallengeAndCollectPayloads('c1');
    const semana2 = await startChallengeAndCollectPayloads('c2');

    expect(new Set([...semana1, ...semana2]).size).toBe(2);
  });

  it('mostra a vitoria a partir do resultado apurado no servidor', async () => {
    mockGetById.mockImplementation((id: string) =>
      Promise.resolve(id === 'u1' ? { ...profile, xp: 150 } : { ...profile, id: 'u2' })
    );
    mockStartChallenge.mockResolvedValue({
      created: false,
      challenge: { ...buildChallenge('c7'), week_end: '2026-11-20' },
    });
    mockSettleChallenge.mockResolvedValue({
      success: true,
      already: false,
      winner_id: 'u1',
      challenger_xp_gained: 50,
      opponent_xp_gained: 0,
    });
    mockCreateNotification.mockReset();
    mockCreateNotification.mockResolvedValue({ id: 'n1' });

    renderHook(() => useWeeklyChallenge(), { wrapper: makeWrapper() });

    await waitFor(() =>
      expect(mockCreateNotification).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'victory', data: { challenge_id: 'c7' } })
      )
    );
    expect(mockSettleChallenge).toHaveBeenCalledWith('c7');
  });
});