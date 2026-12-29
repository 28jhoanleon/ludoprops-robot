// Service worker de Props Fútbol: los avisos salen con el ícono y el nombre de esta app (no los de NBA)
self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titulo: "Props Fútbol", cuerpo: e.data ? e.data.text() : "" }; }
  // iPhone con avisos declarativos: lo muestra el sistema y el toque abre la dirección que trae (navigate). Si lo mostrara yo, el toque se perdería con la app abierta de fondo
  if (d.web_push === 8030 && (e.notification || e.proposedNotification)) return;
  e.waitUntil(self.registration.showNotification(d.titulo || "Props Fútbol", { body: d.cuerpo || "", tag: d.tag || undefined, icon: "icon-192.png", badge: "icon-192.png", ...(d.notification && d.notification.navigate ? { navigate: d.notification.navigate } : {}), data: { url: /^https:\/\/(www\.)?(betano\.bet\.ar|[a-z.]*bet365\.[a-z.]+)\//.test(d.url || "") ? d.url : "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const ext = e.notification.data && e.notification.data.url;
  if (ext && /^https:\/\//.test(ext)) { e.waitUntil(self.clients.openWindow(ext)); return; } // aviso de campeo: directo al partido en la casa
  const url = new URL("./", self.registration.scope).href;
  // Cada aviso lleva a lo que anuncia (irAviso, en app.js). El destino queda anotado: si el iPhone abre la app desde cero y pierde la dirección, la app igual lo encuentra
  const tag = e.notification.tag || "", nota = caches.open("fb-aviso").then(c => c.put("ir", new Response(JSON.stringify({ tag, ts: Date.now() })))).catch(() => { });
  e.waitUntil(nota.then(() => self.clients.matchAll({ type: "window" })).then(l => {
    const ya = l.find(c => c.url.startsWith(url));
    if (ya) { ya.postMessage({ ir: tag }); return ya.focus(); }
    return self.clients.openWindow(tag ? url + "?ir=" + encodeURIComponent(tag) : url);
  }));
});
