// Manda al celular del dueño un aviso de prueba de la app de fútbol, para ver que el toque abra lo que anuncia (29/12)
import { avisar } from "./lib.mjs";
const T = { arqueros: ["🧤 Prueba: tocame", "Tiene que abrir Arqueros", "arq-exig"] }, x = T[process.env.CUAL] || T.arqueros;
console.log("Prueba:", await avisar(x[0], x[1], x[2], "./futbol/", "futbol"));
