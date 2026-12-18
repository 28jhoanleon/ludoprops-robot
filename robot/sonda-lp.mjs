// Sonda (solo lectura): qué trae LudoProps por partido del equipo (columnas) para mostrar rival y fecha
const U = "https://ludoprops.com/futbol/api/", UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const get = async r => (await fetch(U + r, { headers: { "User-Agent": UA, Accept: "application/json", Referer: "https://ludoprops.com/futbol/" } })).json();
const f = new Date(Date.now() - 3 * 3600e3 + 864e5).toISOString().slice(0, 10);
const dia = await get("dia?fecha=" + f);
const p = dia.ligas.flatMap(l => l.partidos)[0];
console.log("partido", p.id, p.local.nombre, "vs", p.visita.nombre, "keys local:", Object.keys(p.local));
const d = await get(`partido?id=${p.id}&stat=remates&linea=0.5&ultimos=10&supersub=1`);
const e = d.equipos[0];
console.log("keys equipo:", Object.keys(e));
console.log("columna 0:", JSON.stringify(e.columnas[0]).slice(0, 900));
console.log("columna 1:", JSON.stringify(e.columnas[1]).slice(0, 600));
const j = e.jugadores.find(x => (x.celdas || []).some(c => c && c.min));
console.log("jugador keys:", Object.keys(j), "celda:", JSON.stringify(j.celdas.find(c => c)).slice(0, 300));
