// Skjermen i «Rolig med fjell». Viser det app.js har regnet ut, og avgjør ikke selv om noe skal varsles.
import {raad} from './alarm.js?v=ny9';import {sol} from './bilder.js?v=ny9';
export {sol};
/** l: linje og ikon, f: flate i fjellet, n: navn i forklaringen */
export const FARGER={glatt:{l:'#d70015',n:'Kan være glatt'},sno:{l:'#a020f0',n:'Snø eller sludd'},vind:{l:'#d95300',n:'Sterk vind'},take:{l:'#74747c',n:'Tåke'},regn:{l:'#0074a8',n:'Kraftig regn'},lett:{l:'#4a9fc4',n:'Litt nedbør'},fint:{l:'#2a9a49',n:'Fint'},ukjent:{l:'#8e8e93',n:'Vær mangler'}};
export const GRUPPE=k=>FARGER[k]?k:'ukjent';
const RO='#d70015',BL='#0a6cff',GR='#1f8a3b',OR='#b25000';
const S={ulykke:'<path d="M12 5.500v8M12 18v.1"/>',glatt:'<path d="M12 2.500v19M3.800 7.200l16.400 9.600M20.200 7.200L3.800 16.800M9.500 4.200L12 6.500l2.500-2.300M9.500 19.800l2.500-2.300 2.500 2.300"/>',take:'<path d="M5 8h14M3 12h13M19.500 12h1.500M7 16h12"/>',vind:'<path d="M3 9h11.500a2.700 2.700 0 1 0-2.700-2.700M3 13h15a2.700 2.700 0 1 1-2.700 2.700M3 17h7"/>',regn:'<path d="M12 3.500s6 6.600 6 10.700a6 6 0 0 1-12 0c0-4.100 6-10.700 6-10.700z"/>',sol:'<circle cx="12" cy="12" r="4.200"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"/>',vei:'<path d="M5 12h14"/>',bil:'<path d="M3.500 16v-3.700l2.200-5h12.600l2.200 5V16zM6 16v2.500M18 16v2.500M4 12h16"/>',pause:'<path d="M8.500 19V5h4.700a4.200 4.200 0 0 1 0 8.400H8.500"/>',ferge:'<path d="M4 14h16l-2.500 5h-11zM7 14V9h10v5M12 9V5"/>',info:'<path d="M12 11v6M12 7v.1"/>',hake:'<path d="M5 12.500l4.500 4.500L19 7.500"/>',far:'<path d="M12 5.500v8M12 18v.1"/>'};
S.sno=S.glatt;
export const svg=(k,s=20,b=2.3)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${b}" stroke-linecap="round" stroke-linejoin="round">${S[k]||S.info}</svg>`;
const slag=q=>q.ul?['ulykke',RO]:q.vei?q.vei.niv==='stengt'?['vei',RO]:[['hindring','ulykke'].includes(q.vei.slag)?'bil':'far',OR]:q.far?['far',OR]:q.ferge?['ferge',BL]:/^Pause/.test(q.fet||'')?['pause',BL]:q.note?['info',BL]:[q.type,FARGER[GRUPPE(q.type)].l];
export const ikon=(q,s=32)=>{const[k,f]=slag(q);return`<span class="ik" style="--f:${f};width:${s}px;height:${s}px">${svg(k,Math.round(s*.62))}</span>`};
// Korte linjer på varselkortet. Stemmen leser fortsatt de fulle rådene i alarm.js.
const LINJER={ulykke:['Senk farten.','Hold avstand.','Følg ekstra godt med.'],glatt:['Senk farten.','Hold stor avstand.','Brems mykt.'],sno:['Senk farten.','Hold stor avstand.','Brems tidlig og mykt.'],vind:['Senk farten.','Hold begge hender på rattet.'],take:['Senk farten.','Hold avstand.','Bruk nærlys.'],regn:['Senk farten.','Hold avstand.','Slipp gassen rolig ved vannplaning.']};
const mest=T=>['sno','glatt','vind','take','regn'].find(t=>T.includes(t))||(T.includes('ulykke')?'ulykke':null);
export const KORT=T=>{const m=mest(T);return m?LINJER[m].join('\n'):raad(T)};

