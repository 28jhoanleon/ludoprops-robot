// La página a la que lleva el aviso 🚑: el iPhone solo abre la app de Betano cuando el enlace lo toca la persona
var q=new URLSearchParams(location.search),u="https://www.betano.bet.ar/live/";
try{var x=new URL(q.get("u"));if(x.protocol==="https:"&&x.hostname==="www.betano.bet.ar")u=x.href}catch(e){console.debug("enlace",e)}
b.href=u;if(q.get("t"))t.textContent=q.get("t");c.textContent=q.get("c")||"";
