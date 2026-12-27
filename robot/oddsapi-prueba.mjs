import { pideXI, validarXI } from "./formaciones-xi.mjs";
const G = "https://graph.facebook.com/v21.0";
const TOK = (process.env.META_TOKEN || "").trim(), AK = (process.env.ANTHROPIC_API_KEY || "").trim();
const PRUEBA = process.env.PRUEBA === "1";
const ANTES = +(process.env.ANTES || 100) * 60e3, DESPUES = +(process.env.DESPUES || 0) * 60e3; // solo antes del inicio: la formación sale ~1 h antes (desde 1 h 40 min antes hasta que arranca)
const dormir = ms => new Promise(r => setTimeout(r, ms));
const hhmm = ms => new Date(ms - 3 * 3600e3).toISOString().slice(5, 16).replace("T", " ");

let USO = 0; // % del cupo por hora de Meta que llevamos usado
async function graph(path) {
  const r = await fetch(`${G}/${path}${path.includes("?") ? "&" : "?"}access_token=${TOK}`);
  try { const u = JSON.parse(r.headers.get("x-app-usage") || "{}"); USO = Math.max(u.call_count || 0, u.total_time || 0, u.total_cputime || 0); } catch { }
  const j = await r.json().catch(() => ({}));
  if (j.error) throw new Error(`${j.error.code}: ${j.error.message}`);
  return j;
}
async function claude(content, max = 400, modelos = ["claude-haiku-5-5", "claude-sonnet-5-5"]) {
  for (const model of modelos) {
    const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST",
      headers: { "x-api-key": AK, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: max + 1500, messages: [{ role: "user", content }] }) });
    const j = await r.json().catch(() => ({}));
    const txt = (j.content || []).map(c => c.text || "").join("").trim();
    if (txt) return txt;
    console.log("Claude", model, r.status, "vacío:", JSON.stringify(j.error || { stop: j.stop_reason, tipos: (j.content || []).map(c => c.type) }).slice(0, 200));
    console.log("Claude", model, r.status, JSON.stringify(j.error || j).slice(0, 200));
  }
  return "";
}
const jsonDe = t => { try { return JSON.parse((t.match(/[\[{][\s\S]*[\]}]/) || ["null"])[0]); } catch { const x = /"xi"\s*:\s*(true|false)/.exec(t), nn = /"nombres"\s*:\s*(\d+)/.exec(t); return x ? { xi: x[1] === "true", nombres: nn ? +nn[1] : 0, por: t.replace(/[{}"]/g, "").slice(0, 80) } : null; } };

const tipo = b => b[0] === 0x89 ? "image/png" : b.slice(8, 12).toString() === "WEBP" ? "image/webp" : b[0] === 0x47 ? "image/gif" : "image/jpeg";
async function esFormacion(url, caption) {
  const r = await fetch(url); if (!r.ok) { console.log("  no bajó la imagen:", r.status); return null; }
  const b = Buffer.from(await r.arrayBuffer());
  const t = await claude([{ type: "image", source: { type: "base64", media_type: tipo(b), data: b.toString("base64") } },
    { type: "text", text: `Texto de la publicación: "${(caption || "").slice(0, 300)}"\n¿Esta imagen es el anuncio oficial de la formación titular de un partido de fútbol (el once inicial, ej. "Starting XI", "Startelf", "Formación", "Once inicial")? Contá cuántos nombres de jugadores distintos se leen escritos en la imagen (no cuentes el título ni el club). Una foto de un solo jugador con el título "XI" NO es la formación. Respondé SOLO este JSON en una línea, con el motivo en menos de 10 palabras: {"xi": true, "nombres": 11, "por": "..."}` }], 300);
  const j = jsonDe(t) || {};
  // Tiene que ser la lista: al menos 9 nombres legibles (evita la foto de un jugador con el título "XI")
  const n = +j.nombres || 0;
  return { xi: !!j.xi && n >= 9, por: `${j.por || t.slice(0, 60)} (${n} nombres)`, b };
}

const R = "https://gist.githubusercontent.com/28jhoanleon/6fec33d0d75a97cfdf4649cd2ea7a11c/raw/", lee = async f => (await fetch(R + f + "?t=" + Date.now())).json();
const cl = await lee("ig-clubes.json"), DD = []; for (const d of ["2026-12-27", "2026-12-29", "2026-12-30"]) DD.push(...(await lee(`futuro-${d}.json`)).partidos);
const me = await graph("me/accounts?fields=instagram_business_account"), IG = me.data.find(p => p.instagram_business_account).instagram_business_account.id;
const Q = ["Newcastle United", "Manchester City", "Liverpool", "Hull City", "Brighton", "Tottenham Hotspur", "Aston Villa", "Leeds United", "Fulham", "Bournemouth", "Brentford", "Sunderland", "Everton", "Crystal Palace", "Nottingham Forest"];
const n0 = s => s.toLowerCase().replace(/[^a-z ]/g, "");
let ok = 0, tot = 0; const t0 = Date.now();
await Promise.all(Q.map(async q => { try {
  const kk = Object.keys(cl).find(k => cl[k] && n0(k).includes(n0(q).split(" ")[0])); const p = DD.find(p => p.eq.some(e => n0(e.n).includes(n0(q).split(" ")[0]) && /Premier League/.test(p.liga))); if (!kk || !p) return console.log("ZZ", q, "sin", !!kk, !!p);
  const ie = p.eq.findIndex(e => n0(e.n).includes(n0(q).split(" ")[0])), pl = p.j.filter(j => j.eq === ie);
  const m = (await graph(`${IG}?fields=${encodeURIComponent(`business_discovery.username(${cl[kk]}){media.limit(100){media_type,timestamp,caption,media_url,children{media_type,media_url}}}`)}`)).business_discovery.media.data;
  const v = m.filter(x => { const t = Date.parse(x.timestamp.replace(/\+0000$/, "Z")); return t > Date.parse("2026-12-26T10:00Z") && t < Date.parse("2026-12-26T20:30Z") && x.media_type !== "VIDEO" && (/\bXI\b|team|line.?up|start|ll\b|boys|sheet|\bvs?\b|here|side/i.test(x.caption || "")) }).reverse();
  for (const x of v.slice(0, 9)) for (const u of (x.media_type === "CAROUSEL_ALBUM" ? (x.children?.data || []).filter(c => c.media_type === "IMAGE").slice(0, 3).map(c => c.media_url) : [x.media_url])) { const f = await esFormacion(u, x.caption); if (!f?.xi) continue; tot++;
    const t1 = Date.now(), r = jsonDe(await claude([{ type: "image", source: { type: "base64", media_type: tipo(f.b), data: f.b.toString("base64") } }, { type: "text", text: pideXI(pl) }], 1200, ["claude-sonnet-5-5", "claude-opus-5-5"])), w = validarXI(r, pl);
    if (!w.mal) ok++; console.log("ZZ", q, "plantel", pl.length, ((Date.now() - t1) / 1000).toFixed(1) + "s", w.mal ? "NO: " + w.mal : "SI " + w.tit.length + " fuera:" + w.fuera, "| leídos:", (r?.xi || []).map(a => a.leido + "→" + ((pl.find(j => j.id === a.id) || {}).n || a.id)).join("; ")); return }
  console.log("ZZ", q, "sin foto", v.length, m.length, m[m.length - 1].timestamp) } catch (e) { console.log("ZZ", q, "ERR", e.message.slice(0, 150)) } }));
console.log("ZZ total", ok, "/", tot, (Date.now() - t0) / 1000, "uso Meta", USO);
