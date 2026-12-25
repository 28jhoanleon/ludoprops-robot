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
  // Últimos partidos de la lista: son los que todavía no empezaron
  const gs = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="g="],[data-g]')].map(e => e.dataset.g || (e.getAttribute("href").match(/[#&]g=(\d+)/) || [])[1]).filter(Boolean))]); L("partidos", gs.join(" "));
  const gid = process.env.GID && gs.includes(process.env.GID) ? process.env.GID : gs[2] || gs[gs.length - 1];
  await page.evaluate(x => { location.hash = "g=" + x; }, gid); await page.waitForTimeout(8000);
  const bt = await page.$("#armado-boton"); L("botón armar", !!bt); if (bt) { await bt.click(); await page.waitForTimeout(6000); }
  const c = await page.evaluate(() => { let e = document.getElementById("armado-lista"); for (let i = 0; e && i < 3 && e.parentElement; i++) e = e.parentElement; return e ? { t: e.innerText.slice(0, 3500), h: e.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/\s+/g, " ").slice(0, 6000) } : null; });
  if (c) { c.t.split("\n").filter(Boolean).forEach(x => L("  t", x)); for (let k = 0; k < c.h.length; k += 1500) L("  h", c.h.slice(k, k + 1500)); }
  const b = await mira(); b.botones.forEach(x => L("  b", x));
} catch (e) { L("error", e.message.slice(0, 200)); } finally { await browser.close(); }
