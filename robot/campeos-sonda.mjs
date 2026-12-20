// Solo lectura: estado de los campeos (archivos campeo-<mid>.json del gist)
import { gistId } from "./lib.mjs";
const id = await gistId();
const r = await fetch(`https://api.github.com/gists/${id}`, { headers: { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json" } });
const g = await r.json();
for (const [n, f] of Object.entries(g.files || {}).filter(([n]) => n.startsWith("campeo-"))) {
  let c = f.content; if (f.truncated) c = await (await fetch(f.raw_url)).text();
  const x = JSON.parse(c), hace = Math.round((Date.now() - (x.ts || 0)) / 60000);
  console.log("CAMPEO", n, "|", x.txt, "|", x.hora || "", "| revisado hace", hace, "min |", JSON.stringify(x.casas || {}));
}
console.log("fin");
