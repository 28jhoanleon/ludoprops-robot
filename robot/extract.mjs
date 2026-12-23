// Se ejecuta DENTRO de la página de LudoProps (page.evaluate). No puede usar nada de afuera.
export async function extraer(o){
const FICHAS=o.FICHAS!=null?o.FICHAS:40,LIMITE=o.LIMITE||400000,MAXLINEAS=o.MAXLINEAS||3000;
const T0=Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),$=id=>document.getElementById(id);
const num=s=>{const m=String(s||"").replace(/−/g,"-").replace(",",".").match(/-?\d+(\.\d+)?/);return m?+m[0]:0};
const tx=(e,max)=>e?String(e.innerText||e.textContent||"").replace(/[ \t ]+/g," ").replace(/\s*\n\s*/g,"\n").trim().slice(0,max||800):"";
const CASA="pts ast reb fg3m fg3a fg2m fg2a fgm fga ftm pa pra pr ra 1q_pts 1q_reb 1q_ast stl blk pf tov".split(" ");
const CR={A:10,B:7,C:3,D:1,E:0,F:0};
const orig=location.hash;
const b=$("tablero-mas");let quieto=0,antes=-1;
const log=m=>console.log("[LP] "+Math.round((Date.now()-T0)/1000)+"s "+m);let vueltas=0;
/* ASC: ordenar por % de últimos de menor a mayor (para encontrar unders) */
if(o.ASC){const pu=()=>{const w=document.querySelector("#tablero tbody tr");const t=w&&w.querySelectorAll("td");return t&&t.length>3?num(t[3].textContent):null};
for(let i=0;i<3&&!(pu()!=null&&pu()<=40);i++){const h=document.querySelector('#tablero th button[data-orden="pct_ult"]');if(!h)break;h.click();await sleep(2000);log("orden "+(i+1)+": primera fila "+pu()+"%")}}
while(b&&!b.hidden&&Date.now()-T0<LIMITE/3&&quieto<6){const n=document.querySelectorAll("#tablero tbody tr").length;if(n>=MAXLINEAS)break;quieto=n==antes?quieto+1:0;antes=n;b.click();await sleep(250);if(++vueltas%20==0)log("cargando filas: "+n)}
log("filas en pantalla: "+document.querySelectorAll("#tablero tbody tr").length);
const hb=document.querySelector('#tablero th button[data-orden="pct_ult"]');
const tri=el=>{for(const x of el.childNodes){if(x.nodeType==3&&x.textContent.trim())return x.textContent.trim().slice(0,3)}return""};
const g=[...document.querySelectorAll("#tira-partidos button[data-pj]")].map(q0=>{const q=q0.querySelectorAll(".tp-eq"),h=q0.querySelector(".tp-hora");if(q.length<2||!h)return null;return[tri(q[0]),tri(q[1]),h.textContent.trim(),q0.getAttribute("data-pj")||""]}).filter(Boolean);
const r=[...document.querySelectorAll("#tablero tbody tr")].map(w=>{
const td=w.querySelectorAll("td");if(td.length<9)return null;
const a=td[0].querySelector("a.tb-jugador"),nm=td[0].querySelector(".tb-nombre b"),ln=td[0].querySelector(".tb-linea");if(!a||!nm||!ln)return null;
const href=a.getAttribute("href")||"",hp=new URLSearchParams(href.replace(/^#/,""));
const c0=td[0].cloneNode(true);c0.querySelectorAll(".tb-alt").forEach(x=>x.remove());const t0=c0.textContent;
const ta=td[0].querySelector(".tb-alt"),tat=ta?ta.textContent:"",ap=ta?new URLSearchParams((ta.getAttribute("data-alt")||"").replace(/^#/,"")):null;
const am=tat.match(/modelo\s*(\d+)/),a3=tat.match(/bet365\s*([\d,.]+)/),aB=ta&&ta.querySelector("b.alto,b.bajo,b.medio");const au=aB?num(aB.textContent):(tat.match(/(\d+)%/)||[])[1];
const tc=c0.querySelector(".tag-casa.betano"),cm=tc?((tc.getAttribute("title")||"").match(/(?:Menos|Under)\s*([\d,.]+)/)||[])[1]:0,cb=t0.match(/Betano\s*([\d,.]+)/),c3=t0.match(/bet365\s*([\d,.]+)/);
const lt=[...ln.childNodes].filter(x=>x.nodeType==3).map(x=>x.textContent).join(" ").replace(/\s+/g," ").trim();
const dt=td[0].querySelector(".tb-nombre .detalle"),ep=dt?dt.textContent.split(","):[""];
const im=td[7].querySelector("img"),mi=im&&(im.getAttribute("src")||"").match(/nba\/(\d{10})\//);
const ls=td[0].querySelector(".lesion"),md=ln.querySelector(".detalle"),d4=td[4].querySelector(".detalle"),d5=td[5].querySelector(".detalle"),cu=td[7].querySelector("b"),dc=ln.querySelector(".tag-decl"),tg=w.querySelector(".tag-b2b");
const mn=md?md.textContent.replace(/^[\s·]+/,"").trim():"";
const sv=td[1].querySelector("svg"),rl=sv&&sv.querySelector("line"),vb=sv?(sv.getAttribute("viewBox")||"0 0 0 28").split(/\s+/).map(Number):[0,0,0,28],H=vb[3]||28,LL=num(hp.get("linea"))||num(lt);
const sc=rl&&LL>0?(H-(+rl.getAttribute("y1")))/LL:0;
const v=sc>0?[...td[1].querySelectorAll("rect")].map(x=>{const h=+x.getAttribute("height");return h<=1.6?0:Math.round(h/sc)}):[];
return{href,n:nm.textContent.trim(),eq:ep[0].trim(),pos:(ep[1]||"").trim(),rv:mi?mi[1]:"",id:hp.get("j")||"",pk:(/cuarto/i.test(lt)&&!/^1q_/.test(hp.get("prop")||"")?"1q_":"")+(hp.get("prop")||""),m:lt.replace(/^Más de\s*[\d,.]+\s*/i,"").trim(),l:num(hp.get("linea"))||num(lt),cb:cb?num(cb[1]):0,...(cm?{cm:num(cm)}:{}),c3:c3?num(c3[1]):0,mod:num(td[2].textContent),u:num(td[3].textContent),t:num(td[4].textContent),tn:d4?num(d4.textContent):0,h2:num(td[5].textContent),h2n:d5?num(d5.textContent):0,dvp:num(td[6].textContent),cr:cu?cu.textContent.trim():"C",ven:num(td[8].textContent),b3:[...td[1].querySelectorAll("rect")].slice(-3).filter(x=>x.classList.contains("supero")).length,b2b:tg&&/ayer/.test(tg.textContent)?1:0,rot:/rotaci/i.test(mn)?1:0,v,al:ap?num(ap.get("linea")):0,au:au?num(au):0,amod:am?+am[1]:0,a3:a3?num(a3[1]):0,les:ls?ls.textContent.trim():"",lt:ls?(ls.getAttribute("title")||"").slice(0,300):"",dt:dc?(dc.getAttribute("title")||"").slice(0,400):"",mn}
}).filter(Boolean);
log("filas leídas: "+r.length);
const cand=r.filter(x=>CASA.includes(x.pk)&&num(x.mn)>=20&&!x.rot).map(x=>({x,s:x.u*.5+x.t*.25+(x.mod||x.u)*.25+(CR[x.cr]||0)*1.5-(x.b2b?6:0)-(x.les?8:0)})).sort((p,q)=>q.s-p.s);
const F={},vis=new Set();
const candList=[];{const vv=new Set();for(const {x} of cand){if(candList.length>=80)break;if(!x.href||vv.has(x.id))continue;vv.add(x.id);candList.push({id:x.id,href:x.href,n:x.n,pk:x.pk})}}
if(FICHAS>0)for(const {x} of cand){
if(Object.keys(F).length>=FICHAS||Date.now()-T0>LIMITE-5000)break;
if(vis.has(x.id)||!x.href)continue;vis.add(x.id);
const prev=tx($("recomendada"),2000);location.hash=x.href;
let ok=0;const t1=Date.now();
while(Date.now()-t1<6000){await sleep(200);const rc=tx($("recomendada"),2000);if(tx($("nombre"),80)===x.n&&rc&&rc!==prev){ok=1;break}}
await sleep(400);
if(tx($("nombre"),80)!==x.n)continue;
if(Object.keys(F).length%10==9)log("fichas: "+(Object.keys(F).length+1));
F[x.id]={pk:x.pk,ok,decl:tx($("decl-cuerpo")||$("declaraciones"),1800),les:tx($("lesion-equipo"),500),reco:tx($("recomendada"),1000),lect:tx($("lat-lectura"),500),ritmo:tx($("lat-ritmo"),300),desc:tx($("lat-descanso"),300),cuotas:tx($("cuotas-casas"),400),minp:tx($("min-valor"),10)};
await sleep(500);
}
if(vis.size)location.hash=orig||"#";
r.forEach(x=>{delete x.href});
return{v:2,titulo:tx($("dia-titulo"),60),un:hb?+((hb.textContent.match(/\d+/)||[10])[0]):10,g,r,f:F,cand:candList};
}

// Box score de un partido: tablas genéricas + texto, para que la web lo lea.
export function leerBox(){
const tx=e=>e?String(e.innerText||e.textContent||"").replace(/[ \t ]+/g," ").replace(/\s*\n\s*/g,"\n").trim():"";
const root=document.getElementById("box")||document.body;
const tablas=[...root.querySelectorAll("table")].map(t=>{const hr=t.tHead?t.tHead.rows[t.tHead.rows.length-1]:t.rows[0];if(!hr)return null;
const h=[...hr.cells].map(c=>tx(c));const els=(t.tBodies.length?[...t.tBodies].flatMap(tb=>[...tb.rows]):[...t.rows]).filter(x=>x!==hr&&x.querySelector("td")&&!x.closest("tfoot")).filter(x=>x.cells.length>3&&!/^(total|titulares|suplentes)/i.test(tx(x.cells[0])));const rows=els.map(x=>[...x.cells].map(c=>tx(c)));const enc=els.map(x=>{const i=x.querySelector(".box-cancha");return i?(i.classList.contains("si")?1:0):null});return{h,rows,enc}}).filter(x=>x&&x.rows.length);
const cb=document.getElementById("box-cabeza"),q=(sel)=>cb?tx(cb.querySelector(sel)):"";const m=cb?{a:q(".pc-visita .pc-tri"),pa:q(".pc-visita .pc-pts"),b:q(".pc-local .pc-tri"),pb:q(".pc-local .pc-pts"),est:q(".pc-estado .vf-marca"),det:q(".pc-estado .detalle")}:null;
return{m,cabeza:tx(cb).slice(0,300),tablas,texto:tablas.length?"":tx(root).slice(0,15000)};
}

// Visita fichas de jugadores en una página recién cargada (tabla chica = página liviana). o = {lista:[{id,href,n,pk}], FICHAS, LIMITE}
export async function fichas(o){
const T0=Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),$=id=>document.getElementById(id);
const tx=(e,max)=>e?String(e.innerText||e.textContent||"").replace(/[ \t ]+/g," ").replace(/\s*\n\s*/g,"\n").trim().slice(0,max||800):"";
const F={},orig=location.hash;
for(const x of o.lista){
if(Object.keys(F).length>=o.FICHAS||Date.now()-T0>o.LIMITE)break;
const prev=tx($("recomendada"),2000);location.hash=x.href;
let ok=0;const t1=Date.now();
while(Date.now()-t1<6000){await sleep(200);const rc=tx($("recomendada"),2000);if(tx($("nombre"),80)===x.n&&rc&&rc!==prev){ok=1;break}}
await sleep(300);
if(tx($("nombre"),80)!==x.n)continue;
F[x.id]={pk:x.pk,ok,decl:tx($("decl-cuerpo")||$("declaraciones"),1800),les:tx($("lesion-equipo"),500),reco:tx($("recomendada"),1000),lect:tx($("lat-lectura"),500),ritmo:tx($("lat-ritmo"),300),desc:tx($("lat-descanso"),300),cuotas:tx($("cuotas-casas"),400),minp:tx($("min-valor"),10)};
if(Object.keys(F).length%10==0)console.log("[LP] fichas: "+Object.keys(F).length);
await sleep(300);
}
location.hash=orig||"#";
return F;
}

// ---- Pestaña "Diferencias": la misma línea en Betano, bet365 y bplay (antes del partido). Devuelve [id, prop, línea, 1 si es "menos", Betano, bet365, bplay, "DAL @ GSW"]
export async function leerDif(){
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),V=()=>[...document.querySelectorAll("#vista-dif tbody tr")];
const pone=(id,v)=>{const e=document.getElementById(id);if(!e)return;e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))};
document.querySelector('button[data-v="dif"]').click();for(let i=0;i<60&&!V().length;i++)await sleep(400);
pone("dif-min","1,05");pone("dif-max","8");await sleep(1800);
const lee=()=>V().map(w=>{const a=w.querySelector("a.dif-jug");if(!a)return null;const h=new URLSearchParams((a.getAttribute("href")||"").replace(/^#/,""));
const q=s=>{const e=w.querySelector(s);if(!e)return 0;const c=e.cloneNode(true);c.querySelectorAll("small").forEach(x=>x.remove());return parseFloat(c.textContent.replace(",","."))||0};
const d=w.querySelector(".detalle"),pj=((d&&d.textContent)||"").match(/([A-Z]{2,3}) @ ([A-Z]{2,3})/);
return[h.get("j")||"",(h.get("per")=="1Q"?"1q_":"")+(h.get("prop")||""),parseFloat(h.get("linea"))||0,h.get("lado")=="menos"||/^\s*menos/i.test(w.children[1].textContent)?1:0,q(".casa-betano"),q(".casa-b365"),q(".casa-bplay"),pj?pj[0]:""]}).filter(x=>x&&x[0]&&x[2]>0);
const M=new Map(),junta=()=>lee().forEach(x=>M.set(x.slice(0,4).join("|")+x[7],x));
const todo=async()=>{let n=-1;for(let i=0;i<60;i++){const b=document.getElementById("dif-mas"),k=V().length;if(!b||b.hidden||b.offsetParent===null||k==n)break;n=k;b.click();await sleep(220)}junta()};
// de a un mercado: la tabla corta en 300 filas
const s=document.getElementById("dif-mercado"),ops=s?[...s.options].map(o=>o.value).filter(Boolean):[""];
for(const o of ops){if(o){const s=document.getElementById("dif-mercado");s.value=o;s.dispatchEvent(new Event("change",{bubbles:true}));await sleep(900)}await todo()}
return[...M.values()]}

// ---- Pestaña "1º cuarto": más y menos, con la cuota de Betano, lo que dice la casa y lo que viene haciendo el jugador
export async function leerCuarto(){
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),V=()=>[...document.querySelectorAll("#vista-cuarto tbody tr")],n=t=>{const m=String(t||"").replace(",",".").match(/-?\d+(\.\d+)?/);return m?+m[0]:0};
document.querySelector('button[data-v="cuarto"]').click();for(let i=0;i<60&&!V().length;i++)await sleep(400);
const c=document.querySelector('#vista-cuarto [data-ctit][aria-pressed="true"]');if(c){c.click();await sleep(1500)}
return V().map(w=>{const b=w.querySelector("[data-cuarto]"),nm=w.querySelector(".tb-nombre b"),dt=w.querySelectorAll(".tb-nombre .detalle"),cs=w.querySelector(".tag-casa"),td=w.children;if(!b||!nm||!cs)return null;
const [pj,id,pk,l,lado]=b.getAttribute("data-cuarto").split("|"),e=((dt[0]&&dt[0].textContent)||"").match(/([A-Z]{2,3})\s*(?:@|vs)\s*([A-Z]{2,3})/),ot=(cs.getAttribute("title")||"").match(/otro lado\s*([\d,]+)/),u10=td[5].textContent.match(/(\d+)\s*\/\s*(\d+)/);
return{id,n:nm.textContent.trim(),eq:e?e[1]:"",rv:e?e[2]:"",pk,l:+l,u:lado=="menos"?1:0,q:n(cs.textContent.replace(/betano/i,"")),qo:ot?n(ot[1]):0,ca:n(td[3].textContent),ac:n(td[4].textContent),u10:u10&&+u10[2]?Math.round(100*u10[1]/u10[2]):0,t:n(td[6].textContent),mn:dt[1]?dt[1].textContent.replace(/^[\s·]+/,"").trim():""}}).filter(x=>x&&x.q>1&&x.l>0)}

// ---- Sure bets: el más en una casa y el menos en otra, con ganancia segura si las dos cuotas siguen ahí. Va después de leerDif (misma pestaña)
export async function leerSure(){
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),n=t=>parseFloat(String(t||"").replace(/−/g,"-").replace("%","").replace(",","."))||0;
if(!document.querySelector("#vista-dif tbody tr")){document.querySelector('button[data-v="dif"]').click();await sleep(4000)}
const m=document.getElementById("dif-mercado");if(m&&m.value){m.value="";m.dispatchEvent(new Event("change",{bubbles:true}));await sleep(500)}
document.querySelector('[data-dtipo="sure"]').click();await sleep(2500);
return[...document.querySelectorAll("#vista-dif table.sure-tabla tbody tr")].map(w=>{const a=w.querySelector("a.dif-jug"),q=w.querySelectorAll(".sure-cuota"),c=w.querySelectorAll(".sure-casa"),r=w.querySelector(".sure-rent"),d=w.querySelector(".detalle");if(!a||q.length<2)return null;
const h=new URLSearchParams((a.getAttribute("href")||"").replace(/^#/,"")),rt=r?r.cloneNode(true):null;if(rt)rt.querySelectorAll("small").forEach(x=>x.remove());const t=(d&&d.textContent)||"",pj=t.match(/([A-Z]{2,3}) @ ([A-Z]{2,3})/);
return{id:h.get("j")||"",n:a.textContent.trim(),pk:h.get("prop")||"",l:parseFloat(h.get("linea"))||0,qa:n(q[0].textContent),ca:c[0].textContent.trim(),qb:n(q[1].textContent),cb:c[1].textContent.trim(),r:rt?n(rt.textContent):0,pj:pj?pj[0]:"",h:(t.match(/\d{1,2}:\d{2}/)||[""])[0]}}).filter(x=>x&&x.r>0)}

// ---- Página de cada partido: lo que "Armar apuesta" recomienda (más y menos) y quiénes suben con las bajas de hoy
export async function leerPartidos(o){
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),T0=Date.now(),n=t=>parseFloat((String(t||"").replace(/−/g,"-").replace(",",".").match(/-?\d+(\.\d+)?/)||[0])[0])||0,$=id=>document.getElementById(id),arm=[],sin=[];
for(const g of o.lista){if(Date.now()-T0>o.LIMITE)break;const [a,b]=[g[0],g[1]];location.hash="g="+g[3];
let t=Date.now();while(Date.now()-t<9000){await sleep(300);const c=$("partido-cabeza");if(c&&c.innerText.includes(a)&&c.innerText.includes(b)&&$("planteles")&&$("planteles").innerText.length>200)break}
await sleep(900);const bt=$("armado-boton");if(!bt)continue;const antes=$("armado-lista")?$("armado-lista").innerHTML:"";bt.click();
t=Date.now();while(Date.now()-t<8000){await sleep(300);const l=$("armado-lista");if(l&&l.querySelector("li")&&l.innerHTML!==antes)break}await sleep(500);
const lee=()=>[...document.querySelectorAll("#armado-lista li")].forEach(w=>{const k=w.querySelector(".al-quien a"),c=w.querySelector(".tag-casa"),p=w.querySelector(".al-puntaje b"),s=w.querySelector(".al-quien .sub");if(!k||!p||!s)return;const h=new URLSearchParams(k.getAttribute("href").replace(/^#/,"")),e=s.textContent.match(/([A-Z]{2,3})\s*(?:@|vs)\s*([A-Z]{2,3})/);if(!e||(e[1]!=a&&e[1]!=b))return;
const x={id:h.get("j")||"",n:k.textContent.trim(),eq:e[1],rv:e[2],pk:h.get("prop")||"",l:n(h.get("linea")),u:h.get("lado")=="menos"?1:0,q:c&&/betano/i.test(c.textContent)?n(c.textContent.replace(/betano/i,"")):0,pr:n(p.textContent)};if(!arm.some(y=>y.id==x.id&&y.pk==x.pk&&y.l==x.l&&y.u==x.u))arm.push(x)});lee();
for(const v of [...document.querySelectorAll("#armado-vista button")].slice(1)){v.click();await sleep(700);lee()}
const ver=$("sin-ver");if(ver&&!document.querySelector("#sin-cuerpo table")){ver.click();await sleep(1500)}
document.querySelectorAll("#sin-cuerpo table").forEach(tb=>{let c=tb,tit="";for(let i=0;i<4&&c&&!tit;i++){let p=c.previousElementSibling;while(p&&!tit){const m=p.textContent.match(/\b([A-Z]{2,3}) sin (.+)/);if(m)tit=m[1]+"|"+m[2].trim();p=p.previousElementSibling}c=c.parentElement}const [eq,fa]=tit.split("|");if(!eq)return;
[...tb.querySelectorAll("tbody tr")].forEach(w=>{const k=w.querySelector("a");if(!k)return;const v=[...w.children].slice(2,9).map(td=>{const b=td.querySelector("b"),d=td.querySelector(".sin-d");return[b?n(b.textContent):0,d?n(d.textContent):0]});if(v.length<6||v[0][0]<15)return;sin.push({id:new URLSearchParams(k.getAttribute("href").replace(/^#/,"")).get("j")||"",n:k.textContent.trim(),eq,fa:(fa||"").slice(0,120),min:v[0],pts:v[2],reb:v[3],ast:v[4],fg3m:v[5]})})})}
return{arm,sin}}
