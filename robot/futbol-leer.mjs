// Lee capturas de tickets con Claude (API de Anthropic) y deja el resultado en el gist para la app.
// La app manda cada captura en un disparo (LOTE, I de N, IMG en base64). Cada disparo guarda su parte;
// el último espera a tener todas, se las pasa juntas a Claude y escribe lec-LOTE.json.
import { gistId, leer, escribir, borrar } from "./lib.mjs";
const dormir = ms => new Promise(r => setTimeout(r, ms));
const { LOTE, I, N, IMG, CASAS = "", VIDEO = "" } = process.env, i = +I, n = +N;
const id = await gistId();
if (!/^[a-z0-9]{6,20}$/.test(LOTE || "")) throw new Error("LOTE inválido");
// Varias partes escriben el gist casi a la vez: reintento si GitHub rechaza una escritura
for (let k = 0; ; k++) { try { await escribir(id, { [`cap-${LOTE}-${i}.json`]: { img: IMG, casa: CASAS } }); break } catch (e) { if (k >= 4) throw e; await dormir(1500 + Math.random() * 2500) } }
if (i < n - 1) process.exit(0);
// Espero las otras partes (cada una llega en su propio disparo)
let caps = [];
for (let t = 0; t < 60; t++) {
  caps = await Promise.all(Array.from({ length: n }, (_, k) => leer(id, `cap-${LOTE}-${k}.json`)));
  if (caps.every(Boolean)) break; await dormir(4000);
}
const fin = async r => {
  await escribir(id, { [`lec-${LOTE}.json`]: { ...r, ts: Date.now() } });
  // Las capturas no quedan guardadas; y borro lecturas viejas (de más de un día) para no llenar el gist
  let viejas = [];
  try { const g = await (await fetch(`https://api.github.com/gists/${id}`, { headers: { Authorization: "Bearer " + process.env.GIST_TOKEN } })).json();
    for (const [k, f] of Object.entries(g.files || {})) if (/^lec-/.test(k) && k !== `lec-${LOTE}.json`) { try { if (Date.now() - JSON.parse(f.content).ts > 864e5) viejas.push(k) } catch { viejas.push(k) } } } catch { }
  await borrar(id, [...Array.from({ length: n }, (_, k) => `cap-${LOTE}-${k}.json`), ...viejas]).catch(() => {});
};
if (!caps.every(Boolean)) { await fin({ error: "No llegaron todas las capturas. Probá de nuevo." }); process.exit(0) }
if (!process.env.ANTHROPIC_API_KEY) { await fin({ error: "Falta la clave ANTHROPIC_API_KEY en los secretos del repositorio." }); process.exit(0) }
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const PROMPT = `Sos un lector de tickets de apuestas deportivas (fútbol, mercados de jugadores). Te paso ${n} ${VIDEO ? "cuadros sacados de una grabación de pantalla, en orden: la persona fue deslizando por uno o varios tickets, así que los cuadros SE SUPERPONEN y la misma pata puede verse en 2 o 3 cuadros. Contá cada pata UNA sola vez (es la misma si coincide jugador, mercado y línea dentro del mismo ticket y bloque; ojo, el mismo jugador sí puede repetirse en tickets distintos). Algunos cuadros pueden mostrar otra pantalla (centro de control, lista de apuestas): ignoralos" : "captura(s) de pantalla"} de Betano, bet365 o Stake, en orden. Hoy es ${hoy} (hora Argentina).
Puede ser un solo ticket partido en varias capturas (ticket largo) o varios tickets distintos: cada ticket tiene su propio monto apostado y su pie (ganancias / cash out). Devolvé SOLO un JSON, sin texto alrededor:
{"tickets":[{"casa":"Betano|bet365|Stake|Otra","tipo":"Simple|Crear Apuesta|Combinada","stake":"5000","cuota":"111.00","pot":"555000","estado":null|"ganada"|"perdida","cobro":null|"305000","boost":0,
 "bloques":[{"cuota":"13.00","local":"Equipo local","visitante":"Equipo visitante","fecha":"AAAA-MM-DD"}],
 "patas":[{"jugador":"Nombre completo como figura","equipo":"club si se ve o se deduce","mercado":"remates|al_arco|faltas|recibidas|entradas|tarjetas|atajadas","linea":4,"bloque":0,"anulada":false}]}]}
Reglas:
- mercado: "Remates totales"/"remates"=remates; "al arco"/"a puerta"=al_arco; "Faltas cometidas"=faltas; "Faltas ganadas"/"Le harán falta"/"faltas recibidas"=recibidas; "Entradas"/"Barridas"/"Tackles"=entradas; "Recibir una tarjeta"=tarjetas (linea 1); "Atajadas"=atajadas.
- linea es el número de "N+" (3+ → 3). Ignorá los subtítulos tipo "Jugador - Remates" o "Jugador suplente - Le harán falta".
- Suplente+: si un jugador aparece tachado y otro arriba como reemplazo, la pata es la del jugador NO tachado. Una pata tachada con "Anulada" va con anulada:true.
- bloque: índice (desde 0) del "Crear Apuesta"/"Creador de Apuestas"/selección dentro del ticket; cada bloque es un partido. fecha: "Hoy"=${hoy}, "13/12/2026", "Sáb 9 ene" → AAAA-MM-DD.
- cuota: la total del ticket. Si el ticket muestra "Ganancias netas", pot = monto + neta. Si hay "aumento de beneficios/ganancias", poné boost con el % y cuota = la que realmente paga (pot ÷ monto).
- estado: "ganada" si dice GANADOR/Ganada (cobro = lo que muestra como ganancias cobradas), "perdida" si dice Perdedor/Perdida, null si sigue abierto.
- Montos sin símbolo ni separador de miles, con punto decimal (5000.00, 1451250).
- Si un ticket aparece cortado y no se ven su monto o su cuota, igual devolvelo con lo que se vea (null en lo que falte).
${CASAS ? "Pista por el color de cada captura: " + CASAS + "." : ""}`;
const contenido = [...caps.map(c => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: c.img } })), { type: "text", text: PROMPT }];
let r, err;
for (const modelo of [process.env.MODELO || "claude-sonnet-5-5", "claude-opus-5-5"]) {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: modelo, max_tokens: 8000, messages: [{ role: "user", content: contenido }] }) });
    const j = await res.json();
    if (!res.ok) { err = (j.error && j.error.message) || res.status; if (res.status === 401 || res.status === 403) break; continue }
    const txt = j.content.map(c => c.text || "").join(""), m = txt.match(/\{[\s\S]*\}/);
    r = JSON.parse(m[0]); r.modelo = modelo; break;
  } catch (e) { err = e.message }
}
await fin(r && r.tickets ? r : { error: "Claude no pudo leerlo: " + (err || "respuesta sin tickets") });
console.log(r ? `Leídos ${r.tickets.length} ticket(s)` : "Error: " + err);
