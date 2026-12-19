import { gistId, leer } from "./lib.mjs";
const a = await leer(await gistId(), "audit.json");
console.log("CAL", JSON.stringify(a.cal), "| dias:", Object.keys(a.dias || a.d || {}).length, "| ts:", a.ts && new Date(a.ts).toISOString(), "| keys:", Object.keys(a).join(","));
