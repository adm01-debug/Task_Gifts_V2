import { describe, it, expect, vi, beforeEach } from 'vitest';
import { onboardingService } from '../../services/onboardingService';
import { supabase } from '../../integrations/supabase/client';

const mockRpc = vi.fn();

vi.mock('../../integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: (...args: any[]) => mockRpc(...args),
  },
}));

describe('onboardingService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('completeStep', () => {
    it('should return true on success', async () => {
      mockRpc.mockResolvedValueOnce({ data: { success: true }, error: null });

      const result = await onboardingService.completeStep('u1', 'welcome');
      expect(result).toBe(true);
      expect(mockRpc).toHaveBeenCalledWith('complete_onboarding_step', { p_step_id: 'welcome' });
    });
  });

  describe('isOnboardingComplete', () => {
    it('should return true if completed_at is set', () => {
      expect(onboardingService.isOnboardingComplete({ completed_at: '2023-01-01' } as any)).toBe(true);
      expect(onboardingService.isOnboardingComplete({ completed_at: null } as any)).toBe(false);
    });
  });
});
