/**
 * Anexo A25: depois do signOut o Service Worker ainda servia respostas
 * autenticadas do Supabase (profiles, achievements, departamentos, trilhas) que
 * ficaram no cache `supabase-api-cache`. Isso mostrava dado da conta anterior a
 * quem entrasse depois no mesmo navegador. Aqui apagamos só os caches de dado
 * do usuário — assets do app continuam em cache para o próximo acesso.
 */
export const CACHES_POR_USUARIO = ["supabase-api-cache", "images-cache"] as const;

export const limparCachesDoUsuario = async (): Promise<void> => {
  if (typeof caches === "undefined") return;
  await Promise.all(
    CACHES_POR_USUARIO.map((nome) => caches.delete(nome).catch(() => false)),
  );
};
