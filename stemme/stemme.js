// Stemmeprøve: samme varsel som ferdig lyd, som ordrett tekst i samtalen, og med Groks egne ord. Rører ikke appen.
import {b64,fraB64} from '../grok.js?v=ny9';
const $=i=>document.getElementById(i),MAKS_S=180,MAKS_GANGER=5,DOLLAR=.08/60;
const VARSLER=[
 {navn:'Snø om 19 km',t:'In 19 kilometres, near Haukeli: snow or sleet for 12 kilometres. Minus 3 degrees. Slow down and keep a safe distance.',ma:[/\b19\b|nineteen/i,/snow|sleet/i,/slow/i]},
 {navn:'Ras, stopp nå',t:'Landslide ahead in 2 kilometres. Stop now at the first safe place.',ma:[/\b2\b|two/i,/landslide/i,/stop/i],fare:true},
 {navn:'Toalett om 6 minutter',t:'We are getting close to a toilet, in about 6 minutes. Does anyone need to stop?',ma:[/\b6\b|six/i,/toilet|restroom|bathroom/i]}];
const INSTRUKS=`You are Grok, a calm and friendly passenger on a winter road trip in Norway. Always speak English. Keep every answer to one or two short sentences.
When a message starts with [ALERT], the car's warning system has found something. Tell the people in the car at once, naturally, as a passenger would. Keep every number, place and instruction exactly as given. Add no facts. Never say that a road is safe or open. Do not mention the warning system.`;
let nr=0,lyd=null,S=null,sum=0;
// Koden kommer fra en privat QR-kode (etter #, sendes aldri til nettsiden), ellers fra appen i samme nettleser.
const gyldig=g=>g&&/^https:\/\/[a-z0-9.-]+\.railway\.app$/.test(g.u)&&typeof g.k==='string'&&g.k?g:null;
try{const m=location.hash.match(/^#g=([\w-]+)$/);if(m){const g=gyldig(JSON.parse(atob(m[1].replace(/-/g,'+').replace(/_/g,'/'))));if(g)localStorage.stemmegrok=JSON.stringify({u:g.u,k:g.k});history.replaceState(null,'',location.pathname)}}catch{}
const oppsett=()=>{for(const n of['stemmegrok','grok'])try{const g=JSON.parse(localStorage[n]);if(g&&g.u&&g.k)return g}catch{}return null};
const MANGLER='Denne nettleseren mangler koden din. Skann den private QR-koden for stemmeprøven.';
const status=t=>{$('status').textContent=t};
const logg=(t,feil)=>{const d=document.createElement('div');d.textContent=t;if(feil)d.className='feil';$('logg').prepend(d)};
const post=async(sti,kropp)=>{const g=oppsett();if(!g)throw Error(MANGLER);
  const r=await fetch(g.u+sti,{method:'POST',headers:{'Content-Type':'application/json','X-Kode':g.k},body:JSON.stringify(kropp),signal:AbortSignal.timeout(15000)});
  if(!r.ok){const j=await r.json().catch(()=>({}));throw Error('Tjenesten svarte nei: '+(j.feil||r.status))}return r};
const vaken=async()=>{lyd=lyd||new(window.AudioContext||window.webkitAudioContext)();if(lyd.state!=='running')await Promise.race([lyd.resume().catch(()=>{}),new Promise(r=>setTimeout(r,1500))]);if(lyd.state!=='running')logg('Lyden er sperret på denne enheten. Trykk på knappen én gang til.',true);return lyd};
const velg=()=>{$('bytt').textContent=VARSLER[nr].navn+' (trykk for å bytte)'};
const knapper=paa=>{for(const i of['fast','fritt','selv'])$(i).disabled=!paa;$('start').textContent=paa?'Avslutt samtalen':'Start samtalen';$('mik').disabled=paa};
const prisvis=()=>{const s=sum+(S?(Date.now()-S.fra)/1000:0);$('pris').textContent=`Samtale i ${Math.round(s)} sekunder. Anslått høyst ${(s*DOLLAR).toFixed(2)} dollar, pluss småbeløp per beskjed.`};
const stille=()=>{if(!S)return;for(const k of S.K)try{k.stop()}catch{}S.K.clear();S.slutt=0};
function slutt(t){const s=S;if(!s)return;stille();S=null;sum+=(Date.now()-s.fra)/1000;clearInterval(s.klokke);clearTimeout(s.frist);clearTimeout(s.selv);
  try{s.str&&s.str.getTracks().forEach(x=>x.stop());s.node&&s.node.disconnect()}catch{}try{s.ws&&s.ws.close()}catch{}
  try{if(navigator.audioSession)navigator.audioSession.type='auto'}catch{}knapper(false);prisvis();status(t)}
const spill=d=>{const f=fraB64(d);if(!f.length)return;const b=lyd.createBuffer(1,f.length,24000);b.copyToChannel(f,0);const k=lyd.createBufferSource();k.buffer=b;k.connect(lyd.destination);S.slutt=Math.max(lyd.currentTime+.05,S.slutt);k.start(S.slutt);S.slutt+=b.duration;const K=S.K;K.add(k);k.onended=()=>K.delete(k)};
async function start(){if(S)return slutt('Avsluttet');
  const brukt=+localStorage.stemmeprove||0;if(brukt>=MAKS_GANGER)return status('Prøven er brukt opp: fem samtaler. Si fra til Claude om dere vil ha flere.');
  const s=S={K:new Set(),slutt:0,fra:Date.now(),ko:[],opptatt:false,tekst:'',na:null};knapper(false);$('start').textContent='Avbryt';status('Kobler til Grok …');
  try{await vaken();
    if($('mik').checked){try{if(navigator.audioSession)navigator.audioSession.type='play-and-record'}catch{}
      const str=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}).catch(()=>{throw Error('Siden får ikke bruke mikrofonen.')});if(S!==s)return str.getTracks().forEach(x=>x.stop());s.str=str;
      if(!lyd.mikKlar){await lyd.audioWorklet.addModule('../mik.js?v=ny9');lyd.mikKlar=true}}
    const{token}=await(await post('/sesjon',{})).json();if(S!==s)return;localStorage.stemmeprove=brukt+1;s.fra=Date.now();
    const ws=s.ws=new WebSocket('wss://api.grok.com/v1/realtime?model=grok-voice-latest',['xai-client-secret.'+token]);s.send=o=>{if(ws.readyState===1)ws.send(JSON.stringify(o))};
    s.frist=setTimeout(()=>{if(S===s&&!s.klar)slutt('Fikk ikke kontakt med Grok')},12000);
    ws.onopen=()=>s.send({type:'session.update',session:{instructions:INSTRUKS,voice:'eve',reasoning:{effort:'none'},turn_detection:s.str?{type:'server_vad'}:{type:null},audio:{input:{format:{type:'audio/pcm',rate:16000}},output:{format:{type:'audio/pcm',rate:24000}}}}});
    ws.onclose=()=>{if(S===s)slutt(s.klar?'Grok avsluttet samtalen':'Fikk ikke kontakt med Grok')};
    ws.onmessage=m=>{if(S!==s||typeof m.data!=='string')return;let e;try{e=JSON.parse(m.data)}catch{return}hendelse(s,e)};
    s.klokke=setInterval(()=>{prisvis();if(Date.now()-s.fra>MAKS_S*1000)slutt('Avsluttet av seg selv etter tre minutter')},500);
  }catch(e){if(S===s)slutt(e.message)}}
