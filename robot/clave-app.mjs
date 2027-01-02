// Con qué se presenta la app ante el programa de Cloudflare (/vivo): una huella de la clave de su registro. La app hace la misma cuenta (VIVO.clave)
import { llaveReg } from "./lib.mjs";
const k = Buffer.from(await llaveReg()).toString("base64"), h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("vivo-v1:" + k));
process.stdout.write(Buffer.from(h).toString("hex"));
