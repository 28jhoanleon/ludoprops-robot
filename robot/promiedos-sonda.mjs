// Sonda: de dónde saca Promiedos sus datos y qué trae de un partido
const UA = { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" };
const html = await fetch("https://www.promiedos.com.ar/", { headers: UA }).then(r => r.text()).catch(e => "ERR " + e.message);
console.log("HOME", html.length, [...new Set(html.match(/https?:\/\/[a-z0-9.-]*promiedos[a-z0-9./-]*/gi) || [])].slice(0, 20));
const js = [...new Set(html.match(/\/_next\/static\/[^"']+\.js/g) || [])];
const apis = new Set();
for (const j of js.slice(0, 40)) { const t = await fetch("https://www.promiedos.com.ar" + j, { headers: UA }).then(r => r.text()).catch(() => "");
  for (const k of ["/games/today", "\"/gamecenter/\"", "x-ver", "headers:{"]) { let i = t.indexOf(k); let c = 0; while (i >= 0 && c < 2) { console.log("CTX", k, j.split("/").pop(), JSON.stringify(t.slice(Math.max(0, i - 400), i + 300))); i = t.indexOf(k, i + 1); c++; } } for (const m of t.match(/https?:\/\/api[a-z0-9.-]*\/[a-z0-9_./{}$-]*/gi) || []) apis.add(m); for (const m of t.match(/["'`]\/(?:gamecenter|games|game|league|match)[a-z0-9_/{}$.-]*["'`]/gi) || []) apis.add(m); }
console.log("APIS", JSON.stringify([...apis].slice(0, 60)));
for (const u of ["https://api.promiedos.com.ar/games/today", "https://api.promiedos.com.ar/games/20-12-2026", "https://api.promiedos.com.ar/games/19-12-2026"]) {
  const r = await fetch(u, { headers: UA }).catch(e => ({ status: e.message, text: async () => "" }));
  const t = await r.text(); console.log("GET", u, r.status, t.slice(0, 300).replace(/\s+/g, " "));
  const m = t.match(/[^{}]{0,200}Belgrano[^{}]{0,300}/); if (m) console.log("BEL", m[0].slice(0, 500));
}
