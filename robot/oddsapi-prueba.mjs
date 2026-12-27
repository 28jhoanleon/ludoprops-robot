globalThis.window = globalThis; await import("../docs/futbol/logic.js"); await import("../docs/futbol/vivo.js");
try { const x = await VIVO.partido({ mid: 5795577, hora: "2026-12-27T19:00:00.000Z", eqn: ["Crystal Palace", "Arsenal"], liga: "Premier League" });
  console.log("ZZ", x.est, x.reloj, x.gl, x.gv, x.error || "", (x.jug || []).length, Object.keys(x).join()); for (const j of x.jug || []) console.log("ZZ", JSON.stringify(j).slice(0, 260)) } catch (e) { console.log("ZZ ERR", e.stack.slice(0, 400)) }
