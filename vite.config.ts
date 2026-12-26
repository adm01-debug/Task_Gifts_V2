import { defineConfig, type UserConfig, type PluginOption } from "vite";
import react from "@vitejs/plugin-react-swc";
import { readdirSync } from "node:fs";
import path from "path";
import { VitePWA } from "vite-plugin-pwa";

// Funcoes de `supabase/functions` realmente presentes no commit. O deploy
// publica todas (deploy-edge-functions.yml chama `functions deploy` sem lista
// quando `supabase/functions` muda). Sem esta lista, o bundle publicado ficava
// preso a `VERIFIED_DEPLOYED`/env da Vercel e o piso tinha que ser aumentado a
// mao a cada funcao nova (passkey-auth, ai-coach) — as demais continuavam com a
// porta trancada mesmo estando no ar.
function funcoesNoRepositorio(): string[] {
  try {
    return readdirSync(path.resolve(__dirname, "supabase/functions"), { withFileTypes: true })
      .filter((entrada) => entrada.isDirectory() && !entrada.name.startsWith("_"))
      .map((entrada) => entrada.name)
      .sort();
  } catch {
    return [];
  }
}

// https://vitejs.dev/config/
// Anexo A18: o release do Sentry era `undefined`, então erros de produção não
// eram ligados ao commit que os gerou. Usa VITE_APP_VERSION (definido pelo CI)
// ou o SHA do commit (Vercel) como identificador.
const VERSAO_DO_APP =
  process.env.VITE_APP_VERSION ||
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ||
  "dev";

// Dependencias transitivas: sem elas, o chunk da lib ficaria incompleto e o
// restante cairia em "vendor" (carregado em toda rota).
//
// NAO existe mais grupo para recharts nem para jspdf. Agrupar a mao uma lib
// pesada criava uma aresta ESTATICA do entry para o chunk inteiro: o rolldown
// coloca modulos compartilhados (entre eles o helper `__vitePreload`, exigido
// por todo import dinamico) dentro de um dos chunks manuais, e o index.html
// nascia com `<link rel="modulepreload">` para charts (508 kB) e pdf (811 kB).
// Todo colaborador baixava a biblioteca de grafico e a de PDF na PRIMEIRA tela,
// mesmo sem nunca abrir area admin. Medido no build deste repo:
//   com os dois grupos:  3.245.952 B precarregados | 7.407.432 B no dist/assets
//   sem os dois grupos:  2.332.968 B precarregados | 7.411.899 B no dist/assets
// -912.984 B na primeira tela (-28%; ~386 kB a menos comprimidos, medidos em
// producao: charts 138.338 B + pdf 248.097 B) por +4.467 B no total do
// dist/assets (+0,06%). Sem os grupos, as duas libs
// so entram no chunk da rota que as importa de fato (todo import de jspdf fora
// da AdminTelemetria ja e dinamico). O motivo original do agrupamento — evitar
// o "vendor" catch-all unico — nao se aplica mais desde que o catch-all passou
// a ser `vendor-<pacote>` (Anexo A19, logo abaixo).
const PACOTES_EXCEL = new Set(["exceljs", "jszip", "fast-csv", "archiver", "unzipper", "saxes", "tmp"]);
const PACOTES_REACT = new Set(["react", "react-dom", "scheduler"]);

