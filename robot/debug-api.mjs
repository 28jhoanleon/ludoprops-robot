const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
for (const f of ["ticket.js", "combinada.js"]) {
  const t = await (await fetch("https://ludoprops.com/" + f, { headers: { "User-Agent": UA } })).text();
  for (const re of [/api\/ticket/g, /api\/combinada/g, /\.url\b/g, /href=/g, /codigo|código|booking|compartir/gi]) for (const m of t.matchAll(re)) { const i = m.index; console.log("SN", f, re.source, "|", t.slice(Math.max(0, i - 220), i + 260).replace(/\s+/g, " ")); }
}
