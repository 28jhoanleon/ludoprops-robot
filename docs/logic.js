/* Lógica compartida entre la web y el robot: mercados, veredictos y en vivo. */
(function(G){const COMUN=G.COMUN;
const TM={1610612737:"ATL",1610612738:"BOS",1610612739:"CLE",1610612740:"NOP",1610612741:"CHI",1610612742:"DAL",1610612743:"DEN",1610612744:"GSW",1610612745:"HOU",1610612746:"LAC",1610612747:"LAL",1610612748:"MIA",1610612749:"MIL",1610612750:"MIN",1610612751:"BKN",1610612752:"NYK",1610612753:"ORL",1610612754:"IND",1610612755:"PHI",1610612756:"PHX",1610612757:"POR",1610612758:"SAC",1610612759:"SAS",1610612760:"OKC",1610612761:"TOR",1610612762:"UTA",1610612763:"MEM",1610612764:"WAS",1610612765:"DET",1610612766:"CHA"};
const COL={ATL:"#E03A3E",BOS:"#007A33",BKN:"#222",CHA:"#1D1160",CHI:"#CE1141",CLE:"#860038",DAL:"#00538C",DEN:"#0E2240",DET:"#C8102E",GSW:"#1D428A",HOU:"#CE1141",IND:"#002D62",LAC:"#C8102E",LAL:"#552583",MEM:"#5D76A9",MIA:"#98002E",MIL:"#00471B",MIN:"#0C2340",NOP:"#0C2340",NYK:"#006BB6",OKC:"#007AC1",ORL:"#0077C0",PHI:"#006BB6",PHX:"#1D1160",POR:"#E03A3E",SAC:"#5A2D81",SAS:"#444",TOR:"#CE1141",UTA:"#002B5C",WAS:"#002B5C"};
const TEAM={ATL:"Atlanta Hawks",BOS:"Boston Celtics",BKN:"Brooklyn Nets",CHA:"Charlotte Hornets",CHI:"Chicago Bulls",CLE:"Cleveland Cavaliers",DAL:"Dallas Mavericks",DEN:"Denver Nuggets",DET:"Detroit Pistons",GSW:"Golden State Warriors",HOU:"Houston Rockets",IND:"Indiana Pacers",LAC:"LA Clippers",LAL:"Los Angeles Lakers",MEM:"Memphis Grizzlies",MIA:"Miami Heat",MIL:"Milwaukee Bucks",MIN:"Minnesota Timberwolves",NOP:"New Orleans Pelicans",NYK:"New York Knicks",OKC:"Oklahoma City Thunder",ORL:"Orlando Magic",PHI:"Philadelphia 76ers",PHX:"Phoenix Suns",POR:"Portland Trail Blazers",SAC:"Sacramento Kings",SAS:"San Antonio Spurs",TOR:"Toronto Raptors",UTA:"Utah Jazz",WAS:"Washington Wizards"};
const corto=t=>{const n=TEAM[t];if(!n)return t||"?";return n.replace(/^(Portland )?Trail Blazers$/,"Blazers").split(" ").pop()};
const MK={pts:["Puntos","Puntos"],reb:["Rebotes","Rebotes"],ast:["Asistencias","Asistencias"],fg3m:["Triples convertidos","Triples"],fg3a:["Triples intentados","Triples"],pa:["Pts + Ast","Combinados"],pra:["Pts + Reb + Ast","Combinados"],pr:["Pts + Reb","Combinados"],ra:["Reb + Ast","Combinados"],"1q_pts":["1º cuarto: puntos","1º cuarto"],"1q_reb":["1º cuarto: rebotes","1º cuarto"],"1q_ast":["1º cuarto: asistencias","1º cuarto"],fgm:["Tiros de campo convertidos","Tiros"],fga:["Tiros de campo intentados","Tiros"],fg2m:["Dobles convertidos","Tiros"],fg2a:["Dobles intentados","Tiros"],ftm:["Tiros libres convertidos","Tiros"],fta:["Tiros libres intentados","Tiros"],stl:["Robos","Defensa y otros"],blk:["Bloqueos","Defensa y otros"],tov:["Pérdidas","Defensa y otros"],pf:["Faltas","Defensa y otros"],oreb:["Rebotes ofensivos","Rebotes"],dreb:["Rebotes defensivos","Rebotes"],ast_prob:["Asist. potenciales","Asistencias"],reb_prob:["Rebotes potenciales","Rebotes"]};
const RARE={oreb:1,dreb:1,ast_prob:1,reb_prob:1};
const VOL={pf:1,tov:1,stl:1,blk:1,fg3a:1,fga:1,fgm:1,fg2a:1,fg2m:1,fta:1,ftm:1,"1q_pts":1,"1q_reb":1,"1q_ast":1};const CORE={pts:1,reb:1,ast:1,pra:1,pa:1,pr:1,ra:1,fg3m:1};
const GRP=["","Puntos","Rebotes","Asistencias","Triples","Combinados","1º cuarto","Tiros","Defensa y otros"];
const CR={A:10,B:7,C:3,D:1,E:0,F:0};
const num=t=>{const m=String(t==null?"":t).replace(/\u2212/g,"-").replace(",",".").match(/-?\d+(\.\d+)?/);return m?parseFloat(m[0]):0};
function pkOf(p){if(p.pk)return p.pk;const m=(p.m||"").toLowerCase();
if(/cuarto/.test(m))return/asist/.test(m)?"1q_ast":/rebote/.test(m)?"1q_reb":"1q_pts";if(/potenciales/.test(m))return/asist/.test(m)?"ast_prob":"reb_prob";if(/ofensiv/.test(m))return"oreb";if(/defensiv/.test(m))return"dreb";
if(/dobles/.test(m))return/intent/.test(m)?"fg2a":"fg2m";if(/tiros de campo/.test(m))return/intent/.test(m)?"fga":"fgm";if(/tiros libres/.test(m))return/intent/.test(m)?"fta":"ftm";
if(/pts\s*\+\s*reb\s*\+\s*ast/.test(m))return"pra";if(/pts\s*\+\s*ast/.test(m))return"pa";if(/pts\s*\+\s*reb/.test(m))return"pr";if(/reb\s*\+\s*ast/.test(m))return"ra";
if(/triples/.test(m))return/intent/.test(m)?"fg3a":"fg3m";if(/asist/.test(m))return"ast";if(/rebote/.test(m))return"reb";if(/robos/.test(m))return"stl";if(/bloqueos/.test(m))return"blk";if(/faltas/.test(m))return"pf";if(/p.rdidas/.test(m))return"tov";return"pts"}
const mName=p=>(MK[pkOf(p)]||[p.m])[0];
const mGrp=p=>(MK[pkOf(p)]||[0,"Defensa y otros"])[1];
function casaSet(rows){const s={};(rows||[]).forEach(p=>{if(p.cb||p.c3)s[pkOf(p)]=1});return s}
/* Mercados de jugador que ofrece cada casa (bet365 visto en su app: logros N+) */
const CASAS={bet365:{pts:1,reb:1,ast:1,fg3m:1,stl:1,blk:1,pra:1,pr:1,pa:1,ra:1,"1q_pts":1,"1q_reb":1,"1q_ast":1},
stake:{pts:1,reb:1,ast:1,fg3m:1,fg3a:1,stl:1,blk:1,tov:1,pf:1,pra:1,pr:1,pa:1,ra:1,"1q_pts":1,"1q_reb":1,"1q_ast":1}};
const CASA_N={bet365:"bet365",stake:"Stake",betano:"Betano",todas:"Todas"};
function isCasa(p,cs,casa){const pk=pkOf(p);casa=casa||"bet365";if(CASAS[casa])return!!CASAS[casa][pk];if(casa=="betano")return!!p.cb||!!(cs&&cs[pk])||!!CASAS.bet365[pk];return!RARE[pk]||!!(cs&&cs[pk])}
/* Escalones de bet365 ("N o más"). En 1º cuarto no los conozco: se acepta cualquier número. */
const LAD={pts:[5,10,15,20,25,30,35,40,45,50],reb:[1,2,3,4,5,6,7,8,9,10,12,15],ast:[1,2,3,4,5,6,7,8,9,10,12,15],fg3m:[1,2,3,4,5,6,7],stl:[1,2,3,4],blk:[1,2,3,4,5],pra:[10,15,20,25,30,35,40,45,50,55,60],pr:[10,15,20,25,30,35,40,45,50],pa:[10,15,20,25,30,35,40,45,50],ra:[5,7,10,12,15,17,20,25],"1q_pts":[3,5,10,15],"1q_ast":[1,3,5],"1q_reb":[1,3,5]};
function b365(p){const pk=pkOf(p),N=Math.round(p.l+.5),L=LAD[pk];return{N,exact:!!p.oa||!L||L.indexOf(N)>=0}}
/* Suma como jugada propia la línea alternativa de LudoProps (la redonda de abajo, con cuota de bet365) */
/* % de partidos por encima de una línea, con los últimos N valores */
function pctV(v,l,n){const a=(v||[]).slice(-(n||20));return a.length?Math.round(100*a.filter(x=>x>l).length/a.length):0}
/* Escalones cercanos a la línea con su % (sirven para cualquier casa: 3+, más de 2,5, etc.) */
function escalones(p){if(!p.v||!p.v.length)return[];const N=Math.round(p.l+.5),big=N>=15;
const set=big?[N-10,N-5,N-3,N,N+3,N+5,N+10]:[N-2,N-1,N,N+1,N+2,N+3];
return[...new Set(set.filter(x=>x>=1))].map(x=>({N:x,u10:pctV(p.v,x-.5,10),u20:pctV(p.v,x-.5,20)}))}
/* Techo realista: el escalón más alto que alcanzó en al menos 30% de los últimos 20 */
function techo(p){if(!p.v||p.v.length<8)return null;const s=[...p.v.slice(-20)].sort((a,b)=>b-a),k=Math.max(1,Math.ceil(s.length*.3));return s[k-1]}
function expandir(rows){const out=[],ya={};(rows||[]).forEach(p=>{ya[[p.n,pkOf(p),p.l].join("|")]=1});
(rows||[]).forEach(p=>{out.push(p);if(p.al>0&&p.al<p.l){const k=[p.n,pkOf(p),p.al].join("|");if(ya[k])return;ya[k]=1;
out.push(Object.assign({},p,{l:p.al,u:(p.v&&p.v.length?pctV(p.v,p.al,20):0)||p.au||p.u,mod:p.amod||0,c3:p.a3||0,cb:0,cm:0,alt:1,al:0,dt:p.dt,lt:p.lt}))}});return out}
const MAIN={pts:1,reb:1,ast:1,fg3m:1,pa:1,pr:1,pra:1,ra:1};
/* Probabilidad estimada: promedio de últimos, temporada y modelo de LudoProps */
/* Rival: según cómo defiende ese mercado (DvP 1 = el que peor defiende, 30 = el que mejor) */
const dvpAj=p=>{const d=p.dvp;return!d?0:d<=5?4:d<=10?2:d>=26?-6:d>=21?-3:0};
/* ⚙️ Calibración automática (audit.json): por mercado, cuánto sale de verdad vs lo que la app prometía */
const CAL={};
const probCon=(p,c)=>Math.max(0,Math.min(.99,(((p.u||0)+(p.t||0)+((p.mod||p.u)||0))/300)*c+dvpAj(p)/100+fAj(p)/100));
const prob=p=>probCon(p,CAL[pkOf(p)]||1);
/* La misma cuenta sin calibrar: con ella se arma la calibración y se elige la lista en prueba (así se midió) */
const crudo=p=>probCon(p,1);
/* 🔗 Betano: mercados con etiqueta "CA" (Creador de Apuestas), los únicos que se combinan entre sí dentro de un partido.
   El resto (1º cuarto, tiros intentados, tiros de campo, faltas) solo se combina con otros partidos (visto en su app el 22/12/2026). */
const CA={pts:1,reb:1,ast:1,fg3m:1,pra:1,pr:1,pa:1,ra:1,fg2m:1,stl:1,blk:1,tov:1,ftm:1,dd:1,td:1,sb:1,pb:1,prb:1,eq_pts:1,eq_fg3m:1};
/* bet365 (visto en su app el 22/12/2026): en el mismo partido también junta 1º cuarto de jugador, solo o con partido completo.
   No tiene pérdidas, libres ni dobles de jugador, y en 1º cuarto solo publica 1+, 3+ y 5+ (puntos: 3+, 5+…). */
const CA3={pts:1,reb:1,ast:1,fg3m:1,pra:1,pr:1,pa:1,ra:1,stl:1,blk:1,sb:1,dd:1,td:1,"1q_pts":1,"1q_ast":1,"1q_reb":1,eq_pts:1};
const caDe=casa=>casa=="b365"?CA3:CA;
const juegoK=p=>(p.fecha||"")+"|"+[TM[p.eq]||p.eq||"?",TM[p.rv]||p.rv||"?"].sort().join("-");
/* ¿Entra esta pata con las que ya elegí? (regla de Betano) */
const entraBetano=(L,p,casa)=>{const CA=caDe(casa),m=L.filter(x=>juegoK(x)==juegoK(p));return!m.length||(m.length<13&&!!CA[pkOf(p)]&&m.every(x=>CA[pkOf(x)]))};
/* Partidos de una combinada que Betano no va a dejar combinar */
function choqueBetano(L,casa){const CA=caDe(casa),g={};L.forEach(p=>{(g[juegoK(p)]=g[juegoK(p)]||[]).push(p)});return Object.values(g).filter(x=>x.length>1&&(x.length>13||x.some(p=>!CA[pkOf(p)])))}
/* 🔗 Conexiones: quién recibe las asistencias de quién (conex.json, compañeros con 18%+ de las asistencias del pasador).
   Medido del 8 al 21/12 en 760 parejas "asistencias de A + puntos de B": salieron juntas 28,8% contra 25,5% si no tuvieran relación.
   Mapas de tiro, zonas de asistencia y tipo de jugada contra la defensa rival NO agregaron nada sobre la cuota: no se usan. */
const conexPc=(C,a,b)=>{const f=((C&&C.c)||{})[a.n]||[],x=f.find(z=>z[0]==b.n);return x?x[1]:0};
function seAyudan(C,a,b){if(a.eq!=b.eq||(a.fecha||"")!=(b.fecha||""))return null;const x=pkOf(a),y=pkOf(b),[p,r]=x=="ast"&&y=="pts"?[a,b]:x=="pts"&&y=="ast"?[b,a]:[];const pc=p&&conexPc(C,p,r);return pc?{p,r,pc}:null}
/* Las mejores parejas para una línea: una por compañero, con cuota y 50%+ de chance */
function parejas(C,p,rows){const m={};rows.forEach((o,i)=>{const x=seAyudan(C,p,o);if(!x||!(cuotaDe(o)>=1.2)||prob(o)<.5)return;if(!m[o.n]||prob(o)>prob(rows[m[o.n].i]))m[o.n]={i,pc:x.pc}});return Object.values(m).sort((a,b)=>b.pc-a.pc).slice(0,2)}
/* 🧪 Lista en prueba: 75%+ sin calibrar, con cuota, en mercados CA o de 1º cuarto; una por jugador (la de más chance).
   Del 7 al 21/12: CA 73% contra 66% que pedía la cuota (168 líneas), 1º cuarto 74% contra 62% (42 líneas). */
/* La cuota de la casa elegida; con "todas", la que más paga. La que cargaste vos manda siempre */
const cuotaDe=(p,casa)=>p.c||(casa=="bet365"||casa=="b365"?p.c3:casa=="betano"?p.cb:Math.max(p.cb||0,p.c3||0))||0;
const casaDeCuota=p=>p.c?"tuya":!(p.cb>1)&&!(p.c3>1)?"":(p.c3||0)>(p.cb||0)?"bet365":"Betano";
function enPrueba(rows){const b={};(rows||[]).forEach((p,i)=>{const pk=pkOf(p),mx=p.mx;if(!(CA[pk]||/^1q_/.test(pk))||!(cuotaDe(p)>1.05)||p.les||(mx&&mx.vu==0&&mx.aus>=2))return;const c=crudo(p);if(c<.75)return;const j=p.id||p.n;if(!b[j]||c>b[j].c)b[j]={i,c}});return Object.values(b).sort((x,y)=>y.c-x.c).map(x=>x.i)}
/* 🧪 La doble, la triple y la de 5 del día, para cargar en Betano. La usan la app y el Registro: se mide exactamente lo que se muestra.
   Patas: cuota de Betano, mercado CA o 1º cuarto, 75%+ (si no alcanzan, 70%+ de titulares con 25+ min), una por jugador, 2 por partido como mucho.
   Son distintas entre sí mientras alcancen las líneas: que una pata falle no tiene que tirar los tres tickets. rows → [{k,nm,L:[índices],rep:repetidas}] */
/* Mínimo 1,25 por pata (pedido de Jhoan, 23/12): lo que paga menos suma riesgo y casi nada de cuota. Si dos patas se ayudan (🔗), la segunda suma 5 puntos al elegir */
/* 🚑 Puede no volver: se juntan dos señales. (1) Noticias al minuto (RotoWire en Bluesky): vestuario, dudoso, no vuelve. (2) Tiempo sin jugar:
   si lleva afuera más que su descanso más largo de los últimos 10 partidos. Los % salen de medir partidos terminados (rot.json → med). */
function novedad(t){t=String(t||"").replace(/[\u2018\u2019]/g,"'").replace(/https?:\S+/g,"").trim();const m=t.match(/^([^:]{3,40}):\s*(.+)$/);if(!m)return null;const x=m[2];
const k=/(won't|doesn't|does not|will not|not) return|doubtful to return|done for the|ruled out for (the )?(rest|remainder)|out for (the )?(rest|remainder)/i.test(x)?"no":/^(returns|back (in|on)|available to return|cleared to return|will return|checks back)/i.test(x)?"si":/locker room|questionable to return|^(exits|leaves|departs)\b|injured (in|during)/i.test(x)?"duda":"";return k?{n:m[1].trim(),k,x}:null}
/* El canal público de Telegram nba_injurynews: «🚫 ❗️ Victor #Wembanyama (hip) - done for the night Saturday.» Medido el 27/12: avisó antes que RotoWire 4 de 4 veces (unos 3 minutos) y dio 16 que RotoWire no tenía */
function novedadTG(t){t=String(t||"").split("\n").find(l=>/[A-Za-z]/.test(l))||"";t=t.replace(/#/g,"").replace(/[\u2018\u2019]/g,"'").replace(/^[^A-Za-z\u00C0-\u017F]+/,"").replace(/^(Updated?|Correction|Breaking)\b[^A-Za-z\u00C0-\u017F]*/i,"").trim();
const m=t.match(/^((?:[A-Z\u00C0-\u017F][\w\u00C0-\u017F.'-]*|de|van|von|da)(?:\s+(?:[A-Z\u00C0-\u017F][\w\u00C0-\u017F.'-]*|de|van|von|da)){1,3})\s*(?:\(([^)]*)\))?\s*[-\u2013\u2014]?\s*(.+)$/);if(!m)return null;const x=m[3];
const k=/^(?:is |has been )?(?:done for|out for the (?:rest|remainder)|ruled out for the (?:rest|remainder|night)|won't return|will not return|not returning|ejected)/i.test(x)?"no":/^(?:is )?(?:back in|returns to|returned to|available to return|cleared to return|will return to)/i.test(x)?"si":/^(?:is |has )?(?:questionable to return|doubtful to return|(?:headed|left|went|heads|leaves|goes)\b.*locker room)/i.test(x)?"duda":"";
return k?{n:m[1].trim(),k,x:(m[2]?m[2]+": ":"")+x}:null}
/* Basketball Monster (Bluesky, bbmalerts): «! John Collins PF DET - Will not return - Saturday at CHI (Left Ankle) - 1st 00:00». El 27/12 tenía las 19 del canal de Telegram y 3 más; en 7 avisó antes */
function novedadBM(t){const m=String(t||"").replace(/[\u2018\u2019]/g,"'").replace(/\s+/g," ").trim().match(/^(?:!\s*)?(.{4,40}?) (?:PG|SG|SF|PF|C|G|F) [A-Z]{2,4} - (.+?) - (.*)$/);if(!m)return null;
const k={"will not return":"no","ejected":"no","in the locker room":"duda","questionable to return":"duda","doubtful to return":"duda","has returned":"si","available to return":"si","back on bench":"si"}[m[2].toLowerCase()];return k?{n:m[1].trim(),k,x:m[2]+" "+((m[3].match(/\(([^)]*)\)/)||[])[1]||"")}:null}
/* Antes del partido: «🚫 Naz Reid (knee) - OUT for Sunday (injury report).» (Telegram) o «Allen Graves PF TOR - Off the Bench - Saturday at ORL» (Basketball Monster).
   k: out no juega · duda en duda · banco no es titular · juega confirmado. dia = día de la semana en inglés que nombra la noticia */
const DIASEM=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],diaDe=x=>(String(x).match(/\b(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/i)||[])[1]||"";
function novedadPre(t){t=String(t||"").replace(/[\u2018\u2019]/g,"'");const b=t.replace(/\s+/g," ").trim().match(/^(?:!\s*)?(.{4,40}?) (?:PG|SG|SF|PF|C|G|F) [A-Z]{2,4} - (.+?) - (.*)$/);
if(b){const k={out:"out",inactive:"out",doubtful:"duda",questionable:"duda","off the bench":"banco",probable:"juega",playing:"juega","off injury report":"juega"}[b[2].toLowerCase()];return k?{n:b[1].trim(),k,dia:diaDe(b[3]),x:(b[3].match(/\(([^)]*)\)/)||[])[1]||"",g:/doubtful/i.test(b[2])?1:0}:null}
const l=(t.split("\n").find(l=>/[A-Za-z]/.test(l))||"").replace(/#/g,"").replace(/^[^A-Za-z\u00C0-\u017F]+/,"").trim(),m=l.match(/^((?:[A-Z\u00C0-\u017F][\w\u00C0-\u017F.'-]*)(?:\s+(?:[A-Z\u00C0-\u017F][\w\u00C0-\u017F.'-]*|de|van|von|da)){1,3})\s*(?:\(([^)]*)\))?\s*[-\u2013\u2014]?\s*(.+)$/);if(!m)return null;
const x=m[3],k=/to return|locker room|done for|back in/i.test(x)?"":/^(?:now |is |ruled |listed )*out\b/i.test(x)?"out":/^(?:now |is |listed |remains )*(?:doubtful|questionable|game-time)/i.test(x)?"duda":/^(?:now |is |will |listed )*(?:probable|available|off the injury report|playing|play\b|cleared)/i.test(x)?"juega":/^(?:will )?(?:come off the bench|not start|won't start)/i.test(x)?"banco":"";
return k?{n:m[1].trim(),k,dia:diaDe(x),x:m[2]||"",g:/doubtful/i.test(x)?1:0}:null}
/* Mete las noticias del día en los datos: el que no juega o está en duda deja de sugerirse, el que va al banco pierde lo de titular y el confirmado vuelve.
   E = {nombre:{k,g}}. Solo borra una «lesión» si la había puesto una noticia o si LudoProps lo tenía en duda. Devuelve los nombres que cambiaron */
function aplicaNov(D,E){const L=Object.entries(E||{}),M=new Map(),de=n=>{if(!M.has(n))M.set(n,(L.find(([q])=>sameName(q,n))||[])[1]||null);return M.get(n)},cam=new Set();if(!D||!L.length)return[];
(D.r||[]).forEach(p=>{const e=de(p.n);if(!e)return;const les=e.k=="out"?"hoy no juega":e.k=="duda"?(e.g?"muy en duda":"en duda"):e.k=="juega"&&(p.nl||/duda|quest|doubt|probable|day/i.test(p.les||""))?"":p.les||"",mn=e.b?String(p.mn||"").replace(/titular (probable|confirmado)|titular/i,"suplente hoy"):p.mn;
if(les!==(p.les||"")||mn!==p.mn){p.les=les;p.mn=mn;if(les)p.nl=1;else delete p.nl;if(e.b)p.rot=1;cam.add(p.n)}});
const fuera=n=>{const e=n&&de(n);return e&&e.k=="out"};for(const k of["arm","q1","sin"])if(Array.isArray(D[k]))D[k]=D[k].filter(x=>!fuera(x.n));if(Array.isArray(D.dif))D.dif=D.dif.filter(x=>!fuera(x[0]));return[...cam]}
/* Junta las fuentes: queda la primera que lo dijo. La que llega tarde repitiendo lo mismo se saca, si no un «duda» viejo taparía al «volvió» */
function unirNov(...F){const Q=[];F.flat().filter(Boolean).sort((a,b)=>a.ts-b.ts).forEach(r=>{if(!Q.some(q=>q.k==r.k&&r.ts-q.ts<12e5&&sameName(q.n,r.n)))Q.push(r)});return Q}
const minPl=p=>{const q=(p.period||{}).number||1,c=String((p.clock||{}).displayValue||"0"),[m,s]=c.includes(":")?c.split(":").map(Number):[0,parseFloat(c)||0];return q<=4?q*12-m-s/60:48+(q-4)*5-m-s/60};
/* Cuándo apareció cada jugador en la jugada a jugada de ESPN. hasta = minuto de partido (para volver a pasar partidos viejos) */
function vistos(S){const A={},PL=(S&&S.plays)||[];(((S||{}).boxscore||{}).players||[]).forEach(t=>{const x=(t.statistics||[])[0]||{},L=x.labels||[],eq=ESPT[t.team.abbreviation]||t.team.abbreviation;(x.athletes||[]).forEach(a=>{if(a.stats&&a.stats.length)A[a.athlete.id]={id:a.athlete.id,n:a.athlete.displayName,eq,st:a.starter?1:0,m:num(a.stats[L.indexOf("MIN")])||0,E:[]}})});
PL.forEach(p=>(p.participants||[]).forEach((x,i)=>{const a=A[(x.athlete||{}).id];if(a)a.E.push({t:minPl(p),w:p.wallclock?+new Date(p.wallclock):0,out:i==1&&/enters the game for/i.test(p.text||"")?1:0})}));
return{ahora:PL.length?minPl(PL[PL.length-1]):0,J:Object.values(A).filter(a=>a.E.length)}}
const ESPT={GS:"GSW",NO:"NOP",NY:"NYK",SA:"SAS",UTAH:"UTA",WSH:"WAS",PHO:"PHX"};
const NV0={h1:.3,h3:.48,h5:.64,duda:.5,no:.97};
const chNV=(k,med)=>{const m=(med||{})[k]||[0,0];return Math.min(.99,(m[0]+NV0[k]*20)/(m[1]+20))};
/* ¿Betano ofrece a este jugador hoy? Mira las líneas de antes del partido y las del entretiempo. Si no hay ninguna del equipo, no se sabe: true */
function ofrecido(r,lin,eq,n){const A=(r||[]).filter(p=>p.eq==eq&&p.cb),K=Object.keys(lin||{});if(!A.length&&!K.length)return true;return A.some(p=>sameName(p.n,n))||K.some(k=>sameName(k,n))}
/* V = vistos(S); rot = {id:[descanso máx, minutos, partidos]}; nov = [{n,k,x,ts}] de más vieja a más nueva; ini = hora de inicio */
function noVuelve(V,rot,nov,med,ini){const out=[];if(!V)return out;V.J.forEach(a=>{const u=a.E[a.E.length-1],R=(rot||{})[a.id],af=V.ahora-u.t;let c=null;
const N=(nov||[]).filter(x=>x.ts>=(ini||0)&&sameName(x.n,a.n)).pop();if(N&&N.k!="si"&&!a.E.some(e=>!e.out&&e.w>N.ts+90000))c={k:N.k,x:N.x,ts:N.ts};
if((!c||c.k=="duda")&&R&&R[2]>=5&&R[1]>=14&&V.ahora<46){const d=af-R[0],k=d>5?"h5":d>3?"h3":d>1?"h1":"";if(k&&(!c||chNV(k,med)>chNV("duda",med)))c=Object.assign({k},c?{x:c.x,ts:c.ts}:{})}
if(c)out.push({id:a.id,n:a.n,eq:a.eq,st:a.st,af:Math.round(af),max:R?Math.round(R[0]):null,pr:chNV(c.k,med),...c})});return out.sort((a,b)=>b.pr-a.pr)}
/* 🏀 Jugadas de ESPN en corto para la cancha: k = tiro, libre, reb, per (pérdida), fal (falta). x,y en pies desde el aro (x 25 = centro) */
function jugadasDe(S){const nom={},eqs={},out=[];((((S||{}).boxscore||{}).players)||[]).forEach(t=>{const ab=(t.team||{}).abbreviation;eqs[(t.team||{}).id]=ESPT[ab]||ab;(t.statistics||[]).forEach(x=>(x.athletes||[]).forEach(a=>{nom[a.athlete.id]=a.athlete.displayName}))});
((S&&S.plays)||[]).forEach((p,i)=>{const t=String(p.text||""),ty=String((p.type||{}).text||""),ids=(p.participants||[]).map(x=>nom[(x.athlete||{}).id]),j={id:i+1,per:(p.period||{}).number||1,clk:(p.clock||{}).displayValue||"",eq:eqs[(p.team||{}).id],n:ids[0]};if(!j.eq)return;
if(/free throw/i.test(ty+t)&&(p.shootingPlay||/makes|misses/i.test(t))){j.k="libre";j.ok=p.scoringPlay?1:0;j.pts=1}
else if(p.shootingPlay){j.k="tiro";j.ok=p.scoringPlay?1:0;const f=t.match(/(\d+)[- ]foot/i);if(f)j.d=+f[1];j.t3=p.pointsAttempted==3||p.scoreValue==3||/three point/i.test(t)||(j.d||0)>=24?1:0;j.pts=j.t3?3:2;
const c=p.coordinate||{};if(Math.abs(c.x)<=60&&Math.abs(c.y)<=95){j.x=Math.max(.5,Math.min(49.5,+c.x));j.y=Math.max(-4.5,Math.min(80,+c.y));if(j.d==null)j.d=Math.round(Math.hypot(j.x-25,j.y))}else{j.x=25;j.y=j.d!=null?j.d:j.t3?25:4}
if(/dunk/i.test(ty+t))j.vol=1;else if(/layup/i.test(ty+t))j.ban=1;const b=t.match(/^(.+?) blocks (.+?)(?:'s|’s|')\s/i);if(b){const q=Object.values(nom);j.tap=q.find(n=>sameName(n,b[1]))||b[1];j.n=q.find(n=>sameName(n,b[2]))||j.n;j.ok=0}else if(j.ok&&/assist/i.test(t)&&ids[1])j.n2=ids[1]}
else if(/rebound/i.test(ty)&&ids[0]&&!/team/i.test(t)){j.k="reb";j.of=/offensive/i.test(ty+t)?1:0}
else if(/turnover|traveling|bad pass|lost ball/i.test(ty)&&ids[0]){j.k="per";if(/steal/i.test(t)&&ids[1])j.n2=ids[1]}
else if(/foul/i.test(ty)&&ids[0]&&!/turnover/i.test(ty))j.k="fal";
if(j.k&&j.k!="tiro"&&j.k!="libre"){const c=p.coordinate||{};if(Math.abs(c.x)<=60&&Math.abs(c.y)<=95&&(c.x||c.y)){j.x=Math.max(1,Math.min(49,+c.x));j.y=Math.max(-4,Math.min(80,+c.y))}}
if(j.k&&j.n)out.push(j)});return out}
/* Total de cada mercado del jugador n hasta la jugada id */
function totalesDe(pl,n,id){const o={pts:0,reb:0,ast:0,fg3m:0,fg2m:0,stl:0,blk:0,tov:0,pf:0};for(const j of pl||[]){if(j.id>id)break;if(j.n===n){if(j.ok)o.pts+=j.pts;if(j.k=="tiro"&&j.ok)o[j.t3?"fg3m":"fg2m"]++;if(j.k=="reb")o.reb++;if(j.k=="per")o.tov++;if(j.k=="fal")o.pf++}if(j.n2===n){if(j.k=="tiro")o.ast++;if(j.k=="per")o.stl++}if(j.tap===n)o.blk++}return o}
/* 🧹 Combinada de paliza. t = minutos jugados, d = diferencia, J = titulares [{n,eq,af: min sentado, fuera: 1 si no está en cancha, v:{pts,reb,ast}}], lin = {nombre:[[pk,línea,cuota]]} de Betano.
   Un solo equipo (depende de un solo técnico), las figuras primero, y solo los "menos" que hoy ya se cumplen */
function paliza(t,d,J,lin){/* Medido en 265 partidos: antes de esto los titulares descansan y vuelven (al arrancar el 4º, 3 de cada 4 veces alguno vuelve) */if(!((t>=41&&d>=20)||(t>=38&&d>=30))||t>=47.5)return null;const E={};(J||[]).filter(j=>j.fuera&&j.af>=6).forEach(j=>{const k=Object.keys(lin||{}).find(n=>sameName(n,j.n)),L=k?lin[k]:[];
const p=["pts","reb","ast"].map(pk=>{const v=j.v[pk],l=L.filter(x=>x[0]==pk&&v!=null&&x[1]>v).map(x=>x[1]).sort((a,b)=>a-b)[0];return l==null?null:{pk,l,v}}).filter(Boolean),f=Math.max(j.v.pts||0,...L.filter(x=>x[0]=="pts").map(x=>x[1]));(E[j.eq]=E[j.eq]||[]).push({...j,p,f})});
const n=X=>X.reduce((a,j)=>a+j.p.length,0),B=Object.entries(E).map(([eq,X])=>[eq,X.sort((a,b)=>(b.p.length?1:0)-(a.p.length?1:0)||b.f-a.f).slice(0,4)]).filter(x=>x[1].length>1).sort((a,b)=>n(b[1])-n(a[1])||b[1].length-a[1].length)[0];
if(!B)return null;const K=n(B[1])>2;return{eq:B[0],d,lineas:K?1:0,J:K?B[1].filter(j=>j.p.length):B[1]}}
/* 🧊 Under de uno solo (la jugada "Boozer"): todos los «menos» de UN jugador al que ya casi no van a usar. Medido en 455 partidos con robot/medir-limitado.mjs.
   d = diferencia de SU equipo (+ gana), f = 1 sentado, pr = jugó / lo que le tocaba a esa altura, pf = faltas. Devuelve [chance, piso]: el piso cuenta solo a los que volvieron a entrar */
function limChance(t,d,f,pr,pf){if(t<24||t>44)return null;const O=[],c=pr!=null&&pr<.7&&pf<3;if(c)O.push(t<35.5?[.25,.16,"corto"]:t<39?[.53,.3,"corto"]:[.68,.35,"corto"]);
if(d<=-20){if(t>=39)O.push(f?[.87,.43]:[.49,.44]);else if(t>=35.5)O.push(f?[.66,.32]:[.47,.34]);else if(t>=30)O.push(f?[.36,.16]:[.39,.37])}
if(d>=20){if(t>=39)O.push(f?[.76,.34]:[.31,.28]);else if(t>=35.5)O.push(f?[.54,.25]:[.37,.25]);else if(t>=30)O.push([.22,.13])}
return O.sort((a,b)=>b[0]-a[0])[0]||null}
/* Los «menos»: 3 rebotes, 1 asistencia y 1 pérdida de aire; el resto clavado en lo que lleva */
const LIMP=[["reb",3.5],["ast",1.5],["fg2m",.5],["fg3m",.5],["stl",.5],["blk",.5],["tov",1.5]];
/* V = vistos(S), pl = jugadasDe(S), rot = {id:[descanso,minutos,partidos]}, dif(eq) = diferencia de ese equipo, vale(eq,n) = Betano lo ofrece. Hasta 2 por partido */
/* Solo los que salen al menos la mitad de las veces. Al descanso, con el partido parejo, el "jugó poco" sale 1 de cada 4 y casi siempre lo vuelven a poner (27/12: Smart y Kenrich Williams) */
const LIMOK=.5;
function limitados(V,pl,rot,dif,vale){if(!V)return[];return V.J.map(a=>{const R=(rot||{})[a.id];if(!R||R[2]<5||R[1]<20||a.m<6)return null;const u=a.E[a.E.length-1],v=totalesDe(pl,a.n,1e12),d=dif(a.eq),f=u.out?1:0,pr=a.m/(R[1]*V.ahora/48),c=limChance(V.ahora,d,f,pr,v.pf);
if(!c||c[0]<LIMOK||(vale&&!vale(a.eq,a.n)))return null;return{id:a.id,n:a.n,eq:a.eq,d,f,af:Math.round(V.ahora-u.t),m:a.m,nor:R[1],p:c[0],piso:c[1],corto:c[2]?1:0,v,L:LIMP.map(([pk,x])=>({pk,l:v[pk]+x,v:v[pk]}))}}).filter(Boolean).sort((x,y)=>y.p-x.p||y.nor-x.nor).slice(0,2)}
/* ❄️ Registro: lo que se guarda de cada uno. lin = líneas que tenía Betano en el descanso (null si no se sabe). b = en cuáles ofrecía «menos» para él */
const linMedio=f=>{const o={};for(const r of medio(f)){if(!r.pk||!r.n)continue;(o[r.n]=o[r.n]||[]).push([r.pk,r.l,r.u?r.q:0])}return Object.keys(o).length?o:null};
function soloEntrada(x,t,lin){const K=Object.keys(lin||{}),q=K.find(k=>sameName(k,x.n));return{n:x.n,eq:x.eq,t:Math.round(t*2)/2,p:x.p,d:x.d,f:x.f,m:x.m,nor:x.nor,c:x.corto,L:x.L.map(p=>[p.pk,p.l,p.v]),b:K.length?(q?[...new Set(lin[q].map(r=>r[0]))]:[]):null}}
/* D = solos.json, mias(fecha,entrada) = ya lo jugaste, así que estaba abierto */
/* 🚑 "Puede no volver" en el mismo registro: la clave sale del nombre, porque la noticia no trae el número del jugador */
const nvClave=n=>norm(n).replace(/\s+/g,"-")+"|v",nvEntrada=(n,eq,t,p)=>({n,eq,t:Math.round((t||0)*2)/2,p,v:1,f:1,L:[]});
function solosResumen(D,mias){const L=[];for(const f in(D||{}).d||{})for(const k in D.d[f]){const e=D.d[f][k],id=f+"|"+k,a=mias&&mias(f,e)?1:((D.ab||{})[id]);L.push({...e,id,fe:f,ab:a===1||a===0?a:null})}L.sort((a,b)=>b.fe.localeCompare(a.fe)||b.t-a.t);
const c0=F=>{const X=L.filter(e=>e.g!=null&&F(e));return{g:X.filter(e=>e.g).length,n:X.length}},con=L.filter(e=>e.ab!=null),c=F=>{const X=L.filter(e=>!e.v&&e.g!=null&&F(e));return{g:X.filter(e=>e.g).length,n:X.length}};return{L,nv:c0(e=>e.v),res:{g:con.filter(e=>e.ab).length,n:con.length},tot:c(()=>1),ab:c(e=>e.ab===1),ce:c(e=>e.ab===0),be:c(e=>e.b&&e.b.length),sb:c(e=>e.b&&!e.b.length),tar:c(e=>e.f&&e.t>=39),sen:c(e=>e.f),can:c(e=>!e.f),pas:L.filter(e=>e.g==null).length}}
const LIMT={reb:"rebotes",ast:"asistencias",fg2m:"dobles",fg3m:"triples",stl:"robos",blk:"tapas",tov:"pérdidas"},limMin=x=>Math.ceil(1.15/x.piso*2)/2;
const limMotivo=x=>(x.corto?"jugó "+x.m+" min, lo normal es "+x.nor:(x.d>0?"su equipo gana":"su equipo pierde")+" por "+Math.abs(x.d))+(x.f?", sentado":", en cancha");
function limTxt(x){const co=v=>String(v).replace(".",",");return["🧊 Under de "+x.n+" ("+corto(x.eq)+")",limMotivo(x)[0].toUpperCase()+limMotivo(x).slice(1)+".\nMenos: "+x.L.map(p=>co(p.l)+" "+LIMT[p.pk]).join(", ")+".\nSalió "+Math.round(x.p*100)+" de cada 100. Jugala si paga más de "+co(limMin(x).toFixed(2))+"."]}
/* 🧪 Entretiempo: el que pierde por 15 o más → "menos" puntos de sus 3 figuras (las de línea más alta). J = titulares de ese equipo [{n,eq,v}], lin = líneas de Betano */
function descanso(d,J,lin){if(!(d>=15))return null;const X=(J||[]).map(j=>{const k=Object.keys(lin||{}).find(n=>sameName(n,j.n)),L=(k?lin[k]:[]).filter(x=>x[0]=="pts"&&x[1]>j.v.pts).sort((a,b)=>a[1]-b[1]),x=L[Math.floor((L.length-1)/2)];return{...j,l:x?x[1]:null,q:x&&x[2]||0}}),C=X.filter(j=>j.l!=null).sort((a,b)=>b.l-a.l).slice(0,3);
return C.length>1?{d,lineas:1,J:C}:{d,lineas:0,J:X.sort((a,b)=>b.v.pts-a.v.pts).slice(0,3)}}
const descansoTxt=(x,m,eq)=>["🧪 Descanso: "+corto(m.a)+" "+m.pa+" - "+corto(m.b)+" "+m.pb,x.J.map(j=>j.n.split(" ").slice(1).join(" ")+": menos "+(x.lineas?String(j.l).replace(".",",")+" pts"+(j.q?" ("+j.q.toFixed(2).replace(".",",")+")":""):"puntos")+", lleva "+j.v.pts).join("\n")+"\nFiguras de "+corto(eq)+". En prueba: poca plata."];
/* 🔄 Cambió su juego. sumaCaja junta los box scores de ESPN (H: por jugador, T: quién jugó en cada partido del equipo); cambios compara los últimos 3 con los de antes */
function sumaCaja(H,S,f,T){((S.boxscore||{}).players||[]).forEach(t=>{const s=(t.statistics||[])[0];if(!s)return;const N=s.labels||s.names,eq=ESPT[t.team.abbreviation]||t.team.abbreviation,J={};(s.athletes||[]).forEach(a=>{if(a.didNotPlay||!a.stats||!a.stats.length)return;const n=k=>parseInt(a.stats[N.indexOf(k)],10)||0,t3=String(a.stats[N.indexOf("3PT")]).split("-").map(Number),o=H[a.athlete.id]=H[a.athlete.id]||{v:[]};o.n=a.athlete.displayName;o.eq=eq;const x={f,eq,m:t3[0]||0,t:t3[1]||0,min:n("MIN"),pts:n("PTS"),reb:n("REB"),ast:n("AST")};o.v.push(x);if(x.min>0)J[a.athlete.id]=x.min});if(T)(T[eq]=T[eq]||[]).push({f,J})});return H}
/* Compañeros de 22+ minutos que jugaban antes y faltaron en los últimos 3: con el ausente todavía afuera el cambio siguió 96 de 118 veces; si volvió, 6 de 12 */
function ausentes(H,T,id,eq,F){const G=(T&&T[eq])||[],R=G.filter(g=>F.includes(g.f)),A=G.filter(g=>g.f<F[0]).slice(-12),out=[];if(R.length<F.length||A.length<5)return out;new Set(A.flatMap(g=>Object.keys(g.J))).forEach(c=>{if(c==id||!H[c]||H[c].eq!=eq)return;const u=A.filter(g=>g.J[c]),m=u.reduce((s,g)=>s+g.J[c],0)/(u.length||1);if(u.length>=A.length*.5&&m>=22&&R.every(g=>!g.J[c]))out.push({n:H[c].n,m:Math.round(m)})});return out.sort((a,b)=>b.m-a.m).slice(0,2)}
/* Qué jugar. Al que empezó a tirar de tres, 1+ intentado (79% volvió a tirar). Al que juega más, los puntos que hizo sí o sí en los 3, con un colchón */
function sugiere(k,c,d){const med=(A,z)=>A.reduce((s,x)=>s+x[z],0)/A.length;if(k=="t3")return{k:"fg3a",N:1};for(const[z,min]of[["pts",8],["reb",4],["ast",3]]){const p=Math.min(...c.map(x=>x[z])),N=z=="pts"?Math.floor(p*.85):p-1;if(p>=min&&N>=med(d,z)*1.05)return{k:z,N}}return null}
function cambios(H,hoy,T){const med=(A,k)=>A.reduce((s,x)=>s+x[k],0)/A.length,out=[];Object.keys(H).forEach(id=>{const o=H[id],ult=o.v[o.v.length-1];if(!ult||Date.parse(hoy)-Date.parse(ult.f)>8*864e5)return;const u=A=>A.map(x=>[x.m,x.t,x.min]),fa=A=>A.every(x=>x.eq==o.eq)?ausentes(H,T,id,o.eq,A.map(x=>x.f)):[];
const P=o.v.filter(x=>x.min>=10),a=P.slice(-3),b=P.slice(0,-3);if(b.length>=6){const an=med(b,"t"),ah=med(a,"t");if(an<=1&&ah>=an+.7&&a.filter(x=>x.t>0).length>=2){out.push({k:"t3",n:o.n,eq:o.eq,an:+an.toFixed(1),ah:+ah.toFixed(1),u:u(P.slice(-5)),fa:fa(a),sg:sugiere("t3",a,b)});return}}
const c=o.v.slice(-3),d=o.v.slice(0,-3);if(d.length>=6){const an=med(d,"min"),ah=med(c,"min");if(ah>=22&&ah>=an+8&&c.every(x=>x.min>=an+3))out.push({k:"min",n:o.n,eq:o.eq,an:Math.round(an),ah:Math.round(ah),u:u(c),fa:fa(c),sg:sugiere("min",c,d)})}});
return out.sort((x,y)=>x.k==y.k?(y.ah-y.an)-(x.ah-x.an):x.k=="t3"?-1:1)}
/* Parte de lesionados de ESPN: {nombre: "out" | "duda"} */
function parteEspn(I){const R=[];((I||{}).injuries||[]).forEach(t=>(t.injuries||[]).forEach(x=>{const n=(x.athlete||{}).displayName;if(n)R.push([n,/day|quest|doubt|prob/i.test(x.status||"")?"duda":"out"])}));return n=>(R.find(r=>sameName(r[0],n))||[])[1]||""}
/* La jugada armada: 2 patas, primero los que casi nunca tiraban (hasta 0,7 por partido; a los otros la casa ya les paga poco) y después los que juegan más con el compañero todavía afuera */
function cambioJugada(X){const ok=X.filter(x=>x.sg&&!x.es&&!(x.k=="t3"&&x.an>.7)&&!(x.fa||[]).some(a=>a.e!="out")),v=[...ok.filter(x=>x.k=="t3"),...ok.filter(x=>x.k=="min"&&x.fa&&x.fa.length&&x.sg.k=="pts"),...ok.filter(x=>x.k=="min"&&x.fa&&x.fa.length&&x.sg.k!="pts")];return v.slice(0,2)}
/* Quintetos oficiales de la NBA (00_daily_lineups): {equipo:[los cinco]} solo de los equipos ya confirmados */
function quintetos(D){const R={};((D||{}).games||[]).forEach(g=>["awayTeam","homeTeam"].forEach(k=>{const t=g[k]||{},P=(t.players||[]).filter(p=>p.position&&/^confirmed$/i.test(p.lineupStatus||""));if(P.length==5)R[ESPT[t.teamAbbreviation]||t.teamAbbreviation]=P.map(p=>p.playerName)}));return R}
/* Marca titular o suplente en la tabla según esos quintetos, sin perder los minutos. Devuelve cuántas líneas cambió */
function ponQuintetos(rows,Q){let n=0;(rows||[]).forEach(p=>{const L=Q[p.eq];if(!L)return;const m=(String(p.mn||"").match(/\d+(?:[.,]\d+)? min/)||[""])[0],v=[m,L.some(x=>sameName(x,p.n))?"titular confirmado":"suplente"].filter(Boolean).join(", ");if(v!=p.mn){p.mn=v;n++}});return n}
/* Titulares que el robot leyó aparte (titulares.json): los pone sobre las líneas si son de la misma jornada. Los oficiales de la NBA valen siempre;
   los de LudoProps, solo si son más nuevos que las líneas */
function conTitulares(d,T){if(!d||!d.r||!T||T.fecha!==d.fecha)return d;ponQuintetos(d.r,T.q||{});if(T.ts>d.ts){const m=T.mn||{};d.r.forEach(p=>{if(m[p.n]&&!(T.q||{})[p.eq])p.mn=m[p.n]})}return d}
/* Titulares de un partido (summary de ESPN), listos para paliza(). hasta = minuto de corte, para probar con partidos viejos */
function titulares(S,hasta){const V=vistos(S),T=hasta||1e9,ah=Math.min(V.ahora,T),X={};(((S||{}).boxscore||{}).players||[]).forEach(t=>{const x=(t.statistics||[])[0]||{},L=x.labels||[];(x.athletes||[]).forEach(a=>{X[a.athlete.id]={ac:a.active,g:k=>num((a.stats||[])[L.indexOf(k)])||0}})});
return{t:ah,J:V.J.filter(a=>a.st).map(a=>{const E=a.E.filter(e=>e.t<=T),u=E[E.length-1],x=X[a.id];if(!u||!x)return null;const af=ah-u.t;return{n:a.n,eq:a.eq,af:Math.round(af),fuera:u.out||(!x.ac&&af>=4)?1:0,v:{pts:x.g("PTS"),reb:x.g("REB"),ast:x.g("AST")}}}).filter(Boolean)}}
/* Texto del aviso: [título, cuerpo] */
function palizaTxt(x,m){const co=v=>String(v).replace(".",","),N={pts:"pts",reb:"reb",ast:"ast"};return["🧹 Paliza: "+corto(m.a)+" "+m.pa+" - "+corto(m.b)+" "+m.pb,
x.J.map(j=>j.n.split(" ").slice(1).join(" ")+": "+(x.lineas?"menos "+j.p.map(p=>co(p.l)+" "+N[p.pk]).join(", "):"lleva "+j.v.pts+" pts, "+j.v.reb+" reb, "+j.v.ast+" ast")).join("\n")+"\nTitulares de "+corto(x.eq)+" sentados. Son líneas del descanso: Betano puede haberlos sacado."]}
/* Partido terminado: descanso más largo de cada uno y si las señales acertaron. H = historial {id:{h:[[descanso,min,titular]]}} */
function rotDe(V){return V.J.map(a=>{let g=0,l=a.E[0].t;a.E.forEach(x=>{g=Math.max(g,x.t-l);l=Math.max(l,x.t)});return{id:a.id,n:a.n,eq:a.eq,g:+g.toFixed(1),m:a.m,st:a.st}})}
const rotP=h=>{h=h.slice(-10);return[Math.max(...h.map(x=>x[0])),Math.round(h.reduce((a,x)=>a+x[1],0)/h.length),h.length]};
function medirNV(V,rot,nov,med,ini){const add=(k,no)=>{const m=med[k]=med[k]||[0,0];m[1]++;if(no)m[0]++};V.J.forEach(a=>{const R=(rot||{})[a.id];
if(R&&R[2]>=5&&R[1]>=14)[["h1",1],["h3",3],["h5",5]].forEach(([k,ex])=>{let l=a.E[0].t,hit=null;for(const x of a.E.map(e=>e.t).concat(1e9)){if(x-l>R[0]+ex){hit=l+R[0]+ex;break}l=Math.max(l,x)}if(hit!=null&&hit<40&&hit<V.ahora)add(k,!a.E.some(e=>e.t>hit))});
const vis={};(nov||[]).filter(x=>x.k!="si"&&x.ts>=ini&&x.ts<ini+3.2*36e5&&sameName(x.n,a.n)).forEach(x=>{if(vis[x.k])return;vis[x.k]=1;add(x.k,!a.E.some(e=>!e.out&&e.w>x.ts+90000))})});return med}
/* 🎟️ Cómo gana Jhoan. X = [{st: apostado, co: cobrado, q: cuota, n: patas, cash: cerró, pr: premio completo, sal: 1 habría salido, 0 no, null no se sabe}] ya terminados.
   Los que cerró por lo mismo que puso (± 2%) son devoluciones: no dicen nada y no entran en los grupos. */
const BQ=[[0,5,"Cuota hasta 5"],[5,15,"De 5 a 15"],[15,40,"De 15 a 40"],[40,1e9,"Más de 40"]];
function estilo(X){const Z=()=>({n:0,ap:0,co:0,v:0}),sum=(o,x)=>{o.n++;o.ap+=x.st;o.co+=x.co;if(x.co>x.st)o.v++;return o},dev=x=>(x.cash||x.dev)&&x.st>0&&Math.abs(x.co-x.st)<=x.st*.02,R=X.filter(x=>!dev(x)),T=R.reduce(sum,Z()),mej=R.slice().sort((a,b)=>(b.co-b.st)-(a.co-a.st)),cz=R.filter(x=>x.cash),cs=cz.filter(x=>x.sal!=null);
const gr=(L,f)=>L.map(([a,b,t])=>({t,...R.filter(x=>f(x)>=a&&f(x)<b).reduce(sum,Z())})).filter(g=>g.n);
return{n:T.n,ap:T.ap,co:T.co,v:T.v,res:T.co-T.ap,dev:X.length-R.length,mej,top:mej[0]?mej[0].co-mej[0].st:0,cerro:cz.reduce(sum,Z()),fin:R.filter(x=>!x.cash).reduce(sum,Z()),
vs:{n:cs.length,co:cs.reduce((a,x)=>a+x.co,0),si:cs.reduce((a,x)=>a+(x.sal?x.pr:0),0),sal:cs.filter(x=>x.sal).length},cuota:gr(BQ,x=>x.q||0),patas:gr([[1,3,"1 o 2 patas"],[3,5,"3 o 4 patas"],[5,99,"5 o más patas"]],x=>x.n)}}
/* 👕 Camiseta real de cada partido. colorCamiseta: de los píxeles del pecho saca [fondo, número]; camisetaDe: la de esa fecha o, sin fecha, la del próximo partido */
const hx=c=>"#"+c.map(v=>Math.round(v).toString(16).padStart(2,"0")).join(""),lumi=h=>{const[r,g,b]=[1,3,5].map(i=>{const v=parseInt(h.slice(i,i+2),16)/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b},contra=(a,b)=>{const x=lumi(a),y=lumi(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
function colorCamiseta(P){const G=new Map();for(const p of P){const k=p.map(v=>v>>5).join();const g=G.get(k)||{n:0,s:[0,0,0]};g.n++;p.forEach((v,i)=>g.s[i]+=v);G.set(k,g)}
const Q=[...G.values()].map(g=>({n:g.n,c:g.s.map(v=>v/g.n)})).sort((a,b)=>b.n-a.n),dis=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),J=[];
for(const q of Q){const j=J.find(j=>dis(j.c,q.c)<60);if(j)j.n+=q.n;else J.push({n:q.n,c:q.c})}J.sort((a,b)=>b.n-a.n);if(!J.length)return null;
let f=J[0].c;if(Math.min(...f)>165&&Math.max(...f)-Math.min(...f)<28)f=[250,250,250];const F=hx(f),o=J.slice(1).find(j=>j.n>P.length*.03&&contra(hx(j.c),F)>=3);const gris=c=>Math.max(...c)-Math.min(...c)<30;if(!o||gris(o.c))return[F,lumi(F)>.4?(claraCam(F)?null:"#16181d"):"#ffffff"];return[F,hx(o.c)]} // sin un color claro para el número: null = el del equipo
const claraCam=F=>lumi(F)>.6;
function camisetaDe(C,eq,fecha,hoy){const d=(C&&C.d)||{};if(fecha)return d[fecha+"|"+eq]||null;const k=Object.keys(d).filter(k=>k.slice(11)==eq&&k.slice(0,10)>=hoy).sort()[0];return k?d[k]:null}
/* ¿La lectura trae líneas firmes? Una jornada normal tiene cientos con 60%+ */
const sana=r=>(r||[]).filter(p=>p.u>=60).length>=40;
/* Lo de antes, más lo nuevo que no estaba; lo repetido queda con los datos nuevos */
const juntarLineas=(a,b)=>{const k=p=>p.n+"|"+pkOf(p)+"|"+p.l,m=new Map(a.map(p=>[k(p),p]));b.forEach(p=>m.set(k(p),p));return[...m.values()]};
const MINQ=1.25,CXN={c:{}};
function trio(rows,casa){const b={},CA=caDe(casa),qq=p=>casa=="b365"?p.c3:p.cb;(rows||[]).forEach((p,i)=>{const pk=pkOf(p),mx=p.mx;if(!(CA[pk]||/^1q_/.test(pk))||!(qq(p)>=MINQ)||p.les||(mx&&mx.vu==0&&mx.aus>=2))return;const c=crudo(p);
if(c<.75&&!(c>=.7&&/titular/.test(p.mn||"")&&num(p.mn)>=25))return;const j=p.id||p.n;if(!b[j]||c>b[j].c)b[j]={i,c,p}});
const A=Object.values(b).sort((x,y)=>y.c-x.c),us=new Set(),out=[];
[["d","Doble",2],["t","Triple",3],["c","De 5",5]].forEach(([k,nm,n])=>{const arma=B=>{const o=[];while(o.length<n){let m=null,mp=-9;for(const x of B){if(o.includes(x)||o.filter(y=>juegoK(y.p)==juegoK(x.p)).length>=2||!entraBetano(o.map(y=>y.p),x.p,casa))continue;const s=x.c-(us.has(x.i)?1:0)+(o.some(y=>seAyudan(CXN,y.p,x.p))?.05:0);if(s>mp){mp=s;m=x}}if(!m)break;o.push(m)}return o};
let o=arma(A);if(o.length<n)o=arma(A.filter(x=>!/^1q_/.test(pkOf(x.p)))); // una de 1º cuarto ocupa el partido entero: si por eso no alcanza, pruebo sin ellas
if(o.length<n)return;out.push({k,nm,L:o.map(x=>x.i),rep:o.filter(x=>us.has(x.i)).length});o.forEach(x=>us.add(x.i))});return out}
/* 🏠 ¿En qué casa conviene esta combinada? Una casa sirve si tiene cuota de todas las patas y las deja juntar */
function casasDe(S){const o={};["betano","b365"].forEach(k=>{const f=S.filter(p=>!((k=="b365"?p.c3:p.cb)>1));o[k]={falta:f,choque:choqueBetano(S,k),q:f.length?0:S.reduce((a,p)=>a*(k=="b365"?p.c3:p.cb),1)};o[k].ok=!f.length&&!o[k].choque.length});
const a=o.betano,b=o.b365;o.mejor=a.ok&&b.ok?(b.q>a.q?"b365":"betano"):a.ok?"betano":b.ok?"b365":null;o.mas=a.ok&&b.ok?Math.max(a.q,b.q)/Math.min(a.q,b.q)-1:0;return o}
/* ⏱️ 1º cuarto de LudoProps (más y menos, cuota de Betano): el historial le saca 15+ puntos a la casa, 6 de sus últimos 10 y titular. Una por jugador.
   La chance es un punto medio entre la casa y el historial: del 8 al 21/12 el historial solo prometía bastante más de lo que salió. */
const q1Pr=x=>(x.ca+.45*(x.ac-x.ca))/100;
function cuarto(q1){const b={};(q1||[]).forEach((x,i)=>{if(x.ac-x.ca<15||x.u10<60||!/titular/.test(x.mn||"")||!(x.q>1.05))return;const e=q1Pr(x)*x.q,j=x.id||x.n;if(!b[j]||e>b[j].e)b[j]={i,e}});return Object.values(b).sort((x,y)=>y.e-x.e).map(x=>x.i)}
/* Doble y triple de 1º cuarto para Betano: una por partido, porque ahí no se juntan */
function cuartoCombos(q1){const I=cuarto(q1),out=[];[["qd","Doble",2],["qt","Triple",3]].forEach(([k,nm,n])=>{const o=[];for(const i of I){if(o.length==n)break;const g=juegoK(q1[i]);if(!o.some(y=>juegoK(q1[y])==g))o.push(i)}if(o.length==n)out.push({k,nm,L:o})});return out}
/* 🤖 Lo que recomienda "Armar apuesta" de LudoProps (más y menos), con cuota de Betano: una por jugador, primero la de más chance según ellos.
   Doble, triple y de 5, una por partido mientras alcance (después dos), respetando a Betano. arm: [{id,n,eq,rv,pk,l,u,q,pr}] */
function armado(arm){const b={};(arm||[]).forEach((x,i)=>{if(!(x.q>1.05)||!x.pr)return;const j=x.id||x.n,s=x.pr;if(!b[j]||s>b[j].s)b[j]={i,s}});return Object.values(b).sort((x,y)=>y.s-x.s).map(x=>x.i)}
function armadoCombos(arm){const I=armado(arm),out=[];[["ad","Doble",2],["at","Triple",3],["ac","De 5",5]].forEach(([k,nm,n])=>{let o=[];for(const mx of [1,2]){o=[];for(const i of I){if(o.length==n)break;const S=o.map(y=>arm[y]);if(S.filter(y=>juegoK(y)==juegoK(arm[i])).length<mx&&entraBetano(S,arm[i]))o.push(i)}if(o.length==n)break}if(o.length==n)out.push({k,nm,L:o})});return out}
/* 🚑 Suben con las bajas de hoy: la proyección de LudoProps supera la línea por 12% o más. sin: [{id,n,eq,fa,min:[proy,cambio],pts,reb,ast,fg3m}] */
function suben(rows,sin){const M={};(sin||[]).forEach(x=>M[x.id]=x);const b={};(rows||[]).forEach((p,i)=>{const s=M[p.id],pk=pkOf(p),v=s&&s[pk];if(!v||!(p.cb>1.05)||p.les||v[1]<=0||p.l<=0)return;const r=v[0]/p.l;if(r<1.12)return;if(!b[p.id]||r>b[p.id].r)b[p.id]={i,r,proy:v[0],mas:v[1],s}});return Object.values(b).sort((x,y)=>y.r-x.r)}
/* Chance honesta de una pata de estas listas: lo que dice la app, bajado a lo que de verdad salió en el Registro (dias = audit.json → dias) */
function ajusteReal(dias){let n=0,g=0,sp=0;Object.values(dias||{}).forEach(d=>{const a=(d.G||{}).n75;if(a){n+=a.n;g+=a.g;sp+=a.sp}});return n>=50&&sp?Math.min(1,g/sp):.92}
/* 📈 Forma reciente: promedio de sus últimos 5 contra su habitual (últimos 20 que trae LudoProps; v va del más viejo al más nuevo) */
function forma(p){const v=(p.v||[]).filter(x=>x!=null&&!isNaN(x));if(v.length<10)return null;const a5=v.slice(-5).reduce((s,x)=>s+x,0)/5,aH=v.reduce((s,x)=>s+x,0)/v.length;if(aH<=0)return null;
const r=a5/aH,dif=a5-aH,lim=Math.max(1,p.l*.1),alta=r>=1.2&&dif>=lim&&a5>p.l,baja=r<=.8&&-dif>=lim&&a5<p.l;return{a5:+a5.toFixed(1),aH:+aH.toFixed(1),d:Math.round((r-1)*100),alta,baja}}
/* 🔼 Sin un compañero importante (data.sx): cómo rindió en los partidos sin él */
const SXK={pts:["pts"],reb:["reb"],ast:["ast"],fg3m:["fg3m"],pa:["pts","ast"],pr:["pts","reb"],ra:["reb","ast"],pra:["pts","reb","ast"]};
function sinComp(p){const s=p.sx,k=SXK[pkOf(p)];if(!s||!k||!s[k[0]])return null;const vals=s[k[0]].map((_,i)=>k.reduce((t,m)=>t+((s[m]||[])[i]||0),0)),n=vals.length;if(n<3)return null;
const sup=vals.filter(x=>x>p.l).length,prom=+(vals.reduce((a,b)=>a+b,0)/n).toFixed(1),con=+k.reduce((t,m)=>t+((s.c||{})[m]||0),0).toFixed(1);
return{x:s.x,n,sup,pc:Math.round(sup/n*100),prom,con,dm:+(s.sm-s.cm).toFixed(1),sube:s.sm-s.cm>=3||prom>=con*1.15}}
function fAj(p){const f=forma(p),s=sinComp(p);let a=0;if(f&&f.alta)a+=2;if(f&&f.baja)a-=3;if(s&&s.pc>=70&&s.prom>p.l)a+=3;if(s&&s.pc<=35)a-=3;return a}
/* 🏠 Cuotas de la pestaña "Diferencias" de LudoProps: completa y actualiza Betano y bet365 en cada línea. dif: [id,pk,l,menos,cb,c3,bplay] */
function conDif(R,dif){if(!dif||!dif.length)return R;const M={},N={};dif.forEach(x=>{(x[3]?N:M)[x[0]+"|"+x[1]+"|"+x[2]]=x});return R.map(p=>{const x=p.id&&M[p.id+"|"+pkOf(p)+"|"+p.l];const y=p.id&&N[p.id+"|"+pkOf(p)+"|"+p.l];if(y&&y[4]>1)p=Object.assign({},p,{cm:y[4]});return x?Object.assign({},p,x[4]>1?{cb:x[4]}:{},x[5]>1?{c3:x[5]}:{},x[6]>1?{bp:x[6]}:{}):p})}
/* ⚡ Cuotas de bet365 al momento (MoviOdds): L = [[equipo, jugador, mercado, línea, cuota del más]]. Devuelve dif con esas cuotas puestas; lo que no viene queda como estaba */
function con365(R,dif,L){if(!L||!L.length)return dif||[];const E={},Q={},T={};(R||[]).forEach(p=>{if(p.id&&!(E[p.eq]=E[p.eq]||{})[p.id])E[p.eq][p.id]=p.n});const out=(dif||[]).map(x=>x.slice()),M={};out.forEach(x=>{if(!x[3])M[x[0]+"|"+x[1]+"|"+x[2]]=x});
L.forEach(x=>{const t=T[x[0]]===undefined?(T[x[0]]=triDe(x[0])):T[x[0]];if(!t||!E[t])return;const k=t+"|"+x[1];if(Q[k]===undefined){const c=Object.keys(E[t]).filter(i=>sameName(E[t][i],x[1]));Q[k]=c.length==1?c[0]:c.find(i=>norm(E[t][i])==norm(x[1]))||null}const id=Q[k];if(!id)return;
const m=M[id+"|"+x[2]+"|"+x[3]];if(m)m[5]=x[4];else{const y=[id,x[2],x[3],0,0,x[4],0];M[id+"|"+x[2]+"|"+x[3]]=y;out.push(y)}});return out}
/* ⏱️ 1º cuarto en bet365: dos patas por partido que juntas paguen entre 1,70 y 2,20 (pedido de Jhoan: 1,80/2 por partido, todos los partidos).
   Titulares de la misma jornada, dos jugadores distintos. La chance es mitad lo que dice la cuota y mitad lo que hizo en sus últimos. rows = líneas de la app, dif = con cuotas */
function q1Dobles(rows,dif){const B={},J={};(rows||[]).forEach(p=>{const pk=pkOf(p);if(!/^1q_/.test(pk)||p.les||!/titular/.test(p.mn||"")||(p.v||[]).length<8)return;if(!B[p.id+"|"+pk])B[p.id+"|"+pk]=p});
(dif||[]).forEach(d=>{const p=!d[3]&&d[5]>=1.15&&d[5]<=1.95&&B[d[0]+"|"+d[1]];if(!p)return;const v=p.v.slice(-20),h=(v.filter(z=>z>d[2]).length+1)/(v.length+2);if(h<.55)return;const g=juegoK(p);(J[g]=J[g]||[]).push({n:p.n,id:p.id,eq:p.eq,rv:p.rv,fecha:p.fecha,pk:d[1],l:d[2],q:d[5],hi:v.filter(z=>z>d[2]).length,de:v.length,pr:(h+.93/d[5])/2})});
return Object.keys(J).map(g=>{let m=null;const X=J[g];for(let i=0;i<X.length;i++)for(let k=i+1;k<X.length;k++){if(X[i].id==X[k].id)continue;const q=X[i].q*X[k].q,pr=X[i].pr*X[k].pr;if(q<1.7||q>2.2)continue;if(!m||pr*q>m.pr*m.q)m={g,P:[X[i],X[k]],q,pr}}return m}).filter(Boolean)}
function adjuntar(R,d){R=conDif(R,d&&d.dif);const mx=(d&&d.mx)||{},sx=(d&&d.sx)||{};return R.map(p=>(mx[p.n]||sx[p.n])?Object.assign({},p,mx[p.n]?{mx:mx[p.n]}:{},sx[p.n]?{sx:sx[p.n]}:{}):p)}
function an(p,casa){casa=casa||"todas";const al=[],pro=[],cr=CR[p.cr]||0,tw=p.tn>=8?.25:.1,mod=p.mod||p.u,ia=p.ia,pk=pkOf(p);
let cons=(p.u*.4+p.t*tw+mod*.25+cr*1.5)/(.4+tw+.25)+cr-(p.b2b?6:0)-(p.rot?6:0)-(p.les?8:0)+(p.h2n>=5?(p.h2-50)*.08:0)+dvpAj(p);
if(ia)cons+=Math.max(-15,Math.min(15,ia.ajuste||0));
const up=Math.round((p.b3||0)*14+(p.c>=3?25:p.c>=2?12:0)+(p.dvp&&p.dvp<=10?15:0)+(cr>=7?8:0));
if(p.tn<8)al.push("Muestra chica ("+p.tn+" partidos)");if("CDEF".indexOf(p.cr)>=0)al.push("Cruce "+p.cr);
const mx=p.mx,vuelve=mx&&mx.aus>=2&&mx.vu<=2,fuera=mx&&mx.vu==0&&mx.aus>=2,baja=mx&&mx.ms>=20&&mx.vu>=1&&mx.m3<mx.ms*.8;
if(vuelve)al.push("Vuelve de lesión ("+mx.aus+" afuera, "+mx.vu+" jugado"+(mx.vu==1?"":"s")+")");if(fuera)al.push("No jugó los últimos "+mx.aus);if(baja)al.push("Minutos en baja ("+mx.m3+" vs "+mx.ms+")");
if(p.b2b)al.push("B2B ayer");if(p.les)al.push("Lesión: "+p.les);if(p.rot)al.push("Rol de rotación");if(p.dvp>=21)al.push("Rival defiende bien ("+p.dvp+"º de 30)");
if(ia&&ia.impacto=="desfavorable")al.push("Claude: contexto en contra");
const FO=forma(p),SC=sinComp(p);cons+=(FO&&FO.alta?3:0)-(FO&&FO.baja?4:0)+(SC&&SC.pc>=70&&SC.prom>p.l?4:0)-(SC&&SC.pc<=35?4:0);
if(FO&&FO.baja)al.push("Forma en baja ("+FO.a5+" en sus últimos 5 vs "+FO.aH+")");if(FO&&FO.alta)pro.push("📈 en alza: "+FO.a5+" en sus últimos 5 vs "+FO.aH+" habitual");
if(SC&&SC.sube)pro.push("🔼 sube su rol: falta "+SC.x+(SC.dm>=1?" (+"+SC.dm+" min)":""));if(SC&&SC.pc>=70&&SC.prom>p.l)pro.push("sin "+SC.x+": superó en "+SC.sup+" de "+SC.n+" (promedia "+SC.prom+")");if(SC&&SC.pc<=35)al.push("Sin "+SC.x+" rinde menos ("+SC.sup+" de "+SC.n+")");
const st=!p.mn||/titular/i.test(p.mn),mi=p.mn?num(p.mn):99;if(mi<20)al.push("Pocos minutos ("+mi+")");
if(p.u>=65)pro.push("acierta "+p.u+"% en sus últimos "+(p.un||10));if(p.dvp&&p.dvp<=10)pro.push("rival defiende mal ("+p.dvp+"º)");if(p.b3==3)pro.push("superó la línea en sus últimas 3");if(p.mod>=60)pro.push("modelo "+p.mod+"%");
if(p.h2n>=5&&p.h2>=65)pro.push("vs este rival "+p.h2+"% ("+p.h2n+")");if(ia&&ia.impacto=="favorable")pro.push("Claude: contexto a favor");
cons=Math.round(cons);
/* Por qué no llega a ✅ (criterio estricto) */
const no=[],q=cuotaDe(p,casa),pr=prob(p),ev=q?pr*q-1:null;
if(cons<72)no.push("consistencia "+cons+" (pide 72)");
if(p.u<65)no.push("últimos "+p.u+"% (pide 65%)");
if(p.t<60||p.tn<10)no.push("temporada "+p.t+"% en "+p.tn+" (pide 60% en 10+)");
if(p.mod&&p.mod<50)no.push("modelo "+p.mod+"% (pide 50%)");
if(!p.mod)no.push(p.oa?"sin el modelo de LudoProps (caída): va solo con % de partidos":"LudoProps no da modelo para esta línea");
if(VOL[pk]&&(p.u<80||p.t<75))no.push("mercado volátil (números chicos): pide 80% últimos y 75% temporada");
if(cr<3&&!p.oa)no.push("cruce "+p.cr);if(FO&&FO.baja)no.push("viene en baja: promedia "+FO.a5+" en sus últimos 5 vs "+FO.aH+" habitual");if(SC&&SC.pc<=35)no.push("falta "+SC.x+" y sin él superó solo "+SC.sup+" de "+SC.n);
if(!st||mi<28)no.push(mi<99&&mi<28?"juega "+mi+" min (pide 28+)":"minutos o rol inciertos");
if(p.les)no.push("lesión");if(p.dvp>=26&&p.u<85)no.push("el rival es de los 5 que mejor defienden ese mercado ("+p.dvp+"º): pide 85% últimos");if(vuelve)no.push("vuelve de lesión: la racha es de antes");if(fuera)no.push("se perdió los últimos "+mx.aus+" partidos");if(baja)no.push("minutos en baja ("+mx.m3+" en sus últimos 3 vs "+mx.ms+" de promedio)");
if(p.l<1&&!q&&(p.u<80||p.t<70))no.push("línea 0,5 sin cuota: pide 80% últimos y 70% temporada");
/* ⏱️ 1º cuarto: LudoProps no da modelo ni cuotas, así que tiene su propia regla (medida en el Registro: con 70%+ salió 72%, 21 de 29) */
if(/^1q_/.test(pk)){no.length=0;if(pr<.70)no.push("1º cuarto: la app le da "+Math.round(pr*100)+"% (pide 70%)");if(p.u<70)no.push("últimos "+p.u+"% (pide 70%)");if(p.t<60||p.tn<10)no.push("temporada "+p.t+"% en "+p.tn+" (pide 60% en 10+)");
if(p.les)no.push("lesión");if(vuelve)no.push("vuelve de lesión");if(fuera)no.push("se perdió los últimos "+mx.aus);if(baja)no.push("minutos en baja");if(FO&&FO.baja)no.push("viene en baja");if(p.dvp>=26)no.push("rival top-5 defendiendo ese mercado");}
if(casa=="bet365"){const b=b365(p);if(!b.exact)no.push("bet365 no ofrece "+b.N+"+ (mirá la alternativa)")}
if(casa=="betano"&&!p.cb&&!MAIN[pk])no.push("Betano no publicó esta línea");
if(ev!=null&&ev<0)no.push("la cuota "+q+" no paga lo que vale ("+Math.round(pr*100)+"% estimado)");
if(ia&&ia.impacto=="desfavorable")no.push("Claude ve el contexto en contra");
if(ev!=null&&ev>=0.05)pro.push("cuota con valor (+"+Math.round(ev*100)+"%)");
if(!pro.length)pro.push("sin señales fuertes");
const k=!no.length&&(al.length<=1||(/^1q_/.test(pk)&&al.length<=2))?"ok":cons>=55&&al.length<=2?"dud":up>=45?"up":"no";
/* 💎 Top: además pasa el criterio súper estricto */
const top=k=="ok"&&!!CORE[pk]&&p.u>=70&&p.mod>=55&&!(p.dvp>=21);
return{cons,up,al,pro,no,k,pr,ev,top}}
/* Clasifica todo el día: una sola ✅ por jugador (la mejor); las demás bajan a 🟡 */
function clasificar(rows,casa){const A=rows.map(p=>an(p,casa)),best={};
rows.forEach((p,i)=>{if(A[i].k!="ok")return;const j=p.id||p.n,b=best[j];if(b==null||(A[i].top&&!A[b].top)||(A[i].top==A[b].top&&A[i].cons>A[b].cons))best[j]=i});
rows.forEach((p,i)=>{if(A[i].k=="ok"&&best[p.id||p.n]!==i){A[i].k="dud";A[i].top=false;A[i].no=["ya hay una ✅ mejor de este jugador (se mueven juntas)"]}});return A}
/* Hora de Argentina */
function artParts(d){const f=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Argentina/Buenos_Aires",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(d||new Date());const o={};f.forEach(x=>o[x.type]=x.value);return{fecha:o.year+"-"+o.month+"-"+o.day,h:+o.hour%24,mi:+o.minute}}
/* 🕘 La NBA publica 21:30 y la pelota se mueve ~10 minutos después. Solo para mostrar: por dentro todo sigue con la hora oficial */
function salto(h){const m=/^(\d{1,2}):(\d{2})$/.exec(h||"");if(!m)return h||"";const t=(+m[1]*60+ +m[2]+10)%1440;return("0"+Math.floor(t/60)).slice(-2)+":"+("0"+t%60).slice(-2)}
function startOf(fecha,hora){if(!fecha||!/^\d{1,2}:\d{2}$/.test(hora||""))return null;const[h,m]=hora.split(":").map(Number);const t=new Date(fecha+"T"+("0"+h).slice(-2)+":"+("0"+m).slice(-2)+":00-03:00");if(h<6)t.setUTCDate(t.getUTCDate()+1);return t}
/* En vivo: columnas del box score */
const COLS={min:/^(min|mins|minutos)$/i,pts:/^(pts|puntos|pt)$/i,reb:/^(reb|rebotes|tr|trb)$/i,ast:/^(ast|asis|asist|asistencias|as)$/i,stl:/^(stl|rob|robos|st)$/i,blk:/^(blk|blq|bloq|bloqueos|tap)$/i,tov:/^(tov|to|p[ée]r|p[ée]rdidas)$/i,pf:/^(pf|fp|fal|faltas|f)$/i,fg3:/^(3pm?|3pt|3p|triples|tri|3pm-a|3p\s*m-a)$/i,fg3a:/^(3pa|3pi|triples int)$/i,fg:/^(fg|tc|tiros|fgm-a|fg\s*m-a|tcc)$/i,fga:/^(fga|tci)$/i,ft:/^(ft|tl|ftm-a|tl\s*m-a)$/i,fta:/^(fta|tli)$/i};
function colIdx(h){const o={};h.forEach((x,i)=>{const t=String(x).trim();for(const k in COLS){if(o[k]==null&&COLS[k].test(t))o[k]=i}});return o}
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z ]/g," ").replace(/\s+/g," ").trim();
/* Mismo jugador (docs/comun.js): con apodos (Moe = Moritz Wagner) y sin mezclar parecidos (Marcus ≠ Mark Williams, Jalen ≠ Jaleel Johnson) */
const sameName=(a,b)=>COMUN.persona(a,b)>=2;
function splitMA(v){const m=String(v).match(/(\d+)\s*[-/]\s*(\d+)/);return m?[+m[1],+m[2]]:[num(v),null]}
function liveStat(row,ci,pk){const g=k=>ci[k]!=null?row[ci[k]]:null;const n=k=>num(g(k));
const fg3=g("fg3")!=null?splitMA(g("fg3")):[0,null],fg=g("fg")!=null?splitMA(g("fg")):[0,null],ft=g("ft")!=null?splitMA(g("ft")):[0,null];
const S={pts:n("pts"),reb:n("reb"),ast:n("ast"),stl:n("stl"),blk:n("blk"),tov:n("tov"),pf:n("pf"),fg3m:fg3[0],fg3a:ci.fg3a!=null?n("fg3a"):fg3[1],fgm:fg[0],fga:ci.fga!=null?n("fga"):fg[1],ftm:ft[0],fta:ci.fta!=null?n("fta"):ft[1]};
S.sb=S.stl+S.blk;S.pb=S.pts+S.blk;S.prb=S.pts+S.reb+S.blk;S.dd=[S.pts,S.reb,S.ast,S.stl,S.blk].filter(x=>x>=10).length>=2?1:0;S.td=[S.pts,S.reb,S.ast,S.stl,S.blk].filter(x=>x>=10).length>=3?1:0;S.pa=S.pts+S.ast;S.pr=S.pts+S.reb;S.pra=S.pts+S.reb+S.ast;S.ra=S.reb+S.ast;S.fg2m=S.fgm-S.fg3m;S.fg2a=S.fga!=null&&S.fg3a!=null?S.fga-S.fg3a:null;
const mv=String(g("min")||"");const mm=mv.match(/(\d+):(\d+)/);S.min=mm?+mm[1]+(+mm[2])/60:num(mv);
return pk in S?{v:S[pk],min:S.min,pf:S.pf,...(pk=="dd"||pk=="td"?{tri:[S.pts,S.reb,S.ast]}:{})}:null}
function liveFind(p,live){if(!live||!live.games)return null;for(const pasada of [1,2]){let hay=null,quien=null;for(const gm of live.games){if(gm.m&&gm.m.a&&gm.a&&![gm.a,gm.b].includes(gm.m.a)&&![gm.a,gm.b].includes(gm.m.b))continue;for(const tb of gm.tablas||[]){const ci=colIdx(tb.h||[]);if(ci.pts==null&&ci.reb==null&&ci.ast==null)continue;
if(p.eq&&tb.eq&&p.eq!=tb.eq)continue;const R=tb.rows||[];for(let ri=0;ri<R.length;ri++){const r=R[ri],nm=String(r[0]).replace(/\s+(PG|SG|SF|PF|C|G|F)$/,"");if(pasada==1?norm(nm)==norm(p.n):sameName(nm,p.n)){const s=liveStat(r,ci,pkOf(p));if(!s)continue;const x=Object.assign(s,{gm,enc:tb.enc?tb.enc[ri]:null});if(pasada==1)return x;
if(quien!=null&&quien!=norm(nm))return null;/* dos jugadores posibles: no adivino */if(!hay){hay=x;quien=norm(nm)}}}}}if(hay)return hay}return null}
function liveEstado(p,s){if(!s||s.v==null)return{e:"⚪",t:"sin datos"};const fin=/final/i.test(s.gm.cabeza||"");const exp=num(p.mn)||32;
const w=Math.min(1,(s.min||0)/24),jg=s.gm&&s.gm.m&&(s.gm.m.det||s.gm.m.est)?minJ(s.gm.m):null,rest=Math.max(0,exp-(s.min||0),jg!=null&&jg<48&&!fin?(48-jg)*exp/48:0),proj=s.min>0?s.v+rest*(w*s.v/s.min+(1-w)*p.l/exp):null;
if(fin&&+s.v===+p.l)return{e:"⚪",t:"devuelta ("+s.v+")",proj,dev:1};if(s.v>p.l)return{e:"✅",t:"cumplida ("+s.v+")",proj};if(fin)return{e:"❌",t:"no llegó ("+s.v+")",proj};
const mg=Math.max(.5,p.l*.1),e=proj==null?"🟡":proj>=p.l+mg?"🟢":proj>p.l-mg?"🟡":"🔴";return{e,t:s.v+" de "+p.l+"+ · "+(s.min?Math.round(s.min)+" min":"sin minutos")+(s.pf>=4?" · ⚠ "+s.pf+" faltas":"")+(proj!=null?" · proyecta "+proj.toFixed(1):""),proj}}
/* Minutos de juego transcurridos según el detalle del marcador ("3º cuarto · 4:57", "Entretiempo", "Prórroga 1 · 2:10") */
function minJ(m){const d=String((m&&m.det)||""),e=String((m&&m.est)||"");if(/final/i.test(e+d))return 48;if(/entretiempo/i.test(e+d))return 24;
const p=+((d.match(/(\d)º cuarto/)||[])[1]||0),po=+((d.match(/Prórroga (\d)/)||[])[1]||0);let c=12;const mm=d.match(/(\d+):(\d+)/),ss=d.match(/·\s*(\d+(?:\.\d+)?)\s*$/);
if(mm)c=+mm[1]+ +mm[2]/60;else if(ss)c=+ss[1]/60;if(po)return 48+(po-1)*5+(5-Math.min(5,c));if(!p)return 0;return(p-1)*12+(12-Math.min(12,c))}
/* ⬇️ Under: el espejo de la línea "más de". Probabilidad y motivos */
function anU(p){const pk=pkOf(p),pu=100-(p.u||0),pt=100-(p.t||0),pm=p.mod?100-p.mod:pu,mx=p.mx,baja=mx&&((mx.ms>=20&&mx.vu>=1&&mx.m3<mx.ms*.8)||(mx.aus>=2&&mx.vu<=2));
let pr=(pu+pt+pm)/300-dvpAj(p)/100+(baja?.03:0);pr=Math.max(0,Math.min(.97,pr));
const no=[],pro=[];if(pu<70)no.push("últimos "+pu+"% (pide 70%)");if(pt<65||p.tn<10)no.push("temporada "+pt+"% en "+p.tn+" (pide 65% en 10+)");if(p.mod&&pm<55)no.push("modelo "+pm+"% (pide 55%)");
if(p.l<1&&pu<85)no.push("menos de 0,5 = cero: pide 85%");if(p.les)no.push("lesión: puede no jugar");if(p.dvp&&p.dvp<=5)no.push("el rival es de los que peor defienden ese mercado ("+p.dvp+"º)");if(/^1q_/.test(pk)&&pu<75)no.push("1º cuarto: pide 75%");const FO=forma(p),SC=sinComp(p);if(FO&&FO.alta)no.push("viene en alza ("+FO.a5+" en sus últimos 5)");if(FO&&FO.baja){pro.push("📉 en baja: "+FO.a5+" vs "+FO.aH);pr=Math.min(.97,pr+.02)}if(SC&&SC.pc>=65)no.push("falta "+SC.x+" y sin él la superó "+SC.sup+" de "+SC.n);if(SC&&SC.pc<=25&&SC.n>=4){pro.push("sin "+SC.x+" quedó debajo "+(SC.n-SC.sup)+" de "+SC.n);pr=Math.min(.97,pr+.02)}
if(pu>=70)pro.push("no la superó en "+pu+"% de sus últimos "+(p.un||10));if(p.dvp>=21)pro.push("rival defiende bien ("+p.dvp+"º)");if(baja)pro.push("viene con minutos en baja");if(p.mod&&pm>=60)pro.push("modelo "+pm+"%");
return{k:no.length?"no":"ok",pr,no,pro}}
/* ⚡ Ideas en vivo: proyección de cada jugador con lo que lleva (la usan la web y el robot, que las anota para el Registro) */
/* Chance de que una pata del ticket salga, mirando lo que lleva y lo que proyecta. base = lo que dice la cuota (para lo que no empezó).
   e: {e,v,n,proj,min,anul}; p: {pk,l,u} */
const PTS={pts:1,pra:1,pr:1,pa:1,pb:1,prb:1};
/* 1º cuarto en juego: chance de sumar lo que falta en los minutos que quedan (en el banco, bastante menos) */
function q1Queda(e,p){const paso=p.pk=="1q_pts"?2:1,f=(Math.floor(p.l)+1-e.v)/paso;if(f<=0)return p.u?0:1;
const la=(p.l+.3)/12*Math.max(0,e.rest)*(e.enc===0?.3:1)/paso,al=k=>{let t=Math.exp(-la),ac=t;for(let i=1;i<k;i++){t*=la/i;ac+=t}return 1-ac};
const P=(al(Math.max(1,Math.floor(f)))+al(Math.max(1,Math.ceil(f))))/2;return p.u?1-P:P} // 3 puntos: un triple o dos canastas
/* Doble-doble y triple-doble en vivo: chance de llegar a 10 en cada rubro con los minutos que le quedan */
function triQueda(e,p){const q=Math.max(0,34*(48-e.gm)/48),PR=[.35,.2,.17],P=e.tri.map((v,j)=>{if(v>=10)return 1;const la=q*(v+PR[j]*10)/(e.min+10);let t=Math.exp(-la),ac=t;for(let i=1;i<10-v;i++){t*=la/i;ac+=t}return Math.max(0,1-ac)}),[a,b,c]=P;return p.pk=="td"?a*b*c:a*b+a*c+b*c-2*a*b*c}
function pataPr(e,p,base){if(e.tri&&e.min>=8&&e.gm!=null&&e.e!="✅"&&e.e!="❌"&&!e.anul)return triQueda(e,p);if(e.anul||e.e=="✅")return 1;if(e.e=="❌")return 0;if(e.v!=null&&e.rest!=null&&/^1q_/.test(p.pk||""))return q1Queda(e,p);if(e.v==null||e.proj==null||!e.min)return base;
const k=p.u?Math.floor(p.l)-e.v+1:e.n-e.v;if(k<=0)return p.u?0:1;const mu=Math.max(.05,e.proj-e.v);let P;
if(PTS[p.pk])P=1-Phi((k-.5-mu)/Math.sqrt(1.9*mu+Math.pow(.18*mu,2)));else{let t=Math.exp(-mu),ac=t;for(let i=1;i<k;i++){t*=mu/i;ac+=t}P=1-ac}
if(p.u)P=1-P;const w=Math.min(1,e.min/18);return Math.max(.005,Math.min(.98,w*P+(1-w)*base))}
/* Chance del ticket entero. Sin cuota uso 60% por pata; con cuota, lo que ella implica menos el margen de la casa (~5% por pata) */
function ticketPr(E,patas,cuota){const n=E.filter(e=>!e.anul).length||1,base=cuota>1?Math.max(.02,Math.min(.95,Math.pow(cuota,-1/n)*.95)):.6;return E.reduce((a,e,i)=>a*pataPr(e,patas[i],base),1)}
function Phi(z){const t=1/(1+.2316419*Math.abs(z)),d=.3989423*Math.exp(-z*z/2),p=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p}
function ideasJuego(data,g,m){m=m||{};const per=+((String(m.det||"").match(/(\d)º/)||[])[1]||1),dif=Math.abs((+m.pa||0)-(+m.pb||0));
const vistos = {}, out = [];
    data.forEach(p => {
      const pk = pkOf(p); if (!CORE[pk] || (p.eq != g.a && p.eq != g.b) || !p.v || p.v.length < 8) return;
      const k = p.n + "|" + pk; if (vistos[k]) return; vistos[k] = 1;
      const s = liveFind(Object.assign({}, p, { pk }), { games: [g] }); if (!s || s.v == null || !(s.min >= 6)) return;
      const v = p.v.filter(x => x != null), mu = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.max(1, Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length));
      const exp = Math.max(s.min + 2, num(p.mn) || 30); let rest = Math.max(0, exp - s.min);
      if (s.pf >= 5) rest *= .6; else if (s.pf >= 4) rest *= .8; if (per >= 3 && dif >= 18) rest *= .7; if (per >= 4 && dif >= 15) rest *= .6;
      const w = Math.min(.6, s.min / 40), media = rest * (w * s.v / s.min + (1 - w) * mu / exp), desv = sd * Math.sqrt(Math.max(.05, rest / exp)) + .4;
      const P = N => 1 - Phi((N - .5 - s.v - media) / desv);
      let seg = null, val = null;
      for (let N = s.v + 1; N <= s.v + Math.ceil(media + 3 * desv) + 1; N++) { const pr = P(N); if (pr >= .8) seg = { N, pr }; else if (pr >= .55) val = { N, pr }; }
      if (!seg && !val) return;
      const pre = Math.floor(p.l) + 1;
      out.push({ n: p.n, eq: p.eq, pk, s, seg, val, pre, score: ((seg ? seg.N : val.N) - pre) / Math.max(1, pre) + (seg ? .2 : 0) });
    });
    return out.sort((a,b)=>b.score-a.score).slice(0,8)}
/* 1º cuarto desde la jugada a jugada de ESPN (summary): {nombre: {"1q_pts","1q_reb","1q_ast"}} */
function q1De(S){const nom={},o={};((S&&S.boxscore&&S.boxscore.players)||[]).forEach(t=>(t.statistics||[]).forEach(x=>(x.athletes||[]).forEach(a=>{nom[a.athlete.id]=a.athlete.displayName})));
const de=id=>{const n=nom[id];if(!n)return null;return o[n]=o[n]||{"1q_pts":0,"1q_reb":0,"1q_ast":0}};
((S&&S.plays)||[]).forEach(p=>{if(!p.period||p.period.number!==1)return;const ids=(p.participants||[]).map(x=>x.athlete&&x.athlete.id),t=String(p.text||""),ty=String((p.type||{}).text||""),a=de(ids[0]);if(!a)return;
if(p.scoringPlay)a["1q_pts"]+=p.scoreValue||0;if(/rebound/i.test(ty)&&!/team/i.test(t))a["1q_reb"]++;if(p.scoringPlay&&/assist/i.test(t)){const b=de(ids[1]);if(b)b["1q_ast"]++}});
Object.values(nom).forEach(n=>{o[n]=o[n]||{"1q_pts":0,"1q_reb":0,"1q_ast":0}});return o}
function q1Find(p,games){for(const g of games||[]){if(!g.q1)continue;const k=Object.keys(g.q1).find(n=>sameName(n,p.n));if(!k)continue;const v=g.q1[k][p.pk];if(v==null)continue;
const fin=(g.per||0)>1||/final|entretiempo/i.test(g.cabeza||"");return{v,fin,gm:g}}return null}
/* 🏀 Patas de equipo ("triples del equipo 14+"): n = nombre del equipo, pk = eq_pts | eq_reb | eq_ast | eq_fg3m */
function triDe(n){const x=norm(n);if(!x)return null;const U=String(n).trim().toUpperCase();if(TEAM[U])return U;return Object.keys(TEAM).find(t=>{const l=norm(TEAM[t]),c=norm(corto(t));return x==l||x==c||x.split(" ").includes(c)||(l.indexOf(x)==0&&x.length>4)})||null}
/* Hándicap (eq_hcp): v = por cuánto gana (o pierde, en negativo) el equipo; l = el hándicap con el signo cambiado (+13,5 → -13.5). Se define recién al final */
function eqFind(p,games){const t=triDe(p.n),k=String(p.pk).slice(3);if(!t)return null;for(const g of games||[]){if(g.a!=t&&g.b!=t)continue;if(k=="hcp"){const A=eqFind({n:t,pk:"eq_pts"},[g]),B=eqFind({n:g.a==t?g.b:g.a,pk:"eq_pts"},[g]);return A&&B?{v:A.v-B.v,fin:A.fin,gm:g}:null}const tb=(g.tablas||[]).find(x=>x.eq==t);if(!tb)return null;const ci=colIdx(tb.h||[]);let v=0;for(const r of tb.rows||[]){const s=liveStat(r,ci,k);if(!s)return null;v+=s.v||0}return{v,fin:/final/i.test(g.cabeza||""),gm:g}}return null}
/* 🎟️ Mezcla dos copias del mismo ticket. Lo que editaste (fecha, cuota, monto, patas) sale de la versión más nueva; los resultados se
   suman pata por pata, pero solo si las dos copias hablan del mismo día: así un dispositivo con la fecha vieja no pisa a los demás. */
const pataK=p=>[p.n,p.pk,p.l,p.u?1:0].join("|");
function unirTk(a,b){const igual=(a.mod||0)==(b.mod||0),[n,v]=(a.mod||0)>=(b.mod||0)?[a,b]:[b,a],r=Object.assign({},n,{patas:(n.patas||[]).map(p=>Object.assign({},p))});
/* rv = resultado corregido con ESPN (la hora): le gana a cualquier copia con el resultado viejo, aunque la corrección sea "todavía no terminó" */
r.patas.forEach(p=>{const q=(v.patas||[]).find(x=>pataK(x)==pataK(p));if(!q||(q.f||v.fecha)!=(p.f||r.fecha))return;
const rp=p.rv||0,rq=q.rv||0;if(rp!=rq&&!p.man&&!q.man){if(rq>rp){p.rv=rq;delete p.res;delete p.fin;if(q.res){p.res=q.res;if(q.fin!=null)p.fin=q.fin}}return}
if(p.res||p.anul)return;if(q.res){p.res=q.res;if(q.fin!=null)p.fin=q.fin;if(q.man)p.man=1}else if(q.anul&&(igual||q.dnp||q.dev)){p.anul=1;if(q.dnp)p.dnp=1;if(q.dev){p.dev=1;if(q.fin!=null)p.fin=q.fin}}});if((a.of||b.of)&&G.COMUN){const o=G.COMUN.unirOf(v.of,n.of);if(o.length)r.of=o}return r}
const canonTk=v=>JSON.stringify(v,(k,x)=>x&&typeof x=="object"&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,y)=>{if(x[y]!==undefined)o[y]=x[y];return o},{}):x);
/* Lo que decidís vos en un ticket (sin los resultados automáticos): solo si cambia esto la copia pasa a ser "más nueva" */
const nucleoTk=t=>canonTk(Object.assign({},t,{mod:undefined,patas:(t.patas||[]).map(p=>{const o=Object.assign({},p);delete o.rv;delete o.noe;if(!p.man){delete o.res;delete o.fin}if(p.dnp||p.dev){delete o.anul;delete o.dnp;if(p.dev){delete o.dev;delete o.fin}}return o})}));
function rival(p){const d=p.dvp;if(!d)return null;return d<=10?{t:"defiende mal ese mercado ("+d+"º de 30)",e:"🟢",c:"var(--ok)"}:d>=21?{t:"defiende bien ese mercado ("+d+"º de 30)",e:"🔴",c:"var(--ko)"}:{t:"defensa normal ("+d+"º de 30)",e:"⚪",c:""}}
function avisoMin(p){const mx=p.mx;if(!mx)return null;if(mx.vu==0&&mx.aus==1)return"No jugó el último partido (¿descanso o molestia?)";if(mx.vu==0&&mx.aus>=2)return"No jugó los últimos "+mx.aus+" partidos: si juega hoy, vuelve de lesión";if(mx.aus>=2&&mx.vu<=3)return"Vuelve de lesión: se perdió "+mx.aus+" partidos y lleva "+mx.vu+" desde que volvió ("+mx.m3+" min promedio)";if(mx.ms>=20&&mx.m3<mx.ms*.8)return"Minutos en baja: "+mx.m3+" en sus últimos 3 vs "+mx.ms+" de promedio";return null}
/* ¿Ya hay datos reales del partido? Antes del salto el robot lo mira igual, pero viene vacío */
/* ¿Este partido en vivo es de la jornada? Compara con los que se juegan ese día (R = {fecha,g}), así la planilla guardada de anoche nunca cuenta para hoy */
const deJornada=(g,R)=>{if(!g||!R||!R.g||!R.g.length)return true;if(g.ini&&R.fecha&&new Date(g.ini-324e5).toISOString().slice(0,10)!=R.fecha)return false;return R.g.some(x=>(x[3]&&String(x[3])==String(g.id))||(x[0]==g.a&&x[1]==g.b)||(x[0]==g.b&&x[1]==g.a))};
const empezo=g=>{const m=(g&&g.m)||{};return!!(g&&((g.tablas&&g.tablas.length)||(m.pa!==""&&m.pa!=null)||/final/i.test(g.cabeza||"")))};
/* LudoProps a veces marca "Final" un partido que recién empieza (25/12, Heat 7 puntos). Solo le creo a ESPN o a un marcador posible: 150+ puntos entre los dos */
function sanaFinal(g){if(!g||g.rt||!/final/i.test((g.cabeza||"")+((g.m||{}).est||"")))return g;const m=g.m||{};if(m.pa===""||m.pa==null||(+m.pa||0)+(+m.pb||0)>=150)return g;
const c=x=>String(x||"").replace(/final/ig,"En vivo");return Object.assign({},g,{cabeza:c(g.cabeza),m:Object.assign({},m,{est:c(m.est),det:c(m.det)})})}
/* Resultado de una pata según ESPN: "g", "p", "d" o "" si todavía no se sabe */
/* "d" = devuelta: terminó justo en una línea entera (over y under) */
const resPata=(p,v,fin)=>p.pk=="eq_hcp"?(fin?COMUN.linea(v,p.l,0):""):v>p.l?(p.u?"p":"g"):fin?COMUN.linea(v,p.l,p.u):"";
/* Anota el resultado en la pata: devuelta = anulada, no cuenta para la cuota. Devuelve 1 si la cerró */
function cierraPata(p,v,fin){const r=resPata(p,v,fin);if(!r)return 0;p.fin=v;if(r=="d"){p.anul=1;p.dev=1;delete p.res}else p.res=r;return 1}
/* ⏸ Entretiempo: filas de la tabla "En vivo" de LudoProps (jugador, apuesta, …, %, %, cuota) */
function medioPk(t){t=String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ").trim();
const P=/\b(pts|puntos)\b/.test(t),R=/\b(reb|rebotes)\b/.test(t),A=/\b(ast|asist|asistencias)\b/.test(t);
if(/ofens|defens|cuarto|mitad|intent/.test(t))return"";
if(/\+/.test(t)){if(/rob|tap|bloq/.test(t))return"";return P&&R&&A?"pra":P&&R?"pr":P&&A?"pa":R&&A?"ra":""}
if(/^triples( convertidos)?$/.test(t))return"fg3m";if(/^dobles (anotados|convertidos)$/.test(t))return"fg2m";if(/^robos?$/.test(t))return"stl";if(/^(tapones|tapas|bloqueos)$/.test(t))return"blk";if(/^perdidas$/.test(t))return"tov";
return/^(pts|puntos)$/.test(t)?"pts":/^(reb|rebotes)$/.test(t)?"reb":/^(ast|asist|asistencias)$/.test(t)?"ast":""}
function medio(f){const out=[];(f||[]).forEach(c=>{const i=c.findIndex(x=>/^(m[aá]s|menos) de [\d.,]+ /i.test(x));if(i<0)return;const m=c[i].match(/^(m[aá]s|menos) de ([\d.,]+) (.+)$/i),l=num(m[2]);
const nom=c.slice(0,i).join(" ").replace(/\s+/g," ").trim(),e=nom.match(/^(.*?)[ ·(]+([A-Z]{2,3})\)?$/),pc=c.slice(i+1).filter(x=>/^\d+([.,]\d+)? ?%$/.test(x)).map(num),u=c[c.length-1],q=/^\d+([.,]\d+)?$/.test(u)?num(u):null;
if(!nom||l==null||!pc.length)return;out.push({n:e?e[1]:nom,eq:e?e[2]:"",u:/^menos/i.test(m[1])?1:0,l,mk:m[3],pk:medioPk(m[3]),pr:pc[0],pc:pc[1]==null?null:pc[1],q,ya:c[i+1]&&!/%$/.test(c[i+1])?c[i+1]:""})});return out}
const medioTop=(R,k,min)=>R.filter(x=>!min||x.q>=min).slice(0,k);
/* 🛡️ Apuesta asegurada: si pierde devuelven créditos, así que conviene una cuota alta (15 a 40). 2 o 3 patas de un mismo partido, en bet365,
   con números a los que cada jugador ya llegó seguido esta temporada (4+ veces y 20%+). La chance mezcla su historial con lo que dice la cuota. */
/* Se corrige sola con lo medido: cuánto salieron las patas elegidas contra lo que prometían. Total desde 60 patas; por mercado desde 40 */
const ASF={};
function ajAseg(dias,antes){for(const k in ASF)delete ASF[k];const T={};Object.keys(dias||{}).forEach(f=>{if(antes&&f>=antes)return;const G=(dias[f]||{}).G||{};Object.keys(G).forEach(k=>{if(k!="asP"&&k.indexOf("asP_"))return;const t=T[k]=T[k]||{n:0,g:0,sp:0};t.n+=G[k].n;t.g+=G[k].g;t.sp+=G[k].sp})});
Object.keys(T).forEach(k=>{const t=T[k];if(t.n>=(k=="asP"?60:40)&&t.sp>0)ASF[k=="asP"?"*":k.slice(4)]=Math.max(.5,Math.min(1.3,(t.g+10)/(t.sp+10)))});return ASF}
function asegurada(rows,dif){const F={},J={};(rows||[]).forEach(p=>{const pk=pkOf(p),mx=p.mx;if(!CA3[pk]||/^1q_/.test(pk)||p.les||!/titular/.test(p.mn||"")||num(p.mn)<24||(mx&&mx.vu==0&&mx.aus>=2))return;const n=Math.min(20,p.tn||0,(p.v||[]).length);if(n<12)return;F[p.id+"|"+pk]={p,v:p.v.slice(-n)}});
(dif||[]).forEach(x=>{const f=F[x[0]+"|"+x[1]],q=x[5];if(!f||x[3]||!(q>=1.8&&q<=8))return;const n=f.v.length,h=f.v.filter(y=>y>x[2]).length;if(h<4||h/n<.2)return;const pr0=(h+30*.92/q)/(n+30),pr=Math.min(.9,pr0*(ASF[x[1]]||ASF["*"]||1)),g=juegoK(f.p);(J[g]=J[g]||[]).push({n:f.p.n,eq:f.p.eq,rv:f.p.rv,pk:x[1],l:x[2],q,h,de:n,pr,pr0,id:f.p.id,mn:f.p.mn,fecha:f.p.fecha,ev:pr*q})});
const out=[];Object.keys(J).forEach(g=>{const A=J[g].sort((a,b)=>b.ev-a.ev).slice(0,24);let m=null;const ve=S=>{const q=S.reduce((a,x)=>a*x.q,1);if(q<15||q>40)return;const pr=S.reduce((a,x)=>a*x.pr,1),ev=pr*q;if(!m||ev>m.ev)m={k:"as",nm:"Asegurada",P:S,q,pr,ev}};
for(let i=0;i<A.length;i++)for(let j=i+1;j<A.length;j++){if(A[i].id==A[j].id)continue;ve([A[i],A[j]]);for(let k=j+1;k<A.length;k++)if(A[k].id!=A[i].id&&A[k].id!=A[j].id)ve([A[i],A[j],A[k]])}
if(m)out.push(m)});return out.sort((a,b)=>b.ev-a.ev)}
/* 🎯 Cerrar en vivo: sigue las aseguradas desde antes del salto (cierre.json), anota su chance cada vez que mira y, al final, compara
   aguantar contra cerrar. c: {id,q,pr,P:[{n,eq,pk,l,pr,mn}],h:[[minuto,chance]],g,anul}. La oferta se estima: premio × chance × lo que suele pagar la casa */
const OFC=.85;
function cierreEstado(c,g){const fin=/final/i.test((g.cabeza||"")+((g.m||{}).est||"")),gm=fin?48:minJ(g.m||{}),E=c.P.map(p=>{const n=Math.floor(p.l)+1,s=liveFind({n:p.n,eq:p.eq,pk:p.pk,l:p.l},{games:[g]});
if(!s||s.v==null)return{e:"⏳",v:null,n,pr:fin?0:p.pr,anul:fin?1:0};const le=liveEstado({pk:p.pk,l:p.l,mn:p.mn},s),e={e:le.e,v:s.v,n,proj:le.proj,min:s.min,enc:fin?null:s.enc,...(s.tri?{tri:s.tri,gm}:{})};e.pr=pataPr(e,p,p.pr);return e});
const ch=E.reduce((a,e)=>a*e.pr,1);return{E,gm,fin,ch,si:E.filter(e=>e.e=="✅").length,g:fin&&E.every(e=>e.e=="✅")?1:0,anul:E.some(e=>e.anul)?1:0}}
function cierreCongela(D,combos,games,ahora){let k=0;(games||[]).forEach(g=>{if(!g.id||!g.st||ahora>=+g.st)return;const c=(combos||[]).find(c=>c.P[0].eq==g.a||c.P[0].eq==g.b),v=D[g.id];if(!c){if(v){delete D[g.id];k++}return}
const n={q:+c.q.toFixed(2),pr:+c.pr.toFixed(4),P:c.P.map(p=>({n:p.n,eq:p.eq,rv:p.rv,pk:p.pk,l:p.l,q:p.q,pr:+p.pr.toFixed(4),mn:p.mn})),h:[]};if(JSON.stringify(v)!=JSON.stringify(n)){D[g.id]=n;k++}});return k}
function cierreAnota(D,games){let k=0;(games||[]).forEach(g=>{const c=D[g.id];if(!c||!(g.tablas||[]).length||!empezo(g))return;if(c.fin){if(/final/i.test(g.cabeza||""))return;delete c.fin;delete c.g;delete c.v;delete c.anul;k++}const s=cierreEstado(c,g);if(s.fin){c.fin=1;c.g=s.g;if(s.anul)c.anul=1;c.v=s.E.map(e=>e.v);k++;return}
const u=c.h[c.h.length-1];if(s.gm>0&&(!u||s.gm>u[0]+.2)){c.h.push([+s.gm.toFixed(1),+s.ch.toFixed(4)]);k++}});return k}
/* Por cada $1 apostado, cuánto volvía con cada forma de jugar. f: qué parte de lo que vale paga la casa */
function cierreMide(M,f){f=f||OFC;const C=[];Object.values(M||{}).forEach(D=>Object.values(D||{}).forEach(c=>{if(c.fin&&!c.anul&&c.h&&c.h.length)C.push(c)}));if(!C.length)return null;
const of=(c,x)=>x[1]>=1?c.q:x[1]*c.q*f,R=(k,t,busca)=>{let v=0,n=0;C.forEach(c=>{const x=busca(c);if(x){v+=of(c,x);n++}else v+=c.g?c.q:0});return{k,t,x:v/C.length,n}};
return{n:C.length,g:C.filter(c=>c.g).length,f,R:[R("ag","Aguantar hasta el final",()=>null),R("c2","Cerrar al doble",c=>c.h.find(x=>of(c,x)>=2)),R("c4","Cerrar a 4 veces",c=>c.h.find(x=>of(c,x)>=4)),R("c8","Cerrar a 8 veces",c=>c.h.find(x=>of(c,x)>=8)),R("et","Cerrar en el entretiempo",c=>c.h.find(x=>x[0]>=24))]}}
G.LP={con365,q1Dobles,ofrecido,aplicaNov,novedadPre,DIASEM,novedadTG,novedadBM,unirNov,limChance,limitados,limTxt,limMin,linMedio,soloEntrada,nvClave,nvEntrada,solosResumen,limMotivo,LIMT,sumaCaja,cambios,sugiere,parteEspn,cambioJugada,quintetos,ponQuintetos,conTitulares,descansoTxt,descanso,triEspn:x=>ESPT[x]||x,titulares,palizaTxt,paliza,OFC,jugadasDe,totalesDe,sanaFinal,resPata,cierraPata,casaDeCuota,cierreEstado,cierreCongela,cierreAnota,cierreMide,estilo,novedad,vistos,noVuelve,rotDe,rotP,medirNV,chNV,colorCamiseta,camisetaDe,claraCam,ajAseg,ASF,asegurada,q1Queda,empezo,medio,medioPk,medioTop,sana,juntarLineas,CXN,MINQ,seAyudan,parejas,crudo,CA,CA3,caDe,juegoK,entraBetano,choqueBetano,enPrueba,trio,conDif,casasDe,cuarto,cuartoCombos,q1Pr,armado,armadoCombos,suben,ajusteReal,cuotaDe,triDe,eqFind,unirTk,canonTk,nucleoTk,pataK,forma,sinComp,adjuntar,q1De,deJornada,q1Find,CAL,ideasJuego,Phi,pataPr,ticketPr,anU,rival,avisoMin,minJ,VOL,CORE,TEAM,corto,pctV,escalones,techo,TM,COL,MK,RARE,GRP,CR,CASAS,CASA_N,LAD,b365,expandir,num,pkOf,mName,mGrp,casaSet,isCasa,an,clasificar,prob,artParts,startOf,salto,colIdx,sameName,liveStat,liveFind,liveEstado};
})(typeof window!=="undefined"?window:globalThis);
