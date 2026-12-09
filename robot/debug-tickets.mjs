// Diagnóstico puntual: acierto previo (últimos 40, con Suplente+, sin contar el partido de hoy) de estas patas
const B = "https://ludoprops.com/futbol/api/";
const g = async u => { const r = await fetch(B + u, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" } }); return r.json(); };
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const PATAS = [
  ["T1", "Villa", "Safonov", "atajadas", 4.5, 3.40], ["T1", "Barcelona", "Garcia", "atajadas", 4.5, 4.00], ["T1", "Leipzig", "Lammens", "atajadas", 4.5, 5.50], ["T1", "Roma", "Svilar", "atajadas", 3.5, 2.75],
  ["T2", "Villa", "Hernandez", "recibidas", 3.5], ["T2", "Villa", "Hakimi", "recibidas", 3.5],
  ["T3", "Leipzig", "Mbeumo", "faltas", 1.5], ["T3", "Leipzig", "Banzuzi", "faltas", 1.5], ["T3", "Leipzig", "Bruno Fernandes", "recibidas", 1.5], ["T3", "Leipzig", "Gruda", "recibidas", 1.5], ["T3", "Leipzig", "Mount", "entradas", 2.5], ["T3", "Leipzig", "Raum", "entradas", 2.5],
  ["T4", "Leipzig", "Baku", "remates", 2.5], ["T4", "Leipzig", "Banzuzi", "remates", 2.5], ["T4", "Leipzig", "Nusa", "remates", 3.5], ["T4", "Leipzig", "Gruda", "remates", 3.5]
];
let lista = [];
for (const u of ["dia?fecha=2026-12-08", "dia"]) { try { const d = await g(u); console.log("DIA", u, d.fecha); lista = lista.concat((d.ligas || []).flatMap(l => l.partidos || [])); } catch (e) { console.log("DIAERR", u, e.message); } }
console.log("N", lista.length, lista.slice(0, 3).map(x => x.local.nombre + "-" + x.visita.nombre).join(" | "));
for (const [t, eq, n, s, L, c] of PATAS) {
  const p = lista.find(x => norm(x.local.nombre + " " + x.visita.nombre).includes(norm(eq)));
  if (!p) { console.log(`ROW|${t}|${n}|partido no encontrado`); continue; }
  const d = await g(`partido?id=${p.id}&stat=${s}&linea=${L}&ultimos=40&supersub=1`);
  let out = null;
  for (const e of d.equipos || []) {
    const iE = (e.columnas || []).findIndex(c => c.este);
    const j = (e.jugadores || []).find(j => norm(j.nombre).includes(norm(n))); if (!j) continue;
    const cs = j.celdas.filter((c, i) => i !== iE && c);
    const h40 = cs.filter(c => (c.t ?? c.v) > L).length, h10 = cs.slice(0, 10).filter(c => (c.t ?? c.v) > L).length, tit = cs.slice(0, 10).filter(c => c.tit).length;
    const hoy = iE >= 0 && j.celdas[iE] ? (j.celdas[iE].t ?? j.celdas[iE].v) : "?";
    out = `ROW|${t}|${j.nombre}|${s}|${L + 0.5}+|últ10 ${h10}/${Math.min(10, cs.length)}|últ40 ${h40}/${cs.length}=${Math.round(h40 / cs.length * 100)}%${c ? `|cuota ${c} → break-even ${Math.round(100 / c)}%` : ""}|titular en ${tit}/10|hoy hizo ${hoy}`;
  }
  console.log(out || `ROW|${t}|${n}|no está en el plantel de LudoProps`);
  await new Promise(r => setTimeout(r, 400));
}
