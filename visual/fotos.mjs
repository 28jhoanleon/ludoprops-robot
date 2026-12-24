import { abrir } from "./base.mjs"; const base = process.argv[2], sale = process.argv[3], temas = (process.argv[4] || "light,dark").split(","), solo = process.argv[5], motor = process.env.MOTOR || "chromium";
const PANT = [["simples", "picks", "x"], ["tickets", "tickets", "x"], ["techo", "tickets", { fb2_tk: "techo" }], ["arqueros", "arqueros", "x"], ["partidos", "partidos", "x"], ["previa", "previa", "x"], ["explorar", "explorar", "x"], ["registro", "registro", "x"], ["calc", "cashout", "x"]];
for (const t of temas) for (const [n, v, x] of PANT) { if (solo && !solo.split(",").includes(n)) continue; const p = await abrir({ base, tema: t, vista: v, motor, dpr: +(process.env.DPR || 2), extra: x === "x" ? {} : x });
  if (n === "registro") { await p.locator(".bt-h").first().click().catch(() => {}); await p.waitForTimeout(700); }
  await p.evaluate(() => window.PRUEBA_T()); await p.waitForTimeout(1500); await p.screenshot({ path: `${sale}/${n}-${t}.png` }); if (process.env.ABAJO) { await p.evaluate(() => scrollTo(0, 620)); await p.waitForTimeout(500); await p.screenshot({ path: `${sale}/${n}-${t}-b.png` }); }
  if (p.errs.length) console.log(n, t, "ERR", p.errs.slice(0, 3)); await p.cerrar(); }
process.exit();
