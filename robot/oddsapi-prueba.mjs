import { leer, gistId } from "./lib.mjs";
const id=await gistId(),d=await leer(id,"data.json"),c=await leer(id,"cierre.json");
console.log("SND",d.fecha,JSON.stringify(d.g),"dif",(d.dif||[]).length,"filas",d.r.length);
for(const [f,D] of Object.entries(c||{}))console.log("SND",f,Object.values(D).map(x=>x.q+": "+x.P.map(p=>p.n+" "+p.eq+" "+p.l+" "+p.pk).join(" + ")).join(" | ")||"vacio");
