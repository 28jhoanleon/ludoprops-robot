// AUDITORÍA de tickets: solo lectura; la salida va cifrada para quien la pide (Q = su clave pública)
import { gistId, leer } from "./lib.mjs"; import { gzipSync } from "node:zlib";
const { FBR } = globalThis, id = await gistId(), O = {};
if (!/^[A-Za-z0-9+/=_-]{80,100}$/.test(process.env.Q || "")) { console.log("falta la clave"); process.exit(1); }
for (const f of ["reg.json", "tkc.json", "atk.json", "avance.json", "seg-cuotas.json", "auditoria.json"]) { try { O[f] = await leer(id, f, true); } catch (e) { O[f] = { error: 1 }; } console.log(f, O[f] && !O[f].error ? "leído" : "no está"); }
const j = JSON.stringify(await FBR.cifrarPara(process.env.Q, new Uint8Array(gzipSync(JSON.stringify(O))))); for (let i = 0; i < j.length; i += 30000) console.log("CIF" + j.slice(i, i + 30000)); console.log("FIN " + j.length);
