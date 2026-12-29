// Only for notifications in a browser: a tap brings the page to the front, at the right tournament.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const to = new URL(`./#${e.notification.data?.url || '/'}`, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (pages) => {
    for (const page of pages) { try { await page.navigate(to); } catch { /* it still comes to the front */ } return page.focus(); }
    return self.clients.openWindow(to);
  }));
});
