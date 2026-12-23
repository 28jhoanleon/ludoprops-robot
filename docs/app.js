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
function tema(t){lsw("tema",t);if(t=="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;document.querySelectorAll("#tema button").forEach(b=>b.classList.toggle("on",b.dataset.t==t))}
tema(ls("tema","auto"));$("tema").onclick=e=>{const b=e.target.closest("button");if(b)tema(b.dataset.t)};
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
function setMine(p,o){const k=rk(p);MINE[k]=Object.assign(MINE[k]||{},o);lsw("mias",MINE)}
async function gistFile(files,name){const f=files&&files[name];if(!f)return null;let t=f.content;if(f.truncated)t=await (await fetch(f.raw_url,{cache:"no-store"})).text();return JSON.parse(t)}
async function cargar(){if(!CFG.gist){render();$("est").textContent="El robot todavía no corrió. Mientras tanto podés importar a mano.";return}
$("refr").textContent="↻ …";
/* Primero el archivo directo del gist (sin límite de pedidos); si falla, la API de GitHub */
const raw=n=>"https://gist.githubusercontent.com/"+(CFG.user||"28jhoanleon")+"/"+CFG.gist+"/raw/"+n+"?t="+Date.now();
const traer=async n=>{try{const r=await fetch(raw(n),{cache:"no-store"});if(r.ok)return await r.json();if(r.status==404)return null}catch(e){}
const r=await fetch((CFG.api||"https://api.github.com")+"/gists/"+CFG.gist,{cache:"no-store"});if(!r.ok)throw new Error(r.status==403?"límite de GitHub, probá en unos minutos":"error "+r.status);return gistFile((await r.json()).files,n)};
try{const d=await traer("data.json");let l=null;try{l=await traer("live.json")}catch(e){}try{const rr=await traer("rend.json");if(rr){REND=rr;lsw("rend",rr)}}catch(e){}if(!AUD||!AUDt||Date.now()-AUDt>20*60000)try{const au=await traer("audit.json");if(au){AUDt=Date.now();AUD=au;lsw("audit",au);ponerCal()}if(window.TK&&TK.privado){const x=await TK.privado("atk.json");if(x&&x.dias)ATK=x.dias}}catch(e){}try{if(!JUG||Date.now()-(JUG.ts||0)>864e5){const j=await traer("jug.json");if(j){JUG=j;lsw("jug",j)}}}catch(e){}
try{const c=await traer("cuotas.json");if(window.LUDO)window.LUDO.sure(c);if(d&&c&&c.fecha==d.fecha&&c.ts>d.ts&&c.dif&&c.dif.length)d.dif=c.dif}catch(e){}try{if(window.LUDO)window.LUDO.manana(await traer("manana.json"))}catch(e){}if(d){REM=d;lsw("remoto",d)}if(l){LIVE=l;lsw("vivo",l)}aplicarRT();render()}catch(e){render();$("est").textContent="No pude traer los datos ("+e.message+"). Muestro lo último guardado."}
$("refr").textContent="↻ Actualizar"}
/* ---- 🧩 Combinadas armadas por la app (💎 sin cuota de la casa entran con cuota ≈) ---- */
let CMB=[],CMBo=ls("cmbOpen",1);
const tIni=k=>{const t=startOf(REM&&REM.fecha,TT[k]);return t?+t:9e15};
function armaCombo(C,max,porPartido,casa){C=C.slice().sort((a,b)=>b.pr-a.pr||b.ev-a.ev);const out=[],jug=new Set(),pj={};
for(const x of C){if(out.length>=max)break;const k=key(x.p);if(jug.has(x.p.n)||(pj[k]||0)>=(porPartido||2)||!window.LP.entraBetano(out.map(y=>y.p),x.p,casa))continue;jug.add(x.p.n);pj[k]=(pj[k]||0)+1;out.push(x)}return out}
const LARGOS=[["s","🛡️ Doble",2],["m","⚖️ Triple",3],["t","🚀 Techo",5]];let CMBS=ls("cmbLargo",{}),CMBV=ls("cmbVista","tipo");
let CMBC=ls("cmbCasa","auto");
function combosCard(){const e=$("combos");if(!e)return;const now=Date.now(),L=window.LP;
const vivo=p=>{const t=startOf(p.fecha,TT[key(p)]);return!t||now<+t};
const cuenta=(f,w)=>data.reduce((a,p,i)=>a+(AN[i]&&AN[i].k=="ok"&&(f(p)>1.05||AN[i].top)&&!/^1q_/.test(pkOf(p))&&vivo(p)?(w&&AN[i].top?3:1):0),0);
const nB=cuenta(p=>p.cb),n3=cuenta(p=>p.c3),casa=CMBC=="auto"?(cuenta(p=>p.c3,1)>cuenta(p=>p.cb,1)?"b365":"betano"):CMBC,ocR=p=>casa=="b365"?p.c3:p.cb,ocO=p=>casa=="b365"?p.cb:p.c3,CN=casa=="b365"?"bet365":"Betano",CU=casa=="b365"?"https://www.bet365.bet.ar/":"https://www.betano.bet.ar/";
const EST=new Map();data.forEach((p,i)=>{if(AN[i]&&AN[i].top&&!(ocR(p)>1.05)){const o=ocO(p)>1.05?ocO(p):Math.max(1.06,+(.93/L.prob(p)).toFixed(2));EST.set(p,o)}});
const oc=p=>ocR(p)>1.05?ocR(p):(EST.get(p)||0),aprox=p=>EST.has(p),ap=c=>c.L.some(x=>aprox(x.p))?"≈":"";
const C=data.map((p,i)=>({p,i,a:AN[i]})).filter(x=>x.a&&x.a.k=="ok"&&oc(x.p)>1.05&&!/^1q_/.test(pkOf(x.p))&&(()=>{const t=startOf(x.p.fecha,TT[key(x.p)]);return!t||now<+t})()).map(x=>Object.assign(x,{pr:L.prob(x.p),ev:L.prob(x.p)*oc(x.p)-1}));
const T=C.filter(x=>x.a.top),O=C.filter(x=>!x.a.top&&L.CORE[pkOf(x.p)]&&pkOf(x.p)!="fg3m");
const sinTop=!T.length,sinOk=!O.length;
const tipos=[{id:"top",t:"💎 Solo top",d:"Las más firmes del día",P:T},{id:"ok",t:"✅ Jugables",d:"Sin las 💎: segunda línea",P:O},{id:"mix",t:"🔀 Mixta",d:"Lo mejor de 💎 y ✅ juntas",P:C}].filter(t=>!(t.id=="mix"&&(sinTop||sinOk)));
const vt=[];tipos.forEach(tp=>{const vs=[];LARGOS.forEach(([k,nm,mx])=>{const okM=(vt.find(v=>v.id=="ok")||{}).L||[],usa=new Set(okM.map(x=>x.p.n));const Lg=tp.id=="mix"?armaCombo(T.map(x=>Object.assign({},x,{pr:x.pr+1})).concat(O.map(x=>usa.has(x.p.n)?Object.assign({},x,{pr:x.pr-.5}):x)),mx,2,casa).map(x=>x.a.top?Object.assign({},x,{pr:x.pr-1}):x):armaCombo(tp.P,mx,2,casa);if(Lg.length>=2&&!vs.some(v=>v.L.length==Lg.length))vs.push({k,nm,L:Lg})});if(vs.length){const sel=vs.find(v=>v.k==CMBS[tp.id])||vs[Math.min(1,vs.length-1)];vt.push(Object.assign({},tp,{vs,L:sel.L,k:sel.k}))}});
const D=data.map((p,i)=>({p,i,a:AN[i]})).filter(x=>x.a&&x.a.k=="dud"&&oc(x.p)>1.05&&!/^1q_/.test(pkOf(x.p))&&!window.LP.VOL[pkOf(x.p)]&&(()=>{const t=startOf(x.p.fecha,TT[key(x.p)]);return!t||now<+t})()).map(x=>Object.assign(x,{pr:L.prob(x.p),ev:L.prob(x.p)*oc(x.p)-1,dud:1})).filter(x=>x.pr>=.6);
vt.splice(0,vt.length,...vt.filter(v=>v.id!="ok")); // "✅ Jugables" salió 2 de 23: no se muestra (el Registro la sigue midiendo)
const gp={};C.concat(D).forEach(x=>{if(!L.caDe(casa)[pkOf(x.p)])return;(gp[key(x.p)]=gp[key(x.p)]||[]).push(x)});
const vp=Object.keys(gp).filter(k=>gp[k].length>=2&&gp[k].some(x=>!x.dud)&&armaCombo(gp[k],4,4,casa).length>=2).sort((a,b)=>tIni(a)-tIni(b)).map(k=>{const Lg=armaCombo(gp[k],4,4,casa),p=Lg[0].p;if(!Lg.some(x=>!x.dud)){const ok1=gp[k].filter(x=>!x.dud).sort((a,b)=>b.pr-a.pr)[0];Lg[Lg.length-1]=ok1}return{id:"g_"+k,t:window.LP.corto(p.eq)+" vs "+window.LP.corto(p.rv),d:(TT[k]?"🕘 "+TT[k]+" · ":"")+"todo en un partido (Creador de Apuestas)",L:Lg,eqs:[p.eq,p.rv]}});
CMB=(CMBV=="partido"?vp:vt);CMB.forEach(c=>c.L.sort((a,b)=>tIni(key(a.p))-tIni(key(b.p))));
if(!vt.length&&!vp.length){e.innerHTML=REM&&REM.r&&REM.r.length?'<details class="glass card cmb"><summary><span>🧩 Combinadas armadas</span><span class="sub">hoy no hay</span></summary><div class="sub" style="margin-top:8px">Hacen falta al menos 2 ✅ con cuota de Betano o bet365 en partidos que no empezaron. Se arman solas cuando aparecen.</div></details>':"";return}
const f=x=>String(x.toFixed(2)).replace(".",",");
const vista='<div class="cbv"><button class="chip'+(casa=="betano"?" on":"")+'" data-cc="betano">Betano ('+nB+')</button><button class="chip'+(casa=="b365"?" on":"")+'" data-cc="b365">bet365 ('+n3+')</button></div><div class="cbv"><button class="chip'+(CMBV!="partido"?" on":"")+'" data-cv="tipo">Por tipo</button><button class="chip'+(CMBV=="partido"?" on":"")+'" data-cv="partido">🏀 Por partido ('+vp.length+')</button></div>';
e.innerHTML='<details class="glass card cmb"'+(CMBo?" open":"")+'><summary><span>🧩 Combinadas armadas</span><span class="sub">'+CN+' · '+vt.length+' tipos · '+vp.length+' partidos</span></summary>'+vista+(CMBV!="partido"&&sinTop?'<div class="sub" style="margin-top:6px">Hoy no hay 💎 para '+CN+'.</div>':'')+(EST.size?'<div class="sub" style="margin-top:6px">≈ = 💎 que '+CN+' sí ofrece pero la cuota no llegó al robot: uso la de la otra casa (o una estimada). Confirmala al cargar.</div>':'')+(CMBV=="partido"&&vp.length?'<div class="sub" style="margin-top:6px">Juntan ✅ y las 🟡 más firmes (60%+) de cada partido. Cada combinada tiene al menos una ✅.</div>':'')+(CMB.length?"":'<div class="sub vacio">'+(CMBV=="partido"?'Ningún partido tiene 2 o más ✅ que '+CN+' deje combinar.':'Hoy no hay 2 o más 💎 para armar una.')+'</div>')+CMB.map(c=>{const q=c.L.reduce((a,x)=>a*oc(x.p),1),pr=c.L.reduce((a,x)=>a*x.pr,1),ev=pr*q-1,par=new Set(c.L.map(x=>key(x.p))).size;
return'<div class="cbx"><div class="cbh"><span>'+(c.eqs?logo(c.eqs[0],"s")+logo(c.eqs[1],"s")+' ':'')+'<b>'+esc(c.t)+'</b> <span class="sub">· '+c.L.length+' patas</span></span><span class="q">'+ap(c)+f(q)+'</span></div>'+
(c.vs&&c.vs.length>1?'<div class="cbv">'+c.vs.map(v=>'<button class="chip'+(v.k==c.k?" on":"")+'" data-cl="'+v.k+'" data-id="'+c.id+'">'+v.nm+' · '+v.L.length+'</button>').join("")+'</div>':'')+
'<div class="cbs"><span class="sub">'+esc(c.d)+'</span><span>Chance ≈ <b>'+Math.round(pr*100)+'%</b></span><span style="color:'+(ev>=0?"#30d158":"#ff453a")+'">'+(ev>=0?"Tiene valor":"No paga lo que vale")+'</span>'+(c.eqs?'':'<span class="sub">'+par+(par==1?' partido':' partidos')+'</span>')+'</div>'+
c.L.map(x=>{const p=x.p;return'<div class="cbl">'+logo(p.eq,"s")+'<span class="in"><b>'+esc(p.n)+' <span class="sub">('+esc(window.LP.corto(p.eq))+')</span>'+(x.a.top?' 💎':x.dud?' 🟡':'')+'</b><span class="sub">'+(TT[key(p)]&&!c.eqs?'🕘 '+TT[key(p)]+' · ':'')+(Math.floor(p.l)+1)+'+ '+esc(mName(p).toLowerCase())+' (más de '+String(p.l).replace(".",",")+') · '+Math.round(x.pr*100)+'%'+(()=>{const rv=window.LP.rival(p);return rv&&rv.e!="⚪"?' · rival '+rv.e:''})()+(window.LP.avisoMin(p)?' · ⚠️ minutos':'')+'</span></span><span class="c">'+(aprox(p)?'≈':'')+f(oc(p))+'</span></div>'}).join("")+
'<div class="cbb"><button class="btn s" data-cmb="usar" data-id="'+c.id+'">➕ Usar como mi combinada</button><button class="btn s" data-cmb="cp" data-id="'+c.id+'">📤 Compartir</button><a class="btn s" href="'+CU+'" target="_blank" rel="noopener">Abrir '+CN+' ↗</a><button class="btn s" data-cmb="tk" data-id="'+c.id+'">🎟️ Guardar ticket</button></div></div>'}).join("")+
'<div class="sub" style="margin-top:10px">Cuota = las cuotas de '+CN+' multiplicadas. Cada combinada va entera en una sola casa. Por tipo: máximo 2 patas por partido, para que una paliza o una lesión no tire todo. Por partido: todo va en el mismo partido (Creador de Apuestas / Crear apuesta) y la cuota final puede ser algo menor. 📤 Compartir la manda por WhatsApp y la deja guardada en 🎟️ Tickets.</div></details>';
const d=e.querySelector("details.cmb");d.addEventListener("toggle",()=>{CMBo=d.open?1:0;lsw("cmbOpen",CMBo)});
e.querySelectorAll("[data-cc]").forEach(b=>b.onclick=()=>{CMBC=b.dataset.cc;lsw("cmbCasa",CMBC);combosCard()});
e.querySelectorAll("[data-cv]").forEach(b=>b.onclick=()=>{CMBV=b.dataset.cv;lsw("cmbVista",CMBV);combosCard()});
e.querySelectorAll("[data-cl]").forEach(b=>b.onclick=()=>{CMBS[b.dataset.id]=b.dataset.cl;lsw("cmbLargo",CMBS);combosCard()});
e.querySelectorAll("[data-cmb]").forEach(b=>b.onclick=()=>{const c=CMB.find(x=>x.id==b.dataset.id);if(!c)return;const a=b.dataset.cmb;
if(a=="usar"){sel={};c.L.forEach(x=>{sel[rk(x.p)]=1});lsw("sel",sel);render();b.textContent="✓ Cargada abajo";return}
if(a=="cp"){const q=c.L.reduce((s,x)=>s*oc(x.p),1),txt=c.t+" · cuota "+ap(c)+String(q.toFixed(2)).replace(".",",")+"\n"+c.L.map(x=>"• "+(TT[key(x.p)]?TT[key(x.p)]+" · ":"")+x.p.n+" ("+window.LP.corto(x.p.eq)+" vs "+window.LP.corto(x.p.rv)+") — "+(Math.floor(x.p.l)+1)+"+ "+mName(x.p).toLowerCase()+" · "+CN+" "+(aprox(x.p)?"≈"+String(oc(x.p).toFixed(2)).replace(".",",")+" (confirmar)":String(oc(x.p)).replace(".",","))).join("\n");
if(window.TK&&window.TK.guardarSilencioso)window.TK.guardarSilencioso({casa:CN,cuota:+q.toFixed(2),patas:c.L.map(x=>({n:x.p.n,pk:pkOf(x.p),l:x.p.l}))});
if(navigator.share){navigator.share({title:"Combinada "+c.t,text:txt}).then(()=>{b.textContent="✓ Compartida y guardada en Tickets"}).catch(()=>{b.textContent="✓ Guardada en Tickets"})}else{try{navigator.clipboard.writeText(txt).then(()=>{b.textContent="✓ Copiada y guardada en Tickets"})}catch(e){}}return}
if(a=="tk"&&window.TK&&window.TK.nuevo){window.TK.nuevo({casa:CN,cuota:+c.L.reduce((s,x)=>s*oc(x.p),1).toFixed(2),patas:c.L.map(x=>({n:x.p.n,pk:pkOf(x.p),l:x.p.l}))});irTab("tk")}})}
/* ---- 🧪 Tus combinadas: la doble, la triple y la de 5 (LP.trio) listas para Betano. El Registro mide las mismas todos los días ---- */
let NUEo=ls("nueOpen",1),TRIO=[],TRIOc=null;
/* 🏠 Le digo en qué casa conviene jugar estas patas */
function casaHtml(S){if(S.length<1)return"";const C=window.LP.casasDe(S),N={betano:"Betano",b365:"bet365"},f=x=>x.toFixed(2).replace(".",","),ap=p=>esc(p.n.split(" ").slice(-1)[0]);
const por=k=>C[k].falta.length?"no tiene cuota de "+C[k].falta.map(ap).join(", "):"no deja juntar "+C[k].choque[0].map(ap).join(" y ");
if(C.mejor){const o=C.mejor=="b365"?"betano":"b365";return'<div class="sub" style="margin-top:6px">🏠 '+(C[o].ok?'Betano '+f(C.betano.q)+' · bet365 '+f(C.b365.q)+' → '+(C.mas<.01?'<b>da igual la casa</b>':'<b>jugala en '+N[C.mejor]+'</b> (paga '+Math.max(1,Math.round(C.mas*100))+'% más)'):'<b>Jugala en '+N[C.mejor]+'</b> ('+f(C[C.mejor].q)+'). '+N[o]+' '+por(o)+'.')+'</div>'}
return'<div class="sub" style="margin-top:6px">🏠 Ninguna casa la toma entera: Betano '+por("betano")+'; bet365 '+por("b365")+'.</div>'}
function nuevoCard(){const e=$("nuevo");if(!e)return;const L=window.LP,now=Date.now(),f=x=>x.toFixed(2).replace(".",",");
const vivo=p=>{const t=startOf(p.fecha,TT[key(p)]);return!t||now<+t},V=data.filter(vivo),aj=L.ajusteReal(AUD&&AUD.dias),cha=p=>L.prob(p)*aj;
const nota=k=>{const c=L.trio(V,k);return c.length*10+(c[0]?c[0].L.reduce((a,i)=>a*cha(V[i])*(k=="b365"?V[i].c3:V[i].cb),1):0)},mejor=nota("b365")>nota("betano")?"b365":"betano",CASAn=TRIOc||mejor;
const B3=CASAn=="b365",CN=B3?"bet365":"Betano",qc=p=>B3?p.c3:p.cb;
if(!data.length){e.innerHTML="";return}
TRIO=L.trio(V,CASAn).map(c=>({...c,P:c.L.map(i=>V[i])}));TRIO.forEach(c=>{c.q=c.P.reduce((a,p)=>a*qc(p),1);c.pr=c.P.reduce((a,p)=>a*cha(p),1);c.P.sort((a,b)=>tIni(key(a))-tIni(key(b)))});
const M={};Object.values((AUD&&AUD.dias)||{}).forEach(d=>(d.cmb||[]).forEach(c=>{if(!c.k)return;const m=M[c.k]=M[c.k]||{n:0,g:0,una:0,u:0};m.n++;m.g+=c.g;m.u+=c.u;m.una+=c.p.filter(x=>!x.hit).length==1}));
const med=k=>{const m=M[k+(B3?"3":"")];return m?'<div class="sub">Registro: salió <b>'+m.g+' de '+m.n+'</b> · a una '+m.una+' · <b style="color:'+(m.u>=0?"#30d158":"#ff453a")+'">'+(m.u>=0?"+":"−")+f(Math.abs(m.u))+'u</b></div>':''};
const fila=p=>'<div class="cbl">'+logo(p.eq,"s")+'<span class="in"><b>'+esc(p.n)+' <span class="sub">('+esc(L.corto(p.eq))+')</span></b><span class="sub">'+(TT[key(p)]?'🕘 '+TT[key(p)]+' · ':'')+(Math.floor(p.l)+1)+'+ '+esc(mName(p).toLowerCase())+' · '+Math.round(cha(p)*100)+'%</span></span><span class="c">'+f(qc(p))+'</span></div>';
const caja=c=>'<div class="cbx"><div class="cbh"><span><b>'+({d:"✌️ Doble",t:"🎯 Triple",c:"🚀 De 5"})[c.k]+'</b></span><span class="q">'+f(c.q)+'</span></div><div class="cbs"><span>Chance de toda ≈ <b>'+Math.round(c.pr*100)+'%</b></span><span class="sub">$1.000 paga $'+Math.round(c.q*1000).toLocaleString("es-AR")+'</span>'+(c.rep?'<span class="sub">repite '+c.rep+' de las de arriba</span>':'')+'</div>'+med(c.k)+c.P.map(fila).join("")+casaHtml(c.P)+
'<div class="cbb"><button class="btn s" data-tr="usar" data-k="'+c.k+'">➕ Usar como mi combinada</button><button class="btn s" data-tr="cp" data-k="'+c.k+'">📋 Copiar</button><a class="btn s" href="'+(B3?'https://www.bet365.bet.ar/':'https://www.betano.bet.ar/')+'" target="_blank" rel="noopener">Abrir '+CN+' ↗</a><button class="btn s" data-tr="tk" data-k="'+c.k+'">🎟️ Guardar ticket</button></div></div>';
const falta=[["d","doble"],["t","triple"],["c","de 5"]].filter(x=>!TRIO.some(c=>c.k==x[0])).map(x=>x[1]);
e.innerHTML='<details class="glass card cmb"'+(NUEo?" open":"")+'><summary><span>🧪 Doble, triple y de 5</span><span class="sub">'+CN+' · en prueba</span></summary><div class="cbv"><button class="chip'+(B3?'':' on')+'" data-tc="betano">'+(mejor=="betano"?'👉 ':'')+'Betano</button><button class="chip'+(B3?' on':'')+'" data-tc="b365">'+(mejor=="b365"?'👉 ':'')+'bet365</button></div>'+TRIO.map(caja).join("")+
(falta.length?'<div class="sub" style="margin-top:8px">'+(TRIO.length?'Hoy no alcanzan las líneas firmes para la '+falta.join(" ni la ")+'.':'Ahora no hay líneas firmes para armar ninguna. Se arman solas cuando LudoProps carga cuotas de '+CN+'.')+'</div>':'')+
'<div class="sub" style="margin-top:8px">Solo patas que '+CN+' deja juntar. Son distintas entre sí mientras alcance, así una pata que falla no te tira los tres tickets. Si '+CN+' cambió una cuota, manda la de ellos.'+(B3?' El 1º cuarto de bet365 no está acá porque LudoProps no trae esas cuotas: miralo en ⏱️ 1º cuarto.':'')+'</div></details>';
e.querySelector("details").addEventListener("toggle",x=>{NUEo=x.target.open?1:0;lsw("nueOpen",NUEo)});
e.querySelectorAll("[data-tc]").forEach(b=>b.onclick=()=>{TRIOc=b.dataset.tc;nuevoCard()});
e.querySelectorAll("[data-tr]").forEach(b=>b.onclick=()=>{const c=TRIO.find(x=>x.k==b.dataset.k);if(!c)return;const a=b.dataset.tr;
if(a=="usar"){sel={};c.P.forEach(p=>{sel[rk(p)]=1});lsw("sel",sel);render();return}
if(a=="cp"){const t=c.nm+" · "+CN+" · cuota "+f(c.q)+"\n"+c.P.map(p=>"• "+(TT[key(p)]?TT[key(p)]+" · ":"")+p.n+" ("+L.corto(p.eq)+") — "+(Math.floor(p.l)+1)+"+ "+mName(p).toLowerCase()+" · "+f(qc(p))).join("\n");try{navigator.clipboard.writeText(t).then(()=>{b.textContent="✓ Copiada"},()=>{b.textContent="No se pudo copiar"})}catch(x){b.textContent="No se pudo copiar"}return}
if(window.TK&&window.TK.nuevo){window.TK.nuevo({casa:CN,cuota:+c.q.toFixed(2),patas:c.P.map(p=>({n:p.n,pk:pkOf(p),l:p.l}))});irTab("tk")}})}
/* ---- ⏱️ 1º cuarto: las ✅ de 1º cuarto y una doble/triple armada ---- */
let Q1o=ls("q1Open",1);
let Q1T=[];
function q1Card(){const e=$("q1c");if(!e)return;const L=window.LP,now=Date.now();
const C=data.map((p,i)=>({p,a:AN[i]})).filter(x=>x.a&&/^1q_/.test(pkOf(x.p))&&(()=>{const t=startOf(x.p.fecha,TT[key(x.p)]);return!t||now<+t})());
const vis=new Set(),OK=C.filter(x=>x.a.k=="ok").sort((a,b)=>L.prob(b.p)-L.prob(a.p)).filter(x=>{if(vis.has(x.p.n))return false;vis.add(x.p.n);return true});
const cerca=C.filter(x=>x.a.k!="ok"&&L.prob(x.p)>=.65&&L.prob(x.p)<.7&&!vis.has(x.p.n)).sort((a,b)=>L.prob(b.p)-L.prob(a.p)).slice(0,4);
const now2=x=>{const g=(REM&&REM.g||[]).find(g=>g[0]==x.eq||g[1]==x.eq),t=g&&startOf(REM.fecha,g[2]);return!t||now<+t},Z=((REM&&REM.q1)||[]).filter(now2).map(x=>({...x,fecha:REM.fecha})),ZI=L.cuarto(Z),f2=x=>x.toFixed(2).replace(".",",");
const lin=x=>(x.u?'Menos de ':'Más de ')+String(x.l).replace(".",",")+' '+esc(L.mName({pk:x.pk,m:""}).toLowerCase());
const MQ={};Object.values((AUD&&AUD.dias)||{}).forEach(d=>(d.cmb||[]).forEach(c=>{if(!/^q/.test(c.k||""))return;const m=MQ[c.k]=MQ[c.k]||{n:0,g:0};m.n++;m.g+=c.g}));
Q1T=L.cuartoCombos(Z).map(c=>({...c,P:c.L.map(i=>Z[i])}));
const ludo=ZI.length?'<div class="sec" style="margin-top:10px">LUDOPROPS: MÁS Y MENOS (BETANO)</div>'+ZI.slice(0,8).map(i=>{const x=Z[i];return'<div class="cbl">'+logo(x.eq,"s")+'<span class="in"><b>'+esc(x.n)+' <span class="sub">('+esc(L.corto(x.eq))+')</span></b><span class="sub">'+lin(x)+' · lo hace '+x.ac+'% · la casa dice '+x.ca+'% · últ. 10: '+x.u10+'%</span></span><span class="c">'+f2(x.q)+'<br><span class="sub">'+Math.round(L.q1Pr(x)*100)+'%</span></span></div>'}).join("")+
Q1T.map(c=>{const q=c.P.reduce((a,x)=>a*x.q,1),pr=c.P.reduce((a,x)=>a*L.q1Pr(x),1),m=MQ[c.k];return'<div class="cbx"><div class="cbh"><span><b>'+(c.k=="qd"?'✌️ Doble':'🎯 Triple')+' de 1º cuarto</b></span><span class="q">'+f2(q)+'</span></div><div class="cbs"><span>Chance de toda ≈ <b>'+Math.round(pr*100)+'%</b></span>'+(m?'<span class="sub">Registro: '+m.g+' de '+m.n+'</span>':'<span class="sub">recién se empieza a medir</span>')+'</div>'+c.P.map(x=>'<div class="sub">• '+esc(x.n)+' ('+esc(L.corto(x.eq))+') '+lin(x)+' · '+f2(x.q)+'</div>').join("")+'<div class="cbb"><button class="btn s" data-q1t="'+c.k+'">🎟️ Guardar ticket</button><a class="btn s" href="https://www.betano.bet.ar/" target="_blank" rel="noopener">Abrir Betano ↗</a></div></div>'}).join(""):'';
if(!C.length&&!ludo){e.innerHTML="";return}
const fila=x=>{const p=x.p;return'<div class="cbl">'+logo(p.eq,"s")+'<span class="in"><b>'+esc(p.n)+' <span class="sub">('+esc(L.corto(p.eq))+')</span></b><span class="sub">'+(TT[key(p)]?'🕘 '+TT[key(p)]+' · ':'')+(Math.floor(p.l)+1)+'+ '+esc(mName(p).toLowerCase())+' · últ. '+p.u+'% · temp '+p.t+'%'+(L.cuotaDe(p)?' · '+(p.cb?'Betano ':p.c3?'bet365 ':'')+String(L.cuotaDe(p)).replace(".",","):'')+'</span></span><span class="c">'+Math.round(L.prob(p)*100)+'%</span></div>'};
const aj=L.ajusteReal(AUD&&AUD.dias);
const arma=(k,casa)=>{const Lg=[];OK.forEach(x=>{if(Lg.length<k&&(casa!="b365"||L.b365(x.p).exact)&&Lg.filter(y=>key(y.p)==key(x.p)).length<2&&L.entraBetano(Lg.map(y=>y.p),x.p,casa))Lg.push(x)});if(Lg.length<k)return"";const pr=Lg.reduce((s,x)=>s*L.prob(x.p)*aj,1);return'<div class="sub" style="margin-top:8px"><b>'+(casa=="b365"?"bet365":"Betano")+' · '+(k==2?"Doble":"Triple")+'</b> ('+Math.round(pr*100)+'% de salir · conviene si paga más de <b>'+(1/pr).toFixed(2).replace(".",",")+'</b>): '+Lg.map(x=>esc(x.p.n)+' ('+esc(L.corto(x.p.eq))+') '+(Math.floor(x.p.l)+1)+'+ '+esc(mName(x.p).toLowerCase())).join(" · ")+'</div>'};
e.innerHTML='<details class="glass card cmb"'+(Q1o?" open":"")+'><summary><span>⏱️ 1º cuarto</span><span class="sub">'+OK.length+' ✅</span></summary>'+
(OK.length?OK.slice(0,10).map(fila).join(""):'<div class="sub" style="margin-top:8px">Hoy ninguna de 1º cuarto llega a 70%.</div>')+ludo+arma(2,"betano")+arma(3,"betano")+arma(2,"b365")+arma(3,"b365")+
(cerca.length?'<div class="sec" style="margin-top:10px">CERCA</div>'+cerca.map(fila).join(""):'')+
'<div class="sub" style="margin-top:8px">Chance ya calibrada con lo que salió de verdad. En Betano, el 1º cuarto no se combina con nada del mismo partido; en bet365 sí, pero solo publica 1+, 3+ y 5+ (puntos desde 3+) y sus cuotas no llegan a la app: compará con el "conviene si paga más de".</div></details>';
e.querySelectorAll("[data-q1t]").forEach(b=>b.onclick=()=>{const c=Q1T.find(x=>x.k==b.dataset.q1t);if(c&&window.TK&&window.TK.nuevo){window.TK.nuevo({casa:"Betano",cuota:+c.P.reduce((a,x)=>a*x.q,1).toFixed(2),patas:c.P.map(x=>Object.assign({n:x.n,pk:x.pk,l:x.l},x.u?{u:1}:{}))});irTab("tk")}});
const d=e.querySelector("details");d.addEventListener("toggle",()=>{Q1o=d.open?1:0;lsw("q1Open",Q1o)})}
let JUG=ls("jug",null);let AUD=ls("audit",null),AUDd=ls("audDia","");let ATK={},AUDt=0;function ponerCal(){const C=window.LP.CAL;for(const k in C)delete C[k];Object.assign(C,(AUD&&AUD.cal)||{})}ponerCal(); // calibración desde el arranque: si no, la 1ª vista mostraba ✅ sin calibrar

/* ---- 🎟️ Tus apuestas (y ajenas) dentro del Registro ---- */
function tusHtml(sel){const D=ATK;const L=window.LP,$m=x=>(x<0?"−":"")+"$"+Math.round(Math.abs(x)).toLocaleString("es-AR");let h="";
for(const [w,tit] of [["mio","🎟️ TUS APUESTAS"],["aj","👥 TICKETS AJENOS"]]){const T={n:0,g:0,cash:0,ap:0,co:0,sc:0,nq:0},M={};
sel.forEach(f=>{const d=D[f]||{};const t=(d.TK||{})[w];if(t)for(const k in T)T[k]+=t[k]||0;Object.entries((d.TKM||{})[w]||{}).forEach(([k,a])=>{const o=M[k]=M[k]||{n:0,g:0,sp:0,na:0};for(const z in o)o[z]+=a[z]||0})});
if(!T.n)continue;const r=T.co-T.ap;
h+='<div class="sec" style="margin-top:12px">'+tit+'</div><div class="sub">Tickets: <b>'+T.g+'/'+T.n+'</b> salieron'+(T.cash?' · '+T.cash+' con cash out':'')+(T.nq?' · la cuota pedía <b>'+Math.round(T.sc/T.nq*100)+'%</b>, salieron <b>'+Math.round(T.g/T.n*100)+'%</b>':'')+(w=="mio"&&T.ap?' · resultado <b style="color:'+(r>=0?"#30d158":"#ff453a")+'">'+$m(r)+'</b>':'')+'</div>'+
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
const ok=G("ok"),top=G("top"),cm=[];sel.forEach(f=>(D[f].cmb||[]).forEach(c=>cm.push(Object.assign({f},c))));
const cu=cm.reduce((s,c)=>s+c.u,0),csu=cm.reduce((s,c)=>s+c.su,0);
const nom=f=>{const d=new Date(f+"T12:00:00");return d.toLocaleDateString("es-AR",{weekday:"short",day:"numeric",month:"short"})};
const chips='<div class="cbv">'+F.slice(0,7).map(f=>'<button class="chip'+(f==dia?" on":"")+'" data-ad="'+f+'">'+nom(f)+'</button>').join("")+(F.length>1?'<button class="chip'+(dia=="todo"?" on":"")+'" data-ad="todo">Todo ('+F.length+' días)</button>':'')+'</div>';
const MKo=Object.keys(mks).map(k=>({k,a:junta(d=>(d.M||{})[k])})).filter(x=>x.a.n).sort((a,b)=>b.a.n-a.a.n);
const lst=dia=="todo"?"":(D[dia].L||[]).filter(x=>x.k=="ok"||x.k=="top"||x.k=="n75"||x.k=="q1L"||x.k=="arm").sort((a,b)=>["ok","top","n75","q1L","arm"].indexOf(a.k)-["ok","top","n75","q1L","arm"].indexOf(b.k)).map(x=>'<div class="cbl"><span>'+(x.hit?"✅":"❌")+'</span><span class="in"><b>'+esc(x.n)+' <span class="sub">('+esc(L.corto(x.eq))+')</span>'+(x.k=="top"?" 💎":x.k=="n75"?" 🧪":x.k=="q1L"?" ⏱️":x.k=="arm"?" 🤖":"")+'</b><span class="sub">'+(x.u?'menos de '+String(x.l).replace(".",",")+' ':(Math.floor(x.l)+1)+'+ ')+esc(L.mName({pk:x.pk,m:""}).toLowerCase())+' · prometía '+Math.round(x.pr*100)+'%'+(x.q?' · @'+String(x.q).replace(".",","):"")+'</span></span><span class="c">hizo '+x.v+'</span></div>').join("");
const cmh=cm.slice(0,dia=="todo"?0:12).map(c=>'<div class="cbl" style="display:block"><b>'+(c.g?"✅":"❌")+' '+esc(c.t)+' @'+String(c.q).replace(".",",")+'</b> <span class="sub">'+c.casa+'</span><div class="sub">'+c.p.map(x=>(x.hit?"✓ ":"✗ ")+esc(x.n)+' ('+esc(L.corto(x.eq))+') '+(x.u?'menos de '+String(x.l).replace(".",",")+' ':(Math.floor(x.l)+1)+'+ ')+esc(L.mName({pk:x.pk,m:""}).toLowerCase())+' ('+x.v+')').join(" · ")+'</div></div>').join("");
const nd=F.length,cal=AUD.cal&&Object.keys(AUD.cal).length;
e.innerHTML='<details class="glass card rnd" open><summary><span>📋 Registro de la app</span><span class="sub">'+(dia=="todo"?"todo":nom(dia))+'</span></summary>'+chips+
'<div class="rk"><span><b style="color:'+col(ok.u)+'">'+(ok.nq?uu(ok.u):"—")+'</b><span class="sub">✅ simples (1u c/u)</span></span><span><b>'+pc(ok.g,ok.n)+'</b><span class="sub">✅ salieron · prometía '+(ok.n?Math.round(ok.sp/ok.n*100):0)+'%</span></span><span><b>'+cm.filter(c=>c.g).length+'/'+cm.length+'</b><span class="sub">combinadas · <span style="color:'+col(cu)+'">'+uu(cu)+'</span></span></span></div>'+
(cm.length?'<div class="sub">🧩 Combinadas: '+cm.filter(c=>c.g).length+'/'+cm.length+' → <b style="color:'+col(cu)+'">'+uu(cu)+'</b> · las mismas patas sueltas: <b style="color:'+col(csu)+'">'+uu(csu)+'</b></div>':'')+
'<div class="sec" style="margin-top:12px">POR TIPO</div>'+cab+fila("🧪 En prueba 75%+",G("n75"))+fila("&nbsp;&nbsp;🔗 combinables",G("n75c"))+fila("&nbsp;&nbsp;☝️ 1º cuarto",G("n75q"))+fila("&nbsp;&nbsp;tiros y faltas (aparte)",G("n75x"))+fila("⏱️ 1º cuarto LudoProps: más",G("q1mas"))+fila("⏱️ 1º cuarto LudoProps: menos",G("q1men"))+fila("🤖 Armar apuesta: más",G("armMas"))+fila("🤖 Armar apuesta: menos",G("armMen"))+fila("🚑 Suben con las bajas",G("sube12"))+fila("⬇️ Menos si bet365 paga 10%+ el más",G("men365"))+fila("💎 Top",top)+fila("✅ Jugables",ok)+fila("Top 10",G("t10"))+fila("🟡 Dudosas",G("dud"))+fila("⬇️ Unders",G("under"))+fila("⏱️ ✅ de 1º cuarto",G("q1ok"))+fila("🟡 de 1º cuarto",G("dq1"))+fila("⚡ Ideas en vivo",G("vivo"))+fila("⚡ Seguras 80%+",G("vivoS"))+fila("⚡ Valor 55-80%",G("vivoV"))+fila("Control: ❌",G("no"))+(["fAlta","fBaja","sube","sinPeor","dvp3","racha5"].some(k=>G(k).n)?'<div class="sec" style="margin-top:12px">FACTORES (todas las líneas con ese rasgo)</div>'+cab+fila("📈 En alza",G("fAlta"))+fila("📉 En baja",G("fBaja"))+fila("🔼 Sube su rol",G("sube"))+fila("🔽 Sin compañero rinde menos",G("sinPeor"))+fila("🎯 Rival top-3 + 60%",G("dvp3"))+fila("🔥 Racha 5+",G("racha5"))+'<div class="sub" style="margin-top:6px">Si una fila sale por encima de lo que prometía, ese factor suma de verdad. "En baja" y "Sin compañero rinde menos" deberían salir abajo: son los que la app frena.</div>':'')+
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
function proximo(){const n=new Date();let best=null;GS.forEach(g=>{const st=startOf(g.k.split("|")[0],TT[g.k]);if(st&&st>n&&(!best||st<best))best=st});if(!best)return"—";const m=Math.round((best-n)/60000);return m>=60?Math.floor(m/60)+"h "+(m%60)+"m":m+"m"}
function estado(){{const t=REM&&REM.titulo?REM.titulo:REM&&REM.fecha?fmt(REM.fecha):"Sin datos todavía";$("dia").textContent=t.charAt(0).toUpperCase()+t.slice(1)}
if(REM&&REM.ts)$("est").innerHTML=esc("Robot: líneas "+hace(REM.ts)+" · "+(REM.r||[]).length+" líneas · "+Object.keys(REM.f||{}).length+" fichas"+(LIVE&&LIVE.ts?" · en vivo "+hace(LIVE.ts):""))+staleHtml()+regHtml();
const A=AN.filter((a,i)=>isCasa(data[i],CS,CASA)),n=k=>A.filter(a=>a.k==k).length,vivos=liveActivo()?LIVE.games.length:0;
$("kpis").innerHTML=[["💎",A.filter(a=>a.top).length,"top"],["✅",n("ok"),"jugables"],["🏀",GS.length,"partidos"],[vivos?"🔴":"⏱",vivos||proximo(),vivos?"en vivo":"próximo"]].map(x=>'<div class="kpi'+(x[2]=="en vivo"?' go" data-goto="vivo':'')+'"><span>'+x[0]+' '+x[2]+'</span><b>'+esc(x[1])+'</b></div>').join("");tabsUpd()}
/* ---- Pantalla ---- */
const chip=(a,v,on,h)=>'<button class="chip'+(on?' on':'')+'" data-'+a+'="'+esc(v)+'">'+h+'</button>';
function cdTxt(k){const st=startOf(k.split("|")[0],TT[k]);if(!st)return"";const n=new Date(),cf=new Date(st-1800000),t=m=>{m=Math.abs(m);return(m>=60?Math.floor(m/60)+" h ":"")+(m%60)+" min"};
if(n>=st)return"en juego o terminado";
const eq=(k.split("|")[1]||"").split(" vs "),L=data.filter(p=>eq.includes(p.eq)&&p.mn),conf=L.some(p=>/confirmado/i.test(p.mn)),prob=L.some(p=>/probable/i.test(p.mn));
if(conf&&!prob)return"✅ titulares confirmados";
return n>=new Date(st-2700000)?(conf?"🟡 titulares en parte":"⏳ titulares sin confirmar"):"titulares en ~"+t(Math.round((cf-n)/60000))}
function gamesHtml(){if(!GS.length){$("games").innerHTML="";return}
const lv=liveActivo()?LIVE.games:[];
$("games").innerHTML='<button class="gm todos'+(!flt?' on':'')+'" data-f=""><b>Todos</b><span class="sub">'+GS.length+' partidos</span></button>'+GS.map(g=>{const L=lv.find(x=>x.id&&x.id==g.id);
return'<button class="gm'+(flt==g.k?' on':'')+'" data-f="'+esc(g.k)+'"><span class="eqs">'+logo(g.a)+'<span class="vs">vs</span>'+logo(g.b)+'</span><span class="nms">'+esc(window.LP.corto(g.a))+' <i>vs</i> '+esc(window.LP.corto(g.b))+'</span>'+(L?(()=>{const m=marcador(L),fin=/final/i.test(m.est||L.cabeza||"");return'<span class="hr">'+esc(m.pa)+' - '+esc(m.pb)+'</span>'+(fin?'<span class="pill">Final</span>':'<span class="pill live">● '+esc(m.det||"EN VIVO")+'</span>')})():'<span class="hr">'+esc(TT[g.k]||g.hora||"")+'</span><span class="cd cdg" data-g="'+esc(g.k)+'">'+esc(cdTxt(g.k))+'</span>')+'</button>'}).join("")}
/* 🏠 Todas las líneas de ese jugador y mercado que cotizan Betano y bet365 (pestaña "Diferencias"), con lo que hizo en sus últimos */
function escCasas(p){const pk=pkOf(p),M=((REM&&REM.dif)||[]).filter(x=>x[0]==p.id&&x[1]==pk&&!x[3]&&(x[4]>1||x[5]>1)).sort((a,b)=>a[2]-b[2]);if(!M.length)return"";const menos=l=>{const y=((REM&&REM.dif)||[]).find(z=>z[0]==p.id&&z[1]==pk&&z[3]&&z[2]==l);return y?y[4]:l==p.l&&p.cm>1?p.cm:0},v=p.v||[],f=x=>x>1?x.toFixed(2).replace(".",","):"—",neg=(x,o)=>x>1&&x>o*1.005?"<strong>"+f(x)+" 👈</strong>":f(x);
return'<div class="box"><b>🏠 Cuotas por casa</b>'+M.map(x=>'<div class="sub">'+(Math.floor(x[2])+1)+'+ · Betano '+neg(x[4],x[5])+' · bet365 '+neg(x[5],x[4])+(menos(x[2])?' · menos '+f(menos(x[2])):'')+(v.length>=8?' · lo hizo '+v.filter(z=>z>x[2]).length+' de '+v.length:'')+'</div>').join("")+'</div>'}
function escHtml(p){const E=window.LP.escalones(p);if(!E.length)return"";const T=window.LP.techo(p);
return'<div class="box"><b>📊 Últimos '+p.v.length+' (del más viejo al último)</b>'+p.v.join(" · ")+'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">'+E.map(e=>'<span class="tag" style="'+(e.N==Math.round(p.l+.5)?'border-color:var(--acc)':'')+'">'+e.N+'+ · '+e.u10+'% / '+e.u20+'%</span>').join("")+'</div><div class="sub">% en los últimos 10 / 20. Usalo para el escalón que tenga tu casa.'+(T!=null?' Techo realista: <b>'+T+'+</b> (lo alcanzó en 3 de cada 10).':'')+'</div></div>'}
function fichaHtml(f){if(!f)return"";return[["📰 Declaraciones",f.decl],["📈 Proyección de LudoProps",f.reco],["⚔️ Lectura del cruce",f.lect],["⏩ Ritmo",f.ritmo],["🛌 Descanso",f.desc],["🚑 Lesiones del equipo",f.les],["💰 Cuotas de las casas",f.cuotas]].filter(x=>x[1]).map(x=>'<div class="box"><b>'+x[0]+'</b>'+esc(x[1])+'</div>').join("")+(f.minp?'<div class="sub">Minutos proyectados: '+esc(f.minp)+'</div>':"")}
function row(x){const p=x.p,a=x.a,i=x.i,k=rk(p),lv=liveActivo()&&liveFind(p,LIVE),le=lv?liveEstado(p,lv):null;
return'<div class="row'+(sel[k]?' sel':'')+(op[k]?' open':'')+'" data-i="'+i+'">'+logo(p.eq)+'<div class="mid"><div class="nm">'+esc(p.n)+'</div><div class="eqn"><span class="dot" style="background:'+(COL[p.eq]||'#888')+'"></span>'+esc(window.LP.TEAM[p.eq]||p.eq)+' <span>vs '+esc(window.LP.corto(p.rv))+'</span></div><div class="ln">'+Math.round(p.l+.5)+'+ '+esc(mName(p))+' <span class="sub" style="font-weight:500">(más de '+String(p.l).replace(".",",")+')</span></div>'+
'<div>'+(p.alt?'<span class="tag">alternativa</span>':'')+(p.c3?'<span class="tag b365">bet365 '+p.c3+'</span>':'')+(p.cb?'<span class="tag bet">Betano '+p.cb+'</span>':'')+(p.c?'<span class="tag">mi cuota '+p.c+'</span>':'')+(p.cb&&!window.LP.CA[pkOf(p)]?'<span class="tag">☝️ sola en su partido</span>':'')+(p.les?'<span class="tag" style="color:var(--r)">🚑 '+esc(p.les)+'</span>':'')+(p.f?'<span class="tag">📰 ficha</span>':'')+(p.ia?'<span class="tag">🧠</span>':'')+'</div>'+
'<div class="sub">Últ. '+(p.un||10)+' <b>'+p.u+'%</b> · Temp '+p.t+'% ('+p.tn+') · Cruce '+esc(p.cr)+(p.mn?' · '+esc(String(p.mn).replace(/titular confirmado/i,'✅ titular confirmado').replace(/titular probable/i,'⏳ titular probable (sin confirmar)')):'')+'</div>'+(()=>{const rv=window.LP.rival(p),am=window.LP.avisoMin(p);return(rv?'<div class="sub">🛡️ Rival '+esc(window.LP.corto(p.rv))+': <span style="color:'+(rv.c||"inherit")+'">'+rv.e+' '+esc(rv.t)+'</span></div>':'')+(am?'<div class="sub" style="color:#ff9f0a"><b>⚠️ '+esc(am)+'</b></div>':'')})()+(le?'<div class="sub"><b>'+le.e+' En vivo:</b> '+esc(le.t)+'</div>':'')+'</div>'+
'<div class="rt"><div class="vd" style="color:'+VC[a.k]+'">'+(a.top?'💎':VE[a.k])+' '+a.cons+'</div><div class="bar"><i style="width:'+Math.max(4,Math.min(100,a.cons))+'%;background:'+VC[a.k]+'"></i></div><div class="sub">Techo '+a.up+'</div></div>'+
(op[k]?'<div class="ex"><div class="sub">'+(p.cb||p.c3?'Línea publicada por la casa.':'Línea de LudoProps: confirmá la línea en tu casa.')+(p.h2n?' · vs rival '+p.h2+'% en '+p.h2n+' · Ventaja '+(p.ven>0?'+':'')+p.ven:'')+(p.mod?' · Modelo '+p.mod+'%':'')+'</div>'+
'<div class="sub">Probabilidad estimada: <b>'+Math.round(a.pr*100)+'%</b>'+(a.ev!=null?' · con cuota '+(p.c||p.cb||p.c3)+' '+(a.ev>=0?'paga +':'paga ')+Math.round(a.ev*100)+'%':' · cargá tu cuota para ver si paga')+'</div>'+'<div class="sub ok">A favor: '+esc(a.pro.join(", "))+'</div>'+(a.al.length?'<div class="al">En contra: '+esc(a.al.join(" · "))+'</div>':"")+(a.top?'<div class="sub ok">💎 Top: pasa también el criterio súper estricto (70% últimos, modelo 55%).</div>':a.k=="ok"?'<div class="sub">✅ sin 💎: últimos '+p.u+'%'+(p.mod?', modelo '+p.mod+'%':'')+' (el 💎 pide 70% y 55%).</div>':a.no.length?'<div class="sub">Por qué no es ✅: '+esc(a.no.join(" · "))+'</div>':"")+
escCasas(p)+escHtml(p)+(p.lt?'<div class="box"><b>🚑 Lesión</b>'+esc(p.lt)+'</div>':"")+(p.dt&&!(p.f&&p.f.decl)?'<div class="box"><b>📰 Declaración</b>'+esc(p.dt)+'</div>':"")+fichaHtml(p.f)+
(p.ia?'<div class="box ia"><b>🧠 Claude: '+esc(p.ia.impacto)+' ('+(p.ia.ajuste>0?'+':'')+p.ia.ajuste+')</b>'+esc(p.ia.resumen)+'</div>':"")+
'<div class="cq"><input data-cq="'+i+'" inputmode="decimal" placeholder="cuota" value="'+(p.c||"")+'"><span class="sub">tu cuota</span></div>'+
'<button class="btn s" data-a="s">'+(sel[k]?'Quitar de la combinada':'➕ Sumar a la combinada')+'</button>'+(AI?'<button class="btn s ai" data-a="ia">🧠 Analizar</button>':'<button class="btn s" data-a="cp">📋 Copiar para Claude</button>')+'</div>':"")+'</div>'}
function visible(){return data.map((p,i)=>({p,i,a:AN[i]})).filter(x=>(!flt||key(x.p)==flt)&&(!mf||mGrp(x.p)==mf)&&vf[x.a.k]&&(!soloTop||x.a.top)&&(rare||isCasa(x.p,CS,CASA)))}
function render(){armar();estado();gamesHtml();try{combosCard()}catch(e){console.log(e)}try{q1Card()}catch(e){console.log(e)}try{nuevoCard()}catch(e){console.log(e)}try{if(window.LUDO)window.LUDO.render({AUD,sel})}catch(e){console.log(e)}try{if(!registroCard())rendCard()}catch(e){console.log(e);try{rendCard()}catch(x){}}
const nr=data.filter(p=>!isCasa(p,CS,CASA)).length,L=visible().sort((x,y)=>(ORD[x.a.k]-ORD[y.a.k])||((y.a.top?1:0)-(x.a.top?1:0))||((y.a.k=="up"?y.a.up:y.a.cons)-(x.a.k=="up"?x.a.up:x.a.cons)));
let h='<div class="chips">'+GRP.map(m=>chip("m",m,mf==m,m||"Todos los mercados")).join("")+'</div>';
h+='<div class="chips">'+chip("top","1",soloTop,"💎 Solo top")+Object.keys(VE).map(v=>chip("v",v,vf[v],VE[v]+" "+VN[v])).join("")+chip("gr","g",gr=="g","Por partido")+chip("gr","m",gr=="m","Por mercado")+(nr?chip("rare","1",rare,"Mercados raros ("+nr+")"):"")+'</div>';
const pend=L.filter(x=>(x.a.k=="ok"||x.a.k=="dud")&&!x.p.ia&&(x.p.dt||x.p.f)).length;
if(AI&&pend)h+='<button class="btn ai" id="iaAll" '+(busy?'disabled':'')+'>🧠 Analizar las mejores con declaración o ficha ('+Math.min(pend,12)+')</button>';
if(!AI&&data.length)h+='<button class="btn s" id="cpData">📋 Copiar datos para la app de Claude (para usar 🧠)</button>';
h+='<div class="sub" id="iamsg"></div>';$("fl").innerHTML=h;
const V=L.slice(0,lim),G={},O=[];V.forEach(x=>{const g=gr=="g"?key(x.p):mGrp(x.p);if(!G[g]){G[g]=[];O.push({g,p:x.p})}G[g].push(x)});if(gr=="g")O.sort((a,b)=>tIni(a.g)-tIni(b.g));
$("lst").innerHTML=L.length?O.map(o=>'<div class="gh">'+(gr=="g"?logo(o.p.eq,"s")+'<span>'+esc(window.LP.corto(o.p.eq))+' vs '+esc(window.LP.corto(o.p.rv))+'</span>'+logo(o.p.rv,"s")+'<span class="sub cdg" data-g="'+esc(o.g)+'">'+esc(TT[o.g]?TT[o.g]+" · "+cdTxt(o.g):"")+'</span>':esc(o.g))+'</div><div class="rows">'+G[o.g].map(row).join("")+'</div>').join("")+(L.length>lim?'<button class="btn s mas" id="mas">Mostrar más ('+(L.length-lim)+' restantes)</button>':''):'<div class="glass card sub">'+(data.length?"Nada con estos filtros.":"Todavía no hay líneas.")+'</div>';
sum();liveCard();if(window.TK)window.TK.render();tabsUpd()}
const selRows=()=>data.filter(p=>sel[rk(p)]);
function sum(){const S=selRows(),e=$("sum");
if(!S.length){e.innerHTML='<div class="sub">Tocá una jugada y después ➕ para armar tu combinada.</div>';return}
let c=1,m=0;const by={};let ch=1;S.forEach(p=>{const q0=window.LP.cuotaDe(p);ch*=window.LP.prob(p);if(q0>1)c*=q0;else m++;by[key(p)]=(by[key(p)]||0)+1});
const sm=Object.keys(by).filter(g=>by[g]>1).length;
e.innerHTML='<div class="t"><b>Combinada · '+S.length+(S.length==1?' selección':' selecciones')+'</b><span class="q">'+(m<S.length?"@"+c.toFixed(2):"—")+'</span></div><div class="sub">'+(m?m+' sin cuota · ':'')+'Chance de toda ≈ '+(ch<.1?(ch*100).toFixed(1).replace(".",","):Math.round(ch*100))+'%'+(S.length>4?' · ⚠ son muchas':'')+(sm?' · '+sm+' partido(s) con varias patas':'')+'</div>'+(()=>{const L=window.LP,W=S.filter(p=>{const a=L.an(p);return p.u<70||a.k!="ok"||L.VOL[L.pkOf(p)]});
const FL=S.filter(p=>(p.v||[]).length>=8&&p.v.filter(x=>x>p.l).length/p.v.length<.5);return casaHtml(S)+(FL.length?'<div class="al" style="margin-top:6px">🚨 <b>Pata floja</b> (la hace menos de la mitad de las veces): '+FL.map(p=>'<b>'+esc(p.n)+'</b> ('+esc(L.corto(p.eq))+') '+(Math.floor(p.l)+1)+'+ '+esc(mName(p).toLowerCase())+', '+p.v.filter(x=>x>p.l).length+' de '+p.v.length).join(' · ')+'. Bajale la línea o sacala.</div>':'')+(W.length?'<div class="al" style="margin-top:6px">⚠ Te pueden bajar el ticket: '+W.map(p=>'<b>'+esc(p.n.split(" ").slice(-1)[0])+'</b> '+Math.round(p.l+.5)+'+ '+esc(mName(p).toLowerCase())+' ('+p.u+'%'+(L.VOL[L.pkOf(p)]?', volátil':'')+')').join(' · ')+'</div>':'')+(()=>{const X=L.choqueBetano(S),X3=L.choqueBetano(S,"b365").length;return X.length?'<div class="al" style="margin-top:6px">🔗 En Betano no vas a poder combinar: '+X.map(g=>esc(L.corto(g[0].eq))+' vs '+esc(L.corto(g[0].rv))+' ('+g.filter(p=>!L.CA[pkOf(p)]).map(p=>esc(p.n.split(" ").slice(-1)[0])+' '+esc(mName(p).toLowerCase())).join(", ")+')').join(' · ')+'. Esos mercados van solos en su partido.'+(X3?'':' <b>En bet365 sí se juntan.</b>')+'</div>':''})()+(S.length>4?'<div class="sub" style="margin-top:4px">Con '+S.length+' patas, cada una de más baja mucho la chance: probá dejar solo las más firmes.</div>':'')})()+'<details id="sd"'+(sumOpen?' open':'')+'><summary class="sub">Ver y editar</summary>'+S.map(p=>{const lv=liveActivo()&&liveFind(p,LIVE),le=lv?liveEstado(p,lv):null;return'<div class="lv">'+logo(p.eq,"s")+'<span style="flex:1"><b>'+esc(p.n)+'</b> <span class="sub">('+esc(window.LP.corto(p.eq))+')</span> · '+p.l+'+ '+esc(mName(p))+(le?'<br><span class="sub">'+le.e+' '+esc(le.t)+'</span>':'')+'</span><button class="btn s" data-r="'+esc(rk(p))+'">✕</button></div>'}).join("")+'<button class="btn s" id="cpy">Copiar lista</button>'+(AI?'<button class="btn s ai" id="iaComb">🧠 Revisar combinada</button>':'<button class="btn s" id="cpComb">📋 Copiar para Claude</button>')+'<div class="out" id="combOut"></div></details>'}
function updCd(){document.querySelectorAll(".cdg").forEach(el=>{const g=el.getAttribute("data-g");el.textContent=(el.closest(".gh")&&TT[g]?TT[g]+" · ":"")+cdTxt(g)});estado()}
let TAB=ls("tab","jug");
function tabsUpd(){document.body.dataset.tab=TAB;const nv=liveActivo()?LIVE.games.filter(g=>!/final/i.test(g.cabeza||"")).length:0,nt=(ls("tickets",[])||[]).filter(t=>t.cash==null&&!t.patas.every(p=>p.res||p.anul)).length;
document.querySelectorAll("#tabs button").forEach(b=>{const t=b.dataset.tab;b.classList.toggle("on",t==TAB);if(t=="vivo")b.innerHTML=(nv?'<span class="rd"></span>':'⏱ ')+'En vivo'+(nv?' <span class="n">'+nv+'</span>':'');if(t=="tk")b.innerHTML='🎟️ Tickets'+(nt?' <span class="n">'+nt+'</span>':'')})}
function irTab(t){TAB=t;lsw("tab",t);tabsUpd();const el=$("tabs");if(el.getBoundingClientRect().top<0||window.scrollY>el.offsetTop)window.scrollTo({top:Math.max(0,el.offsetTop-100),behavior:"smooth"})}
document.addEventListener("click",e=>{const b=e.target.closest("#tabs button,[data-goto]");if(b)irTab(b.dataset.tab||b.dataset.goto)});
window.APP={st:()=>({LIVE,data,REM,JUG}),espn:(id,ev,S)=>espnAGame(id,ev,S),hace:t=>hace(t),logo:(t,c)=>logo(t,c),irTab:t=>irTab(t),tabsUpd:()=>tabsUpd(),marcador:g=>marcador(g),hace:t=>hace(t)};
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
return'<div class="leg"><div class="lt"><span class="lgn">'+logo(p.eq,"s")+'<span class="in"><b>'+esc(p.n)+(fin||le.e=="✅"?'':s.enc==1?' <span class="enc si">● en cancha</span>':s.enc===0?' <span class="enc no">● banco</span>':'')+'</b><span class="sub">'+n+'+ '+esc(mName(p).toLowerCase())+'</span></span></span><span class="st" style="color:'+col+'">'+st+'</span></div>'+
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
return{eq:tri(t.team&&t.team.abbreviation),h:["Jugador"].concat(x.labels||[]),rows:A.map(p=>[p.athlete.displayName].concat(p.stats)),enc:A.map(p=>p.active?1:0)}}).filter(t=>t.rows.length);
/* ⏸ Pausa: último evento de la jugada a jugada (tiempo muerto, fin de cuarto) o entretiempo */
const PL=S.plays||[],ul=PL[PL.length-1]||{},ut=((ul.type||{}).text||"")+" "+(ul.text||"");let pausa="";
if(est=="Entretiempo")pausa="⏸ Entretiempo";else if(est=="En vivo"){if(/timeout/i.test(ut))pausa=/official|tv/i.test(ut)?"⏸ Tiempo muerto (TV)":"⏸ Tiempo muerto";
else if(/end of (the )?(\d|1st|2nd|3rd|4th|quarter|period)|end period/i.test(ut)||((clk=="0.0"||clk=="0:00")&&per<4))pausa="⏸ Fin del "+per+"º cuarto";}
return{id,a,b,rt:1,per,pausa,q1:window.LP.q1De(S),m:{a,pa:String(away.score||0),b,pb:String(home.score||0),est,det},cabeza:a+" "+(away.score||0)+" "+est+" "+det+" "+b+" "+(home.score||0),tablas}}
function aplicarRT(){const ids=Object.keys(RTG).filter(k=>Date.now()-RTG[k].ts<90000);if(!ids.length)return;
if(!LIVE||!LIVE.games)LIVE={ts:Date.now(),games:[]};LIVE=Object.assign({},LIVE,{games:LIVE.games.slice()});
ids.forEach(id=>{const g=RTG[id].g;const i=LIVE.games.findIndex(x=>x.id==id||(x.a==g.a&&x.b==g.b));if(i>=0)LIVE.games[i]=g;else LIVE.games.push(g)});
LIVE.ts=Math.max(...ids.map(id=>RTG[id].ts));LIVE.rt=1}
async function tiempoReal(){if(document.hidden||Date.now()<RTfail||!REM||!REM.g)return;const now=Date.now();
const vivos=(REM.g||[]).filter(g=>{const t=window.LP.startOf(REM.fecha,g[2]);return t&&now>=+t-5*60000&&now<=+t+3.5*3600000});if(!vivos.length)return;
let ok=0;try{const r=await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates="+String(REM.fecha).replace(/-/g,""),{cache:"no-store"});if(!r.ok)throw 0;const sb=await r.json();
await Promise.all((sb.events||[]).map(async ev=>{const comp=(ev.competitions||[])[0]||{},ty=((comp.status||{}).type)||{};if(ty.state=="pre")return;
const C=comp.competitors||[],ab=C.map(c=>tri(c.team&&c.team.abbreviation)),g=vivos.find(x=>ab.includes(x[0])&&ab.includes(x[1]));if(!g)return;
try{const q=await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event="+ev.id,{cache:"no-store"});if(!q.ok)return;const G=espnAGame(g[3]||ev.id,ev,await q.json());if(G.tablas.length){RTG[G.id]={g:G,ts:Date.now()};ok++}}catch(e){}}))}catch(e){}
if(!ok){RTfail=Date.now()+2*60000;RTok=0;return}RTok=1;aplicarRT();try{liveCard();gamesHtml();if(window.TK)window.TK.render();tabsUpd();estado()}catch(e){}}
setInterval(tiempoReal,20000);setTimeout(tiempoReal,2500);document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(tiempoReal,500)});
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
 if(al)h+=sec("⚠️","Alertas",0,al);
 h+='<details class="lvj"'+(LVJ?' open':'')+'><summary class="sec" style="display:flex"><span>✅ '+(mine?'Tu combinada':'Cómo van las ✅ de la app')+' <span class="cnt">'+mias.length+'</span></span><span class="sub">'+(LVJ?'ocultar':'ver')+'</span></summary>'+(mias.length?mias.map(x=>legHtml(x.p,x.s)).join(""):'<div class="sub vacio">'+(mine?'Ninguna pata de tu combinada en este partido.':'Ninguna ✅ en este partido.')+'</div>')+'</details>';
}
h+='</div>'+(window.TK?TK.selHtml():"");
e.innerHTML=h;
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