// O retorno inline do objeto estourava o limite de profundidade de tipos do
// tsc depois do bump do Vite (TS2321/TS2769). Anotar o retorno como
// UserConfig fixa o tipo e o check volta a passar sem mudar a config.
export default defineConfig((): UserConfig => ({
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(VERSAO_DO_APP),
    __EDGES_DEPLOYADAS__: JSON.stringify(funcoesNoRepositorio()),
  },
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    VitePWA({
      // "prompt": o service worker novo espera o colaborador confirmar. Com
      // "autoUpdate" ele assumia sozinho e o proximo carregamento de chunk
      // quebrava no meio de um quiz ou de um resgate (etapa 61). A UI do
      // aviso fica em src/components/AtualizacaoDoApp.tsx.
      registerType: "prompt",
      includeAssets: ["favicon.ico", "placeholder.svg", "og-image.jpg"],
      manifest: {
        name: "Task Gifts - Gamificação Corporativa",
        short_name: "Task Gifts",
        description: "Plataforma de gamificação e treinamento corporativo",
        // Mesmo laranja do <meta name="theme-color"> do index.html: antes o
        // manifest dizia indigo e a barra do sistema mudava de cor ao instalar.
        theme_color: "#e07400",
        background_color: "#0f172a",
        display: "standalone",
        // "portrait" travava a orientação em tablet e desktop instalados.
        orientation: "any",
        id: "/",
        lang: "pt-BR",
        scope: "/",
        start_url: "/",
        categories: ["productivity", "education", "business"],
        icons: [
          {
            src: "/favicon.ico",
            sizes: "256x256",
            type: "image/x-icon",
          },
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            // Ícone com a arte dentro da área segura (80%): o mesmo arquivo
            // servindo "any maskable" era cortado nas bordas no Android.
            src: "/pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
        // screenshots: removidos até existirem prints de verdade. Reusar o
        // ícone 512x512 como print "wide" e "narrow" degrada o card de
        // instalação em vez de enriquecê-lo.
        shortcuts: [
          {
            name: "Minhas Metas",
            short_name: "Metas",
            description: "Visualizar metas e OKRs",
            url: "/goals",
            icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }]
          },
          {
            name: "Ranking",
            short_name: "Ranking",
            description: "Ver classificação da liga",
            url: "/leagues",
            icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }]
          },
          {
            name: "Trilhas",
            short_name: "Trilhas",
            description: "Continuar aprendizado",
            url: "/trails",
            icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }]
          }
        ],
      },
      workbox: {
        // Os handlers de push vivem no SW do PWA: um escopo aceita um único
        // script ativo, então registrar um SW de push à parte em "/" seria
        // desfeito pelo registerSW.js no próximo carregamento.
        importScripts: ["/push-handlers.js"],
        navigateFallbackDenylist: [/^\/~oauth/],
        // Margem acima do default (2 MiB) para que chunks legítimos de libs
        // (vendor/radix) não fiquem fora do precache do service worker.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        // Anexo A19: pdf (jsPDF) e excel (exceljs) só entram no cache quando o
        // usuário abre o recurso, nunca no precache de todo mundo.
        globIgnores: ["**/pdf-*.js", "**/excel-*.js"],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "gstatic-fonts-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // Anexo B16: era StaleWhileRevalidate com 24h. O service worker
            // servia o corpo antigo enquanto atualizava o cache em segundo
            // plano, então o React Query recebia XP, moedas e ranking de até
            // um dia atrás — e o invalidateQueries depois de comprar na loja
            // também caía no cache, deixando a UI "uma busca atrás".
            // NetworkFirst busca fresco (3 s de teto) e só usa o cache quando
            // a rede falha, que é o caso em que offline importa.
            urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/(profiles|achievements|departments|learning_trails).*/i,
            handler: "NetworkFirst",
            options: {
              cacheName: "supabase-api-cache",
              networkTimeoutSeconds: 3,
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 5, // 5 minutos de fallback offline
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // Cache images and avatars
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/i,
            handler: "CacheFirst",
            options: {
              cacheName: "images-cache",
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
              },
            },
          },
        ],
      },
    }),
  ] as PluginOption[],
  resolve: {
    alias: {
      "@": path.join(import.meta.dirname, "src"),
    },
  },
  build: {
    // Sem upload de source map para o Sentry (não há plugin nem passo de CI),
    // o mapa só iria publicado junto do site, expondo o código-fonte.
    sourcemap: false,
    rollupOptions: {
      output: {
        // Vite 8 (rolldown) exige manualChunks como função. O casamento é por
        // PASTA do pacote e inclui as dependencias transitivas (etapa 130):
        // casar só o nome do pacote deixava victory-vendor/html2canvas/jszip
        // no catch-all "vendor", carregado por toda página.
        manualChunks(id: string) {
          const pasta = id.match(/[\\/]node_modules[\\/]([^\\/]+)[\\/]/);
          if (!pasta) return undefined;
          const pkg = pasta[1];
          if (PACOTES_EXCEL.has(pkg)) return "excel";
          if (PACOTES_REACT.has(pkg)) return "react";
          if (pkg === "framer-motion") return "animation";
          if (pkg.startsWith("@supabase")) return "supabase";
          if (pkg.startsWith("@tanstack")) return "query";
          if (pkg === "lucide-react") return "ui";
          if (pkg.startsWith("@radix-ui")) return "radix";
          if (pkg.startsWith("@sentry")) return "sentry";
          if (pkg === "date-fns") return "date";
          // Anexo A19: o "vendor" catch-all juntava toda lib sem regra propria
          // num chunk so — trocar uma lib invalidava o chunk inteiro, inclusive
          // dependencias que nao mudaram. Separando por pacote, o navegador
          // reaproveita o que ficou igual entre dois deploys. O "@" do escopo
          // sai do nome (o path ja traz um "-" antes dele).
          return `vendor-${pkg.replace(/^@/, "").replace(/[^a-zA-Z0-9-]/g, "-")}`;
        },
      },
    },
  },
}));
