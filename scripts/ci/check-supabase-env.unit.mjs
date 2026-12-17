// Guarda de env do build: fixtures sinteticas, zero rede/banco.
// Cobrem o incidente real de 2026-11-11 (bundle com createClient("", ...)) e o
// fallback placeholder usado só em PRs do Dependabot (CI não expõe secrets).
import test from 'node:test';
import assert from 'node:assert/strict';
import { checar, allowPlaceholderAtivo } from './check-supabase-env.mjs';

const envCompleta = {
  VITE_SUPABASE_URL: 'https://eidsaqymojyuhprobfpn.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_teste',
  VITE_SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiJ9.teste',
  VITE_DEPLOYED_EDGE_FUNCTIONS: 'passkey-auth,verify-ip',
};

test('env completo passa', () => {
  const r = checar(envCompleta);
  assert.equal(r.ok, true);
  assert.deepEqual(r.faltando, []);
  assert.equal(r.anonOk, true);
});

test('URL ausente falha', () => {
  const { VITE_SUPABASE_URL: _omitido, ...env } = envCompleta;
  const r = checar(env);
  assert.equal(r.ok, false);
  assert.ok(r.faltando.includes('VITE_SUPABASE_URL'));
});

test('URL vazia falha (caso real do incidente 2026-11-11)', () => {
  const r = checar({ ...envCompleta, VITE_SUPABASE_URL: '' });
  assert.equal(r.ok, false);
});

test('publishable key ausente falha (caso real do incidente 2026-11-11)', () => {
  const { VITE_SUPABASE_PUBLISHABLE_KEY: _omitido, ...env } = envCompleta;
  const r = checar(env);
  assert.equal(r.ok, false);
  assert.ok(r.faltando.includes('VITE_SUPABASE_PUBLISHABLE_KEY'));
});

test('ambas vazias e anon ausente falha', () => {
  const r = checar({});
  assert.equal(r.ok, false);
  assert.equal(r.faltando.length, 3);
  assert.equal(r.anonOk, false);
});

test('valor placeholder falha por padrao', () => {
  const r = checar({ ...envCompleta, VITE_SUPABASE_URL: 'https://placeholder.supabase.co' });
  assert.equal(r.ok, false);
  assert.ok(r.faltando.some((f) => f.includes('placeholder')));
});

test('valor placeholder passa com --allow-placeholder (Dependabot)', () => {
  const r = checar(
    {
      VITE_SUPABASE_URL: 'https://placeholder.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiJ9.placeholder',
      VITE_DEPLOYED_EDGE_FUNCTIONS: 'passkey-auth',
    },
    { allowPlaceholder: true },
  );
  assert.equal(r.ok, true);
});

test('CI liga o modo placeholder por env, sem argumento de CLI', () => {
  assert.equal(allowPlaceholderAtivo({ CHECK_SUPABASE_ENV_ALLOW_PLACEHOLDER: '1' }, []), true);
  assert.equal(allowPlaceholderAtivo({ CHECK_SUPABASE_ENV_ALLOW_PLACEHOLDER: '1' }, ['node', 'x.mjs']), true);
  assert.equal(allowPlaceholderAtivo({}, []), false);
  assert.equal(allowPlaceholderAtivo({ CHECK_SUPABASE_ENV_ALLOW_PLACEHOLDER: '0' }, []), false);
  assert.equal(allowPlaceholderAtivo({}, ['node', 'x.mjs', '--allow-placeholder']), true);
});

test('anon key ausente/vazia avisa e nao falha (nao usada em runtime)', () => {
  const r = checar({ ...envCompleta, VITE_SUPABASE_ANON_KEY: '' });
  assert.equal(r.ok, true);
  assert.equal(r.anonOk, false);
});
test('allowlist de edge vazia falha (A62)', () => {
  const r = checar({ ...envCompleta, VITE_DEPLOYED_EDGE_FUNCTIONS: '' });
  assert.equal(r.ok, false);
  assert.ok(r.faltando.some((f) => f.includes('VITE_DEPLOYED_EDGE_FUNCTIONS')));
});

test('allowlist so com virgulas e espacos falha (A62)', () => {
  const r = checar({ ...envCompleta, VITE_DEPLOYED_EDGE_FUNCTIONS: ' , ,' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.allowlist, []);
});

test('allowlist separada por virgula vira lista normalizada (A62)', () => {
  const r = checar({ ...envCompleta, VITE_DEPLOYED_EDGE_FUNCTIONS: ' passkey-auth , verify-ip ' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.allowlist, ['passkey-auth', 'verify-ip']);
});
