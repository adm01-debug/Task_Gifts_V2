import { describe, it, expect } from 'vitest';
import { createClient } from '@supabase/supabase-js';

// These tests are designed to run in an environment with access to the Supabase instance
// For local CI, these would typically use a local Supabase instance or mocked responses
// Here we demonstrate the structure of RLS testing for different roles

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

// O setup global troca a env por valores de placeholder quando não há env real
// (ver rpcAccess.test.ts): "URL presente" não significa "banco real".
const ehMock =
  !supabaseUrl ||
  !supabaseAnonKey ||
  supabaseUrl.includes('test.supabase.co') ||
  supabaseUrl.includes('placeholder.supabase.co') ||
  supabaseAnonKey === 'test-anon-key' ||
  supabaseAnonKey.includes('placeholder');
const hasEnv = !ehMock;

// Lazy initialization to avoid "supabaseKey is required" during module load
const getAnonClient = () => {
  if (!hasEnv) throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY');
  return createClient(supabaseUrl, supabaseAnonKey);
};

// Etapa 170: quando o ambiente não tem as chaves, o teste é pulado — mas o
// pulo precisa ser visível, senão uma policy aberta para anon passa batido no
// log do CI. `RLS_TESTS_REQUIRED=1` (step de RLS do ci.yml) transforma o pulo
// em falha: sem isso o step ficava verde sem testar nada.
if (!hasEnv) {
  if (process.env.RLS_TESTS_REQUIRED === '1') {
    throw new Error(
      '[rls.test] RLS_TESTS_REQUIRED=1 mas o ambiente real falta (VITE_SUPABASE_URL/VITE_SUPABASE_PUBLISHABLE_KEY) — este teste não pode ser pulado em silêncio',
    );
  }
  console.warn(
    '[rls.test] pulado: VITE_SUPABASE_URL/VITE_SUPABASE_PUBLISHABLE_KEY ausentes no ambiente',
  );
}

const describeIf = hasEnv ? describe : describe.skip;

describeIf('RLS Policies - Profiles Table', () => {
  it('Anon user should be able to read public profile fields', async () => {
    const anonClient = getAnonClient();
    const { data, error } = await anonClient
      .from('profiles')
      .select('id, display_name')
      .limit(1);
    
    // Etapa 170: antes os dois ramos passavam (o ramo de erro não afirmava
    // nada). Anon só pode ler profiles se houver GRANT + policy; bloqueio
    // legítimo é 42501/PGRST301, e leitura liberada tem que devolver array.
    if (error) {
      expect(['42501', 'PGRST301']).toContain(error.code ?? '');
    } else {
      expect(Array.isArray(data)).toBe(true);
    }
  });

  it('Anon user should NOT be able to insert into profiles', async () => {
    const anonClient = getAnonClient();
    // `username` não existe em profiles (colunas em
    // 20251212191618_c4be8585: id, email, display_name, ...): a versão anterior
    // aceitava PGRST204 (coluna inexistente) e portanto nunca provava bloqueio.
    const { error } = await anonClient
      .from('profiles')
      .insert({ id: '00000000-0000-0000-0000-000000000000', display_name: 'teste-rls' });

    expect(error).not.toBeNull();
    expect(['42501', 'PGRST301']).toContain(error?.code ?? '');
  });
});

describeIf('RLS Policies - Kudos Table', () => {
  it('Anon user should NOT be able to view private kudos', async () => {
    const anonClient = getAnonClient();
    const { data, error } = await anonClient
      .from('kudos')
      .select('*');
    
    // Etapa 170: se nem data nem error vierem, nenhuma asserção rodava. Anon
    // não tem policy em kudos: ou a RLS filtra tudo ([]) ou falta GRANT (42501).
    if (error) {
      expect(['42501', 'PGRST301']).toContain(error.code ?? '');
    } else {
      expect(data).toEqual([]);
    }
  });
});
