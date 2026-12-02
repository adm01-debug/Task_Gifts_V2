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
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: { url, ...(data ?? {}) },
      vibrate: [80, 40, 80],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url ?? "/";
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = all.find((c) => c.url.includes(target));
    if (existing) return existing.focus();
    return self.clients.openWindow(target);
  })());
});
