/* Código principal de Props NBA (antes estaba dentro de index.html) */
{
const {TM,COL,GRP,CASA_N,b365,expandir,pkOf,mName,mGrp,casaSet,isCasa,clasificar,startOf,liveFind,liveEstado}=window.LP;
const CFG=window.LP_CONFIG||{};
const ORD={ok:0,dud:1,up:2,no:3},VE={ok:"✅",dud:"🟡",up:"🔥",no:"❌"},VC={ok:"var(--g)",dud:"var(--o)",up:"var(--acc)",no:"var(--r)"},VN={ok:"Jugables",dud:"Dudosas",up:"Riesgosas",no:"Evitar"};
const TID={};Object.keys(TM).forEach(k=>TID[TM[k]]=k);
const $=i=>document.getElementById(i);
const ls=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const lsw=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}; // si no entra, no pasa nada: son copias que se vuelven a bajar
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const rk=p=>[p.n,pkOf(p),p.l].join("|");
const CASA="todas";let REM=ls("remoto",null),LIVE=ls("vivo",null),MAN=ls("pp",[]),MINE=ls("mias",{}),sel=ls("sel",{}),op={},flt="",mf="",gr="g",vf={ok:1,dud:1,up:1,no:0},soloTop=0,rare=0,lim=60,sumOpen=false,AI=null,busy=0,CS={},data=[],AN=[],TT={},GS=[];
/* ---- Tema ---- */
function tema(t){lsw("tema",t);if(t=="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;const b=$("tema");if(b){b.dataset.t=t;b.textContent={auto:"◐",light:"☀︎",dark:"☾"}[t]||"◐";b.title="Tema: "+({auto:"automático",light:"día",dark:"noche"}[t]||"automático")}}
tema(ls("tema","auto"));$("tema").onclick=()=>tema({auto:"light",light:"dark",dark:"auto"}[ls("tema","auto")]||"auto");
/* ---- Datos ---- */
function ficha(p,F){const f=F&&F[p.id];if(!f)return null;const o={decl:f.decl,les:f.les,ritmo:f.ritmo,desc:f.desc,minp:f.minp};if(f.pk==p.pk){o.reco=f.reco;o.lect=f.lect;o.cuotas=f.cuotas}return o}
const key=p=>(p.fecha||"")+"|"+[p.eq||"?",p.rv||"?"].sort().join(" vs ");
function armar(){const base=REM&&REM.r?window.LP.conDif(expandir(REM.r),REM.dif).map(p=>Object.assign({},p,{rv:TM[p.rv]||p.rv,fecha:REM.fecha,un:REM.un,f:ficha(p,REM.f),mx:(REM.mx||{})[p.n],sx:(REM.sx||{})[p.n]})):[];
const usar=base.length&&(!MAN.length||(MAN[0].fecha||"")<=REM.fecha)?base:MAN;
TT={};GS=[];if(usar===base)(REM.g||[]).forEach(g=>{const k=key({fecha:REM.fecha,eq:g[0],rv:g[1]});if(/^\d{1,2}:\d{2}$/.test(g[2]))TT[k]=("0"+g[2]).slice(-5);GS.push({k,a:g[0],b:g[1],hora:g[2],id:g[3]})});
Object.assign(TT,ls("pt",{}));GS.sort((a,b)=>{const x=startOf(REM&&REM.fecha,TT[a.k]),y=startOf(REM&&REM.fecha,TT[b.k]);return(x?+x:9e15)-(y?+y:9e15)});
data=(usar===base?usar:expandir(usar)).map(p=>{const m=MINE[rk(p)]||{};return Object.assign(p,{c:m.c||0,ia:m.ia||null})});CS=casaSet(data);AN=clasificar(data,CASA);
if(!GS.length){const s={};data.forEach(p=>{const k=key(p);if(!s[k]){s[k]=1;GS.push({k,a:p.eq,b:p.rv,hora:TT[k]||""})}})}}
const logo=(t,c)=>'<span class="logo'+(c?" "+c:"")+'" style="--c:'+(COL[t]||"#888")+'"><i>'+esc(t||"?")+'</i>'+(TID[t]?'<img src="https://cdn.nba.com/logos/nba/'+TID[t]+'/global/L/logo.svg" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">':'')+'</span>';
const fmt=f=>{try{return new Date(f+"T12:00:00").toLocaleDateString("es-AR",{weekday:"long",day:"numeric",month:"long"})}catch(e){return f}};
const hace=ts=>{const m=Math.round((Date.now()-ts)/60000);return m<1?"recién":m<60?"hace "+m+" min":"hace "+Math.floor(m/60)+" h "+(m%60)+" min"};
/* 👕 Camiseta del equipo con el número y, debajo, si es titular (lleno = confirmado, con borde = probable) o suplente */
let ROL={};
function eqDe(n){const p=data.find(x=>x.n==n);if(p)return p.eq;const j=(JUG&&JUG.j)||{};return j[n]||(k=>k&&j[k])(Object.keys(j).find(k=>window.LP.sameName(k,n)))||""}
function rolDe(n){if(LIVE&&LIVE.games)for(const g of LIVE.games)for(const t of g.tablas||[]){if(!t.ini)continue;const i=t.rows.findIndex(r=>window.LP.sameName(r[0],n));if(i>=0)return t.ini[i]?"T":"S"}
const m=ROL[n]||"";return/titular confirmado/i.test(m)?"T":/titular/i.test(m)?"P":m&&!/min$/.test(m)?"S":""}
const _num={};
function numDe(n){if(!JUG||!JUG.num)return"";if(_num[n]==null){const k=JUG.num[n]!=null?n:Object.keys(JUG.num).find(k=>window.LP.sameName(k,n));_num[n]=k==null?"":String(JUG.num[k])}return _num[n]}
let ROT=null,ROTt=0,CAMI=null;try{CAMI=JSON.parse(localStorage.getItem("cami")||"null")}catch(e){}let CAMIt=0;const jorHoy=()=>new Date(Date.now()-9*36e5).toISOString().slice(0,10);
function cami(n,eq,c,fecha){eq=eq||eqDe(n);const x=numDe(n),R=rolDe(n),pill=R?'<em class="'+R+'" title="'+({T:"Titular confirmado",P:"Titular probable, sin confirmar",S:"Suplente"})[R]+'">'+(c=="s"?(R=="S"?"S":"T"):R=="S"?"Suplente":"Titular")+'</em>':"";
if(x===""&&!COL[eq])return'<span class="cami '+(c||"")+'">'+logo(eq,c)+pill+'</span>';
const U=window.LP.camisetaDe(CAMI,eq,fecha,jorHoy());
return'<span class="cami '+(c||"")+(U&&window.LP.claraCam(U[0])?" cl":"")+'" style="--c:'+(U?U[0]+";--n:"+(U[1]||COL[eq]||"#16181d"):COL[eq]||"#666")+'"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M10 3h6c.6 5 7.400 5 8 0h6c.2 6.500 1.800 9.800 5.500 11.700V36a2 2 0 0 1-2 2h-27a2 2 0 0 1-2-2V14.700C8.200 12.800 9.800 9.500 10 3Z"/></svg><b>'+esc(x)+'</b>'+pill+'</span>'}
function setMine(p,o){const k=rk(p);MINE[k]=Object.assign(MINE[k]||{},o);lsw("mias",MINE)}
async function gistFile(files,name){const f=files&&files[name];if(!f)return null;let t=f.content;if(f.truncated)t=await (await fetch(f.raw_url,{cache:"no-store"})).text();return JSON.parse(t)}
async function cargar(){if(!CFG.gist){render();$("est").textContent="El robot todavía no corrió. Mientras tanto podés importar a mano.";return}
$("refr").textContent="…";
/* Primero el archivo directo del gist (sin límite de pedidos); si falla, la API de GitHub */
const raw=n=>"https://gist.githubusercontent.com/"+(CFG.user||"28jhoanleon")+"/"+CFG.gist+"/raw/"+n+"?t="+Date.now();
const traer=async n=>{try{const r=await fetch(raw(n),{cache:"no-store"});if(r.ok)return await r.json();if(r.status==404)return null}catch(e){}
const r=await fetch((CFG.api||"https://api.github.com")+"/gists/"+CFG.gist,{cache:"no-store"});if(!r.ok)throw new Error(r.status==403?"límite de GitHub, probá en unos minutos":"error "+r.status);return gistFile((await r.json()).files,n)};
try{const d=await traer("data.json");let l=null;try{l=await traer("live.json")}catch(e){}try{const rr=await traer("rend.json");if(rr){REND=rr;lsw("rend",rr)}}catch(e){}if(!AUD||!AUDt||Date.now()-AUDt>20*60000)try{const au=await traer("audit.json");if(au){AUDt=Date.now();AUD=au;lsw("audit",au);ponerCal()}if(window.TK&&TK.privado){const x=await TK.privado("atk.json");if(x&&x.dias)ATK=x.dias}}catch(e){}if(Date.now()-ROTt>36e5)try{const r=await traer("rot.json");ROTt=Date.now();if(r&&r.j)ROT={med:r.med||{},j:Object.fromEntries(Object.keys(r.j).map(i=>[i,window.LP.rotP(r.j[i].h)]))}}catch(e){}if(!CAMIt||Date.now()-CAMIt>36e5)try{const cm=await traer("camisetas.json");CAMIt=Date.now();if(cm&&cm.d){CAMI={d:cm.d};lsw("cami",CAMI)}}catch(e){}try{if(!JUG||!JUG.num||Date.now()-(JUG.ts||0)>864e5){const j=await traer("jug.json");if(j){JUG=j;lsw("jug",j)}}}catch(e){}
try{const c=await traer("cuotas.json");if(window.LUDO)window.LUDO.sure(c);if(d&&c&&c.fecha==d.fecha&&c.ts>d.ts&&c.dif&&c.dif.length)d.dif=c.dif}catch(e){}try{if(window.LUDO)window.LUDO.manana(await traer("manana.json"))}catch(e){}if(d){REM=d;lsw("remoto",d)}if(l){l.games=(l.games||[]).filter(window.LP.empezo);LIVE=l;lsw("vivo",l)}aplicarRT();render()}catch(e){render();$("est").textContent="No pude traer los datos ("+e.message+"). Muestro lo último guardado."}
$("refr").textContent="↻"}
/* ---- 🧩 Combinadas armadas por la app (💎 sin cuota de la casa entran con cuota ≈) ---- */
const horaDe=(p,f,H)=>{const t=startOf(f||p.fecha,H?H[p.eq]:TT[key(p)]);return t?+t:9e15};
const tIni=k=>{const t=startOf(REM&&REM.fecha,TT[k]);return t?+t:9e15};
/* ---- 🧪 Tus combinadas: la doble, la triple y la de 5 (LP.trio) listas para Betano. El Registro mide las mismas todos los días ---- */
let TRIO=[],TRIOc=null;
/* 🏠 Le digo en qué casa conviene jugar estas patas */
function casaHtml(S){if(S.length<1)return"";const C=window.LP.casasDe(S),N={betano:"Betano",b365:"bet365"},f=x=>x.toFixed(2).replace(".",","),ap=p=>esc(p.n.split(" ").slice(-1)[0]);
const por=k=>C[k].falta.length?"no tiene cuota de "+C[k].falta.map(ap).join(", "):"no deja juntar "+C[k].choque[0].map(ap).join(" y ");
if(C.mejor){const o=C.mejor=="b365"?"betano":"b365";return'<div class="sub" style="margin-top:6px">🏠 '+(C[o].ok?'Betano '+f(C.betano.q)+' · bet365 '+f(C.b365.q)+' → '+(C.mas<.01?'<b>da igual la casa</b>':'<b>jugala en '+N[C.mejor]+'</b> (paga '+Math.max(1,Math.round(C.mas*100))+'% más)'):'<b>Jugala en '+N[C.mejor]+'</b> ('+f(C[C.mejor].q)+'). '+N[o]+' '+por(o)+'.')+'</div>'}
return'<div class="sub" style="margin-top:6px">🏠 Ninguna casa la toma entera: Betano '+por("betano")+'; bet365 '+por("b365")+'.</div>'}
let TRIOd=null,D5o=0,OPo=0;
let DAo=0;
function nuevoCard(){const e=$("nuevo");if(!e)return;const L=window.LP,now=Date.now(),f=x=>x.toFixed(2).replace(".",",");
const vivo=p=>{const t=startOf(p.fecha,TT[key(p)]);return!t||now<+t},V0=data.filter(vivo),MN=window.LUDO&&window.LUDO.man(REM&&REM.fecha),hoyJ=L.artParts(new Date(now-6*36e5)).fecha,MNH=!!MN&&MN.fecha<=hoyJ,MNA=!!MN&&(MNH||(TRIOd?TRIOd=="man":!V0.length)),HM={};if(MNA)(MN.g||[]).forEach(g=>{HM[g[0]]=HM[g[1]]=g[2]});
const V=MNA?MN.r.map(p=>({...p,fecha:MN.fecha})):V0,hora=p=>L.salto(MNA?HM[p.eq]:TT[key(p)]),aj=L.ajusteReal(AUD&&AUD.dias),cha=p=>L.prob(p)*aj;
const nota=k=>{const c=L.trio(V,k);return c.length*10+(c[0]?c[0].L.reduce((a,i)=>a*cha(V[i])*(k=="b365"?V[i].c3:V[i].cb),1):0)},mejor=nota("b365")>nota("betano")?"b365":"betano",CASAn=TRIOc||mejor;
const B3=CASAn=="b365",CN=B3?"bet365":"Betano",qc=p=>B3?p.c3:p.cb;
if(!data.length&&!MN){e.innerHTML="";return}
TRIO=L.trio(V,CASAn).map(c=>({...c,P:c.L.map(i=>V[i])}));TRIO.forEach(c=>{c.q=c.P.reduce((a,p)=>a*qc(p),1);c.pr=c.P.reduce((a,p)=>a*cha(p),1);c.P.sort((a,b)=>horaDe(a,a.fecha,MNA?HM:0)-horaDe(b,b.fecha,MNA?HM:0))});
const M={};Object.values((AUD&&AUD.dias)||{}).forEach(d=>(d.cmb||[]).forEach(c=>{if(!c.k)return;const m=M[c.k]=M[c.k]||{n:0,g:0,una:0,u:0};m.n++;m.g+=c.g;m.u+=c.u;m.una+=c.p.filter(x=>!x.hit).length==1}));
const med=k=>{const m=M[k+(B3?"3":"")];return m?'<div class="sub">Registro: salió <b>'+m.g+' de '+m.n+'</b> · a una '+m.una+' · <b style="color:'+(m.u>=0?"#30d158":"#ff453a")+'">'+(m.u>=0?"+":"−")+f(Math.abs(m.u))+'u</b></div>':''};
const fila=p=>'<div class="cbl">'+cami(p.n,p.eq,"s")+'<span class="in"><b>'+esc(p.n)+' <span class="sub">('+esc(L.corto(p.eq))+')</span></b><span class="sub">'+(hora(p)?''+hora(p)+' · ':'')+(Math.floor(p.l)+1)+'+ '+esc(corta(mName(p).toLowerCase()))+' · '+Math.round(cha(p)*100)+'%</span></span><span class="c">'+f(qc(p))+'</span></div>';
/* Lo mínimo para ir y apostar: qué, dónde, cuánto paga y desde qué hora conviene */
const antes=h=>{const m=/^(\d+):(\d+)$/.exec(h||"");if(!m)return"";const t=(+m[1]*60+ +m[2]+1410)%1440;return("0"+Math.floor(t/60)).slice(-2)+":"+("0"+t%60).slice(-2)};
const cuando=c=>{const p=c.P[0],h=antes(MNA?HM[p.eq]:TT[key(p)]);return MNA&&!MNH?'<div class="cbt">🗓️ Es para mañana: puede cambiar</div>':c.P.every(x=>/confirmado/i.test(x.mn||""))?'<div class="cbt ok">✅ Titulares confirmados, ya podés jugarla</div>':h?'<div class="cbt">⏳ Jugala desde las '+h+' (titulares)</div>':''};
const caja=c=>'<div class="cbx"><div class="cbh"><span><b>'+({d:"✌️ Doble",t:"🎯 Triple",c:"🚀 De 5"})[c.k]+'</b></span><span class="q">'+f(c.q)+'</span></div><div class="cbs"><span>Chance ≈ <b>'+Math.round(c.pr*100)+'%</b></span><span class="sub">$1.000 paga $'+Math.round(c.q*1000).toLocaleString("es-AR")+'</span></div>'+c.P.map(fila).join("")+cuando(c)+
'<a class="btn ir" href="'+(B3?'https://www.bet365.bet.ar/':'https://www.betano.bet.ar/')+'" target="_blank" rel="noopener">Apostar en '+CN+' ↗</a><div class="cbb"><button class="btn s" data-tr="tk" data-k="'+c.k+'">🎟️ Ya la jugué</button><button class="btn s" data-tr="cp" data-k="'+c.k+'">📋 Copiar</button>'+(MNA?'':'<button class="btn s" data-tr="usar" data-k="'+c.k+'">✏️ Editar</button>')+'</div></div>';
const ASG=MNA?[]:L.asegurada(V,(REM||{}).dif).slice(0,3),MA=M.as;TRIO=TRIO.concat(ASG.map((c,i)=>({...c,k:"as"+i})));
const cajaA=(c,i)=>'<div class="cbx"><div class="cbh"><span><b>'+(i?'Otra opción':'La que armaría')+'</b></span><span class="q">≈ '+f(c.q)+'</span></div><div class="cbs"><span>Chance ≈ <b>'+Math.max(1,Math.round(c.pr*100))+'%</b></span><span class="sub">'+esc(L.corto(c.P[0].eq))+' vs '+esc(L.corto(c.P[0].rv))+' · '+hora(c.P[0])+'</span></div>'+c.P.map(p=>'<div class="cbl">'+cami(p.n,p.eq,"s")+'<span class="in"><b>'+esc(p.n)+' <span class="sub">('+esc(L.corto(p.eq))+')</span></b><span class="sub">'+(Math.floor(p.l)+1)+'+ '+esc(corta(L.mName({pk:p.pk,m:""}).toLowerCase()))+' · lo hizo '+p.h+' de '+p.de+'</span></span><span class="c">'+f(p.q)+'</span></div>').join("")+
'<a class="btn ir" href="https://www.bet365.bet.ar/" target="_blank" rel="noopener">Apostar en bet365 ↗</a><div class="cbb"><button class="btn s" data-tr="tk" data-k="as'+i+'">🎟️ Ya la jugué</button><button class="btn s" data-tr="cp" data-k="as'+i+'">📋 Copiar</button></div></div>';
const aseH=MNA?'':'<details class="mas" id="dase"'+(DAo?" open":"")+'><summary>🛡️ Me dieron una apuesta asegurada</summary>'+(ASG.length?'<div class="sub">Como si pierde te devuelven créditos, acá conviene cuota alta. 🧪 En prueba.'+(MA?' Registro: salió '+MA.g+' de '+MA.n+'.':'')+'</div>'+cajaA(ASG[0],0)+(ASG.length>1?'<details class="mas"><summary>Ver '+(ASG.length-1)+' más, de otros partidos</summary>'+ASG.slice(1).map((c,i)=>cajaA(c,i+1)).join("")+'</details>':'')+'<div class="sub">Armala antes de que empiece. La cuota final la pone bet365 al juntarlas: si baja de 12, probá otra. En el entretiempo mirá el cash out.</div>':'<div class="sub">Ahora no hay ninguna que cumpla. Fijate antes de los partidos, con los titulares confirmados.</div>')+'</details>';
const falta=[["d","doble"],["t","triple"],["c","de 5"]].filter(x=>!TRIO.some(c=>c.k==x[0])).map(x=>x[1]),c5=TRIO.find(c=>c.k=="c"),fij=TRIO.filter(c=>c.k!="c"&&!/^as/.test(c.k));
e.innerHTML='<div class="glass card cmb"><div class="hoyt"><b>🎯 Para jugar '+(MNA&&!MNH?"mañana":"hoy")+'</b><span class="bdg '+(B3?"b365":"bet")+'">'+CN+'</span></div>'+fij.map(caja).join("")+
(fij.length?'':'<div class="sub" style="margin-top:8px">'+(MNA&&!MNH?"Para mañana":"Ahora")+' no hay jugadas firmes. Se arman solas cuando cargan las cuotas.</div>')+
(c5?'<details class="mas" id="d5"'+(D5o?" open":"")+'><summary>🚀 De 5 a '+f(c5.q)+' · arriesgada, casi nunca sale</summary>'+caja(c5)+'</details>':'')+aseH+
'<details class="mas" id="opc"'+(OPo?" open":"")+'><summary>⚙️ Cambiar casa o día, y cómo viene saliendo</summary><div class="cbv">'+(MN&&!MNH?'<button class="chip'+(MNA?'':' on')+'" data-td="hoy">Hoy</button><button class="chip'+(MNA?' on':'')+'" data-td="man">Mañana</button><i class="sepv"></i>':'')+'<button class="chip'+(B3?'':' on')+'" data-tc="betano">'+(mejor=="betano"?'👉 ':'')+'Betano</button><button class="chip'+(B3?' on':'')+'" data-tc="b365">'+(mejor=="b365"?'👉 ':'')+'bet365</button></div>'+
TRIO.filter(c=>!/^as/.test(c.k)).map(c=>'<div class="sub" style="margin-top:8px"><b>'+c.nm+'</b>'+(c.rep?' · repite '+c.rep:'')+'</div>'+med(c.k)+casaHtml(c.P)).join("")+
(falta.length?'<div class="sub" style="margin-top:8px">No alcanzan las líneas firmes para la '+falta.join(" ni la ")+'.</div>':'')+
'<div class="sub" style="margin-top:8px">Si '+CN+' cambió una cuota, manda la de ellos.</div></details></div>';
[["d5",v=>D5o=v],["opc",v=>OPo=v],["dase",v=>DAo=v]].forEach(([k,g])=>{const d=$(k);if(d)d.addEventListener("toggle",()=>g(d.open?1:0))});
e.querySelectorAll("[data-td]").forEach(b=>b.onclick=()=>{TRIOd=b.dataset.td;nuevoCard()});
e.querySelectorAll("[data-tc]").forEach(b=>b.onclick=()=>{TRIOc=b.dataset.tc;nuevoCard()});
e.querySelectorAll("[data-tr]").forEach(b=>b.onclick=()=>{const c=TRIO.find(x=>x.k==b.dataset.k);if(!c)return;const a=b.dataset.tr;
if(a=="usar"){sel={};c.P.forEach(p=>{sel[rk(p)]=1});lsw("sel",sel);render();return}
const ase=/^as/.test(c.k),CS=ase?"bet365":CN;if(a=="cp"){const t=c.nm+" · "+CS+" · cuota "+f(c.q)+"\n"+c.P.map(p=>"• "+(hora(p)?hora(p)+" · ":"")+p.n+" ("+L.corto(p.eq)+") — "+(Math.floor(p.l)+1)+"+ "+(ase?L.mName({pk:p.pk,m:""}):mName(p)).toLowerCase()+" · "+f(ase?p.q:qc(p))).join("\n");try{navigator.clipboard.writeText(t).then(()=>{b.textContent="✓ Copiada"},()=>{b.textContent="No se pudo copiar"})}catch(x){b.textContent="No se pudo copiar"}return}
if(window.TK&&window.TK.nuevo){window.TK.nuevo({...(MNA?{fecha:MN.fecha}:{}),casa:CS,...(ase?{aseg:1}:{}),cuota:+c.q.toFixed(2),patas:c.P.map(p=>({n:p.n,pk:ase?p.pk:pkOf(p),l:p.l}))});irTab("tk")}})}
/* ---- ⏱️ 1º cuarto: las ✅ de 1º cuarto y una doble/triple armada ---- */
let Q1o=ls("q1Open",1);
let Q1T=[];
function q1Card(){const e=$("q1c");if(!e)return;const L=window.LP,now=Date.now();
const C=data.map((p,i)=>({p,a:AN[i]})).filter(x=>x.a&&/^1q_/.test(pkOf(x.p))&&(()=>{const t=startOf(x.p.fecha,TT[key(x.p)]);return!t||now<+t})());
const vis=new Set(),OK=C.filter(x=>x.a.k=="ok").sort((a,b)=>L.prob(b.p)-L.prob(a.p)).filter(x=>{if(vis.has(x.p.n))return false;vis.add(x.p.n);return true});
const cerca=C.filter(x=>x.a.k!="ok"&&L.prob(x.p)>=.65&&L.prob(x.p)<.7&&!vis.has(x.p.n)).sort((a,b)=>L.prob(b.p)-L.prob(a.p)).slice(0,4);
const now2=x=>{const g=(REM&&REM.g||[]).find(g=>g[0]==x.eq||g[1]==x.eq),t=g&&startOf(REM.fecha,g[2]);return!t||now<+t},Z=((REM&&REM.q1)||[]).filter(now2).map(x=>({...x,fecha:REM.fecha})),ZI=L.cuarto(Z),f2=x=>x.toFixed(2).replace(".",",");
const lin=x=>(x.u?'Menos de ':'Más de ')+String(x.l).replace(".",",")+' '+esc(corta(L.mName({pk:x.pk,m:""}).toLowerCase()));
const MQ={};Object.values((AUD&&AUD.dias)||{}).forEach(d=>(d.cmb||[]).forEach(c=>{if(!/^q/.test(c.k||""))return;const m=MQ[c.k]=MQ[c.k]||{n:0,g:0};m.n++;m.g+=c.g}));
const HZ={};(REM&&REM.g||[]).forEach(g=>{HZ[g[0]]=HZ[g[1]]=g[2]});const pH=(a,b)=>horaDe(a,REM.fecha,HZ)-horaDe(b,REM.fecha,HZ);
Q1T=L.cuartoCombos(Z).map(c=>({...c,P:c.L.map(i=>Z[i]).sort(pH)}));const ZO=ZI.slice(0,8).sort((a,b)=>pH(Z[a],Z[b]));
const fq=x=>'<div class="cbl">'+cami(x.n,x.eq,"s")+'<span class="in"><b>'+esc(x.n)+' <span class="sub">('+esc(L.corto(x.eq))+')</span></b><span class="sub">'+(HZ[x.eq]?L.salto(HZ[x.eq])+' · ':'')+lin(x)+'</span></span><span class="c">'+f2(x.q)+'</span></div>';
const sueltas=ZI.length?'<details class="mas"><summary>Ver las '+ZO.length+' sueltas con las que se arman</summary><div class="sub">El % de abajo de la cuota es la chance que le calculo. Sirven de a una; no hace falta mirarlas si jugás la doble.</div>'+ZO.map(i=>{const x=Z[i];return'<div class="cbl">'+cami(x.n,x.eq,"s")+'<span class="in"><b>'+esc(x.n)+' <span class="sub">('+esc(L.corto(x.eq))+')</span></b><span class="sub">'+(HZ[x.eq]?L.salto(HZ[x.eq])+' · ':'')+lin(x)+' · lo hace '+x.ac+'%, la casa dice '+x.ca+'%</span></span><span class="c">'+f2(x.q)+'<br><span class="sub">'+Math.round(L.q1Pr(x)*100)+'%</span></span></div>'}).join("")+'</details>':'';
const ludo=ZI.length?Q1T.map(c=>{const q=c.P.reduce((a,x)=>a*x.q,1),pr=c.P.reduce((a,x)=>a*L.q1Pr(x),1),m=MQ[c.k];return'<div class="cbx"><div class="cbh"><span><b>'+(c.k=="qd"?'✌️ Doble':'🎯 Triple')+' de 1º cuarto</b></span><span class="q">'+f2(q)+'</span></div><div class="cbs"><span>Chance de toda ≈ <b>'+Math.round(pr*100)+'%</b></span>'+(m?'<span class="sub">Registro: '+m.g+' de '+m.n+'</span>':'<span class="sub">recién se empieza a medir</span>')+'</div>'+c.P.map(fq).join("")+'<div class="cbb"><button class="btn s" data-q1t="'+c.k+'">🎟️ Guardar ticket</button><a class="btn s" href="https://www.betano.bet.ar/" target="_blank" rel="noopener">Abrir Betano ↗</a></div></div>'}).join(""):'';
if(!C.length&&!ludo){e.innerHTML="";return}
const fila=x=>{const p=x.p;return'<div class="cbl">'+cami(p.n,p.eq,"s")+'<span class="in"><b>'+esc(p.n)+' <span class="sub">('+esc(L.corto(p.eq))+')</span></b><span class="sub">'+(TT[key(p)]?L.salto(TT[key(p)])+' · ':'')+(Math.floor(p.l)+1)+'+ '+esc(mName(p).toLowerCase())+' · últ. '+p.u+'% · temp '+p.t+'%'+(L.cuotaDe(p)?' · '+(p.cb?'Betano ':p.c3?'bet365 ':'')+String(L.cuotaDe(p)).replace(".",","):'')+'</span></span><span class="c">'+Math.round(L.prob(p)*100)+'%</span></div>'};
const aj=L.ajusteReal(AUD&&AUD.dias);
const arma=(k,casa)=>{const Lg=[];OK.forEach(x=>{if(Lg.length<k&&(casa!="b365"||L.b365(x.p).exact)&&Lg.filter(y=>key(y.p)==key(x.p)).length<2&&L.entraBetano(Lg.map(y=>y.p),x.p,casa))Lg.push(x)});if(Lg.length<k)return"";const pr=Lg.reduce((s,x)=>s*L.prob(x.p)*aj,1);return'<div class="sub" style="margin-top:8px"><b>'+(casa=="b365"?"bet365":"Betano")+' · '+(k==2?"Doble":"Triple")+'</b> ('+Math.round(pr*100)+'% de salir · conviene si paga más de <b>'+(1/pr).toFixed(2).replace(".",",")+'</b>): '+Lg.map(x=>esc(x.p.n)+' ('+esc(L.corto(x.p.eq))+') '+(Math.floor(x.p.l)+1)+'+ '+esc(mName(x.p).toLowerCase())).join(" · ")+'</div>'};
e.innerHTML='<details class="glass card cmb"'+(Q1o?" open":"")+'><summary><span>⏱️ 1º cuarto</span><span class="sub">'+(OK.length+ZI.length||'sin')+' líneas</span></summary>'+
(OK.length?OK.slice(0,10).sort((a,b)=>horaDe(a.p)-horaDe(b.p)).map(fila).join(""):(ludo?'<div class="sub" style="margin-top:8px">🧪 En prueba: se mide desde el 22/12, todavía no sé si gana. Si la jugás, poco.</div>':'<div class="sub" style="margin-top:8px">Hoy no hay ninguna de 1º cuarto para jugar.</div>'))+ludo+arma(2,"betano")+arma(3,"betano")+arma(2,"b365")+arma(3,"b365")+
sueltas+(cerca.length?'<div class="sec" style="margin-top:10px">CERCA</div>'+cerca.sort((a,b)=>horaDe(a.p)-horaDe(b.p)).map(fila).join(""):'')+
'<div class="sub" style="margin-top:8px">Chance ya calibrada con lo que salió de verdad. En Betano, el 1º cuarto no se combina con nada del mismo partido; en bet365 sí, pero solo publica 1+, 3+ y 5+ (puntos desde 3+) y sus cuotas no llegan a la app: compará con el "conviene si paga más de".</div></details>';
e.querySelectorAll("[data-q1t]").forEach(b=>b.onclick=()=>{const c=Q1T.find(x=>x.k==b.dataset.q1t);if(c&&window.TK&&window.TK.nuevo){window.TK.nuevo({casa:"Betano",cuota:+c.P.reduce((a,x)=>a*x.q,1).toFixed(2),patas:c.P.map(x=>Object.assign({n:x.n,pk:x.pk,l:x.l},x.u?{u:1}:{}))});irTab("tk")}});
const d=e.querySelector("details");d.addEventListener("toggle",()=>{Q1o=d.open?1:0;lsw("q1Open",Q1o)})}
let JUG=ls("jug",null);let AUD=ls("audit",null),AUDd=ls("audDia","");let ATK={},AUDt=0;function ponerCal(){const C=window.LP.CAL;for(const k in C)delete C[k];Object.assign(C,(AUD&&AUD.cal)||{});window.LP.ajAseg(AUD&&AUD.dias)}ponerCal(); // calibración desde el arranque: si no, la 1ª vista mostraba ✅ sin calibrar

/* ---- 🎟️ Tus apuestas (y ajenas) dentro del Registro ---- */
function tusHtml(sel){const D=ATK;const L=window.LP,$m=x=>(x<0?"−":"")+"$"+Math.round(Math.abs(x)).toLocaleString("es-AR");let h="";
for(const [w,tit] of [["mio","🎟️ TUS APUESTAS"],["aj","👥 TICKETS AJENOS"]]){const T={n:0,g:0,cash:0,ap:0,co:0,sc:0,nq:0,on:0,oc:0,oa:0,og:0},M={};
sel.forEach(f=>{const d=D[f]||{};const t=(d.TK||{})[w];if(t)for(const k in T)T[k]+=t[k]||0;Object.entries((d.TKM||{})[w]||{}).forEach(([k,a])=>{const o=M[k]=M[k]||{n:0,g:0,sp:0,na:0};for(const z in o)o[z]+=a[z]||0})});
if(!T.n)continue;const r=T.co-T.ap;
h+='<div class="sec" style="margin-top:12px">'+tit+'</div><div class="sub">Tickets: <b>'+T.g+'/'+T.n+'</b> salieron'+(T.cash?' · '+T.cash+' con cash out':'')+(T.nq?' · la cuota pedía <b>'+Math.round(T.sc/T.nq*100)+'%</b>, salieron <b>'+Math.round(T.g/T.n*100)+'%</b>':'')+(w=="mio"&&T.ap?' · resultado <b style="color:'+(r>=0?"#30d158":"#ff453a")+'">'+$m(r)+'</b>':'')+'</div>'+(T.on?'<div class="sub">💵 Ofertas de cash out: <b>'+T.on+'</b> · la casa pagaba <b>'+Math.round(T.oc/T.on*100)+'%</b> del premio · la app calculaba <b>'+Math.round(T.oa/T.on*100)+'%</b> · habrían salido <b>'+Math.round(T.og/T.on*100)+'%</b></div>':'')+
'<div class="rg rh" style="grid-template-columns:1.6fr .6fr .8fr .9fr"><span>Patas por mercado</span><span>Jug.</span><span>Salió</span><span>App</span></div>'+
Object.entries(M).sort((a,b)=>b[1].n-a[1].n).map(([k,a])=>'<div class="rg" style="grid-template-columns:1.6fr .6fr .8fr .9fr"><span>'+esc(L.mName({pk:k,m:""}))+'</span><span>'+a.n+'</span><span><b>'+Math.round(a.g/a.n*100)+'%</b></span><span>'+(a.na?Math.round(a.sp/a.na*100)+'%':'—')+'</span></div>').join("")}
return h?h+'<div class="sub" style="margin-top:6px">"App" es lo que la app le daba a esas mismas líneas cuando LudoProps las tenía. Las patas de 1º cuarto y los tickets ajenos o viejos los cierra el robot a la mañana.</div>':''}
/* ---- 📋 Registro: auditoría de todas las líneas (audit.json), como en la app de fútbol ---- */
function registroCard(){const e=$("rend");if(!e)return false;const D=AUD&&AUD.dias?AUD.dias:{},F=Object.keys(D).sort().reverse();if(!F.length)return false;
const L=window.LP;
const dia=AUDd&&D[AUDd]?AUDd:(AUDd=="todo"?"todo":F[0]),sel=dia=="todo"?F:[dia];
const junta=(get)=>{const o={n:0,g:0,sp:0,sc:0,nq:0,sn:0,u:0};sel.forEach(f=>{const a=get(D[f]);if(a)for(const k in o)o[k]+=a[k]||0});return o};
const G=k=>junta(d=>(d.G||{})[k]),mks={};sel.forEach(f=>Object.keys(D[f].M||{}).forEach(k=>mks[k]=1));
const pc=(a,b)=>b?Math.round(a/b*100)+"%":"—",uu=x=>(x>0?"+":x<0?"−":"")+Math.abs(x).toFixed(1)+"u",col=x=>x>0.05?"#30d158":x<-0.05?"#ff453a":"inherit";
const fila=(nm,a,neg)=>{if(!a.n)return"";const sal=a.g/a.n,pro=(a.sc||a.sp)/a.n,nec=a.nq?a.sn/a.nq:null;return'<div class="rg"><span>'+nm+'</span><span>'+a.n+'</span><span style="color:'+(sal>=pro-.02?"#30d158":"#ff453a")+'"><b>'+pc(a.g,a.n)+'</b></span><span>'+Math.round(pro*100)+'%</span><span>'+(nec!=null?Math.round(nec*100)+"%":"—")+'</span><span style="color:'+col(a.u)+'">'+(a.nq?uu(a.u):"—")+'</span></div>'};
const cab='<div class="rg rh"><span></span><span>Jug.</span><span>Salió</span><span>Prom.</span><span>Nec.</span><span>Result.</span></div>';
const ok=G("ok"),top=G("top"),cm=[],cas=[];sel.forEach(f=>(D[f].cmb||[]).forEach(c=>(c.k=="as"?cas:cm).push(Object.assign({f},c))));
const cu=cm.reduce((s,c)=>s+c.u,0),csu=cm.reduce((s,c)=>s+c.su,0);
const nom=f=>{const d=new Date(f+"T12:00:00");return d.toLocaleDateString("es-AR",{weekday:"short",day:"numeric",month:"short"})};
const chips='<div class="cbv">'+F.slice(0,7).map(f=>'<button class="chip'+(f==dia?" on":"")+'" data-ad="'+f+'">'+nom(f)+'</button>').join("")+(F.length>1?'<button class="chip'+(dia=="todo"?" on":"")+'" data-ad="todo">Todo ('+F.length+' días)</button>':'')+'</div>';
const MKo=Object.keys(mks).map(k=>({k,a:junta(d=>(d.M||{})[k])})).filter(x=>x.a.n).sort((a,b)=>b.a.n-a.a.n);
const lst=dia=="todo"?"":(D[dia].L||[]).filter(x=>x.k=="ok"||x.k=="top"||x.k=="n75"||x.k=="q1L"||x.k=="arm").sort((a,b)=>["ok","top","n75","q1L","arm"].indexOf(a.k)-["ok","top","n75","q1L","arm"].indexOf(b.k)).map(x=>'<div class="cbl"><span>'+(x.hit?"✅":"❌")+'</span><span class="in"><b>'+esc(x.n)+' <span class="sub">('+esc(L.corto(x.eq))+')</span>'+(x.k=="top"?" 💎":x.k=="n75"?" 🧪":x.k=="q1L"?" ⏱️":x.k=="arm"?" 🤖":"")+'</b><span class="sub">'+(x.u?'menos de '+String(x.l).replace(".",",")+' ':(Math.floor(x.l)+1)+'+ ')+esc(L.mName({pk:x.pk,m:""}).toLowerCase())+' · prometía '+Math.round(x.pr*100)+'%'+(x.q?' · @'+String(x.q).replace(".",","):"")+'</span></span><span class="c">hizo '+x.v+'</span></div>').join("");
const ash=cas.length?'<details class="mas"><summary>🛡️ Aseguradas que armó la app: '+cas.filter(c=>c.g).length+'/'+cas.length+' · a una pata '+cas.filter(c=>c.p.filter(x=>!x.hit).length==1).length+'</summary>'+cas.slice(0,15).map(c=>'<div class="cbl" style="display:block"><b>'+(c.g?"✅":"❌")+' ≈ '+String(c.q).replace(".",",")+'</b> <span class="sub">'+c.f.slice(8)+'/'+c.f.slice(5,7)+' · prometía '+Math.round(c.pr*100)+'%</span><div class="sub">'+c.p.map(x=>(x.hit?"✓ ":"✗ ")+esc(x.n)+' ('+esc(L.corto(x.eq))+') '+(Math.floor(x.l)+1)+'+ '+esc(L.mName({pk:x.pk,m:""}).toLowerCase())+' ('+x.v+')').join(" · ")+'</div></div>').join("")+'</details>':'';
const cmh=cm.slice(0,dia=="todo"?0:12).map(c=>'<div class="cbl" style="display:block"><b>'+(c.g?"✅":"❌")+' '+esc(c.t)+' @'+String(c.q).replace(".",",")+'</b> <span class="sub">'+c.casa+'</span><div class="sub">'+c.p.map(x=>(x.hit?"✓ ":"✗ ")+esc(x.n)+' ('+esc(L.corto(x.eq))+') '+(x.u?'menos de '+String(x.l).replace(".",",")+' ':(Math.floor(x.l)+1)+'+ ')+esc(L.mName({pk:x.pk,m:""}).toLowerCase())+' ('+x.v+')').join(" · ")+'</div></div>').join("");
const nd=F.length,cal=AUD.cal&&Object.keys(AUD.cal).length;
e.innerHTML='<details class="glass card rnd" open><summary><span>📋 Registro de la app</span><span class="sub">'+(dia=="todo"?"todo":nom(dia))+'</span></summary>'+chips+
'<div class="rk"><span><b style="color:'+col(ok.u)+'">'+(ok.nq?uu(ok.u):"—")+'</b><span class="sub">✅ simples (1u c/u)</span></span><span><b>'+pc(ok.g,ok.n)+'</b><span class="sub">✅ salieron · prometía '+(ok.n?Math.round(ok.sp/ok.n*100):0)+'%</span></span><span><b>'+cm.filter(c=>c.g).length+'/'+cm.length+'</b><span class="sub">combinadas · <span style="color:'+col(cu)+'">'+uu(cu)+'</span></span></span></div>'+
(cm.length?'<div class="sub">🧩 Combinadas: '+cm.filter(c=>c.g).length+'/'+cm.length+' → <b style="color:'+col(cu)+'">'+uu(cu)+'</b> · las mismas patas sueltas: <b style="color:'+col(csu)+'">'+uu(csu)+'</b></div>':'')+
ash+'<div class="sec" style="margin-top:12px">POR TIPO</div>'+cab+fila("🧪 En prueba 75%+",G("n75"))+fila("&nbsp;&nbsp;🔗 combinables",G("n75c"))+fila("&nbsp;&nbsp;☝️ 1º cuarto",G("n75q"))+fila("&nbsp;&nbsp;tiros y faltas (aparte)",G("n75x"))+fila("⏱️ 1º cuarto LudoProps: más",G("q1mas"))+fila("⏱️ 1º cuarto LudoProps: menos",G("q1men"))+fila("🤖 Armar apuesta: más",G("armMas"))+fila("🤖 Armar apuesta: menos",G("armMen"))+(ROT&&ROT.med&&ROT.med.h1?'<div class="sub" style="padding:6px 0">🚑 Avisos de «puede no volver», cuántos no volvieron: '+[["no","confirmado"],["duda","vestuario o duda"],["h5","muy raro"],["h3","raro"],["h1","algo raro"]].filter(k=>ROT.med[k[0]]).map(k=>k[1]+" "+ROT.med[k[0]][0]+" de "+ROT.med[k[0]][1]).join(" · ")+"</div>":"")+fila("🚑 Suben con las bajas",G("sube12"))+fila("🔗 Parejas que se ayudan",G("conex"))+fila("⬇️ Menos si bet365 paga 10%+ el más",G("men365"))+fila("🛡️ Aseguradas: enteras",G("asC"))+fila("&nbsp;&nbsp;pata por pata",G("asP"))+fila("💎 Top",top)+fila("✅ Jugables",ok)+fila("Top 10",G("t10"))+fila("🟡 Dudosas",G("dud"))+fila("⬇️ Unders",G("under"))+fila("⏱️ ✅ de 1º cuarto",G("q1ok"))+fila("🟡 de 1º cuarto",G("dq1"))+fila("⏸ Entretiempo LudoProps: primeras 12",G("medio"))+fila("⏸ Entretiempo: las que pagan 1,25+",G("medio25"))+fila("⚡ Ideas en vivo",G("vivo"))+fila("⚡ Seguras 80%+",G("vivoS"))+fila("⚡ Valor 55-80%",G("vivoV"))+fila("Control: ❌",G("no"))+(["fAlta","fBaja","sube","sinPeor","dvp3","racha5"].some(k=>G(k).n)?'<div class="sec" style="margin-top:12px">FACTORES (todas las líneas con ese rasgo)</div>'+cab+fila("📈 En alza",G("fAlta"))+fila("📉 En baja",G("fBaja"))+fila("🔼 Sube su rol",G("sube"))+fila("🔽 Sin compañero rinde menos",G("sinPeor"))+fila("🎯 Rival top-3 + 60%",G("dvp3"))+fila("🔥 Racha 5+",G("racha5"))+'<div class="sub" style="margin-top:6px">Si una fila sale por encima de lo que prometía, ese factor suma de verdad. "En baja" y "Sin compañero rinde menos" deberían salir abajo: son los que la app frena.</div>':'')+
'<div class="sec" style="margin-top:12px">POR MERCADO (✅ y 🟡)</div>'+cab+MKo.map(x=>fila(esc(L.mName({pk:x.k,m:""})),x.a)).join("")+
'<div class="sub" style="margin-top:8px">"Prometía" es la chance que calculaba la app. "Nec." (necesitaba) es lo que pide la cuota para no perder (Betano o bet365). Verde: salieron tantas o más de las que prometía. Result. = 1u a cada una con cuota.</div>'+
tusHtml(sel)+(lst?'<div class="sec" style="margin-top:12px">✅, 💎 Y 🧪 DEL DÍA</div>'+lst:'')+(cmh?'<div class="sec" style="margin-top:12px">COMBINADAS ARMADAS</div>'+cmh:'')+
'<div class="sub" style="margin-top:10px">⚙️ <b>Calibración automática:</b> '+(cal?'activa en '+Object.keys(AUD.cal).length+' mercados ('+Object.entries(AUD.cal).map(([k,v])=>esc(L.mName({pk:k,m:""}))+' ×'+String(v).replace(".",",")).join(", ")+').':'se activa sola con 10 días de registro (faltan '+Math.max(0,10-nd)+'). Desde ahí, en cada mercado con 60+ jugadas, la app ajusta su probabilidad a lo que sale de verdad.')+' Cada día se mide con la calibración que había hasta el día anterior y con los criterios de hoy.</div></details>';
e.querySelectorAll("[data-ad]").forEach(b=>b.onclick=()=>{AUDd=b.dataset.ad;lsw("audDia",AUDd);registroCard()});return true}
let REND=ls("rend",null);
/* ---- 📈 Rendimiento de la app (rend.json: cómo salieron las ✅/💎 de cada jornada) ---- */
function rendCard(){const e=$("rend");if(!e)return;const D=REND&&REND.dias?REND.dias:{},F=Object.keys(D).sort().reverse();
if(!F.length){e.innerHTML='<details class="glass card rnd"><summary><span>📈 Rendimiento de la app</span><span class="sub">ver</span></summary><div class="sub" style="margin-top:8px">Todavía no hay jornadas registradas. Cada noche, cuando terminan los partidos, el robot anota cómo salieron las ✅ y 💎 y acá vas a ver el acierto real.</div></details>';return}
const all=[];F.forEach(f=>(D[f].p||[]).forEach(x=>{if(x.g!=null)all.push(Object.assign({f},x))}));
const pc=L=>L.length?Math.round(L.filter(x=>x.g).length/L.length*100)+"%":"—",fr=L=>L.filter(x=>x.g).length+"/"+L.length;
const top=all.filter(x=>x.top),ok=all.filter(x=>!x.top),por={};all.forEach(x=>{(por[x.pk]=por[x.pk]||[]).push(x)});
const roi=L=>{const c=L.filter(x=>x.c>1);if(!c.length)return"";const r=c.reduce((a,x)=>a+(x.g?x.c-1:-1),0)/c.length;return'<div class="sub" style="margin-top:2px">Apostando lo mismo a cada una (con cuota): '+(r>=0?"+":"")+Math.round(r*100)+'% de ganancia</div>'};
const N=t=>esc((window.LP.MK[t]||[t])[0]);
e.innerHTML='<details class="glass card rnd"'+(ls("rendOpen",0)?" open":"")+'><summary><span>📈 Rendimiento de la app</span><span class="sub">'+pc(all)+' en '+F.length+(F.length==1?' jornada':' jornadas')+'</span></summary>'+
'<div class="rk"><span><span class="sub">Todas</span><b>'+pc(all)+'</b><span class="sub">'+fr(all)+'</span></span><span><span class="sub">💎 Top</span><b>'+pc(top)+'</b><span class="sub">'+fr(top)+'</span></span><span><span class="sub">✅ resto</span><b>'+pc(ok)+'</b><span class="sub">'+fr(ok)+'</span></span></div>'+roi(all)+
'<div class="sec" style="margin-top:12px"><span>Por mercado</span></div>'+Object.entries(por).sort((a,b)=>b[1].length-a[1].length).map(([k,L])=>'<div class="rm"><span>'+N(k)+'</span><span>'+fr(L)+'</span><span><b>'+pc(L)+'</b></span></div>').join("")+
'<div class="sec" style="margin-top:12px"><span>Por jornada</span></div>'+F.slice(0,30).map(f=>{const L=(D[f].p||[]).filter(x=>x.g!=null),dd=new Date(f+"T12:00:00");
return'<details class="rd2"><summary><span>'+["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"][dd.getDay()]+' '+f.slice(8)+'/'+f.slice(5,7)+'</span><span><b>'+fr(L)+'</b> · '+pc(L)+'</span></summary>'+(D[f].p||[]).map(x=>'<div class="rp">'+(x.g==null?"⊘":x.g?"✅":"❌")+(x.top?" 💎":"")+' '+esc(x.n)+' <span class="sub">('+esc(window.LP.corto(x.eq))+')</span> '+(Math.floor(x.l)+1)+'+ '+N(x.pk).toLowerCase()+' → <b>'+(x.v==null?"no jugó":x.v)+'</b>'+(x.c?' <span class="sub">@'+String(x.c).replace(".",",")+'</span>':'')+'</div>').join("")+'</details>'}).join("")+
'<div class="sub" style="margin-top:8px">Se anota solo cada noche con los box scores finales. Con 2-3 semanas de datos ajustamos el criterio con números reales.</div></details>';
const d=e.querySelector("details.rnd");d.addEventListener("toggle",()=>lsw("rendOpen",d.open?1:0))}
/* ---- Aviso si el robot dejó de correr (por ejemplo, venció el token de cron-job.org) ---- */
function regHtml(){if(!AUD||!AUD.ok)return"";const h=(Date.now()-AUD.ok)/36e5,E=Object.keys(AUD.err||{});return h>40?'<div class="al stale">⚠️ El Registro no se actualiza hace '+Math.floor(h)+' h: los % pueden estar viejos.</div>':E.length?'<div class="al stale">⚠️ El Registro no pudo medir '+E.map(f=>f.slice(8)+"/"+f.slice(5,7)).join(", ")+'. Reintenta solo.</div>':""}
function staleHtml(){if(!REM||!REM.ts)return"";const hs=(Date.now()-REM.ts)/3600000,hh=new Date().getHours();
if(hs<5||hh<11)return"";return'<div class="al stale">⚠️ El robot no lee LudoProps hace '+Math.floor(hs)+' h. Si sigue así, revisá en cron-job.org que "Robot líneas" ande (puede haber vencido el token de GitHub) o tocá 🤖 Pedir datos nuevos.</div>'}
const liveActivo=()=>!!(LIVE&&LIVE.games&&LIVE.games.length&&Date.now()-LIVE.ts<6*3600000);
function proximo(){const n=new Date();let best=null;GS.forEach(g=>{const st=startOf(g.k.split("|")[0],TT[g.k]);if(st&&st>n&&(!best||st<best))best=st});if(!best)return"—";const m=Math.round((best-n)/60000)+10;return m>=60?(m>=180?Math.round(m/60)+" h":Math.floor(m/60)+"h "+(m%60)+"m"):m+" min"}
let TITT="";
function estado(){{const t=REM&&REM.fecha?new Date(REM.fecha+"T12:00:00").toLocaleDateString("es-AR",{weekday:"long",day:"numeric",month:"short"}).replace(".",""):"Sin datos todavía";$("dia").textContent=(TITT||t).charAt(0).toUpperCase()+(TITT||t).slice(1)}
if(REM&&REM.ts){$("est").innerHTML='<span class="l1">'+esc((REM.r||[]).length+" líneas · "+hace(REM.ts)+(liveActivo()&&LIVE.ts?" · vivo "+hace(LIVE.ts):""))+"</span>";$("avis").innerHTML=(REM.prov?'<div class="al" style="color:#ff9f0a">⚠️ LudoProps está caída. '+(REM.prov==2?'Uso las cuotas de bet365 de '+hace(REM.ts)+' y los partidos de cada jugador en ESPN. Falta cómo defiende el rival y el modelo.':'Son las líneas de anoche: revisá cuotas y lesiones.')+'</div>':staleHtml())+regHtml()}
const A=AN.filter((a,i)=>isCasa(data[i],CS,CASA)),n=k=>A.filter(a=>a.k==k).length,vivos=liveActivo()?LIVE.games.length:0;
$("kpis").innerHTML=[["💎",A.filter(a=>a.top).length,"top"],["✅",n("ok"),"jugables"],["🏀",GS.length,"partidos"],[vivos?"🔴":"⏱",vivos||proximo(),vivos?"en vivo":"próximo"]].map(x=>'<div class="kpi'+(x[2]=="en vivo"?' go" data-goto="vivo':'')+'"><b>'+x[0]+' '+esc(x[1])+'</b><span>'+x[2]+'</span></div>').join("");tabsUpd()}
/* ---- Pantalla ---- */
const chip=(a,v,on,h)=>'<button class="chip'+(on?' on':'')+'" data-'+a+'="'+esc(v)+'">'+h+'</button>';
function cdTxt(k){const st=startOf(k.split("|")[0],TT[k]);if(!st)return"";const n=new Date(),cf=new Date(st-1800000),t=m=>{m=Math.abs(m);return(m>=60?Math.floor(m/60)+" h ":"")+(m%60)+" min"};
if(n-st>=6e5)return n-st>3.5*36e5?"terminado":"en juego";
const eq=(k.split("|")[1]||"").split(" vs "),L=data.filter(p=>eq.includes(p.eq)&&p.mn),conf=L.some(p=>/confirmado/i.test(p.mn)),prob=L.some(p=>/probable/i.test(p.mn));
if(conf&&!prob)return"✅ titulares confirmados";
return n>=new Date(st-2700000)?(conf?"🟡 titulares en parte":"⏳ titulares sin confirmar"):"titulares "+cf.toLocaleTimeString("es-AR",{timeZone:"America/Argentina/Buenos_Aires",hour:"2-digit",minute:"2-digit",hour12:false})}
function gamesHtml(){if(!GS.length){$("games").innerHTML="";return}
const lv=liveActivo()?LIVE.games:[];
const eqG=t=>'<span class="ge">'+logo(t,"s")+'<b>'+esc(t)+'</b></span>';
/* estado corto, centrado abajo de cada partido */
const pie=k=>{const st=startOf(k.split("|")[0],TT[k]),t=cdTxt(k);if(!st)return"";if(/^titulares en/.test(t)){const h=new Date(+st-18e5);return"titulares "+h.toLocaleTimeString("es-AR",{timeZone:"America/Argentina/Buenos_Aires",hour:"2-digit",minute:"2-digit",hour12:false})}return t.replace("titulares confirmados","titulares").replace("titulares sin confirmar","sin confirmar")};
$("games").innerHTML='<button class="gm todos'+(!flt?' on':'')+'" data-f=""><b>Todos</b><span class="sub">'+GS.length+' partidos</span></button>'+GS.map(g=>{const L=lv.find(x=>x.id&&x.id==g.id),m=L&&marcador(L),fin=L&&/final/i.test(m.est||L.cabeza||"");
return'<button class="gm'+(flt==g.k?' on':'')+'" data-f="'+esc(g.k)+'">'+eqG(g.a)+'<span class="hr">'+(L?esc(m.pa)+'<i>-</i>'+esc(m.pb):esc(window.LP.salto(TT[g.k]||g.hora)))+'</span>'+eqG(g.b)+'<span class="cd">'+(L?(fin?'Final':'<span class="pill live">● '+esc(String(m.det||"EN VIVO").replace(/º cuarto/,"ºC"))+'</span>'):esc(pie(g.k)))+'</span></button>'}).join("")}
/* 🏠 Todas las líneas de ese jugador y mercado que cotizan Betano y bet365 (pestaña "Diferencias"), con lo que hizo en sus últimos */
function escCasas(p){const pk=pkOf(p),M=((REM&&REM.dif)||[]).filter(x=>x[0]==p.id&&x[1]==pk&&!x[3]&&(x[4]>1||x[5]>1)).sort((a,b)=>a[2]-b[2]);if(!M.length)return"";const menos=l=>{const y=((REM&&REM.dif)||[]).find(z=>z[0]==p.id&&z[1]==pk&&z[3]&&z[2]==l);return y?y[4]:l==p.l&&p.cm>1?p.cm:0},v=p.v||[],f=x=>x>1?x.toFixed(2).replace(".",","):"—",neg=(x,o)=>x>1&&x>o*1.005?"<strong>"+f(x)+" 👈</strong>":f(x);
return'<div class="box"><b>🏠 Cuotas por casa</b>'+M.map(x=>'<div class="sub">'+(Math.floor(x[2])+1)+'+ · Betano '+neg(x[4],x[5])+' · bet365 '+neg(x[5],x[4])+(menos(x[2])?' · menos '+f(menos(x[2])):'')+(v.length>=8?' · lo hizo '+v.filter(z=>z>x[2]).length+' de '+v.length:'')+'</div>').join("")+'</div>'}
function escHtml(p){const E=window.LP.escalones(p);if(!E.length)return"";const T=window.LP.techo(p);
return'<div class="box"><b>📊 Últimos '+p.v.length+' (del más viejo al último)</b>'+p.v.join(" · ")+'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">'+E.map(e=>'<span class="tag" style="'+(e.N==Math.round(p.l+.5)?'border-color:var(--acc)':'')+'">'+e.N+'+ · '+e.u10+'% / '+e.u20+'%</span>').join("")+'</div><div class="sub">% en los últimos 10 / 20. Usalo para el escalón que tenga tu casa.'+(T!=null?' Techo realista: <b>'+T+'+</b> (lo alcanzó en 3 de cada 10).':'')+'</div></div>'}
function fichaHtml(f){if(!f)return"";return[["📰 Declaraciones",f.decl],["📈 Proyección de LudoProps",f.reco],["⚔️ Lectura del cruce",f.lect],["⏩ Ritmo",f.ritmo],["🛌 Descanso",f.desc],["🚑 Lesiones del equipo",f.les],["💰 Cuotas de las casas",f.cuotas]].filter(x=>x[1]).map(x=>'<div class="box"><b>'+x[0]+'</b>'+esc(x[1])+'</div>').join("")+(f.minp?'<div class="sub">Minutos proyectados: '+esc(f.minp)+'</div>':"")}
/* "1º cuarto: rebotes" → "rebotes 1ºC", para que entre en un renglón */
const corta=m=>String(m).replace(/^1º cuarto: (.*)$/i,"$1 1ºC").replace(/tiros libres convertidos/i,"libres convertidos");
let SUBE={};
function row(x){const p=x.p,a=x.a,i=x.i,k=rk(p),lv=liveActivo()&&liveFind(p,LIVE),le=lv?liveEstado(p,lv):null;
return'<div class="row'+(sel[k]?' sel':'')+(op[k]?' open':'')+'" data-i="'+i+'">'+cami(p.n,p.eq)+'<div class="mid"><div class="nm">'+esc(p.n)+' <span class="eqn">'+esc(window.LP.corto(p.eq))+' vs '+esc(window.LP.corto(p.rv))+'</span></div><div class="ln">'+Math.round(p.l+.5)+'+ '+esc(corta(mName(p)))+(p.alt?' <span class="sub">alternativa</span>':'')+
(p.c3?'<span class="tag b365">bet365 '+p.c3+'</span>':'')+(p.cb?'<span class="tag bet">Betano '+p.cb+'</span>':'')+(p.c?'<span class="tag">mi cuota '+p.c+'</span>':'')+(p.cb&&!window.LP.CA[pkOf(p)]?'<span class="tag" title="En Betano va sola en su partido">☝️ sola</span>':'')+(p.les?'<span class="tag" style="color:var(--r)">🚑 '+esc(p.les)+'</span>':'')+(p.f?'<span class="tag">📰</span>':'')+(p.ia?'<span class="tag">🧠</span>':'')+'</div>'+
(()=>{const rv=window.LP.rival(p),am=window.LP.avisoMin(p);return'<div class="sub">Últ. '+(p.un||10)+' <b>'+p.u+'%</b> · Temp '+p.t+'%'+(p.mn&&window.LP.num(p.mn)?' · '+Math.round(window.LP.num(p.mn))+' min':'')+(rv?' · <span style="color:'+(rv.c||"inherit")+'">🛡️'+p.dvp+'º</span>':'')+'</div>'+
(SUBE[k]?'<div class="sub" style="color:var(--g)"><b>📈 Proyecta '+String(SUBE[k].proy).replace('.',',')+'</b> (+'+String(SUBE[k].mas).replace('.',',')+' sin '+esc(SUBE[k].s.fa)+')</div>':'')+(am?'<div class="sub" style="color:#ff9f0a"><b>⚠️ '+esc(am)+'</b></div>':'')})()+(le?'<div class="sub"><b>'+le.e+' En vivo:</b> '+esc(le.t)+'</div>':'')+'</div>'+
'<div class="rt"><div class="vd" style="color:'+VC[a.k]+'">'+(a.top?'💎':VE[a.k])+' '+a.cons+'</div><div class="bar"><i style="width:'+Math.max(4,Math.min(100,a.cons))+'%;background:'+VC[a.k]+'"></i></div><div class="sub">Techo '+a.up+'</div></div>'+
(op[k]?'<div class="ex"><div class="sub">'+(p.cb||p.c3?'Línea publicada por la casa.':'Línea de LudoProps: confirmá la línea en tu casa.')+(p.cr?' · cruce '+esc(p.cr):'')+' · temporada '+p.tn+' partidos'+(p.h2n?' · vs rival '+p.h2+'% en '+p.h2n+' · Ventaja '+(p.ven>0?'+':'')+p.ven:'')+(p.mod?' · Modelo '+p.mod+'%':'')+'</div>'+
'<div class="sub">Probabilidad estimada: <b>'+Math.round(a.pr*100)+'%</b>'+(a.ev!=null?' · con cuota '+(p.c||p.cb||p.c3)+' '+(a.ev>=0?'paga +':'paga ')+Math.round(a.ev*100)+'%':' · cargá tu cuota para ver si paga')+'</div>'+'<div class="sub ok">A favor: '+esc(a.pro.join(", "))+'</div>'+(a.al.length?'<div class="al">En contra: '+esc(a.al.join(" · "))+'</div>':"")+(a.top?'<div class="sub ok">💎 Top: pasa también el criterio súper estricto (70% últimos, modelo 55%).</div>':a.k=="ok"?'<div class="sub">✅ sin 💎: últimos '+p.u+'%'+(p.mod?', modelo '+p.mod+'%':'')+' (el 💎 pide 70% y 55%).</div>':a.no.length?'<div class="sub">Por qué no es ✅: '+esc(a.no.join(" · "))+'</div>':"")+
(()=>{const Q=window.LP.parejas(CONEX,p,data);return Q.length?'<div class="sub">🔗 <b>Se ayudan</b> con: '+Q.map(q=>{const o=data[q.i];return'<b>'+esc(o.n)+'</b> ('+esc(window.LP.corto(o.eq))+') '+lnN(o)+'+ '+esc(mName(o).toLowerCase())+' @'+window.LP.cuotaDe(o)}).join(' · ')+'</div>':''})()+escCasas(p)+escHtml(p)+(p.lt?'<div class="box"><b>🚑 Lesión</b>'+esc(p.lt)+'</div>':"")+(p.dt&&!(p.f&&p.f.decl)?'<div class="box"><b>📰 Declaración</b>'+esc(p.dt)+'</div>':"")+fichaHtml(p.f)+
(p.ia?'<div class="box ia"><b>🧠 Claude: '+esc(p.ia.impacto)+' ('+(p.ia.ajuste>0?'+':'')+p.ia.ajuste+')</b>'+esc(p.ia.resumen)+'</div>':"")+
'<div class="cq"><input data-cq="'+i+'" inputmode="decimal" placeholder="cuota" value="'+(p.c||"")+'"><span class="sub">tu cuota</span></div>'+
'<button class="btn s" data-a="s">'+(sel[k]?'Quitar de la combinada':'➕ Sumar a la combinada')+'</button>'+(AI?'<button class="btn s ai" data-a="ia">🧠 Analizar</button>':'<button class="btn s" data-a="cp">📋 Copiar para Claude</button>')+'</div>':"")+'</div>'}
function visible(){return data.map((p,i)=>({p,i,a:AN[i]})).filter(x=>(!flt||key(x.p)==flt)&&(!mf||mGrp(x.p)==mf)&&vf[x.a.k]&&(!soloTop||x.a.top)&&(rare||isCasa(x.p,CS,CASA)))}
function render(){armar();ROL={};data.forEach(p=>{if(p.mn&&!ROL[p.n])ROL[p.n]=String(p.mn)});SUBE={};try{window.LP.suben(data,(REM||{}).sin).forEach(x=>{SUBE[rk(data[x.i])]=x})}catch(e){}estado();gamesHtml();try{q1Card()}catch(e){console.log(e)}try{nuevoCard()}catch(e){console.log(e)}try{if(window.LUDO)window.LUDO.render({AUD,sel})}catch(e){console.log(e)}try{if(!registroCard())rendCard()}catch(e){console.log(e);try{rendCard()}catch(x){}}
const nr=data.filter(p=>!isCasa(p,CS,CASA)).length,L=visible().sort((x,y)=>(ORD[x.a.k]-ORD[y.a.k])||((y.a.top?1:0)-(x.a.top?1:0))||((y.a.k=="up"?y.a.up:y.a.cons)-(x.a.k=="up"?x.a.up:x.a.cons)));
let h='<div class="chips">'+GRP.map(m=>chip("m",m,mf==m,m||"Todos los mercados")).join("")+'</div>';
h+='<div class="chips">'+chip("top","1",soloTop,"💎 Solo top")+Object.keys(VE).map(v=>chip("v",v,vf[v],VE[v]+" "+VN[v])).join("")+chip("gr","g",gr=="g","Por partido")+chip("gr","m",gr=="m","Por mercado")+(nr?chip("rare","1",rare,"Mercados raros ("+nr+")"):"")+'</div>';
const pend=L.filter(x=>(x.a.k=="ok"||x.a.k=="dud")&&!x.p.ia&&(x.p.dt||x.p.f)).length;
if(AI&&pend)h+='<button class="btn ai" id="iaAll" '+(busy?'disabled':'')+'>🧠 Analizar las mejores con declaración o ficha ('+Math.min(pend,12)+')</button>';

h+='<div class="sub" id="iamsg"></div>';$("fl").innerHTML=h;
const V=L.slice(0,lim),G={},O=[];V.forEach(x=>{const g=gr=="g"?key(x.p):mGrp(x.p);if(!G[g]){G[g]=[];O.push({g,p:x.p})}G[g].push(x)});if(gr=="g")O.sort((a,b)=>tIni(a.g)-tIni(b.g));
$("lst").innerHTML=L.length?O.map(o=>'<div class="gh">'+(gr=="g"?logo(o.p.eq,"s")+'<span>'+esc(window.LP.corto(o.p.eq))+' vs '+esc(window.LP.corto(o.p.rv))+'</span>'+logo(o.p.rv,"s")+'<span class="sub cdg" data-g="'+esc(o.g)+'">'+esc(TT[o.g]?window.LP.salto(TT[o.g])+" · "+cdTxt(o.g):"")+'</span>':esc(o.g))+'</div><div class="rows">'+G[o.g].map(row).join("")+'</div>').join("")+(L.length>lim?'<button class="btn s mas" id="mas">Mostrar más ('+(L.length-lim)+' restantes)</button>':'')+(!AI&&data.length?'<button class="btn s mas" id="cpData">📋 Copiar datos para Claude</button>':''):'<div class="glass card sub">'+(data.length?"Nada con estos filtros.":"Todavía no hay líneas.")+'</div>';
sum();liveCard();if(window.TK)window.TK.render();tabsUpd()}
const selRows=()=>data.filter(p=>sel[rk(p)]).sort((a,b)=>horaDe(a)-horaDe(b));
let avisoOpen=0;document.addEventListener("toggle",e=>{if(e.target.id=="sa")avisoOpen=e.target.open?1:0},true);
function sum(){const S=selRows(),e=$("sum");
e.hidden=!S.length;document.body.classList.toggle("con-sum",!!S.length);if(!S.length){e.innerHTML="";return}
let c=1,m=0;const by={};let ch=1;S.forEach(p=>{const q0=window.LP.cuotaDe(p);ch*=window.LP.prob(p);if(q0>1)c*=q0;else m++;by[key(p)]=(by[key(p)]||0)+1});
const sm=Object.keys(by).filter(g=>by[g]>1).length;
e.innerHTML='<div class="t"><b>Combinada · '+S.length+(S.length==1?' selección':' selecciones')+'</b><span class="q">'+(m<S.length?"@"+c.toFixed(2):"—")+'</span></div><div class="sub">'+(m?m+' sin cuota · ':'')+'Chance de toda ≈ '+(ch<.1?(ch*100).toFixed(1).replace(".",","):Math.round(ch*100))+'%'+(S.length>4?' · ⚠ son muchas':'')+(sm?' · '+sm+' partido(s) con varias patas':'')+'</div>'+(()=>{const L=window.LP,W=S.filter(p=>{const a=L.an(p);return p.u<70||a.k!="ok"||L.VOL[L.pkOf(p)]});
const FL=S.filter(p=>(p.v||[]).length>=8&&p.v.filter(x=>x>p.l).length/p.v.length<.5);const nA=(FL.length?1:0)+(W.length?1:0)+(L.choqueBetano(S).length?1:0)+(S.length>4?1:0);const CX=[];S.forEach((a,i)=>S.slice(i+1).forEach(b=>{const x=L.seAyudan(CONEX,a,b);if(x)CX.push(x)}));return casaHtml(S)+CX.map(x=>'<div class="sub ok">🔗 Se ayudan: el '+x.pc+'% de las asistencias de <b>'+esc(x.p.n)+'</b> van a <b>'+esc(x.r.n)+'</b> ('+esc(L.corto(x.p.eq))+')</div>').join('')+(nA?'<details id="sa"'+(avisoOpen?' open':'')+'><summary class="al">⚠️ '+nA+(nA==1?' aviso':' avisos')+(FL.length?' · pata floja':'')+'</summary>':'')+(FL.length?'<div class="al" style="margin-top:6px">🚨 <b>Pata floja</b> (la hace menos de la mitad de las veces): '+FL.map(p=>'<b>'+esc(p.n)+'</b> ('+esc(L.corto(p.eq))+') '+(Math.floor(p.l)+1)+'+ '+esc(mName(p).toLowerCase())+', '+p.v.filter(x=>x>p.l).length+' de '+p.v.length).join(' · ')+'. Bajale la línea o sacala.</div>':'')+(W.length?'<div class="al" style="margin-top:6px">⚠ Te pueden bajar el ticket: '+W.map(p=>'<b>'+esc(p.n.split(" ").slice(-1)[0])+'</b> '+Math.round(p.l+.5)+'+ '+esc(mName(p).toLowerCase())+' ('+p.u+'%'+(L.VOL[L.pkOf(p)]?', volátil':'')+')').join(' · ')+'</div>':'')+(()=>{const X=L.choqueBetano(S),X3=L.choqueBetano(S,"b365").length;return X.length?'<div class="al" style="margin-top:6px">🔗 En Betano no vas a poder combinar: '+X.map(g=>esc(L.corto(g[0].eq))+' vs '+esc(L.corto(g[0].rv))+' ('+g.filter(p=>!L.CA[pkOf(p)]).map(p=>esc(p.n.split(" ").slice(-1)[0])+' '+esc(mName(p).toLowerCase())).join(", ")+')').join(' · ')+'. Esos mercados van solos en su partido.'+(X3?'':' <b>En bet365 sí se juntan.</b>')+'</div>':''})()+(S.length>4?'<div class="sub" style="margin-top:4px">Con '+S.length+' patas, cada una de más baja mucho la chance: probá dejar solo las más firmes.</div>':'')+(nA?'</details>':'')})()+'<details id="sd"'+(sumOpen?' open':'')+'><summary class="sub">Ver y editar</summary>'+S.map(p=>{const lv=liveActivo()&&liveFind(p,LIVE),le=lv?liveEstado(p,lv):null;return'<div class="lv">'+logo(p.eq,"s")+'<span style="flex:1"><b>'+esc(p.n)+'</b> <span class="sub">('+esc(window.LP.corto(p.eq))+')</span> · '+p.l+'+ '+esc(mName(p))+(le?'<br><span class="sub">'+le.e+' '+esc(le.t)+'</span>':'')+'</span><button class="btn s" data-r="'+esc(rk(p))+'">✕</button></div>'}).join("")+'<button class="btn s" id="cpy">Copiar lista</button>'+(AI?'<button class="btn s ai" id="iaComb">🧠 Revisar combinada</button>':'<button class="btn s" id="cpComb">📋 Copiar para Claude</button>')+'<div class="out" id="combOut"></div></details>'}
function updCd(){document.querySelectorAll(".cdg").forEach(el=>{const g=el.getAttribute("data-g");el.textContent=(el.closest(".gh")&&TT[g]?window.LP.salto(TT[g])+" · ":"")+cdTxt(g)});estado()}
let CONEX=null;fetch("conex.json").then(r=>r.json()).then(c=>{CONEX=c;window.LP.CXN.c=c.c;nuevoCard();if(selRows().length)sum()}).catch(()=>{});
let TAB=ls("tab2","cmb");
function tabsUpd(){document.body.dataset.tab=TAB;const nv=liveActivo()?LIVE.games.filter(g=>!/final/i.test(g.cabeza||"")).length:0,nt=(ls("tickets",[])||[]).filter(t=>t.cash==null&&!t.patas.every(p=>p.res||p.anul)&&!t.patas.some(p=>p.res=="p"&&!p.anul)).length;
document.querySelectorAll("#tabs button").forEach(b=>{const t=b.dataset.tab;b.classList.toggle("on",t==TAB);if(t=="vivo")b.innerHTML='<i>'+(nv?'<span class="rd"></span>':'⏱️')+'</i>Vivo'+(nv?'<span class="n">'+nv+'</span>':'');if(t=="tk")b.innerHTML='<i>🎟️</i>Tickets'+(nt?'<span class="n">'+nt+'</span>':'')})}
function irTab(t){TAB=t;lsw("tab2",t);tabsUpd();window.scrollTo(0,0)}
document.addEventListener("click",e=>{const b=e.target.closest("#tabs button,[data-goto]");if(b)irTab(b.dataset.tab||b.dataset.goto)});
window.APP={ausente:n=>ausente(n),st:()=>({LIVE,data,REM,JUG}),eqDe:n=>eqDe(n),espn:(id,ev,S)=>espnAGame(id,ev,S),hace:t=>hace(t),logo:(t,c)=>logo(t,c),cami:(n,eq,c,f)=>cami(n,eq,c,f),irTab:t=>irTab(t),tabsUpd:()=>tabsUpd(),marcador:g=>marcador(g),hace:t=>hace(t)};
function marcador(g){const m=g.m;if(m&&m.a)return m;const t=String(g.cabeza||"").replace(/\s+/g," ").trim();
const r=t.match(/^([A-Z]{2,3}) .*? (\d+) (En vivo|Final|Finalizado|Entretiempo|Descanso|Previa)\s*(.*?) ([A-Z]{2,3}) .*? (\d+)$/i);
return r?{a:r[1],pa:+r[2],est:r[3],det:r[4],b:r[5],pb:+r[6]}:{a:g.a,b:g.b,pa:"",pb:"",est:"",det:t}}
function lnN(p){return Math.floor(p.l)+1}
function legHtml(p,s){const le=liveEstado(p,s),n=lnN(p),v=s.v==null?0:s.v,fin=/final/i.test(s.gm.cabeza||"");
const temprano=!fin&&le.e!="✅"&&(s.min||0)<12;
const map={"✅":["✅ Cumplida","#30d158"],"❌":["❌ No llegó","#ff453a"],"🟢":["🟢 Va bien","#30d158"],"🟡":["🟡 Justo","#ffd60a"],"🔴":["🔴 Viene atrás","#ff453a"]};
let [st,col]=map[le.e]||["⚪ Sin datos","#8e8e93"];if(temprano&&(le.e=="🔴"||le.e=="🟡"))[st,col]=["⏳ Muy temprano","#8e8e93"];
const max=Math.max(n*1.25,v,le.proj||0),pc=Math.min(100,v/max*100),pp=le.proj!=null?Math.min(100,le.proj/max*100):0,lp=n/max*100;
const falta=Math.max(0,n-v);
let txt=le.e=="✅"?"Ya hizo "+v:le.e=="❌"?"Terminó con "+v:"Faltan <b>"+falta+"</b>"+(s.min?" · "+Math.round(s.min)+" min":"");
if(le.proj!=null&&le.e!="✅"&&le.e!="❌")txt+=" · proyecta "+le.proj.toFixed(1).replace(".",",");
if(s.pf>=4)txt+=" · ⚠ "+s.pf+" faltas";
return'<div class="leg"><div class="lt"><span class="lgn">'+cami(p.n,p.eq,"s")+'<span class="in"><b>'+esc(p.n)+(fin||le.e=="✅"?'':s.enc==1?' <span class="enc si">● en cancha</span>':s.enc===0?' <span class="enc no">● banco</span>':'')+'</b><span class="sub">'+n+'+ '+esc(mName(p).toLowerCase())+'</span></span></span><span class="st" style="color:'+col+'">'+st+'</span></div>'+
(window.TK&&TK.slider?TK.slider(n,v,le.e,String(n-.5).replace(".",",")):'')+'<div class="sub">'+txt+'</div></div>'}
/* ---- Tiempo real: box score oficial de la NBA leído desde el celular ---- */
let RTG={},RTfail=0,RTok=0;
const durMin=x=>{const m=String(x||"").match(/PT(\d+)M([\d.]+)S/);return m?m[1]+":"+("0"+Math.floor(+m[2])).slice(-2):""};
const ESPN_TRI={GS:"GSW",NO:"NOP",NY:"NYK",SA:"SAS",UTAH:"UTA",WSH:"WAS",UTA:"UTA",PHO:"PHX"};const tri=x=>ESPN_TRI[x]||x;
function espnAGame(id,ev,S){const comp=(ev.competitions||[])[0]||{},st=comp.status||ev.status||{},ty=st.type||{};
const away=(comp.competitors||[]).find(c=>c.homeAway=="away")||{},home=(comp.competitors||[]).find(c=>c.homeAway=="home")||{};
const a=tri(away.team&&away.team.abbreviation),b=tri(home.team&&home.team.abbreviation),per=st.period||0,clk=st.displayClock||"";
const est=ty.state=="post"?"Final":ty.name=="STATUS_HALFTIME"?"Entretiempo":ty.state=="in"?"En vivo":"Previa";
const det=est=="Final"?"Final":est=="Entretiempo"?"Entretiempo":per?(per>4?"Prórroga "+(per-4):per+"º cuarto")+(clk?" · "+clk:""):"";
const tablas=((S.boxscore&&S.boxscore.players)||[]).map(t=>{const x=(t.statistics||[])[0]||{},A=(x.athletes||[]).filter(p=>!p.didNotPlay&&p.stats&&p.stats.length);
return{eq:tri(t.team&&t.team.abbreviation),h:["Jugador"].concat(x.labels||[]),rows:A.map(p=>[p.athlete.displayName].concat(p.stats)),enc:A.map(p=>p.active?1:0),...(A.some(p=>p.starter)?{ini:A.map(p=>p.starter?1:0)}:{})}}).filter(t=>t.rows.length);
/* ⏸ Pausa: último evento de la jugada a jugada (tiempo muerto, fin de cuarto) o entretiempo */
const PL=S.plays||[],ul=PL[PL.length-1]||{},ut=((ul.type||{}).text||"")+" "+(ul.text||"");let pausa="";
if(est=="Entretiempo")pausa="⏸ Entretiempo";else if(est=="En vivo"){if(/timeout/i.test(ut))pausa=/official|tv/i.test(ut)?"⏸ Tiempo muerto (TV)":"⏸ Tiempo muerto";
else if(/end of (the )?(\d|1st|2nd|3rd|4th|quarter|period)|end period/i.test(ut)||((clk=="0.0"||clk=="0:00")&&per<4))pausa="⏸ Fin del "+per+"º cuarto";}
return{id,a,b,rt:1,per,pausa,vis:est=="Final"?null:window.LP.vistos(S),ini:+new Date(ev.date||comp.date||0),q1:window.LP.q1De(S),m:{a,pa:String(away.score||0),b,pb:String(home.score||0),est,det},cabeza:a+" "+(away.score||0)+" "+est+" "+det+" "+b+" "+(home.score||0),tablas}}
function aplicarRT(){const ids=Object.keys(RTG).filter(k=>Date.now()-RTG[k].ts<90000);if(!ids.length)return;
if(!LIVE||!LIVE.games)LIVE={ts:Date.now(),games:[]};LIVE=Object.assign({},LIVE,{games:LIVE.games.filter(window.LP.empezo)});
ids.forEach(id=>{const g=RTG[id].g;const i=LIVE.games.findIndex(x=>x.id==id||(x.a==g.a&&x.b==g.b));if(i>=0)LIVE.games[i]=g;else LIVE.games.push(g)});
LIVE.ts=Math.max(...ids.map(id=>RTG[id].ts));LIVE.rt=1}
/* 🚑 Puede no volver: noticias de RotoWire (Bluesky) + tiempo sin jugar contra su descanso normal */
let NOV=[],NOVt=0;
async function cargarNV(){const n=Date.now();if(n-NOVt>4e4){NOVt=n;try{const r=await fetch("https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?limit=60&actor=rotowirenba.bsky.social",{cache:"no-store"});if(r.ok)NOV=((await r.json()).feed||[]).map(x=>{const v=window.LP.novedad(x.post.record.text);return v&&Object.assign(v,{ts:+new Date(x.post.record.createdAt)})}).filter(Boolean).sort((a,b)=>a.ts-b.ts)}catch(e){}}}
const enNV=()=>((LIVE&&LIVE.games)||[]).filter(g=>g.vis&&!/final/i.test((g.m||{}).est||"")).flatMap(g=>window.LP.noVuelve(g.vis,ROT&&ROT.j,NOV,ROT&&ROT.med,g.ini).map(x=>Object.assign(x,{g}))).sort((a,b)=>b.pr-a.pr);
const ausente=n=>enNV().find(x=>window.LP.sameName(x.n,n))||null;
const NVT=[["pts","puntos"],["reb","rebotes"],["ast","asistencias"],["stl","robos"],["blk","tapones"],["tov","pérdidas"],["fg2m","dobles"],["fg3m","triples"]];
function nvHtml(){const R=enNV();if(!R.length)return"";
return'<div class="glass card nvc"><div class="sec"><span>🚑 Pueden no volver <span class="cnt">'+R.length+'</span></span><details class="inf"><summary>ℹ️</summary><div class="sub">Junta noticias al minuto y cuánto hace que no juega. El % es cuántas veces, en casos iguales, el jugador no volvió más. Si Betano todavía tiene abiertos sus «menos», ya están cumplidos mientras no vuelva. Puede volver: siempre poca plata.</div></details></div>'+R.map(x=>{
const m=marcador(x.g),st=pk=>{const s=liveFind({n:x.n,eq:x.eq,pk,l:.5},{games:[x.g]});return s?s.v:null},V=NVT.map(([k,t])=>[k,t,st(k)]).filter(v=>v[2]!=null);
const LN=((LIVE.lin||{})[x.g.id])||{},kn=Object.keys(LN).find(n=>window.LP.sameName(n,x.n)),vis={},M=(kn?LN[kn]:[]).filter(([pk,l])=>{const v=st(pk);return v!=null&&v<l&&!vis[pk+l]&&(vis[pk+l]=1)});
const men=M.length?'<div class="sub"><b>Betano los tenía en el entretiempo:</b> '+M.slice(0,8).map(([pk,l,q])=>'menos de '+String(l).replace(".",",")+' '+esc(mName({pk,l}).toLowerCase())+(q?' ('+q.toFixed(2).replace(".",",")+')':'')).join(' · ')+'</div>':'';
return'<div class="cbl nvf '+(x.pr>=.9?'si':'')+'">'+cami(x.n,x.eq,"s")+'<span class="in"><b>'+esc(x.n)+' <span class="sub">('+esc(window.LP.corto(x.eq))+')</span></b><span class="sub">'+(x.k=="no"?'Confirmado: no vuelve':x.x?'Se fue o está en duda':'Raro que no juegue')+(x.ts?' · '+new Date(x.ts).toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit"}):'')+' · '+esc(m.det||"")+'</span><span class="sub">Hace '+x.af+' min de juego que no aparece'+(x.max?' (su máximo normal: '+x.max+')':'')+'</span><span class="sub">Lleva '+V.map(v=>v[2]+' '+v[1]).join(' · ')+'</span>'+men+'</span><span class="q">'+Math.round(x.pr*100)+'%<span class="sub" style="display:block">no vuelve</span></span></div>'}).join("")+'</div>'}
async function tiempoReal(){if(document.hidden||Date.now()<RTfail||!REM||!REM.g)return;const now=Date.now();
const vivos=(REM.g||[]).filter(g=>{const t=window.LP.startOf(REM.fecha,g[2]);return t&&now>=+t-5*60000&&now<=+t+3.5*3600000});if(!vivos.length)return;
let ok=0;try{const r=await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates="+String(REM.fecha).replace(/-/g,""),{cache:"no-store"});if(!r.ok)throw 0;const sb=await r.json();
await Promise.all((sb.events||[]).map(async ev=>{const comp=(ev.competitions||[])[0]||{},ty=((comp.status||{}).type)||{};if(ty.state=="pre")return;
const C=comp.competitors||[],ab=C.map(c=>tri(c.team&&c.team.abbreviation)),g=vivos.find(x=>ab.includes(x[0])&&ab.includes(x[1]));if(!g)return;
try{const q=await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event="+ev.id,{cache:"no-store"});if(!q.ok)return;const G=espnAGame(g[3]||ev.id,ev,await q.json());if(G.tablas.length){RTG[G.id]={g:G,ts:Date.now()};ok++}}catch(e){}}))}catch(e){}
if(!ok){RTfail=Date.now()+2*60000;RTok=0;return}RTok=1;try{await cargarNV()}catch(e){}aplicarRT();try{liveCard();gamesHtml();if(window.TK)window.TK.render();tabsUpd();estado()}catch(e){}}
setTimeout(()=>cargarNV().then(()=>{try{liveCard()}catch(e){}}),1500);setInterval(tiempoReal,20000);setTimeout(tiempoReal,2500);document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(tiempoReal,500)});
let LSEL=ls("lsel",""),LVJ=false;
function minJugados(m){const d=String(m.det||"");if(/entretiempo/i.test(m.est+d))return 24;const p=+((d.match(/(\d)º cuarto/)||[])[1]||0),po=+((d.match(/Prórroga (\d)/)||[])[1]||0);
let c=12;const mm=d.match(/(\d+):(\d+)/),ss=d.match(/·\s*(\d+(?:\.\d+)?)\s*$/);if(mm)c=+mm[1]+ +mm[2]/60;else if(ss)c=+ss[1]/60;
if(po)return 48+(po-1)*5+(5-Math.min(5,c));if(!p)return 0;return(p-1)*12+(12-Math.min(12,c))}
function paceTxt(m,f){const a=+m.pa||0,b=+m.pb||0;if(f)return"Total final: <b>"+(a+b)+"</b> pts";const t=minJugados(m);if(t<6)return"";
const k=48/t;return"Ritmo: el total va para <b>~"+Math.round((a+b)*k)+"</b> pts <span class=\"sub\">("+esc(m.a)+" ~"+Math.round(a*k)+" · "+esc(m.b)+" ~"+Math.round(b*k)+")</span>"}
function alertas(g,m){const out=[],vis={},t=minJugados(m),d=Math.abs((+m.pa||0)-(+m.pb||0)),lider=(+m.pa||0)>(+m.pb||0)?m.a:m.b;
if(!/final/i.test(m.est||"")){if(t>=30&&d>=18)out.push("🧹 <b>Paliza</b> (+"+d+" "+esc(lider)+"): los titulares pueden descansar el último cuarto. Cuidado con los \"más de\" de titulares; ojo también con suplentes que sumen minutos.");
else if(t>=36&&d<=6)out.push("🔥 <b>Partido parejo</b> en el final: los titulares van a jugar muchos minutos. Bueno para \"más de\" de las estrellas.");}
data.forEach(p=>{if(vis[p.n]||(p.eq!=g.a&&p.eq!=g.b))return;vis[p.n]=1;const s=liveFind(Object.assign({},p,{pk:"pts"}),{games:[g]});if(!s)return;
if(s.pf>=5)out.push("🚨 <b>"+esc(p.n)+"</b> tiene "+s.pf+" faltas: una más y queda afuera.");else if(s.pf>=4&&t<40)out.push("⚠️ <b>"+esc(p.n)+"</b> con "+s.pf+" faltas: puede jugar menos minutos.");});
return out.length?out.map(x=>'<div class="alr">'+x+'</div>').join(""):""}

/* ⏸ Lo que marca LudoProps en el entretiempo: vale ese rato, después las cuotas ya cambiaron */
function medioHtml(g){const x=((LIVE&&LIVE.med)||{})[g.id];if(!x||Date.now()-x.ts>20*60000)return"";
const vis={},R=x.r.filter(y=>y.q>=1.25&&!vis[y.n]&&(vis[y.n]=1)).slice(0,6);if(!R.length)return"";
return'<div class="sec"><span>⏸ Entretiempo LudoProps · Betano</span></div><div class="sub">🧪 En prueba: se mide desde el 23/12. Si jugás alguna, poco. Fijate que la cuota siga igual.</div>'+R.map(y=>'<div class="cbl">'+cami(y.n,y.eq,"s")+'<span class="in"><b>'+esc(y.n)+(y.eq?' <span class="sub">('+esc(window.LP.corto(y.eq))+')</span>':'')+'</b><span class="sub">'+(y.u?"Menos":"Más")+' de '+String(y.l).replace(".",",")+' '+esc(y.mk)+(y.ya?' · '+esc(y.ya):'')+(()=>{if(y.u||!g.vis)return'';const a=g.vis.J.find(a=>window.LP.sameName(a.n,y.n)),af=a?Math.round(g.vis.ahora-a.E[a.E.length-1].t):0;return ausente(y.n)?' · <span style="color:#ff453a">🚑 puede no volver</span>':af>=7?' · <span style="color:var(--am)">⚠ hace '+af+' min que no juega</span>':''})()+'</span></span><span class="q">'+y.q.toFixed(2).replace(".",",")+'<span class="sub" style="display:block">'+Math.round(y.pr)+'%</span></span></div>').join("")}
function liveCard(){const e=$("live");if(!liveActivo()){e.innerHTML='<div class="glass card"><b>⏱ Sin partidos en vivo</b><div class="sub">Cuando empiece uno, acá vas a ver el marcador, las alertas y cómo van tus jugadas.</div></div>';return}
const G=LIVE.games,fin=g=>/final/i.test((marcador(g).est||"")+" "+(g.cabeza||""));
let g=G.find(x=>x.id==LSEL)||G.find(x=>!fin(x))||G[0];
const mine=selRows().length>0,S=mine?selRows():data.filter((p,i)=>AN[i].k=="ok");
const chips='<div class="lgsel">'+G.map(x=>{const m=marcador(x);return'<button class="lgc'+(x===g?' on':'')+'" data-lsel="'+esc(x.id)+'"><span class="r">'+logo(m.a||x.a,"s")+'<b>'+esc(m.pa)+'</b><span class="vs">-</span><b>'+esc(m.pb)+'</b>'+logo(m.b||x.b,"s")+'</span><span class="d"><span class="t">'+esc(window.LP.corto(m.a||x.a))+'</span><span class="e">'+(fin(x)?'Final':x.pausa?'<span class="pausa">'+esc(/Fin del/.test(x.pausa)?x.pausa.replace("Fin del ","Fin ").replace("º cuarto","ºC"):/Entretiempo/.test(x.pausa)?"⏸ Entret.":"⏸ T. muerto")+'</span>':'<i class="rd"></i>'+esc(String(m.det||"").replace(/º cuarto · /,"º C ").replace("Entretiempo","Entret.")))+'</span><span class="t">'+esc(window.LP.corto(m.b||x.b))+'</span></span></button>'}).join("")+'</div>';
const m=marcador(g),f=fin(g);
const ritmo=paceTxt(m,f);
const sb='<div class="sb">'+'<span class="tm">'+logo(m.a||g.a,"s")+'<span class="nm"><b>'+esc(m.a||g.a)+'</b><small>'+esc(window.LP.corto(m.a||g.a))+'</small></span></span><span class="pts">'+m.pa+'</span><span class="mid">'+(f?'<b style="color:var(--mu)">FINAL</b>':'<b>● EN VIVO</b>')+'<br>'+esc(m.det||"")+(g.pausa&&!f?'<br><span class="pausa">'+esc(g.pausa)+'</span>':'')+'</span><span class="pts">'+m.pb+'</span><span class="tm"><span class="nm r"><b>'+esc(m.b||g.b)+'</b><small>'+esc(window.LP.corto(m.b||g.b))+'</small></span>'+logo(m.b||g.b,"s")+'</span></div>';
const mias=S.map(p=>({p,s:liveFind(p,{games:[g]})})).filter(x=>x.s);
const sec=(ic,t,n,body,info)=>'<div class="sec"><span>'+ic+' '+t+(n?' <span class="cnt">'+n+'</span>':'')+'</span>'+(info?'<details class="inf"><summary>ℹ️</summary><div class="sub">'+info+'</div></details>':'')+'</div>'+body;
let h=chips+'<div class="glass card lvc">'+sb+(ritmo?'<div class="pace">'+ritmo+'</div>':'')+'<div class="sub upd">'+(g.rt&&Date.now()-LIVE.ts<90000?'<b style="color:#30d158">⚡ Tiempo real</b> · ESPN · se actualiza cada 20 s':'Datos del robot de '+hace(LIVE.ts)+' · cada ~10 min')+'</div>';
if(!(g.tablas&&g.tablas.length))h+='<div class="sub vacio">No pude leer el box score de este partido todavía.</div>';
else{
 const al=alertas(g,m);
 // Las "Ideas en vivo" prometían 70% y salían 49%: no se muestran hasta que midan bien (el robot las sigue anotando para el Registro)
 h+=f?"":medioHtml(g);
 if(al)h+=sec("⚠️","Alertas",0,al);
 h+='<details class="lvj"'+(LVJ?' open':'')+'><summary class="sec" style="display:flex"><span>✅ '+(mine?'Tu combinada':'Cómo van las ✅ de la app')+' <span class="cnt">'+mias.length+'</span></span><span class="sub">'+(LVJ?'ocultar':'ver')+'</span></summary>'+(mias.length?mias.map(x=>legHtml(x.p,x.s)).join(""):'<div class="sub vacio">'+(mine?'Ninguna pata de tu combinada en este partido.':'Ninguna ✅ en este partido.')+'</div>')+'</details>';
}
h+='</div>'+(window.TK?TK.selHtml():"");
e.innerHTML=nvHtml()+h;
const dj=e.querySelector("details.lvj");if(dj)dj.addEventListener("toggle",()=>{LVJ=dj.open;const t=dj.querySelector("summary .sub");if(t)t.textContent=LVJ?"ocultar":"ver"});
e.querySelectorAll("[data-lsel]").forEach(b=>b.onclick=()=>{LSEL=b.dataset.lsel;lsw("lsel",LSEL);liveCard()});
if(window.TK)TK.bindLive(liveCard)}
/* ---- Claude ---- */
function linea(p,i){const f=p.f||{};return"#"+i+" | "+p.n+" ("+p.eq+" vs "+p.rv+") | Más de "+p.l+" "+mName(p)+(p.c?" @"+p.c:p.cb?" Betano @"+p.cb:"")+" | Últ."+(p.un||10)+" "+p.u+"%, Temp "+p.t+"% ("+p.tn+"), vs rival "+p.h2+"% ("+p.h2n+"), DvP "+p.dvp+"º, Cruce "+p.cr+", Modelo "+(p.mod||"-")+"% | "+(p.mn||"")+(p.b2b?" | B2B":"")+(p.les?" | Lesión: "+p.les+" "+(p.lt||""):"")+(p.dt?"\nDeclaración: "+p.dt:"")+(f.decl?"\nDeclaraciones (ficha): "+f.decl.slice(0,1200):"")+(f.reco?"\nProyección: "+f.reco.slice(0,600):"")+(f.lect?"\nLectura: "+f.lect.slice(0,400):"")+(f.les?"\nLesiones del equipo: "+f.les.slice(0,300):"")+(f.desc?"\nDescanso: "+f.desc:"")+(f.ritmo?"\nRitmo: "+f.ritmo:"")}
const P_UNA="Sos un analista de props de NBA. Para cada jugada (apuesta al MÁS de la línea), leé las declaraciones, lesiones y el contexto y decidí si favorecen, perjudican o no cambian las chances de superar la línea. Usá solo los datos dados, no inventes. Pensá en minutos, rol, quién falta o vuelve, plan de juego y ritmo.\nRespondé SOLO un JSON: [{\"i\":número,\"impacto\":\"favorable\"|\"neutral\"|\"desfavorable\",\"ajuste\":entero entre -15 y 15,\"resumen\":\"máximo 220 caracteres en español rioplatense\"}]\n\n";
const P_COMB="Sos un analista de props de NBA. Revisá esta combinada (todas al MÁS). En 4 a 6 viñetas cortas, en español rioplatense: la pata más débil y por qué, correlaciones entre patas del mismo partido, riesgos de minutos o lesiones según las declaraciones, y si sacarías alguna. Usá solo estos datos, sin prometer resultados.\n\n";
function copiar(t,b){try{navigator.clipboard.writeText(t).then(()=>{if(b)b.textContent="Copiado ✓ (pegalo en Claude)"},()=>{if(b)b.textContent="No se pudo copiar"})}catch(x){if(b)b.textContent="No se pudo copiar"}}
function aiErr(e,el){const c=e&&e.code;if(c=="not_granted"){AI=null;render()}else if(el)el.textContent=c=="rate_limited"?"Demasiados pedidos: esperá un minuto.":"No se pudo analizar: "+((e&&e.message)||"error")}
async function analizar(idx){if(!AI||busy||!idx.length)return;busy=1;const msg=$("iamsg");if(msg)msg.textContent="🧠 Analizando "+idx.length+"…";
try{const r=await AI(P_UNA+idx.map(i=>linea(data[i],i)).join("\n\n"),{modelTier:"default"});const t=r.text||"",a=t.indexOf("["),b=t.lastIndexOf("]");const arr=JSON.parse(t.slice(a,b+1));
arr.forEach(o=>{const p=data[o.i];if(p&&idx.indexOf(+o.i)>=0)setMine(p,{ia:{impacto:String(o.impacto||"neutral"),ajuste:Math.max(-15,Math.min(15,parseInt(o.ajuste)||0)),resumen:String(o.resumen||"").slice(0,300)}})});busy=0;render()}catch(e){busy=0;render();aiErr(e,$("iamsg"))}}
/* ---- Importar a mano ---- */
function imp(raw){const m=$("impmsg");let j;raw=String(raw||"").trim();if(raw.indexOf("ERROR")==0){m.textContent="El atajo dio un error: "+raw.slice(0,160);return}
try{j=JSON.parse(raw)}catch(e){m.textContent="El texto está incompleto o no es del atajo.";return}
if(j.v==9){m.textContent="El en vivo ahora lo trae el robot solo.";return}
const fe=$("fe").value,F=j.f||{},out=[];const pt=ls("pt",{});(j.g||[]).forEach(g=>{if(/^\d{1,2}:\d{2}$/.test(g[2]))pt[fe+"|"+[g[0],g[1]].sort().join(" vs ")]=("0"+g[2]).slice(-5)});lsw("pt",pt);
(j.r||[]).forEach(r=>{if(Array.isArray(r))return;const p=Object.assign({},r);p.rv=TM[r.rv]||r.rv||"";p.f=ficha(r,F);p.fecha=fe;p.un=j.un||10;out.push(p)});
MAN=out;lsw("pp",MAN);render();m.textContent=out.length+" líneas importadas."}
/* ---- Eventos ---- */
const d0=new Date();$("fe").value=d0.getFullYear()+"-"+("0"+(d0.getMonth()+1)).slice(-2)+"-"+("0"+d0.getDate()).slice(-2);
$("refr").onclick=async()=>{const t=REM&&REM.ts;await cargar();const m=$("robotBox");m.innerHTML='<div class="sub">'+(REM&&REM.ts&&REM.ts!==t?"✅ Llegaron datos nuevos.":"Ya tenés lo último del robot ("+(REM&&REM.ts?hace(REM.ts):"sin datos")+"). Próxima lectura automática: "+proxRobot()+". Si querés datos ya, tocá 🤖 Pedir datos nuevos.")+'</div>'};
function proxRobot(){const n=new Date();for(const h of [10,12,14,16,18,20,22]){const d=new Date(n);d.setHours(h,7,0,0);if(d>n)return("0"+h).slice(-2)+":07"}return"mañana 10:07"}
async function pedirRobot(){const box=$("robotBox"),tok=ls("ghTok","");
if(!tok){box.innerHTML='<div class="sub">Pegá el token del reloj (el mismo que usaste en cron-job.org, empieza con <b>github_pat_</b>). Queda guardado solo en este celular.</div><input type="password" id="tokIn" placeholder="github_pat_…" autocomplete="off"><button class="btn s" id="tokOk">Guardar y pedir</button>';
$("tokOk").onclick=()=>{const v=$("tokIn").value.trim();if(!/^(github_pat_|ghp_)/.test(v)){box.querySelector(".sub").textContent="Eso no parece un token de GitHub (empieza con github_pat_).";return}lsw("ghTok",v);pedirRobot()};return}
const ult=ls("robotPedido",0);if(Date.now()-ult<5*60000){box.innerHTML='<div class="sub">🤖 Ya lo pediste hace menos de 5 minutos: el robot está trabajando.</div>';return}
box.innerHTML='<div class="sub">🤖 Pidiendo al robot…</div>';
try{const r=await fetch("https://api.github.com/repos/"+(CFG.user||"28jhoanleon")+"/ludoprops-robot/actions/workflows/lineas.yml/dispatches",{method:"POST",headers:{Authorization:"Bearer "+tok,Accept:"application/vnd.github+json"},body:JSON.stringify({ref:"main"})});
if(r.status==401||r.status==403||r.status==404){lsw("ghTok","");box.innerHTML='<div class="al">GitHub rechazó el token (no existe, venció o le falta el permiso Actions: Read and write). Tocá 🤖 de nuevo y pegalo otra vez.</div>';return}
if(!r.ok)throw new Error("error "+r.status);
lsw("robotPedido",Date.now());const t0=REM&&REM.ts||0,ini=Date.now();
box.innerHTML='<div class="sub">🤖 El robot está leyendo LudoProps: tarda unos 4 minutos. Podés seguir usando la app, se actualiza sola.</div>';
const tick=setInterval(async()=>{await cargar();if(REM&&REM.ts>t0){clearInterval(tick);box.innerHTML='<div class="sub">✅ Datos nuevos de LudoProps ('+hace(REM.ts)+').</div>'}else if(Date.now()-ini>10*60000){clearInterval(tick);box.innerHTML='<div class="sub">El robot tardó más de lo normal. Probá ↻ Actualizar en unos minutos.</div>'}},30000)}
catch(e){box.innerHTML='<div class="al">No pude pedirle al robot: '+esc(e.message)+'</div>'}}
$("robotBtn").onclick=pedirRobot;
$("impb").onclick=()=>{imp($("imp").value);$("imp").value=""};
$("imp").addEventListener("input",function(){const v=this.value.trim();if((v.charAt(0)=="{"&&v.charAt(v.length-1)=="}")||v.indexOf("ERROR")==0){imp(v);this.value=""}});
$("impc").onclick=()=>{MAN=[];lsw("pp",[]);render();$("impmsg").textContent="Listo."};
$("games").onclick=e=>{const b=e.target.closest("button");if(!b)return;flt=b.dataset.f||"";lim=60;render()};
$("fl").onclick=e=>{const b=e.target.closest("button");if(!b)return;
if(b.id=="iaAll"){analizar(visible().filter(x=>(x.a.k=="ok"||x.a.k=="dud")&&!x.p.ia&&(x.p.dt||x.p.f)).sort((x,y)=>y.a.cons-x.a.cons).slice(0,12).map(x=>x.i));return}
if(b.id=="cpData"){const F={};const r=data.map(p=>{const o=Object.assign({},p);delete o.f;delete o.ia;delete o.c;o.rv=TID[p.rv]||p.rv;if(p.f&&p.id)F[p.id]=Object.assign({pk:p.pk},p.f);return o});copiar(JSON.stringify({v:2,un:data[0]&&data[0].un||10,g:(REM&&REM.g)||[],r,f:F}),b);return}
const d=b.dataset;if("m" in d)mf=d.m;else if("v" in d)vf[d.v]=vf[d.v]?0:1;else if("gr" in d)gr=d.gr;else if("rare" in d)rare=rare?0:1;else if("top" in d)soloTop=soloTop?0:1;lim=60;render()};
$("lst").onclick=e=>{if(e.target.closest("input"))return;if(e.target.id=="mas"){lim+=60;render();return}
const b=e.target.closest("button"),r=e.target.closest(".row");if(!r)return;const i=+r.dataset.i,p=data[i];if(!p)return;const k=rk(p);
if(b&&b.dataset.a){const a=b.dataset.a;if(a=="s"){sel[k]=sel[k]?0:1;lsw("sel",sel);render()}else if(a=="ia"){setMine(p,{ia:null});analizar([i])}else if(a=="cp")copiar(P_UNA+linea(p,i),b);return}
op[k]=!op[k];render()};
$("lst").addEventListener("change",e=>{const q=e.target.getAttribute("data-cq");if(q!==null&&data[q]){const v=parseFloat(String(e.target.value).replace(",","."));setMine(data[q],{c:v>1?v:0});render()}});
$("sum").addEventListener("toggle",e=>{sumOpen=e.target.open},true);
$("sum").onclick=e=>{const b=e.target.closest("button");if(!b)return;const S=selRows();
if(b.dataset.r!==undefined){sel[b.dataset.r]=0;lsw("sel",sel);render()}
else if(b.id=="cpy")copiar(S.map(p=>p.n+" - Más de "+p.l+" "+mName(p)+" ("+p.eq+" vs "+p.rv+")"+(p.c?" @"+p.c:"")).join("\n"),b);
else if(b.id=="cpComb")copiar(P_COMB+S.map(p=>linea(p,data.indexOf(p))).join("\n\n"),b);
else if(b.id=="iaComb"&&AI&&!busy){busy=1;const o=$("combOut");o.textContent="🧠 Pensando…";AI(P_COMB+S.map(p=>linea(p,data.indexOf(p))).join("\n\n"),{modelTier:"default",onText:x=>{o.textContent=x.text}}).then(r=>{o.textContent=r.text;busy=0}).catch(x=>{busy=0;aiErr(x,o)})}};
document.addEventListener("visibilitychange",()=>{if(!document.hidden)cargar()});
setInterval(()=>{if(!document.hidden)cargar()},180000);setInterval(updCd,30000);
render();cargar();
if(window.claude&&window.claude.use)window.claude.use("sample").then(s=>{if(s){AI=s;render()}}).catch(()=>{});
}
/* 🔄 Al volver a la app, si hay una versión nueva se recarga sola (una vez por versión, y nunca mientras estás cargando algo) */
async function nuevaVer(){try{const mia=((document.querySelector('script[src*="app.js?v="]')||{}).src||"").split("v=")[1],a=document.activeElement;
if(!mia||document.querySelector("#tkSave,#cashIn")||document.body.classList.contains("con-sum")||(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)))return;
const h=await (await fetch("./?t="+Date.now(),{cache:"no-store"})).text(),v=(h.match(/app\.js\?v=(\w+)/)||[])[1];if(!v||v<=mia||sessionStorage.getItem("ver")==v)return;sessionStorage.setItem("ver",v);location.replace("./?v="+v)}catch(e){}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)nuevaVer()});setTimeout(nuevaVer,4000);
