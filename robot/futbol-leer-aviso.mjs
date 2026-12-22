// Aviso al celu cuando una lectura de Claude termina. La app lo pide solo si salís de ella mientras Claude lee
// (y lo cancela si volvés antes). Espera lec-LOTE.json en el gist y manda la notificación de la app de fútbol.
import { gistId, avisar } from "./lib.mjs";
const { LOTE, GITHUB_REPOSITORY_OWNER: user = "28jhoanleon" } = process.env;
if (!/^[a-z0-9]{6,20}$/.test(LOTE || "")) throw new Error("Lote inválido");
const id = await gistId(), dormir = ms => new Promise(r => setTimeout(r, ms)), t0 = Date.now();
let lec = null;
while (!lec && Date.now() - t0 < 28 * 60000) {
  lec = await fetch(`https://gist.githubusercontent.com/${user}/${id}/raw/lec-${LOTE}.json?t=${Date.now()}`, { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!lec) await dormir(10000);
}
if (!lec) { console.log("No llegó la lectura"); process.exit(0); }
if (lec.error) await avisar("No pude leer el ticket", String(lec.error).slice(0, 140), "lec-" + LOTE, "./futbol/", "futbol");
else if (lec.d) await avisar("🎟️ Tickets leídos", "Listos para revisar y registrar. Tocá para abrir.", "lec-" + LOTE, "./futbol/", "futbol");
else {
  const T = lec.tickets || [], casas = [...new Set(T.map(t => t.casa).filter(Boolean))].join(" y "), patas = T.reduce((a, t) => a + (t.patas || []).length, 0);
  await avisar(T.length === 1 ? "🎟️ Ticket leído" : `🎟️ ${T.length} tickets leídos`, `${T.length === 1 ? "Listo" : "Listos"} para revisar y registrar${casas ? " · " + casas : ""} · ${patas} pata${patas === 1 ? "" : "s"}. Tocá para abrir.`, "lec-" + LOTE, "./futbol/", "futbol");
}
