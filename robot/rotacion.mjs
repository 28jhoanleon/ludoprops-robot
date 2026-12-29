// 🚑 Descansos normales de cada jugador (rot.json) y cuánto aciertan las señales de "puede no volver".
// Una vez por día pasa los partidos terminados que faltan, del más viejo al más nuevo: primero mide las señales con lo que se sabía antes, después suma el partido.
import { gistId, leer, escribir, LP } from "./lib.mjs";
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", DIAS = 40;
const j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { console.log("j:", e && e.message) } return {}; };
const id = await gistId(), A = (await leer(id, "rot.json")) || {}; A.ev = A.ev || {}; A.j = A.j || {}; A.med = A.med || {};
if (Date.now() - (A.ts || 0) < 10 * 3600e3 && !process.env.FORZAR) { console.log("Rotación: al día"); process.exit(0); }

// Noticias de RotoWire (Bluesky, público) hasta la fecha que haga falta
async function noticias(desde) { const N = []; let cur = "";
  for (let k = 0; k < 60; k++) { const r = await j("https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?limit=100&actor=rotowirenba.bsky.social" + (cur ? "&cursor=" + encodeURIComponent(cur) : "")), F = r.feed || [];
    for (const x of F) { const v = LP.novedad(x.post.record.text); if (v) N.push({ ...v, ts: +new Date(x.post.record.createdAt) }); }
    cur = r.cursor; if (!cur || !F.length || +new Date(F[F.length - 1].post.record.createdAt) < desde) break; }
  return N.sort((a, b) => a.ts - b.ts); }

const prim = !Object.keys(A.ev).length, n = prim ? DIAS : 5, NOV = await noticias(Date.now() - n * 864e5); let k = 0;
for (let d = n; d >= 0; d--) {
  const f = new Date(Date.now() - 9 * 3600e3 - d * 864e5).toISOString().slice(0, 10), sb = await j(B + "scoreboard?dates=" + f.replace(/-/g, ""));
  const E = (sb.events || []).filter(e => e.status.type.state === "post" && !A.ev[e.id]), SS = await Promise.all(E.map(e => j(B + "summary?event=" + e.id)));
  const rot = Object.fromEntries(Object.entries(A.j).map(([i, x]) => [i, LP.rotP(x.h)]));
  E.forEach((e, i) => { if ((SS[i].plays || []).length < 100) return; const V = LP.vistos(SS[i]);
    LP.medirNV(V, rot, NOV, A.med, +new Date(e.date)); for (const x of LP.rotDe(V)) { const y = A.j[x.id] = A.j[x.id] || { h: [] }; y.n = x.n; y.h = [...y.h, [x.g, x.m, x.st]].slice(-10); } A.ev[e.id] = f; k++; });
}
const lim = new Date(Date.now() - 12 * 864e5).toISOString().slice(0, 10); for (const e of Object.keys(A.ev)) if (A.ev[e] < lim) delete A.ev[e];
A.ts = Date.now(); if (k || prim) await escribir(id, { "rot.json": A });
console.log(`Rotación: ${k} partidos nuevos, ${Object.keys(A.j).length} jugadores, ${NOV.length} noticias. No volvieron:`, Object.entries(A.med).map(([q, m]) => `${q} ${m[0]}/${m[1]}`).join(" · "));
