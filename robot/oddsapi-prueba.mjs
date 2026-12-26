const K = encodeURIComponent((process.env.ODDSAPI_KEY || "").trim()), B = "https://api.odds-api.io/v3";
const g = async (r, ver = 1) => { const x = await fetch(`${B}${r}${r.includes("?") ? "&" : "?"}apiKey=${K}`); const t = await x.text(); let j; try { j = JSON.parse(t) } catch { j = t.slice(0, 200) } if (ver) console.log("ZZ", r.slice(0, 90), x.status, [...x.headers].filter(([h]) => /limit|remain|reset|retry/i.test(h)).map(h => h.join("=")).join(" ")); return j };
console.log("ZZ clave", K.length > 5);
const sel = await g("/bookmakers/selected"); console.log("ZZ elegidas", JSON.stringify(sel).slice(0, 400));
const bs = await g("/bookmakers"); console.log("ZZ casas", Array.isArray(bs) ? bs.length : 0, JSON.stringify((Array.isArray(bs) ? bs : []).map(b => b.name || b).filter(n => /betano|365/i.test(n))));
const now = Date.now(), iso = m => new Date(m).toISOString().slice(0, 19) + "Z";
const ev = await g(`/events?sport=football&bookmaker=Bet365&status=pending&from=${iso(now)}&to=${iso(now + 14 * 864e5)}&limit=5000`);
console.log("ZZ eventos 14 dias", Array.isArray(ev) ? ev.length : JSON.stringify(ev).slice(0, 200));
const lig = {}; if (Array.isArray(ev)) for (const e of ev) { const n = (e.league || {}).name || e.league; lig[n] = (lig[n] || 0) + 1 }
const buenas = (Array.isArray(ev) ? ev : []).filter(e => /England - (Premier|Championship)|Spain - LaLiga|Italy - Serie A|Germany - Bundesliga|France - Ligue 1|Champions League|Europa League|Conference|Portugal|Netherlands|Belg|Scot|Turk|Austral|Argent|Brazil|Saudi|Copa|Cup/i.test((e.league || {}).name || ""));
console.log("ZZ buenas", buenas.length);
const PR = /^Player|Goalkeeper Saves/, T = {}; let n = 0;
for (let i = 0; i < Math.min(buenas.length, 400); i += 10) { const l = buenas.slice(i, i + 10); const R = await g(`/odds/multi?eventIds=${l.map(e => e.id).join(",")}&bookmakers=Bet365`, 0); n++;
  for (const o of Array.isArray(R) ? R : []) { const e = l.find(x => String(x.id) === String(o.id)); if (!e) continue; const M = ((o.bookmakers || {}).Bet365 || []).filter(m => PR.test(m.name)); const L = e.league.name, t = T[L] = T[L] || { p: 0, con: 0, m: {}, hasta: "" }; t.p++; if (M.length) { t.con++; if (e.date > t.hasta) t.hasta = e.date; for (const m of M) t.m[m.name] = (t.m[m.name] || 0) + 1 } } }
console.log("ZZ pedidos lote", n); for (const [k, v] of Object.entries(T).sort((a, b) => b[1].con - a[1].con)) if (v.con) console.log("ZZ liga", k, v.con + "/" + v.p, "hasta", v.hasta.slice(0, 10), JSON.stringify(v.m));
const nc = (Array.isArray(ev) ? ev : []).find(e => /Newcastle/.test(e.home) && /Manchester City/.test(e.away));
if (nc) { const o = await g(`/odds?eventId=${nc.id}&bookmakers=Bet365`); console.log("ZZ mercados", JSON.stringify(((o.bookmakers || {}).Bet365 || []).map(m => m.name + "@" + (m.updatedAt || "")))); const mv = await g(`/odds/movements?eventId=${nc.id}&bookmaker=Bet365&market=Player%20Shots`); console.log("ZZ mov", JSON.stringify(mv).slice(0, 500)) }
const lv = await g("/events/live?sport=football&bookmaker=Bet365"); const vivos = (Array.isArray(lv) ? lv : []); console.log("ZZ en vivo", vivos.length);
const vv = vivos.filter(e => /England|Scotland|Portugal|Turkey|Belgium|Italy|Spain/.test((e.league || {}).name || "")).slice(0, 20);
for (let i = 0; i < vv.length; i += 10) { const R = await g(`/odds/multi?eventIds=${vv.slice(i, i + 10).map(e => e.id).join(",")}&bookmakers=Bet365`, 0); for (const o of Array.isArray(R) ? R : []) { const M = (o.bookmakers || {}).Bet365 || []; console.log("ZZ vivo", o.home, o.away, (o.league || {}).name, M.length, JSON.stringify(M.filter(m => PR.test(m.name)).map(m => m.name + "@" + m.updatedAt))) } }
await g("/bookmakers/selected");
