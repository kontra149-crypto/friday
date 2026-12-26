// Gesicht: mischt Ruhe, Sprache, Blick, Lidschlag und Atem genau einmal je Bild und zeichnet den räumlichen Mund.
// Reihenfolge der Dateien: laute.js (Kurven), mimik.js (Bild), voice.js (Ton). Ohne Browser laufen die Klassen auch unter Node.
const mimik=(()=>{
'use strict'
const L=typeof Laute!=='undefined'?Laute:require('./laute.js'),{IX,N}=L,zu01=x=>x<0?0:x>1?1:x,weich=x=>(x=zu01(x),x*x*(3-2*x))
/** Kritisch gedämpfte Feder, geschlossen gelöst: gleiches Ergebnis bei jeder Bildrate. */
class Feder{constructor(w){this.w=w;this.x=0;this.v=0}zu(z,dt){const e=Math.exp(-this.w*dt),d=this.x-z,q=this.v+this.w*d;this.x=z+(d+q*dt)*e;this.v=(this.v-this.w*q*dt)*e;return this.x}}

// ---- Ein gemeinsamer Lidschlag für beide Augen: rasch zu, kurz geschlossen, weich auf (83 / 9 / 159 ms)
class Lid{
 constructor(zufall=Math.random){this.r=zufall;this.t=0;this.start=-9;this.d=[.083,.009,.159];this.anzahl=0;this.plane(1.5)}
 plane(min=1.9,mitte=3.9){const n=Math.sqrt(-2*Math.log(1-this.r()*.9999))*Math.cos(2*Math.PI*this.r());this.faellig=this.t+Math.min(8.5,Math.max(min,mitte*Math.exp(.42*n)))/(this.haeufig||1);this.warte=1.3}
 static form(t,[a,h,b]){if(t<=0||t>=a+h+b)return 0;if(t<a)return weich(t/a);if(t<a+h)return 1;const u=(t-a-h)/b;return (1-u)**3*(1+3*u)}
 los(){if(this.t-this.start<.75)return false;const f=.92+.2*this.r();const g=f*(1+(this.schwer||0));this.d=[.083*g,.009+.012*this.r()+.03*(this.schwer||0),.159*g];this.start=this.t;this.anzahl++;this.plane();if(this.r()<.07)this.faellig=this.t+.78;return true} // ab und zu zweimal kurz hintereinander
 /** pause: gerade still, spricht: Ton läuft, sprung: großer Blickwechsel */
 bild(dt,{pause=true,spricht=false,sprung=false,still=false}={}){
  this.t+=dt;if(still)return 0
  const neuePause=spricht&&pause&&!this.warPause;this.warPause=pause;this.stillSeit=pause?(this.stillSeit||0)+dt:0
  if(sprung&&this.t-this.start>1.6&&this.r()<.35)this.los()
  else if(neuePause)this.will=this.r()<.6 // zwischen zwei Satzteilen blinzelt man gern
  else if(this.will&&spricht&&this.stillSeit>.09&&this.t-this.start>1.5){this.will=false;this.los()}
  else if(this.t>=this.faellig){if(!spricht||pause||(this.warte-=dt)<=0)this.los()} // beim Sprechen lieber in die Pause
  return Lid.form(this.t-this.start,this.d)
 }
}
// ---- Atem in Ruhe: ein, aus, echte Pause. Beim Sprechen übernimmt das Luftholen aus der Sprachkurve
class Atem{
 constructor(zufall=Math.random){this.r=zufall;this.u=0;this.neu();this.g=1}
 neu(){this.ein=1.35+.35*this.r();this.aus=1.9+.5*this.r();this.ruhe=.5+1.1*this.r();this.h=.72+.28*this.r()}
 bild(dt,spricht){this.g+=((spricht?0:1)-this.g)*(1-Math.exp(-dt*(spricht?3:1.1)));this.u+=dt;if(this.u>this.ein+this.aus+this.ruhe){this.u=0;this.neu()}
  const q=x=>(x=zu01(x),x*x*x*(10+x*(-15+6*x)));return this.h*this.g*(q(this.u/this.ein)-q((this.u-this.ein)/this.aus))}
}
// ---- Blick: die Augen erfassen das Ziel zuerst, der Kopf folgt gedämpft und die Augen gleichen seine Drehung aus
class Blick{
 constructor(){this.augen=[new Feder(27),new Feder(27)];this.vor=[new Feder(15),new Feder(15)];this.kopf=[new Feder(6.6),new Feder(6.6)];this.alt=[0,0]}
 bild(x,y,dt){const a=[x,y].map((z,i)=>this.augen[i].zu(z,dt)),k=[x,y].map((z,i)=>this.kopf[i].zu(this.vor[i].zu(z,dt),dt)),sprung=Math.hypot(x-this.alt[0],y-this.alt[1])>.55;if(sprung)this.alt=[x,y];else this.alt=[this.alt[0]+(x-this.alt[0])*Math.min(1,dt*3),this.alt[1]+(y-this.alt[1])*Math.min(1,dt*3)];return {augen:a,kopf:k,sprung}}
 setze(x,y){for(const [i,z] of [x,y].entries())for(const f of [this.augen[i],this.vor[i],this.kopf[i]]){f.x=z;f.v=0}this.alt=[x,y]}
}
// ---- Sprache: Werte an der hörbaren Stelle, weiche Übergänge zwischen Äußerungen und nach Abbruch
class Sprache{
 constructor(){this.c=Float32Array.from({length:N},(_,k)=>k<L.LANGSAM?0:k===IX.blickX||k===IX.blickY?40:k===IX.waerme?3.2:4.6);this.w=new Float32Array(N);this.rest=new Float32Array(N);this.tempo=new Float32Array(N);this.z=new Float32Array(N);this.id=0;this.art=''}
 /** lage: {id,kurven,t} oder null. t ist die Stelle, die gerade zu hören ist. */
 bild(lage,dt){
  const {w,rest,tempo,z}=this,id=lage?.kurven&&lage.t<(lage.kurven.n-2)/lage.kurven.rate-lage.kurven.vor?lage.id:0
  if(id)L.lies(lage.kurven,lage.t,z);else z.fill(0)
  if(id!==this.id){for(let k=0;k<N;k++){rest[k]=w[k]-z[k];tempo[k]=0}this.id=id;this.art=id?lage.kurven.art:''}
  else{const schnell=id?19:13,E=Math.exp(-schnell*dt);for(let k=0;k<N;k++){const c=this.c[k]||schnell,e=this.c[k]?Math.exp(-c*dt):E,d=rest[k],q=tempo[k]+c*d;rest[k]=(d+q*dt)*e;tempo[k]=(tempo[k]-c*q*dt)*e}}
  const frei=1-weich(z[IX.druck]/.8) // ein Lippenschluss bleibt auch im Übergang ein Lippenschluss
  for(let k=0;k<N;k++)w[k]=z[k]+rest[k]
  if(id)for(const k of ['spalt','traegSpalt'])w[IX[k]]=Math.max(0,z[IX[k]]+rest[IX[k]]*frei);else w[IX.spalt]=Math.max(0,w[IX.spalt])
  return w
 }
}
// ---- Rechnen im Hintergrund, damit beim Sprechen kein Bild ausfällt
let arbeiter=null,nummer=0;const wartet=new Map()
function rechne(a){
 const pcm=a.pcm
 try{
  if(typeof Worker!=='undefined'&&!arbeiter){
   arbeiter=new Worker(URL.createObjectURL(new Blob(['const L=('+lauteModul+')();onmessage=e=>{const {n,a}=e.data;try{const x=L.rechne(a);postMessage({n,x},[x.k.buffer])}catch(f){postMessage({n,f:String(f)})}}'],{type:'text/javascript'})))
   arbeiter.onmessage=({data:{n,x,f}})=>{const w=wartet.get(n);wartet.delete(n);if(f)w?.nein(Error(f));else w?.ja(x)}
   arbeiter.onerror=()=>{for(const w of wartet.values())w.nein(Error('Hintergrund-Thread'));wartet.clear();arbeiter=false}
  }
  if(arbeiter){const n=++nummer;return new Promise((ja,nein)=>{wartet.set(n,{ja,nein});arbeiter.postMessage({n,a},pcm?[pcm.buffer]:[])})}
 }catch{arbeiter=false}
 return new Promise(ja=>ja(L.rechne(a)))
}
// ---- Leben zwischen den Sätzen: der Kopf schwebt kaum merklich, ab und zu huscht eine kleine Regung übers Gesicht
class Leben{
 constructor(zufall=Math.random){this.r=zufall;this.t=0;this.p=Array.from({length:9},()=>zufall()*6.283);this.g=1;this.art='';this.start=-9;this.d=1;this.seite=1;this.naechste=4+5*zufall();this.nick=2;this.nickT=-9;this.halt=[new Feder(1.7),new Feder(1.5)];this.haltZiel=[0,0];this.haltAb=6+8*zufall()}
 welle(i){const {t,p}=this;return .5*Math.sin(.31*t+p[i])+.3*Math.sin(.73*t+p[i+1])+.2*Math.sin(1.37*t+p[i+2])}
 bild(dt,{redet=false,hoert=0,ruhig=false,frei=true,mikro=1}={}){
  this.t+=dt;this.g+=((ruhig?0:redet?.55:1)-this.g)*(1-Math.exp(-dt*2));const t=this.t,g=this.g
  const o={drehen:.015*g*this.welle(0),nicken:.0085*g*this.welle(3),neigen:.011*g*this.welle(6),brauen:0,laecheln:0,druck:0,schief:0,hals:0};if(ruhig)return o
  // Niemand sitzt starr: ab und zu nimmt sie eine etwas andere Haltung ein und bleibt eine Weile darin
  if(t>=this.haltAb){this.haltAb=t+11+20*this.r();const s=this.haltZiel[0]>0?-1:1;this.haltZiel=[s*(.006+.012*this.r()),-s*(.004+.012*this.r())*(this.r()<.7?1:-1)]}
  o.drehen+=mikro*this.halt[0].zu(this.haltZiel[0],dt);o.neigen+=mikro*this.halt[1].zu(this.haltZiel[1],dt)
  // Regungen nur in Ruhe
  if(!redet&&frei&&mikro>0&&hoert<.3&&t>=this.naechste){const a=this.r();this.art=a<.4?'laecheln':a<.62?'brauen':a<.76?'lippen':a<.88?'schlucken':'neigen';this.d=this.art==='laecheln'?2+1.6*this.r():this.art==='neigen'?1.8+1.4*this.r():.75+.5*this.r();this.start=t;this.seite=this.r()<.5?-1:1;this.naechste=t+this.d+6+9*this.r()}
  this.platz=(this.platz??1)+((redet||!frei?0:1)-(this.platz??1))*(1-Math.exp(-dt*5)) // beginnt sie zu sprechen oder kommt ein Gefühl, klingt die Regung aus
  const u=t-this.start,h=u<0||u>this.d?0:weich(u/Math.min(.62,this.d*.42))*weich((this.d-u)/Math.min(1.1,this.d*.5))*this.platz
  if(h)if(this.art==='laecheln'){o.laecheln=.42*h;o.schief=.35*h}else if(this.art==='brauen')o.brauen=.34*h;else if(this.art==='lippen')o.druck=.55*h;else if(this.art==='schlucken'){o.druck=.4*h;o.hals=.9*h*h}else{o.neigen+=.026*this.seite*h;o.brauen=.1*h}
  for(const k of ['laecheln','brauen','druck','schief','hals'])o[k]*=mikro
  // Zuhören: Kopf leicht schräg, hin und wieder ein bestätigendes Nicken
  if(hoert>.05){o.neigen+=.03*hoert;o.brauen+=.05*hoert;if(hoert>.6&&(this.nick-=dt)<=0){this.nick=2.6+3*this.r();this.nickT=t}}
  const q=t-this.nickT;if(q<.75)o.nicken+=.021*Math.sin(Math.min(1,q/.75)*Math.PI)**2*Math.max(.4,hoert)
  return o
 }
}
// ---- Grundspannung: Kein Muskel steht je ganz still. Alles kaum einzeln zu sehen, zusammen wirkt das Gesicht wach
class Tonus{
 constructor(zufall=Math.random){this.r=zufall;this.t=0;this.p=Array.from({length:36},()=>zufall()*6.283);this.lippe=new Feder(6);this.auge=[new Feder(70),new Feder(70)];this.ziel=[0,0];this.ab=.6;this.schlag=new Feder(13);this.an=0}
 n(i,f,t=this.t){const {p}=this;return .5*Math.sin(f*.83*t+p[3*i])+.32*Math.sin(f*1.91*t+p[3*i+1])+.18*Math.sin(f*3.67*t+p[3*i+2])}
 bild(dt,{redet=false,betont=0,mikro=1,ruhig=false}={}){
  this.t+=dt;this.rede=(this.rede||0)+((redet?1:0)-(this.rede||0))*(1-Math.exp(-dt*2.2));this.an+=((ruhig?0:mikro)-this.an)*(1-Math.exp(-dt*2.5));const a=this.an,s=this.schlag.zu(redet?zu01(3.2*betont):0,dt)
  if(this.t>=this.ab){this.ab=this.t+.45+1.5*this.r()*this.r()+.2;const g=redet?.34:.2;this.ziel=[g*(2*this.r()-1),.6*g*(2*this.r()-1)]} // kleine Blicksprünge: Niemand starrt auf einen Punkt
  // Der Kopf ist nie in Ruhe: mehrere langsame Schwingungen übereinander, deren Stärke selbst schwankt. Beim Reden lebhafter
  const k=a*(.45+.55*this.rede),wach=.65+.35*this.n(7,.45),kt=this.kt=(this.kt||0)+dt*(.6+.4*this.rede),dreh=this.n(8,1.5,kt),nick=this.n(9,2.1,kt),neig=this.n(10,1.3,kt)
  return {drehen:k*wach*.019*dreh,nicken:k*wach*.012*(nick+.35*dreh*dreh),neigen:k*wach*(.011*neig+.006*dreh),schulter:k*.22*this.n(11,1.1,kt),laecheln:a*(.11+.055*this.n(0,.9)),wangen:a*(.1+.06*this.n(1,.8)+.03*s),brauen:a*(.07*this.n(2,1.1)+.12*s),schief:a*.075*this.n(3,.7),weit:a*(.13*this.n(4,1.3)+.08*s),zorn:a*.1*Math.max(0,this.n(5,.8)-.45),kinn:a*.1*Math.max(0,this.n(6,1)),blickX:a*this.auge[0].zu(this.ziel[0],dt),blickY:a*this.auge[1].zu(this.ziel[1],dt)}
 }
}
// ---- Alles zusammen
const stauche=(x,m)=>x>0?m*(1-Math.exp(-x/m)):x
function gesicht(zufall=Math.random){
 const G={sprache:new Sprache(),w:new Float32Array(N),lid:new Lid(zufall),atem:new Atem(zufall),leben:new Leben(zufall),tonus:new Tonus(zufall),blick:new Blick(),k:0,uniform:new Float32Array(32),spricht:0}
 const NICHTS={laecheln:0,wangen:0,brauen:0,innen:0,zorn:0,schief:0,weit:0,blickX:0,blickY:0,drehen:0,nicken:0,neigen:0,sinken:0,nacken:0,seufzer:0,offen:0,pressen:0,winkel:0,aktion:'idle'};G.gefuehl=NICHTS;G.ausdruck=new Float32Array(16)
 const f=n=>new Feder(n),F={laecheln:f(7),brauen:f(9),ernst:f(6),hals:f(24),rippe:f(15.5),ruecken:f(10.7),malar:f(12),orbital:f(9),mental:f(16),dreh:f(13),nick:f(15),neig:f(11),wach:f(6)}
 /** stimmung: {laecheln,brauen,ernst,schlaf} aus dem Dashboard, Werte 0 bis 1 */
 /** ausdruck: Funktion (dt,{spricht,zu}) aus gefuehl.js, liefert die Gewichte des Gefühls. regler: {blinzeln,atem,mikro,kopf} */
 G.bild=(dt,lage,stimmung,{still=false,ruhig=still,ausdruck=null,regler=null}={})=>{
  dt=Math.min(.1,Math.max(0,dt));const roh=G.sprache.bild(lage,dt),w=G.w,s=stimmung,v=k=>w[IX[k]]
  // Die Lautkurven sind deutlich gesprochen. Im Gespräch bewegt sich ein Mund kleiner: große Ausschläge werden gestaucht, kleine und jeder Lippenschluss bleiben
  w.set(roh);for(const k of ['spalt','traegSpalt'])w[IX[k]]=stauche(roh[IX[k]],24);for(const k of ['kiefer','kieferMasse','kieferWange'])w[IX[k]]=.92*stauche(roh[IX[k]],1.05);for(const k of ['rund','rundWeich','rundOben','rundUnten'])w[IX[k]]*=.76;for(const k of ['breit','breitWeich'])w[IX[k]]*=.6
  const redet=!!lage?.kurven&&lage.t>-.1&&lage.t<lage.kurven.dauer+.05;G.spricht+=((redet?1:0)-G.spricht)*(1-Math.exp(-dt*7))
  const eng=redet?Math.max(zu01(1.15*v('druck')),zu01(v('fv')),zu01(1.1*v('rund'))):0,zu=redet?Math.max(eng,zu01(v('spalt')/16)):0,V=G.gefuehl=(s.schlaf<.5||s.schlaf==null)&&ausdruck?.(dt,{spricht:redet,zu,eng})||NICHTS,E=ausdruck?1:0 // E: Gefühle steuern das Gesicht, alles Übrige hält sich zurück
  G.lid.haeufig=regler?.blinzeln||1;G.lid.schwer=.55*Math.min(1,2*V.innen) // bei Mitgefühl sind die Lider schwerer
  const lb=G.leben.bild(dt,{redet,hoert:E?0:s.zuhoeren||0,ruhig:ruhig||s.schlaf>.5,frei:V.aktion==='idle',mikro:regler?.mikro??1}),grenze=(x,m)=>m*Math.tanh(x/m)
  // Mit Gefühlssteuerung läuft alles Lächeln über dieselben Muskeln. Kummer und Ärger nehmen der freundlichen Grundspannung den Platz
  const T=G.tonus.bild(dt,{redet,betont:v('betont'),mikro:E*(regler?.mikro??1)*(s.schlaf>.5?0:1),ruhig}),froh=E*Math.max(0,1-2.2*V.innen-1.6*V.zorn-1.4*V.winkel),mund=1-.4*G.tonus.lippe.zu(eng,dt)
  const rund=zu01(v('rund')),kraftW=v('kraft'),grins=E?0:v('grinsen')+lb.schief
  const laecheln=F.laecheln.zu(s.laecheln*(1-.45*G.spricht),dt)*(1-.55*rund)+(E?.08:.62)*v('waerme')*(1-.5*rund)*(1-Math.min(1,2*V.innen))+(E?0:1)*lb.laecheln-.1*v('loesen')
  const brauen=F.brauen.zu(s.brauen,dt)+v('brauen')+lb.brauen+.05*Math.max(0,v('hoehe'))+.05*v('vorbereiten'),ernst=F.ernst.zu(s.ernst,dt)+v('ernst')
  const ein=G.atem.bild(dt,redet)*.8*(regler?.atem??1)+v('atem')+(1-G.spricht)*V.seufzer,hals=F.hals.zu(ein+lb.hals,dt),rippe=F.rippe.zu(ein,dt),ruecken=F.ruecken.zu(ein,dt)
  const druck=zu01(v('druck')+lb.druck+.8*V.pressen),malar=F.malar.zu(.75*laecheln+.45*grins+.18*Math.max(0,v('breit')),dt),orbital=F.orbital.zu(malar,dt),wange=.38*laecheln+.5*malar+.74*v('wange')
  const unten=(.61*v('kiefer')+.39*v('kieferMasse'))*(1-.2*druck)
  G.pose={drehen:grenze(1.45*F.dreh.zu(v('drehen'),dt)+lb.drehen+T.drehen+1.5*V.drehen,E?.125:.11),nicken:grenze(1.6*F.nick.zu(v('nicken'),dt)+lb.nicken+1.15*V.nicken+(E?.25*v('nicken')-.008*G.tonus.schlag.x:0)+T.nicken,E?.1:.078),sinken:1.9*V.sinken,neigen:grenze((E?1.7:1.2)*F.neig.zu(v('neigen'),dt)+lb.neigen+T.neigen+V.neigen,E?.09:.075)}
  G.wort={blickX:v('blickX')*(1-.7*Math.min(1,V.innen)),blickY:v('blickY'),fuehltX:.61*V.blickX+T.blickX,fuehltY:.61*V.blickY+T.blickY}
  G.k=Math.max(G.lid.bild(dt,{pause:!redet||v('laut')<.06,spricht:redet,sprung:G.blick.sprungJetzt,still}),s.schlaf||0)
  if(G.k<1)G.k=1-(1-G.k)*(1-.19*Math.max(0,-V.weit)-.05*V.innen) // schmale Augen: das Oberlid sinkt ein wenig, ein Lidschlag geht darüber hinweg
  const warm=froh*(.3*v('waerme')*(1-.5*rund)+.62*lb.laecheln),L0=Math.min(1.25,V.laecheln+mund*(warm+froh*T.laecheln*(1-Math.min(1,V.laecheln)))),W0=Math.min(1.25,V.wangen+warm+froh*T.wangen*(1-Math.min(1,V.wangen))),weit=V.weit+T.weit
  // Beim Lidschlag arbeitet das ganze Auge mit: Die Braue sinkt einen Hauch, das Unterlid kommt entgegen (im Shader)
  G.ausdruck.set([L0,V.brauen+T.brauen+.12*froh-.13*E*G.k,V.innen+.16*froh,W0,Math.max(0,weit),V.zorn+T.zorn,V.schief+T.schief,V.winkel,Math.max(0,-weit),V.nacken+T.schulter,V.offen,E])
  const auf=10*V.offen*(1-weich(1.6*G.spricht))*(1-zu01(1.4*v('druck'))) // nur in Sprechpausen, ein Lippenschluss bleibt dicht
  G.uniform.set([v('kiefer')+.022*auf,v('rundWeich'),v('breitWeich'),druck, (v('spalt')+auf)/14,kraftW,v('reibung'),v('fv'), laecheln,brauen,ernst,wange, malar,orbital,v('kinn')+T.kinn,.85*v('atem')+.23*v('kiefer')+.18*wange,
   unten,v('kieferWange'),Math.max(-.45,Math.min(.45,v('kieferMasse')-v('kiefer'))),.26*druck+.29*v('kinn')+.13*v('rundWeich')+.085*v('breitWeich'), grins,v('frage'),v('zuhoeren')+.25*s.zuhoeren,v('loesen'), v('vorbereiten'),v('waerme'),hals,rippe, ruecken,.56*ein,v('wange'),v('neigung')])
  const m=G.mund||={};m.spalt=v('spalt')+auf;m.rund=rund;m.breit=Math.min(1.25,v('breit')+.55*L0*(1-rund)*(1-.45*G.spricht));m.fv=v('fv');m.spitze=v('spitze');m.ruecken=v('ruecken');m.vorschub=v('vorschub');m.druck=druck;m.kiefer=v('kiefer');m.zahn=Math.max(v('zahn')*(1-.2*zu01(2*V.offen)),zu01(1.6*V.laecheln)*zu01(3*V.offen));m.rundWeich=v('rundWeich');m.breitWeich=v('breitWeich');m.traeg=v('traegSpalt')+auf;m.oben=v('rundOben');m.unten=v('rundUnten');m.kontakt=v('kontakt');m.laecheln=laecheln+.75*L0;m.grinsen=grins;m.neigung=v('neigung');m.unten2=unten
  return G
 }
 return G
}

// ================================================================= Zeichnen
// Punkte wie in der Vorlage: Mund bei (0,0), 1 Punkt = 1,25 Bildpunkte des Porträts, z zeigt zum Betrachter.
const MASS=1.25,MUNDX=539.2
const GL_TEX=`uniform sampler2D sheet,sheet2;uniform float wandel;uniform vec4 centers,centersB;uniform vec4 anim;
 float gW;vec2 gA,gB;float sq(float k){return k*k;}
 void welle(vec2 uv){float t=anim.x;vec2 weg=(uv-vec2(.53,.74))*vec2(1.,1.5);float dn=clamp(length(weg)/1.18+.035*sin(weg.x*21.+weg.y*13.)+.02*sin(weg.y*37.-weg.x*11.+t*2.),0.,1.);
  gW=wandel<=0.?0.:wandel>=1.?1.:smoothstep(0.,1.,(wandel*1.55-dn)/.55);vec4 cM=mix(centers,centersB,gW);
  gA=(centers.xy+centers.zw-cM.xy-cM.zw)*.5/vec2(1024.,1536.);gB=(centersB.xy+centersB.zw-cM.xy-cM.zw)*.5/vec2(1024.,1536.);}
 vec3 tex(vec2 p){vec2 r=vec2(.001),s=vec2(.999);if(gW<=.002)return texture2D(sheet,clamp(p+gA,r,s)).rgb;if(gW>=.998)return texture2D(sheet2,clamp(p+gB,r,s)).rgb;return mix(texture2D(sheet,clamp(p+gA,r,s)).rgb,texture2D(sheet2,clamp(p+gB,r,s)).rgb,gW);}`
const MUND_V=`precision highp float;attribute vec4 q;
 uniform vec4 m0,m1,m2,m3,m4;uniform vec2 kopf; // m0 Spalt,Rund,Breit,F/W · m1 Spitze,Rücken,Vorschub,Druck · m2 Kiefer,Zahn,RundWeich,BreitWeich · m3 Spalt träge,Rund oben,Rund unten,Kontakt · m4 Lächeln,Schiefes Lächeln,Neigung
 varying vec4 a;varying vec4 b;varying vec2 c;
 float sq(float x){return x*x;}float bell(float x,float y){return exp(-x*x-y*y);}float ease(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}
 float gap,rund,fv,seal,jaw,protrude,stretch,raised,reveal,strain,contact,bias;
 float weit; // weit offener, ungerundeter Mund: die Öffnung wird unten rund statt spitz
 float arch(float x){float r=x/(48.-14.*protrude-1.5*weit);return pow(max(0.,1.-pow(abs(r)+1e-5,2.+.55*protrude+.42*weit)),1.15-.29*protrude-.2*weit)*(1.-(.078-.056*protrude)*exp(-sq(x/8.))+.035*bias*r);}
 float spaltEnde(float x){return ease(gap*arch(x)/2.2);} // wird der Spalt zum Winkel hin haarfein, schließt er sich ganz
 float raise(float x){return (((.262+.12*protrude)*gap+raised*reveal)*spaltEnde(x)+2.5*fv)*arch(x);}
 float hoehe,licht,restY,unter;
 float kinnzug(float x,float y){float ax=abs(x);return 14.5*unter*ease((y+24.*ease((ax-54.)/58.))/43.);}
 vec3 strip(float u,float h,float low){
  float x=u*89.,s=low>.5?1.:-1.,base=-2.9*sq(x/55.)+.23*cos(.17*x),ar=arch(x),y=base+s*54.*h,skin=bell(x/77.,(y-base)/32.);
  float bend=(low>.5?gap*ar*spaltEnde(x):0.)-raise(x);if(low>.5)bend-=.7*fv*ar;if(low>.5)bend+=gap*.68*(arch(x*.72)-ar)*protrude*ease(h/.35);
  float roll=(.76*seal+1.62*contact+(low>.5?2.4*fv:0.))*exp(-sq(x/34.))*exp(-sq((h-.18)/.19)),fall=ease(1.-h)*(1.-(low>.5?.14:.09)*ease(h/.42));
  if(low>.5){float e=ease((h-.38)/.62);fall=(1.-.12*ease(h/.42))*(1.-e);}
  float yy=y+(bend-.45*stretch*ar+.54*protrude*sq(x/37.)*ar)*fall-s*roll*ease(h/.14);if(low>.5){yy+=kinnzug(x,y)*ease((h-.38)/.62);yy-=kinnzug(x,yy)*ease((87.-abs(x))/27.);} // das Kinn zieht die Haut schon mit, die Lippe behält ihre Dicke
  float cushion=bell(x/41.,(h-.207)/.17)*ease(h/.154),purse=(low>.5?m3.z:m3.y)-rund;
  yy-=s*cushion*(1.22*strain+.62*contact);
  yy+=.57*contact*ar*fall-.82*m4.y*bell((x+44.)/16.,h/.26)*(1.-protrude)+.43*strain*ar*fall;
  yy-=1.46*m4.x*bell((abs(x)-48.)/21.,h/.35)*(1.+.18*bias*x/52.);
  float xx=x*(1.+(.05*stretch-.105*protrude-.035*weit)*skin*(1.+.37*sq(x/55.))*ease((87.-abs(x))/27.))+bias*.95*ar*fall*jaw-.096*x*cushion*purse;
  float bulge=sin(min(1.,h/.36)*3.14159),z=skin*(4.4*bulge+rund*8.6+1.1-1.7*seal)-.0016*x*x+cushion*(3.25*purse+1.24*contact-.87*strain);
  float across=1.-ease((abs(x)-12.)/42.),near=1.-ease((h-(low>.5?.377:.29))/(low>.5?.25:.24)),soft=(low>.5?.055:.065)*across*near*(1.-.18*contact-.12*protrude);
  yy+=s*54.*h*soft;float crown=sin(3.14159*min(1.,h/(low>.5?.424:.34)));z+=soft*10.*crown;
  float l=1.-.29*ar*reveal*exp(-h*16.)+bulge*(low>.5?.035:-.029)-.097*ar*exp(-sq((h-.46)/.105))*jaw;
  l+=.048*protrude*bulge*ar-.052*seal*exp(-h*8.)*ar+.031*kopf.x*x*skin+.041*cushion*contact-.039*cushion*strain-.062*contact*exp(-h*15.)*ar+soft*crown*(low>.5?.16:.06);
  if(low>.5)l+=.031*bell((x+7.+72.*kopf.x-9.*protrude)/12.,(h-.197-.019*strain)/.056)-.025*jaw*bell(x/33.,(h-.42)/.07)+.068*reveal*bell((x-5.+17.*protrude)/14.,(h-.197)/.068);
  l+=.34*protrude*bell((abs(x)-57.)/9.,(y-base+1.)/9.);
  licht=l;restY=y;hoehe=h;return vec3(xx,yy,z);}
 void main(){
  unter=m4.w;gap=m0.x;rund=m0.y;fv=m0.w;seal=m1.w;jaw=m2.x;bias=m4.z;contact=m3.w;float wide=m0.z,tip=m1.x,body=m1.y,adv=m1.z,zahn=m2.y;
  strain=clamp((gap-m3.x)/8.,-1.,1.);gap=max(0.,gap+.19*(m3.x-gap)*ease(gap/4.5));
  protrude=.7*rund+.3*m2.z;stretch=.65*wide+.35*m2.w;raised=.85*stretch+1.9*fv+.52*m4.x+3.1*max(0.,m4.x-.3)-.51*(1.-zahn);reveal=ease(gap/5.6);weit=ease((gap-5.)/13.)*(1.-protrude);
  float art=q.z,u=q.x,v=q.y;vec3 p;a=vec4(0.);b=vec4(0.);c=vec2(0.);
  if(art<.5){ // Zunge
   float x=u*(37.-12.*v);p=vec3(x,6.9+3.1*jaw-4.1*body+7.*u*u-3.2*sin(3.14*v)-tip*8.3*v*v+3.5*pow(v,7.),-58.+v*(36.+adv*6.));
   float l=(.25+.6*v)*(1.-.67*u*u)*(.86+.34*ease(gap/9.))*(1.-.24*exp(-sq(x/3.)))*(.88-.3*rund),moist=bell((x+4.-kopf.x*31.+2.*adv)/10.,(v-.7-.08*tip)/.085)*reveal,neck=(1.-.32*ease((v-.81)/.19))*(.82+.18*ease((p.y-1.)/4.));
   a=vec4(vec3(129.,52.,61.)*l*neck+vec3(7.,6.,7.)*moist+vec3(5.,1.,4.),0.);
  }else if(art<1.5){ // Zähne: q.w = Reihe*6 + Seite*3 + Nummer
   float lower=step(5.5,q.w),r=q.w-6.*lower,side=r>2.5?1.:-1.,n=r>2.5?r-3.:r,w0=n<.5?0.:n<1.5?13.8:25.3,w1=n<.5?13.8:n<1.5?25.3:36.4;
   float x=side*(w0+(w1-w0)*(u+1.)*.5),edge=1.65-.0015*x*x-.47*n-.81*pow(u,6.)-.16*side+.18*u*side,y=lower>.5?4.25+8.1*jaw+.002*x*x+12.*v:edge-14.*v;
   p=vec3(x,y,-10.-.01*x*x-1.6*u*u-2.6*exp(-v*18.)-lower*3.1);
   float froh=clamp(1.4*(m4.x-.3),0.,1.)*reveal,occ=ease((y+raise(x)+2.5+2.2*froh)/(6.4-1.8*froh))*(.65+.35*zahn),ill=occ*(1.-.86*sq(x/37.)*(1.12-.12*sq(x/37.)))*(1.-.9*protrude),gl=exp(-sq((u+.22*side+kopf.x*6.)/.28)-sq((v-.18)/.12));
   float l=(.14+.86*ill)*(.95-.25*pow(u,6.)+.12*gl)*(.8+.3*ease(gap/7.)+.24*fv)*(lower>.5?.36:1.),tr=exp(-v*15.);l*=(1.-.025*n+.012*side)*(1.-.12*tr);float sp=gl*ill*reveal*6.;
   a=vec4(206.*l+8.+sp,193.*l+3.+sp,188.*l+5.+sp+tr*l*6.,1.);
  }else if(art<3.5){ // Lippen als zwei Bänder, danach ihre nach innen rollende Kante
   p=strip(u,art<2.5?v:0.,q.w);float ar=arch(u*89.);a=vec4(licht,u*89.,restY,art<2.5?2.:3.);b=vec4(hoehe,q.w,0.,0.);
   if(art>2.5){float d=v,w=ar*reveal*min(gap*.16,q.w>.5?1.76:1.04);p.y-=(q.w>.5?1.:-1.)*w*sin(d*1.5708);p.z-=ar*(1.9*d+4.4*d*d)*reveal+.35;b.zw=vec2(d*ease(w/.13),(q.w>.5?6.5:2.)*bell((d-.26)/.18,(u+.09)/.24)*reveal);}
  }else{p=vec3(u*90.,v*55.,-95.);a=vec4(0.,0.,0.,4.);b.z=ease(gap/14.);c=p.xy;gl_Position=vec4(u,v,.999,1.);return;}
  float persp=850./(850.-p.z);c=p.xy;
  gl_Position=vec4((p.x+p.z*kopf.x)*persp/90.,(p.y+p.z*kopf.y)*persp/55.,-(p.z+35.)/66.,1.);}`
const MUND_F=`precision highp float;varying vec4 a;varying vec4 b;varying vec2 c;uniform vec4 lippen;uniform vec2 ton;uniform float rot;uniform vec4 m0;uniform vec2 kopf;${GL_TEX}
 float bell(float x,float y){return exp(-x*x-y*y);}float ease(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}
 vec3 lippenfarbe(float x,float y,float h,float low,float l,vec2 mitte){
  vec2 p=(mitte+vec2(x,y)*${MASS})/vec2(1024.,1536.),s=vec2(1./1024.,1./1536.);vec3 k=tex(p),w=.25*(tex(p+vec2(s.x,0.))+tex(p-vec2(s.x,0.))+tex(p+vec2(0.,s.y))+tex(p-vec2(0.,s.y)));
  // Der dunkle Strich im Mundwinkel gehört zum geschlossenen Mund. Zieht er sich zusammen, glättet sich dort die Haut
  float falte=ease((abs(x)-43.)/9.)*ease((76.-abs(x))/12.)*exp(-sq(h*54./6.5))*clamp(.95*m0.y+.4*ease(m0.x/12.),0.,.9);if(falte>.01)k=mix(k,.5*(tex(p+s*vec2(0.,15.))+tex(p-s*vec2(0.,15.))),falte);
  k=(k+clamp((k-w)*.37,vec3(-.052),vec3(.052))*(1.-falte))*255.*mix(l,1.,falte);
  float r=abs(x)/55.,taper=max(0.,1.-pow(r+1e-5,2.52)),grenze=low>.5?24.7*taper:15.2*taper+2.15*exp(-sq((abs(x)-12.)/7.)),maske=ease((grenze+3.45-54.*h)/7.6)*ease((55.-abs(x))/11.);
  float warm=mix(ton.x,ton.y,gW),t=rot*maske*ease((k.r-25.)/83.)*(1.-.84*ease((k.g-93.)/79.));
  return k+t*vec3(38.-20.*warm,-12.-3.*warm,-21.+24.*warm);}
 // Lippen als runde Polster. n: 0 an der Mundlinie, 1 am Lippenrand. Der gemalte Glanz des Bildes wird gedämpft, der neue wandert mit Kopf und Öffnung
 vec3 lippentiefe(vec3 k,float x,float h,float low,vec2 mitte,float y){
  float r=abs(x)/55.,taper=max(0.,1.-pow(r+1e-5,2.52)),rand=low>.5?24.7*taper:15.2*taper+2.15*exp(-sq((abs(x)-12.)/7.)),n=54.*h/max(rand,2.),maske=ease((rand+1.5-54.*h)/5.5)*ease((54.-abs(x))/9.);if(maske<.004)return k;
  float auf=ease(m0.x/12.),L=dot(k,vec3(.3,.5,.2));
  vec2 p=(mitte+vec2(x,y)*${MASS})/vec2(1024.,1536.),s=vec2(7./1024.,4./1536.);float um=255.*.25*dot(tex(p+vec2(s.x,0.))+tex(p-vec2(s.x,0.))+tex(p+vec2(0.,s.y))+tex(p-vec2(0.,s.y)),vec3(.3,.5,.2));
  k*=1.-maske*.62*clamp((L-um)/(L+30.),0.,.4);
  k=mix(k,dot(k,vec3(.3,.5,.2))*vec3(1.18,.94,.97),.15*maske);                                 // weniger knallig
  float fl=x+2.2*n*x/(9.+abs(x)),falten=.5*sin(fl*1.72+.9*sin(fl*.47))+.3*sin(fl*2.9+1.7)+.2*sin(fl*.83+.6);falten*=ease(n/.25)*ease((1.12-n)/.35)*(1.-.45*clamp(m0.z,0.,1.));
  float d=low>.5?.105*exp(-sq((n-.36)/.27))-.25*ease((n-.55)/.6)-.13*exp(-n*8.)+.035*exp(-sq((abs(x)-13.)/10.))*exp(-sq((n-.4)/.3))
               :-.05-.12*exp(-n*5.)+.10*ease((n-.35)/.6)+.045*exp(-sq(x/8.))*exp(-sq((n-.45)/.35));
  d-=.27*pow(r,2.4)+.032*falten*-1.+.05*auf*exp(-n*4.);
  float cx=-5.-120.*kopf.x,cn=(low>.5?.37:.66)+2.2*kopf.y+(low>.5?.1:-.06)*auf,br=low>.5?17.:10.;
  float glanz=exp(-sq((x-cx)/br)-sq((n-cn)/(low>.5?.15:.13)))*(.62+.55*falten)*(low>.5?1.:.42),punkt=low>.5?exp(-sq((x-cx-4.)/4.6)-sq((n-cn+.03)/.075)):0.;
  return k*(1.+maske*d)+maske*max(0.,glanz)*vec3(40.,33.,36.)+maske*punkt*vec3(34.,31.,33.);}
 void main(){
  vec2 mitte0=mix(lippen.xy,lippen.zw,smoothstep(.2,.8,wandel));welle((mitte0+c*${MASS})/vec2(1024.,1536.));vec2 mitte=mix(lippen.xy,lippen.zw,gW);
  vec3 haut=tex((mitte+vec2(0.,58.)*${MASS})/vec2(1024.,1536.));haut/=dot(haut,vec3(.3,.5,.2))+.05;haut=mix(vec3(1.),clamp(haut,vec3(.6),vec3(1.5)),.42);
  vec3 k;float z;
  if(a.w<.5){k=a.rgb*mix(vec3(1.),haut,.5);z=.25;}
  else if(a.w<1.5){k=a.rgb*haut;z=.35;}
  else if(a.w<2.5){k=lippentiefe(lippenfarbe(a.y,a.z,b.x,b.y,a.x,mitte),a.y,b.x,b.y,mitte,a.z);z=1.;}
  else if(a.w<3.5){float low=b.y,d=b.z;k=lippentiefe(lippenfarbe(a.y,a.z,0.,low,a.x,mitte),a.y,0.,low,mitte,a.z);vec3 hue=low>.5?vec3(65.,21.,33.):vec3(50.,14.,25.);k=k*(1.-d)+d*hue*(1.-.43*d)+b.w;z=.8;}
  else{float s=bell(c.x/34.,(c.y-9.)/7.)*b.z;k=vec3(15.,5.,10.)+vec3(38.,12.,16.)*s;z=0.;}
  // Tiefe im Alphakanal: daraus entsteht beim Einsetzen der Kontaktschatten
  gl_FragColor=vec4(k/255.,z<.1?0.:z>.7?1.:clamp((35.-(gl_FragCoord.z*2.-1.)*66.-0.)/1000.+z,.1,.6));}`
function mundGitter(){
 const v=[],f=[];const netz=(nx,ny,art,w)=>{const s=v.length/4;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){v.push(2*i/nx-1,j/ny,art,w);if(i<nx&&j<ny){const k=s+j*(nx+1)+i;f.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1)}}}
 const s=v.length/4;v.push(-1,-1,4,0,1,-1,4,0,-1,1,4,0,1,1,4,0);f.push(s,s+1,s+2,s+1,s+3,s+2)
 netz(40,24,0,0);for(let w=0;w<12;w++)netz(14,14,1,w);for(const w of [0,1]){netz(120,46,2,w);netz(120,7,3,w)}
 return {v:new Float32Array(v),f:new Uint16Array(f)}
}
/** Zeichnet den Mund in eine eigene Textur. Rückgabe: male(uniforms) und die Textur. */
function mundGL(gl){
 const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,MUND_V],[gl.FRAGMENT_SHADER,MUND_F]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error('Mund: '+gl.getShaderInfoLog(h));gl.attachShader(p,h)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Mund: '+gl.getProgramInfoLog(p))
 const {v,f}=mundGitter(),vb=gl.createBuffer(),ib=gl.createBuffer(),q=gl.getAttribLocation(p,'q'),u=Object.fromEntries(['m0','m1','m2','m3','m4','kopf','lippen','ton','rot','sheet','sheet2','wandel','centers','centersB','anim'].map(n=>[n,gl.getUniformLocation(p,n)]))
 gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,f,gl.STATIC_DRAW)
 const tx=gl.createTexture(),fb=gl.createFramebuffer(),rb=gl.createRenderbuffer();let B=0,H=0
 function groesse(s){const b=180*s,h=110*s;if(b===B)return;B=b;H=h;gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,B,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  for(const [k,w] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,w)
  gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,B,H);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tx,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb)
  const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(!ok)throw Error('Mund: Zeichenfläche')}
 function male({mund:m,kopf,lippen,ton,rot,wandel,centers,centersB,t,mass}){
  groesse(mass);gl.useProgram(p);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,B,H);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.enableVertexAttribArray(q);gl.vertexAttribPointer(q,4,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib)
  gl.uniform4f(u.m0,m.spalt,m.rund,m.breit,m.fv);gl.uniform4f(u.m1,m.spitze,m.ruecken,m.vorschub,m.druck);gl.uniform4f(u.m2,m.kiefer,m.zahn,m.rundWeich,m.breitWeich);gl.uniform4f(u.m3,m.traeg,m.oben,m.unten,m.kontakt);gl.uniform4f(u.m4,m.laecheln,m.grinsen,m.neigung,m.unten2||0)
  gl.uniform2f(u.kopf,kopf[0],kopf[1]);gl.uniform4fv(u.lippen,lippen);gl.uniform2f(u.ton,ton[0],ton[1]);gl.uniform1f(u.rot,rot);gl.uniform1i(u.sheet,0);gl.uniform1i(u.sheet2,1);gl.uniform1f(u.wandel,wandel);gl.uniform4fv(u.centers,centers);gl.uniform4fv(u.centersB,centersB);gl.uniform4f(u.anim,t,0,0,0)
  gl.drawElements(gl.TRIANGLES,f.length,gl.UNSIGNED_SHORT,0);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tx)
 }
 return {male,dreiecke:f.length/3}
}
// Bausteine für den Porträt-Shader in index.html
const KOPF_V=`uniform vec4 g0,g1,g2,g3,g4,g5,g6,g7;uniform vec4 blickNeu;uniform vec4 poseNeu;uniform vec4 mundMitte;uniform vec4 a0,a1,a2;varying float lichtNeu; // blickNeu: x,y Augen, z Lid, w an · poseNeu: Drehen, Nicken, Neigen, Mundabstand
 float gE(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}float gB(float x,float y){return exp(-x*x-y*y);}
 // Relief: wie weit sich die Haut hebt oder senkt. Daraus entstehen Licht, Schatten und die Verschiebung bei gedrehtem Kopf
 float rO,rR,rS,rW,rD,rK,rB;
 float relief(float x,float y){float ax=abs(x),q=y-92.,fx=ax-(31.+.6*q+.0035*q*q),fy=gE((y-84.)/24.)*gE((160.-y)/24.);
  float h=8.*rR*gB(x/47.,(y-146.)/30.)-4.2*rR*gB((ax-80.)/20.,(y-134.)/30.);                                   // runde Laute schieben die Lippen vor, daneben sinkt die Wange ein
  h+=-5.4*rO*gB((ax-86.)/25.,(y-122.)/38.)+2.6*rO*gB((ax-92.)/34.,(y-70.)/26.)+3.2*rO*gB((ax-40.)/20.,(y-184.)/20.); // offener Kiefer strafft die Wange nach unten
  h+=2.6*rB*gB((ax-84.)/27.,(y-92.)/26.);
  h+=5.6*rW*gB((ax-86.)/30.,(y-70.)/25.)+3.*rW*gB((ax-74.)/27.,(y-24.)/7.)-(1.9*rW+.45*rO)*fy*exp(-pow(abs(fx/12.5),2.))-.9*rS*gB((ax-68.)/13.,(y-138.)/15.); // Lächeln: Wangenpolster, weiche Falte daneben
  h+=-3.6*(.55*rD+.5*rR+.35*rO)*gB(x/36.,(y-175.)/10.)+4.2*(.5*rK+.4*rD+.25*rO)*gB(x/31.,(y-198.)/17.);          // Mulde unter der Lippe, Kinn
  return h;}
 vec3 mimikNeu(vec2 bild){ // Verschiebung in Bildpunkten, z = Licht
  float x=(bild.x-mundMitte.x)/${MASS},y=(bild.y-mundMitte.y)/${MASS}+144.,ax=abs(x),side=x<0.?-1.:1.,dx=0.,dy=0.;
  float jaw=g0.x,rund=g0.y,breit=g0.z,druck=g0.w,part=g1.x,kraft=g1.y,reib=g1.z,fv=g1.w,smile=g2.x,lift=g2.y,focus=g2.z,cheekRaise=g2.w,malar=g3.x,orbital=g3.y,mental=g3.z,flare=g3.w,lower=g4.x,folge=g4.y,los=g4.z,tension=g4.w,grin=g5.x,frage=g5.y,hoert=g5.z,loesen=g5.w,vorb=g6.x,waerme=g6.y,hals=g6.z,rippe=g6.w,ruecken=g7.x,ein=g7.y,wange=g7.z,neig=g7.w,blink=blickNeu.z,auf=1.-blink;
  float cheek=gB((ax-93.)/42.,(y-64.)/46.),brow=gB((ax-70.)/46.,(y+40.)/17.),corner=gB((ax-52.)/24.,(y-141.)/20.),inner=gB((ax-42.)/26.,(y+35.)/20.),outer=gB((ax-104.)/29.,(y+47.)/19.),lidO=gB((ax-74.)/32.,(y+12.)/8.6),lidU=gB((ax-74.)/33.,(y-12.)/9.);
  float wing=gB((ax-27.)/12.,(y-89.)/10.),fold=gB((ax-40.-.44*(y-106.))/13.,(y-111.)/26.),buccal=gB((ax-83.)/37.,(y-121.)/47.),bridge=gB((ax-66.)/28.,(y-103.)/36.),dimple=gB((ax-62.)/12.,(y-141.)/14.),lip=gB(x/67.,(y-145.)/32.),chin=gB(x/46.,(y-192.)/25.)*(1.-smoothstep(.5,8.,y-(229.5-.0052*ax*ax)));
  float ul=gB(x/38.,(y-156.)/11.),ol=gB(x/42.,(y-132.)/9.),AU1=.55*lift,AU2=.64*lift,AU5=.62*lift+.12*ein,AU7=.24*cheekRaise+.5*orbital+.29*focus+.064*reib,nah=.64;
  dx+=side*smile*(corner*3.1+1.5*cheek)-side*focus*brow*2.-side*focus*1.65*inner;
  dy+=-lift*(side<0.?8.:6.)*brow+focus*brow*(4.-.11*(ax-70.))-smile*(3.65*corner+4.8*cheek+1.7*gB((ax-73.)/34.,(y-15.)/10.))-4.1*AU1*inner-3.3*AU2*outer+3.1*focus*inner;
  dy+=auf*((-1.94*AU5+.56*AU7+.39*loesen)*lidO-1.47*AU7*lidU);
  dy-=nah*(grin*(.78*corner+.41*outer)+.8*waerme*(.6*cheek+.3*lidU*auf));dy+=loesen*(.43*corner+.36*inner);
  dx+=side*(1.72*flare*wing+.94*cheekRaise*fold+buccal*(1.6*breit-2.*rund-2.4*jaw)+(.3*breit-.2*rund)*fold+(ol+ul)*(.25*breit-.28*rund)*gE(ax/16.));
  dy+=-.87*flare*wing-1.94*cheekRaise*fold-2.55*cheekRaise*cheek+buccal*(4.6*lower-2.9*breit)-corner*(.42*breit-.46*rund)+ul*(-1.45*fv-.8*druck+.56*rund)-ol*(.58*breit+.65*fv);
  dy-=(side<0.?.93:1.04)*(1.72*malar*bridge+.89*orbital*lidU*auf);dx+=side*(.98*malar*bridge-.4*rund*corner);dy+=.81*lower*bridge-.53*mental*ul;
  float halb=grin*(side<0.?1.:.22)*(1.-.66*rund);dx+=side*(1.12*corner+.56*bridge)*halb;dy-=halb*(1.76*corner+1.34*cheek+.85*bridge+.62*lidU*auf);
  dy+=-frage*(side>0.?1.38:.62)*outer+hoert*.58*lidO;float rs=loesen*(side<0.?1.:.56);dy+=rs*(.84*corner+.65*bridge+.33*cheek)-vorb*(.56*wing+.54*lidO*auf+.34*inner);dx+=side*(.45*vorb*wing-.41*rs*corner);
  dy+=(.37*blickNeu.y)*lidO+.23*blickNeu.y*lidU;
  // Unterkiefer dreht um das Gelenk nahe am Ohr
  float maske=(1.-gE((sqrt((x/246.)*(x/246.)+((y+39.)/296.)*((y+39.)/296.))-.84)/.39)),z=maske*(38.+106.*gB(x/163.,(y-25.)/236.)+46.*gB(x/28.,(y-78.)/25.)+17.*cheek+17.*lip+16.*gB(x/57.,(y-196.)/35.)-12.*gB((ax-74.)/35.,y/20.));
  // Unter der Kieferkante hört die Bewegung auf: Das Kinn gleitet vor dem Hals, statt ihn mitzuziehen. Zur Seite hin läuft es weicher aus, dort liegt kein Hals dahinter
  float unter=y-(229.5-.0052*ax*ax),gesichtW=1.-smoothstep(1.,3.+max(5.,42.*lower)+16.*smoothstep(84.,112.,ax),unter) /* breit genug, dass sich das Netz nicht überschlägt und der Rand des Kinns vorn bleibt */;
  float kief=gE((y-144.+24.*gE((ax-54.)/58.))/43.)*gesichtW*gE((159.-ax)/60.),w=.091*lower,jy=y-64.,jz=z-7.;
  dx+=kief*(.7*neig*lower-side*1.35*lower)+side*(.66*los*buccal-.68*druck*corner);
  dy+=kief*(jy*cos(w)+jz*sin(w)-jy+14.5*lower)-2.3*tension*chin+1.25*part*buccal+.96*(folge-lower)*buccal+.43*los*chin+(.64*loesen-.38*vorb-.42*hals)*chin;
  dy+=gB((ax-53.)/14.,(y-143.)/13.)*(2.3*rund+1.36*lower-.42*breit);
  // Hals, Schlüsselbein, Schultern: leicht nacheinander
  float sehne=gB((ax-67.-.16*(y-277.))/18.,(y-286.)/59.),kehle=gB(x/40.,(y-279.)/36.),clav=gB((ax-93.)/82.,(y-345.+.0015*(ax-35.)*(ax-35.))/22.),trap=gB((ax-163.)/75.,(y-363.)/47.),basis=gB(x/68.,(y-323.)/39.);
  dy+=-kehle*(.72*kraft+1.03*ein)-hals*(.78*kehle+.86*basis+.43*sehne)-1.54*rippe*clav-1.89*ruecken*trap;dx+=side*(.34*hals*sehne+.62*rippe*clav+.87*ruecken*trap);
  // Gefühle nach der Vorlage V6, auf dieses Gesicht übertragen (1 Punkt dort = 1,2 Punkte hier). Beide Mundwinkel gehen immer gleich weit
  // a0: Lächeln, Brauen, innere Brauen, Wangen · a1: weite Augen, Stirn zusammen, eine Braue, Mundwinkel ab · a2: schmale Augen
  float mw=gB((ax-59.)/38.,(y-139.)/35.)*smoothstep(86.,122.,y),bogen=smoothstep(0.,64.,ax),wv=gB((ax-96.)/47.,(y-61.)/50.);
  dy+=8.46*a1.w*mw*bogen;
  // Lächeln: Die Winkel ziehen nach außen und oben, die Lippen werden dabei breiter und schmaler. Die Wangen steigen und schieben das Unterlid hoch
  float lz=gB((ax-60.)/40.,(y-139.)/33.)*smoothstep(88.,122.,y),lx=smoothstep(2.,60.,ax),kontur=gB((ax-128.)/30.,(y-112.)/42.);
  dx+=side*(a0.x*(7.4*lz*lx+1.3*wing+1.6*kontur)+1.7*a0.w*wv);dy-=a0.x*(9.4*lz*lx*(.35+.65*lx)+.12*(y-143.)*lip-.9*gB(x/24.,(y-143.)/16.)+.7*wing)+6.1*a0.w*wv;
  float hebt=(8.8*a0.y+7.4*a1.z*side)*exp(-pow(abs((ax-80.)/59.),2.))+(11.4*a0.z-7.4*a1.y)*exp(-pow(abs((ax-46.)/38.),2.));
  float hoch=smoothstep(-119.,-64.,y)*(1.-smoothstep(-31.,-8.,y)),tief=smoothstep(-107.,-56.,y)*(1.-smoothstep(-31.,-9.,y));
  dy-=1.2*(max(0.,hebt)*hoch-6.2*max(0.,-hebt)/(6.2+max(0.,-hebt))*1.35*tief);dx-=side*(5.3*a1.y+3.1*a0.z)*gB((ax-44.)/35.,(y+39.)/25.);
  dy-=auf*(5.4*a1.x*lidO+(3.5*a0.w+2.8*a2.x+1.2*a1.y)*lidU);dy+=1.1*a0.w*outer;dy-=1.5*blink*lidU;dx-=side*1.1*blink*lidU;
  // Wangen: Beim Öffnen werden sie lang und flach, bei runden Lauten hohl, bei i und e voll
  float hohl=gB((ax-86.)/26.,(y-112.)/34.),voll=gB((ax-84.)/30.,(y-74.)/24.);dy-=2.2*breit*voll*(1.-rund);
  float l=-.05*hohl*(.75*lower+.7*rund)+.034*voll*breit*(1.-rund)+.024*malar*bridge-.062*smile*dimple-.026*mental*chin+.032*cheekRaise*cheek-.051*cheekRaise*fold-.038*flare*wing+.033*tension*chin-.042*lower*gB(x/43.,(y-174.)/7.)+.018*sehne*ein;
  l+=-.065*smile*gB((ax-58.)/13.,(y-127.)/23.)+.035*smile*cheek-.07*lift*gB((ax-73.)/37.,(y+29.)/11.)+.075*smile*gB((ax-109.)/37.,(y-45.)/36.)-.046*cheekRaise*fold-.058*lower*gB(x/46.,(y-178.)/9.);
  l+=a0.w*(-.03*gB((ax-76.)/28.,(y-31.)/5.)-.02*gB((ax-117.)/9.,(y+1.)/9.));
  l+=-.07*a1.y*gB((ax-10.)/7.,(y+40.)/18.)-.03*a1.w*gB((ax-62.)/12.,(y-150.)/12.);
  l+=halb*(.026*cheek-.049*dimple)-.065*gB((ax-74.)/30.,(y+8.)/5.)*AU7-.057*focus*inner+.052*lift*outer-(.03+.085*lower)*(1.-gesichtW)*gE((229.5-.0052*ax*ax+34.-y)/34.)*gE((104.-ax)/24.)*step(.001,lower)+.028*ein*kehle+.020*rippe*clav-.013*hals*basis+.009*ruecken*trap;
  rO=lower;rR=rund;rS=a0.x+.5*smile;rW=a0.w+.5*cheekRaise;rD=druck;rK=mental;rB=max(0.,breit);
  float h0=relief(x,y),hx=(relief(x+3.,y)-relief(x-3.,y))/6.,hy=(relief(x,y+3.)-relief(x,y-3.))/6.,hh=relief(x+7.,y)+relief(x-7.,y)+relief(x,y+7.)+relief(x,y-7.)-4.*h0;
  // Schatten der Unterlippe auf dem Kinn: tiefer, wenn sie vorgeschoben ist oder der Mund sich öffnet. Daneben die weichen Mulden der Mundwinkel
  l-=(.055+.075*rund+.06*lower+.05*druck)*gB(x/33.,(y-177.)/7.5)+(.05+.05*lower)*gB((ax-62.)/8.,(y-143.)/9.);
  float rl=.16*hx+.52*hy-.022*hh;l+=rl/(1.+abs(rl)*(rl<0.?8.5:6.));                     // Licht von oben, Mulden dunkler, Kuppen heller
  dx+=h0*(.7*(motion.x+poseNeu.x)+x/1150.);dy+=h0*(.7*(motion.y+poseNeu.y)+(y-60.)/1150.); // was vorsteht, wandert bei gedrehtem Kopf weiter
  return vec3(dx,dy,0.)*${MASS}+vec3(0.,0.,l);}`
