// Prueba a mano: qué se ve en "Armar apuesta" de un partido de NBA en LudoProps (textos, botones y enlaces en pantalla). No guarda nada
import { navegador, URL_LP } from "./lib.mjs";
const { browser, page } = await navegador();
const L = (...a) => console.log("»", ...a);
const mira = () => page.evaluate(() => {
  const ve = e => e.offsetParent !== null, t = e => (e.innerText || e.getAttribute("aria-label") || e.title || "").replace(/\s+/g, " ").trim().slice(0, 90);
  return { hash: location.hash,
    botones: [...new Set([...document.querySelectorAll("button,[role=button],a")].filter(ve).map(e => `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}.${String(e.className).slice(0, 40)} «${t(e)}»${e.href ? " → " + e.href.slice(0, 120) : ""}`))].slice(0, 160),
    armar: [...document.querySelectorAll("h1,h2,h3,h4,section,div,p,span,button,a")].filter(e => ve(e) && /armar|cup[oó]n|ticket|abrir en betano/i.test(e.innerText || "") && (e.innerText || "").length < 500).map(e => `${e.tagName}${e.id ? "#" + e.id : ""}.${String(e.className).slice(0, 40)}: ${t(e)}`).slice(0, 40) };
});
try {
  await page.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 90000 }); await page.waitForTimeout(2500);
  const a = await mira(); L("INICIO", a.hash); a.botones.forEach(x => L("  b", x)); a.armar.forEach(x => L("  a", x));
  // Sumo dos jugadores de partidos que no empezaron (como lo haría una persona) y miro qué ofrece la combinada
  const n = await page.evaluate(async () => { let k = 0; const ya = new Set(); for (const f of [...document.querySelectorAll("#tablero tbody tr")]) { const b = f.querySelector(".boton-comb"), m = (f.innerText.match(/PHI|LAL|OKC|MIN|DEN|GSW/) || [])[0]; if (!b || !m || ya.has(m) || !/betano/i.test(f.innerText)) continue; ya.add(m); b.click(); await new Promise(r => setTimeout(r, 900)); if (++k > 1) break; } return k; }); L("sumados", n);
  const antes = new Set(a.botones); await page.waitForTimeout(2500);
  const muestra = async tit => { const b = await mira(); L(tit); b.botones.filter(x => !antes.has(x)).forEach(x => { antes.add(x); L("  b", x); });
    const c = await page.evaluate(() => [...document.querySelectorAll("[id*=comb],[class*=comb]")].filter(e => e.offsetParent !== null || getComputedStyle(e).position === "fixed").filter(e => !/boton-comb/.test(e.className) && (e.innerText || "").trim()).slice(0, 6).map(e => ({ q: e.id + "." + e.className, t: e.innerText.slice(0, 1500) }))); c.forEach(x => { L("  caja", x.q); x.t.split("\n").filter(Boolean).forEach(y => L("    ", y)); }); };
  await muestra("TRAS SUMAR");
  const ab = await page.evaluate(() => { const b = [...document.querySelectorAll("button,a")].filter(e => (e.offsetParent !== null || getComputedStyle(e).position === "fixed") && !/boton-comb/.test(e.className) && /combinada/i.test(e.innerText || e.getAttribute("aria-label") || "")); if (b[0]) { b[0].click(); return b.map(x => x.innerText.trim().slice(0, 60)); } return []; }); L("abro", ab.join(" | ")); await page.waitForTimeout(5000);
  const f = await page.evaluate(() => { const c = document.getElementById("comb"); return { fin: c.innerText.slice(-2500), b: [...c.querySelectorAll("button,a,input,select")].map(e => `${e.tagName}.${e.className} «${(e.innerText || e.getAttribute("aria-label") || e.title || "").replace(/\s+/g, " ").trim().slice(0, 80)}» ${e.href || ""}`) }; });
  L("BOTONES DE LA COMBINADA"); f.b.forEach(x => L("  c", x)); L("FINAL"); f.fin.split("\n").filter(Boolean).forEach(x => L("  z", x));
} catch (e) { L("error", e.message.slice(0, 200)); } finally { await browser.close(); }
