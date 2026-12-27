// Handlers de Web Push importados pelo service worker do PWA (workbox.importScripts
// em vite.config.ts). Não registre este arquivo como service worker: um escopo
// aceita um único script ativo e o registerSW.js do vite-plugin-pwa devolve o
// escopo "/" ao sw.js a cada carregamento de página.
self.addEventListener("push", (event) => {
  let payload = { title: "Task Gifts", message: "Você tem uma nova notificação." };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch {
    try { payload.message = event.data.text(); } catch {}
  }
  const { title, message, url, data } = payload;
  event.waitUntil(
    self.registration.showNotification(title, {
      body: message,
      icon: "/pwa-192x192.png",
      data: { url, ...(data ?? {}) },
      vibrate: [80, 40, 80],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url ?? "/";
  event.waitUntil((async () => {
    const href = new URL(target, self.location.origin).href;
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // Etapa 62: qualquer aba do app serve, esteja em que rota estiver. O padrao
    // do web.dev foca a aba ja aberta e a leva para o destino do push.
    const existing = all.find((c) => new URL(c.url).origin === self.location.origin);
    if (existing) {
      try {
        await existing.focus();
        return await existing.navigate(href);
      } catch {
        // navigate() rejeita em aba que o service worker ainda nao controla.
      }
    }
    return self.clients.openWindow(href);
  })());
});