function hendelse(s,e){
  if(e.type==='session.updated'&&!s.klar){s.klar=true;clearTimeout(s.frist);knapper(true);status(s.str?'Grok hører deg. Snakk, eller trykk på et varsel.':'Klar. Trykk på et varsel.');
    if(s.str){const m=lyd.createMediaStreamSource(s.str);s.node=new AudioWorkletNode(lyd,'mik',{numberOfOutputs:0});s.node.port.onmessage=q=>s.send({type:'input_audio_buffer.append',audio:b64(q.data)});m.connect(s.node)}}
  else if(e.type==='input_audio_buffer.speech_started'){if(!(s.na&&s.na.v.fare))stille()}
  else if(e.type==='response.created'){s.opptatt=true;s.tekst='';s.forkast=false}
  else if(/^response\.(output_)?audio\.delta$/.test(e.type)){if(s.forkast)return;if(s.na&&!s.na.ms)s.na.ms=Date.now()-s.na.t;spill(e.delta||'')}
  else if(/^response\.(output_)?audio_transcript\.delta$/.test(e.type))s.tekst+=e.delta||'';
  else if(e.type==='response.done'){s.opptatt=false;const n=s.na;s.na=null;
    if(n&&!s.forkast){const mangler=n.fritt&&s.tekst?n.v.ma.filter(r=>!r.test(s.tekst)).length:0;logg(`${n.navn}: ${n.ms?'lyd etter '+(n.ms/1000).toFixed(1)+' s':'ingen lyd kom'}${s.tekst?' · «'+s.tekst.trim()+'»':''}${mangler?' · NOE MANGLER i det Grok sa':''}`,!n.ms||mangler)}
    else if(s.tekst&&!s.forkast)logg('Grok svarte: «'+s.tekst.trim()+'»');
    s.forkast=false;neste(s)}
  else if(e.type==='error'){const t=(e.error&&e.error.message)||'ukjent feil';logg('Grok meldte feil: '+t,true);if(!s.klar)slutt('Grok godtok ikke oppsettet');else if(s.na&&!s.opptatt){s.na=null;neste(s)}}}
