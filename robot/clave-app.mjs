// Con qué se presenta la app ante el programa de Cloudflare (/vivo): una huella de la clave de su registro. La app hace la misma cuenta (vivo.js).
// Sin lib.mjs: el workflow del bot no instala dependencias. La clave es la misma que llaveReg()
import "../docs/comun.js"; import "../docs/futbol/logic.js"; import "../docs/futbol/registro.js";
const F = globalThis.FBR, v = (process.env.VAPID_PRIVATE || "").trim(); if (!v) { console.error("Falta VAPID_PRIVATE"); process.exit(1); }
const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("vivo-v1:" + F.b64(await F.hkdf(F.de64(v), "registro-v1"))));
process.stdout.write(Buffer.from(h).toString("hex"));
