import "node:fs";

try { const E = "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/", sb = await (await fetch(E + "scoreboard?dates=20261227")).json();
  for (const e of sb.events || []) { if (!/Arsenal/.test(e.name)) continue; const s = await (await fetch(E + "summary?event=" + e.id)).json(), C = {}, c = s.header.competitions[0];
    console.log("ZL", e.id, c.status.type.detail, c.status.displayClock, c.competitors.map(x => x.team.displayName + " " + x.score).join(" - "));
    for (const r of s.rosters || []) for (const p of r.roster || []) { const v = Object.fromEntries((p.stats || []).map(x => [x.name, x.value])); if (p.starter || p.subbedIn) console.log("ZL", r.team.displayName, p.athlete.displayName, "tit", p.starter, "sale", !!p.subbedOut, "rem", v.totalShots, "arco", v.shotsOnTarget) }
    for (const k of s.commentary || []) if (/Attempt|Goal!|Substitution/.test(k.text)) console.log("ZL", (k.time || {}).displayValue, k.text.slice(0, 130)); } } catch (e) { console.log("ZL err", e.message) }
try { const r = await fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/summary?event=401878735"); const s = await r.json(), c = s.header.competitions[0]; console.log("ZL ACAO", r.headers.get("access-control-allow-origin"), r.headers.get("cache-control"), JSON.stringify(c.status), new Date().toISOString(), c.date);
 for (const t of s.rosters || []) for (const p of t.roster || []) if (/Rice|Tzolis|Osorio|Pino|Canvot|Dowman|Kamada|Nketiah|Merino/.test(p.athlete.displayName)) console.log("ZL", p.athlete.displayName, JSON.stringify(Object.fromEntries((p.stats || []).filter(x => /foul|shots|tackle/i.test(x.name)).map(x => [x.name, x.value])))) } catch (e) { console.log("ZL e", e.message) }
