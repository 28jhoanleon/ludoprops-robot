// Sonda: partido de Promiedos (con el encabezado X-VER que usa su web) y qué estadísticas trae
const H = { "X-VER": process.env.XVER || "1.11.7.5", "user-agent": "Mozilla/5.0" };
const API = "https://api.promiedos.com.ar";
const g = await fetch(`${API}/games/${process.env.FECHA || "19-12-2026"}`, { headers: H }).then(r => r.json()).catch(e => ({ e: e.message }));
console.log("KEYS", Object.keys(g));
const juegos = []; JSON.stringify(g, (k, v) => { if (v && typeof v === "object" && v.id && v.teams) juegos.push(v); return v; });
const q = (process.env.Q || "belgrano").toLowerCase();
const j = juegos.find(x => JSON.stringify(x.teams).toLowerCase().includes(q));
console.log("JUEGOS", juegos.length, j ? JSON.stringify(j).slice(0, 400) : "no está");
if (j) {
  const c = await fetch(`${API}/gamecenter/${j.id}`, { headers: H }).then(r => r.json());
  const s = JSON.stringify(c); console.log("GC", s.length, Object.keys(c.game || c));
  for (const k of ["statistics", "players", "lineups", "player_statistics", "stats"]) { const i = s.indexOf(`"${k}"`); if (i >= 0) console.log("SEC", k, s.slice(i, i + 1500)); }
  for (const n of ["Beltr", "Cardozo", "Correa"]) { let i = s.indexOf(n); let c2 = 0; while (i >= 0 && c2 < 2) { console.log("JUG", n, s.slice(Math.max(0, i - 200), i + 900)); i = s.indexOf(n, i + 1); c2++; } }
}
