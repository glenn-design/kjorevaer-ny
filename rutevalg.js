// Hvilke ruter er det å velge mellom? Rene utregninger, uten skjerm og nett.
import {hav,naermest,vedKm} from './logikk.js?v=ny6';
// kjente overganger og dalfører, med et punkt på selve veien. fjell: «over», ellers «gjennom»
export const STEDER=[['Hardangervidda',60.3902,7.5968,1],['Hemsedalsfjellet',60.9004,8.2476,1],['Filefjell',61.1675,8.0413,1],['Haukelifjell',59.7988,7.2508,1],['Strynefjellet',61.9098,7.0541,1],['Dovrefjell',62.2987,9.5991,1],['Vikafjellet',60.8983,6.4896,1],['Saltfjellet',66.6434,15.3938,1],['Østerdalen',61.0388,11.3728,0],['Setesdal',59.2131,7.5324,0],['Numedal',60.0171,9.2443,0],['Hallingdal',60.3973,9.5022,0],['Valdres',60.6301,9.8984,0],['Gudbrandsdalen',61.5568,9.9363,0],['Telemark',59.5764,9.1899,0],['Aurlandsdalen',60.7058,7.6716,0],['Trollheimen',62.5838,9.222,0],['Romsdalen',62.2361,8.2974,0],['Trysil',61.0895,11.9985,0],['Sørlandskysten',58.9137,9.3024,0],['Lista',58.1545,7.1383,0]]
  .map(([navn,lat,lon,fjell])=>({navn,lat,lon,fjell:!!fjell}));
const p=q=>[q.lat,q.lon],naer=(L,q,maks)=>naermest(L,p(q)).avst<maks;
/** Steder det kan være verdt å spørre om en rute over. Ls: rutene vi alt har. */
export function kandidater(A,B,Ls,maks=8){const d=hav(p(A),p(B));if(d<40)return[];
  return STEDER.map(q=>({q,om:(hav(p(A),p(q))+hav(p(q),p(B)))/d})).filter(({q,om})=>om<1.35&&hav(p(A),p(q))>12&&hav(p(q),p(B))>12&&!Ls.some(L=>naer(L,q,2))).sort((a,b)=>a.om-b.om).slice(0,maks).map(x=>x.q)}
// punkter på hovedveiene mellom dalførene, brukt når de vanlige forslagene er stengt
const VEIER=[[60.6487,9.0517],[59.7412,9.841],[59.4929,8.3074],[59.6269,9.4758],[59.6348,7.8011],[59.1589,8.5032],[58.5963,8.4107],[58.6317,8.2989],[59.0592,9.0774],[59.2988,9.821],[60.3994,10.5531],[60.8363,9.9197],[60.8658,10.6995],[61.8688,9.1044],[60.9573,5.4909],[61.6052,6.5201],[62.9581,11.0034],[62.4328,11.107],[60.8538,11.5732],[60.2688,11.1618],[65.1246,13.3357],[59.1368,5.5895],[59.8348,6.2873],[59.765,5.4582],[60.3855,6.691],[59.9916,6.5659],[59.5402,10.1774],[68.8804,18.3539],[59.5716,9.7812]].map(([lat,lon])=>({lat,lon}));
export const erStengt=r=>!!(r.stengt&&r.stengt.length);
/** Steder å prøve når rutene er stengt: videre leting, også litt større omveier. Ls: åpne ruter vi alt har. brukt: steder som er prøvd. */
export function omveier(A,B,Ls,brukt=[],maks=12){const d=hav(p(A),p(B));if(d<40)return[];
  return[...STEDER,...VEIER].filter(q=>!brukt.some(b=>b.lat===q.lat&&b.lon===q.lon)).map(q=>({q,om:(hav(p(A),p(q))+hav(p(q),p(B)))/d})).filter(({q,om})=>om<1.6&&hav(p(A),p(q))>12&&hav(p(q),p(B))>12&&!Ls.some(L=>naer(L,q,2))).sort((a,b)=>a.om-b.om).slice(0,maks).map(x=>x.q)}
const prover=(L,n=60)=>Array.from({length:n},(_,i)=>vedKm(L,L.at(-1)[2]*(i+.5)/n));
/** Hvor stor del av L går samme vei som M? 0 til 1. */
export const likhet=(L,M)=>{const P=prover(L);return P.filter(q=>naermest(M,[q[0],q[1]]).avst<.4).length/P.length};
/** Kjører ruten inn og ut samme vei for å nå et sted? */
export function vender(L){const P=prover(L,120);let n=0;for(let i=0;i<P.length;i++)for(let j=i+3;j<P.length;j++)if(hav(P[i],P[j])<.25){n++;break}return n/P.length>.04}
/** R: [{L,plan?}]. Raskest først, uten nesten like ruter og uten store omveier. Stengte ruter er bare med når ingen er åpne. Den planlagte er alltid med. */
export function plukk(alle,maks=4){const aapne=alle.filter(r=>!erStengt(r)&&!vender(r.L)),R=aapne.length?alle.filter(r=>r.plan||aapne.includes(r)):alle;const min=r=>r.L.at(-1)[3],S=[...R].sort((a,b)=>min(a)-min(b)),rask=min(aapne.length?S.find(r=>aapne.includes(r)):S[0]),ut=S.filter(r=>r.plan).slice(0,1);
  for(const r of S){if(ut.length>=maks)break;if(ut.includes(r)||min(r)>rask*1.35+10||vender(r.L)||ut.some(q=>likhet(r.L,q.L)>.7))continue;ut.push(r)}
  return ut.sort((a,b)=>min(a)-min(b))}
/** Punktet på L som ligger lengst fra de andre rutene, så en ny rute herfra holder seg på samme vei. */
export function skille(L,andre){let b=null,d=1;for(const q of prover(L,40)){const e=Math.min(...andre.map(M=>naermest(M,[q[0],q[1]]).avst));if(andre.length&&e>d){d=e;b={lat:+q[0].toFixed(5),lon:+q[1].toFixed(5)}}}return b}
/** Navnet folk kjenner ruten på. vk: km per vei */
export function navngi(L,vk={}){const S=STEDER.map(q=>({...q,n:naermest(L,p(q))})).filter(q=>q.n.avst<1.5).sort((a,b)=>a.n.km-b.n.km),F=S.filter(q=>q.fjell),V=(F.length?F:S).slice(0,2),
  vei=Object.entries(vk).filter(([k,v])=>k&&v>4).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([k])=>/^E/.test(k)?k.replace(' ',''):'vei '+k).join(' og ');
  return{navn:V.length?`${V[0].fjell?'Over':'Gjennom'} ${V.map(q=>q.navn).join(' og ')}`:vei?`Langs ${vei}`:'Uten navn',daler:S.filter(q=>!q.fjell).map(q=>q.navn),vei:vei&&vei[0].toUpperCase()+vei.slice(1)}}
/** Ruter med likt navn skilles med dalen de går gjennom, ellers med veinummeret. */
export function visNavn(R){for(const r of R){const like=R.filter(q=>q!==r&&q.navn===r.navn);r.vis=r.navn;if(!like.length)continue;const d=(r.daler||[]).find(x=>!r.navn.includes(x)&&!like.some(q=>(q.daler||[]).includes(x)));if(d)r.vis+=` via ${d}`;else if(r.vei)r.vis+=`, ${r.vei.replace(/^Vei/,'vei')}`}return R}
