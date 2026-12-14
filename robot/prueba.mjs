import { LP, gistId, leer } from "./lib.mjs";
const d = await leer(await gistId(), "data.json"), R = LP.expandir(d.r);
const p = R.find(x => /randle/i.test(x.n) && LP.pkOf(x) == "fg3a"); console.log("RANDLE_FG3A", JSON.stringify(p && p.v), p && p.l, p && p.u);
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
const inj = await (await fetch(B + "/injuries")).json();
console.log("INJ keys", Object.keys(inj), "n", (inj.injuries || []).length);
const t0 = (inj.injuries || [])[0]; console.log("INJ0", JSON.stringify(t0).slice(0, 1200));
const gl = await (await fetch("https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/3064514/gamelog")).json();
console.log("GL labels", JSON.stringify(gl.labels), JSON.stringify(gl.names));
