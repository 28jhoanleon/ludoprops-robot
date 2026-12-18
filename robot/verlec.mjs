import { gistId, leer } from "./lib.mjs";
console.log("LEC", JSON.stringify(await leer(await gistId(), "lec-" + (process.env.NOMBRES || "prueba123x") + ".json")));
