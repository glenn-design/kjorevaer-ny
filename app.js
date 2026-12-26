import {hav,NAVN,lagLinje,naermest,vedKm,utvalg,passering,vaer,krymp,utsatt,inni} from './logikk.js?v=ny9';import {hentUlykker,utsatteUlykker} from './ulykker.js?v=ny9';import {steg,FOER,raad} from './alarm.js?v=ny9';import {KILDE,HODE,veimeldinger} from './vei.js?v=ny9';import {langsRuten,nestePause,aapent,VARSEL,HVIL} from './pause.js?v=ny9';import {BILDER,PAUSEBILDER,pauseBilde,bildeFor,motSol,sol as solStaa} from './bilder.js?v=ny9';import {vaerskifte,ferdig,vekk,utenMerker,kanBytte,lagKo,KRITISK,VIKTIG,VANLIG} from './vekt.js?v=ny9';import {HVA,RAAD as HRAAD,politi,politiLinje,stedsord,ruteVeier,kommune} from './hendelser.js?v=ny9';import {KARTURL,DYPEST,fliser} from './fliser.js?v=ny9';import {drift,ORD,FARGE} from './status.js?v=ny9';import {kandidater,plukk,skille,navngi,visNavn,omveier,erStengt} from './rutevalg.js?v=ny9';import {restPunkter} from './omvei.js?v=ny9';import {FARGER,GRUPPE,ikon,KORT,sol,lagSkjerm} from './skjerm.js?v=ny9';import * as EN from './engelsk.js?v=ny9';import {lagGrok,AARSAK} from './grok.js?v=ny9';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const MIN='ny.';try{if(!localStorage.getItem(MIN+'klar')){for(const k of['turer','valgt','folk','grok','grokles','fast','bil','sprak','kartned','rute0','rute1','rute2','rute3','rute4','rute5']){const v=localStorage.getItem(k);if(v!=null)localStorage.setItem(MIN+k,v)}localStorage.setItem(MIN+'klar','1')}}catch{}
const lagre=(k,v)=>{try{v==null?localStorage.removeItem(MIN+k):localStorage.setItem(MIN+k,JSON.stringify(v))}catch{}},les=k=>{try{return utenMerker(JSON.parse(localStorage.getItem(MIN+k)))}catch{return null}};
const kl=t=>new Intl.DateTimeFormat('nb-NO',{timeZone:'Europe/Oslo',hour:'2-digit',minute:'2-digit'}).format(t).replace(':','.'),dag=t=>new Intl.DateTimeFormat('nb-NO',{timeZone:'Europe/Oslo',weekday:'long'}).format(t);
const n0=v=>String(Math.round(v)).replace('-','−'),kmt=k=>k<10?k.toFixed(1).replace('.',','):n0(k),varighet=m=>m<1?'under 1 min':m<60?`${n0(m)} min`:`${Math.floor(Math.round(m)/60)} t ${Math.round(m)%60} min`;
const mork=()=>document.documentElement.classList.contains('mork');
let auto={gaar:false,feil:false,t:0,p:null},SK=null;const skjerm=()=>{if(SK)SK.tegn({valg:SK.kanValg&&valg,tur,der,N,vakt,sim,akt,mistet,bil,folg,turer,harPos:!!(der&&der.lat),auto:tur&&{gaar:auto.gaar,feil:auto.feil,ny:!!tur.auto,naer:!!(der&&tur.til&&hav([der.lat,der.lon],[tur.til.lat,tur.til.lon])<2)}})};
let sim=null;const na=()=>sim?sim.t:Date.now(); // under simulering går klokka etter turen
async function hent(u,ms=20000,headers){const r=await fetch(u,{signal:AbortSignal.timeout(ms),headers});if(!r.ok)throw Error('Svar '+r.status);return r.json()}
const flere=async(L,n,f)=>{const ut=[];let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<L.length){const j=i++;ut[j]=await f(L[j],j)}}));return ut};