/** Et varsel går foran det Grok holder på å si. */
function varsle(fritt,navn){const s=S;if(!s||!s.klar)return;s.ko.push({fritt,navn,v:VARSLER[nr],t:Date.now()});stille();if(s.opptatt){s.forkast=true;s.send({type:'response.cancel'});setTimeout(()=>{if(S===s&&s.opptatt&&s.forkast){s.opptatt=false;s.na=null;neste(s)}},1500)}else neste(s)}
function neste(s){if(S!==s||s.opptatt||s.na||!s.ko.length)return;const n=s.na=s.ko.shift();s.forkast=false;
  if(n.fritt){s.send({type:'conversation.item.create',item:{type:'message',role:'user',content:[{type:'input_text',text:'[ALERT] '+n.v.t}]}});s.send({type:'response.create'})}
  else s.send({type:'conversation.item.create',item:{type:'force_message',role:'assistant',interruptible:!n.v.fare,content:[{type:'output_text',text:n.v.t}]}});
  setTimeout(()=>{if(S===s&&s.na===n&&!n.ms){logg(n.navn+': Grok svarte ikke innen åtte sekunder',true);s.na=null;s.opptatt=false;neste(s)}},8000)}
$('start').onclick=start;$('bytt').onclick=()=>{nr=(nr+1)%VARSLER.length;velg()};
$('fast').onclick=()=>varsle(false,'2. Ordrett');$('fritt').onclick=()=>varsle(true,'3. Egne ord');
$('selv').onclick=()=>{const s=S;if(!s)return;$('selv').disabled=true;status('Varselet kommer om ti sekunder');s.selv=setTimeout(()=>{if(S!==s)return;$('selv').disabled=false;status('Klar. Trykk på et varsel.');varsle(true,'Uoppfordret')},10000)};
$('dagens').onclick=async()=>{const v=VARSLER[nr],t=Date.now();$('dagens').disabled=true;try{const a=await vaken(),b=await a.decodeAudioData(await(await post('/tale',{tekst:v.t})).arrayBuffer());stille();const k=a.createBufferSource();k.buffer=b;k.connect(a.destination);k.start();logg(`1. I dag: lyd etter ${((Date.now()-t)/1000).toFixed(1)} s · «${v.t}»`)}catch(e){logg('1. I dag: '+e.message,true)}$('dagens').disabled=false};
addEventListener('pagehide',()=>slutt('Avsluttet'));velg();knapper(false);status(oppsett()?'Klar til å starte':MANGLER);
