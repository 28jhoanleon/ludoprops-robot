self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titulo: "Props NBA", cuerpo: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titulo || "Props NBA", { body: d.cuerpo || "", tag: d.tag || undefined, icon: "icon-192.png", badge: "icon-192.png", data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  // Abre la sección que mande el aviso (por ejemplo ./futbol/); si no manda nada, la de NBA
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  if (new URL(url).origin !== self.location.origin) return e.waitUntil(self.clients.openWindow(url)); // Betano
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(l => {
    const ya = !url.includes("/abrir.html") && l.find(c => c.url.split("?")[0] === url.split("?")[0]);
    if (ya) return ya.focus();
    if (l.length && "navigate" in l[0]) return l[0].navigate(url).then(c => c && c.focus());
    return self.clients.openWindow(url);
  }));
});
