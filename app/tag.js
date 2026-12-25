// Mein Tag: Der Lichtring um Friday ist eine Uhr. Vorn ist jetzt, rechts kommt, links war. Läuft ein Auftrag, zeigt derselbe Ring das Team.
// Läuft nach kacheln.js und vor friday-bridge.js. Bögen, Striche und Verbindungen zeichnet die Lichtbahn in index.html über orbit.zeichne().
Object.assign(icons,{"bell": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M10.268 21a2 2 0 0 0 3.464 0\" /> <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\" /> </svg>", "search": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"m21 21-4.34-4.34\" /> <circle cx=\"11\" cy=\"11\" r=\"8\" /> </svg>", "cpu": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M12 20v2\" /> <path d=\"M12 2v2\" /> <path d=\"M17 20v2\" /> <path d=\"M17 2v2\" /> <path d=\"M2 12h2\" /> <path d=\"M2 17h2\" /> <path d=\"M2 7h2\" /> <path d=\"M20 12h2\" /> <path d=\"M20 17h2\" /> <path d=\"M20 7h2\" /> <path d=\"M7 20v2\" /> <path d=\"M7 2v2\" /> <rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\" /> <rect x=\"8\" y=\"8\" width=\"8\" height=\"8\" rx=\"1\" /> </svg>", "command": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3\" /> </svg>", "check": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M20 6 9 17l-5-5\" /> </svg>", "x": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M18 6 6 18\" /> <path d=\"m6 6 12 12\" /> </svg>", "settings-2": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M14 17H5\" /> <path d=\"M19 7h-9\" /> <circle cx=\"17\" cy=\"17\" r=\"3\" /> <circle cx=\"7\" cy=\"7\" r=\"3\" /> </svg>"})

// ============================================================ Rechnen (ohne Seite prüfbar)
const uhr=(()=>{
 const {TAU,VORN,weich}=kreis,PI=Math.PI,VOR=16,ZURUECK=9,STUNDE=3600000
 // Nahes bekommt mehr Platz als Fernes. Beide Seiten haben vorn dieselbe Steigung, Einträge gleiten also ohne Ruck vorbei.
 const kurve=(x,c)=>x*(1+c)/(x+c),A=.8*PI,B=.6*PI,CV=2.2,s0=A/VOR*(1+CV)/CV,CZ=1/(s0*ZURUECK/B-1)
 /** Winkel auf der Bahn für einen Abstand in Stunden zur Zeit, die vorn steht */
 const winkel=h=>VORN+(h>=0?-A*kurve(h/VOR,CV):B*kurve(-h/ZURUECK,CZ))
 /** An den Enden der Skala blendet alles aus */
 const sicht=h=>h>=0?1-weich((h-VOR+1.6)/1.5):1-weich((-h-ZURUECK+1.2)/1.1)
 const groesse=d=>.62+.38*(d+1)/2
 /** Kärtchen, die sich verdecken würden, rücken nach oben. Was dann noch keinen Platz hat, bleibt als Punkt auf der Bahn. l: [{x,y,b,h,rang,fest,stufe}] */
 function stapel(l,mitte,breite,oben){
  const da=[],luft=7,frei=r=>da.every(q=>r.x1+luft<q.x0||q.x1+luft<r.x0||r.y1+luft<q.y0||q.y1+luft<r.y0)
  for(const k of [...l].sort((a,b)=>a.rang-b.rang)){
   const hoch=Math.abs(k.x-mitte)>breite*.2?4:Math.abs(k.x-mitte)>breite*.09?2:1,reihe=[k.stufe,0,1,2,3,4].filter((s,i,a)=>s!=null&&s<=hoch&&a.indexOf(s)===i);k.neu=null
   for(const s of reihe){const y1=k.y-s*(k.h+luft+1),r={x0:k.x-k.b/2,x1:k.x+k.b/2,y0:y1-k.h,y1};if(r.y0>oben&&frei(r)||k.fest&&s===0){da.push(r);k.neu=s;break}}
  }
  return l
 }
 const zwei=n=>String(n).padStart(2,'0'),hm=t=>{const d=new Date(t);return zwei(d.getHours())+':'+zwei(d.getMinutes())}
 const tagNr=t=>{const d=new Date(t);return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)}
 function tagName(t,jetzt){const n=tagNr(t)-tagNr(jetzt);return n===0?'Heute':n===1?'Morgen':n===-1?'Gestern':new Date(t).toLocaleDateString('de-DE',Math.abs(n)<7?{weekday:'long'}:{weekday:'short',day:'numeric',month:'short'})}
 /** „in 45 Minuten“, „in 2 Stunden“, „vor 3 Stunden“ */
 function abstand(t,jetzt){
  const m=Math.round((t-jetzt)/60000),a=Math.abs(m);if(a<1)return 'jetzt'
  const x=a<90?a+(a===1?' Minute':' Minuten'):a<2160?Math.round(a/60)+' Stunden':Math.round(a/1440)+(Math.round(a/1440)===1?' Tag':' Tagen');return (m>0?'in ':'vor ')+x
 }
 /** Zeiten einer Routine rund um heute. tage: Ziffern 0 (Montag) bis 6, leer heißt täglich */
 function wiederholt(zeit,tage,jetzt,von=-2,bis=8){
  const aus=[];if(!/^\d\d:\d\d$/.test(zeit||''))return aus
  for(let i=von;i<=bis;i++){const d=new Date(jetzt);d.setDate(d.getDate()+i);d.setHours(+zeit.slice(0,2),+zeit.slice(3),0,0);if(!tage||tage.includes(String((d.getDay()+6)%7)))aus.push(+d)}
  return aus
 }
 const nass=(code,p)=>(code>=51&&code<=99)&&(p==null||p>=50)
 /** Zusammenhängende nasse Stunden, Lücken bis zu einer Stunde zählen mit */
 function regen(h){
  const aus=[];h.forEach((x,i)=>{if(!nass(x.code,x.p))return;const l=aus.at(-1),schnee=x.code>=71&&x.code<=77||x.code===85||x.code===86;if(l&&x.t-l.bis<=STUNDE*1.01){l.bis=x.t+STUNDE;l.p=Math.max(l.p,x.p||0);l.gewitter||=x.code>=95}else aus.push({von:x.t,bis:x.t+STUNDE,p:x.p||0,schnee,gewitter:x.code>=95})})
  return aus
 }
 /** Sonnenauf- und -untergang für Deutschland, grob, solange kein Wetterort bekannt ist */
 function sonne(jetzt,von=-2,bis=8){
  return Array.from({length:bis-von+1},(_,i)=>{const d=new Date(jetzt);d.setHours(12,0,0,0);d.setDate(d.getDate()+von+i);const n=(d-new Date(d.getFullYear(),0,1))/864e5,halb=6.1-2.1*Math.cos(TAU*(n+10)/365),winter=-new Date(d.getFullYear(),0,1).getTimezoneOffset(),mitte=12.4+(-d.getTimezoneOffset()-winter)/60,um=h=>{const x=new Date(d);x.setHours(0,Math.round(h*60),0,0);return +x};return [um(mitte-halb),um(mitte+halb)]})
 }
 /** 0 Nacht, 1 Tag, dazwischen Dämmerung */
 const hell=(t,liste)=>{let x=0;for(const [a,b] of liste)x=Math.max(x,Math.min(weich((t-a)/2400000+.5),weich((b-t)/2400000+.5)));return x}
 /** Plätze für das Team: gleichmäßig verteilt, vorn in der Mitte bleibt Friday frei */
 function plaetze(n){const m=n<2?2:n+n%2,schritt=m===2?1.25:m===4?.98:Math.min(.78,3.9/(m-1));return Array.from({length:n},(_,j)=>VORN+((m-1)/2-j)*schritt)}
 return {VOR,ZURUECK,STUNDE,winkel,sicht,groesse,stapel,hm,tagNr,tagName,abstand,wiederholt,regen,sonne,hell,plaetze,rad:s0}
})()

