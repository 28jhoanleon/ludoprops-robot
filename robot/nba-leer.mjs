// (NBA) Lee capturas de tickets con Claude (API de Anthropic) y deja el resultado en el gist para la app.
// La app manda cada captura en un disparo del workflow (LOTE, I de N, IMG en base64); cada disparo la sube como
// artefacto temporal de GitHub Actions (se borra solo en un día). El disparo de la última captura junta todas,
// se las pasa juntas a Claude y escribe lec-LOTE.json en el gist. Sin dependencias de npm: arranca en segundos.
import "../docs/comun.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import "../docs/futbol/registro.js"; // cifrado: la captura llega cifrada y la lectura vuelve cifrada para quien la mandó
const FBR = globalThis.FBR, PUB = (process.env.PUB || "").trim(), VPUB = (fs.readFileSync(new URL("../docs/config.js", import.meta.url), "utf8").match(/"vapid":"([^"]+)"/) || [])[1];
const abrirCap = async c => { if (!c || !c.startsWith("x1.")) return c; const [, e, iv, d] = c.split("."); return FBR.b64(await FBR.abrirMio(FBR.jwkDe(VPUB, process.env.VAPID_PRIVATE), { e, iv, d }, true)); };
const { LOTE, N, CASAS = "", VIDEO = "", GITHUB_REPOSITORY, GITHUB_TOKEN, GIST_TOKEN } = process.env, n = +N;
const dormir = ms => new Promise(r => setTimeout(r, ms));
const GH = "https://api.github.com", HG = t => ({ Authorization: "Bearer " + t, Accept: "application/vnd.github+json", "User-Agent": "ludoprops-robot" });
if (!/^[a-z0-9]{6,20}$/.test(LOTE || "") || !(n >= 1 && n <= 40)) throw new Error("Lote inválido");
async function gistId() {
  if (process.env.GIST_ID) return process.env.GIST_ID;
  for (let page = 1; page <= 5; page++) { const l = await (await fetch(`${GH}/gists?per_page=100&page=${page}`, { headers: HG(GIST_TOKEN) })).json(); const g = l.find(x => x.description === "ludoprops-robot-datos"); if (g) return g.id; if (l.length < 100) break }
  throw new Error("No encontré el gist del robot");
}
const id = await gistId();
const fin = async r => {
  const files = { [`lec-${LOTE}.json`]: { content: JSON.stringify(PUB && !r.error ? { ...(await FBR.cifrarPara(PUB, r)), ts: Date.now() } : { ...r, ts: Date.now() }) } };
  // Borro lecturas viejas (más de un día) para no llenar el gist
  try { const g = await (await fetch(`${GH}/gists/${id}`, { headers: HG(GIST_TOKEN) })).json();
    for (const [k, f] of Object.entries(g.files || {})) if (/^(lec|cap)-/.test(k) && k !== `lec-${LOTE}.json`) { let ts = 0; try { ts = +(String(f.content || "").match(/"ts":(\d{13})/) || [])[1] || (f.raw_url && +((await (await fetch(f.raw_url)).text()).match(/"ts":(\d{13})/) || [])[1]) || 0 } catch (e) { console.log("fin:", e && e.message) } if (ts && Date.now() - ts > 864e5) files[k] = null } } catch (e) { console.log("fin:", e && e.message) }
  for (let k = 0; k < 5; k++) { const r2 = await fetch(`${GH}/gists/${id}`, { method: "PATCH", headers: HG(GIST_TOKEN), body: JSON.stringify({ files }) });
    // Otro robot puede escribir a la vez y pisar esta lectura: compruebo que quedó y, si no, la vuelvo a guardar
    if (r2.ok) { await dormir(1500); const g = await (await fetch(`${GH}/gists/${id}`, { headers: HG(GIST_TOKEN) })).json().catch(() => ({})); if (((g || {}).files || {})[`lec-${LOTE}.json`]) return; }
    await dormir(1000 + Math.random() * 2000) }
  throw new Error("No pude guardar el resultado en el gist");
};
// Junto las capturas (artefactos cap-LOTE-0 … cap-LOTE-(N-1)); las de otros disparos pueden tardar en aparecer
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cap-")), caps = new Array(n).fill(null);
const propia = path.join(process.cwd(), "cap");
for (const f of fs.existsSync(propia) ? fs.readdirSync(propia) : []) { const m = f.match(/^cap-(\d+)\.b64$/); if (m) caps[+m[1]] = fs.readFileSync(path.join(propia, f), "utf8").trim() }
for (let t = 0; t < 80 && caps.some(c => !c); t++) {
  for (let k = 0; k < n; k++) if (!caps[k]) {
    const l = await (await fetch(`${GH}/repos/${GITHUB_REPOSITORY}/actions/artifacts?name=cap-${LOTE}-${k}`, { headers: HG(GITHUB_TOKEN) })).json().catch(() => ({}));
    const a = (l.artifacts || [])[0]; if (!a) continue;
    const z = await fetch(a.archive_download_url, { headers: HG(GITHUB_TOKEN) }); if (!z.ok) continue;
    const zf = path.join(tmp, `${k}.zip`), dir = path.join(tmp, String(k)); fs.writeFileSync(zf, Buffer.from(await z.arrayBuffer()));
    execFileSync("unzip", ["-o", "-q", zf, "-d", dir]); const f = fs.readdirSync(dir).find(x => x.endsWith(".b64")); if (f) caps[k] = fs.readFileSync(path.join(dir, f), "utf8").trim();
  }
  if (caps.some(c => !c)) await dormir(5000);
}
// Borro los artefactos de este lote (las capturas no quedan guardadas)
const borrarArtefactos = async () => { for (let k = 0; k < n; k++) { try { const l = await (await fetch(`${GH}/repos/${GITHUB_REPOSITORY}/actions/artifacts?name=cap-${LOTE}-${k}`, { headers: HG(GITHUB_TOKEN) })).json(); for (const a of l.artifacts || []) await fetch(`${GH}/repos/${GITHUB_REPOSITORY}/actions/artifacts/${a.id}`, { method: "DELETE", headers: HG(GITHUB_TOKEN) }) } catch (e) { console.log("borrarArtefactos:", e && e.message) } } };
if (caps.some(c => !c)) { await fin({ error: `Llegaron ${caps.filter(Boolean).length} de ${n} pantallas. Probá de nuevo en un rato.` }); await borrarArtefactos(); process.exit(0) }
if (!process.env.ANTHROPIC_API_KEY) { await fin({ error: "Falta la clave ANTHROPIC_API_KEY en los secretos del repositorio." }); await borrarArtefactos(); process.exit(0) }
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), jorn = new Date(Date.now() - 9 * 3600e3).toISOString().slice(0, 10); // de madrugada, la jornada sigue siendo la de anoche
for (let k = 0; k < n; k++) caps[k] = await abrirCap(caps[k]);
const PROMPT = `Sos un lector de tickets de apuestas de la NBA (mercados de jugadores). Te paso ${n} ${VIDEO ? "cuadros sacados de una grabación de pantalla, en orden: la persona fue deslizando por uno o varios tickets, así que los cuadros SE SUPERPONEN y la misma pata puede verse en varios cuadros. Contá cada pata UNA sola vez por ticket (el mismo jugador sí puede repetirse en tickets distintos). Ignorá cuadros con otra pantalla o con notificaciones encima" : "captura(s) de pantalla"} de Betano, bet365, Stake o Betsson, en orden. Hoy es ${hoy} (hora Argentina).
Puede ser un solo ticket partido en varias capturas (las capturas pueden superponerse: contá cada pata UNA sola vez) o varios tickets distintos, cada uno con su monto y su pie (ganancias potenciales / cash out). Devolvé SOLO un JSON, sin texto alrededor:
{"tickets":[{"casa":"Betano|bet365|Stake|Betsson|Otra","monto":12000,"cuota":3.14,"pot":37714.28,"fecha":"AAAA-MM-DD","estado":null,"cobro":null,"oferta":null,"momento":null,"bono":false,"asegurada":false,
 "patas":[{"jugador":"Nombre completo","equipo":"LAL","mercado":"pts","linea":34.5,"under":false,"anulada":false,"cuota":null,"res":null,"valor":null}]}]}
Reglas:
- Mercados de equipo ("Team Threes Made", triples del equipo, puntos del equipo): mercado eq_pts, eq_reb, eq_ast o eq_fg3m, y jugador = nombre completo del equipo en inglés (p. ej. "Golden State Warriors").
- Hándicap de un equipo para todo el partido ("OKC Thunder +13.5"): mercado eq_hcp, jugador = nombre completo del equipo en inglés, linea = el hándicap CON EL SIGNO CAMBIADO (+13.5 → -13.5; -4.5 → 4.5), under false.
- Cualquier mercado que no esté en estas listas (ganador del partido, total de puntos, máximo anotador, H2H…): mercado "otro", jugador = el jugador o equipo, y "texto" = la selección tal como figura. NUNCA lo fuerces a otro mercado ni lo omitas.
- En Stake, "X Leg Same Game Multi" o "X Leg Multi" es UN ticket (un Multi puede juntar varios Same Game Multi de distintos partidos: todas sus patas van en ese ticket). "Pending" en una pata de un partido terminado = todavía sin liquidar (res null).
- mercado (uno de): pts, reb, ast, pra (pts+reb+ast), pa (pts+ast), pr (pts+reb), ra (reb+ast), fg3m (triples convertidos / "triples"), fg3a (triples intentados), ftm, fta, fgm, fga, stl (robos), blk (tapas/tapones), tov (pérdidas), pf (faltas), dd (doble-doble, linea 0.5), td (triple-doble, linea 0.5), sb (robos+tapones), pb (puntos+tapones), prb (puntos+rebotes+tapones), fg2m (dobles anotados), fg2a (dobles intentados).
- Si la pata es del "1º cuarto"/"1er cuarto"/"1st quarter": 1q_pts, 1q_reb o 1q_ast.
- linea: "N+" → N-0.5 (35+ → 34.5, 1+ → 0.5). "Más de 4.5"/"Over 4.5"/"Sobre 4.5" → 4.5. "Menos de 4.5"/"Under 4.5" → 4.5 con under:true.
- jugador: nombre y apellido completos (aunque el ticket muestre solo inicial o apellido, completalo). equipo: sigla NBA de 3 letras del equipo actual del jugador (usá el partido del bloque para decidir).
- fecha: la JORNADA del primer partido del ticket ("Vie 18 dic" → 2026-12-18, "Hoy" con hora de tarde o noche → ${hoy}); si no se ve la fecha, o el partido ya se está jugando o terminó, ${jorn}. OJO: un partido que empieza entre las 00:00 y las 05:59 es de la jornada del día ANTERIOR ("Mié 23 dic 00:40" → 2026-12-22).
- Si alguna pata es de otra jornada, agregale "fecha" con su jornada (misma regla).
- monto: lo apostado (no el saldo de la cuenta). pot: ganancias potenciales / pago total. cuota: la total del ticket; si no se ve, pot ÷ monto. bono:true si se apostó con bono/apuesta gratis. asegurada:true si el ticket dice "Apuesta asegurada".
- estado: "ganada", "perdida", "cashout" (cobro = lo que cobró, también si está ganada) o null si sigue abierto. Por pata, "res": "ganada"/"perdida" si se ve tilde o cruz, "valor" el número alcanzado si se muestra; si no, null. anulada:true si la pata dice anulada. "cuota" de la pata: solo si figura una cuota propia al lado de ESA pata (en un "Crear apuesta" no suele estar); si no, null. Nunca la calcules.
- oferta: si el ticket sigue abierto y se ve el botón de cerrarlo con un monto ("CASH OUT $135.592,47", "Cerrar apuesta $X", "Cobrar $X"), ese monto (135592.47); si no se ve o dice que no está disponible, null. No es un cobro: el estado sigue null. momento: el reloj del primer partido del ticket que esté EN JUEGO tal como figura ("Q3 04:19", "3C 4:19", "Descanso"); null si ninguno empezó o no se ve.
- Ignorá subtítulos como "1º cuarto - Rebotes" (solo indican el mercado), botones y menús. Montos como número, sin símbolos ni separador de miles.
- En la lista de "Mis apuestas", los tickets cerrados en una sola línea sin patas: ignoralos. Si un ticket se ve cortado, devolvelo igual con null en lo que falte.
${CASAS ? "Pista por el color de cada captura: " + CASAS + "." : ""}`;
const contenido = [...caps.map(c => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: c } })), { type: "text", text: PROMPT }];
let r, err;
for (const modelo of [process.env.MODELO || "claude-sonnet-5-5", "claude-opus-5-5"]) {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: modelo, max_tokens: 16000, messages: [{ role: "user", content: contenido }] }) });
    const j = await res.json();
    if (!res.ok) { err = (j.error && j.error.message) || res.status; if (res.status === 401 || res.status === 403) break; continue }
    const txt = j.content.map(c => c.text || "").join(""), m = txt.match(/\{[\s\S]*\}/);
    r = JSON.parse(m[0]); r.modelo = modelo; break;
  } catch (e) { err = e.message }
}
await fin(r && r.tickets ? r : { error: "Claude no pudo leerlo: " + (err || "respuesta sin tickets") });
await borrarArtefactos();
console.log(r ? `Leídos ${r.tickets.length} ticket(s)` : "Error: " + err);
