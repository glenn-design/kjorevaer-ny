// Hvilke steder på den planlagte turen skal fortsatt være med når ruten lages på nytt herfra? Ren utregning.
import {hav} from './logikk.js?v=ny5';
const p=q=>[q.lat,q.lon];
/** alle: start, steder underveis og reisemål. km: hvor langt dere var kommet på den gamle ruten, null hvis dere aldri var på den. kmFor(q): stedets km på den gamle ruten. */
export function restPunkter(alle,km,kmFor,her){if(alle.length<2)return alle.slice(-1);let V=alle.slice(1);
  if(km!=null)V=V.filter((q,i)=>{if(i===V.length-1)return true;const k=kmFor(q);return k==null||k>km+.2});
  // et sted underveis som nå betyr å kjøre tilbake, tas ut
  while(V.length>1){const om=(hav(her,p(V[0]))+hav(p(V[0]),p(V[1])))/Math.max(.1,hav(her,p(V[1])));if(om<=1.25||(km!=null&&hav(her,p(V[1]))>=hav(p(V[0]),p(V[1]))))break;V=V.slice(1)}
  return V}
