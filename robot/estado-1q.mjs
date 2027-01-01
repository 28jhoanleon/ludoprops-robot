// 🔎 A mano: muestra una lectura de prueba, que ya viene cifrada para quien la pidió
import { gistId, leer } from "./lib.mjs"; let x; for (let k = 0; k < 8 && !x; k++) { x = await leer(await gistId(), "lec-ofemyd8mokp.json", true); if (!x) await new Promise(r => setTimeout(r, 8000)); } console.log("» " + JSON.stringify(x));
