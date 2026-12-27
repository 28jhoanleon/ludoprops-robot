// De la foto de la formación (Instagram oficial del club) a los titulares de la app.
// Claude empareja cada nombre leído con el plantel de LudoProps y acá se comprueba: ante cualquier duda no se usa (la app sigue con ESPN / LudoProps).
import { norm as norm0 } from "./futbol-espn.mjs";
// Letras que no se separan en letra + tilde: Groß → gross, Kadıoğlu → kadioglu, Højlund → hojlund
const RARAS = { "ß": "ss", "ı": "i", "ø": "o", "Ø": "o", "ł": "l", "Ł": "l", "đ": "d", "Đ": "d", "ð": "d", "æ": "ae", "Æ": "ae", "œ": "oe", "þ": "th" };
const norm = s => norm0(String(s || "").replace(/[ßıøØłŁđĐðæÆœþ]/g, c => RARAS[c]));
// Una letra o dos mal leídas en un apellido largo (Tutierov / Tuterov) no lo cambia de jugador
const dist = (a, b) => { let v = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const w = [i]; for (let k = 1; k <= b.length; k++) w[k] = Math.min(w[k - 1] + 1, v[k] + 1, v[k - 1] + (a[i - 1] !== b[k - 1])); v = w; } return v[b.length]; };
const casi = (a, b) => a === b || (Math.min(a.length, b.length) >= 6 && a[0] === b[0] && dist(a, b) <= 2);
const tok = s => norm(s).split(" ").filter(w => w.length > 2);
export const pideXI = plantel => `Esta imagen es el anuncio oficial de la formación titular de un club. Leé los 11 TITULARES (no los suplentes, que suelen estar aparte y más chicos, ni el técnico).
Emparejá cada uno con este plantel (id: nombre · posición). Si un titular no está en el plantel poné id null. Si dudás entre dos jugadores, poné id null y "duda": true.
${plantel.map(j => `${j.id}: ${j.n} · ${j.pos || "?"}`).join("\n")}
Respondé SOLO este JSON: {"xi":[{"leido":"nombre como figura en la imagen","id":123}]}`;
// Devuelve { tit: [ids], fuera: [nombres sin plantel] } o { mal: "motivo" }
export function validarXI(resp, plantel) {
  const L = resp && Array.isArray(resp.xi) ? resp.xi : null; if (!L) return { mal: "sin lista" };
  if (L.length !== 11) return { mal: `leyó ${L.length} nombres` };
  const P = new Map(plantel.map(j => [String(j.id), j])), tit = [], fuera = [];
  for (const x of L) {
    const leido = String((x && x.leido) || ""), t = tok(leido); if (!norm(leido)) return { mal: "nombre vacío" };
    if (x.duda) return { mal: "duda con " + leido };
    if (x.id == null) { const c = plantel.find(j => tok(j.n).some(w => w.length > 3 && t.some(z => casi(w, z)))); if (c) return { mal: `${leido} podría ser ${c.n}` }; fuera.push(leido); continue; }
    const j = P.get(String(x.id)); if (!j) return { mal: "id inventado para " + leido };
    const a = norm(j.n).split(" "), b = norm(leido).split(" ");
    if (!a.some(w => w.length > 1 && b.some(z => casi(w, z))) && a.join("") !== b.join("")) return { mal: `${leido} no coincide con ${j.n}` };
    if (tit.includes(j.id)) return { mal: j.n + " repetido" };
    tit.push(j.id);
  }
  if (tit.length < 9) return { mal: `solo ${tit.length} en el plantel` };
  if (tit.filter(id => P.get(String(id)).pos === "POR").length > 1) return { mal: "dos arqueros" };
  return { tit, fuera };
}
