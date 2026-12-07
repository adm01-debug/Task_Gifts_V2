import { describe, it, expect } from 'vitest';
import { createClient } from '@supabase/supabase-js';

/**
 * RLS de produção contra o cliente anon (a mesma chave que o app publica no
 * bundle). Roda com env real no step "RPC Security Tests" do ci.yml; a suíte de
 * cobertura local não tem o secret e por isso este arquivo fica de fora.
 *
 * Etapa 170 — as asserções antes aceitavam qualquer resultado (`if (error) {}
 * else { expect(data).toBeDefined() }`), então uma policy aberta para anon
 * passava verde. Agora cada caso afirma o código exato devolvido pelo
 * PostgREST, medido no banco de produção:
 *   - `profiles` SELECT/INSERT e `kudos` SELECT para anon -> 42501
 *     (permission denied for table ...).
 *
 * O nome canônico da chave é VITE_SUPABASE_PUBLISHABLE_KEY — é o que o build
 * publica (etapa 171). VITE_SUPABASE_ANON_KEY continua aceito como fallback
 * para ambientes antigos.
 */
const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

// O setup global substitui a env por `https://test.supabase.co` quando não há
// env real (e o vitest espelha isso em process.env). Sem tratar esse caso, o
// teste "rodava" contra um host inexistente: qualquer erro de rede passava nas
// asserções frouxas de antes. Este é o sinal de "sem env real".
const ehMock =
  !supabaseUrl ||
  !supabaseKey ||
  supabaseUrl.includes('test.supabase.co') ||
  supabaseUrl.includes('placeholder.supabase.co') ||
  supabaseKey === 'test-anon-key';
const hasEnv = !ehMock;

// No step de RPC o teste é obrigatório: pular em silêncio é o defeito que a
// etapa 170 corrige. Falhar alto é melhor do que fingir cobertura.
if (process.env.RLS_TESTS_REQUIRED === '1' && !hasEnv) {
  throw new Error(
    'RLS_TESTS_REQUIRED=1 mas VITE_SUPABASE_URL/VITE_SUPABASE_PUBLISHABLE_KEY estão ausentes: ' +
      'os testes de RLS não podem ser pulados neste step.',
  );
}

// Lazy initialization to avoid "supabaseKey is required" during module load
const getAnonClient = () => {
  if (!hasEnv) throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY');
  return createClient(supabaseUrl, supabaseKey);
};

const describeIf = hasEnv ? describe : describe.skip;

describeIf('RLS Policies - Profiles Table', () => {
  it('anon NÃO lê profiles (42501)', async () => {
    const anonClient = getAnonClient();
    const { data, error } = await anonClient
      .from('profiles')
      .select('id, display_name')
      .limit(1);

    expect(error?.code, 'anon conseguiu ler profiles — policy/GRANT aberto').toBe('42501');
    expect(data).toBeNull();
  });

  it('anon NÃO insere em profiles (42501)', async () => {
    const anonClient = getAnonClient();
    const { error } = await anonClient
      .from('profiles')
      .insert({ id: '00000000-0000-0000-0000-000000000000', display_name: 'teste-rls' });

    // Antes aceitava PGRST204 (coluna `username` inexistente), que mascarava a
    // ausência de GRANT: o teste passava pelo motivo errado.
    expect(error?.code, 'anon conseguiu inserir em profiles').toBe('42501');
  });
});

describeIf('RLS Policies - Kudos Table', () => {
  it('anon NÃO lê kudos (42501)', async () => {
    const anonClient = getAnonClient();
    const { data, error } = await anonClient.from('kudos').select('id').limit(1);

    expect(error?.code, 'anon conseguiu ler kudos — vazamento de elogios privados').toBe('42501');
    expect(data).toBeNull();
  });
});
