// Campeo de cuotas: mira un partido en LudoProps cada pocos minutos y avisa al celu cuando Betano o bet365
// abren los mercados de jugadores (remates, al arco, faltas…). Lo pide la web con el botón 🔔 de Partidos.
// GitHub corta un trabajo a las 6 horas: si el partido todavía no empezó, el robot se vuelve a disparar solo.
import { avisar } from "./lib.mjs";
const { MID, TXT = "el partido", HORA, RONDA = "0", LINK = "", GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env;
if (!/^\d+$/.test(MID || "")) throw new Error("Partido inválido");
const URL_FUTBOL = process.env.LP_FUTBOL_URL || "https://ludoprops.com/futbol/";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const get = async ruta => { const r = await fetch(URL_FUTBOL + "api/" + ruta, { headers: { "User-Agent": UA, Accept: "application/json", Referer: URL_FUTBOL } }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); };
const dormir = ms => new Promise(r => setTimeout(r, ms));
const MERC = [["remates", 1.5, "remates"], ["al_arco", 0.5, "remates al arco"]]; // solo lo que le interesa: remates y al arco
const CASAS = { betano: ["betano", "🟠 Betano"], b365: ["b365", "🟢 bet365"] };
const inicio = Date.now(), fin = HORA ? Date.parse(HORA) : inicio + 24 * 3600e3, limite = inicio + 5.6 * 3600e3;
const url = "./futbol/";
// Link del partido en cada casa (lo da LudoProps; el de Betano también puede venir pegado desde la app): el aviso abre la casa directo
const LINKS = { betano: /^https:\/\/(www\.)?betano\.bet\.ar\//.test(LINK) ? LINK : "", b365: "" };

// Qué mercados tiene abiertos cada casa ahora: { betano: {remates: 18, …}, b365: {…} } (jugadores con cuota)
async function estado() {
  const E = { betano: {}, b365: {} };
  for (const [s, L] of MERC) {
    const c = await get(`cuotas?id=${MID}&stat=${s}&linea=${L}`).catch(() => null);
    if (s === "remates" && c && c.soporta === false) return null; // LudoProps no tiene cuotas para este partido
    for (const k of Object.keys(CASAS)) { const u = c && c.casas && c.casas[k] && c.casas[k].url; if (u && /^https:\/\//.test(u) && !LINKS[k]) LINKS[k] = u; }
    for (const o of Object.values((c && c.jugadores) || {})) for (const k of Object.keys(CASAS)) if (+o[k] > 1) E[k][s] = (E[k][s] || 0) + 1;
    await dormir(800);
  }
  return E;
}
const abiertos = m => MERC.filter(([s]) => (m[s] || 0) >= 3).map(([s, , n]) => n);

let E0 = await estado();
if (!E0) { if (RONDA === "0") await avisar("🔔 No puedo campear " + TXT, "LudoProps no publica cuotas de jugadores para este partido.", "campeo-" + MID, url, "futbol"); process.exit(0); }
const avisado = {};
for (const k of Object.keys(CASAS)) if (abiertos(E0[k]).length) avisado[k] = 1;
if (RONDA === "0") {
  const ya = Object.keys(CASAS).filter(k => avisado[k]).map(k => `${CASAS[k][1]}: ${abiertos(E0[k]).join(", ")}`);
  console.log("Arranco. Ya abiertos:", ya.join(" · ") || "ninguno");
  if (ya.length) await avisar("🔔 Ya hay mercados en " + TXT, ya.join(" · ") + (ya.length < 2 ? " · sigo esperando a la otra casa" : ""), "campeo-" + MID, LINKS[Object.keys(CASAS).find(k => avisado[k])] || url, "futbol");
}
while (Object.keys(CASAS).some(k => !avisado[k]) && Date.now() < Math.min(fin, limite)) {
  await dormir(4 * 60e3);
  const E = await estado().catch(() => null); if (!E) continue;
  for (const k of Object.keys(CASAS)) {
    const ab = abiertos(E[k]); if (avisado[k] || !ab.length) continue;
    avisado[k] = 1;
    const n = Math.max(...Object.values(E[k]));
    console.log(`${CASAS[k][1]} abrió: ${ab.join(", ")}`);
    await avisar(`${CASAS[k][1]} abrió ${ab[0]}`, `${TXT}: ${ab.join(" y ")} (${n} jugadores con cuota). Tocá para ir al partido.`, "campeo-" + MID + "-" + k, LINKS[k] || url, "futbol");
  }
}
// Se terminó el turno de 6 horas y el partido todavía no empezó: me vuelvo a disparar
if (Object.keys(CASAS).some(k => !avisado[k]) && Date.now() < fin - 10 * 60e3 && +RONDA < 6 && GITHUB_TOKEN) {
  const r = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/futbol-campeo.yml/dispatches`, { method: "POST", headers: { Authorization: "Bearer " + GITHUB_TOKEN, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main", inputs: { mid: MID, txt: TXT, hora: HORA || "", link: LINK, ronda: String(+RONDA + 1) } }) });
  console.log("Sigo en otro turno:", r.status);
}