const KOPF_F=`varying float lichtNeu;uniform sampler2D mundbild;uniform vec4 mundMitteF;uniform vec4 blickF;uniform float mundRand;
 float fE(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}float fB(float x){return exp(-x*x);}
 float lidAuf(float d){float x=clamp(d,-40.,36.)/40.;return -9.88+x*(5.24+x*(19.51+x*(4.77+x*(13.21+x*(-3.8-17.62*x)))));}
 float lidZu(float d){float x=clamp(d,-40.,36.)/40.;return 12.08+x*(4.71+x*(-15.57+x*(-5.15+x*(-3.95+x*(9.38+15.48*x)))));}
 vec4 lidKurve(float d,float k){float a=lidAuf(d),b=lidZu(d),sp=max(0.,b-a),arc=clamp(sp/21.,0.,1.),pr=2.1*arc*fE((k-.22)/.78);return vec4(a+sp*(k+.1*k*(1.-k)*(-d/31.))-pr,a,b,arc);}
 // Geschlossenes Lid: die Haut liegt rund über dem Augapfel. Oben die Falte, in der Mitte Licht, zu den Winkeln dunkler. fein: Hautstruktur
 vec3 lidHaut(vec3 h,float d,float tiefe,vec3 fein){float s=max(0.,1.-pow((d+5.)/37.,2.));
  h*=.90+.27*s*fB((tiefe-.60)/.34)-.10*(1.-s)-.09*fB((tiefe-1.)/.16);h+=vec3(.028,.024,.036)*s*fB((tiefe-.52)/.17)*fB((d+3.)/17.);return h+clamp(fein,vec3(-.05),vec3(.09))*.5;}
 vec3 mundEin(vec3 base,vec2 lip,float fein){ // lip in Punkten um die Mundmitte
  float f=fE((83.-abs(lip.x))/17.)*fE((49.-abs(lip.y))/14.);if(f<=0.)return base;
  vec2 g=vec2(1./180.,1./110.),q=(lip+vec2(90.,55.))*g,s=g*mundRand;
  vec4 A=texture2D(mundbild,q+s*vec2(.5,.5)),B=texture2D(mundbild,q+s*vec2(-.5,.5)),C=texture2D(mundbild,q+s*vec2(.5,-.5)),D=texture2D(mundbild,q-s*.5);vec4 m=.25*(A+B+C+D);vec3 k=m.rgb;
  float innen=1.-smoothstep(.6,.75,m.a);
  if(innen>0.){float schatten=0.,unter=0.;for(int i=0;i<4;i++){float r=i==0?.67:i==1?1.67:i==2?3.33:5.67;
   float o=smoothstep(.6,.9,texture2D(mundbild,q+g*vec2(0.,-r)).a),l=smoothstep(.6,.9,texture2D(mundbild,q+g*vec2(-r,-.5*r)).a),R=smoothstep(.6,.9,texture2D(mundbild,q+g*vec2(r,-.5*r)).a),n=smoothstep(.6,.9,texture2D(mundbild,q+g*vec2(0.,r)).a);schatten+=.43*o+.21*l+.18*R+.18*n;unter+=n;}
   k=mix(k,k*(1.-.125*schatten)+vec3(1.4*unter/255.,0.,0.),innen);}
  return mix(base,k,f);}`
return {Tonus,Feder,Lid,Atem,Leben,Blick,Sprache,rechne,gesicht,mundGL,KOPF_V,KOPF_F,MASS,MUNDX,weich}
})()
if(typeof module!=='undefined')module.exports=mimik
