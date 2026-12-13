/// <reference types="vite/client" />

// Tipos do hook de atualizacao do PWA (registerType "prompt", etapa 61).
/// <reference types="vite-plugin-pwa/react" />

// Funcoes de `supabase/functions` presentes no commit, injetadas pelo
// `vite.config.ts` (ver `src/lib/edgeAvailability.ts`).
declare const __EDGES_DEPLOYADAS__: readonly string[];
