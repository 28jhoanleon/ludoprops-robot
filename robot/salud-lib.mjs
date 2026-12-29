// Lo que decide salud.mjs, sin red: así se puede probar. Horarios en minutos del día (UTC), los mismos de cada workflow.
export const MIN = 60e3;
export const cada = (m, hs) => hs.map(h => h * 60 + m);
export const ROBOTS = [
  // Fútbol
  { wf: "futbol.yml", n: "Fútbol: cuotas y partidos", t: cada(40, [11, 14, 16, 18, 20, 23]) },
  { wf: "futbol-calendario.yml", n: "Fútbol: calendario", t: cada(23, [9, 21]) },
  { wf: "futbol-ritmo.yml", n: "Fútbol: ritmo de remates", t: cada(37, [3, 15, 18, 21]) },
  { wf: "futbol-corregir-espn.yml", n: "Fútbol: corrector con ESPN", t: cada(23, [7]) },
  { wf: "arq-semanal.yml", n: "Fútbol: prueba semanal de arqueros" },
  { wf: "futbol-reg.yml", n: "Fútbol: guardado de tus apuestas" }, { wf: "futbol-xi.yml", n: "Fútbol: alineaciones y cierre de tickets" },
  // NBA
  { wf: "lineas.yml", n: "NBA: líneas y cuotas", t: cada(7, [13, 15, 17, 19, 21, 23, 1]) },
  { wf: "auditoria.yml", n: "NBA: Registro", t: cada(43, [9]) },
  { wf: "nba-tickets.yml", n: "NBA: guardado de tus tickets" },
  { wf: "ambulancia.yml", n: "NBA: avisos de quién no vuelve" },
  // El que mueve a todos: corre cada 10 minutos
  { wf: "tick.yml", n: "Avisos y en vivo", max: 45 }];
export const ultimoTurno = (t, ahora) => { const d0 = new Date(ahora); d0.setUTCHours(0, 0, 0, 0); return Math.max(...[-1, 0].flatMap(k => t.map(m => +d0 + k * 864e5 + m * MIN)).filter(x => x <= ahora)); };
/* Qué hacer con un robot según sus últimas corridas (la más nueva primero): { arrancar, min, msg } */
export function mirar(r, L, ahora) {
  const o = { arrancar: false, min: 0, msg: "" };
  if (r.t) { const u = ultimoTurno(r.t, ahora); if (!L.some(x => Date.parse(x.created_at) >= u - 5 * MIN) && ahora - u > 15 * MIN) { o.arrancar = true; o.min = Math.round((ahora - u) / MIN); } }
  if (r.max) { // para los que corren seguido: cuánto hace que no termina bien ninguno. La corrida que me está ejecutando no cuenta
    const bien = L.find(x => x.conclusion === "success"), anda = L.some(x => x.status !== "completed" && ahora - Date.parse(x.created_at) < 15 * MIN), hace = bien ? (ahora - Date.parse(bien.updated_at || bien.created_at)) / MIN : 1e4;
    if (hace > r.max) { o.min = Math.round(hace); if (!anda) o.arrancar = true; if (hace > r.max * 2) o.msg = `${r.n}: hace ${hace > 600 ? "más de 10 h" : Math.round(hace) + " min"} que no termina bien`; } }
  const fin = L.filter(x => x.status === "completed" && x.conclusion !== "cancelled" && x.conclusion !== "skipped"), ok = fin.findIndex(x => x.conclusion === "success"), seg = ok < 0 ? fin.length : ok;
  if (seg >= 3) o.msg = `${r.n}: falló ${seg}${seg >= 6 ? " o más" : ""} veces seguidas`;
  return o;
}
/* Los datos que ve la app: un robot puede terminar en verde y haber traído 0. A = { futbol, nba } (futbol.json y data.json) */
export function datosFlojos(A, ahora) {
  const P = [], hs = ts => Math.round((ahora - ts) / 36e5), arH = new Date(ahora - 3 * 36e5).getUTCHours();
  const F = A.futbol, N = A.nba;
  if (F) {
    if (arH >= 10 && ahora - F.ts > 7 * 36e5) P.push({ k: "d-fut", msg: `Fútbol: los datos son de hace ${hs(F.ts)} h` });
    const por = (F.partidos || []).filter(p => { const t = Date.parse(p.hora) - ahora; return t > 0 && t < 12 * 36e5; });
    if (por.length >= 4 && !por.some(p => Object.values(p.q || {}).some(f => Object.values(f).some(c => c[0] > 1 || c[1] > 1)))) P.push({ k: "d-fut-q", msg: `Fútbol: hay ${por.length} partidos por empezar y ninguno tiene cuotas` });
    if (F.oa && F.oa.falla && ahora - F.oa.falla.ts < 12 * 36e5) P.push({ k: "d-oa", msg: "Cuotas de bet365 (Odds-API): " + String(F.oa.falla.msg).slice(0, 80) });
  }
  if (N && (N.g || []).length) {
    if (arH >= 13 && ahora - N.ts > 6 * 36e5) P.push({ k: "d-nba", msg: `NBA: las líneas son de hace ${hs(N.ts)} h` });
    if ((N.r || []).length < 100) P.push({ k: "d-nba-0", msg: `NBA: solo ${(N.r || []).length} líneas para ${N.g.length} partidos` });
    if (N.difTs && ahora - N.difTs > 8 * 36e5 && arH >= 13) P.push({ k: "d-nba-q", msg: `NBA: las cuotas por casa son de hace ${hs(N.difTs)} h` });
  }
  return P;
}