export function lagSkjerm(A){const{$,esc,kl,kmt,n0,dag,varighet,vedKm,NAVN}=A,B=document.body,R=document.documentElement;let sist={},T=null,side=null,fraKnapp=null,fjellNokkel='';
  const sett=(id,h)=>{if(sist[id]!==h){sist[id]=h;$(id).innerHTML=h}},tekst=(id,t)=>{if(sist[id]!==t){sist[id]=t;$(id).textContent=t}};
  const SK={kartvis:false,niv:0,hake:svg('hake',24,3)};
  // sider som legger seg over arket: Mer, lista, status, logg og varslene fra prøvekjøringen
  SK.aapne=id=>{if(side)$(side).hidden=true;else fraKnapp=document.activeElement;side=id;$(id).hidden=false;$(id).scrollTop=0;B.classList.add('harside');$('lampe').setAttribute('aria-expanded',id==='drift');const h=$(id).querySelector('h1');if(h)h.focus({preventScroll:true})};
  SK.lukk=()=>{if(!side)return;$(side).hidden=true;side=null;B.classList.remove('harside');$('lampe').setAttribute('aria-expanded',false);if(fraKnapp&&fraKnapp.isConnected)fraKnapp.focus({preventScroll:true})};
  SK.visKart=()=>{if(T&&T.vakt==null&&!T.sim&&!T.bil){SK.kartvis=true;SK.tegn(T);maal()}};
  const erStengt=q=>!!(q&&q.vei&&q.vei.niv==='stengt');const navnPaa=q=>erStengt(q)?'Stengt vei':q.ul?q.sted||'Ulykkesutsatt strekning':q.note?q.fet:NAVN[q.type];
  const under=q=>q.ul?`Ulykkesutsatt. ${q.n} ulykker${q.glatt?`, ${q.glatt} på glatt vei`:''}`:q.note?q.tekst:[A.stedFor(q),A.maal(q)].filter(Boolean).join('. ');
  const ulSub=v=>`${v.sted?v.sted+'. ':''}${v.n} ulykker${v.glatt?`, ${v.glatt} på glatt vei`:''}.`;
  SK.rad=(q,i,full)=>{const her=q.avst<.1&&T&&T.der&&T.der.pa;return`<li><button data-i="${i}">${ikon(q)}<span class="tx"><b>${esc(navnPaa(q))}</b><small>${esc(under(q))}</small></span><span class="km">${her?'Her':q.avst<.1?'Start':kmt(q.avst)+' km'}<small>${kl(q.tid)}</small></span></button></li>`};
  SK.simIkon=v=>v.slag==='pause'?ikon({note:true,fet:'Pause'}):v.slag==='sol'?`<span class="ik" style="--f:${OR};width:32px;height:32px">${svg('sol')}</span>`:v.z?ikon({...v.z,ul:v.z.type==='ulykke'}):'';
  SK.kortIkon=(b,niv,t)=>{const k=b==='igang'?['hake',GR]:/^Toalett|^toalett/.test(t)||['pause','mat','stasjon','drikke'].includes(b)?['pause',BL]:b==='sol'?['sol',OR]:b==='ulykke'?['ulykke',RO]:b==='is'?['glatt',FARGER.glatt.l]:['sno','sludd','fokk'].includes(b)?['sno',FARGER.sno.l]:FARGER[b]?[b,FARGER[b].l]:niv===3?['ulykke',RO]:['info',BL];return`<span class="ik" style="--f:${k[1]}">${svg(k[0],36)}</span>`};

  // fjellet: ekte høyder langs veien, farget etter været dere møter der
  const glatt=p=>{let d=`M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;for(let i=1;i<p.length-1;i++)d+=`Q${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)} ${((p[i][0]+p[i+1][0])/2).toFixed(1)} ${((p[i][1]+p[i+1][1])/2).toFixed(1)}`;const e=p.at(-1);return d+`L${e[0].toFixed(1)} ${e[1].toFixed(1)}`};
  function fjell(tur,N){const M=tur.L.at(-1)[2],W=360,H=170,P=tur.P,z=tur.H||P.filter(p=>p.z!=null).map(p=>p.z);
    const deler=[];P.forEach((p,i)=>{const a=i?(P[i-1].km+p.km)/2:0,b=i<P.length-1?(P[i+1].km+p.km)/2:M,g=p.w?GRUPPE(p.w.fare||p.w.c):'ukjent',s=deler.at(-1);if(s&&s.g===g)s.b=b;else deler.push({g,a,b})});
    const n=[tur.id,tur.hentet,!!tur.H,deler.map(d=>d.g+d.a.toFixed(0)).join(),N.filter(q=>q.ul).length].join('|');if(n===fjellNokkel)return;fjellNokkel=n;
    const sum={};for(const d of deler)sum[d.g]=(sum[d.g]||0)+d.b-d.a;
    sett('fvaer',tur.hentet?Object.entries(sum).map(([g,k])=>`<li><i style="background:${FARGER[g].l}"></i><b>${FARGER[g].n}</b><span>${kmt(k)} km</span></li>`).join(''):'<li><b>Henter været …</b></li>');
    if(z.length<3){$('fjell').hidden=true;return}$('fjell').hidden=false;
    // median over sju punkter, så tunneler og broer ikke lager hakk
    const m=tur.H?z.map((_,i)=>{const s=z.slice(Math.max(0,i-3),i+4).sort((a,b)=>a-b);return s[s.length>>1]}):z,topp=Math.max(...m),bunn=Math.min(...m),sp=Math.max(150,topp-bunn);
    const hoy=k=>{const f=Math.max(0,Math.min(m.length-1.0001,k/M*(m.length-1))),i=Math.floor(f);return m[i]+(m[i+1]-m[i])*(f-i)},X=k=>W*k/M,Y=k=>H-34-(hoy(k)-bunn)/sp*(H-56);
    let ut='';for(const d of deler){const c=FARGER[d.g].l,ant=Math.max(2,Math.ceil((d.b-d.a)/M*90)),p=Array.from({length:ant+1},(_,i)=>{const k=d.a+(d.b-d.a)*i/ant;return[X(k),Y(k)]}),g=glatt(p);ut+=`<path d="${g}V${H}H${p[0][0].toFixed(1)}z" fill="${c}" fill-opacity="${['fint','lett','ukjent'].includes(d.g)?.2:.42}"/><path d="${g}" fill="none" stroke="${c}" stroke-width="3.500"${d.g==='ukjent'?' stroke-dasharray="2 6"':''}/>`}
    for(const q of N.filter(q=>q.ul)){const k=(q.fra+q.til)/2;ut+=`<circle cx="${X(k).toFixed(1)}" cy="${Y(k).toFixed(1)}" r="6.500" fill="${RO}" stroke="var(--kort)" stroke-width="2.500"/>`}
    $('fjell').innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Høyden på veien, fra ${n0(bunn)} til ${n0(topp)} meter over havet. Fargen viser været, røde prikker viser ulykkesutsatte strekninger.">${ut}</svg>`;tekst('ftopp',`Høyeste punkt ${n0(topp)} moh.`)}

  function foerAvreise(t){const{tur,N}=t,M=tur.L.at(-1)[2],slutt=tur.P.at(-1).tid,hull=tur.P.filter(p=>p.tid!=null&&!p.w).length;
    tekst('ftit',tur.navn);tekst('fund',`${n0(M)} km. Fremme ${slutt==null?'ukjent':dag(slutt)+' ca. '+kl(slutt)}.`);fjell(tur,N);
    const V=N.filter(q=>!/^Pause/.test(q.fet||'')),vis=V.slice(0,4),rest=N.length-vis.length;
    sett('fliste',vis.map(q=>SK.rad(q,N.indexOf(q))).join('')+(rest>0?`<li><button id="flere_"><span class="tx"><b class="blaa">Vis ${rest===1?'én til':rest+' til'}</b></span>${PIL}</button></li>`:'')||(tur.hentet&&!hull?'<li><p>Ingen utsatte strekninger på ruten.</p></li>':''));
    $('fmerk').hidden=!(tur.hentet&&hull);if(hull)tekst('fmerk',`Været mangler for ${hull} av ${tur.P.length} steder. Der kan det være utsatt uten at siden sier fra.`)}
  const PIL='<svg class="pil" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';

  /** Det ene som betyr mest nå: neste utsatte sted, ellers strekningen dere er inne i. */
  function underveis(t){const{tur,der,N,akt}=t,M=tur.L.at(-1)[2];let tall='',enhet='',tid='',tit='',sub='',fare='';const rader=[];
    if(t.mistet&&!t.sim)[tit,sub]=['Posisjonen er borte','Varslene virker ikke. Følg ekstra godt med.'];
    else if(!der)[tit,sub]=['Finner posisjonen …','Varslene starter når posisjonen er funnet.'];
    else if(!der.pa){const a=t.auto||{},m=(tur.til&&tur.til.navn)||'reisemålet';[tit,sub]=a.naer?['Dere er snart fremme',`Nær ${m}.`]:a.gaar?['Lager ny rute …',`Fra der dere er nå til ${m}.`]:a.feil?['Dere er ikke på ruten','Følg ekstra godt med.']:a.ny?['Kjør ut til veien','Varslene starter når dere er på ruten.']:['Finner ut hvor dere er …',`Lager rute til ${m}.`]}
    else{const d=q=>q.fra!=null?q.fra-der.km:q.km-der.km,F=N.filter(q=>!/^Pause/.test(q.fet||'')&&!(q.note&&!q.ul&&!q.vei&&!q.far&&!q.ferge)),inne=F.filter(q=>d(q)<.1&&(q.til??q.km)>der.km&&q.til!=null&&!q.vei),neste=F.filter(q=>d(q)>=.1).sort((a,b)=>d(a)-d(b));
      // en utsatt strekning som alt er varslet går foran andre meldinger
      const varslet=neste.find(q=>akt.some(a=>a.type===(q.ul?'ulykke':q.type)&&Math.abs(a.fra-q.fra)<.4)),stengt=F.find(q=>erStengt(q)&&(q.til??q.km)>der.km-.1),v=varslet||stengt||neste[0],inneMest=stengt?null:inne.find(q=>q.ul)||inne[0];
      if(M-der.km<.5){tit='Dere er fremme';sub='Trykk «Stopp» for å avslutte turen.'}
      else if(inneMest&&!varslet){tall=kmt(Math.max(0,inneMest.til-der.km));enhet='km til';tit=inneMest.ul?'Ulykkesutsatt strekning her':NAVN[inneMest.type]+' her';sub=inneMest.ul?ulSub(inneMest):under(inneMest);fare=inneMest.type;
        for(const q of inne)if(q!==inneMest)rader.push([q,navnPaa(q),`${kmt(q.til-der.km)} km til`]);if(v)rader.push([v,navnPaa(v),`om ${kmt(d(v))} km`])}
      else if(v){tall=kmt(Math.max(0,d(v)));enhet='km';const m=vedKm(tur.L,v.fra??v.km)[3]-der.min;tid=varighet(Math.max(0,m));tit=erStengt(v)?'Stengt vei':v.ul?'Ulykkesutsatt strekning':v.note?v.fet:NAVN[v.type];sub=erStengt(v)?[v.fet,v.vei.sted].filter(Boolean).join(': ')+'. Sjekk en annen vei.':v.ul?ulSub(v):under(v);if(varslet)fare=v.ul?'ulykke':v.type;
        if(stengt&&stengt!==v)rader.push([stengt,'Stengt vei',`om ${kmt(Math.max(0,d(stengt)))} km`]);for(const q of inne)rader.push([q,navnPaa(q),`${kmt(q.til-der.km)} km til`])}
      else{const hull=tur.P.some(p=>p.tid!=null&&!p.w);tall=kmt(M-der.km);enhet='km igjen';tit=!tur.hentet?'Været er ikke hentet':hull?'Været mangler for deler av ruten':'Ingen varsler foran dere';sub=!tur.hentet||hull?'Følg ekstra godt med. Siden prøver igjen selv.':`Fremme ca. ${kl(tur.P.at(-1).tid??A.na())}.`}
      if(akt.length){const k=KORT(akt.map(a=>a.type)).split('\n').slice(0,2).join(' ');sett('uraad',esc(k))}}
    $('uraad').hidden=!(akt.length&&der&&der.pa)||!!(t.mistet&&!t.sim);B.classList.toggle('fare',!!akt.length||tit==='Stengt vei');
    // det som mangler, sies høyt her også, ikke bare i lampa
    const D=((SK.d||{}).R||[]).find(q=>q.niv>=2&&!['Posisjon','Vegvesenet','Grok'].includes(q.navn)),mangel=t.sim?'':!tur.hentet?'Været er ikke hentet. Siden kan ikke varsle om glatt vei, snø eller tåke.':tur.P.some(p=>p.tid!=null&&!p.w)?'Været mangler for deler av ruten. Der varsler ikke siden.':D?`${D.navn}: ${D.tekst} ${D.gjor}`.trim():'';$('umerk').hidden=!mangel;tekst('umerk',mangel);
    sett('utall',tall?`${tall}<small> ${enhet}</small>`:'');$('utall').hidden=!tall;tekst('utid',tid);tekst('utit',tit);tekst('usub',sub);
    sett('urader',rader.slice(0,2).map(([q,n,k])=>`<li>${ikon(q,30)}<b>${esc(n)}</b><span>${esc(k)}</span></li>`).join(''))}

  // --- velg rute
  const VF=F=>F.map(([g,k])=>`<span><i style="background:${FARGER[GRUPPE(g)].l}"></i>${FARGER[GRUPPE(g)].n} ${n0(k)} km</span>`).join('');
  SK.valg=V=>{const min=r=>r.L.at(-1)[3],rask=Math.min(...V.R.map(min)),gl=r=>(r.fore.glatt||0)+(r.fore.sno||0),alle=V.R.length>1&&V.R.every(r=>r.fore&&!r.hull),minst=alle?V.R.reduce((a,b)=>gl(b)<gl(a)?b:a):null,mye=alle&&gl(minst)<.7*Math.max(...V.R.map(gl))&&Math.max(...V.R.map(gl))>15;const bort=(V.borte||[]).slice(0,2).join(' og ');$('vund').classList.toggle('v',!!bort||!!V.veiFeil||V.R.every(r=>r.stengt&&r.stengt.length));$('vund').textContent=V.laster?'Ser etter flere ruter …':V.veiFeil?'Fikk ikke sjekket om veiene er åpne.':V.R.every(r=>r.stengt&&r.stengt.length)?'Fant ingen åpen vei dit nå.':bort?`${bort} er stengt. ${V.R.length===1?'Denne ruten er åpen.':'Disse rutene går utenom.'}`:V.R.length>1?`${V.R.length} ruter til ${V.B.navn||'reisemålet'}`:'';
    sett('rutevalgliste',V.R.map((r,i)=>{const merke=[r.plan&&'Planlagt',min(r)===rask&&V.R.length>1&&'Raskest',mye&&r===minst&&'Minst glatt'].filter(Boolean).join('. '),F=r.fore&&Object.entries(r.fore).filter(([,k])=>k>=5).sort((a,b)=>b[1]-a[1]);
      const fore=F?(F.length?VF(F.slice(0,3)):r.hull?'':`<span><i style="background:${FARGER.fint.l}"></i>Ingen utsatt vei</span>`)+(r.hull?'<span>Været mangler for deler av ruten</span>':''):r.fFeil?'<span>Fikk ikke hentet været</span>':'<span class="dim">Henter været …</span>';
      return`<button data-r="${i}" aria-pressed="${i===V.v}"><b>${esc(r.vis||r.navn)}</b><span class="tid">${varighet(min(r))}</span><small>${esc([merke,r.vei].filter(Boolean).join('. '))}</small><small class="h">${n0(r.L.at(-1)[2])} km</small><span class="f">${r.stengt&&r.stengt.length?`<span class="st">Stengt: ${esc(r.stengt[0].sted||'vei på ruten')}</span>`:''}${fore}${r.topp>600?`<span class="dim">Opp til ${n0(r.topp)} moh.</span>`:''}${r.ferger&&r.ferger.length?`<span class="dim">${r.ferger.length===1?'1 ferge':r.ferger.length+' ferger'}</span>`:''}</span></button>`}).join(''))};

  // --- statussiden: først om varslene virker, så det som kan gjøres
  SK.drift=(d,gaar)=>{tekst('drifttit',d.niv===3?'Varslene virker ikke':d.niv===2?'Noe viktig mangler':gaar?'Varslene virker':!T||!T.tur?'Velg reisemål først':d.niv?'Nesten klar':'Klar til tur');const ok_=!d.niv||d.niv===1&&gaar;$('driftik').className='rund '+(ok_?'gronn':['','gul','oransje','rod'][d.niv]);sett('driftik',!ok_?'!':svg('hake',28,3));
    const r=(q,ok)=>`<li>${ok?'':`<i class="rund ${['','gul','oransje','rod'][q.niv]}">!</i>`}<span class="tx"><b>${esc(q.navn)}</b><small>${esc(q.tekst)}${q.gjor?' '+esc(q.gjor):''}</small></span>${ok?`<span class="ok">${svg('hake',22,3)}</span>`:''}</li>`,bad=d.R.filter(q=>q.niv),ok=d.R.filter(q=>!q.niv);
    $('driftfeil').hidden=!bad.length;tekst('driftfeiltit',bad.length===1?'Én ting kan bli bedre':`${bad.length} ting kan bli bedre`);sett('driftol',bad.map(q=>r(q,false)).join(''));sett('driftok',ok.map(q=>r(q,true)).join(''))};

  // --- lys og mørke: i bilen etter sola der dere er, på mobilen etter innstillingen
  const mq=matchMedia('(prefers-color-scheme:dark)');function lysmorke(){let m=mq.matches;const p=T&&(T.der&&T.der.lat!=null?[T.der.lat,T.der.lon]:T.tur&&T.tur.L[0]);if(T&&T.bil&&p)m=sol(A.na(),p[0],p[1]).hoyde<-2;if(R.classList.contains('mork')===m&&R.style.colorScheme)return;R.classList.toggle('mork',m);R.style.colorScheme=m?'dark':'light';A.tegnPaaNytt()}

  SK.tegn=t=>{T=t;const kjor=t.vakt!=null||!!t.sim;if(kjor||!t.tur)SK.kartvis=false;
    const st=t.valg?'velg':!t.tur?'tom':kjor?'kjor':SK.kartvis?'kartvis':'foer';if(B.dataset.st!==st){B.dataset.st=st;$('rull').scrollTop=0;maalSnart()}
    $('valg').hidden=st!=='velg';$('foer').hidden=!(st==='foer'||st==='kartvis');$('underveis').hidden=st!=='kjor';$('tom').hidden=st!=='tom';$('tilbake').hidden=st!=='kartvis';
    if(st!=='kjor')$('umerk').hidden=true;if(t.tur&&(st==='foer'||st==='kartvis'))foerAvreise(t);if(st==='kjor'&&t.tur)underveis(t);lysmorke()};

  // --- kartet fyller plassen ved siden av eller over arket
  let mT=null,mal='';const maalSnart=()=>{cancelAnimationFrame(mT);mT=requestAnimationFrame(maal)};
  function maal(){const a=$('ark').getBoundingClientRect(),liggende=matchMedia('(orientation:landscape) and (min-width:700px)').matches,k=$('ramme').style,ny=liggende?`${Math.round(a.right-36)}px,0,0,0`:B.dataset.st==='foer'?'0,0,45vh,0':`0,0,${Math.max(0,Math.round(innerHeight-a.top-36))}px,0`;if(ny===mal)return;mal=ny;const[l,o,b]=ny.split(',');k.left=l==='0'?'0':l;k.bottom=b==='0'?'0':b;A.passert();A.utsikt()}
  SK.start=()=>{new ResizeObserver(maalSnart).observe($('ark'));addEventListener('resize',maalSnart);mq.addEventListener('change',lysmorke);
    $('mer').onclick=()=>SK.aapne('smer');$('merliste').onclick=()=>SK.aapne('foran');$('merstatus').onclick=()=>$('lampe').click();$('tilbake').onclick=()=>{SK.kartvis=false;SK.tegn(T);maalSnart()};$('tomny').onclick=()=>$('ny').click();
    for(const b of document.querySelectorAll('.lukk'))b.onclick=SK.lukk;addEventListener('keydown',e=>{if(e.key==='Escape'&&$('bilde').hidden)SK.lukk()});for(const id of['simuler','koble','plan'])$(id).addEventListener('click',()=>{if(id!=='simuler'||T&&T.sim)SK.lukk()});maal()};
  return SK}
