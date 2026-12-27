// 🚑 Antes de los partidos, cada 10 minutos: si un jugador de un ticket abierto queda afuera, en duda o va al banco, avisa al celular (Jhoan lo pidió el 27/12).
// En los registros solo salen cantidades, y lo ya avisado se guarda con el nombre irreconocible: el repo y el gist se pueden ver.
import { createHmac } from "node:crypto"; import { LP, gistId, leer, leerTk, escribir, avisar } from "./lib.mjs"; import "./ambulancia-lib.js"; import { leerBluesky, leerTelegram } from "./noticias.mjs";
const id = await gistId(), data = await leer(id, "data.json"); if (!data || !process.env.PUSH_SUB) process.exit(0);
const G = (data.g || []).map(g => ({ a: g[0], b: g[1], hora: g[2], st: +LP.startOf(data.fecha, g[2]) })), falta = G.filter(g => g.st > Date.now()); if (!falta.length) { console.log("Previa: no quedan partidos por empezar."); process.exit(0); }
const TK = Object.values((await leerTk(id, true)).t).filter(t => t.fecha === data.fecha && t.cash == null && !t.aj && !(t.patas || []).some(p => p.res === "p" && !p.anul)), J = {};
for (const t of TK) for (const p of t.patas || []) if (p.n && !p.res && !p.anul && !/^eq_/.test(p.pk)) (J[p.n] = J[p.n] || new Set()).add(t.id);
if (!Object.keys(J).length) { console.log("Previa: sin tickets abiertos."); process.exit(0); }
const hoyD = LP.DIASEM[new Date(data.fecha + "T12:00:00Z").getUTCDay()], N = (await Promise.all([leerTelegram(LP.novedadPre), leerBluesky("bbmalerts", LP.novedadPre, 100)])).flat().filter(x => x.ts > Date.now() - 20 * 36e5 && x.dia.toLowerCase() === hoyD.toLowerCase()).sort((a, b) => a.ts - b.ts);
const clave = n => createHmac("sha256", process.env.GIST_TOKEN).update(data.fecha + n).digest("hex").slice(0, 16), P0 = (await leer(id, "previa.json").catch(() => null)) || {}, P = P0.fecha === data.fecha ? P0 : { fecha: data.fecha, av: {} }, antes = JSON.stringify(P.av); let n = 0, vistos = 0;
for (const [q, T] of Object.entries(J)) { const L = N.filter(x => LP.sameName(x.n, q)); if (!L.length) continue; const f = data.r.find(p => LP.sameName(p.n, q)), g = f && G.find(g => g.a === f.eq || g.b === f.eq); if (g && g.st <= Date.now()) continue; vistos++;
  // El banco no lo borra un «juega» posterior: son dos cosas distintas
  const est = L.filter(x => x.k !== "banco").pop(), ban = L.find(x => x.k === "banco"), x = est && est.k !== "juega" ? est : ban || est, c = clave(q), an = P.av[c] || "", nv = x.k + (x.k === "duda" ? x.g : ""); if (an === nv) continue; if (x.k === "juega" && !an) continue; P.av[c] = nv;
  const z = globalThis.AMB.parte(x.x || ""), eq = f ? " (" + LP.corto(f.eq) + ")" : "", k = T.size, tit = { out: `🚑 ${q}${eq} NO JUEGA hoy`, duda: `⚠️ ${q}${eq} está ${x.g ? "muy en duda" : "en duda"}`, banco: `🪑 ${q}${eq} va al banco`, juega: `✅ ${q}${eq} juega` }[x.k];
  if (await avisar(tit, (z ? z[0].toUpperCase() + z.slice(1) + ". " : "") + `Está en ${k} ticket${k > 1 ? "s" : ""} tuyo${k > 1 ? "s" : ""}` + (g ? `, juega ${g.hora}.` : ".") + (x.k === "juega" ? " Falsa alarma, seguí tranquilo." : " Todavía podés cerrarlo o rearmarlo."), "previa-" + c)) n++; else P.av[c] = an; }
if (JSON.stringify(P.av) !== antes) await escribir(id, { "previa.json": P });
console.log(`Previa: ${N.length} noticias de hoy · ${Object.keys(J).length} jugadores en tickets · ${vistos} con noticia · ${n} aviso(s).`);
