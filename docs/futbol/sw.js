// Service worker de Props Fútbol: los avisos salen con el ícono y el nombre de esta app (no los de NBA)
self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titulo: "Props Fútbol", cuerpo: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titulo || "Props Fútbol", { body: d.cuerpo || "", tag: d.tag || undefined, icon: "icon-192.png", badge: "icon-192.png", data: { url: /^https:\/\/(www\.)?(betano\.bet\.ar|[a-z.]*bet365\.[a-z.]+)\//.test(d.url || "") ? d.url : "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const ext = e.notification.data && e.notification.data.url;
  if (ext && /^https:\/\//.test(ext)) { e.waitUntil(self.clients.openWindow(ext)); return; } // aviso de campeo: directo al partido en la casa
  const url = new URL("./", self.registration.scope).href;
  const sube = /^sube-(.+)$/.exec(e.notification.tag || ""); // "Subió la cuota": directo a ese ticket
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(l => {
    const ya = l.find(c => c.url.startsWith(url));
    if (ya) { if (sube) ya.postMessage({ sube: sube[1] }); return ya.focus(); }
    return self.clients.openWindow(sube ? url + "?sube=" + encodeURIComponent(sube[1]) : url);
  }));
});