// ============================================================ Was ansteht
const tagDaten={timer:[],routinen:[],wetter:null,ort:null}
const TAGART={leer:['plus','#a5dbff'],termin:['calendar-days','#ffd08a'],kalender:['calendar-days','#ffd08a'],timer:['timer','#d5a6ff'],erinnerung:['bell','#d5a6ff'],routine:['repeat','#8ff0c8'],regen:['cloud-rain','#7cc4ff'],schnee:['cloud-snow','#dcecff'],gewitter:['cloud-lightning','#ffe08a']}
/** Alle Einträge mit Uhrzeit, aus Terminen, Kalendern, Timern, Routinen und Wetter */
function tagListe(jetzt=Date.now()){
 const aus=[],zeit=x=>+new Date(x);cfg.events.forEach(o=>{const t=zeit(o.at);if(t)aus.push({id:'t'+o.at+o.txt,art:'termin',t,txt:o.txt,o})})
 for(const k of window.fridayLive?.kalender||[])if(!k.ganz&&zeit(k.at)&&!cfg.events.some(o=>o.at===k.at&&o.txt.toLowerCase()===k.txt.toLowerCase()))aus.push({id:'k'+k.at+k.txt,art:'kalender',t:zeit(k.at),txt:k.txt})
 for(const x of tagDaten.timer)aus.push({id:'z'+x.id,art:'timer',t:x.faellig*1000,txt:'Timer '+x.name,nr:x.id})
 for(const r of tagDaten.routinen)for(const t of uhr.wiederholt(r.zeit,r.tage,jetzt)){const e=/^Erinnerung\s+(.+)/.exec(r.name);aus.push({id:'r'+r.id+'-'+uhr.tagNr(t),art:e?'erinnerung':'routine',t,txt:e?e[1]:r.name,nr:r.id})}
 for(const w of tagDaten.wetter?.regen||[]){if(w.bis<=jetzt)continue;const art=w.gewitter?'gewitter':w.schnee?'schnee':'regen',n={regen:'Regen',schnee:'Schnee',gewitter:'Gewitter'}[art],an=w.von<=jetzt,bis=new Date(w.bis).getHours()+' Uhr';aus.push({id:'w'+w.von,art,t:an?jetzt:w.von,txt:an?n+' bis etwa '+bis:n+' ab '+new Date(w.von).getHours()+' Uhr',unter:an?'laut Vorhersage':'bis etwa '+bis+(w.p?' · '+w.p+' %':'')})}
 return aus.sort((a,b)=>a.t-b.t)
}
const tagSonne=()=>{const w=tagDaten.wetter?.sonne;if(w)return w;const n=uhr.tagNr(tag.jetzt);if(tagDaten.sonneNr!==n){tagDaten.sonneNr=n;tagDaten.sonne=uhr.sonne(tag.jetzt)}return tagDaten.sonne}
/** Ist in den nächsten Stunden nichts geplant, stehen Felder zum Anklicken auf dem freien Ring */
function tagLeer(l,jetzt){
 if(l.some(x=>x.t>jetzt&&x.t<jetzt+15*uhr.STUNDE&&!['regen','schnee','gewitter'].includes(x.art)))return []
 const um=h=>{const d=new Date(jetzt+h*uhr.STUNDE);d.setMinutes(0,0,0);return +d},s=FL()?.status?.schluessel,x=[{id:'leer1',tu:'termin',txt:'Termin eintragen',unter:'noch frei',t:um(2)},{id:'leer2',tu:'erinnerung',txt:'Erinnerung anlegen',unter:'Friday sagt Bescheid',t:um(5)}]
 if(s&&!s.kalender&&!s.google_kalender&&!s.outlook)x.push({id:'leer3',tu:'kalender',txt:'Kalender verbinden',unter:'Google, Outlook oder iCal',t:um(9)})
 return x.map(o=>({...o,art:'leer',unter:o.tu==='kalender'?o.unter:uhr.hm(o.t)+' · '+o.unter}))
}
/** Bundesweite Feiertage */
function feiertag(t){
 const d=new Date(t),j=d.getFullYear(),a=j%19,b=j/100|0,c=j%100,e=(19*a+b-(b>>2)-((b-((b+8)/25|0)+1)/3|0)+15)%30,f=(32+2*(b%4)+2*(c>>2)-e-c%4)%7,m=(a+11*e+22*f)/451|0,o=Date.UTC(j,((e+f-7*m+114)/31|0)-1,(e+f-7*m+114)%31+1)/864e5
 return {'1.1':'Neujahr','1.5':'Tag der Arbeit','3.10':'Tag der Deutschen Einheit','24.12':'Heiligabend','25.12':'1. Weihnachtstag','26.12':'2. Weihnachtstag','31.12':'Silvester'}[d.getDate()+'.'+(d.getMonth()+1)]||{[-2]:'Karfreitag',0:'Ostersonntag',1:'Ostermontag',39:'Christi Himmelfahrt',49:'Pfingstsonntag',50:'Pfingstmontag'}[uhr.tagNr(t)-o]||''
}
const tagGanz=t=>(window.fridayLive?.kalender||[]).filter(k=>k.ganz&&uhr.tagNr(new Date(k.at))===uhr.tagNr(t)).map(k=>k.txt)
async function tagWetter(){
 const ort=cfg.city;if(!ort){tagDaten.wetter=null;return}if(tagDaten.wetter?.ort===ort&&Date.now()-tagDaten.wetter.wann<1800000)return
 try{
  const p=(await(await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&name='+encodeURIComponent(ort))).json()).results[0]
  const w=await(await fetch('https://api.open-meteo.com/v1/forecast?latitude='+p.latitude+'&longitude='+p.longitude+'&hourly=temperature_2m,precipitation_probability,weather_code&daily=sunrise,sunset&timezone=auto&past_days=1&forecast_days=7')).json(),h=w.hourly
  const st=h.time.map((z,i)=>({t:+new Date(z),grad:h.temperature_2m[i],p:h.precipitation_probability?.[i],code:h.weather_code[i]}))
  tagDaten.wetter={ort,wann:Date.now(),grad:new Map(st.map(x=>[x.t,Math.round(x.grad)])),regen:uhr.regen(st),sonne:w.daily.sunrise.map((a,i)=>[+new Date(a),+new Date(w.daily.sunset[i])])};tag.frisch()
 }catch{if(tagDaten.wetter?.ort!==ort)tagDaten.wetter=null}
}

// ============================================================ Der Ring
const tagFeld=document.createElement('div');tagFeld.id='tagring';st.append(tagFeld)
const tag={
 auf:0,f:0,ziel:0,w:0,teil:0,punkte:new Map(),leute:new Map(),offen:null,zug:null,regung:0,letzte:0,raf:0,sicht:'tag',selbst:false,letzterText:'',jetzt:Date.now(),
 geht:()=>cfg.mode===1&&!mini&&innerWidth>900&&innerHeight>480,
 wach(){if(!this.raf&&orbit.an){this.letzte=0;this.raf=requestAnimationFrame(t=>this.schritt(t))}},
 beginne(){
  orbit.an=true;this.auf=cfg.still?1:0;this.f=this.ziel=this.w=0;this.offen=null;this.sicht=this.wunsch||(team.aktiv?'team':'tag');this.selbst=!!this.wunsch;this.wunsch=null;this.teil=this.sicht==='team'?1:0;this.seit=performance.now()
  this.miss();this.hole();this.frisch();team.zeichne();if(cfg.still)orbit.mix=1;this.schritt(performance.now())
 },
 beende(){orbit.an=false;delete st.dataset.ring;cancelAnimationFrame(this.raf);this.raf=0;this.zug=null;document.body.classList.remove('odreh');this.offen=null;for(const k of this.punkte.values())k.e.remove();this.punkte.clear();for(const k of this.leute.values())k.e.remove();this.leute.clear()},
 miss(){this.b=st.clientWidth;this.h=st.clientHeight;orbit.m=kreis.mass(this.b,this.h,300);for(const k of [...this.punkte.values(),...this.leute.values()]){k.b=k.karte.offsetWidth;k.hoch=k.karte.offsetHeight}},
 hole(){tagWetter();FL()?.sende({type:'kachel',was:'tag'})},
 /** Einträge neu einlesen. Gleiches bleibt stehen, Neues blendet ein. */
 frisch(){
  this.jetzt=Date.now();if(cfg.mode!==1)return;const l=tagListe(this.jetzt)
  if(!this.geht()){this.alsListe(l);this.sage(l);return}
  if(this.sicht==='tag')l.push(...tagLeer(l,this.jetzt))
  const da=new Set();for(const x of l){
   if(Math.abs(x.t-this.jetzt)>9*864e5)continue;da.add(x.id);let k=this.punkte.get(x.id)
   if(!k){const e=document.createElement('div');e.className='tpunkt';e.innerHTML='<i class=tdot></i><i class=tstiel></i><div class=tkarte role=button tabindex=0></div>';e.dataset.id=x.id;tagFeld.append(e);k={e,karte:e.lastChild,stiel:e.children[1],ein:0,hub:0,stufe:0,deck:0};this.punkte.set(x.id,k)}
   k.x=x;const [i,farbe]=TAGART[x.art],vorbei=x.t<this.jetzt-60000,wann=uhr.tagName(x.t,this.jetzt),h=(x.t-this.jetzt)/uhr.STUNDE
   const unter=x.unter||(wann==='Heute'?'':wann+' · ')+uhr.hm(x.t)+' · '+(vorbei?'vorbei':x.art==='timer'&&h<.02?'gleich':h>20?(x.art==='kalender'?'Kalender':x.art==='routine'?'Routine':x.art==='erinnerung'?'Erinnerung':'Termin'):uhr.abstand(x.t,this.jetzt))
   const html='<div class=tkopf>'+I(i)+'<span><b>'+esc(x.txt)+'</b><small>'+esc(unter)+'</small></span></div>'+(this.offen===x.id?this.mehr(x):'')
   if(k.html!==html){k.html=html;k.karte.innerHTML=html;k.b=k.karte.offsetWidth;k.hoch=k.karte.offsetHeight}
   k.e.style.setProperty('--f',vorbei?'#8fa3c0':farbe);k.e.classList.toggle('vorbei',vorbei);k.e.classList.toggle('leer',x.art==='leer');k.e.classList.toggle('offen',this.offen===x.id)
  }
  for(const [id,k] of this.punkte)if(!da.has(id)){k.e.remove();this.punkte.delete(id);if(this.offen===id)this.offen=null}
  this.sage(l);this.wach()
 },
 mehr(x){
  const b=(t,i,was,cta)=>'<button type=button data-tu='+was+(cta?' class=cta':'')+'>'+I(i)+t+'</button>'
  return '<div class=tmehr>'+({termin:b('Ändern','settings-2','aendern')+b('Löschen','trash-2','weg'),timer:b('Timer löschen','trash-2','weg'),routine:b('Jetzt starten','play','start',1)+b('Bearbeiten','settings-2','routinen'),erinnerung:b('Bearbeiten','settings-2','routinen')}[x.art]||'<small>'+(x.art==='kalender'?'Steht in deinem verbundenen Kalender.':'Vorhersage für '+esc(cfg.city||'')+', Open-Meteo.')+'</small>')+'</div>'
 },
 tu(was,x){
  if(was==='weg'){this.offen=null;if(x.art==='timer')kachelTu('timer',{weg:x.nr});else{const i=cfg.events.indexOf(x.o);if(i>=0)del('events',i)}}
  else if(was==='aendern')terminFenster(x.o);else if(was==='start')FL()?.sende({type:'routine',id:x.nr});else if(was==='routinen')FL()?.sende({type:'routinen'})
 },
 oeffne(id){const leer=this.punkte.get(id)?.x;if(leer?.art==='leer')return leer.tu==='kalender'?settings('konten','kalender'):terminFenster(null,leer.t,leer.tu==='erinnerung');this.offen=this.offen===id?null:id;const k=this.punkte.get(id);if(this.offen&&k){this.dreh((k.x.t-this.jetzt)/uhr.STUNDE)}this.frisch()},
 /** Zeit nach vorn holen, in Stunden ab jetzt */
 dreh(h){this.ziel=Math.max(-24,Math.min(24*7,h));this.schwung=null;this.regung=performance.now();if(cfg.still){this.f=this.ziel;this.w=0}this.wach()},
 weiter(d){const l=tagListe(this.jetzt).map(x=>(x.t-this.jetzt)/uhr.STUNDE).filter(h=>d>0?h>this.ziel+.02:h<this.ziel-.02),h=d>0?l[0]:l.at(-1);if(h!==undefined&&h>-24)this.dreh(h)},
 zeige(was,hand=true){if(hand)this.selbst=true;if(this.sicht!==was){this.sicht=was;this.offen=null;if(cfg.still)this.teil=was==='team'?1:0}if(was==='tag')this.dreh(0);leiste();if(orbit.an){team.zeichne();this.frisch()}else if(cfg.mode===1)this.frisch()},
 /** Große Uhr: zeigt die Zeit, die gerade vorn steht */
 uhrzeit(){
  const an=orbit.an&&this.sicht==='tag'&&cfg.mode===1;if(st.dataset.ring!==(an?'tag':this.sicht==='team'&&orbit.an?'team':'')){if(orbit.an)st.dataset.ring=an?'tag':'team';else delete st.dataset.ring}
  if(!an)return;const echt=Math.abs(this.f)<.04,n=Date.now(),t=echt?n:Math.round((n+this.f*uhr.STUNDE)/300000)*300000,z=uhr.hm(t),g=$('#greet'),d=$('#tagDatum'),name=uhr.tagName(t,n),datum=new Date(t).toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'}),fest=feiertag(t),x=(['Morgen','Gestern'].includes(name)?name+' · ':'')+datum+(fest?' · '+fest:'')
  if(g.textContent!==z)g.textContent=z;if(d.textContent!==x)d.textContent=x
 },
 /** Ein Satz unter dem Gesicht, solange Friday nichts anderes sagt */
 sage(l){
  const F=window.fridayLive,a=$('#answer'),frei=a.textContent===this.letzterText||a.textContent==='Wie kann ich dir helfen?'||mood==='idle'&&Date.now()-(F?.textSeit||0)>9000
  const vorn=this.jetzt+this.f*uhr.STUNDE,anders=uhr.tagNr(vorn)!==uhr.tagNr(this.jetzt);clockRoh()
  if(this.sicht==='team'){$('#greet').textContent=team.titel()}this.uhrzeit()
  if(!frei||st.dataset.antwort==='lang'||mini)return
  let t;if(this.sicht==='team')t=team.satz();else{
   const echte=l.filter(x=>!['leer','regen','schnee','gewitter'].includes(x.art)),n=anders?echte.filter(x=>uhr.tagNr(x.t)===uhr.tagNr(vorn)):echte.filter(x=>x.t>this.jetzt&&uhr.tagNr(x.t)===uhr.tagNr(this.jetzt)),g=tagGanz(vorn),offen=cfg.tasks.filter(x=>!x.done&&!/^einkauf:/i.test(x.txt)).length
   t=anders?(n.length?(n.length===1?'Ein Eintrag: ':n.length+' Einträge, zuerst ')+n[0].txt+' um '+uhr.hm(n[0].t)+' Uhr.':'An diesem Tag ist noch nichts eingetragen.'):n.length?'Als Nächstes: '+n[0].txt+', '+uhr.abstand(n[0].t,this.jetzt)+'.':'Heute steht nichts mehr an.'
   if(g.length)t+=' Ganztägig: '+g.slice(0,2).join(', ')+'.';if(!anders&&offen)t+=offen===1?' Eine Aufgabe ist offen.':' '+offen+' Aufgaben sind offen.'
  }
  if(a.textContent!==t)a.textContent=t;this.letzterText=t
 },
 /** Kleines Fenster: dieselben Einträge als Liste */
 alsListe(l){
  const n=l.filter(x=>x.t>this.jetzt-2*uhr.STUNDE&&x.t<this.jetzt+36*uhr.STUNDE)
  tagFeld.innerHTML='<div class=tliste>'+(this.sicht==='team'?team.liste().map(k=>'<div class=line>'+I(k.bild)+'<span><b>'+esc(k.name)+'</b><small>'+esc(k.text)+'</small></span></div>').join(''):n.map(x=>'<div class=line>'+I(TAGART[x.art][0])+'<span><b>'+esc(x.txt)+'</b><small>'+esc(uhr.tagName(x.t,this.jetzt)+' '+uhr.hm(x.t))+'</small></span></div>').join('')||'<small>Heute steht nichts mehr an.</small>')+'</div>'
 },
 schritt(z){
  this.raf=0;if(!orbit.an)return;const {feder,weich,sanft}=kreis,dt=this.letzte?Math.min(.05,Math.max(0,(z-this.letzte)/1000)):1/120,ruhig=cfg.still;this.letzte=z;let regt=false
  const ruecken=(x,ziel,k,eps=.002)=>{const n=ruhig?ziel:x+(ziel-x)*(1-Math.exp(-dt*k));if(Math.abs(n-ziel)<eps)return ziel;regt=true;return n}
  orbit.mix=ruecken(orbit.mix,1,3.2);if(this.auf<1){this.auf=ruhig?1:Math.min(1,this.auf+dt/1.5);regt=true}this.teil=ruecken(this.teil,this.sicht==='team'?1:0,4.2,.003)
  if(this.zug?.dreht){regt=true}
  else if(this.schwung){this.f+=this.schwung*dt;this.schwung*=Math.exp(-dt*2.6);if(this.f<-24||this.f>168||Math.abs(this.schwung)<.12){this.schwung=null;this.dreh(this.f)}else this.ziel=this.f;regt=true}
  else if(this.f!==this.ziel||this.w){if(ruhig){this.f=this.ziel;this.w=0}else{[this.f,this.w]=feder(this.f,this.w,this.ziel,6.5,dt);if(Math.abs(this.f-this.ziel)<.0015&&Math.abs(this.w)<.01){this.f=this.ziel;this.w=0}}regt=true}
  const tagDa=1-weich(this.teil*1.25),mitte=orbit.m.cx,lang=st.dataset.antwort==='lang',breit=this.b;this.lesen=ruecken(this.lesen||0,lang?1:0,5)
  // Einträge des Tages
  const l=[];for(const k of this.punkte.values()){
   const h=(k.x.t-this.jetzt)/uhr.STUNDE-this.f,s=uhr.sicht(h);k.da=s>.01&&tagDa>.01;if(!k.da){if(k.deck){k.deck=0;k.e.style.visibility='hidden'}continue}
   const u=uhr.winkel(h),p=orbit.punkt(u),g=uhr.groesse(p.d)*(this.offen===k.x.id?1.06:1);k.p=p;k.s=g;k.sicht=s;k.h=h
   const halb=k.b*g/2,x=Math.max(halb+10,Math.min(breit-halb-10,p.x));k.dx=(x-p.x)/g;l.push(k.r={x,y:p.y-20*g,b:k.b*g,h:k.hoch*g,rang:this.offen===k.x.id?-1:Math.abs(h)*(h<0?1.6:1),fest:this.offen===k.x.id,stufe:k.stufe,k})
  }
  uhr.stapel(l,mitte,breit,this.h*.125)
  for(const {k,neu} of l){
   if(neu!==null)k.stufe=neu;const wann=ruhig?1:weich((this.auf*1.5-.12-Math.min(1,Math.abs(k.h)/16)*.75)/.45),soll=(neu===null?0:1)
   k.zeigt=k.zeigt===undefined?soll:ruecken(k.zeigt,soll,9);k.hub=ruecken(k.hub,k.stufe*(k.hoch+8/k.s),8,.3)
   let o=k.sicht*tagDa*wann*(k.x.t<this.jetzt-60000&&this.offen!==k.x.id?.62:1);if(this.lesen>0)o*=1-this.lesen*.95*weich((.34-Math.abs(k.p.x-mitte)/breit)*8)*weich((k.p.d+.1)*2)
   const e=k.e.style;e.transform='translate3d('+k.p.x.toFixed(2)+'px,'+k.p.y.toFixed(2)+'px,0) scale('+(k.s*(.8+.2*wann)).toFixed(4)+')';e.opacity=o.toFixed(3);if(!k.deck){k.deck=1;e.visibility='visible'}
   const zi=this.offen===k.x.id?40:22-k.stufe*4+Math.round(k.p.d+1);if(k.zi!==zi)e.zIndex=k.zi=zi
   k.karte.style.transform='translate(calc(-50% + '+k.dx.toFixed(1)+'px),'+(-20-k.hub).toFixed(1)+'px) scale('+(.7+.3*k.zeigt).toFixed(3)+')';k.karte.style.opacity=k.zeigt.toFixed(3);k.stiel.style.height=(20+k.hub)*k.zeigt+'px'
   const zu=o<.25||k.zeigt<.5;if(k.zu!==zu){k.zu=zu;k.karte.style.pointerEvents=zu?'none':''}
  }
  // Team
  const da=weich(this.teil*1.4-.3);for(const k of this.leute.values()){
   if(!k.win&&k.win!==0)k.win=ruhig?k.platz:kreis.VORN+(k.platz-kreis.VORN)*.25;if(ruhig)k.win=k.platz;else if(this.sicht==='team'){[k.win,k.wv]=feder(k.win,k.wv||0,k.platz,4.4,dt);if(Math.abs(k.win-k.platz)>.0008||Math.abs(k.wv)>.002)regt=true;else k.win=k.platz}
   k.ein=ruecken(k.ein||0,k.weg?0:1,k.weg?9:4);if(k.weg&&k.ein<.01){k.e.remove();this.leute.delete(k.id);continue}
   const p=orbit.punkt(k.win),s=uhr.groesse(p.d)*1.04,halb=k.b*s/2,x=Math.max(halb+10,Math.min(breit-halb-10,p.x)),e=k.e.style;k.p=p;k.deck=da*k.ein
   e.transform='translate3d('+p.x.toFixed(2)+'px,'+p.y.toFixed(2)+'px,0) scale('+(s*(.8+.2*k.deck)).toFixed(4)+')';k.karte.style.transform='translate(calc(-50% + '+((x-p.x)/s).toFixed(1)+'px),-18px)';e.opacity=(k.deck*(1-this.lesen*.95*weich((.34-Math.abs(p.x-mitte)/breit)*8)*weich((p.d+.1)*2))).toFixed(3)
   const zu=k.deck<.3;if(k.zu!==zu){k.zu=zu;e.visibility=k.deck>.01?'visible':'hidden';k.karte.style.pointerEvents=zu?'none':''}else if(!zu)e.visibility='visible'
  }
  const weit=Math.abs(this.ziel)>.3&&this.sicht==='tag';if(this.weit!==weit){this.weit=weit;$('#tagJetzt').hidden=!weit}
  const t=uhr.tagNr(this.jetzt+this.f*uhr.STUNDE);if(this.tagVorn!==t){this.tagVorn=t;this.sage(tagListe(this.jetzt))}
  this.uhrzeit();if(regt)this.raf=requestAnimationFrame(t=>this.schritt(t))
 }
}
const clockRoh=clock;clock=function(){clockRoh();if(cfg.mode===1&&!mini)tag.frisch()}

// ============================================================ Zeichnen auf der Lichtbahn
Object.assign(orbit,{
 an:false,mix:0,m:null,
 punkt(u,f){return kreis.punkt(this.m,u,f)},perlen:()=>[],
 zeichne(c,{proj,unit,kraft,color,glow,point,t}){
  const auf=kreis.sanft(tag.auf),f=tag.f,jetzt=tag.jetzt,W=uhr.winkel,k=kraft*(1-kreis.weich(tag.teil*1.15)),{weich}=kreis
  const B=tag.b,jetztH=-f,sonne=tagSonne(),mitte=orbit.m.cx,schrift=Math.max(13,Math.min(27,B/88))
  const farbeUm=h=>{const x=uhr.hell(jetzt+(h+f)*uhr.STUNDE,sonne),m=(a,b)=>Math.round(a+(b-a)*x);return 'rgb('+m(108,255)+','+m(158,234)+','+m(255,192)+')'}
  const bogen=(a,b,farbe,dick,al)=>{ // a, b in Stunden zur Zeit vorn
   a=Math.max(-uhr.ZURUECK,a);b=Math.min(uhr.VOR,b);if(b<=a||al<.01)return;const u0=W(a),n=Math.max(2,Math.ceil(Math.abs(W(b)-u0)/.035));c.lineCap='butt';let vor=proj(u0)
   for(let i=1;i<=n;i++){const h=a+(b-a)*i/n,p=proj(W(h)),o=al*uhr.sicht(h)*p[3];if(o>.01){c.strokeStyle=farbe||farbeUm(h);c.globalAlpha=o;c.lineWidth=dick*unit*(1+.42*p[2]);c.beginPath();c.moveTo(vor[0],vor[1]);c.lineTo(p[0]+(p[0]-vor[0])*(al>.9?.12:0),p[1]+(p[1]-vor[1])*(al>.9?.12:0));c.stroke()}vor=p}
  }
  const text=(x,y,s,g,fett)=>{c.font=(fett?'600 ':'')+g.toFixed(1)+"px 'Segoe UI',Arial,sans-serif";c.fillText(s,x,y)}
  c.save();c.textAlign='center';c.textBaseline='middle'
  // Zifferblatt: dunkle Schiene, darauf Tag und Nacht. Vergangenes ist gedämpft.
  bogen(-uhr.ZURUECK*auf,uhr.VOR*auf,'#061129',13,.62*k)
  bogen(-uhr.ZURUECK*auf,jetztH,null,4.6,.3*k)
  c.globalCompositeOperation='lighter';bogen(jetztH,uhr.VOR*auf,null,15,.13*k);c.globalCompositeOperation='source-over';bogen(jetztH,uhr.VOR*auf,null,5.6,.96*k)
  for(const r of tagDaten.wetter?.regen||[]){const a=(r.von-jetzt)/uhr.STUNDE-f,b=(r.bis-jetzt)/uhr.STUNDE-f;if(b>-uhr.ZURUECK&&a<uhr.VOR*auf)bogen(Math.max(a,jetztH),Math.min(b,uhr.VOR*auf),r.schnee?'#ffffff':'#1f7dff',8.4,.95*k)}
  // Jede Stunde ein Strich, dazu so viele Zahlen, wie lesbar Platz haben
  for(let z=Math.ceil((jetzt+(f-uhr.ZURUECK)*uhr.STUNDE)/uhr.STUNDE)*uhr.STUNDE;z<jetzt+(f+uhr.VOR)*uhr.STUNDE;z+=uhr.STUNDE){
   const h=(z-jetzt)/uhr.STUNDE-f,s=uhr.sicht(h)*weich(auf*2.2-Math.abs(h)/uhr.VOR*1.4),u=W(h),p=proj(u);if(s<.02||!p[3])continue
   const std=new Date(z).getHours(),gross=std%3===0,basis=orbit.punkt(u),dx=p[0]-basis.x,dy=p[1]-basis.y,a=orbit.punkt(u,1.017),b=orbit.punkt(u,gross?1.062:1.042),o=k*s*p[3]*(.82+.18*p[2])*(z<jetzt?.62:1)
   c.globalAlpha=o*(gross?1:.7);c.strokeStyle='#e4edff';c.lineWidth=unit*(gross?2:1.1);c.beginPath();c.moveTo(a.x+dx,a.y+dy);c.lineTo(b.x+dx,b.y+dy);c.stroke()
   const l=orbit.punkt(u,1.128),n=orbit.punkt(W(h+.5),1.128),m=orbit.punkt(W(h-.5),1.128),platz=Math.hypot(n.x-m.x,n.y-m.y),g=schrift*(.76+.24*(p[2]+1)/2),da=gross?1:weich((platz-schrift*2.1)/(schrift*.8));if(da<.02)continue
   const x=Math.max(schrift*1.3,Math.min(B-schrift*1.3,l.x+dx)),y=l.y+dy+schrift*.18;c.globalAlpha=o*da*(gross?1:.72);c.fillStyle='#fff'
   if(std===0){const name=uhr.tagName(z+1,jetzt),breit=(c.font='600 '+(g*.92).toFixed(1)+"px 'Segoe UI',Arial,sans-serif",c.measureText(name).width)+g*1.1,x1=Math.max(breit/2+6,Math.min(B-breit/2-6,x));c.fillStyle='#a5dbff';c.beginPath();c.roundRect(x1-breit/2,y-g*.78,breit,g*1.56,g*.78);c.fill();c.fillStyle='#0b1b38';c.fillText(name,x1,y+g*.04)}
   else text(x,y,String(std),gross?g*1.28:g*.96,gross)
   const gr=tagDaten.wetter?.grad.get(z);if(gross&&gr!==undefined&&z>=jetzt-uhr.STUNDE){c.globalAlpha=o*.8;c.fillStyle='#a9d4ff';text(x,y+g*1.22,gr+'°',g*.86)}
  }
  // Sonnenaufgang und Sonnenuntergang, innen am Ring
  for(const paar of sonne)for(const [i,z] of paar.entries()){
   const h=(z-jetzt)/uhr.STUNDE-f;if(h<-uhr.ZURUECK||h>uhr.VOR)continue;const u=W(h),p=proj(u),q=orbit.punkt(u,.885),basis=orbit.punkt(u),x=q.x+p[0]-basis.x,y=q.y+p[1]-basis.y,g=schrift*(.7+.2*(p[2]+1)/2),R=g*.36,o=k*uhr.sicht(h)*weich(auf*2-1)*p[3]*(z<jetzt?.45:.9)*weich((Math.abs(x-mitte)/B-.1)*14);if(o<.02)continue
   c.globalAlpha=o;c.strokeStyle=c.fillStyle=i?'#b9cbff':'#ffe08a';c.lineWidth=Math.max(1.1,unit);c.beginPath()
   if(i){c.arc(x,y,R*1.25,.7,Math.PI*2-.35);c.quadraticCurveTo(x-R*.1,y+R*.15,x+R*.95,y+R*.8);c.fill()}else{c.arc(x,y,R*.8,0,Math.PI*2);c.fill();for(let a=0;a<8;a++){const e=a*Math.PI/4;c.moveTo(x+Math.cos(e)*R*1.25,y+Math.sin(e)*R*1.25);c.lineTo(x+Math.cos(e)*R*1.75,y+Math.sin(e)*R*1.75)}c.stroke()}
   c.fillStyle='#d6e2f8';text(x,y+g*1.2,uhr.hm(z),g*.8)
  }
  // Zeiger auf jetzt, der kleine Kreis füllt sich mit den Sekunden
  if(jetztH>-uhr.ZURUECK&&jetztH<uhr.VOR){const u=W(jetztH),p=proj(u),o=k*auf*p[3]*uhr.sicht(jetztH),g=.7+.3*(p[2]+1)/2;if(o>.02){
   const i=orbit.punkt(u,.8),basis=orbit.punkt(u),x0=i.x+p[0]-basis.x,y0=i.y+p[1]-basis.y,v=c.createLinearGradient(x0,y0,p[0],p[1]);v.addColorStop(0,'rgba(255,255,255,0)');v.addColorStop(1,'#fff');c.globalAlpha=o;c.strokeStyle=v;c.lineWidth=2.6*unit*g;c.beginPath();c.moveTo(x0,y0);c.lineTo(p[0],p[1]);c.stroke()
   c.globalAlpha=1;glow(p[0],p[1],38*unit*g,o*.85);c.globalAlpha=o;c.fillStyle='#fff';c.beginPath();c.arc(p[0],p[1],6.8*unit*g,0,Math.PI*2);c.fill()
   const sek=(Date.now()/1000)%60,R=13.5*unit*g;c.lineWidth=2.4*unit*g;c.strokeStyle='#ffffff38';c.beginPath();c.arc(p[0],p[1],R,0,Math.PI*2);c.stroke();c.strokeStyle='#fff';c.beginPath();c.arc(p[0],p[1],R,-Math.PI/2,-Math.PI/2+Math.PI*2*(cfg.still?Math.floor(sek):sek)/60);c.stroke()
   const weg=weich((Math.abs(f)-.12)/.3);if(weg>.02){c.globalAlpha=o*weg;c.fillStyle='#fff';text(p[0],p[1]-R-schrift*.8,'Jetzt '+uhr.hm(Date.now()),schrift*g*1.02,true)}}}
  // Verbindungen vom Team zu Friday
  if(tag.teil>.02)for(const n of tag.leute.values()){
   if(!n.p||!(n.deck>.02))continue;const herzY=orbit.m.cy+orbit.m.ry*.62,x=n.p.x,y=n.p.y,qx=mitte+(x-mitte)*.38,qy=Math.max(y,herzY)+tag.h*.05,an=n.status==='läuft';c.strokeStyle=n.farbe;c.lineCap='round'
   c.globalAlpha=kraft*n.deck*(an?.95:n.status==='fertig'?.5:.24);c.lineWidth=(an?2.3:1.2)*unit;c.setLineDash(n.status==='fertig'?[]:an?[.1,8.5*unit]:[2,8*unit]);c.lineDashOffset=an&&!cfg.still?-t*26*unit:0;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(qx,qy,mitte,herzY);c.stroke();c.setLineDash([])
   if(an){glow(x,y,15*unit,.55*kraft*n.deck)}
  }
  c.restore()
 }
})

// ============================================================ Das Team
const ROLLE={Research:['Recherche','search','#7cc4ff'],Coding:['Programmierung','cpu','#8ff0c8'],Design:['Gestaltung','star','#ffb3d9'],System:['System','activity','#a9c2ff'],Organisation:['Planung','calendar-days','#ffd08a'],Finanzen:['Finanzen','coins','#ffe08a'],Kommunikation:['Texte','mail','#d5a6ff'],Dokumente:['Dokumente','sticky-note','#bfe3ff'],'Qualität':['Prüfung','check','#ffffff']}
const KI={openai:['ChatGPT','gpt','#8ff0c8'],anthropic:['Claude','claude','#ffb38a'],google:['Gemini','gemini','#a9c2ff']},AGENT={codex:'Codex',claude:'Claude Code',copilot:'Copilot'}
const team={
 lauf:null,aktiv:false,ende:0,
 /** Meldungen vom Backend: Team, einzelner Agent oder Recherche */
 melde(n){
  if(n.zeigen&&!n.aktiv&&!n.schritte?.length)return
  const vor=this.aktiv;this.aktiv=!!n.aktiv;clearTimeout(this.ende);const war=this.lauf
  if(n.type==='recherche'&&!n.aktiv&&war?.type==='recherche')this.lauf={...war,aktiv:false};else this.lauf=n
  if(this.aktiv&&!vor){tag.selbst=false;if(cfg.mode===1&&tag.sicht!=='team')tag.zeige('team',false)}
  if(!this.aktiv)this.ende=setTimeout(()=>{if(this.aktiv)return;this.lauf=null;if(tag.sicht==='team'&&!tag.selbst&&cfg.mode===1)tag.zeige('tag',false);else this.zeichne()},9000)
  this.zeichne()
 },
 titel(){return this.aktiv?'Dein Team arbeitet':this.lauf?'Fertig':'Dein Team'},
 satz(){
  const n=this.lauf;if(!n){const l=this.liste().length;return l?'Sag zum Beispiel: Team, plane meinen Umzug.':FL()?'Hinterleg im Zahnrad unter KI einen Schlüssel, dann ist dein Team bereit.':OHNE.replace('Gibt','Dein Team gibt')}
  if(n.type==='recherche')return n.aktiv?'Recherche: '+n.thema.replace(/[.!?]+$/,'')+'.':'Die Recherche ist abgeschlossen.'
  const s=n.schritte,f=s.filter(x=>x.status==='fertig').length;return !s.length?'Friday plant die Schritte.':n.wer?n.wer+(n.aktiv?' arbeitet: ':': ')+n.auftrag.slice(0,90):f+' von '+s.length+' Schritten fertig.'
 },
 /** Wer steht auf dem Ring? Nur, was es wirklich gibt, und nur echte Zahlen. */
 liste(){
  const n=this.lauf,s=FL()?.status
  if(!n){ // nichts zu tun: wer eingerichtet ist
   if(!s)return [];const haupt={gpt:'openai',claude:'anthropic',gemini:'google'}[s.einstellungen.ki_anbieter]
   return [...Object.entries(KI).filter(([k])=>s.schluessel?.[k]).sort((a,b)=>(b[0]===haupt)-(a[0]===haupt)).map(([k,[name,wort,farbe]])=>({id:'ki-'+k,name,bild:'cpu',farbe,status:'bereit',text:k===haupt?'Antwortet dir, recherchiert und leitet das Team':'Bereit für einzelne Fragen',start:k===haupt?'Team: ':'Frag '+wort+' '})),
    ...(s.gehirn||[]).length?[{id:'lokal',name:'Lokales Modell',bild:'hard-drive',farbe:'#bfe3ff',status:'bereit',text:'Läuft auf deinem Computer',start:''}]:[],
    ...Object.entries(AGENT).filter(([k])=>s.agenten_da?.[k]).map(([k,name])=>({id:'ag-'+k,name,bild:'command',farbe:'#d5a6ff',status:'bereit',text:'Liest und ändert Code in deinen Projekten',start:'Lass '+name+' '}))].slice(0,6)
  }
  if(n.type==='recherche'){
   const l=n.schritte.at(-1),kurz=x=>{try{return new URL(x).hostname.replace(/^www\./,'')}catch{return x}},art=a=>n.schritte.filter(x=>x.art===a),akt=l?.art==='denkt'?null:l?.art,stand=(a,da)=>!n.aktiv?(da?'fertig':'wartet'):akt===a?'läuft':da?'fertig':'wartet',such=art('suche'),lies=art('liest'),schr=art('schreibt')
   return [{id:'r1',name:'Suchen',bild:'search',farbe:'#7cc4ff',status:!l&&n.aktiv?'läuft':stand('suche',such.length),text:such.length?(n.suchen===1?'1 Suche':n.suchen+' Suchen')+', zuletzt „'+such.at(-1).text+'“':'Überlegt, wo sie suchen soll'},
    {id:'r2',name:'Lesen',bild:'newspaper',farbe:'#ffd08a',status:stand('liest',lies.length),text:lies.length?(n.seiten===1?'1 Seite':n.seiten+' Seiten')+', zuletzt '+kurz(lies.at(-1).text):'Noch keine Seite geöffnet'},
    {id:'r3',name:'Bericht',bild:'sticky-note',farbe:'#8ff0c8',status:stand('schreibt',schr.length),text:+schr.at(-1)?.text?schr.at(-1).text+' Wörter geschrieben':schr.length?'Schreibt':'Wartet auf die Fundstellen'}]
  }
  if(n.wer){const l=n.schritte.at(-1);return [{id:'wer',name:n.wer,bild:'command',farbe:'#d5a6ff',status:n.aktiv?'läuft':l?.status||'fertig',text:l?.auftrag||'Startet'}]}
  if(!n.schritte.length)return n.aktiv?[{id:'plan',name:'Friday',bild:'star',farbe:'#ffffff',status:'läuft',text:'Zerlegt den Auftrag in Schritte'}]:[]
  return n.schritte.map((x,i)=>{const [name,bild,farbe]=ROLLE[x.agent]||[x.agent,'cpu','#bfe3ff'];return {id:'s'+i,name,bild,farbe,status:x.status,text:x.auftrag}})
 },
 zeichne(){
  leiste();if(cfg.mode!==1)return;if(!orbit.an){tag.frisch();return}
  const l=this.liste().slice(0,8),p=uhr.plaetze(l.length),wort={wartet:'wartet','läuft':'arbeitet',fertig:'fertig',fehler:'ausgefallen',abgebrochen:'abgebrochen',bereit:'bereit'};for(const k of tag.leute.values())k.weg=true
  l.forEach((x,j)=>{let k=tag.leute.get(x.id);if(!k){const e=document.createElement('div');e.className='tpunkt tteam';e.innerHTML='<i class=tdot></i><i class=tstiel></i><div class=tkarte></div>';tagFeld.append(e);k={id:x.id,e,karte:e.lastChild};tag.leute.set(x.id,k)}
   Object.assign(k,{weg:false,platz:p[j],status:x.status,farbe:['wartet','fehler','abgebrochen'].includes(x.status)?'#8fa3c0':x.farbe,start:x.start});k.e.style.setProperty('--f',k.farbe);k.e.dataset.stand=x.status==='läuft'?'an':x.status;if(x.start!==undefined){k.karte.setAttribute('role','button');k.karte.tabIndex=0;k.e.dataset.start=x.start}else{delete k.e.dataset.start;k.karte.removeAttribute('role');k.karte.removeAttribute('tabindex')}
   const html='<div class=tkopf>'+I(x.bild)+'<span><b>'+esc(x.name)+'</b><em>'+(x.status==='fertig'?I('check'):'')+esc(wort[x.status]||x.status)+'</em></span></div><p>'+esc(x.text.slice(0,140))+'</p><i class=tlauf></i>'
   if(k.html!==html){k.html=html;k.karte.innerHTML=html;k.b=k.karte.offsetWidth;k.hoch=k.karte.offsetHeight}})
  tag.jetzt=Date.now();tag.sage(tagListe(tag.jetzt));tag.wach()
 },
 abbrechen(){const n=this.lauf;if(!n?.aktiv)return;if(n.type==='recherche')FL()?.sende({type:'stopp'});else command(n.wer?'Agent abbrechen':'Team abbrechen')}
}
window.addEventListener('friday-nachricht',({detail:n})=>{
 if(n.type==='agenten'||n.type==='recherche')return team.melde(n)
 if(n.type==='kachel'&&n.was==='tag'){if(n.daten&&!n.daten.fehler)Object.assign(tagDaten,n.daten);tag.frisch()}
 else if(cfg.mode===1&&['kalender','status'].includes(n.type))setTimeout(()=>{if(n.type==='status'&&!tagDaten.da){tagDaten.da=true;tag.hole()}if(tag.sicht==='team')team.zeichne();else tag.frisch()},0)
 else if(cfg.mode===1&&(['antwort','routinen'].includes(n.type)||n.type==='kachel'&&n.was==='timer'))setTimeout(()=>tag.hole(),500)
})
const listenTag=lists;lists=function(){listenTag();if(cfg.mode===1)tag.frisch()}
setInterval(()=>{if(cfg.mode===1&&!document.hidden&&!mini)tag.hole()},60000);setInterval(()=>tag.uhrzeit(),1000)
setInterval(()=>{if(orbit.an&&Math.abs(tag.ziel)>.3&&!tag.offen&&!tag.zug&&!$('#panel').open&&performance.now()-tag.regung>45000&&!tagFeld.querySelector(':hover'))tag.dreh(0) // von selbst zurück zu jetzt
 if(cfg.mode===1&&!mini&&!document.hidden&&$('#answer').textContent!==tag.letzterText)tag.sage(tagListe(tag.jetzt))},2500) // Friday hat ausgeredet: der Satz zum Tag kommt zurück

// ============================================================ Knöpfe
function terminFenster(o,wann,erinnern){
 const d=o?new Date(o.at):wann?new Date(wann):new Date(Math.ceil((Date.now()+Math.max(0,tag.ziel||0)*uhr.STUNDE+60000)/900000)*900000),wert=d.getFullYear()+'-'+[d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')+'T'+uhr.hm(d)
 panel(o?'Termin ändern':erinnern?'Neue Erinnerung':'Neuer Termin','<form id=terminForm><input required maxlength=90 name=txt autocomplete=off placeholder="'+(erinnern?'Woran soll ich dich erinnern?':'Titel')+'" aria-label=Titel value="'+esc(o?.txt||'')+'"><input type=datetime-local required name=at aria-label="Tag und Uhrzeit" value="'+wert+'"><button class=cta>Speichern</button></form>')
 $('#terminForm').onsubmit=e=>{e.preventDefault();const n=Object.fromEntries(new FormData(e.target));if(o){Object.assign(o,n);delete o.notified;delete o.gesagt}else cfg.events.push(n);$('#panel').close();lists();save();if(cfg.mode===1){tag.offen=null;tag.dreh((new Date(n.at)-tag.jetzt)/uhr.STUNDE);tag.frisch()}}
}
document.querySelector('footer').insertAdjacentHTML('afterbegin','<div id=tagleiste class=row hidden><button type=button id=tagJetzt hidden>'+I('rotate-ccw')+'<span>Jetzt</span></button><button type=button id=teamStopp title="Auftrag abbrechen" hidden>'+I('x')+'<span>Abbrechen</span></button></div>')
$('nav [data-m="1"]').insertAdjacentHTML('afterend','<button data-m=1 data-w=team title="Dein Team" aria-label="Team">'+I('cpu')+'<span>Team</span></button>');$('nav [data-m="1"]').dataset.w='tag'
/** Reiter „Mein Tag“ und „Team“: derselbe Ring, anderer Inhalt */
function ringZeige(w){if(cfg.mode!==1||!orbit.an&&tag.geht()){tag.wunsch=tag.sicht=w;tag.selbst=true;mode(1)}else tag.zeige(w);leiste()}
$('#answer').parentNode.insertAdjacentHTML('afterbegin','<div id=tagDatum></div>')
$('#edit').insertAdjacentHTML('beforebegin','<button type=button class=icon id=tagNeu hidden title="Termin eintragen" aria-label="Termin eintragen">'+I('plus')+'</button>')
all('nav [data-w]').forEach(b=>b.onclick=()=>ringZeige(b.dataset.w));on('#tagJetzt',()=>tag.dreh(0));on('#teamStopp',()=>team.abbrechen());on('#tagNeu',()=>terminFenster())
function leiste(){const da=cfg.mode===1&&!mini;$('#tagleiste').hidden=!da;$('#tagNeu').hidden=!da||tag.sicht!=='tag';if(!da||tag.sicht!=='tag')$('#tagJetzt').hidden=true;tag.weit=null;$('#teamStopp').hidden=!(da&&tag.sicht==='team'&&team.aktiv);all('nav [data-w]').forEach(b=>{b.classList.toggle('active',cfg.mode===1&&b.dataset.w===tag.sicht);b.classList.toggle('laeuft',b.dataset.w==='team'&&team.aktiv)})}
/** „Zeig mir mein Team“, „Zeig mir meinen Tag“. null, wenn es etwas anderes ist. */
function tagBefehl(q){
 q=q.toLowerCase().replace(/[.,!?„“"]+/g,' ').replace(/\s+/g,' ').trim();const m=/^(?:(?:zeige?|öffne|wechsle zu[rm]?|gehe? zu[rm]?)\s+)?(?:mir\s+)?(?:(mein(?:en|em)? tag|(?:den |zum )?tagesring|(?:den |der |zum )?orbit)|((?:mein|das|dein|zum|meinem) team|team))(?: (?:an|zeigen|anzeigen|öffnen))?$/.exec(q);if(!m)return null
 ringZeige(m[2]?'team':'tag');return m[2]?(team.aktiv?'Hier siehst du, woran dein Team arbeitet.':'Das ist dein Team.'):'Das ist dein Tag.'
}

// ============================================================ Bedienung
{
 let klickAus=false
 const punktVon=e=>e.target.closest?.('.tpunkt'),frei=e=>orbit.an&&tag.sicht==='tag'&&!e.target.closest?.('button,input,select,textarea,a,label,dialog,header,footer,#bar,#answer,#antwortTasten')
 st.addEventListener('pointerdown',e=>{klickAus=false;if(e.button||!frei(e)||edit)return;tag.zug={x:e.clientX,x0:e.clientX,y0:e.clientY,t:performance.now(),v:0,id:e.pointerId}})
 window.addEventListener('pointermove',e=>{
  const z=tag.zug;if(!z)return;if(!(e.buttons&1)||!orbit.an)return los();if(!z.dreht){if(Math.hypot(e.clientX-z.x0,e.clientY-z.y0)<7)return;z.dreht=klickAus=true;tag.schwung=null;document.body.classList.add('odreh')}
  const n=performance.now(),dh=-(e.clientX-z.x)/(orbit.m.rx*uhr.rad),dt=Math.max(.004,(n-z.t)/1000);tag.f=tag.ziel=Math.max(-24,Math.min(168,tag.f+dh));z.v+=(Math.max(-60,Math.min(60,dh/dt))-z.v)*Math.min(1,dt*20);z.x=e.clientX;z.t=n;tag.regung=n;tag.wach()
 })
 function los(){const z=tag.zug;tag.zug=null;document.body.classList.remove('odreh');if(z?.dreht){tag.schwung=performance.now()-z.t<90&&Math.abs(z.v)>.6&&!cfg.still?z.v:null;tag.w=0;tag.wach()}}
 for(const w of ['pointerup','pointercancel','blur'])window.addEventListener(w,los)
 st.addEventListener('click',e=>{if(klickAus){klickAus=false;e.stopPropagation();e.preventDefault()}},true)
 const waehle=(e,p)=>{if(p.dataset.start!==undefined){const i=$('#bar input');i.value=p.dataset.start;i.focus();return}const k=tag.punkte.get(p.dataset.id);if(!k)return;const b=e.target.closest('[data-tu]');if(b)tag.tu(b.dataset.tu,k.x);else if(!e.target.closest('.tmehr'))tag.oeffne(p.dataset.id)}
 tagFeld.addEventListener('click',e=>{const p=punktVon(e);if(p)waehle(e,p)})
 st.addEventListener('click',e=>{if(tag.offen&&!e.composedPath().some(x=>x.classList?.contains('tpunkt'))&&frei(e)){tag.offen=null;tag.frisch()}})
 tagFeld.addEventListener('keydown',e=>{const p=punktVon(e);if(p&&(e.key==='Enter'||e.key===' ')&&!e.target.closest('button')){e.preventDefault();waehle(e,p)}})
 st.addEventListener('wheel',e=>{if(!orbit.an||tag.sicht!=='tag'||e.target.closest('dialog,#answer'))return;const d=(Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX)*(e.deltaMode?30:1);tag.dreh(tag.ziel+Math.max(-2.5,Math.min(2.5,d*.0085)))},{passive:true})
 window.addEventListener('keydown',e=>{if(!orbit.an||tag.sicht!=='tag'||$('#panel').open||e.target.closest?.('input,select,textarea')||e.ctrlKey||e.altKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();tag.weiter(e.key==='ArrowRight'?1:-1)}else if(e.key==='Home')tag.dreh(0);else if(e.key==='Escape'&&tag.offen){tag.offen=null;tag.frisch()}})
 window.addEventListener('resize',()=>{const an=tag.geht();if(an!==orbit.an){tag.beende();tagFeld.innerHTML='';if(an)tag.beginne();else if(cfg.mode===1)tag.frisch()}else if(an){tag.miss();tag.wach()}})
}
const modusTag=mode;mode=function(i,c=true){
 const vor=cfg.mode;modusTag(i,c)
 if(i===1&&tag.geht()){if(vor!==1||!orbit.an){tag.beende();tagFeld.innerHTML='';tag.beginne()}}
 else{if(orbit.an){const l=[...tagFeld.children];orbit.an=false;delete st.dataset.ring;cancelAnimationFrame(tag.raf);tag.raf=0;tag.punkte.clear();tag.leute.clear();for(const e of l)cfg.still?e.remove():e.animate([{opacity:e.style.opacity},{opacity:0}],{duration:240,fill:'forwards'}).onfinish=()=>e.remove()}else if(i!==1)tagFeld.innerHTML='';if(i===1)tag.frisch();else{clockRoh();const a=$('#answer');if(tag.letzterText&&a.textContent===tag.letzterText)a.textContent='Wie kann ich dir helfen?'}}
 leiste()
}
document.head.insertAdjacentHTML('beforeend',`<style>
#stage[data-mode="1"] aside{display:none}
#tagring{position:absolute;inset:0;z-index:4;pointer-events:none}.tpunkt{position:absolute;left:0;top:0;width:0;height:0;will-change:transform,opacity;visibility:hidden}
.tdot{position:absolute;left:-7px;top:-7px;width:14px;height:14px;border-radius:50%;background:var(--f);box-shadow:0 0 16px var(--f)}.tpunkt:not(.tteam) .tdot{pointer-events:auto;cursor:pointer}.tdot:after{content:'';position:absolute;inset:-7px}.vorbei .tdot{box-shadow:none}.tstiel{position:absolute;left:-.75px;bottom:0;width:1.5px;background:linear-gradient(transparent,color-mix(in srgb,var(--f) 75%,transparent))}
.tkarte{position:absolute;left:0;bottom:0;width:max-content;max-width:17em;padding:.72em 1.05em;border-radius:1.15em;background:rgb(8 17 40/.9);border:1px solid color-mix(in srgb,var(--f) 45%,#ffffff20);box-shadow:inset 0 1px #ffffff1f,0 16px 32px #01041688;pointer-events:auto;cursor:pointer;transform-origin:50% 100%;font-size:1.06em;transition:border-color .25s,background .25s}
.tkarte:hover,.tkarte:focus-visible{background:rgb(15 29 62/.96);border-color:var(--f);outline:none}.tkarte:focus-visible{box-shadow:0 0 0 2px var(--f)}.offen .tkarte{border-color:var(--f);background:rgb(12 23 52/.98)}
.tkopf{display:flex;align-items:center;gap:.75em}.tkopf>svg{flex:none;width:1.45em;height:1.45em;color:var(--f)}.tkopf span{min-width:0}.tkopf b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.offen .tkopf b{white-space:normal}.tkopf small{display:block;color:#b9c8e0;white-space:nowrap}
.tmehr{display:flex;flex-wrap:wrap;gap:.45em;margin-top:.7em}.tmehr button{border:1px solid #ffffff26;background:#ffffff10;padding:.4em .85em;border-radius:2em;font-size:.9em}.tmehr button:hover{background:#ffffff24}.tmehr .cta{background:var(--f);color:#10203a}.tmehr svg{width:1em;height:1em}.tmehr small{color:#b9c8e0;white-space:normal}
.tteam .tkarte{width:15.5em;cursor:default;overflow:hidden}.tteam[data-start] .tkarte{cursor:pointer}.tteam .tstiel{height:18px}.tteam .tkopf span{flex:1;display:flex;align-items:baseline;justify-content:space-between;gap:.6em}.tteam em{font-style:normal;font-size:.82em;color:var(--f);display:inline-flex;align-items:center;gap:.25em;white-space:nowrap}.tteam em svg{width:1em;height:1em}
.tteam p{margin:.45em 0 0;font-size:.9em;line-height:1.38;color:#c9d6ea;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}.tteam[data-stand=wartet] .tkarte,.tteam[data-stand=fehler] .tkarte,.tteam[data-stand=abgebrochen] .tkarte{opacity:.74}
.tlauf{display:none;position:absolute;left:0;right:0;bottom:0;height:3px;overflow:hidden;background:#ffffff14}[data-stand=an] .tlauf{display:block}.tlauf:after{content:'';position:absolute;inset:0;width:38%;background:linear-gradient(90deg,transparent,var(--f),transparent);animation:tlauf 1.7s cubic-bezier(.5,.1,.5,.9) infinite}@keyframes tlauf{from{transform:translateX(-110%)}to{transform:translateX(290%)}}#stage[data-still=true] .tlauf:after{animation:none;width:100%}
#tagleiste{gap:.6em}#tagleiste[hidden],#tagJetzt[hidden],#teamStopp[hidden],#tagNeu[hidden]{display:none}#tagleiste>button{border:1px solid #ffffff2b;background:#0a142cb8;padding:.5em 1em;font-size:.93em;border-radius:3em}#tagleiste>button:hover{background:#ffffff1c}
#stage[data-mode="1"]{touch-action:pan-y}
#stage[data-mode="1"][data-mood=idle] #state{display:none}#tagDatum{display:none;font-size:1.02em;font-weight:600;color:#cfe0fa;letter-spacing:.01em}#stage[data-ring=tag][data-mood=idle]:not([data-antwort=lang]) #tagDatum{display:block}
#stage[data-ring=tag] #greet{font-size:clamp(34px,min(4.1vw,7.2vh),96px);font-weight:300;letter-spacing:-.025em;line-height:1.02;font-variant-numeric:tabular-nums;margin:.02em 0 .06em}
@media(min-width:901px){#stage[data-mode="1"]:not([data-antwort=lang]) #identity{bottom:max(9.6%,74px)!important;padding-bottom:.2em}#stage[data-mode="1"]:not([data-antwort=lang]) #answer{max-height:none;overflow:visible;margin:.1em 0 .35em}}
.leer .tkarte{border-style:dashed;background:rgb(8 17 40/.62)}
nav .laeuft{position:relative}nav .laeuft:not(.active):before{content:'';position:absolute;top:.35em;right:.45em;width:.5em;height:.5em;border-radius:50%;background:#ffd08a;box-shadow:0 0 9px #ffd08a}
@media(max-width:900px),(max-height:480px){#stage[data-mode="1"] #tagring{position:static;pointer-events:auto;padding:0 4%}.tliste{background:#0a142cd9;border-radius:1.2em;padding:.8em 1.1em}.tliste .line span b{display:block;font-weight:550}}
</style>`)
leiste();if(cfg.mode===1&&tag.geht())tag.beginne();else if(cfg.mode===1)tag.frisch()
