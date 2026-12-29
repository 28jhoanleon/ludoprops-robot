// Revisión del código antes de publicar (npm run revisar): sintaxis, catch vacíos, código suelto en las páginas, workflows y claves
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
const mal = [], lista = (d, re) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === "node_modules" ? [] : e.isDirectory() ? lista(path.join(d, e.name), re) : re.test(e.name) ? [path.join(d, e.name)] : []);
const JS = [...lista("docs", /\.js$/), ...lista("robot", /\.(mjs|js)$/), ...lista("cloudflare", /\.(js|mjs)$/), ...lista("pruebas", /\.mjs$/)], PAG = ["docs/index.html", "docs/futbol/index.html", "docs/abrir.html"];
for (const f of JS) {
  const s = fs.readFileSync(f, "utf8"), esM = /^\s*(import|export)\b/m.test(s);
  try { execFileSync("node", ["--check", ...(esM && f.endsWith(".js") ? ["--input-type=module"] : []), ...(esM && f.endsWith(".js") ? ["-"] : [f])], { input: esM && f.endsWith(".js") ? s : undefined, stdio: ["pipe", "ignore", "pipe"] }); } catch (e) { mal.push(`${f}: ${String(e.stderr).split("\n").slice(0, 4).join(" ")}`); }
  if (!f.startsWith("pruebas")) { const n = (s.match(/catch\s*(\(\w*\))?\s*\{\s*\}/g) || []).length; if (n) mal.push(`${f}: ${n} catch vacío(s). Usá COMUN.anota("dónde", e) o console.log`); }
  if (/sk-ant-[\w-]{20}|gh[pousr]_\w{30}|github_pat_\w{40}|\b\d{9,10}:AA[\w-]{30}/.test(s)) mal.push(`${f}: parece tener una clave adentro`);
}
for (const f of PAG) { const s = fs.readFileSync(f, "utf8");
  if (!/Content-Security-Policy/.test(s)) mal.push(`${f}: sin política de seguridad`); if (/script-src[^;]*'unsafe-(inline|eval)'/.test(s)) mal.push(`${f}: la política deja correr código suelto`);
  if (/<script(?![^>]*\bsrc=)[^>]*>/.test(s)) mal.push(`${f}: tiene código suelto (va en un .js aparte, la política lo bloquea)`); if (/\son\w+="/.test(s)) mal.push(`${f}: tiene onclick/onerror en el HTML (la política lo bloquea)`);
  for (const m of s.matchAll(/(?:src|href)="([^":?]+)(?:\?[^"]*)?"/g)) if (!m[1].startsWith("#") && !fs.existsSync(path.join(path.dirname(f), m[1]))) mal.push(`${f}: falta ${m[1]}`); }
for (const f of lista("docs", /\.js$/)) if (/ on(error|click|load|input|change)=\\?["'][^"']/.test(fs.readFileSync(f, "utf8"))) mal.push(`${f}: arma HTML con onclick/onerror (la política lo bloquea)`);
for (const f of lista(".github/workflows", /\.yml$/)) { const L = fs.readFileSync(f, "utf8").split("\n"); let run = -1;
  L.forEach((l, i) => { const sang = l.search(/\S/); if (run >= 0 && sang >= 0 && sang <= run) run = -1; if (/^\s*-?\s*run:/.test(l)) run = l.search(/run:/);
    if (run >= 0 && /\$\{\{[^}]*(inputs\.|github\.event\.)/.test(l)) mal.push(`${f}:${i + 1}: un dato de afuera entra directo al comando (pasalo por env)`);
    const u = /uses:\s*([^\s#]+)/.exec(l); if (u && !u[1].startsWith("./") && !/@[0-9a-f]{40}$/.test(u[1])) mal.push(`${f}:${i + 1}: ${u[1]} sin versión fija`); if (/runs-on:\s*\S*-latest/.test(l)) mal.push(`${f}:${i + 1}: máquina "latest" (cambia sola y puede romper el navegador de los robots)`); if (/wrangler@\d+(\s|$)/.test(l)) mal.push(`${f}:${i + 1}: wrangler sin versión fija`); }); }
const P = JSON.parse(fs.readFileSync("package.json", "utf8")); for (const [k, v] of Object.entries(P.dependencies)) if (!/^\d/.test(v)) mal.push(`package.json: ${k} sin versión fija`);
if (mal.length) { console.log(mal.join("\n") + `\n\n❌ ${mal.length} problema(s)`); process.exit(1); } console.log(`✅ ${JS.length} archivos, ${PAG.length} páginas y ${lista(".github/workflows", /\.yml$/).length} workflows revisados`);