// Yr tåler ikke mange oppslag på en gang: høyst åtte i sekundet, og nytt forsøk med lengre pause
let nesteYr=0;const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function yr(u,gjelder){for(let i=0;;i++){const t=Math.max(Date.now(),nesteYr);nesteYr=t+125;await pause(t-Date.now());if(!gjelder())throw Error('avbrutt');try{return await hent(u)}catch(e){if(i>=2)throw e;nesteYr=Math.max(nesteYr,Date.now()+1500*(i+1))}}}
// --- turer: den planlagte turen kommer i lenken etter # og lagres bare på mobilen
let turer=les('turer')||[],valgt=les('valgt')|0,tur=null,der=null,utenfor=0,folg=true,stemme=false,vakt=null,laas=null,sagt=[],kjor=0;
const GROKTJENER='https://grok-production-d742c9db.up.railway.app';let bil=!!les('bil')||/tesla|qtcarbrowser/i.test(navigator.userAgent),visEtter=null;
function nyeTurer(){valgt=0;lagre('valgt',0);lagre('turer',turer);if(turer[0]&&turer[0].folk)lagre('folk',turer[0].folk);if(turer[0]&&turer[0].grok)lagre('grok',turer[0].grok);lagre('egen',null);for(const i of[0,1,2,3,4,5])lagre('rute'+i,null)}
navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{});
const tjener=async(sti,b)=>{const r=await fetch(GROKTJENER+sti,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(9000)});if(!r.ok)throw Object.assign(Error('svar'),{kode:r.status});return r.json()};
// fast lenke: ligger i adressefeltet i bilen, så et bokmerke kobler til igjen uten kode
const hentPakke=p=>{if(p.fast)lagre('fast',p.fast);if(JSON.stringify(p.turer)!==JSON.stringify(turer)){turer=p.turer;nyeTurer()}bil=true;lagre('bil',true)};
const fast=location.hash.match(/^#b=([a-f0-9]{32})$/);if(fast){lagre('fast',fast[1]);bil=true;lagre('bil',true);if(!les('grok')||!turer.length)try{hentPakke(await tjener('/fast',{k:fast[1]}))}catch{$('melding').textContent='Får ikke koblet til med bokmerket ennå. Siden prøver igjen selv.';const nytt=setInterval(async()=>{if(les('grok')){clearInterval(nytt);return}try{hentPakke(await tjener('/fast',{k:fast[1]}));clearInterval(nytt);location.reload()}catch{}},15000)}}
// engangslenken Grok åpner i bilens nettleser
const es=location.hash.match(/^#s=([a-f0-9]{32})$/);if(es){history.replaceState(null,'',location.pathname);try{const p=await tjener('/engang',{k:es[1]});hentPakke(p)}catch{if(!turer.length)$('melding').textContent='Lenken er brukt eller gått ut. Koble til med koden under.'}}
try{const m=location.hash.match(/^#(tur|z)=(.+)/);if(m){const b=Uint8Array.from(atob(m[2].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));turer=JSON.parse(m[1]==='z'?await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).text():new TextDecoder().decode(b));valgt=0;nyeTurer();history.replaceState(null,'',location.pathname)}}catch{$('melding').textContent='Lenken til turen kunne ikke leses.'}

SK=lagSkjerm({$,esc,kl,kmt,n0,dag,varighet,vedKm,NAVN,stedFor:z=>stedFor(z),maal:z=>maal(z),na:()=>na(),passert:()=>kart&&kart.invalidateSize({animate:false}),tegnPaaNytt:()=>{if(tur)tegn()},utsikt:()=>{if(valg)visValg();else if(folg&&der&&!akt.length)iRo(()=>der&&kart.setView([der.lat,der.lon],kart.getZoom(),{animate:false}));else if(tur&&!der&&vakt==null&&!sim&&!SK.kartvis)kart.fitBounds(tur.L.map(q=>[q[0],q[1]]),{padding:[24,24],animate:false})}});
const kart=L.map('kart',{zoomControl:false,attributionControl:false,center:[60.2,7.6],zoom:7});L.control.zoom({position:'bottomright',zoomInTitle:'Zoom inn',zoomOutTitle:'Zoom ut'}).addTo(kart);
const topo=L.tileLayer(KARTURL+'{z}/{y}/{x}.png',{maxZoom:18,maxNativeZoom:18,crossOrigin:true,className:'topo'}).addTo(kart);
// uten dekning finnes bare det lagrede kartet: strekk det når noen zoomer lenger inn
topo.on('tileerror',e=>{if(e.coords.z<=DYPEST||topo.options.maxNativeZoom===DYPEST)return;topo.options.maxNativeZoom=DYPEST;setTimeout(()=>topo.redraw(),0);setTimeout(()=>{topo.options.maxNativeZoom=18},12e4)});
// satellittbilde oppå det vanlige kartet, så kartet synes der bildet mangler
const EOX=(l,f)=>`https://tiles.maps.eox.at/wmts/1.0.0/${l}_3857/default/g/{z}/{y}/{x}.${f}`,lagSat=L.layerGroup([L.tileLayer(EOX('s2cloudless-2025','jpg'),{maxZoom:18,maxNativeZoom:14,crossOrigin:true,zIndex:2}),L.tileLayer(EOX('overlay_bright','png'),{maxZoom:18,maxNativeZoom:14,crossOrigin:true,zIndex:3})]);
const satKnapp=document.createElement('button');satKnapp.id='sat';satKnapp.type='button';
const visSat=(paa,husket)=>{paa?lagSat.addTo(kart):lagSat.remove();satKnapp.textContent='Satellittbilde';satKnapp.setAttribute('aria-pressed',!!paa);$('satkilde').hidden=!paa;if(!husket)lagre('satellitt',paa||null)};
{$('satplass').append(satKnapp);satKnapp.onclick=()=>visSat(!kart.hasLayer(lagSat));visSat(!!les('satellitt'),true)}
const lagR=L.layerGroup().addTo(kart),lagM=L.layerGroup().addTo(kart),lagP=L.layerGroup().addTo(kart);kart.on('zoomend',()=>{lagM.eachLayer(l=>l.setRadius&&l.setRadius(kart.getZoom()<11?0:5))});kart.on('dragstart',()=>{folg=false;knapper()});
const farge=k=>FARGER[GRUPPE(k)].l;

// --- henting
async function rute(P){const j=await hent('https://router.project-osrm.org/route/v1/driving/'+P.map(p=>`${(+p.lon).toFixed(4)},${(+p.lat).toFixed(4)}`).join(';')+'?overview=false&steps=true&geometries=geojson',30000);if(j.code!=='Ok')throw Error('ingen rute');
  // en rute som starter eller slutter langt fra stedet, finnes ikke på vei
  if(j.waypoints.some((w,i)=>hav([w.location[1],w.location[0]],[P[i].lat,P[i].lon])>5))throw Error('ingen vei');return lagLinje(j.routes[0])}
async function lagTur(def){const r=def.r||await rute(def.pts),T={navn:def.navn,avgang:def.avgang,til:def.pts.at(-1),pts:def.pts,stoppDef:def.stopp||[],L:r.L,id:na(),veier:ruteVeier(r.refs||[])};
  const paa=(p,maks)=>{const q=naermest(r.L,[p.lat,p.lon]);return q.avst<=maks?q.km:null};
  T.stopp=(def.stopp||[]).map(s=>({...s,km:paa(s,1)})).filter(s=>s.km!=null);T.alleNotat=def.notat||[];
  T.notat=(def.notat||[]).map(s=>({...s,km:paa(s,1)})).filter(s=>s.km!=null);
  for(const f of r.ferger)if(!T.notat.some(q=>q.ferge&&hav([q.lat,q.lon],[f.lat,f.lon])<8))T.notat.push({...f,km:paa(f,1)??0,ferge:true,fet:'Ferge '+f.navn,tekst:'Sjekk avgangene. Ventetid er ikke med i tidene.'});
  T.P=utvalg(r.L);T.kjente=[...def.pts,...(def.stopp||[])].filter(q=>q.navn&&q.navn!=='her');try{const q=[];for(let i=0;i<T.P.length;i+=50){const j=await hent('https://ws.geonorge.no/hoydedata/v1/punkt?koordsys=4258&punkter='+encodeURIComponent(JSON.stringify(T.P.slice(i,i+50).map(p=>[p.lon,p.lat]))));q.push(...j.punkter)}T.P.forEach((p,i)=>{if(q[i]&&q[i].z!=null)p.z=Math.max(0,Math.round(q[i].z))})}catch{}
  hoyder(T);return T}
async function hoyder(T){if(T.H||T.hTravel)return;T.hTravel=true;try{const n=100,M=T.L.at(-1)[2],Q=Array.from({length:n},(_,i)=>vedKm(T.L,M*i/(n-1))),h=[];for(let i=0;i<n;i+=50){const j=await hent('https://ws.geonorge.no/hoydedata/v1/punkt?koordsys=4258&punkter='+encodeURIComponent(JSON.stringify(Q.slice(i,i+50).map(p=>[+p[1].toFixed(4),+p[0].toFixed(4)]))));h.push(...j.punkter)}if(h.length===n){T.H=h.map(p=>p.z==null?0:Math.max(0,Math.round(p.z)));if(tur===T){husk();skjerm()}}}catch{}finally{delete T.hTravel}}
async function vaerFor(T){const fra=na(),til=Math.max(fra,T.avgang)+36e5*24;let feil=0;
  await flere(T.P,3,async p=>{try{const j=await yr(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${p.lat}&lon=${p.lon}`+(p.z==null?'':`&altitude=${p.z}`),()=>tur===T);p.ts=krymp(j,fra,til)}catch{feil++}});
  try{const a=await hent('https://api.met.no/weatherapi/metalerts/2.0/current.json');T.fareFeil=false;T.fare=a.features.filter(f=>f.properties.geographicDomain==='land').map(f=>{const iv=f.when&&f.when.interval||[],q=f.properties;return{navn:q.eventAwarenessName||q.event,tekst:(q.area||'')+'. '+(q.description||''),fra:Date.parse(iv[0]),til:Date.parse(iv[1]),i:T.P.map((p,i)=>inni(p.lon,p.lat,f.geometry)?i:-1).filter(i=>i>=0)}}).filter(f=>f.i.length)}catch{T.fareFeil=true}
  if(feil<T.P.length)T.hentet=na();T.mangler=feil;T.prov=na();return feil}
async function stedsnavn(T,p){if(p.sted!==undefined)return;p.sted=null;const nær=(T.kjente||[]).filter(q=>hav([q.lat,q.lon],[p.lat,p.lon])<4)[0];if(nær){p.sted=nær.navn;return}try{const j=await hent(`https://ws.geonorge.no/stedsnavn/v1/punkt?nord=${p.lat}&ost=${p.lon}&koordsys=4258&radius=4000&utkoordsys=4258&treffPerSide=500`),V=['By','Tettsted','Tettbebyggelse','Bygdelag (bygd)','Grend','Boligfelt','Fjellovergang','Fjellområde','Vann','Innsjø','Dal','Fjell'];
  const R=(j.navn||[]).filter(q=>V.includes(q.navneobjekttype)).map(q=>({n:q.stedsnavn[0].skrivemåte,s:[0,0,0,1,2.5,3,2,3.5,4,4,4,4.5][V.indexOf(q.navneobjekttype)]+q.meterFraPunkt/1000})).sort((a,b)=>a.s-b.s);if(R[0]){p.sted=R[0].n;husk();tegn()}}catch{p.sted=undefined}}
// Ulykker hentes én gang per rute. Mangler de, sier siden fra og prøver igjen.
async function ulykkerFor(T){if(T.ul&&T.ul.v!==2)T.ul=null;if(T.ul&&!T.ul.feil||T.ulTravel)return;T.ulTravel=true;T.ulProv=na();try{const g=()=>{if(tur!==T)throw Error('avbrutt')},h=async u=>{g();for(let i=0;;i++)try{return await hent(u,25000)}catch(e){if(i>=1)throw e;await pause(1500);g()}};
  const{U,feil}=await hentUlykker(T.L,h),Z=await utsatteUlykker(T.L,U,h);if(tur!==T)return;T.ul={Z,feil,v:2}}catch{if(tur===T)T.ul=T.ul||{Z:[],feil:-1,v:2}}finally{delete T.ulTravel}
  if(tur===T){husk();tegn()}}
const husk=()=>{if(tur)lagre(tur.egen?'egen':'rute'+valgt,{...tur,hTravel:undefined})};
// Kartet langs ruten lagres på forhånd, så det virker uten dekning. I bilen av seg selv, på mobilen med en knapp.
let KL={T:null,n:0,av:0,feil:0,gaar:false},kartTm=null;
async function forvarm(T,alt=bil||les('kartned')){if(!T||!T.L||KL.gaar||!('caches'in window))return;const F=fliser(T.L,der&&der.pa&&der.km||0),G=alt?F:F.filter(f=>+f.split('/')[0]<12);
  KL={T,alt,n:0,av:G.length,feil:0,gaar:true,full:false};clearTimeout(kartTm);let paaRad=0;const K=await caches.open('kart').catch(()=>null);if(!K){KL.gaar=false;KL.feil=1;return}
  await flere(G,5,async f=>{if(tur!==T||paaRad>9||KL.full){return}const u=KARTURL+f+'.png';try{if(!await K.match(u)){const r=await fetch(u,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw 0;try{await K.put(u,r)}catch{KL.full=true;throw 0}}KL.n++;paaRad=0}catch{KL.feil++;paaRad++}kartKnapp()});
  KL.gaar=false;kartKnapp();if(tur!==T)return forvarm(tur);if(KL.n<KL.av&&!KL.full)kartTm=setTimeout(()=>forvarm(tur),45000)}
function kartKnapp(){const b=$('kartned');b.hidden=bil||!tur||!!les('kartned')&&!KL.gaar&&KL.n>=KL.av;b.textContent=KL.gaar&&KL.alt?`Lagrer kartet: ${Math.floor(100*KL.n/Math.max(1,KL.av))} %`:'Lagre kartet (ca. 150 MB)'}
$('kartned').onclick=()=>{lagre('kartned',true);if(KL.gaar)KL.alt=true;const v=()=>KL.gaar?setTimeout(v,500):forvarm(tur,true);v()};

// --- veimeldinger og politimeldinger: hvert minutt underveis via serveren, ellers Vegvesenet direkte hvert tiende minutt
let tjenesteFeil=false,strom={h:{},j:null},direkte={tid:0,j:null};
async function hentStrom(){const g=grokOppsett();if(g)try{const r=await fetch(g.u+'/hendelser',{method:'POST',headers:{'Content-Type':'application/json','X-Kode':g.k},body:JSON.stringify({h:strom.j?strom.h:{}}),signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('svar');const s=await r.json(),j={...(strom.j||{})};if(s.vei)j.vei=s.vei;if(s.politi)j.politi=s.politi;if(!j.vei||!s.veiTid||Date.now()-s.veiTid>9e5)throw Error('gammelt');tjenesteFeil=false;strom={h:s.h,j};return{vei:{features:j.vei},politi:s.politiTid&&Date.now()-s.politiTid<9e5?j.politi:null,tid:Math.min(s.veiTid,Date.now())}}catch{tjenesteFeil=true}
  if(direkte.j&&Date.now()-direkte.tid<54e4)return{vei:direkte.j,politi:null,tid:direkte.tid};
  const j=await hent(KILDE,30000,HODE);if(!Array.isArray(j.features)||!j.features.length)throw Error('tomt svar');direkte={tid:Date.now(),j};return{vei:j,politi:null,tid:direkte.tid}}
async function kommuner(T){if(T.kom)return new Map(T.kom);const maks=T.L.at(-1)[2],P=[];for(let k=0;k<=maks;k+=7)P.push(vedKm(T.L,k));let f=0;const S=[];await flere(P,4,async p=>{try{const j=await hent(`https://ws.geonorge.no/kommuneinfo/v1/punkt?nord=${p[0].toFixed(4)}&ost=${p[1].toFixed(4)}&koordsys=4258`);S.push([kommune(j.kommunenavn),p[2]])}catch{f++}});
  const M=new Map();for(const[n,k]of S){const q=M.get(n);M.set(n,q?{fra:Math.min(q.fra,k-7),til:Math.max(q.til,k+7)}:{fra:Math.max(0,k-7),til:k+7})}if(!f){T.kom=[...M];husk()}return M}
const stedMinne=new Map();
async function finnSted(h,T){const n=T.id+h.omraade+h.kommune;if(stedMinne.has(n))return stedMinne.get(n);let best=null,feil=false;for(const o of stedsord(h.omraade)){try{const j=await hent('https://ws.geonorge.no/stedsnavn/v1/navn?utkoordsys=4258&treffPerSide=40&sok='+encodeURIComponent(o));for(const s of j.navn||[]){const p=s.representasjonspunkt;if(!p||!(s.kommuner||[]).some(k=>kommune(k.kommunenavn)===kommune(h.kommune)))continue;const q=naermest(T.L,[p.nord,p['øst']]);if(!best||q.avst<best.avst)best={km:q.km,avst:q.avst}}}catch{feil=true}}if(!feil)stedMinne.set(n,best);return best}
async function fraPoliti(T,liste){if(!liste)return[];const K=await kommuner(T),ut=[];for(const h of politi(liste,K,T.veier||[],Date.now())){const m=politiLinje(h,await finnSted(h,T));if(m&&(!der||!der.pa||m.til>der.km-.2))ut.push(m)}return ut}
const SIES=['stengt','ulykke','kolonne','hindring','fore','brann','redning','trafikk'];
/** Nytt siden sist: logg, bilde, kart og stemme. Det mest alvorlige først. */
function nyeHendelser(T,foer,start){const km=der&&der.pa?der.km:0,M=T.vei.M,kj=new Map(foer.map(m=>[m.id,m]));
  for(const g of foer)if(!T.vei.feil&&!M.some(m=>m.id===g.id)&&g.km>km+2&&['stengt','ulykke','kolonne'].includes(g.slag)&&(!g.politi||T.vei.politi)){loggfor('Ikke lenger meldt',`${HVA[g.slag]}: ${g.sted}.`);if(stemme&&!g.usikker)snakk(si2(`${HVA[g.slag]} ved ${g.sted} er ikke lenger meldt. Følg skiltene.`,EN.bortE(g)))}
  const N=M.filter(m=>m.slag!=='annet'&&SIES.includes(m.slag)&&(!m.usikker||m.mulig||!m.politi)&&m.til>km&&(!kj.has(m.id)||kj.get(m.id).slag!==m.slag)&&m.niv!=='stengt').sort((a,b)=>SIES.indexOf(a.slag)-SIES.indexOf(b.slag)||a.km-b.km);
  for(const m of N)loggfor(HVA[m.slag],`${m.politi?'Politiet: ':'Vegvesenet: '}${m.sted}. ${m.tekst}`);if(!N.length)return;
  const m=N[0],d=Math.max(0,m.km-km),k=['ulykke','kolonne'].includes(m.slag)&&!m.usikker&&d<60,hvem=m.politi?'Politiet':'Vegvesenet',om=km?`om ${n0(d)} kilometer`:`${n0(m.km)} kilometer ut på turen`,niv=k?KRITISK:VIKTIG;
  visBilde('',HVA[m.slag],`${m.sted}, ${om}. ${m.usikker?'Kan gjelde veien deres. ':''}${HRAAD[m.slag]} Kilde: ${hvem}.${N.length>1?` ${N.length-1} til i lista.`:''}`,niv,false);
  if(!start&&!m.usikker&&!akt.length)setTimeout(()=>{if(!sim&&tur===T&&!akt.length){const p=vedKm(T.L,m.km);visSted({lat:p[0],lon:p[1],hva:HVA[m.slag]+': '+m.sted})}},7500);
  if(stemme){if(niv===KRITISK)pling(false);setTimeout(()=>{if(stemme&&!sim)snakk(si2(`${hvem} melder om ${HVA[m.slag].toLowerCase()}. ${m.sted}, ${om}. ${m.usikker?'Det kan gjelde veien deres. ':''}${HRAAD[m.slag]}`,EN.hendelseE(m,km?d:m.km,!km)),'beskjed',niv)},niv===KRITISK?2100:300)}}
const naarTid=t=>t?` ${dag(t)} kl. ${kl(t)}`:'',veiTit=m=>m.usikker&&m.naarT?`Kan gjelde dere: ${m.naarT.toLowerCase()}${naarTid(m.tid)}`:m.naarT?m.naarT+naarTid(m.tid):(m.politi?'Politiet: ':'')+(m.usikker&&m.politi?'kan gjelde dere, '+(HVA[m.slag]||'trafikkmelding').toLowerCase():HVA[m.slag]||'Trafikkmelding');
async function veisjekk(si=true){const T=tur;if(!T||T.veiTravel)return;T.veiTravel=true;$('veier').hidden=false;if(!T.vei)$('veitit').textContent='Sjekker om veiene er åpne …';
  const klokke=Date.now(),foerM=(T.vei&&T.vei.M)||[],kjent=si==='start'?new Set():new Set(foerM.map(m=>m.id+m.niv));
  try{const s=await hentStrom(),j=s.vei,P=await fraPoliti(T,s.politi).catch(()=>null);if(tur!==T)return;const f=passering(T,klokke,sim?null:der);T.vei={M:veimeldinger(j,T.L,k=>{const p=vedKm(T.L,k);return f({km:k,min:p[3]})},klokke).concat(P||foerM.filter(m=>m.politi&&klokke-m.meldt<8*36e5)),tid:s.tid,politi:!!(s.politi&&P)}}
  catch{if(tur!==T)return;T.vei={...(T.vei||{M:[]}),feil:klokke}}finally{delete T.veiTravel}
  visVei();husk();if(!sim)tegn();
  const M=T.vei.M,S=M.filter(m=>m.niv==='stengt'),nyS=S.filter(m=>!kjent.has(m.id+m.niv));
  if(si&&!sim&&!T.vei.feil&&nyS.length){for(const m of nyS)loggfor('Stengt vei',`${m.sted}. ${m.tekst}`);visBilde('','Stengt vei på ruten',nyS.map(m=>`${m.naarT}${naarTid(m.tid)}: ${m.sted}`).join('. ')+'. Sjekk en annen vei.',KRITISK,false)}
  if(si&&!sim&&!T.vei.feil)nyeHendelser(T,si==='start'?[]:foerM,si==='start');
  if(!si||!stemme)return;
  if(T.vei.feil){if(si==='start'||klokke-(T.vei.sagtFeil||0)>18e5){T.vei.sagtFeil=klokke;snakk(si2('Jeg fikk ikke sjekket om veiene er åpne. Ring 1 7 5 før dere kjører.',EN.FAST.veifeil))}}
  else if(nyS.length)snakk(si2(`Stopp. ${nyS.map(m=>`${m.naarT}${naarTid(m.tid)}: ${m.sted}`).join('. ')}. Sjekk en annen vei før dere kjører.`,EN.stengtE(nyS)),'beskjed',KRITISK);
  else if(!kjent.size&&si==='start')snakk(si2(S.length?'Det er meldt stengt vei på ruten.':`Ingen ${M.length?'sikre ':''}meldinger om stengt vei på ruten.${M.length?` ${M.length===1?'Én melding':M.length+' meldinger'} bør du lese før dere kjører.`:''}`,EN.startE(S.length>0,0,M.length)))}
function visVei(){const v=tur&&tur.vei;$('veier').hidden=!v;if(!v)return;const S=v.M.filter(m=>m.niv==='stengt');$('veier').className=S.length?'stengt':v.feil?'obs feil':v.M.length?'obs':'';
  $('veitit').textContent=v.feil?`Fikk ikke sjekket veiene kl. ${kl(v.feil)}. Ring 175 før dere kjører.`:S.length?`Stengt vei på ruten (sjekket kl. ${kl(v.tid)})`:`Ingen ${v.M.length?'sikre ':''}meldinger om stengt vei på ruten (sjekket kl. ${kl(v.tid)}${v.politi?', politiet også':''})`;
  $('veiliste').innerHTML=v.M.map(m=>`<li><b>${esc(veiTit(m))}</b>${esc(m.sted)}. ${esc(m.tekst)} <span>Ca. ${kmt(m.km)} km fra start.</span></li>`).join('');veiKort()}
// under kjøring i bilen er lista foldet, så kartet får plass. Sikre stenginger står alltid åpne.
let veiAapen=false;
function veiKort(){const v=tur&&tur.vei,M=v?v.M:[],fold=M.length>0&&!M.some(m=>m.niv==='stengt');$('veivis').hidden=!fold;$('veiliste').hidden=fold&&!veiAapen;$('veivis').textContent=veiAapen?'Skjul meldingene':`Vis ${M.length===1?'én melding':M.length+' meldinger'}`;$('veivis').setAttribute('aria-expanded',veiAapen)}
$('veivis').onclick=()=>{veiAapen=!veiAapen;veiKort()};

// --- visning
let Zn=[],feste=[];
function regn(){const t=na(),her=der&&der.pa,f=passering(tur,t,der);tur.P.forEach(p=>{let q=f(p);if(q==null&&her&&der.km-p.km<10)q=t;p.tid=q;p.w=q!=null&&p.ts?vaer(p.ts,q):null});
  const k0=her?der.km:0;Zn=utsatt(tur.P).filter(z=>z.til>k0);feste=tur.notat.filter(q=>q.km>=k0-1);
  const N=[...Zn.map(z=>({...z,km:Math.max(k0,z.fra)})),...feste.map(q=>({...q,note:true})),...((tur.ul&&tur.ul.Z)||[]).filter(z=>z.til>k0).map(z=>({...z,ul:true,type:'ulykke',note:true,km:Math.max(k0,z.fra),fet:'Ulykkesutsatt strekning'+(z.sted?', '+z.sted:''),tekst:`${z.n} ulykker med personskade siden ${z.siden}${z.glatt?`, ${z.glatt} på snø, is eller glatt vei`:''}. ${kmt(z.til-Math.max(k0,z.fra))} km lang.`})),...((tur.vei&&tur.vei.M)||[]).filter(m=>m.til>k0-.2).map(m=>({note:true,vei:m,km:Math.max(k0,m.km),fet:veiTit(m),tekst:`${m.sted}. ${m.tekst}`})),...(()=>{const p=PS.id===tur.id&&her?PS.neste:tur.F&&!her?nestePause(tur.F,stoppMin(tur),0,m=>Math.max(t,tur.avgang)+6e4*m):null;return p&&p.km>k0?[{note:true,km:p.km,fet:'Pause: '+pauseNavn(p),tekst:(p.slag==='wc'?'Toalett.':p.slag==='kiosk'?'Bensinstasjon, som regel med toalett og drikke.':'Planlagt stopp.')+(p.slag!=='wc'?' Sjekk at det er åpent.':'')}]:[]})(),...(tur.fare||[]).filter(q=>q.i.some(i=>tur.P[i].tid!=null&&tur.P[i].tid>=q.fra&&tur.P[i].tid<=q.til)).map(q=>({note:true,far:true,km:Math.max(k0,tur.P[q.i[0]].km),fet:'Farevarsel: '+q.navn,tekst:q.tekst}))];
  return N.sort((a,b)=>a.km-b.km).map((q,i)=>({...q,nr:i+1,avst:q.km-k0,tid:f({km:q.km,min:vedKm(tur.L,q.km)[3]})??t}))}
const maal=z=>{const W=z.P.map(p=>p.w).filter(Boolean);if(!W.length)return'';const a=Math.min(...W.map(w=>w.t)),b=Math.max(...W.map(w=>w.t)),g=Math.max(...W.map(w=>w.g||0));return`${n0(a)===n0(b)?n0(a):n0(a)+' til '+n0(b)} ${n0(a)===n0(b)&&Math.abs(Math.round(a))===1?'grad':'grader'}`+(g>=8?`, kast ${n0(g)} m/s`:'')};
const stedFor=z=>{const a=z.P[0].sted,b=z.P.at(-1).sted;return a&&b&&a!==b?`${a}–${b}`:a||b||''};
let N=[],popp=null;
function tegn(){if(!tur)return;N=regn();const her=der&&der.pa,neste=N.find(q=>!q.note),T=tur.L.at(-1)[2],slutt=tur.P.at(-1).tid,hull=tur.P.filter(p=>p.tid!=null&&!p.w).length;
  const uls=her&&N.find(q=>q.ul&&(q.avst<.1||vedKm(tur.L,q.fra)[3]-der.min<=FOER)),inn=neste&&her&&neste.avst<.1;$('innhold').hidden=false;
  const sl=slutt==null?'':`Fremme ${dag(slutt)} ca. ${kl(slutt)}`;
  $('tit').textContent=neste?(inn?`${NAVN[neste.type]} her, i ${kmt(neste.til-der.km)} km til`:her?`${NAVN[neste.type]} om ${kmt(neste.avst)} km`:neste.km<1?`${NAVN[neste.type]} fra start`:`${NAVN[neste.type]} ${n0(neste.km)} km ut på turen`):!tur.hentet?'Henter været …':hull?'Været mangler for deler av ruten':'Ingen utsatte strekninger foran dere';
  $('und').textContent=[neste&&!inn?`${her?`Ca. ${varighet((neste.tid-na())/6e4)}, k`:'K'}l. ${kl(neste.tid)}${stedFor(neste)?', '+stedFor(neste):''}`:neste?stedFor(neste):'',her?`${kmt(T-der.km)} km igjen`:tur.navn,sl].filter(Boolean).join('. ')+'.';
  $('liste').innerHTML=N.map((q,i)=>SK.rad(q,i,true)).join('')||(hull||!tur.hentet?'':'<li><p>Ingen utsatte strekninger på resten av ruten.</p></li>');
  const gml=tur.hentet?(na()-tur.hentet)/6e4:null;$('alder').textContent=(gml==null?'Været er ikke hentet ennå.':`Været ble hentet kl. ${kl(tur.hentet)}${gml>120?', og er gammelt. Sjekk dekningen':''}.`)+(tur.hentet&&hull?` Været mangler for ${hull} av ${tur.P.length} steder, grå strek på kartet. Der kan det være utsatt uten at siden sier fra.`:tur.mangler?` ${tur.mangler} steder har eldre vær.`:'')+(tur.fareFeil?' Farevarsler ble ikke hentet.':'');
  if(uls){$('tit').textContent=uls.avst<.1?'Ulykkesutsatt strekning her':`Ulykkesutsatt strekning om ${kmt(uls.avst)} km`;$('und').textContent=uls.tekst+(neste?` ${inn?'Her: ':'Senere: '}${NAVN[neste.type].toLowerCase()}${inn?'':` om ${kmt(neste.avst)} km`}.`:'')}
  $('alder').textContent+=!tur.ul?' Henter ulykkesdata …':tur.ul.feil?' Ulykkesdata mangler for hele eller deler av ruten.':'';
  lagR.clearLayers();lagM.clearLayers();const linje=(a,b)=>[vedKm(tur.L,a),...tur.L.filter(q=>q[2]>a&&q[2]<b),vedKm(tur.L,b)].map(q=>[q[0],q[1]]);
  L.polyline(tur.L.map(q=>[q[0],q[1]]),{color:mork()?'#131416':'#fff',weight:12,interactive:false}).addTo(lagR);
  tur.P.forEach((p,i)=>{const a=i?(tur.P[i-1].km+p.km)/2:0,b=i<tur.P.length-1?(tur.P[i+1].km+p.km)/2:T;const forbi=her&&b<der.km;L.polyline(linje(a,b),{color:forbi?'#a9b0b8':p.w?farge(p.w.fare||p.w.c):'#8e8e93',weight:7,...(p.w||forbi?{}:{dashArray:'2 12'}),interactive:false}).addTo(lagR);
    if(p.w)L.circleMarker([p.lat,p.lon],{radius:kart.getZoom()<11?0:5,color:'#5f5f65',weight:kart.getZoom()<11?0:2,fillColor:'#fff',fillOpacity:1}).bindPopup(()=>!p.w?'Passert':`<b>${esc(p.sted||kmt(p.km)+' km')}</b>, kl. ${kl(p.tid)}<br>${n0(p.w.t)}°, nedbør ${p.w.mm.toFixed(1).replace('.',',')} mm${p.w.h===6?' på seks timer':''}, vind ${n0(p.w.v)} m/s${p.w.g==null?'':', kast '+n0(p.w.g)}`).addTo(lagM)});
  N.forEach((q,i)=>{const p=vedKm(tur.L,q.note&&!q.ul?q.km:(Math.max(q.fra,q.km)+q.til)/2);if(q.ul)L.polyline(linje(q.km,q.til),{color:'#d70015',weight:18,opacity:.35,interactive:false}).addTo(lagR).bringToBack();L.marker([p[0],p[1]],{icon:L.divIcon({className:'',html:ikon(q,28),iconSize:[34,34]}),title:q.note?q.fet:NAVN[q.type],zIndexOffset:500}).on('click',()=>vis(i)).addTo(lagM)});
  Zn.forEach(z=>z.P.forEach(p=>stedsnavn(tur,p)));for(const z of(tur.ul&&tur.ul.Z)||[]){if(z.lat==null){const p=vedKm(tur.L,(z.fra+z.til)/2);z.lat=+p[0].toFixed(4);z.lon=+p[1].toFixed(4)}stedsnavn(tur,z)}knapper();si();alarmer()}
function vis(i){const q=N[i];if(!q)return;folg=false;const a=vedKm(tur.L,q.km),b=vedKm(tur.L,q.note&&!q.ul?q.km:q.til),B=L.latLngBounds([[a[0],a[1]],[b[0],b[1]]]);kart.fitBounds(B,{maxZoom:13,padding:[40,40]});const m=vedKm(tur.L,q.note&&!q.ul?q.km:(q.km+q.til)/2);
  L.popup({maxWidth:270}).setLatLng([m[0],m[1]])  .setContent(`<b>${esc(q.note?q.fet:NAVN[q.type])}</b><br>${esc(q.note?q.tekst:[stedFor(q),maal(q)].filter(Boolean).join('. '))}<br>Om ${kmt(q.avst)} km, kl. ${kl(q.tid)}`).openOn(kart);SK.visKart();knapper()}
function hele(){folg=false;if(tur)kart.fitBounds(tur.L.map(q=>[q[0],q[1]]),{padding:[24,24]});knapper()}
function knapper(){$('pos').setAttribute('aria-pressed',vakt!=null);$('pos').textContent=vakt==null?'Start turen':der&&!folg?'Følg oss':'Stopp';$('stemme').setAttribute('aria-pressed',stemme);$('plan').hidden=!(tur&&tur.egen&&turer.length);$('hele').hidden=!tur;$('simuler').hidden=!tur;if($('timen'))$('timen').hidden=!tur||!!sim||vakt==null&&na()>=tur.avgang;$('simuler').textContent=sim?'Stopp prøvekjøringen':'Prøvekjør turen';
  $('turvalg').hidden=turer.length<2||!!(tur&&tur.egen);$('turvalg').innerHTML=turer.map((t,i)=>`<button data-t="${i}" aria-pressed="${i===valgt}">${esc(t.kort||t.navn)}</button>`).join('');skjerm()}

// --- stemme: 20 km før, og når dere kjører inn i strekningen
// All tale går gjennom snakk(). En annen stemme, for eksempel Grok, kan kobles på med kjorevaer.brukStemme().
let annenStemme=null,grok=null;const ti=()=>{window.speechSynthesis&&speechSynthesis.cancel();if(grok)grok.ti()};let taleTil=0,taleNiv=0,duckTm=null;
// Grok snakker engelsk når ikke norsk er valgt. Skjermen er på norsk uansett.
const AAPNE='Passasjer: åpne nettleseren på bilskjermen for å se varselet.';
const paaEngelsk=()=>les('sprak')!=='no',si2=(no,en)=>paaEngelsk()?en:no;
// iPhone demper musikk fra mobilen mens et varsel leses. Andre nettlesere har ikke dette, og lar musikken stå.
const dempMusikk=ms=>{try{const a=navigator.audioSession;if(!a||(grok&&grok.aktiv()))return;a.type='transient';clearTimeout(duckTm);duckTm=setTimeout(()=>{if(!(grok&&grok.aktiv()))a.type='auto'},ms)}catch{}};
// Kritisk går foran: det avbryter annen tale, og annen tale venter til det er sagt.
// på mobilen: be passasjeren åpne nettleseren i bilen når noe viktig meldes
const snakk=(t,slag='beskjed',niv=VANLIG)=>{if(!sim)briefTier();if(!bil&&slag==='beskjed'&&niv>=VIKTIG&&!t.endsWith(si2(AAPNE,EN.FAST.aapne)))t+=' '+si2(AAPNE,EN.FAST.aapne);if(!sim){const n=Date.now(),ms=1500+t.length*75;if(niv<KRITISK&&taleNiv===KRITISK&&n<taleTil){setTimeout(()=>{if(stemme&&!sim)snakk(t,slag,niv)},taleTil-n+200);return}if(niv===KRITISK&&taleNiv<KRITISK&&n<taleTil)ti();taleTil=Math.max(niv===KRITISK&&taleNiv===KRITISK?taleTil:0,n)+ms;taleNiv=niv;dempMusikk(taleTil-n+1500)}dispatchEvent(new CustomEvent('kjorevaer:beskjed',{detail:{slag,tekst:t,simulering:!!sim}}));if(annenStemme){try{const lest=Promise.resolve(annenStemme(t,slag));leses++;lest.finally(()=>{leses--}).then(ok=>{if(ok===false)nodstemme(t,niv,slag)},()=>nodstemme(t,niv,slag));return}catch{}}mobilstemme(t)};
// «varslene virker ikke» skal alltid høres: er Grok borte, leser mobilen, og kan den ikke det, plinger siden
const nodstemme=(t,niv,slag)=>{if(slag==='vakt'){if('speechSynthesis'in window)mobilstemme(t);else pling(false);return}if(niv===KRITISK&&!(grok&&grok.reserve()))mobilstemme(t)};
const mobilstemme=t=>{if(!('speechSynthesis'in window))return;const u=new SpeechSynthesisUtterance(t);const en=paaEngelsk();u.lang=en?'en-GB':'nb-NO';const v=speechSynthesis.getVoices().find(v=>(en?/^en/i:/^(nb|no)/i).test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u)};
// Tre myke pling: varme og dype når det blir rødt, lette og stigende når dere er ute.
let lyd=null,stille=false;// iPhone lar bare stemmen snakke senere hvis den er brukt i et trykk først
let taleKlar=false;const klarTale=()=>{if(taleKlar||!('speechSynthesis'in window)||!(navigator.userActivation?navigator.userActivation.isActive:false))return;taleKlar=true;try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}catch{}};
const aapneLyd=()=>{klarTale();try{lyd=lyd||new(window.AudioContext||window.webkitAudioContext)();lyd.resume()}catch{}};
const pling=ute=>{if(!lyd||!stemme)return;if(!sim)dempMusikk(6000);lyd.resume();(ute?[784,988,1175]:[523,523,523]).forEach((f,i)=>{const t=lyd.currentTime+.05+i*(ute?.3:.6),l=ute?.7:1.1;[[1,ute?.16:.42],[2,ute?.03:.1]].forEach(([m,v])=>{const o=lyd.createOscillator(),g=lyd.createGain();o.frequency.value=f*m;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+l);o.connect(g).connect(lyd.destination);o.start(t);o.stop(t+l+.02)})})};
// Tidlig beskjed om vær, 20 km før. Bare tale.
function si(){if(!stemme||!(der&&der.pa)||der.km<1)return;const z=tidlig();if(z){if(sim)sim.stopp='tidlig';loggfor('Tidlig beskjed',tidligTekst(z));snakk(si2(tidligTekst(z),EN.tidligE(z,(z.tid-na())/6e4)))}}
function tidlig(){for(const z of N.filter(q=>!q.note)){if(z.avst>20||vedKm(tur.L,z.fra)[3]-der.min<=FOER+1||sagt.some(s=>s.id===tur.id&&s.type===z.type&&Math.abs(s.til-z.til)<25))continue;
  sagt.push({id:tur.id,type:z.type,til:z.til});return z}}
const tidligTekst=z=>(`Om ${n0(z.avst)} kilometer, cirka ${n0(Math.max(1,(z.tid-na())/6e4))} minutter: ${NAVN[z.type]}. `+tale(maal(z)));
const tale=t=>t.replace('m/s','meter i sekundet').replace(/−/g,'minus ');

// --- rød prikk: tre pling, zoom inn på stedet, og rød til dere er ute. Så grønn, tre lette pling og zoom ut.
const lagA=L.layerGroup().addTo(kart);let akt=[],aktTur=null,prikk=null,foerZoom=11,viserTil=0,visTm=null,gronnTm=null,taleTm=null,strek='';
const flyttTil=(p,z)=>{if(!kart._animatingZoom)kart.setView(p,z)};
const hvor=z=>z.ul?(z.sted?`, ved ${z.sted}`:''):(t=>!t?'':t.includes('–')?`, mellom ${t.replace('–',' og ')}`:`, ved ${t}`)(stedFor(z)),lengde=z=>{const k=z.til-Math.max(z.fra,der?der.km:z.fra);return k<1.5?'omtrent én kilometer':`omtrent ${n0(k)} kilometer`};
const varselEn=(Z,A)=>EN.varselE(Z.map(z=>({...z,d:der?Math.max(0,z.fra-der.km):0,lengde:z.til-Math.max(z.fra,der?der.km:z.fra),stedE:z.ul?z.sted:stedFor(z)})),(Z.some(z=>!z.ul)?Z:A).map(z=>z.type));
const varselTekst=(nye,A)=>nye.map(z=>{const d=der?Math.max(0,z.fra-der.km):0,naar=d<.15?'Nå':d<1?`Om ${n0(Math.max(1,d*10))*100} meter`:`Om ${kmt(d)} kilometer`;return`${naar}${hvor(z)}: ${z.ul?`Ulykkesutsatt strekning, ${lengde(z)} lang. ${z.n} ulykker med personskade siden ${z.siden}${z.glatt?`, ${z.glatt} av dem på glatt vei`:''}`:`${NAVN[z.type]}, i ${lengde(z)}. ${tale(maal(z))}`}.`}).join(' ')+' '+raad((nye.some(z=>!z.ul)?nye:A).map(z=>z.type));
const farlige=()=>N.filter(z=>z.fra!=null&&z.til!=null&&(z.ul||!z.note));
const GJENTA=18e4;let sistPling=0; // de tre plingene gjentas hvert tredje minutt så lenge prikken er rød
// en zoom som kommer mens kartet alt zoomer, går tapt i kartet: vent til det står stille
let roNr=0;const iRo=(f,nr=++roNr,n=0)=>{if(nr!==roNr)return;if((!n||kart._animatingZoom)&&n<12)setTimeout(()=>iRo(f,nr,n+1),120);else f()};
const tittel=z=>z.type==='ulykke'?'Ulykkesutsatt strekning':NAVN[z.type];
// Værvarsel over hele skjermen. Legger seg oppå kartet, som i mellomtiden viser stedet.
const BILDETID=7000;let bildeTm=null;
const bko=lagKo();
function lukkBilde(){clearTimeout(bildeTm);$('bilde').hidden=true;let q=bko.neste(Date.now());while(q&&q.b==='igang')q=bko.neste(Date.now());if(q)tegnBilde(q)}
/** niv: 3 kritisk, 2 viktig, 1 vanlig. Det viktigste vises først, resten venter på tur i inntil to minutter. */
function visBilde(b,t,r,niv=VANLIG,lokal=true){const q=bko.inn({b,tit:t,r,niv,lokal},Date.now());if(q)tegnBilde(q)}
const tomBilder=(f)=>{if(bko.tom(f)||$('bilde').hidden)lukkBilde()};
function tegnBilde({b,tit:t,r,niv}){const m=BILDER.includes(b);$('bilde').className=[b,m?'':'uten',niv===KRITISK?'kritisk':''].filter(Boolean).join(' ');$('bikon').innerHTML=SK.kortIkon(b,niv,t);$('bmotiv').style.backgroundImage=m?`url(bilder/${b}.jpg)`:'none';$('btit').textContent=t;$('braad').textContent=r;$('bilde').hidden=false;clearTimeout(bildeTm);bildeTm=setTimeout(lukkBilde,BILDETID)}
$('bilde').onclick=lukkBilde;addEventListener('keydown',e=>{if(e.key==='Escape')lukkBilde()});
const omTekst=z=>{const d=der?z.fra-der.km:0;return d<.15?`${tittel(z)} her`:`${tittel(z)} om ${kmt(d)} km`};
// Lav sol rett imot, høyst hver halvtime. Regnes ut fra klokka, retningen og skyene.
const SOLTIT='Lav sol rett imot',SOLRAAD='Sola kan blende. Senk farten, øk avstanden og bruk solskjermen.';let solSist=0;
function solSteg(){if(!(der&&der.pa)||der.km<1||akt.length||na()-solSist<18e5)return false;const P=tur.P.filter(p=>p.w).reduce((a,p)=>!a||Math.abs(p.km-der.km)<Math.abs(a.km-der.km)?p:a,null);if(!P)return false;const T=tur.L.at(-1)[2];if(der.km+3>T||!motSol(na(),[der.lat,der.lon],[1,3].map(k=>vedKm(tur.L,der.km+k)),P.w.s))return false;solSist=na();return true}
function solVarsel(){if(!solSteg())return;if(sim)sim.stopp=sim.stopp||'sol';loggfor('Lav sol',SOLRAAD);visBilde('sol',SOLTIT,SOLRAAD);if(stemme)snakk(si2(`${SOLTIT}. ${SOLRAAD}`,EN.FAST.sol))}
function slukk(){tomBilder(q=>q.lokal);akt=[];strek='';prikk=null;lagA.clearLayers();clearTimeout(visTm);clearTimeout(gronnTm);clearTimeout(taleTm);viserTil=0;$('alarm').hidden=true}
function alarmer(){if(!tur)return;if(aktTur!==tur.id){slukk();aktTur=tur.id}
  // av ruten: ingen vet om dere er ute, så prikken slukkes uten å bli grønn
  if(!(der&&der.pa)){if(akt.length)slukk();return}
  if(der.km<2&&tur.avgang>na())return;
  const r=steg(akt,farlige(),tur.L,der),var_=akt.length;let ekstra=0;akt=r.aktive;if(r.nye.length||r.ute)forrige=0;if(r.nye.length)PS.rod=na();if(!sim&&r.nye.length){rodTid=Date.now();utsettBrief()}
  if(r.nye.length){const mest=r.nye.find(z=>z.ul)||r.nye[0];clearTimeout(gronnTm);if(!var_)foerZoom=Math.min(12,Math.max(9,kart.getZoom()));pling(false);sistPling=na();
    const vz=r.nye.find(z=>!z.ul)||mest;ekstra=BILDETID;if(vz.type!=='ulykke')visBilde(bildeFor(vz)||'',omTekst(vz),KORT(r.nye.map(z=>z.type)),KRITISK);loggfor('Varsel',varselTekst(r.nye,akt));if(sim)sim.stopp='bilde';const nye=r.nye;clearTimeout(taleTm);if(stemme)taleTm=setTimeout(()=>{if(akt.length)snakk(si2(varselTekst(nye,akt),varselEn(nye,akt)),'beskjed',KRITISK)},2100);
    // først stedet, så følger kartet dere mens strekningen er merket
    folg=true;viserTil=na()+7000+ekstra;kart.closePopup();const a=vedKm(tur.L,Math.max(mest.fra,der.km)),b=vedKm(tur.L,Math.min(mest.til,Math.max(mest.fra,der.km)+3));iRo(()=>kart.fitBounds([[a[0],a[1]],[b[0],b[1]]],{maxZoom:DYPEST,padding:[50,60]}));
    clearTimeout(visTm);visTm=setTimeout(()=>{viserTil=0;if(folg&&der&&akt.length)iRo(()=>der&&kart.setView([der.lat,der.lon],sim?11:13))},7000+ekstra);}
  if(r.ute){tomBilder(q=>q.lokal&&q.niv===KRITISK);loggfor('Ute av området','Dere er ute av det utsatte området.');if(sim)sim.stopp='gronn';lagA.clearLayers();strek='';prikk=null;clearTimeout(visTm);viserTil=0;pling(true);const p=[der.lat,der.lon];prikk=L.marker(p,{icon:L.divIcon({className:'',html:'<div class="prikk gronn"></div>',iconSize:[44,44]}),interactive:false,zIndexOffset:900}).addTo(lagA);
    $('alarm').hidden=false;$('alarm').className='gronn';$('atekst').textContent='Dere er ute av det utsatte området';if(folg){viserTil=na()+1500;iRo(()=>kart.setView(p,foerZoom))}gronnTm=setTimeout(()=>{if(!akt.length)slukk()},9000);$('araad').textContent='';knapper();return}
  if(akt.length&&!sim&&!r.nye.length&&na()-sistPling>=GJENTA){sistPling=na();pling(false)}
  if(!akt.length){if(prikk)prikk.setLatLng([der.lat,der.lon]);return}
  const s=akt.map(z=>z.fra+'-'+z.til).join();if(s!==strek){strek=s;lagA.clearLayers();prikk=null;for(const z of akt)L.polyline([vedKm(tur.L,z.fra),...tur.L.filter(q=>q[2]>z.fra&&q[2]<z.til),vedKm(tur.L,z.til)].map(q=>[q[0],q[1]]),{color:'#d70015',weight:20,opacity:.35,interactive:false}).addTo(lagA)}
  // prikken står der strekningen begynner, og følger dere når dere er inne i den
  const inne=akt.filter(z=>z.fra<=der.km),foran=akt.filter(z=>z.fra>der.km).sort((a,b)=>a.fra-b.fra),v=foran[0]||inne.find(z=>z.type==='ulykke')||inne[0],m=foran[0]?vedKm(tur.L,v.fra):[der.lat,der.lon];
  if(prikk)prikk.setLatLng([m[0],m[1]]);else prikk=L.marker([m[0],m[1]],{icon:L.divIcon({className:'',html:'<div class="prikk"></div>',iconSize:[44,44]}),interactive:false,zIndexOffset:900}).addTo(lagA);
  $('alarm').hidden=false;$('alarm').className='';const nyTekst=foran[0]?`${tittel(v)} om ${kmt(v.fra-der.km)} km`:`${tittel(v)}, ${kmt(Math.max(0,v.til-der.km))} km igjen`;if($('atekst').textContent!==nyTekst)$('atekst').textContent=nyTekst;const rd=raad(akt.map(z=>z.type));if($('araad').textContent!==rd)$('araad').textContent=rd;knapper()}

// --- pauser: toalett og drikke omtrent hvert 45. minutt
let STEDER=null,folk=les('folk')||[],PS={};
const hentSteder=async()=>{if(!STEDER)STEDER=await hent('steder.json?v=ny9');return STEDER};
async function pauserFor(T){if(T.F)return;try{const S=await hentSteder();if(tur!==T)return;T.F=langsRuten(T.L,S);husk();tegn()}catch{if(tur===T)T.Ffeil=true}}
const stoppMin=T=>(T.stopp||[]).map(q=>({...q,minutt:vedKm(T.L,q.km)[3]})),navnListe=()=>folk.length<2?folk[0]||'':folk.slice(0,-1).join(', ')+' eller '+folk.at(-1);
const pauseNavn=p=>p.navn||(p.slag==='wc'?'toalett langs veien':'pausested');
const nyPS=()=>({id:tur.id,sist:der.km<5?0:der.min,hvil:der.km<5?0:der.min,rod:0,hvilSagt:-99});
/** Ett steg: gir beskjeden som skal sies nå, eller null. Samme regel i kjøring og simulering. */
function pauseSteg(){if(!tur.F||!(der&&der.pa))return null;if(PS.id!==tur.id||der.min<PS.sist-60)PS=nyPS();const S=stoppMin(tur),naa=der.min;if(sim)for(const s of S)if(s.minutt<=naa&&s.minutt>PS.hvil)PS.hvil=s.minutt;const tid=m=>na()+6e4*(m-der.min);
  let p=nestePause(tur.F,S,PS.sist,tid);for(let i=0;p&&p.min<=der.min+.8&&i<9;i++){PS.sist=p.etter??p.min;p=nestePause(tur.F,S,PS.sist,tid)}
  PS.neste=p;const lenge=der.min-PS.hvil>=HVIL-VARSEL;
  if(p&&p.min-der.min<=VARSEL&&(na()-PS.rod>2e4||p.min-der.min<2)){PS.sist=p.etter??p.min;const o=p.slag==='stopp'?null:aapent(p,tid(p.min)),m=Math.max(1,Math.round(p.min-der.min)),hvem=navnListe();
    const tekst=`${p.slag==='wc'?'Da nærmer vi oss et toalett.':'Da nærmer vi oss muligheter for å tisse eller få påfyll av drikke.'} Om cirka ${m===1?'ett minutt':m+' minutter'}${p.navn?', '+(p.slag==='stopp'?'ved ':'')+p.navn:''}. ${p.planlagt?'Her har dere planlagt en pause. ':''}${o==null?'Jeg vet ikke om det er åpent. ':''}${lenge&&!p.planlagt?'Dere har kjørt i nesten to timer, så ta gjerne en lengre pause. ':''}Er det noen her som trenger å tisse${hvem?', '+hvem:''}?`;
    if(lenge)PS.hvilSagt=der.min;if(sim&&lenge)PS.hvil=p.min;return{p,lenge,ukjent:o==null,tekst,en:EN.pauseE({wc:p.slag==='wc',m,navn:p.navn,stopp:p.slag==='stopp',planlagt:p.planlagt,ukjent:o==null,lenge:lenge&&!p.planlagt,hvem}),tit:`Pause: ${pauseNavn(p)}`}}
  if(der.min-PS.hvil>=HVIL+12&&der.min-PS.hvilSagt>=45&&!(p&&p.min-der.min<25)){PS.hvilSagt=der.min;return{p:null,tekst:'Dere har kjørt i over to timer uten lengre pause. Stopp på neste trygge sted, og bytt sjåfør om dere kan.',en:EN.FAST.hvil,tit:'Tid for hvil'}}
  return null}
function pauser(){if(!tur)return;const b=pauseSteg();if(b){loggfor('Pause',b.tit.replace('Pause: ',''));if(sim)sim.stopp=sim.stopp||'pause';visBilde(pauseBilde(b)||'pause',b.p?`${pauseNavn(b.p)} om ${n0(Math.max(1,b.p.min-der.min))} min`:b.tit,pauseInfo(b),VANLIG,!!sim);if(stemme)snakk(si2(b.tekst,b.en),'pause');visPause=b.p&&{...b.p,id:tur.id}}
  merkPause();if(visPause&&(visPause.id!==tur.id||!(der&&der.pa)||der.min>visPause.min+.5))visPause=null;$('pausefelt').hidden=!visPause;if(visPause)$('pausefelt').textContent=`Pause om ${n0(Math.max(1,visPause.min-der.min))} min: ${pauseNavn(visPause)}`}
let visPause=null,anker=null;const lagS=L.layerGroup().addTo(kart);let merket='';
const pauseInfo=b=>{const p=b.p;if(!p)return b.tekst;const o=p.slag==='stopp'?null:aapent(p,na()+6e4*(p.min-der.min));return[p.slag==='kiosk'?'Bensinstasjon, som regel med toalett, mat og drikke.':p.slag==='wc'?'Toalett.':'Planlagt stopp.',o===true?'Skal være åpent.':p.slag==='stopp'?'':'Sjekk at det er åpent.',`${kmt(Math.max(0,p.km-der.km))} km igjen dit.`].filter(Boolean).join(' ')};
// neste pausested vises på kartet med navn
function merkPause(){const p=der&&der.pa&&PS.id===tur.id?visPause||PS.neste:null,n=p&&p.km>der.km-.3?p.km+pauseNavn(p):'';if(n===merket)return;merket=n;lagS.clearLayers();if(!n)return;const q=p.lat!=null?[p.lat,p.lon]:vedKm(tur.L,p.km);L.marker([q[0],q[1]],{icon:L.divIcon({className:'',html:'<div class="stoppm">P</div>',iconSize:[34,34]}),zIndexOffset:600}).bindTooltip(esc(pauseNavn(p)),{permanent:true,direction:'right',offset:[16,0]}).addTo(lagS)}
// Står dere stille i fem minutter, regnes det som pause, og tiden telles på nytt
function sto(){if(sim||!der||!tur)return;const p=[der.lat,der.lon];if(!anker||hav(anker.p,p)>.15){if(anker&&Date.now()-anker.t>3e5&&der.pa&&der.km>1)fortsettBrief();anker={p,t:Date.now()};return}if(Date.now()-anker.t>3e5&&der.pa&&PS.id===tur.id&&der.km>1){PS.sist=Math.max(PS.sist,der.min);PS.hvil=der.min}}

// --- vakt: sier høyt fra når varslene ikke virker
let tjenerTid=0,fixTid=0,mistet=false,spor=false,gammelSagt=false,skjultFra=0;
const vaktTekst=t=>{$('vakt').hidden=!t;$('vakt').textContent=t||''};
function mist(){spor=false;if(bil&&Date.now()-tjenerTid<2e4)return;if(vakt==null||sim||mistet||Date.now()-fixTid<12e4)return;mistet=true;lukkBrief();vaktTekst('Mistet posisjonen. Varslene virker ikke før den er tilbake. Det er normalt i en lang tunnel.');loggfor('Mistet posisjonen','Varslene virket ikke.');if(stemme)snakk(si2('Jeg har mistet posisjonen. Varslene virker ikke før den er tilbake. I en lang tunnel er det normalt.',EN.FAST.mistet),'vakt')}
function funnet(){fixTid=Date.now();spor=false;if(mistet){mistet=false;vaktTekst('');loggfor('Posisjonen er tilbake','Varslene virker igjen.');if(stemme)snakk(si2('Posisjonen er tilbake. Varslene virker igjen.',EN.FAST.tilbake),'vakt')}}
function sjekkVakt(){if(vakt==null||sim)return;if(Date.now()-fixTid>9e4&&!spor){spor=true;navigator.geolocation.getCurrentPosition(g=>egen_(g),mist,{enableHighAccuracy:true,maximumAge:0,timeout:25000})}
  const g=tur&&(tur.hentet?Date.now()-tur.hentet>108e5:Date.now()-tur.id>9e4),aldri=tur&&!tur.hentet;if(g&&!gammelSagt){gammelSagt=true;if(!mistet)vaktTekst(aldri?'Får ikke hentet værmeldingen. Stol på det dere ser ute.':'Værmeldingen er over tre timer gammel. Får ikke hentet ny.');if(stemme)snakk(si2(aldri?'Jeg får ikke hentet værmeldingen, så stol på det dere ser ute.':'Værmeldingen er over tre timer gammel. Jeg får ikke hentet en ny, så stol på det dere ser ute.',EN.FAST.gammelt),'vakt')}else if(!g&&gammelSagt){gammelSagt=false;if(!mistet)vaktTekst('')}}
setInterval(sjekkVakt,10000);

// --- posisjon
let forrige=0;
let uteSagt=false,uteTid=0;
/** Utenfor ruten lager siden en ny rute selv. Klarer den ikke det, virker ikke varslene, og det sies høyt, høyst hvert andre minutt, og når dere er tilbake. */
function ruteVakt(ute){if(sim||vakt==null)return;if(ute&&!uteSagt&&Date.now()-uteTid>12e4){uteSagt=true;uteTid=Date.now();loggfor('Utenfor ruten','Varslene virket ikke.');if(stemme)snakk(si2('Dere er utenfor ruten. Varslene virker ikke før dere er tilbake, eller har laget en ny rute.',EN.FAST.ute),'vakt')}else if(!ute&&uteSagt&&der&&der.pa){uteSagt=false;loggfor('Tilbake på ruten','Varslene virker igjen.');if(stemme)snakk(si2('Dere er tilbake på ruten. Varslene virker igjen.',EN.FAST.inne),'vakt')}}
function flytt(g,fraSim){if(sim&&!fraSim)return;if(!fraSim)funnet();const c=g.coords,p=[c.latitude,c.longitude];der={...(der||{}),lat:p[0],lon:p[1],noy:c.accuracy,tid:na(),pa:false};if(tur){const q=naermest(tur.L,p,der.km??null),slakk=.4+Math.min(c.accuracy,1000)/1000;der.avst=q.avst;if(q.avst<=slakk){utenfor=0;der.pa=true;der.km=q.km;der.min=q.min}else if(c.accuracy<300&&++utenfor<3&&der.km!=null)der.pa=true}
  lagP.clearLayers();L.circle(p,{radius:c.accuracy,color:'#0a6cff',weight:1,fillOpacity:.1,interactive:false}).addTo(lagP);L.marker(p,{icon:L.divIcon({className:'',html:'<div class="meg"></div>',iconSize:[26,26]}),title:'Her er dere',zIndexOffset:1000}).addTo(lagP);if(folg&&na()>viserTil)flyttTil(p,sim?11:Math.max(kart.getZoom(),akt.length?13:9));
  const ute=tur&&utenfor>=3;if(tur&&der.pa&&auto.feil&&!auto.gaar)auto={gaar:false,feil:false,t:0,p:null};if(ute&&!sim){utsettBrief();autoRute()}const uteFeil=!!(ute&&auto.feil&&!(tur.til&&hav([der.lat,der.lon],[tur.til.lat,tur.til.lon])<2));ruteVakt(uteFeil);$('varsel').hidden=!uteFeil;if(uteFeil)$('vtekst').textContent='Fikk ikke laget ny rute herfra. Siden prøver igjen selv. Varslene virker ikke før den er klar.';
  $('melding').textContent=c.accuracy>500?`Posisjonen er usikker (${kmt(c.accuracy/1000)} km).`:'';if(na()-forrige>5000||!forrige){forrige=na();tegn()}else alarmer();if(tur)solVarsel();pauser();sto();knapper()}
const posFeil=e=>{if(bil&&vakt!=null){$('melding').textContent=e.code===1?'Nettleseren gir ikke posisjon. Kartet følger det Grok vet. Tillat posisjon i adressefeltet for bedre varsler.':'Finner ikke posisjonen. Kartet følger det Grok vet.';return}$('melding').textContent=e.code===1?'Siden får ikke bruke posisjonen. Slå på posisjon for nettleseren i innstillingene på mobilen.':'Finner ikke posisjonen akkurat nå. Prøver videre.';if(e.code===1){selvStoppet=tur?tur.id:0;stopp()}};
// Nettleseren i Tesla kan fryse når posisjonen følges fast. Der spørres det hvert fjerde sekund i stedet.
let egenTid=0,spoerTm=null;const egen_=g=>{egenTid=Date.now();flytt(g)};
function foelg(){if(!bil)return navigator.geolocation.watchPosition(egen_,posFeil,{enableHighAccuracy:true,maximumAge:5000,timeout:30000});let opptatt=0;const spoer=()=>{if(Date.now()-opptatt<15000)return;opptatt=Date.now();navigator.geolocation.getCurrentPosition(g=>{opptatt=0;egen_(g)},e=>{opptatt=0;posFeil(e)},{enableHighAccuracy:true,maximumAge:2000,timeout:12000})};spoerTm=setInterval(spoer,4000);spoer();return 'bil'}
function slipp(){clearInterval(spoerTm);if(vakt!=='bil')navigator.geolocation.clearWatch(vakt)}
const stopp=()=>{lukkBrief();ventBrief=null;if(vakt!=null)slipp();vakt=null;der=null;utenfor=0;uteSagt=false;uteTid=0;anker=null;mistet=false;vaktTekst('');visPause=null;$('pausefelt').hidden=true;lagP.clearLayers();slukk();$('varsel').hidden=true;laas&&laas.release().catch(()=>{});laas=null;tegn();knapper();veiKort()};
const vaaken=async()=>{try{if(vakt!=null)laas=await navigator.wakeLock.request('screen')}catch{if(vakt!=null&&!bil)$('melding').textContent='Mobilen kan låse seg selv, og da stopper varslene. Slå av autolås i innstillingene før dere kjører.'}};
let selvStoppet=null;const gaar=()=>{if(tur&&vakt!=null)lagre('gaar',{id:tur.id,t:Date.now()})};
$('pos').onclick=()=>{if(vakt!=null){if(der&&!folg){folg=true;kart.setView([der.lat,der.lon],Math.max(kart.getZoom(),11));knapper()}else{selvStoppet=tur?tur.id:0;lagre('gaar',null);loggfor('Turen er stoppet','Stoppet på skjermen.');const A=tur&&tur.auto;auto={gaar:false,feil:false,t:0,p:null};stopp();if(A&&turer[valgt]&&turer[valgt].avgang>Date.now())velg(valgt)}return}if(!navigator.geolocation){$('melding').textContent='Denne nettleseren gir ikke posisjon.';return}folg=true;fixTid=Date.now();PS={};$('melding').textContent='Finner posisjonen …';kart.setZoom(Math.max(kart.getZoom(),11),{animate:false});if(!stemme&&!stille){stemme=true;aapneLyd();snakk(si2('Varsler er på.',EN.FAST.paa))}vakt=foelg();gaar();loggfor('Turen er startet',tur?tur.navn:'');vaaken();knapper();veiAapen=false;veiKort();SK.lukk();if(!visBrief('Turen er i gang')&&!document.hidden)visBilde('igang','Turen er i gang','La siden stå åpen.\nDa sier den fra i god tid.',VANLIG,false);direkte.tid=0;veisjekk('start')};
$('stemme').onclick=()=>{stemme=!stemme;stille=!stemme;if(stemme){aapneLyd();if(!('speechSynthesis'in window))$('melding').textContent='Nettleseren kan ikke lese opp, men siden plinger.';pling(false);snakk(si2('Varsler er på.',EN.FAST.paa))}else ti();if(stemme&&vakt==null)$('melding').textContent='Trykk «Start turen» også, ellers vet siden ikke når den skal si fra.';knapper();if(stemme)si()};

// --- simulering: kjører hele ruten med de samme reglene og viser hva dere ville fått beskjed om
let simHull=0;const STEG=.5,tidVed=(km,min,t0)=>t0+6e4*(min+(tur.stopp||[]).filter(s=>s.km<km-.05).reduce((a,s)=>a+s.min,0));
const stedVed=(km,t0)=>{const p=vedKm(tur.L,km);return{der:{pa:true,km:p[2],min:p[3],lat:p[0],lon:p[1]},t:tidVed(km,p[3],t0)}};
/** Alle varsler på turen, regnet ut uten lyd og kart. */
function varsler(t0){const g={der,sagt,N,PS,akt,solSist},ut=[],T=tur.L.at(-1)[2];sagt=[];PS={};solSist=0;let A=[];sim={t:t0};try{for(let km=0;km<=T;km=Math.min(T,km+STEG)){const q=stedVed(km,t0);der=q.der;sim.t=q.t;N=regn();if(!km)simHull=tur.P.filter(p=>!p.w).length;
    if(km>=1){const z=tidlig();if(z)ut.push({slag:'tidlig',km,t:q.t,z,tit:`Tidlig beskjed: ${NAVN[z.type].toLowerCase()} om ${n0(z.avst)} km`,tekst:tidligTekst(z)})}
    const r=steg(A,farlige(),tur.L,der);A=r.aktive;if(r.nye.length){PS.rod=q.t;const z=r.nye.find(q=>q.ul)||r.nye[0];ut.push({slag:'rod',km,t:q.t,z,tit:r.nye.map(tittel).join(' og ')+hvor(z).replace(/^, /,', '),tekst:varselTekst(r.nye,A)})}
    if(r.ute)ut.push({slag:'gronn',km,t:q.t});akt=A;if(solSteg())ut.push({slag:'sol',km,t:q.t,z:{fra:km,til:Math.min(T,km+3)},tit:SOLTIT,tekst:SOLRAAD});const b=pauseSteg();if(b)ut.push({slag:'pause',km,t:q.t,p:b.p,tit:b.tit,tekst:b.tekst});if(km>=T)break}}finally{akt=g.akt;solSist=g.solSist;der=g.der;sagt=g.sagt;N=g.N;PS=g.PS;sim=null}return ut}
let simV=[];
function visSimliste(t0){const R=simV.filter(v=>v.slag!=='gronn'),hull=simHull;$('simtit').textContent=`${R.length} ${R.length===1?'varsel':'varsler'} på denne turen`;
  $('simom').textContent=`Med avreise ${dag(t0)} kl. ${kl(t0)} og været slik det er meldt nå. Trykk på et varsel for å se stedet. Lyden gjentas hvert tredje minutt i rødt område.`+(hull?` Været mangler for ${hull} av ${tur.P.length} steder, så det kan bli flere varsler.`:'')+(tur.ul&&!tur.ul.feil?'':' Ulykkesdata mangler for hele eller deler av ruten.');
  $('simol').innerHTML=simV.map((v,i)=>v.slag==='gronn'?'':`<li><button data-v="${i}">${SK.simIkon(v)}<span class="tx"><b>${esc(v.tit)}</b><small>${esc(v.tekst)}</small></span><span class="km">${kmt(v.km)} km<small>${kl(v.t)}</small></span></button></li>`).join('')||'<li><p>Ingen varsler med været slik det er meldt nå.</p></li>'}
let simNr=0,simGml=null;
function avslutt(){if(!simGml)return;simNr++;sim=null;der=simGml.der;sagt=simGml.sagt;PS=simGml.PS;solSist=simGml.solSist;visPause=null;$('pausefelt').hidden=true;stemme=simGml.stemme;folg=simGml.folg;simGml=null;ti();slukk();lagP.clearLayers();$('simfelt').hidden=true;$('melding').textContent='';if(tur)tegn();knapper()}
async function simuler(){if(simGml){avslutt();return}if(!tur)return;if(vakt!=null&&der&&der.pa&&der.km>=2){$('melding').textContent='Prøvekjøring er slått av mens dere kjører, så de ekte varslene ikke forstyrres.';return}
  if(!tur.hentet||!tur.ul||tur.ulTravel||tur.travel||!(tur.F||tur.Ffeil)){$('melding').textContent='Vent litt, vær og ulykkesdata hentes fortsatt.';return}
  const T=tur,t0=Math.max(tur.avgang||0,Date.now()),maks=T.L.at(-1)[2];aapneLyd();simV=varsler(t0);visSimliste(t0);SK.lukk();veisjekk(false);
  const nr=++simNr;simGml={der,sagt,stemme,folg,PS,solSist};slukk();solSist=0;sagt=[];PS={};visPause=null;stemme=true;folg=true;sim={t:t0};$('simfelt').hidden=false;kart.closePopup();kart.setView([T.L[0][0],T.L[0][1]],11,{animate:false});knapper();snakk(si2('Simulering starter.',EN.FAST.sim));
  const ferdig=()=>nr!==simNr,tale_=()=>window.speechSynthesis&&(speechSynthesis.speaking||speechSynthesis.pending)||!!grok&&grok.leser();
  for(let km=0;;km=Math.min(maks,km+STEG)){if(ferdig())return;const q=stedVed(km,t0);sim.t=q.t;sim.stopp=null;sim.hopp=false;forrige=0;der={...q.der};flytt({coords:{latitude:q.der.lat,longitude:q.der.lon,accuracy:5}},true);
    $('simtekst').textContent=`Prøvekjøring: ${n0(km)} av ${n0(maks)} km, kl. ${kl(q.t)}`;
    if(sim.stopp){const s=Date.now(),min={rod:7500,bilde:14500,sol:7200,gronn:2600,tidlig:1500,pause:7600}[sim.stopp];while(!ferdig()&&!sim.hopp&&(Date.now()-s<min||(tale_()&&Date.now()-s<30000)))await pause(120);if(ferdig())return;if(sim.hopp){clearTimeout(taleTm);ti();tomBilder(q=>q.lokal)}if(akt.length&&folg){viserTil=0;clearTimeout(visTm)}}
    if(km>=maks)break;await pause(35)}
  if(!ferdig()){avslutt();$('melding').textContent='';hele();SK.aapne('simliste')}}
$('simuler').onclick=simuler;$('simstopp').onclick=()=>{avslutt();SK.aapne('simliste')};$('simneste').onclick=()=>{if(sim)sim.hopp=true};
$('simol').onclick=e=>{const b=e.target.closest('button');if(!b)return;avslutt();SK.lukk();SK.visKart();const v=simV[+b.dataset.v];if(!v.z){const m=v.p?[v.p.lat??vedKm(tur.L,v.p.km)[0],v.p.lon??vedKm(tur.L,v.p.km)[1]]:vedKm(tur.L,v.km);folg=false;kart.setView([m[0],m[1]],DYPEST);L.popup({maxWidth:270}).setLatLng([m[0],m[1]]).setContent(`<b>${esc(v.tit)}</b><br>Du får beskjed ${kmt(v.km)} km ut på turen, kl. ${kl(v.t)}.`).openOn(kart);knapper();return}const z=v.z,a=vedKm(tur.L,z.fra),c=vedKm(tur.L,z.til),m=vedKm(tur.L,(z.fra+z.til)/2);folg=false;kart.fitBounds(tur.L.filter(q=>q[2]>=z.fra&&q[2]<=z.til).map(q=>[q[0],q[1]]).concat([[a[0],a[1]],[c[0],c[1]]]),{maxZoom:DYPEST,padding:[40,40]});L.popup({maxWidth:270}).setLatLng([m[0],m[1]]).setContent(`<b>${esc(v.tit)}</b><br>Du får beskjed ${kmt(v.km)} km ut på turen, kl. ${kl(v.t)}.`).openOn(kart);knapper()};

// --- loggen: varsler og værhendelser underveis. Ligger bare i denne nettleseren, og deles med Grok når delingen er på.
let L_=(les('logg')||[]).filter(q=>Date.now()-q.t<14*864e5);
function loggfor(slag,tekst){if(sim)return;const s=der&&der.pa&&tur?tur.P.reduce((a,p)=>p.sted&&(!a||Math.abs(p.km-der.km)<Math.abs(a.km-der.km))?p:a,null):null;
  const q={t:Date.now(),slag,tekst:String(tekst).slice(0,300),...(s&&Math.abs(s.km-der.km)<8?{sted:s.sted}:{}),...(der&&der.pa?{km:Math.round(der.km)}:{})};const f=L_.at(-1);if(f&&f.slag===q.slag&&f.tekst===q.tekst&&q.t-f.t<6e4)return;L_.push(q);L_=L_.slice(-400);lagre('logg',L_);if(!$('logg').hidden)visLogg()}
const loggDato=t=>new Intl.DateTimeFormat('nb-NO',{timeZone:'Europe/Oslo',weekday:'long',day:'numeric',month:'long'}).format(t),loggSted=q=>[q.sted&&'Ved '+q.sted,q.km!=null&&q.km+' km ut'].filter(Boolean).join(', ')+(q.sted||q.km!=null?'.':'');
function visLogg(){let d='';$('loggol').innerHTML=[...L_].reverse().map(q=>{const n=loggDato(q.t),h=n!==d?`<li><h3>${esc(n[0].toUpperCase()+n.slice(1))}</h3></li>`:'';d=n;return`${h}<li class="lg"><b>${kl(q.t)}</b><span><b>${esc(q.slag)}</b><small>${esc([q.tekst,loggSted(q)].filter(Boolean).join(' '))}</small></span></li>`}).join('')||'<li><p>Ingenting er logget ennå. Loggen fylles når turen går.</p></li>';$('loggkopi').hidden=$('loggslett').hidden=!L_.length}
$('loggknapp').onclick=()=>{visLogg();SK.aapne('logg')};
$('loggkopi').onclick=async()=>{try{await navigator.clipboard.writeText(L_.map(q=>`${loggDato(q.t)} kl. ${kl(q.t)}: ${q.slag}. ${[q.tekst,loggSted(q)].filter(Boolean).join(' ')}`).join('\n'));$('loggkopi').textContent='Kopiert'}catch{$('loggkopi').textContent='Fikk ikke kopiert'}setTimeout(()=>{$('loggkopi').textContent='Kopier loggen'},2500)};
let slettTm=null;$('loggslett').onclick=()=>{if(!slettTm){$('loggslett').textContent='Trykk igjen for å slette';slettTm=setTimeout(()=>{slettTm=null;$('loggslett').textContent='Slett loggen'},4000);return}clearTimeout(slettTm);slettTm=null;$('loggslett').textContent='Slett loggen';L_=[];lagre('logg',null);visLogg()};

// --- store værskifter: meldes når varselet for resten av ruten blir klart verre
let skifteSagt=[];
function skifte(foer){const km=der&&der.pa?der.km:0,{nye,borte}=vaerskifte(foer,Zn,km),t=Date.now();skifteSagt=skifteSagt.filter(q=>t-q.t<72e5);
  for(const z of borte)loggfor('Værskifte',`${NAVN[z.type]} er ikke lenger meldt${hvor(z)}.`);
  const N_=nye.filter(z=>!skifteSagt.some(q=>q.type===z.type&&Math.abs(q.fra-z.fra)<25));if(!N_.length)return;for(const z of N_){skifteSagt.push({type:z.type,fra:z.fra,t});loggfor('Værskifte',`Nytt i varselet: ${NAVN[z.type].toLowerCase()}${hvor(z)}. ${maal(z)}.`)}
  const z=N_[0],d=Math.max(0,z.fra-km),om=km?`om ${kmt(d)} km`:`${n0(z.fra)} km ut på turen`;visBilde(bildeFor(z)||'',`Været har endret seg`,`${NAVN[z.type]} er nå meldt${hvor(z)}, ${om}.${N_.length>1?` Det er ${N_.length} nye utsatte strekninger.`:''} ${raad([z.type])}`,VIKTIG,false);
  if(stemme){pling(false);setTimeout(()=>{if(stemme&&!sim)snakk(si2(`Værvarselet har endret seg. ${NAVN[z.type]} er nå meldt${hvor(z)}, ${km?`om ${n0(d)} kilometer`:`${n0(z.fra)} kilometer ut på turen`}. ${raad([z.type])}`,EN.skifteE(z,stedFor(z),km?d:z.fra,!km)),'beskjed',VIKTIG)},2100)}}

// --- meldinger fra andre boter via Grok. Kritiske går foran alt annet, vanlige venter på tur.
let innSett=les('innsett')||[];
function innkommet(M){if(sim&&(M||[]).some(m=>m.niv===KRITISK&&!innSett.includes(m.id)))avslutt();if(sim)return;
  for(const m of M||[]){if(innSett.includes(m.id))continue;innSett=[...innSett,m.id].slice(-40);lagre('innsett',innSett);const k=m.niv===KRITISK;loggfor(k?'Kritisk melding':'Melding',`${m.fra?m.fra+': ':''}${m.hva}${m.raad?'. '+m.raad:''}`);visBilde('',m.hva,[m.raad,m.fra&&'Fra '+m.fra].filter(Boolean).join(' '),k?KRITISK:VANLIG,false);if(stemme){if(k)pling(false);setTimeout(()=>{if(stemme&&!sim)snakk(`${m.hva}. ${m.raad||''}`.trim(),'beskjed',k?KRITISK:VANLIG)},k?2100:0)}}}

// --- briefing: hva venter den neste timen? Vises ved start og når turen fortsetter. Varsler legger seg alltid over eller lukker den.
let BR=null,brief=null;import('./brief.js?v=ny9').then(m=>{BR=m}).catch(()=>{});
const ferskPos=()=>!!(der&&der.pa)&&!mistet&&na()-der.tid<12e4;
const briefKilder=()=>{const t=Date.now(),v=tur.vei,min=x=>{const m=Math.round((t-x)/6e4);return m<1?'nå':m<60?`${m} min`:`${Math.floor(m/60)} t ${m%60} min`},G=!!grokOppsett(),K=[];
  K.push(ferskPos()?{navn:'Posisjon',st:'ok',tekst:tjenerTid>egenTid&&Date.now()-tjenerTid<12e4?'beregnet':`±${n0(der.noy||0)} m`}:{navn:'Posisjon',st:t-brief.fra>2e4?'feil':'venter',tekst:t-brief.fra>2e4?'mangler':'søker'});
  K.push(!tur.hentet?{navn:'Vær',st:tur.travel||tur.vaerTravel||t-brief.fra<15e3?'venter':'feil',tekst:tur.travel||tur.vaerTravel||t-brief.fra<15e3?'henter':'mangler'}:{navn:'Vær',st:t-tur.hentet>54e5||tur.mangler?'feil':'ok',tekst:t-tur.hentet>54e5?min(tur.hentet)+', gammelt':tur.mangler?'delvis gammelt':min(tur.hentet)});
  if(tur.fareFeil)K.push({navn:'Farevarsler',st:'feil',tekst:'mangler'});
  K.push(v&&v.feil?{navn:'Vegvesenet',st:'feil',tekst:'mangler'}:v&&v.tid?{navn:'Vegvesenet',st:t-v.tid>15e5?(tur.veiTravel&&t-brief.fra<2e4?'venter':'feil'):'ok',tekst:min(v.tid)}:{navn:'Vegvesenet',st:t-brief.fra>3e4?'feil':'venter',tekst:t-brief.fra>3e4?'mangler':'sjekker'});
  if(G)K.push(v&&v.politi?{navn:'Politiet',st:'ok',tekst:v.tid?min(v.tid):''}:{navn:'Politiet',st:v&&(v.tid||v.feil)?'feil':t-brief.fra>3e4?'feil':'venter',tekst:v&&(v.tid||v.feil)||t-brief.fra>3e4?'mangler':'sjekker'});
  K.push(!tur.ul?{navn:'Ulykkessteder',st:t-brief.fra>25e3?'feil':'venter',tekst:t-brief.fra>25e3?'mangler':'henter'}:tur.ul.feil?{navn:'Ulykkessteder',st:'feil',tekst:'delvis'}:{navn:'Ulykkessteder',st:'ok',tekst:'klart'});return K};
/** Samler det appen vet om den neste timen. Uten posisjon regnes den bare ut før avreise, da fra start. */
function briefData(){const t=na(),her=ferskPos(),foer=!her&&t<tur.avgang&&!(der&&der.pa&&der.km>=2),s={kilder:briefKilder(),pos:her||foer,sent:Date.now()-brief.fra>2e4};if(foer)s.kilder=s.kilder.filter(k=>k.navn!=='Posisjon');if(!s.pos)return s;
  const R=regn(),f=passering(tur,t,der),L=tur.L,T=L.at(-1)[2],k0=her?der.km:0,tid=k=>f({km:k,min:vedKm(L,k)[3]})??t,t0=tid(k0),naar=m=>{let a=k0,b=T;if(tid(T)<=t0+m*6e4)return T;for(let i=0;i<22;i++){const q=(a+b)/2;tid(q)<=t0+m*6e4?a=q:b=q}return a},k1=naar(60);
  Object.assign(s,{t0,avreise:t0-t>12e4,km0:k0,km1:k1,P:tur.P.filter(p=>p.km>=k0-5.1&&p.km<=k1+5.1&&p.tid!=null)});s.hull=tur.hentet?s.P.some(p=>!p.w):false;
  const E=[];for(const w of tur.fare||[]){const I=w.i.filter(i=>{const p=tur.P[i];return p.tid!=null&&p.km>=k0-5.1&&p.km<=k1+5.1&&p.tid>=w.fra&&p.tid<=w.til});if(!I.length)continue;const a=Math.max(k0,tur.P[I[0]].km-5),fra=I[0]===0?k0:a;E.push({slag:'hendelse',vaer:true,t:tid(fra),km:fra,avst:fra-k0,kmTil:tur.P[I.at(-1)].km+5,tit:'Farevarsel: '+w.navn,titE:'Official weather warning',sub:`${w.tekst.split('. ')[0]}. Meteorologisk institutt`,raad:'Les hele varselet i lista under kartet før dere kjører.'})}
  for(const q of R){if(q.far)continue;const langt=q.tid>=t0+36e5,b={t:q.tid,km:q.km,avst:q.avst,langt};if(q.vei){const m=q.vei,st=m.niv==='stengt',kan=!st&&!!m.naarT,snart=m.naarT==='Stenger'&&m.tid;E.push({...b,slag:st?'stengt':'hendelse',lav:!st&&!kan&&m.slag==='annet',fast:!!snart,alvor:['ulykke','kolonne','stengt'].includes(m.slag)&&!m.usikker,usikker:!!m.usikker||kan,tit:st||kan?(snart?`Veien stenger kl. ${kl(m.tid)}`:'Stengt vei'):HVA[m.slag]||'Trafikkmelding',titE:st||kan?(snart?`Road closing at ${kl(m.tid).replace('.',':')}`:'Closed road'):EN.HVAE[m.slag]?EN.HVAE[m.slag][0].toUpperCase()+EN.HVAE[m.slag].slice(1):'Traffic report',sub:`${m.sted}. ${kan?m.naarT+naarTid(m.tid)+'. ':''}${m.politi?'Politiet':'Vegvesenet'}`,raad:st?'Sjekk en annen vei.':kan?'Les meldingen i lista under kartet, og ring 175 ved tvil.':HRAAD[m.slag]||'Les meldingen før dere kjører.'})}
    else if(q.ul)E.push({...b,slag:'ulykke',kmTil:q.til,tit:'Ulykkesutsatt strekning',titE:'Accident-prone stretch',sub:`${q.sted?q.sted+'. ':''}${q.n} ulykker med personskade siden ${q.siden}`,raad:raad(['ulykke'])});
    else if(!q.note)E.push({...b,slag:'vaer',kmTil:q.til,tit:NAVN[q.type],titE:EN.EN[q.type],sub:[stedFor(q),maal(q)].filter(Boolean).join('. '),raad:raad([q.type])});
    else E.push({...b,slag:/^Pause: /.test(q.fet)?'pause':'info',tit:q.fet,sub:q.tekst})}
  // lav sol og solnedgang, regnet ut langs ruten
  let sol0=null,ned=null,for_=null;for(let m=0;m<=60;m+=4){const k=naar(m),p=vedKm(L,k),tt=t0+m*6e4,h=solStaa(tt,p[0],p[1]).hoyde,w=s.P.reduce((a,q)=>q.w&&(!a||Math.abs(q.km-k)<Math.abs(a.km-k))?q:a,null);if(sol0==null&&w&&k+3<T&&motSol(tt,p,[1,3].map(d=>vedKm(L,k+d)),w.w.s))sol0={t:tt,km:k};if(for_!=null&&for_>-.8&&h<=-.8&&!ned)ned={t:tt,km:k};for_=h}
  if(sol0)E.push({...sol0,avst:sol0.km-k0,slag:'sol',tit:SOLTIT,titE:'Low sun straight ahead',sub:'Kan blende i klarvær',raad:SOLRAAD});if(ned)E.push({...ned,avst:ned.km-k0,slag:'info',tit:'Sola går ned',sub:'Mørkere, og ofte glattere'});
  if(k1>=T-.05)E.push({t:tid(T),km:T,avst:T-k0,slag:'info',tit:'Fremme',sub:tur.til&&tur.til.navn||''});s.E=E;
  s.L=[vedKm(L,k0),...L.filter(q=>q[2]>k0&&q[2]<k1),vedKm(L,k1)];const hv=Math.ceil(s.L.length/260);s.L=s.L.filter((q,i,A)=>i%hv===0||i===A.length-1);s.merker=[15,30,45,60].map(m=>({km:naar(m),tekst:`+${m} min`})).filter((m,i)=>i===0||m.km<T-.05);return s}
const settInn=(id,h)=>{const e=$(id);if(e._h!==h){e._h=h;e.style.setProperty('--puls',`-${Date.now()%1800}ms`);e.innerHTML=h}};
// Veien står stille mens den forteller, så bevegelsene ikke starter på nytt hvert sekund. Nye farer eller ny skjermstørrelse tegner den likevel om.
const briefVei=(s,b,B,H)=>{try{const k=[B,H,...b.E.map(e=>e.nr+BR.merke(e)+!!e.langt)].join();if(film&&film.start&&film.b===brief&&film.k===k)return film.html;const h=BR.veien({E:b.E,merker:s.merker,km0:s.km0,B,H});if(film&&film.b===brief){film.k=k;film.html=h}return h}catch{return BR.sporkart({L:s.L,E:b.E,merker:s.merker,B,H})}};
// --- fortellingen: lytter bare etter om noe leses nå, og flytter blikket. Rører aldri stemmen, teksten eller hvor lenge briefingen vises.
let film=null;const RO=matchMedia('(prefers-reduced-motion: reduce)'),hoeres=()=>!!(grok&&grok.leser()||window.speechSynthesis&&speechSynthesis.speaking);
const filmVis=()=>{const B=$('brief');if(!film||film.b!==brief||!brief){delete B.dataset.film;delete B.dataset.naa;B.classList.remove('topplys');for(const e of B.querySelectorAll('.naa,.sagt'))e.classList.remove('naa','sagt');return}const g=!!film.start,n=film.F?film.F[film.n].hva:'';B.dataset.film=g?'gar':'venter';B.dataset.naa=g&&['veien','grader'].includes(n)?n:g?'fare':'';const sagt=g?film.F.slice(0,film.n).map(f=>f.hva):[];
  B.classList.toggle('topplys',!!(g&&brief.b.topp&&n===BR.merke(brief.b.topp)));for(const e of $('brkart').querySelectorAll('[data-e]')){const h=e.dataset.e;e.classList.toggle('naa',g&&h===n);e.classList.toggle('sagt',sagt.includes(h))}[...$('brliste').children].forEach((li,i)=>{const e=brief.b.E[i];li.classList.toggle('naa',!!(g&&e&&BR.merke(e)===n))})};
const filmSlutt=()=>{if(film){clearInterval(film.tm);film=null}filmVis()};
const filmKlar=()=>{filmSlutt();if(!RO.matches)film={b:brief,start:0};filmVis()};
const filmStart=(tekst,stille)=>{try{if(!film||film.b!==brief||film.F)return;film.F=BR.fortelling(brief.b,tekst);film.ms=tekst.length*Math.max(50,Math.min(110,+les('brieftempo')||75));film.n=0;film.fra=Date.now();film.lyd=false;const f=film;
  f.tm=setInterval(()=>{try{if(film!==f||brief!==f.b||!brief){clearInterval(f.tm);if(film===f)filmSlutt();return}const t=Date.now(),L=!stille&&hoeres();if(!f.start){if(!L&&!stille&&t-f.fra<6e3)return;f.start=t;f.lyd=L}else if(L&&!f.lyd){f.start=t;f.lyd=true;f.n=0}
    const gaatt=t-f.start;if(f.lyd&&!L&&gaatt>400){if(gaatt>4e3)lagre('brieftempo',Math.round(gaatt/tekst.length));return filmSlutt()}if(gaatt>(f.lyd?f.ms*1.8:f.ms))return filmSlutt();
    let n=0;while(n<f.F.length-1&&gaatt>=f.F[n+1].p*f.ms)n++;if(n!==f.n||!f.vist){f.n=n;f.vist=true;filmVis()}}catch{filmSlutt()}},80)}catch{filmSlutt()}};
function tegnBrief(){if(!brief)return;const s=briefData(),b=BR.briefing(s);brief.b=b;$('brief').className=b.rod?'rod':'';$('brtid').textContent=s.pos?`${kl(s.t0)}–${kl(s.t0+36e5)}`:kl(na());$('brhva').textContent=brief.tit;const fr=s.pos&&tur.P.at(-1).tid;$('brfram').textContent=fr?`${kmt(tur.L.at(-1)[2]-s.km0)} km igjen. Fremme ca. ${kl(fr)}`:'';
  if($('brtit').textContent!==b.tit)$('brtit').textContent=b.tit;$('brsub').textContent=[b.sub,b.huller].filter(Boolean).join(' ');$('brrod').hidden=!akt.length;if(akt.length)$('brrod').textContent=[$('atekst').textContent+'.',$('araad').textContent===b.sub?'':$('araad').textContent].filter(Boolean).join(' ');
  if(b.topp)b.E.forEach(e=>{e.topp=e.nr===b.topp.nr});const K=$('brkart'),B=Math.max(300,K.clientWidth),H=Math.max(180,K.clientHeight);settInn('brkart',s.pos?briefVei(s,b,B,H):'<p class="tomt">Veien tegnes når posisjonen er funnet.</p>');
  settInn('brmaal',s.pos?BR.maalere(b.M):'');settInn('brliste',BR.funnliste(b,kl));settInn('brkilder',BR.kilder(b.K));$('brlyd').hidden=!stemme||!!lyd&&lyd.state==='running';try{filmVis()}catch{}
  if(!b.venter&&!brief.klar)brief.klar=Date.now()}
// leses: beskjeder Grok ennå ikke har lest ferdig. Briefingen leses bare når ingen andre venter, så den aldri kan ta med seg en viktig beskjed når den stoppes
let leses=0,briefTale=0,briefSist=0,ventBrief=null;
// opplesingen av briefingen viker for alt annet som skal sies
const briefTier=()=>{if(briefTale&&briefTale===taleTil){ti();taleTil=0;taleNiv=0}briefTale=0};
function lukkBrief(ferdig){if(!brief)return;clearInterval(brief.tm);brief=null;$('brief').hidden=true;try{filmSlutt()}catch{}if(ferdig!==true)briefTier()}
/** Rød fare eller manglende posisjon går foran. Briefingen kommer når varselet er vist og lest, innen et kvarter. Inne i et rødt område vises det røde feltet øverst i den. */
let rodTid=0;const utsettBrief=()=>{if(brief&&brief.sett<8e3)ventBrief={tit:brief.tit,t:Date.now(),lese:!brief.lest};lukkBrief()};
const rodRo=()=>!akt.length?$('alarm').hidden:!!der&&akt.every(z=>z.fra<=der.km+.1)&&Date.now()-rodTid>9e3;
function briefEtter(){if(!ventBrief||brief||sim)return;if(Date.now()-ventBrief.t>9e5){ventBrief=null;return}if(!valg&&ferskPos()&&rodRo()&&$('bilde').hidden&&!leses&&Date.now()>taleTil&&!document.hidden&&!document.querySelector('dialog[open]')&&!document.body.classList.contains('harside')){const v=ventBrief;ventBrief=null;visBrief(v.tit,v.lese,true)}}
setInterval(()=>{try{briefEtter()}catch{ventBrief=null}},1500);
/** Åpner briefingen. Gir false når den ikke kan vises, så den som spør kan vise det gamle i stedet. */
function visBrief(tit,lese=true,klarert=false){if(valg&&lese){ventBrief={tit,t:Date.now(),lese:true};return false}if(!BR||!$('brief')||!tur||sim||document.hidden||document.querySelector('dialog[open]'))return false;if(lese&&!klarert&&akt.length){ventBrief={tit,t:Date.now(),lese:true};return false}lukkBrief();ventBrief=null;if(lese)briefSist=Date.now();brief={fra:Date.now(),tit,klar:0,sett:0,lest:!lese};$('brkart').classList.add('ny');try{filmKlar()}catch{}
  try{$('brief').hidden=false;tegnBrief();let sist=Date.now();brief.tm=setInterval(()=>{try{const t=Date.now(),d=t-sist;sist=t;if(!brief)return;if(sim||!tur)return lukkBrief();tegnBrief();if(!$('bilde').hidden)return;if(brief.klar)brief.sett+=d;
      if(!brief.lest&&stemme&&!leses&&t>taleTil+400&&(brief.klar?t-brief.klar>1200:t-brief.fra>3e4)&&ferskPos()){brief.lest=true;const x=BR.tale(brief.b,paaEngelsk());if(x){snakk(x);briefTale=taleTil;brief.sett=Math.min(brief.sett,4e3);filmStart(x)}else filmSlutt()}
      if(film&&!film.F&&brief&&brief.klar&&t-brief.klar>700&&(brief.lest||!stemme)){const x=BR.tale(brief.b,paaEngelsk());x?filmStart(x,true):filmSlutt()}
      if(t-brief.fra>2e3&&brief.b.E.length)$('brkart').classList.remove('ny');if(brief.sett>BRTID||t-brief.fra>75e3)lukkBrief(true);else if(!ferskPos()&&t-brief.fra>35e3&&!brief.b.E.length)utsettBrief()}catch(e){lukkBrief()}},1000);return true}catch(e){lukkBrief();return false}}
const BRTID=2e4,fortsettBrief=()=>Date.now()-briefSist>3e5&&visBrief('Turen fortsetter');addEventListener('keydown',e=>{if(e.key==='Escape')lukkBrief()});if($('brief'))$('brief').onclick=()=>lukkBrief();if($('timen'))$('timen').onclick=e=>{e.stopPropagation();SK.lukk();if(!visBrief('Den neste timen',false))$('melding').textContent='Fikk ikke vist den neste timen akkurat nå.'};

// --- våkner selv: ved avgang, når bilen kjører langs ruten, og når siden åpnes igjen midt i turen
let anker0=null,flyttetKm=0,paaRuten=false,sistFlytt=0,posLov=false,posNei=false;
if(navigator.permissions)navigator.permissions.query({name:'geolocation'}).then(p=>{const s=()=>{posLov=p.state==='granted';posNei=p.state==='denied'};s();p.onchange=s}).catch(()=>{});
const turMin=T=>T.L.at(-1)[3]+(T.stopp||[]).reduce((a,s)=>a+(s.min||0),0);
function vekkSteg(){if(sim||!tur||document.hidden)return;if(vakt!=null){gaar();return}
  // en tur som er over, byttes med den neste planlagte
  const paaVei=les('gaar'),midt=!!paaVei&&paaVei.id===tur.id&&Date.now()-paaVei.t<4*36e5;
  if(!midt&&ferdig(tur.avgang,turMin(tur),Date.now())&&turer.length&&!$('dlg').open){const i=turer.findIndex((t,i)=>{const r=les('rute'+i);return!ferdig(t.avgang,r?turMin(r):480,Date.now())});if(i>=0&&(tur.egen||i!==valgt)){velg(i);return}}
  const g=les('gaar'),svar=vekk({t:Date.now(),avgang:tur.avgang,stoppet:selvStoppet===tur.id,gaar:!!g&&g.id===tur.id&&Date.now()-g.t<4*36e5,flyttet:flyttetKm,paaRuten});
  if(svar){flyttetKm=0;anker0=null;$('pos').onclick();if(vakt==null)return;loggfor('Våknet av seg selv',{avgang:'Det var tid for avreise.',kjører:'Bilen begynte å kjøre.',fortsetter:'Siden ble åpnet igjen underveis.'}[svar]);if(brief){brief.tit=svar==='fortsetter'?'Turen fortsetter':'Turen er i gang';$('brhva').textContent=brief.tit}else visBilde('igang',svar==='fortsetter'?'Turen fortsetter':'Turen er i gang','Varslene er på. Trykk på skjermen for å slå på lyden.',VANLIG,false);return}
  if(posLov&&Date.now()-sistFlytt>3e4&&Date.now()>tur.avgang-3*36e5&&Date.now()<tur.avgang+8*36e5){sistFlytt=Date.now();navigator.geolocation.getCurrentPosition(q=>{if(q.coords.accuracy>300)return;const p=[q.coords.latitude,q.coords.longitude];if(!anker0)anker0=p;flyttetKm=hav(anker0,p);paaRuten=!!tur&&naermest(tur.L,p).avst<1},()=>{},{maximumAge:15000,timeout:15000})}}
setInterval(vekkSteg,10000);setTimeout(vekkSteg,2500);
// nettlesere slipper ikke lyd til før noen har trykket på siden
addEventListener('pointerdown',()=>{if(stemme)aapneLyd();if(grok&&annenStemme)grok.klargjor()});

// --- statuslampa øverst til høyre
let jsFeil='';addEventListener('error',e=>{if(e.message)jsFeil=String(e.message).slice(0,120)});addEventListener('unhandledrejection',e=>{const m=e.reason&&e.reason.message;if(m)jsFeil=String(m).slice(0,120)});
let lampeSist=-1;
function lampe(){const t=Date.now(),mn=x=>x?(t-x)/6e4:null,G=grokOppsett(),T=tur,gf=grok&&annenStemme?grok.feil():null;
  const d=drift({nett:navigator.onLine!==false,tur:!!T,gaar:vakt!=null,posNei,mistet,posAlder:mn(Math.max(fixTid,tjenerTid)),utenfor:!!(der&&!der.pa),beregnet:tjenerTid>egenTid&&t-tjenerTid<2e4,vaerAlder:T?mn(T.hentet):null,henter:!!(T&&(T.travel||T.vaerTravel)),vaerHull:!!(T&&T.mangler),fareFeil:!!(T&&T.fareFeil),veiAlder:T&&T.vei?mn(T.vei.tid):null,veiFeil:!!(T&&T.vei&&T.vei.feil),politi:!!(T&&T.vei&&T.vei.politi),ul:!!(T&&T.ul),ulFeil:!!(T&&T.ul&&T.ul.feil),pauseFeil:!!(T&&T.Ffeil),kart:KL.T===T&&KL.av?{...KL}:null,grok:!!G,bil,tjenesteFeil,stemme,lyd:!!lyd&&lyd.state==='running',grokFeil:gf?AARSAK[gf]||AARSAK.nett:'',jsFeil});
  $('lampe').className='rund '+FARGE[d.niv];$('lampe').setAttribute('aria-label','Driftsstatus: '+ORD[d.niv]);$('lampetegn').innerHTML=d.niv?'!':SK.hake;
  if(vakt!=null&&lampeSist>=0&&d.niv!==lampeSist)loggfor('Driftsstatus',ORD[d.niv]+(d.niv?': '+d.R.filter(r=>r.niv===d.niv).map(r=>r.navn).join(', '):''));lampeSist=d.niv;
  if(!$('drift').hidden)SK.drift(d,vakt!=null);SK.d=d;return d}
$('lampe').onclick=()=>{SK.aapne('drift');lampe()};
setInterval(lampe,2000);setTimeout(lampe,300);


// --- velg rute: flere ruter med tid, føre og stengte veier. Den raskeste er valgt til dere velger en annen.
let valg=null;const lagV=L.layerGroup();
async function ruterMellom(P){const j=await hent('https://router.project-osrm.org/route/v1/driving/'+P.map(p=>`${(+p.lon).toFixed(4)},${(+p.lat).toFixed(4)}`).join(';')+'?overview=false&steps=true&geometries=geojson'+(P.length===2?'&alternatives=3':''),30000);if(j.code!=='Ok')throw Error('ingen rute');if(j.waypoints.some((w,i)=>hav([w.location[1],w.location[0]],[P[i].lat,P[i].lon])>5))throw Error('ingen vei');
  return j.routes.map(r=>{const vk={};for(const l of r.legs)for(const s of l.steps)for(const k of new Set((s.ref||'').split(/[;,]/).map(x=>x.trim()).filter(Boolean)))vk[k]=(vk[k]||0)+s.distance/1000;return{...lagLinje(r),vk}})}
const stengteSteder=R=>[...new Set(R.flatMap(r=>(r.stengt||[]).map(m=>String(m.sted||'').split(',')[0].trim())).filter(Boolean))];
/** Fyller alle med ruter og merker de stengte. Er noe stengt, letes det videre etter åpne ruter. */
async function samle(o,alle,gjelder,vis){let s=null;const S=hentStrom().catch(()=>null),merk=()=>{if(s)for(const r of alle)if(!r.stengt)r.stengt=veimeldinger(s.vei,r.L,k=>o.avgang+6e4*vedKm(r.L,k)[3],Date.now()).filter(m=>m.niv==='stengt')};
  if(alle.length)vis();if(!o.R)alle.push(...await ruterMellom([o.A,o.B]));vis();s=await Promise.race([S,new Promise(f=>setTimeout(f,15000,null))]);merk();vis();
  const brukt=[],aapneL=()=>alle.filter(r=>!erStengt(r)).map(r=>r.L),aapne=()=>{const Q=alle.filter(r=>!erStengt(r));return Q.length?plukk(Q).length:0},prov=async(K,nok)=>{for(const k of K){if(!gjelder()||nok&&nok())return;brukt.push(k);try{alle.push((await ruterMellom([o.A,k,o.B]))[0]);merk();vis()}catch{}}};
  const nok=o.raskt?2:3;if(o.raskt&&!alle.some(erStengt))return!!s;await prov(kandidater(o.A,o.B,aapneL(),8),o.raskt?()=>aapne()>=nok:null);if(alle.some(erStengt)&&aapne()<nok)await prov(omveier(o.A,o.B,aapneL(),brukt),()=>aapne()>=nok);return!!s}
/** o: {A,B,navn,avgang,stopp,notat,plan (turen som alt er i bruk),auto,R (ruter vi alt har)} */
async function velgRute(o){utsettBrief();lukkValg();const V=valg={...o,R:[],v:0,laster:true,t:Date.now(),p:der?[der.lat,der.lon]:null,rort:false};folgFoer=folg;SK.lukk();kart.closePopup();for(const l of[lagR,lagM,lagP])kart.removeLayer(l);lagV.addTo(kart);
  let alle=[...(o.plan?[{L:o.plan.L,plan:true,refs:[],vk:o.plan.vk||{},ferger:[]}]:[]),...(o.R||[])];const vis=()=>{if(valg!==V)return;const foer=V.R[V.v];V.R=plukk(alle);V.borte=stengteSteder(alle.filter(r=>erStengt(r)&&!V.R.includes(r)&&r.L.at(-1)[3]<Math.min(...V.R.filter(q=>!erStengt(q)).map(q=>q.L.at(-1)[3]))));for(const r of V.R)if(!r.navn)Object.assign(r,navngi(r.L,r.vk));visNavn(V.R);
    const i=V.rort&&V.R.includes(foer)?V.R.indexOf(foer):Math.max(V.R.findIndex(r=>r.plan&&!erStengt(r)),0)||Math.max(V.R.findIndex(r=>!erStengt(r)),0);V.v=Math.max(0,i);tegnValg();visValg()};
  let ok=false;try{ok=await samle(o,alle,()=>valg===V,vis)}
  catch(x){if(valg===V&&!V.R.length){lukkValg();$('melding').textContent='Fikk ikke hentet rutevalg. Sjekk dekningen og prøv igjen.';return}}
  if(valg!==V)return;V.laster=false;V.veiFeil=!ok;if(V.R.length<2&&!(V.R[0]&&erStengt(V.R[0]))){if(o.plan){lukkValg();if(!o.stille){$('melding').textContent='Fant ingen andre gode ruter.'}}else brukRute();return}
  tegnValg();
  await Promise.all(V.R.map(async r=>{try{await forhold(r,V)}catch{r.fFeil=true}if(valg===V)tegnValg()}))}
/** Føret på ruten, målt omtrent hver 20. km. */
async function forhold(r,V){const M=r.L.at(-1)[2],P=utvalg(r.L,Math.max(10,M/22));try{const j=await hent('https://ws.geonorge.no/hoydedata/v1/punkt?koordsys=4258&punkter='+encodeURIComponent(JSON.stringify(P.map(p=>[p.lon,p.lat]))),8000);P.forEach((p,i)=>{const z=j.punkter[i]&&j.punkter[i].z;if(z!=null)p.z=Math.max(0,Math.round(z))});r.topp=Math.max(...P.map(p=>p.z||0))}catch{}
  const sum={};let feil=0;await flere(P,3,async(p,i)=>{i=P.indexOf(p);const a=i?(P[i-1].km+p.km)/2:0,b=i<P.length-1?(P[i+1].km+p.km)/2:M,t=V.avgang+6e4*p.min;let w=null;try{w=vaer(krymp(await yr(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${p.lat}&lon=${p.lon}`+(p.z==null?'':`&altitude=${p.z}`),()=>valg===V),t-36e5*2,t+36e5*8),t)}catch{}if(!w){feil+=b-a;return}if(w.fare)sum[w.fare]=(sum[w.fare]||0)+b-a});
  r.fore=sum;r.hull=feil>M*.1;if(feil>M*.9)r.fore=null,r.fFeil=true}
let folgFoer=true;
function visValg(){if(!valg)return;viserTil=na()+36e5;lagV.clearLayers();valg.R.map((r,i)=>[r,i]).sort((a,b)=>(a[1]===valg.v)-(b[1]===valg.v)).forEach(([r,i])=>{const P=r.L.map(q=>[q[0],q[1]]),paa=i===valg.v;L.polyline(P,{color:mork()?'#131416':'#fff',weight:paa?12:10,interactive:false}).addTo(lagV);L.polyline(P,{color:paa?'#0a6cff':'#8e939b',weight:paa?7:5}).on('click',()=>pekPaa(i)).addTo(lagV);L.polyline(P,{opacity:0,weight:28}).on('click',()=>pekPaa(i)).addTo(lagV)});
  if(der)L.marker([der.lat,der.lon],{icon:L.divIcon({className:'',html:'<div class="meg"></div>',iconSize:[26,26]}),interactive:false}).addTo(lagV);if(valg.R.length)kart.fitBounds(valg.R.flatMap(r=>r.L.filter((_,i)=>i%20===0).map(q=>[q[0],q[1]])),{padding:[26,26],animate:false})}
const tegnValg=()=>{if(valg)SK.valg(valg);skjerm()},pekPaa=i=>{if(!valg||!valg.R[i])return;valg.v=i;valg.rort=true;valg.t=Date.now();tegnValg();visValg()};
function lukkValg(){if(!valg)return;valg=null;viserTil=0;folg=folgFoer;kart.removeLayer(lagV);lagV.clearLayers();for(const l of[lagR,lagM,lagP])l.addTo(kart);skjerm();if(tur&&!der)hele();else if(der&&folg)kart.setView([der.lat,der.lon],11,{animate:false})}
async function brukRute(){const V=valg;if(!V||!V.R.length)return;const r=V.R[V.v],andre=V.R.filter(q=>q!==r).map(q=>q.L),k=++kjor;if(r.plan){lukkValg();return}
  $('brukrute').disabled=true;try{const s=skille(r.L,andre),T=await lagTur({navn:V.navn,avgang:vakt!=null?na():V.avgang,pts:[V.A,s,V.B].filter(Boolean),stopp:V.stopp||[],notat:V.notat||[],r});if(k!==kjor)return;T.egen=true;T.vk=r.vk;if(V.auto)T.auto=true;lukkValg();tur=T;husk();loggfor('Rute valgt',`${r.vis}, ${n0(r.L.at(-1)[2])} km.`);await sett(T)}
  catch{$('melding').textContent='Fikk ikke byttet rute. Prøv igjen.'}finally{$('brukrute').disabled=false}}
const andreRuter=()=>{if(!tur||!tur.til)return;const pl=tur.egen?null:turer[valgt],her=vakt!=null&&der;velgRute({A:her?{lat:der.lat,lon:der.lon,navn:'her'}:{lat:tur.L[0][0],lon:tur.L[0][1]},B:tur.til,navn:her?`Herfra til ${tur.til.navn||'reisemålet'}`:tur.navn,avgang:her?na():Math.max(na(),tur.avgang),stopp:tur.stoppDef||(pl&&pl.stopp)||[],notat:tur.alleNotat||[],plan:her&&der.km>1?null:tur,auto:!!tur.auto})};
$('rutevalgliste').onclick=e=>{const b=e.target.closest('button');if(b)pekPaa(+b.dataset.r)};$('brukrute').onclick=brukRute;$('avbrytvalg').onclick=lukkValg;$('andreruter').onclick=$('andreruter2').onclick=()=>{SK.lukk();andreRuter()};
// under kjøring venter ikke siden på et valg: ruten som er merket, brukes
setInterval(()=>{if(!valg||vakt==null||valg.laster)return;if(Date.now()-valg.t>45e3||(der&&valg.p&&hav(valg.p,[der.lat,der.lon])>1))brukRute()},2000);
// --- bytte og lage ruter
async function autoRute(){const T=tur;if(auto.gaar||vakt==null||sim||!T||!der||$('dlg').open)return;const her=[der.lat,der.lon],t=Date.now();
  if(T.til&&hav(her,[T.til.lat,T.til.lon])<2)return;if(auto.feil?t-auto.t<3e4:auto.p&&(t-auto.t<3e4||hav(auto.p,her)<1))return;
  const plan=T.egen?null:turer[valgt],alle=T.pts||(plan&&plan.pts)||[T.til],stopp=T.stoppDef||(plan&&plan.stopp)||[];auto.gaar=true;auto.t=t;auto.p=her;const startet=der.km!=null||T.auto;skjerm();const k=++kjor;
  try{let ny;const V=restPunkter(alle,der.km==null?null:der.km,q=>{const n=naermest(T.L,[q.lat,q.lon]);return n.avst<1?n.km:null},her);ny=await lagTur({navn:`Herfra til ${T.til.navn||'reisemålet'}`,avgang:na(),pts:[{lat:her[0],lon:her[1],navn:'her'},...V],stopp,notat:T.alleNotat||[]});
    if(k!==kjor||tur!==T||vakt==null||sim)return;
    // går den nye ruten over en stengt vei, brukes en åpen i stedet når den finnes
    try{const o={A:{lat:her[0],lon:her[1],navn:'her'},B:T.til,avgang:na(),R:[],raskt:true},alle=[{...ny,ferger:ny.ferger||[],refs:[]}];await Promise.race([samle(o,alle,()=>tur===T&&k===kjor,()=>{}),new Promise(f=>setTimeout(f,20000))]);if(k!==kjor||tur!==T||vakt==null||sim)return;
      if(erStengt(alle[0])){const v=plukk(alle).find(r=>!erStengt(r));if(v){const s=skille(v.L,[ny.L]);ny=await lagTur({navn:ny.navn,avgang:na(),pts:[o.A,s,T.til].filter(Boolean),stopp,notat:T.alleNotat||[],r:v});if(k!==kjor||tur!==T||vakt==null||sim)return;loggfor('Unngår stengt vei',stengteSteder([alle[0]]).join(', '))}}}catch{}
    ny.egen=ny.auto=true;auto.feil=false;tur=ny;husk();loggfor('Ny rute',`Dere var ikke på ruten. Ny rute til ${T.til.navn||'reisemålet'}.`);await Promise.race([sett(ny),new Promise(f=>setTimeout(f,8000))]);
    if(tur===ny&&vakt!=null&&!startet&&!document.hidden){lukkBilde();velgRute({A:{lat:her[0],lon:her[1],navn:'her'},B:T.til,navn:ny.navn,avgang:na(),stopp,notat:T.alleNotat||[],plan:ny,auto:true,stille:true})}else if(tur===ny&&vakt!=null)visBilde('igang','Ny rute herfra',`${n0(ny.L.at(-1)[2])} km til ${T.til.navn||'reisemålet'}.\nFremme ca. ${kl(ny.P.at(-1).tid??na()+6e4*ny.L.at(-1)[3])}.`,VANLIG,false)}
  catch{auto.feil=true}finally{auto.gaar=false;skjerm()}}
async function sett(T){avslutt();SK.lukk();tur=T;visVei();utenfor=0;$('varsel').hidden=true;if(der){der.km=null;const q=naermest(T.L,[der.lat,der.lon]);der.pa=q.avst<1;if(der.pa){der.km=q.km;der.min=q.min}der.avst=q.avst}
  kart.closePopup();if(!der||!folg)hele();tegn();ulykkerFor(T);pauserFor(T);hoyder(T);kartKnapp();if(!T.hentet||T.mangler||na()-T.hentet>36e5)await frisk(T)}
async function frisk(T=tur){if(!T||T.travel)return;T.travel=true;$('melding').textContent='Henter været …';const foer=T.hentet&&!sim&&tur===T?(regn(),Zn):null;try{await vaerFor(T)}finally{delete T.travel}if(tur===T){$('melding').textContent='';husk();tegn();if(foer&&!sim)skifte(foer);forvarm(T)}}
async function velg(i){const k=++kjor;valgt=i;lagre('valgt',i);lagre('egen',null);avslutt();tur=null;visVei();knapper();let T=les('rute'+i);const gml=T;if(!T||!T.veier){$('melding').textContent='Lager ruten …';try{T=await lagTur(turer[i])}catch{T=gml;if(!T&&k===kjor)$('melding').textContent='Fikk ikke laget ruten. Sjekk dekningen og last siden på nytt.';if(!T)return}}if(k!==kjor)return;$('melding').textContent='';tur=T;husk();await sett(T)}
const sok={fra:null,til:null,via:null};
for(const id of['fra','til','via']){let tm,nr=0;$(id).oninput=()=>{sok[id]=null;clearTimeout(tm);const s=$(id).value.trim();$('f-'+id).innerHTML='';if(s.length<2)return;tm=setTimeout(()=>finn(id,s,++nr,()=>nr),300)};
  $('f-'+id).onclick=e=>{const b=e.target.closest('button');if(!b)return;sok[id]=JSON.parse(b.dataset.s);$(id).value=sok[id].navn;$('f-'+id).innerHTML=''}}
const VEKT={By:0,Tettsted:1,Tettbebyggelse:1,'Bygdelag (bygd)':2,Grend:3,Kommune:4,Boligfelt:5};
async function steder(s){const j=await hent(`https://ws.geonorge.no/stedsnavn/v1/navn?sok=${encodeURIComponent(s)}*&fuzzy=true&utkoordsys=4258&treffPerSide=100`);return j.navn.filter(q=>q.representasjonspunkt).map(q=>({navn:q.skrivemåte,sted:(q.kommuner||[]).map(k=>k.kommunenavn).join(', '),type:q.navneobjekttype,lat:q.representasjonspunkt.nord,lon:q.representasjonspunkt['øst']})).map((q,i)=>({...q,v:(q.navn.toLowerCase()===s.toLowerCase()?0:10)+(VEKT[q.type]??8)+i/1000})).sort((a,b)=>a.v-b.v).filter((q,i,A)=>A.findIndex(r=>r.navn===q.navn&&r.sted===q.sted)===i).slice(0,5)}
async function finn(id,s,nr,siste){try{const R=await steder(s);if(nr!==siste())return;$('f-'+id).innerHTML=R.map(q=>`<button type="button" data-s="${esc(JSON.stringify({navn:q.navn,lat:q.lat,lon:q.lon}))}">${esc(q.navn)} <small>${esc(q.type)}, ${esc(q.sted)}</small></button>`).join('')||'<p class="dim">Fant ikke stedet.</p>'}catch{if(nr===siste())$('f-'+id).innerHTML='<p class="dim">Fikk ikke søkt. Sjekk dekningen.</p>'}}
const lokal=t=>{const d=new Date(t-new Date(t).getTimezoneOffset()*6e4);return d.toISOString().slice(0,16)};
function apne(){const her=!!der;$('dt').textContent='Hvor skal dere?';$('fraTekst').textContent=her?'Fra der dere er nå, med avreise nå.':'Slå på posisjonen for å starte der dere er.';$('fraBoks').hidden=$('nårBoks').hidden=her;$('naar').value=lokal(na());$('dfeil').textContent='';sok.fra=sok.via=null;$('fra').value=$('via').value='';sok.til=tur?tur.til:null;$('til').value=sok.til?sok.til.navn||'':'';for(const i of['fra','til','via'])$('f-'+i).innerHTML='';$('dlg').showModal()}
$('ny').onclick=$('vny').onclick=()=>{SK.lukk();apne()};$('avbryt').onclick=()=>$('dlg').close();
$('skjema').onsubmit=async e=>{e.preventDefault();const feil=t=>{$('dfeil').textContent=t};if($('via').value.trim()===''){sok.via=null}const her=!!der;if(!her&&!sok.fra)return feil('Velg startsted fra lista.');if(!sok.til)return feil('Velg reisemål fra lista.');if($('via').value.trim()&&!sok.via)return feil('Velg stedet dere skal innom fra lista.');
  const avg=her?na():new Date($('naar').value).getTime();if(!avg)return feil('Velg avreise.');$('lag').disabled=true;feil('Lager ruten …');const k=++kjor;
  try{const fra=her?{lat:der.lat,lon:der.lon,navn:'her'}:sok.fra,pl=turer[valgt]||{};const navn=`Til ${sok.til.navn}`;if(!sok.via){const R=await ruterMellom([fra,sok.til]);if(k!==kjor)return;$('dlg').close();velgRute({A:fra,B:sok.til,navn,avgang:avg,notat:pl.notat||[],R});return}const T=await lagTur({navn,avgang:avg,pts:[fra,sok.via,sok.til].filter(Boolean),notat:(pl.notat||[])});T.egen=true;if(k!==kjor)return;tur=T;husk();$('dlg').close();sett(T)}
  catch(x){feil(/ingen/.test(x.message)?'Fant ingen vei dit. Prøv et annet sted i nærheten.':'Fikk ikke laget ruten. Den gamle er beholdt. Sjekk dekningen og prøv igjen.')}finally{$('lag').disabled=false}};
$('plan').onclick=()=>velg(valgt);$('hele').onclick=()=>{SK.lukk();SK.visKart();hele()};$('liste').onclick=$('fliste').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='flere_')return SK.aapne('foran');SK.lukk();vis(+b.dataset.i)};$('turvalg').onclick=e=>{const b=e.target.closest('button');if(b)velg(+b.dataset.t)};
// starter også når været alt var hentet, og når dere bytter tur
const kartVakt=()=>{if(tur&&!sim&&!KL.gaar&&KL.T!==tur)forvarm(tur)};setTimeout(kartVakt,4000);setInterval(kartVakt,8000);
setInterval(()=>{if(!tur||sim)return;if(vakt!=null&&na()-Math.max((tur.vei||{}).tid||0,(tur.vei||{}).feil||0)>(tur.vei&&tur.vei.feil?12e4:grokOppsett()?5e4:6e5))veisjekk();tegn();if((!tur.ul||tur.ul.feil)&&na()-(tur.ulProv||0)>12e4)ulykkerFor(tur);if((na()-(tur.hentet||0)>36e5||tur.mangler)&&na()-(tur.prov||0)>12e4)frisk()},30000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){skjultFra=Date.now();return}if(vakt!=null&&!sim&&skjultFra&&Date.now()-skjultFra>6e4){const m=n0((Date.now()-skjultFra)/6e4);$('melding').textContent=`Siden var skjult i ${m} min. Da virket ikke varslene.`;loggfor('Siden var skjult',`I ${m} minutter. Da virket ikke varslene.`);if(stemme)snakk(si2(`Siden var skjult i ${m} minutter. Da virket ikke varslene.`,EN.skjultE(m)),'vakt')}if(vakt!=null&&!sim&&skjultFra&&Date.now()-skjultFra>6e5)fortsettBrief();skjultFra=0;vaaken();lyd&&lyd.resume();if(tur&&!sim){tegn();if(na()-(tur.hentet||0)>36e5)frisk()}});
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
const egen=les('egen');if(egen){tur=egen;sett(egen)}else if(turer.length)velg(Math.min(valgt,turer.length-1));else{knapper();if(!bil)setTimeout(()=>{if(!tur&&!$('dlg').open)apne()},400)}

// --- hvem er med: lagres bare på mobilen
$('folk').value=folk.join(', ');$('folk').onchange=()=>{folk=$('folk').value.split(/[,;]| og /).map(q=>q.trim()).filter(Boolean).slice(0,6);lagre('folk',folk.length?folk:null);$('folk').value=folk.join(', ')};

// --- nød: hvor dere er, og numrene
// --- inngang for en stemmeassistent, for eksempel Grok. Se OVERLEVERING.md. Ingenting sendes ut herfra av seg selv.
const kort=q=>({hva:q.note?q.fet:NAVN[q.type],sted:q.note?q.tekst:stedFor(q),omKm:+q.avst.toFixed(1),kl:kl(q.tid),lengdeKm:q.til?+(q.til-Math.max(q.fra??q.km,q.km)).toFixed(1):null});
window.kjorevaer={versjon:'22 ny',
  status:()=>({kjorer:!!(der&&der.pa),simulering:!!sim,tur:tur?tur.navn:null,kmIgjen:tur&&der&&der.pa?+(tur.L.at(-1)[2]-der.km).toFixed(1):null,framme:tur&&tur.P.at(-1).tid?kl(tur.P.at(-1).tid):null,utsattNaa:akt.map(z=>({hva:tittel(z),igjenKm:der?+(z.til-der.km).toFixed(1):null})),raad:raad(akt.map(z=>z.type)),varslerVirker:vakt!=null&&!mistet,vaerHentet:tur&&tur.hentet?kl(tur.hentet):null}),
  foran:(antall=5)=>N.slice(0,antall).map(kort),
  veier:()=>tur&&tur.vei?{sjekket:tur.vei.tid?kl(tur.vei.tid):null,feil:!!tur.vei.feil,meldinger:tur.vei.M.map(m=>({hva:veiTit(m),sted:m.sted,tekst:m.tekst,km:+m.km.toFixed(1),sikker:!m.usikker}))}:null,
  sjekkVeier:async()=>{await veisjekk(false);return window.kjorevaer.veier()},
  nestePause:()=>PS.neste?{navn:pauseNavn(PS.neste),omMinutter:der?Math.round(PS.neste.min-der.min):null}:null,
  brukStemme:f=>{annenStemme=typeof f==='function'?f:null},
  verktoy:[['status','Hvor turen er nå, om dere er i et utsatt område, og kjøreråd',{}],['foran','De neste utsatte stedene, veimeldingene og pausene på ruten',{antall:{type:'integer',description:'Hvor mange, standard 5'}}],['veier','Siste sjekk av stengte veier',{}],['sjekkVeier','Sjekk stengte veier på nytt nå',{}],['nestePause','Neste sted med toalett eller drikke',{}]].map(([name,description,properties])=>({type:'function',name,description,parameters:{type:'object',properties}})),
  kall:async(navn,arg={})=>['status','foran','veier','sjekkVeier','nestePause'].includes(navn)?window.kjorevaer[navn](...(navn==='foran'?[arg.antall]:[])):{feil:'Ukjent verktøy'}};

// --- Grok
let grokTm;const grokOppsett=()=>les('grok');
grok=lagGrok({oppsett:grokOppsett,lydkort:()=>{aapneLyd();return lyd},engelsk:paaEngelsk,verktoy:()=>window.kjorevaer.verktoy,kall:(n,a)=>window.kjorevaer.kall(n,a),vis:({paa,tekst})=>{$('spor').setAttribute('aria-pressed',paa);$('spor').textContent=paa?'Avslutt Grok':'Spør Grok';$('grokfelt').hidden=!tekst;$('groktekst').textContent=tekst||'';clearTimeout(grokTm);if(!paa&&tekst)grokTm=setTimeout(()=>{$('grokfelt').hidden=true},9000)}});
const grokLeser=(paa,valgt)=>{if(valgt)lagre('grokles',paa?'ja':'nei');$('grokles').checked=!!paa;window.kjorevaer.brukStemme(paa?t=>grok.les(t):null)};
if(grokOppsett()){$('spor').hidden=$('grokvalg').hidden=false;grokLeser(les('grokles')!=='nei')}
$('engelsk').checked=paaEngelsk();$('engelsk').onchange=()=>{lagre('sprak',$('engelsk').checked?null:'no');grok.glem()};
$('spor').onclick=()=>grok.start();$('grokles').onchange=()=>grokLeser($('grokles').checked,true);
$('grokprov').onclick=async()=>{$('grokprovut').textContent='Henter stemmen …';const ok=await grok.les(si2('Om to kilometer, mellom Reinedalen og Steinsholt: Kan være glatt. Senk farten og hold stor avstand. Er det noen her som trenger å tisse?','In two kilometres, between Reinedalen and Steinsholt: the road may be icy. Slow down and keep a long distance. Does anyone here need to pee?'));$('grokprovut').textContent=ok?'Dette var Grok. Var den lett å forstå?':(AARSAK[grok.feil()]||AARSAK.nett)};
addEventListener('kjorevaer:beskjed',e=>grok.demp(2500+e.detail.tekst.length*75));

// --- Grok i bilen: siden melder inn turen til den private serveren, bare mens «Start turen» er på
let meldt=0,meldtFeil=false;const deler=()=>!!(grokOppsett()&&grokOppsett().b&&les('bildel')==='ja');
const meld=async b=>{const g=grokOppsett();const r=await fetch(g.u+'/stilling',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','X-Kode':g.k},body:JSON.stringify(b),signal:AbortSignal.timeout(9000)});if(!r.ok)throw new Error('svar')};
async function delTur(){if(!deler()||sim)return;if(vakt==null){if(meldt){meldt=0;$('delut').textContent='';meld({slutt:true}).catch(()=>{})}return}
  if(!der||mistet||Date.now()-egenTid>3e4||Date.now()-meldt<(meldtFeil?2e4:bil?1e4:6e4))return;const K=window.kjorevaer;meldt=Date.now();try{await meld({status:K.status(),foran:K.foran(8),veier:K.veier(),nestePause:K.nestePause(),logg:L_.slice(-60).map(q=>({...q,tekst:q.tekst.slice(0,160)}))});meldtFeil=false;$('delut').textContent=`Meldt inn kl. ${kl(Date.now())}.`}catch{meldtFeil=true;$('delut').textContent='Fikk ikke meldt inn turen. Prøver igjen.'}}
if(grokOppsett()&&grokOppsett().b){$('delvalg').hidden=false;$('del').checked=deler()}
$('del').onchange=()=>{lagre('bildel',$('del').checked?'ja':'nei');if(!$('del').checked&&grokOppsett()){meldt=0;$('delut').textContent='';meld({slutt:true}).catch(()=>{$('delut').textContent='Fikk ikke slettet det siste som ble meldt. Det forsvinner av seg selv etter 12 timer.'})}};
setInterval(delTur,5000);

// --- skjermen i bilen: Grok bestemmer turen og hva som vises, og kartet gir Grok posisjonen når nettleseren har den
let bilTm=null,sistTur=les('biltur'),sistVis=null,autoStart=null,bilOpptatt=false;
const fastAdresse=()=>{const f=les('fast');if(bil&&f&&location.hash!=='#b='+f)history.replaceState(null,'',location.pathname+'#b='+f)};
const kobleknapp=()=>{const har=!!(grokOppsett()&&grokOppsett().b);$('koble').hidden=har;if(!har&&bil)kobleTil()};
async function kobleTil(){const id=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');$('koblefelt').hidden=false;$('koblekode').textContent='…';$('kobleinfo').textContent='Henter koden.';clearInterval(bilTm);
  try{const{kode}=await tjener('/koble',{id});$('koblekode').textContent=kode.slice(0,3)+' '+kode.slice(3);$('kobleinfo').textContent=`Si til Grok: «Spør Kjørevær: koble skjermen, kode ${[...kode].join(' ')}». Koden virker i ti minutter.`}catch{$('koblekode').textContent='';$('kobleinfo').textContent='Fikk ikke hentet koden. Trykk «Koble til Grok» for å prøve igjen.';return}
  bilTm=setInterval(async()=>{try{const p=await tjener('/koblet',{id});if(p.venter)return;clearInterval(bilTm);hentPakke(p);location.reload()}catch(e){if(e.kode===404){clearInterval(bilTm);$('koblekode').textContent='';$('kobleinfo').textContent='Koden er gått ut. Trykk «Koble til Grok» for en ny.'}}},3000)}
$('koble').onclick=kobleTil;
async function bilSteg(){const g=grokOppsett();if(!bil||!g||!g.b||sim||(document.hidden&&vakt==null)||bilOpptatt)return;bilOpptatt=true;
  try{const r=await fetch(g.u+'/skjerm',{method:'POST',headers:{'Content-Type':'application/json','X-Kode':g.k},body:'{}',signal:AbortSignal.timeout(9000)});if(!r.ok)throw Error('svar');const j=await r.json();tjenesteFeil=false;if(j.fast&&j.fast!==les('fast'))lagre('fast',j.fast);fastAdresse();$('bilstatus').hidden=false;$('bilstatus').textContent='Koblet til Grok. Lagre denne siden som bokmerke, så slipper du koden neste gang.';innkommet(j.meldinger);
    if(j.tur.id!==sistTur&&kanBytte({bestemt:j.tur.bestemt,kjorer:vakt!=null&&!!(der&&der.pa)})){const i=j.tur.nr-1;if(j.tur.def){const T=await lagTur(j.tur.def);T.egen=T.fraGrok=true;kjor++;tur=T;husk();sett(T)}else if(turer[i]&&!(tur&&!tur.egen&&valgt===i&&tur.avgang===j.tur.avgang)){turer[i]={...turer[i],avgang:j.tur.avgang};lagre('turer',turer);const c=les('rute'+i);if(c)lagre('rute'+i,{...c,avgang:j.tur.avgang});velg(i)}sistTur=j.tur.id;lagre('biltur',sistTur)}
    const vet=j.pos.kjorer&&(j.tur.bestemt||j.pos.sikker);
    if(vet&&vakt==null&&autoStart!==j.tur.id&&!(tur&&selvStoppet===tur.id)){autoStart=j.tur.id;$('pos').onclick()}
    // uten egen posisjon følger kartet det Grok vet
    if(vakt!=null&&vet&&Date.now()-egenTid>2e4&&tur&&(!tur.egen||tur.fraGrok)){tjenerTid=Date.now();flytt({coords:{latitude:j.pos.lat,longitude:j.pos.lon,accuracy:50}},true);$('bilstatus').textContent=`Koblet til Grok. Posisjonen er ${j.pos.sikker?'oppgitt til Grok':'beregnet, ikke målt'}.`}
    if(j.vis&&j.vis.id!==sistVis){sistVis=j.vis.id;visSted(j.vis)}}
  catch{tjenesteFeil=true;$('bilstatus').hidden=false;$('bilstatus').textContent='Får ikke kontakt med Grok-tjenesten. Varslene på skjermen virker som før.'}finally{bilOpptatt=false}}
function visSted(v){viserTil=na()+12000;kart.closePopup();iRo(()=>{kart.setView([v.lat,v.lon],13);L.popup({maxWidth:270}).setLatLng([v.lat,v.lon]).setContent(`<b>${esc(v.hva)}</b>`).openOn(kart)});setTimeout(()=>{if(folg&&der&&!akt.length){kart.closePopup();iRo(()=>der&&kart.setView([der.lat,der.lon],11))}},12500)}
kobleknapp();if(bil){fastAdresse();document.body.classList.add('bil');
  setInterval(bilSteg,4000);setTimeout(bilSteg,1500)}
// hentes i ro og mak, så bildene er klare når dekningen er dårlig
setTimeout(()=>BILDER.forEach(b=>{new Image().src=`bilder/${b}.jpg`}),4000);
SK.kanValg=true;SK.start();setInterval(skjerm,1000);setInterval(()=>{if(tur&&!tur.H&&!document.hidden)hoyder(tur)},60000);skjerm();
