// Busca en los módulos que carga la página NBA si existe "armar en Betano" (como en fútbol).
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
for (const f of ["combinada.js", "ticket.js", "armado.js", "app.js"]) {
  const t = await (await fetch("https://ludoprops.com/" + f, { headers: { "User-Agent": UA } })).text();
  const api = [...new Set([...t.matchAll(/["'`]\/?api\/([a-z_]+)[^"'`]*/g)].map(m => m[0].slice(0, 120)))];
  console.log("ARCH", f, t.length, "API", JSON.stringify(api));
  for (const m of t.matchAll(/betano/gi)) { const i = m.index; console.log("BET", f, t.slice(Math.max(0, i - 160), i + 200).replace(/\s+/g, " ")); }
}
