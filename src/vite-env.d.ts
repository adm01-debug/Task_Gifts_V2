/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

// Funcoes de `supabase/functions` presentes no commit, injetadas pelo
// `vite.config.ts` (ver `src/lib/edgeAvailability.ts`).
// Fica depois das diretivas `/// <reference>`: qualquer statement antes delas
// faz o TypeScript ignorar a diretiva e quebrar `virtual:pwa-register/react`.
declare const __EDGES_DEPLOYADAS__: readonly string[];

// Tipos do hook de atualizacao do PWA (registerType "prompt", etapa 61).