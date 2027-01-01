// Lee capturas de tickets con Claude (API de Anthropic) y deja el resultado en el gist para la app.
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
for (let k = 0; k < n; k++) caps[k] = await abrirCap(caps[k]);
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const PROMPT = `Sos un lector de tickets de apuestas deportivas (fútbol, mercados de jugadores). Te paso ${n} ${VIDEO ? "cuadros sacados de una grabación de pantalla, en orden: la persona fue deslizando por uno o varios tickets, así que los cuadros SE SUPERPONEN y la misma pata puede verse en 2 o 3 cuadros. Contá cada pata UNA sola vez (es la misma si coincide jugador, mercado y línea dentro del mismo ticket y bloque; ojo, el mismo jugador sí puede repetirse en tickets distintos). Algunos cuadros pueden mostrar otra pantalla (centro de control, lista de apuestas): ignoralos" : "captura(s) de pantalla"} de Betano, bet365 o Stake, en orden. Hoy es ${hoy} (hora Argentina).
Puede ser un solo ticket partido en varias capturas (ticket largo) o varios tickets distintos: cada ticket tiene su propio monto apostado y su pie (ganancias / cash out). Devolvé SOLO un JSON, sin texto alrededor:
{"tickets":[{"casa":"Betano|bet365|Stake|Otra","tipo":"Simple|Crear Apuesta|Combinada","stake":"5000","cuota":"111.00","pot":"555000","estado":null|"ganada"|"perdida"|"cashout","cobro":null|"305000","oferta":null|"22631.58","momento":null|"38'","boost":0,"bono":false,"asegurada":false,
 "bloques":[{"cuota":"13.00","local":"Equipo local","visitante":"Equipo visitante","fecha":"AAAA-MM-DD"}],
 "patas":[{"jugador":"Nombre completo como figura","equipo":"club del jugador","mercado":"remates|al_arco|faltas|recibidas|entradas|tarjetas|atajadas","linea":4,"bloque":0,"cuota":null,"anulada":false,"sup":null,"res":null,"valor":null}]}]}
Reglas:
- mercado: "Remates totales"/"remates"=remates; "al arco"/"a puerta"=al_arco; "Faltas cometidas"=faltas; "Faltas ganadas"/"Le harán falta"/"faltas recibidas"=recibidas; "Entradas"/"Barridas"/"Tackles"=entradas; "Recibir una tarjeta"=tarjetas (linea 1); "Atajadas"=atajadas.
- Equipos (local, visitante y equipo de cada jugador): escribilos con el nombre oficial del club en inglés o en su idioma original, NO traducido al español: "1. FC Köln" (no "Colonia"), "Hamburger SV" (no "Hamburgo"), "Strasbourg" (no "Estrasburgo"), "Manchester United" (no "Man Utd"), "Bayern München". Completá "equipo" de cada jugador con su club actual (lo sabés aunque el ticket no lo diga; si de verdad no sabés, el que muestre el bloque).
- "jugador": nombre y apellido completos, como figuran (respetá acentos y la ortografía del ticket).
- En dobles/triples/combinadas de selecciones simples (cada selección con su cuota, p. ej. "Julio Enciso - Más de 3.5  6.00"), cada selección es su propio bloque con su partido y su fecha, y poné la cuota de esa selección en "cuota" de la pata. "Más de 3.5" = linea 4, "Más de 1.5" = linea 2.
- linea es el número de "N+" (3+ → 3). Ignorá los subtítulos tipo "Jugador - Remates" o "Jugador suplente - Le harán falta".
- "sup" (solo bet365): true si la pata o su bloque muestra el distintivo "S+" / "Suplente+" de bet365 (un recuadrito con S+ al lado de la pata o en el encabezado del Crear Apuesta); false si es bet365 y NO aparece ese distintivo en ninguna parte del ticket (algunas ligas no tienen Suplente+); null si no es bet365 o no se distingue.
- Suplente+: si un jugador aparece tachado y otro arriba como reemplazo, la pata es la del jugador NO tachado. Una pata tachada con "Anulada" va con anulada:true.
- bloque: índice (desde 0) del "Crear Apuesta"/"Creador de Apuestas"/selección dentro del ticket; cada bloque es un partido. fecha: "Hoy"=${hoy}, "13/12/2026", "Sáb 9 ene" → AAAA-MM-DD.
- cuota: la total del ticket. Si el ticket muestra "Ganancias netas", pot = monto + neta. Si hay "aumento de beneficios/ganancias", poné boost con el % y cuota = la que realmente paga (pot ÷ monto).
- bono: true si se apostó con un bono o apuesta gratis ("$X Bonos de apuesta" debajo del monto, "Bono", "Freebet", "Apuesta gratis"); si no, false. Una promo de cuotas o un aumento de ganancias NO es bono. asegurada: true si el ticket dice "Apuesta asegurada" (sigue siendo plata: bono false).
- estado: "ganada" si dice GANADOR/Ganada (cobro = lo que cobró), "perdida" si dice Perdedor/Perdida, "cashout" si el ticket se cerró antes ("Apuesta cerrada $X", "Cash out", "Cerrada", "Cobrado $X" en bet365/Betano/Stake: cobro = ese monto), null si sigue abierto.
- oferta: si el ticket sigue abierto y se ve el botón de cerrarlo con un monto ("CASH OUT $22.631,58", "Cerrar apuesta $X", "Cobrar $X"), ese monto; si no se ve o no está disponible, null. No es un cobro: el estado sigue null. momento: el minuto del primer partido del ticket que esté EN JUEGO tal como figura ("38'", "45+2", "Descanso"); null si ninguno empezó o no se ve.
- Resultado de cada pata si se ve: "res": "ganada" (tilde verde, barra completa, check), "perdida" (cruz roja), "anulada", o null si no se sabe. "valor": el número que alcanzó si la casa lo muestra (p. ej. la barra de progreso de bet365 con "5", o "3/4"), si no null.
- Montos sin símbolo ni separador de miles, con punto decimal (5000.00, 1451250).
- Si un ticket aparece cortado y no se ven su monto o su cuota, igual devolvelo con lo que se vea (null en lo que falte).
- En la lista de "Mis apuestas" hay tickets cerrados (una sola línea con el monto, sin las patas): ignoralos; devolvé solo los que se ven abiertos con sus patas. Si el mismo ticket aparece abierto en varios cuadros, devolvelo una sola vez.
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
