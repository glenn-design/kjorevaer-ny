// Ulykkesstrekninger fra Nasjonal vegdatabank (Statens vegvesen): politiregistrerte ulykker med personskade.
import {hav,naermest,vedKm} from './logikk.js?v=ny9';
const B='https://nvdbapiles.atlas.vegvesen.no/vegobjekter/',AAR=10;
export const punktet=w=>{const m=/(-?[\d.]+)\s+(-?[\d.]+)/.exec(w||'');return m&&[+m[1],+m[2]]};
const linjer=w=>(w||'').match(/\(([^()]+)\)/g)?.map(s=>s.slice(1,-1).split(',').map(q=>q.trim().split(/\s+/).map(Number)))||[];
async function alle(hent,u){const ut=[];for(let i=0;u&&i<8;i++){const j=await hent(u);ut.push(...j.objekter);if(!j.objekter.length||j.metadata.returnert<(j.metadata.sidestørrelse||1000))break;u=j.metadata.neste&&j.metadata.neste.href}return ut}
/** Alle ulykker på selve ruten siste ti år: [{km, hard, glatt}] */
export async function hentUlykker(L,hent,iaar=new Date().getFullYear()){const T=L.at(-1)[2],K=[];for(let a=0;a<T;a+=20){const S=L.filter(q=>q[2]>=a-.1&&q[2]<=a+20.1);if(S.length)K.push(S)}
  const sett=new Map();let i=0,feil=0;await Promise.all([0,1,2,3].map(async()=>{while(i<K.length){const S=K[i++],la=S.map(q=>q[0]),lo=S.map(q=>q[1]),m=.001;
    const u=`${B}570?antall=1000&inkluder=egenskaper,geometri&srid=4326&egenskap=${encodeURIComponent(`egenskap(11910)>=${iaar-AAR}`)}&kartutsnitt=${[Math.min(...lo)-m,Math.min(...la)-m,Math.max(...lo)+m,Math.max(...la)+m].map(v=>v.toFixed(4)).join()}`;
    try{for(const o of await alle(hent,u)){const e=n=>o.egenskaper.find(q=>q.id===n||q.navn===n)?.verdi;const p=o.geometri&&punktet(o.geometri.wkt);if(!p)continue;const pos=Math.abs(p[0])>50?p:[p[1],p[0]];const q=naermest(S,pos);if(q.avst>.05)continue;
      sett.set(o.id,{id:o.id,km:q.km,aar:e(11910),glatt:/snø|is|glatt/i.test(e(5078)||''),bil:+e(11924)||null,by:e(5083)==='Tettsted'})}}catch(x){feil++}}}));
  return{U:[...sett.values()].sort((a,b)=>a.km-b.km),feil,av:K.length}}
/** Trafikk (biler per døgn) på veien ved en km på ruten */
export async function trafikk(L,km,hent){const p=vedKm(L,km),m=.004;const O=await alle(hent,`${B}540?antall=200&inkluder=egenskaper,geometri&srid=4326&kartutsnitt=${[p[1]-m*2,p[0]-m,p[1]+m*2,p[0]+m].map(v=>v.toFixed(4)).join()}`);
  let best=null;for(const o of O){const v=o.egenskaper.find(q=>q.id===4623)?.verdi;if(!v)continue;for(const l of linjer(o.geometri?.wkt)){if(l.length<2)continue;const d=naermest(l.map(q=>Math.abs(q[0])>50?[q[0],q[1],0,0]:[q[1],q[0],0,0]),[p[0],p[1]]).avst;if(d<.03&&(!best||d<best.d-.003))best={d,v}}}return best&&best.v}
// Et varsel koster oppmerksomhet, så stedet må være klart farligere enn vanlig vei for den som kjører forbi.
export const VANLIG=.1,GANGER=3; // personskadeulykker per million kjørte kilometer, og hvor mange ganger så farlig stedet må være
/** Hvor mange ganger så farlig som vanlig vei? n ulykker på 1 km siste ti år, bil: biler per døgn.
    Få ulykker kan være tilfeldig, så tallet trekkes mot det vanlige (empirisk Bayes, k=2). */
export function farlig(n,bil,k=2){const v=bil*365*(AAR+.5)/1e6*VANLIG;return(k+n)/(k+v)}
const midt=a=>{a=a.filter(Boolean).sort((x,y)=>x-y);return a.length?a[a.length>>1]:null};
/** Strekninger som er verdt å si fra om. Bygater er ikke med: lav fart, mye trafikk og nok å se på. */
export async function utsatteUlykker(L,U,hent,iaar=new Date().getFullYear()){const T=L.at(-1)[2],V=[];
  U.forEach((a,i)=>{const W=U.slice(i).filter(b=>b.km<=a.km+1);if(W.length>=4&&W.filter(u=>u.by).length<W.length/2)V.push({fra:a.km,til:W.at(-1).km,n:W.length,bil:midt(W.map(u=>u.bil))})});
  for(const v of V)if(!v.bil)v.bil=await trafikk(L,(v.fra+v.til)/2,hent).catch(()=>null)||1500;
  const Z=[];for(const v of V){v.ganger=farlig(v.n,v.bil);if(v.ganger<GANGER)continue;const z=Z.at(-1);if(z&&v.fra<=z.til+.5){z.til=Math.max(z.til,v.til);if(v.ganger>z.ganger){z.ganger=v.ganger;z.bil=v.bil}}else Z.push({...v})}
  return Z.map(z=>{const W=U.filter(u=>u.km>=z.fra&&u.km<=z.til);return{fra:Math.max(0,z.fra-.1),til:Math.min(T,z.til+.1),n:W.length,glatt:W.filter(u=>u.glatt).length,siden:iaar-AAR,bil:z.bil,ganger:+z.ganger.toFixed(1)}})}
