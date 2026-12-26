// Bewegung in den Kacheln: ein Ablauf für alle 16, aus der Hauptschleife in index.html aufgerufen. Gezeichnet wird nur, was sichtbar ist und sich regt.
// Vorlage: FRIDAY-120fps-V2 (Ablauf, Licht) und FRIDAY-Wetter-120fps (Himmel, Sonne, Schnee, hat Vorrang). Läuft nach kacheln.js und vor friday-bridge.js.
// Augen, Gesicht und Helligkeit des Avatars werden hier nie verändert.

// ============================================================ Rechnen (ohne Seite prüfbar)
const himmel=(()=>{
 const {sin,cos,PI,abs,min,max,round}=Math,klemm=v=>max(0,min(1,v)),R=i=>abs(sin(i*47.7)*43758)%1
 /** Sonnenstand nach der NOAA-Reihe, d als Zeitpunkt, Ort in Grad. alt in Grad über dem Horizont, morgens: steigend */
 function sonne(d,breite,laenge){
  const t=+d,jahr=new Date(t).getUTCFullYear(),an=Date.UTC(jahr,0,1),rad=PI/180,lat=breite*rad,a=2*PI*(t-an-43200000)/(Date.UTC(jahr+1,0,1)-an)
  const e=229.18*(.000075+.001868*cos(a)-.032077*sin(a)-.014615*cos(2*a)-.040849*sin(2*a)),dek=.006918-.399912*cos(a)+.070257*sin(a)-.006758*cos(2*a)+.000907*sin(2*a)-.002697*cos(3*a)+.00148*sin(3*a)
  const ha=(((t%86400000)/60000+e+4*laenge)/4-180)*rad;return {alt:Math.asin(max(-1,min(1,sin(lat)*sin(dek)+cos(lat)*cos(dek)*cos(ha))))/rad,morgens:sin(ha)<0}
 }
 /** Name der Tageszeit bei freiem Himmel */
 const phase=({alt,morgens})=>alt<-6?'Klare Nacht':alt>8?'Sonnig':morgens?(alt<0?'Morgendämmerung':'Sonnenaufgang'):(alt<-1?'Abenddämmerung':'Sonnenuntergang')
 /** Wettercode (WMO) und Wind zu dem, was gezeichnet wird. Niederschlag geht immer vor Sonne. */
 function lage(code,wind=0){
  if(!Number.isFinite(code))return {art:'unbekannt',name:'',frei:false,wind:false}
  const art=code>=95?'gewitter':code>=71&&code<=77||code===85||code===86?'schnee':code>=51&&code<=67||code>=80&&code<=82?'regen':code===45||code===48?'nebel':code===3?'bedeckt':code===2?'wolkig':'klar'
  return {art,name:{gewitter:'Gewitter',schnee:'Schneefall',regen:code<58?'Nieselregen':code>=80?'Regenschauer':'Regen',nebel:'Nebel',bedeckt:'Bedeckt',wolkig:'Leicht bewölkt',klar:''}[art],frei:art==='klar'||art==='wolkig',wind:wind>=38&&!['schnee','nebel','gewitter'].includes(art)}
 }
 const name=(l,s)=>l.art==='unbekannt'?'':(l.name||phase(s))+(l.wind?', windig':'')
 const mische=(A,B,f)=>{f=klemm(f);return '#'+[1,3,5].map(i=>round(parseInt(A.slice(i,i+2),16)*(1-f)+parseInt(B.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('')}
 /** Restzeit eines Timers: Anteil und Farbe von Eisblau über Violett und Orange zu Rot */
 const restFarbe=(q,grund)=>q>.7?grund:q>.62?mische('#d18bff',grund,(q-.62)/.08):q>.42?'#d18bff':q>.36?mische('#ffaf62','#d18bff',(q-.36)/.06):q>.17?'#ffaf62':q>.12?mische('#ff7187','#ffaf62',(q-.12)/.05):'#ff7187'
 function dauer(name){let s=0;for(const [,n,e] of String(name).matchAll(/(\d+)\s*(Stunde|Minute|Sekunde)/g))s+=n*{Stunde:3600,Minute:60,Sekunde:1}[e];return s}
 /** Weg des Lichts: erst flach vom Knoten auf der Brust nach außen, dann hinauf. So bleibt das Gesicht frei. */
 function weg(q,a,b){const p1=[a[0]+(b[0]-a[0])*.62,a[1]+Math.max(8,(b[1]-a[1])*.12)],p2=[b[0]-(b[0]-a[0])*.1,b[1]+(a[1]-b[1])*.42],r=1-q;return [0,1].map(i=>r*r*r*a[i]+3*r*r*q*p1[i]+3*r*q*q*p2[i]+q*q*q*b[i])}
 return {klemm,R,sonne,phase,lage,name,mische,restFarbe,dauer,weg}
})()
const BEWEGUNG={an:true,stil:'premium',staerke:85,tempo:100,teilchen:80,licht:75,tiefe:null,farbe:'',glas:true,maus:true,daten:true}
/** Gespeichertes prüfen: nur Bekanntes, Zahlen im erlaubten Bereich. Einzelne Kacheln überschreiben die Vorgabe, Schlüssel ist die feste Nummer der Kachel. */
function bewegungPruefe(x,fps=120){
 const zahl=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):undefined,teil=o=>{const n={};if(!o||typeof o!=='object')return n
  for(const k of ['an','glas','maus','daten'])if(typeof o[k]==='boolean')n[k]=o[k];if(['minimal','premium','holo','cinematic'].includes(o.stil))n.stil=o.stil
  for(const [k,a,b] of [['staerke',0,100],['tempo',25,200],['teilchen',0,100],['licht',0,100],['tiefe',0,100]]){const v=zahl(o[k],a,b);if(v!==undefined)n[k]=v}if(o.farbe===''||/^#[0-9a-f]{6}$/i.test(o.farbe||''))n.farbe=o.farbe;return n}
 const k={};for(const [i,o] of Object.entries(x?.k||{}))if(/^\d{1,2}$/.test(i)&&kachelName(+i)){const n=teil(o);if(Object.keys(n).length)k[i]=n}
 return {alle:{...BEWEGUNG,...teil(x?.alle)},k,fps:[0,30,60,120].includes(x?.fps)?x.fps:[30,60,120].includes(fps)?fps:120,gaming:x?.gaming===true,strahl:x?.strahl!==false}
}

// ============================================================ Der gemeinsame Ablauf
cfg.bewegung=bewegungPruefe(cfg.bewegung,cfg.fps)
const leben=(()=>{
 const {klemm,R,mische}=himmel,{sin,cos,PI,abs,min,max}=Math,{weich}=kreis,B=()=>cfg.bewegung,wenig=matchMedia('(prefers-reduced-motion: reduce)')
 const E=i=>({...B().alle,...B().k[i]}),ruhig=()=>cfg.still||wenig.matches||B().gaming
 let c,w,h,t,s,col,menge,letzte=0,schuld=0,last=0,jetzt=0,probe=null,wetter=null,vorschau=null
 const kacheln=new Map() // Nummer → Zustand der Leinwand
 // ---- Zeichnen
 const punkt=(x,y,r,a=1,k=col)=>{c.globalAlpha=a;c.fillStyle=k;c.beginPath();c.arc(x,y,max(0,r),0,7);c.fill()}
 const linie=(x,y,X,Y,a=.5,k=col,l=1)=>{c.globalAlpha=a;c.strokeStyle=k;c.lineWidth=l;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
 const ring=(x,y,r,f=1,a=.7,k=col,l=1)=>{if(r<=0||f<=0)return;c.globalAlpha=a;c.strokeStyle=k;c.lineWidth=l;c.beginPath();c.arc(x,y,r,-PI/2,PI*(2*min(1,f)-.5));c.stroke()}
 const schein=(x,y,r,k=col,a=.5)=>{if(r<=0||a<=0)return;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,k);g.addColorStop(.4,k+'66');g.addColorStop(1,k+'00');c.globalAlpha=min(1,a);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
 const oval=(x,y,W,H,k,a)=>{c.save();c.translate(x,y);c.scale(W,H);schein(0,0,1,k,a);c.restore()}
 const verlauf=(l,quer)=>{const g=c.createLinearGradient(0,0,quer?w:0,quer?0:h);for(const [n,k] of l)g.addColorStop(n,k);c.globalAlpha=1;c.fillStyle=g;c.fillRect(0,0,w,h)}

 // ---- Wetter
 const kristall=[0,1,2].map(art=>{const p=new Path2D()
  for(let n=0;n<6;n++){const a=n*PI/3,pt=(u,v)=>[cos(a)*u-sin(a)*v,sin(a)*u+cos(a)*v];p.moveTo(0,0);p.lineTo(...pt(1,0))
   for(const q of [-1,1]){for(const u of art===0?[.48,.72]:art===1?[.58]:[.4,.65]){p.moveTo(...pt(u,0));p.lineTo(...pt(u+.19,q*(art===1?.26:.17)))}if(art!==1){p.moveTo(...pt(.31,0));p.lineTo(...pt(.23,q*.133))}}}
  return p})
 const flocke=(x,y,r,dreh,art,a)=>{c.save();c.translate(x,y);c.rotate(dreh);c.scale(r,r);c.globalAlpha=a;c.lineWidth=.065+.53/r;c.strokeStyle='#edfbff';c.lineJoin=c.lineCap='round';c.stroke(kristall[art]);c.restore()}
 const berge=new Map()
 function berg(n,k){
  const id=w+'-'+h+'-'+n;let P=berge.get(id);if(!P){P=new Path2D();P.moveTo(0,h);for(let m=0;m<=420;m++){const u=m/420;let l=.72+n*.089+.036*sin(17*u+2*n)+.031*sin(32*u+n)+.013*sin(81*u+n)+.007*sin(137*u)+.009*R(m+n);if(n===2)l-=R(m+233)**5*(.022+.048*abs(sin(8*u)));P.lineTo(u*w,h*l)}P.lineTo(w,h);P.closePath();if(berge.size>24)berge.clear();berge.set(id,P)}
  c.globalAlpha=1;c.fillStyle=k;c.fill(P)
 }
 /** Sonne: warmweißer Kern, gestaffelter Schein, waagerechte Reflexe. Keine Strahlen. */
 function sonnenscheibe(X,Y,r,warm,zart=1){
  const f=1+.025*sin(t*1.7);c.save();c.globalCompositeOperation='screen'
  schein(X,Y,r*5.7*f,warm?'#ff7b32':'#ffe6ae',.62*zart);schein(X,Y,r*2.7,warm?'#ffa943':'#ffce65',.86*zart);schein(X,Y,r*1.42,'#fff6b8',.98*zart);oval(X,Y,r*5,r*.13,'#fff7dd',.35*zart);c.restore()
  const g=c.createLinearGradient(X,Y-r,X,Y+r);g.addColorStop(0,'#ffffff');g.addColorStop(.64,'#fffde4');g.addColorStop(1,warm?'#ffcc7e':'#ffefd0');punkt(X,Y,r,1,g)
 }
 const wolken=(n,y0,y1,gr,k,a)=>{for(let i=0;i<n;i++)oval(((R(i+1)*1.6*w+t*(3+i%3*2))%(1.6*w))-.3*w,h*(y0+(y1-y0)*R(i+71)),w*gr*(.7+.6*R(i+4)),h*gr*.8,k,a)}
 function freierHimmel(alt,am,wolkig){
  const tag=klemm((alt-1)/10),licht=klemm((alt+7)/7),warm=licht*(1-tag),f=(n,r,m)=>mische(mische(n,r,licht),m,tag)
  verlauf([[0,f('#07132e',am?'#354479':'#45295e','#0f5098')],[.36,f('#16244f',am?'#a382aa':'#b13645','#368bd3')],[.64,f('#453960',am?'#ffbca8':'#ff6023','#94d4f4')],[.76,f('#66537f','#ffe0a2','#f1f8fa')],[1,'#364972']])
  const x=w*(.73+(am?-1:1)*.056*(1-tag)),y=h*(.707-.035*min(11,alt)),r=h*(.105+.022*tag)
  if(alt<-6){const mx=.81*w,my=.3*h,mr=h*.085,a=klemm((-alt-6)/2);schein(mx,my,h*.42,'#a4cfff',.26*a);c.globalAlpha=a;c.fillStyle='#f4f6ff';c.beginPath();c.arc(mx,my,mr,.62,PI*2-1.62);c.arc(mx+mr*.42,my-mr*.32,mr*.86,-1.97,1.03,true);c.closePath();c.fill()}
  if(alt>-7){oval(x,h*.7,w*.66,h*.56,'#ffb966',warm*.84);if(alt>-3)sonnenscheibe(x,y,r*klemm((alt+3)/2),alt<7)}
  for(let i=0;i<21;i++)oval(((R(i+6)*1.6*w+t*(1+i%4))%(1.6*w))-.3*w,h*(.22+.46*R(i+15)),w*(.08+.23*R(i+9)),h*(.009+.028*R(i+16)),f('#7286b7','#ffd4b1','#ffffff'),.14+.15*licht)
  if(wolkig)wolken(13,.3,.6,.2,f('#5a6c93','#f1c3b4','#ffffff'),.5)
  berg(0,f('#242e53','#91526a','#6394b1'));oval(x,h*.73,w*.35,h*.17,'#ffba68',warm*.79);berg(1,f('#16223e','#513557','#376381'));berg(2,f('#0b152d','#221f3c','#173954'))
 }
 function grauerHimmel(alt,art){
  const l=klemm((alt+6)/12)*(art==='gewitter'?.55:art==='regen'?.8:1),f=(n,d)=>mische(n,d,l)
  if(art==='schnee')verlauf([[0,f('#0a1830','#112749')],[.46,f('#22395c','#416893')],[.8,f('#4a6484','#99b6d2')],[1,f('#1b2f4a','#365775')]]);else verlauf([[0,f('#0a1322','#4d6b8a')],[.46,f('#1a2940','#7f9ab3')],[.8,f('#2c3c54','#b3c4d2')],[1,'#24374d']])
  if(art==='schnee')for(let i=0;i<8;i++)oval((R(i)*w+t*4)%(w*1.7)-w*.25,h*(.2+.45*R(i+14)),w*.45,h*.31,'#def2ff',.1+.08*l);else wolken(18,.02,art==='bedeckt'?.5:.38,.3,f('#50648a','#dbe7f2'),.2+.1*l)
  berg(0,f('#2c3f5a','#6483a2'));if(art==='nebel')wolken(9,.6,.85,.42,f('#6d7f98','#dfe8ef'),.3);berg(1,f('#1a2a42','#375476'));if(art==='nebel')wolken(9,.75,1,.45,f('#6d7f98','#dfe8ef'),.34);berg(2,f('#0c1729','#172e4a'))
 }
 /** Hintergrund auf eigener Fläche: Wolken ziehen höchstens 5 Pixel je Sekunde, dafür genügen 14 Bilder je Sekunde. */
 function wetterGrund(k,l,sonne){
  const g=k.grund??=document.createElement('canvas'),neu=l.art+(l.wind?'w':'');if(g.width!==k.cv.width||g.height!==k.cv.height){g.width=k.cv.width;g.height=k.cv.height;k.gz=0}
  if(k.lage!==neu){if(k.lage&&!ruhig()){const a=k.alt??=document.createElement('canvas');a.width=g.width;a.height=g.height;a.getContext('2d').drawImage(k.cv,0,0);k.wechsel=jetzt}k.lage=neu;k.gz=0}
  if(!k.gz||jetzt-k.gz>70&&!ruhig()||abs((k.galt??99)-sonne.alt)>.02){k.gz=jetzt;k.galt=sonne.alt;const o=c;c=g.getContext('2d');c.setTransform(k.d,0,0,k.d,0,0)
   if(l.art==='unbekannt'){verlauf([[0,'#0b1730'],[.6,'#1c2c4b'],[1,'#263a5a']]);berg(0,'#22334f');berg(1,'#17263f');berg(2,'#0e1a2e')}else if(l.frei)freierHimmel(sonne.alt,sonne.morgens,l.art==='wolkig');else grauerHimmel(sonne.alt,l.art);c=o}
  c.globalAlpha=1;c.drawImage(g,0,0,w,h)
 }
 const NACHT=()=>({alt:-20,morgens:false})
 function stand(){
  if(probe)return {l:himmel.lage(probe.code,probe.wind),ziel:{alt:probe.alt,morgens:!!probe.morgens}}
  return wetter?{l:himmel.lage(wetter.code,wetter.wind),ziel:himmel.sonne(Date.now(),wetter.lat,wetter.lon)}:{l:himmel.lage(NaN),ziel:NACHT()}
 }
 function wetterBild(k){
  if(!k.sonne||jetzt-(k.sonneZeit||0)>(probe?0:60000)||k.fuer!==wetter){const {l,ziel}=stand();k.l=l;k.zielAlt=ziel;k.sonneZeit=jetzt;if(!k.sonne||k.fuer!==wetter||probe||abs(k.sonne.alt-ziel.alt)>4)k.sonne={...ziel};k.fuer=wetter;wetterName(himmel.name(l,ziel))}
  k.sonne.alt+=(k.zielAlt.alt-k.sonne.alt)*(1-Math.exp(-k.dt*.6));k.sonne.morgens=k.zielAlt.morgens
  const l=k.l,alt=k.sonne.alt;wetterGrund(k,l,k.sonne)
  if(l.frei&&alt<2){const a=1-klemm((alt+7)/7);for(let n=0;n<68;n++)punkt(w*R(n),h*R(n+51)*.62,.42+R(n+9)*.54,a*(.55+.35*sin(t+n)),'#ffffff')}
  const regnet=l.art==='regen'||l.art==='gewitter',m=menge
  if(l.art==='schnee')for(let n=0;n<46*m;n++){ // sechszählige Kristalle in drei Formen, Größe und Tempo nach Tiefe
   const q=R(84+n),z=n%5===0?.93:q*.74,gr=max(2.4,h*(.014+.069*z*z)),u=(((n*.61803398875+.19)%1)*(w+32)+t*(4+z*6)+15*sin(n+t*(.49+q)))%(w+32)-16,v=(((n*.381966+R(n+39)*.58)%1)*(h+32)+t*(12+24*z))%(h+32)-16
   if(z>.75)schein(u,v,gr*1.7,'#c7e9ff',.3);flocke(u,v,gr,n+t*(.26+q*.5)*(n%2?1:-1),n%3,min(1,.38+z*.65))}
  if(regnet){for(let n=1;n<150*m;n++){const z=R(n),v=(z*h+t*185*(1+R(n+9)))%(h+20)-10,X=(R(n+6)*w-v*.32+w)%w;linie(X,v,X-4,v+13,.2+z*.5,'#c5edff')}for(let n=1;n<15*m;n++)punkt(R(n+30)*w,(t*(9+6*R(n))+R(n+8)*h)%h,1.4+R(n),.45,'#d7f1ff')}
  if(l.art==='gewitter'){const z=t%6.5;if(z<.09||z>.17&&z<.32){const X=w*(.62+.3*R(Math.floor(t/6.5)));schein(X,0,h*1.5,'#c8dbff',.55);for(let n=0;n<6;n++)linie(X+n%2*18-n*4,n*h/7,X+(n+1)%2*18-(n+1)*4,(n+1)*h/7,.95,'#ffffff',2)}}
  if(l.wind)for(let n=1;n<46*m;n++){const u=(R(n+6)*w+t*130*(.7+R(n)*.6))%(w+60)-40,y=R(n)*h;c.globalAlpha=.16+.26*R(n+2);c.strokeStyle='#e4f3ff';c.lineWidth=1;c.beginPath();for(let j=0;j<=6;j++)c.lineTo(u+j*6,y+5*sin((u+j*6)/35+n));c.stroke()}
  if(k.wechsel&&jetzt-k.wechsel<1600){c.globalAlpha=1-weich((jetzt-k.wechsel)/1600);c.drawImage(k.alt,0,0,w,h)}else k.wechsel=0
  verlauf([[0,'#031229df'],[.33,'#06162b94'],[.64,'#07132700'],[1,'#0e183322']],true);verlauf([[0,'#07122a55'],[.3,'#07122a00'],[.56,'#07122a00'],[1,'#061326b8']]) // Text bleibt lesbar
  return l.frei?alt<2?33:70:l.art==='bedeckt'||l.art==='nebel'||l.art==='unbekannt'?l.wind?1:70:1
 }
 function wetterName(x){const e=$('#wetterart');if(e&&e.textContent!==x)e.textContent=x}
 /** Kleine Wetterbilder je Tag in der Vorhersage */
 function kleinWetter(x,y,r,bild,n){
  const wolke=(X,Y,g,a=1,k='#e8f2ff')=>{c.globalAlpha=a;const v=c.createLinearGradient(X,Y-g,X,Y+g*.7);v.addColorStop(0,'#ffffff');v.addColorStop(1,mische(k,'#7f9cc4',.45));c.fillStyle=v;c.beginPath();c.arc(X-g*.62,Y+g*.12,g*.46,PI*.5,PI*1.5);c.arc(X-g*.12,Y-g*.22,g*.6,PI*1.05,PI*1.85);c.arc(X+g*.62,Y+g*.08,g*.5,PI*1.4,PI*.5);c.closePath();c.fill()}
  if(bild==='sun')sonnenscheibe(x,y,r*.5,false,.55)
  else if(bild==='cloud-sun'){sonnenscheibe(x+r*.3,y-r*.28,r*.4,false,.5);wolke(x-r*.1,y+r*.26,r*.72)}
  else if(bild==='cloud')wolke(x+sin(t*.6+n)*1.2,y,r*.92)
  else if(bild==='cloud-fog'){wolke(x,y-r*.22,r*.72,.85);for(let j=0;j<3;j++)linie(x-r*.7+2*sin(t*.7+j),y+r*(.42+.24*j),x+r*.7+2*sin(t*.7+j),y+r*(.42+.24*j),.65-.13*j,'#dbe8f5',1.4)}
  else if(bild==='cloud-snow')flocke(x,y,r*.82,t*.45+n,0,1)
  else{wolke(x,y-r*.26,r*.8,1,'#c3d6ee');if(bild==='cloud-lightning'){c.globalAlpha=1;c.fillStyle='#ffe08a';c.beginPath();c.moveTo(x+r*.12,y+r*.02);c.lineTo(x-r*.24,y+r*.55);c.lineTo(x+r*.02,y+r*.52);c.lineTo(x-r*.12,y+r*.98);c.lineTo(x+r*.32,y+r*.4);c.lineTo(x+r*.05,y+r*.42);c.closePath();c.fill()}else for(let j=0;j<4;j++){const v=(t*1.5+j*.37)%1;linie(x-r*.5+j*r*.32,y+r*(.3+.62*v),x-r*.56+j*r*.32,y+r*(.5+.62*v),.95*sin(PI*v),'#8fd0ff',1.5)}}
 }

 // ---- Platz in der Kachel: rechts neben dem Text, sonst in der Titelzeile. Gemessen wird nur nach Änderungen.
 function miss(k){
  const a=k.e,rel=r=>{const b=a.getBoundingClientRect(),f=a.offsetWidth/(b.width||1)||1;return {x:(r.left-b.left)*f,y:(r.top-b.top)*f,r:(r.right-b.left)*f,u:(r.bottom-b.top)*f}},T=a.querySelector('h3'),rand=16
  k.rel=el=>el&&rel(el.getBoundingClientRect());const kopf=rel(T.getBoundingClientRect()),kn=T.querySelector('button'),text=document.createRange();text.selectNodeContents(T);if(kn)text.setEndBefore(kn);const kr=rel(text.getBoundingClientRect())
  k.band={x0:kr.r+12,x1:(kn?rel(kn.getBoundingClientRect()).x:k.w-rand)-8,y:(kopf.y+kopf.u)/2,h:26}
  let L=rand,Re=k.w-rand;const lauf=document.createTreeWalker(a,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:n=>n.nodeType===1&&(n.matches('h3,.kfx,.kweg,[hidden],option')||n.classList.contains('kfrei'))?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});let n
  while(n=lauf.nextNode()){let q;if(n.nodeType===3){if(!n.data.trim())continue;text.selectNodeContents(n);q=rel(text.getBoundingClientRect());const p=rel(n.parentNode.getBoundingClientRect());q.r=min(q.r,p.r)}else if(n.matches('svg,input,button,.meter,.art')&&!n.closest('button *'))q=rel(n.getBoundingClientRect());else continue;if(q.r-q.x<1||q.y>k.h)continue;if(q.x<k.w*.58)L=max(L,q.r);else Re=min(Re,q.x)}
  k.gross=Re-L>92&&k.h-kopf.u>46?{x0:L+10,x1:Re-8,y:(kopf.u+k.h-12)/2,h:k.h-kopf.u-16}:null;k.mass=true
 }
 /** Feld für das Bild: {x,y,r,b,gross} */
 function feld(k,klein){const g=!klein&&k.gross||k.band,b=g.x1-g.x0;if(b<20)return null;const r=min(g.h*.44,b*.42,58);return {x:g.x1-max(r+4,min(b/2,r*1.5)),y:g.y,r,b,x0:g.x0,x1:g.x1,h:g.h,gross:g===k.gross}}
 const nach=(k,name,ziel,tempo=5)=>{const v=k.v??={};if(v[name]===undefined||ruhig())v[name]=ziel;else{v[name]+=(ziel-v[name])*(1-Math.exp(-k.dt*tempo));if(abs(v[name]-ziel)<.0008)v[name]=ziel;else k.regt=true}return v[name]}
 const seit=(k,name)=>k.ereignis?.[name]===undefined?1e9:(jetzt-k.ereignis[name].z)/1000,merk=(i,name,mehr)=>{const k=kacheln.get(i);if(k){(k.ereignis??={})[name]={z:performance.now(),...mehr};k.offen=true}}
 const einkauf=x=>/^einkauf:/i.test(x.txt)

 // ---- Die 16 Bilder. Rückgabe: Abstand bis zum nächsten Bild in Millisekunden, 0 heißt: steht still, bis sich etwas ändert
 const BILD={
  0:k=>wetterBild(k),
  1(k){ // Zeitlinie mit echten Terminen, weiß ist jetzt
   const f=feld(k,true);if(!f)return 0;const n=Date.now(),l=[...cfg.events,...(window.fridayLive?.kalender||[]).filter(x=>!x.ganz)].map(o=>[+new Date(o.at),o.at+o.txt]).filter(x=>x[0]>n-36e5).sort((a,b)=>a[0]-b[0]).slice(0,8),x0=f.x0+6,x1=f.gross?min(f.x1-6,f.x0+190):f.x1-6,ende=max(n+864e5,(l[min(l.length,5)-1]?.[0]||0)+36e5),X=z=>x0+(x1-x0)*klemm((z-n+36e5)/(ende-n+36e5))
   linie(x0,f.y,x1,f.y,.42);punkt(X(n),f.y,2.4,.95,'#ffffff')
   const neu=seit(k,'termin');for(const [z,id] of l){if(z>ende)continue;const x=X(z),frisch=neu<2.6&&k.ereignis.termin.id===id,p=klemm(neu/1.4);schein(x,f.y,(frisch?20:10)+3*sin(2*t+x),col,s.licht/100*(frisch?.9:.5));punkt(x,f.y,frisch?3.4+3*sin(PI*p):3.2,1);if(frisch)ring(x,f.y,5+22*p,1,1-p,col,1.5)}
   return neu<2.6?1:l.length?45:0
  },
  2(k){ // Fortschritt der Aufgaben
   const l=cfg.tasks.filter(x=>!einkauf(x)),f=feld(k);if(!f)return 0;f.r=min(f.r,40);const q=l.length?l.filter(x=>x.done).length/l.length:0,v=nach(k,'q',q),r=f.r*.8,g='#79ffdc',st=max(2,r*.13),hak=seit(k,'haken'),fertig=seit(k,'fertig'),p=klemm(hak/.7)
   if(fertig<3.2)schein(k.w*klemm(fertig/1.2),f.y,k.w*.6,'#63ffbb',.55*(1-weich((fertig-1)/2.2)))
   ring(f.x,f.y,r,1,.2,col,st);ring(f.x,f.y,r,v,.95,g,st);if(q===1&&l.length||hak<1.6){const z=hak<1.6?p:1,a=hak<1.6&&q<1?1-weich((hak-.9)/.7):1,A=[f.x-r*.38,f.y+r*.02],M=[f.x-r*.1,f.y+r*.32],Z=[f.x+r*.44,f.y-r*.32],u=klemm(z*2.4),o=klemm(z*1.72-.72);linie(...A,A[0]+(M[0]-A[0])*u,A[1]+(M[1]-A[1])*u,a,g,st);if(o)linie(...M,M[0]+(Z[0]-M[0])*o,M[1]+(Z[1]-M[1])*o,a,g,st)}
   return hak<1.7||fertig<3.3?1:0
  },
  7(k){ // Einkauf: Neues fliegt vom Eingabefeld in den Korb
   const l=cfg.tasks.filter(einkauf),f=feld(k);if(!f)return 0;f.r=min(f.r,40);const q=l.length?l.filter(x=>x.done).length/l.length:0,v=nach(k,'q',q),r=f.r*.8,neu=seit(k,'artikel'),st=max(2,r*.13)
   ring(f.x,f.y,r,1,.2,col,st);ring(f.x,f.y,r,v,.95,'#79ffdc',st);const R1=r*.42,huepf=neu>.55&&neu<1.1?sin((neu-.55)/.55*PI)*r*.12:0;c.globalAlpha=.9;c.strokeStyle='#dff3ff';c.lineWidth=max(1.3,r*.07);c.beginPath();c.moveTo(f.x-R1,f.y-R1*.2+huepf);c.lineTo(f.x+R1,f.y-R1*.2+huepf);c.lineTo(f.x+R1*.72,f.y+R1*.78+huepf);c.lineTo(f.x-R1*.72,f.y+R1*.78+huepf);c.closePath();c.stroke();c.beginPath();c.arc(f.x,f.y-R1*.2+huepf,R1*.55,PI,0);c.stroke()
   if(neu<.62){const e=k.rel(k.e.querySelector('.kein input')),p=weich(neu/.6),x0=e?e.x+30:0,y0=e?(e.y+e.u)/2:k.h;for(let n=0;n<14;n++){const z=max(0,p-n*.022),x=x0+(f.x-x0)*z,y=y0+(f.y-y0)*z-34*sin(PI*z);if(!n)schein(x,y,18,'#79ffdc',.8);punkt(x,y,4-n*.22,1-n/14,'#d9fff3')}}
   return neu<1.2?1:0
  },
  10(k){ // Weltkugel
   const g=feld(k),band=!g?.gross,r=band?min(k.h*.36,70):g.r,x=band?k.w-r-14:g.x,y=band?k.h*.56:g.y,a=band?.24:.85,neu=seit(k,'nachrichten');c.save();const T=t*.4
   ring(x,y,r,1,.75*a);for(let n=0;n<6;n++){c.globalAlpha=.6*a;c.strokeStyle=col;c.lineWidth=1;c.beginPath();c.ellipse(x,y,r*abs(sin(T+n*.5236)),r,0,0,7);c.stroke()}for(let n=-2;n<=2;n++){const u=sqrt1(n*.33)*r;linie(x-u,y+n*r*.33,x+u,y+n*r*.33,.42*a)}
   for(let n=0;n<8;n++){const b=R(n+3)*1.9-.95,u=sqrt1(b),L=T+n*.8;if(cos(L)>0)punkt(x+u*r*sin(L),y+b*r,1.7,.95*a)}c.restore();if(neu<1.3){const p=neu/1.3;linie(0,k.h*p,k.w,k.h*p,.9*(1-p*.6),col,1.6);schein(k.w/2,k.h*p,k.w*.5,col,.12)}
   return neu<1.3?1:33
  },
  9(k){ // Restzeit als Ring, gerechnet mit der echten Uhr
   const l=kDaten.timer||[],n=l[0],f=feld(k);if(!f)return 0;const ab=seit(k,'ablauf');let q=1,farbe=col
   if(n){const rest=max(0,n.faellig-Date.now()/1000);k.lang??={};const g=himmel.dauer(n.name)||(k.lang[n.id]??=max(1,rest));q=klemm(rest/g);farbe=himmel.restFarbe(q,col);if(!rest&&!(k.ab??=new Set()).has(n.id)){k.ab.add(n.id);merk(9,'ablauf')}}
   if(ab<2.2){farbe='#ff7187';q=0;ring(f.x,f.y,ab*k.w*.5,1,(1-ab/2.2),'#ff848c',3)}
   const r=f.r*.84;ring(f.x,f.y,r,1,.22,farbe,max(1.4,r*.05));if(n||ab<2.2){schein(f.x,f.y,r*1.6,farbe,s.licht/100*(.34+.12*sin(t*3)));ring(f.x,f.y,r,q,1,farbe,max(2.2,r*.1));for(let j=0;j<16*menge;j++){const A=t*1.1+j*.393;punkt(f.x+(r+r*.17)*cos(A),f.y+(r+r*.17)*sin(A),max(.8,r*.035),.55,farbe)}if(q){const A=-PI/2+2*PI*q;punkt(f.x+r*cos(A),f.y+r*sin(A),max(2,r*.09),1,'#ffffff')}return ab<2.3?1:16}return 0
  },
  4(k){ // Balken nur aus dem hörbaren Ton. Ohne Zugriff auf den Ton (zum Beispiel Spotify) bleibt es bei einer ruhigen Linie.
   const art=k.rel(k.e.querySelector('.art')),ti=k.rel(k.e.querySelector('#track')),un=k.rel(k.e.querySelector('#duration'));if(!art)return 0;let x0=max(art.r+10,min(ti.r,k.tr?.r??ti.r))+12,x1=k.w-16
   const text=document.createRange();text.selectNodeContents(k.e.querySelector('#track'));const b=k.e.getBoundingClientRect();k.tb??=(()=>{const a=text.getBoundingClientRect();text.selectNodeContents(k.e.querySelector('#duration'));return max(a.right,text.getBoundingClientRect().right)-b.left})();x0=max(art.r+10,min(ti.r,k.tb))+14;let y=(art.y+art.u)/2,H=(art.u-art.y)*.62
   if(x1-x0<54){x0=k.band.x0;x1=k.band.x1;y=k.band.y;H=13}if(x1-x0<30)return 0
   const n=min(56,floor5((x1-x0)/5)),f=ton.lies();k.balken??=new Float32Array(56);let laut=0;for(let j=0;j<n;j++){const z=f&&s.daten?f[Math.floor((j/n)**1.35*88)+1]/255:0,v=k.balken[j];k.balken[j]=v+(z-v)*(1-Math.exp(-k.dt*(z>v?26:7)));if(k.balken[j]<.004)k.balken[j]=0;laut+=k.balken[j];const X=x0+(x1-x0)*(j+.5)/n,g=1+k.balken[j]*H*(.55+.45*sin(PI*(j+.5)/n));linie(X,y-g,X,y+g,.4+.55*min(1,k.balken[j]*2.2),j<n/2?mische(col,'#71dfff',.55):mische(col,'#b8afff',.55),2.2)}
   return f||laut>.01?1:0
  },
  5(k){ // nur das ausgelöste Symbol
   const e=k.ereignis?.favorit,z=seit(k,'favorit');if(z>1.8)return 0;const v=k.e.querySelectorAll('.apps button')[e.nr],q=v&&k.rel(v.querySelector('svg'));if(!q)return 0;const x=(q.x+q.r)/2,y=(q.y+q.u)/2,r=(q.r-q.x)/2,p=z/1.8;k.ort=[x,y];const a=1-weich((p-.55)/.45);schein(x,y,r*3.2,col,.75*a*s.licht/75)
   if(e.nr===0)for(let j=-4;j<=4;j++){const H=3+9*abs(sin(j*.7+t*6));linie(x+j*4.4,y-r-5,x+j*4.4,y-r-5-H*a,.95*a,'#7dffb0',2)}
   else if(e.nr===1)for(let j=0;j<3;j++){const u=(p*2+j/3)%1;c.globalAlpha=(1-u)*a;c.strokeStyle='#a9b2ff';c.lineWidth=1.8;for(const m of [0,PI]){c.beginPath();c.arc(x,y,r*(1.25+1.1*u),m-.6,m+.6);c.stroke()}}
   else if(e.nr===2){ring(x,y,r*1.6+2*sin(5*t),klemm(p*1.8),a,'#ff8a98',2.4);ring(x,y,r*(1.6+1.4*p),1,.5*(1-p),'#ff8a98',1.4)}
   else if(e.nr===3){const u=weich(p*1.5);c.globalAlpha=a;c.strokeStyle='#ffe3a6';c.lineWidth=2;c.beginPath();c.moveTo(x-r*.95,y-r*.62);c.lineTo(x,y-r*.62-r*1.05*sin(PI*u));c.lineTo(x+r*.95,y-r*.62);c.stroke();punkt(x+(1-u)*r*3,y-(1-u)*r*2.4,3.4,a*(1-u*.4),'#fff3cf')}
   else ring(x,y,r*(1.3+1.6*p),1,1-p,col,2)
   return 1
  },
  6(k){ // je Tag ein eigenes Wetterbild, dazu die Temperaturkurve
   const l=kDaten.vorhersage?.tage;if(!l)return 0;const z=[...k.e.querySelectorAll('.ktag')];if(!z.length)return 0;const m=k.tage??=z.map(e=>({i:k.rel(e.querySelector('span')),r:k.rel(e.querySelector('small')),g:k.rel(e.querySelector('.kgrad'))})),lo=min(...l.map(x=>x.hoch)),hi=max(...l.map(x=>x.hoch))
   const x0=max(...m.map(q=>q.r?.r||q.i.r))+14,x1=min(...m.map(q=>q.g.x))-12,X=j=>x0+(x1-x0)*(hi>lo?(l[j].hoch-lo)/(hi-lo):.5)+1.5*sin(t*.8+j)
   if(x1-x0>26&&m.length>1){c.globalAlpha=.5;c.strokeStyle=col;c.lineWidth=1.5;c.beginPath();m.forEach((q,j)=>{const y=(q.i.y+q.i.u)/2;if(!j)c.moveTo(X(0),y);else{const v=(m[j-1].i.y+m[j-1].i.u)/2;c.bezierCurveTo(X(j-1),(v+y)/2,X(j),(v+y)/2,X(j),y)}});c.stroke();m.forEach((q,j)=>{const y=(q.i.y+q.i.u)/2;schein(X(j),y,9,col,.5);punkt(X(j),y,2.6,1)})}
   m.forEach((q,j)=>l[j]&&kleinWetter((q.i.x+q.i.r)/2,(q.i.y+q.i.u)/2,min(13,(q.i.u-q.i.y)*.52),l[j].bild,j));return l.some(x=>/rain|snow|light/.test(x.bild))?16:50
  },
  14(k){ // Segmente über den vorhandenen Balken. Lichtpunkte nur bei echtem Zugriff: Lesen läuft nach außen, Schreiben nach innen.
   const l=kDaten.laufwerke,io=jetzt-(k.plattenZeit||-1e9)<5000?kDaten.platten:null;if(!Array.isArray(l))return 0;let tut=0
   ;[...k.e.querySelectorAll('.klauf .meter')].forEach((e,j)=>{const q=k.rel(e),v=nach(k,'lw'+j,(l[j]?.voll||0)/100,3.2),b=q.r-q.x,n=max(8,Math.floor(b/6)),y=(q.y+q.u)/2,farbe=(l[j]?.voll||0)>=92?'#ff8f7a':col;for(let m=0;m<n;m++){const d=klemm(v*n-m);linie(q.x+(m+.5)*b/n,y-3,q.x+(m+.5)*b/n,y+3,.17+.78*d,farbe,2.4)}
    const d=io?.[l[j]?.name];for(const [art,richtung,licht] of [['lesen',1,'#c9f4ff'],['schreiben',-1,'#ffd9a0']]){const roh=d?.[art]||0,z=nach(k,art+j,roh<60000?0:klemm(.25+Math.log10(roh/60000)/4),4);if(z<.03)continue;tut=1;for(let m=0;m<2+Math.round(z*5);m++){let u=(t*(.35+z*.9)+m/(2+Math.round(z*5)))%1;const x=q.x+b*(richtung>0?u:1-u);schein(x,y,9,licht,.8*sin(PI*u));punkt(x,y,2.2,sin(PI*u),licht)}}});return tut
  },
  15(k){ // elektrischer Impuls am gedrückten Befehl, danach die Rückmeldung
   const z=seit(k,'befehl'),e=k.ereignis?.befehl,o=seit(k,'antwort');if(z>12&&o>1.3)return 0;const v=e&&k.e.querySelectorAll('.kreihe button')[e.nr],q=v&&k.rel(v);if(!q)return 0;const x=(q.x+q.r)/2,y=(q.y+q.u)/2,b=(q.r-q.x)/2+3,H=(q.u-q.y)/2+3,um=u=>{u=((u%1)+1)%1;const U=2*(b+H)*2,d=u*U;return d<2*b?[x-b+d,y-H]:d<2*b+2*H?[x+b,y-H+d-2*b]:d<4*b+2*H?[x+b-(d-2*b-2*H),y+H]:[x-b,y+H-(d-4*b-2*H)]}
   if(z<1.1){const a=1-weich((z-.6)/.5);schein(x,y,b*1.3,col,.55*a);for(let n=0;n<5;n++){c.globalAlpha=a*(.6+.4*sin(t*16+n));c.strokeStyle=n%2?'#ffffff':col;c.lineWidth=1.5;c.beginPath();for(let m=0;m<=7;m++){const [X,Y]=um(n/5+t*.35+m*.018);c.lineTo(X+(R(n*9+m+Math.floor(t*22))-.5)*7,Y+(R(n*5+m+Math.floor(t*22))-.5)*7)}c.stroke()}}
   else if(o>12&&z<10){for(let n=0;n<14;n++){const [X,Y]=um(t*.5-n*.008);punkt(X,Y,1.9,1-n/14)}} // wartet auf die Antwort
   if(o<1.3){const f=k.ereignis.antwort.gut?'#78ffcb':'#ff8f7a';schein(x,y,b*1.2,f,.5*(1-o/1.3));c.globalAlpha=1-o/1.3;c.strokeStyle=f;c.lineWidth=2;c.beginPath();c.roundRect(x-b-5*o,y-H-5*o,2*b+10*o,2*H+10*o,H+5*o);c.stroke()}
   return 1
  },
  11(k){ // Umschlag, Lichtpunkt nur bei wirklich neuer Mail
   const m=kDaten.mail,f=feld(k);if(!f||!m||m.fehler)return 0;const neu=seit(k,'mail'),r=f.r*.78,b=r*1.25,H=r*.82,a=m.fehlt?.32:m.anzahl?1:.6,p=klemm(neu/1.1),auf=neu<2?sin(PI*klemm(neu/2)):0
   if(m.anzahl)schein(f.x,f.y,r*2,col,s.licht/100*(.4+.4*auf));c.globalAlpha=a;c.strokeStyle='#e6f3ff';c.lineWidth=max(1.4,r*.07);c.lineJoin='round';c.beginPath();c.roundRect(f.x-b,f.y-H,2*b,2*H,r*.16);c.stroke();c.beginPath();c.moveTo(f.x-b,f.y-H);c.lineTo(f.x,f.y+H*(.16-1.6*auf));c.lineTo(f.x+b,f.y-H);c.stroke()
   if(neu<1.1)for(let n=0;n<12;n++){const u=max(0,weich(p)-n*.02),x=k.w+(f.x-k.w)*u,y=(f.y-H*2.4)+(H*2.4)*u;if(!n)schein(x,y,16,'#ffffff',.8);punkt(x,y,3.6-n*.22,1-n/12,'#ffffff')}return neu<2.1?1:0
  },
  3(k){ // Verlauf der echten CPU-Messwerte
   const f=k.band,l=verlaufCpu;if(f.x1-f.x0<40||l.length<2)return 0;const x0=max(f.x0,f.x1-190),n=38,sch=(f.x1-x0)/(n-1),rutsch=ruhig()?0:1-klemm((performance.now()-verlaufZeit)/4500),y=v=>f.y+9-18*klemm(v/100);c.save();c.beginPath();c.rect(x0,0,f.x1-x0,k.h);c.clip();c.globalAlpha=.85;c.strokeStyle=col;c.lineWidth=1.6;c.lineJoin='round';c.beginPath();l.slice(-n-1).reverse().forEach((v,j)=>{const X=f.x1-(j-rutsch)*sch;j?c.lineTo(X,y(v)):c.moveTo(X,y(v))});c.stroke();c.restore();schein(f.x1-1,y(l.at(-1)),9,col,.7);punkt(f.x1-1,y(l.at(-1)),2.2,1,'#ffffff');return rutsch>.01?40:0
  },
  8(k){ // Stift beim Schreiben, gefaltetes Blatt nach dem Speichern
   const e=k.e.querySelector('.kein input'),f=feld(k),neu=seit(k,'notiz'),tipp=seit(k,'tippen'),schreibt=e&&document.activeElement===e;if(!f||!f.gross&&!schreibt&&neu>1.1)return 0;const r=f.r*.8,p=klemm(neu/1.1),fx=neu<1.1?max(.05,abs(cos(p*PI))):1,X=f.x,Y=f.y
   c.save();c.translate(X,Y);c.scale(fx,1);c.globalAlpha=.75;c.strokeStyle='#e6f3ff';c.lineWidth=max(1.3,r*.07);c.lineJoin='round';const B1=r*.72,H=r*.92;c.beginPath();c.moveTo(-B1,-H);c.lineTo(B1*.45,-H);c.lineTo(B1,-H*.5);c.lineTo(B1,H);c.lineTo(-B1,H);c.closePath();c.moveTo(B1*.45,-H);c.lineTo(B1*.45,-H*.5);c.lineTo(B1,-H*.5);c.stroke()
   const lang=schreibt?klemm((e.value.length%46)/46):1;for(let j=0;j<3;j++){const u=klemm(lang*3-j);if(u>0&&f.gross)linie(-B1*.6,-H*.1+j*H*.34,-B1*.6+B1*1.2*u,-H*.1+j*H*.34,.65,col,max(1.2,r*.06))}c.restore()
   if(schreibt&&f.gross){const j=min(2,Math.floor(lang*3)),u=lang*3-j,x=X-B1*.6+B1*1.2*u,y=Y-H*.1+j*H*.34+(tipp<.12?-1.5:0);if(sin(t*5)>-.2||tipp<.4)linie(x+2,y-r*.13,x+2,y+r*.13,1,'#ffffff',1.6)}
   if(neu<1.1){schein(X,Y,r*2.4,'#79ffdc',.6*(1-p));return 1}return schreibt?33:0
  },
  12(k){ // ein Punkt je Schritt der Routine
   const l=k.lauf,ein=kDaten.routinen?.[0],n=l?.von||ein?.schritte||0,f=feld(k);if(!n||!f)return 0;const m=min(n,12),x1=f.x1-8,x0=max(f.x0+6,x1-(m-1)*(f.gross?26:19)),X=j=>m<2?(x0+x1)/2:x0+(x1-x0)*j/(m-1),nr=l?min(m-1,l.schritt):-1,v=l?nach(k,'schritt',nr,6):0,alt=l?.ende?(jetzt-l.ende)/1000:0
   for(let j=0;j<m;j++){const z=l?.stand[j],farbe=z==='fehler'?'#ff8f7a':z==='fertig'?'#67ffca':col;if(j)linie(X(j-1)+5,f.y,X(j)-5,f.y,.45);punkt(X(j),f.y,f.gross?5:3.8,z||!l?l?1:.6:.38,farbe);if(z==='fehler')ring(X(j),f.y,9,1,.8,'#ff8f7a',1.4)}
   if(l&&!l.ende){const x=X(0)+(X(m-1)-X(0))*(m<2?0:v/(m-1));schein(x,f.y,19+3*sin(5*t),col,.9);punkt(x,f.y,3,1,'#ffffff');return 1}if(alt&&alt>5){k.lauf=null}return l?200:0
  },
  13(k){ // Budgetring und Verlauf aus den gebuchten Kosten
   const S=FL()?.status,q=S?.kosten;if(!q)return 0;const b=S.einstellungen?.budget_usd,v=(q.verlauf||[]).map(Number),hi=max(...v,1e-9),da=v.some(x=>x>0)
   if(da){const x0=k.band.x0,x1=k.band.x1,n=v.length;if(x1-x0>44){c.globalAlpha=.8;c.strokeStyle=col;c.lineWidth=1.5;c.lineJoin='round';c.beginPath();v.forEach((z,j)=>c.lineTo(x0+(x1-x0)*j/(n-1),k.band.y+8-15*z/hi));c.stroke();v.forEach((z,j)=>z>0&&punkt(x0+(x1-x0)*j/(n-1),k.band.y+8-15*z/hi,1.9,1))}}
   const kz=k.rel(k.e.querySelector('.kzahl')),un=k.rel(k.e.querySelector('.spread'));if(b>0&&kz&&un){const R2=min(34,(un.y-kz.y)/2+1),f={x:k.w-18-R2,y:(kz.y+un.y)/2-1,r:R2/.8};const u=nach(k,'q',klemm(q.monat/b),3.5),r=f.r*.8,st=max(2.4,r*.13);ring(f.x,f.y,r,1,.2,col,st);ring(f.x,f.y,r,u,1,q.monat/b>=.8?'#ffad65':col,st);c.globalAlpha=1;c.fillStyle='#e9f5ff';c.font='600 '+max(10,r*.42)+"px 'Segoe UI',Arial,sans-serif";c.textAlign='center';c.textBaseline='middle';const pz=100*q.monat/b;c.fillText((pz>0&&pz<1?'<1':Math.round(pz))+' %',f.x,f.y+1)}return 0
  }
 }
 const sqrt1=x=>Math.sqrt(max(0,1-x*x)),floor5=x=>max(1,Math.floor(x))

 // ---- Ton der eigenen Musik: nur mitlesen, die Wiedergabe bleibt unberührt
 const ton={an:null,feld:null,verbinde(){try{const q=player.captureStream?.();if(!q?.getAudioTracks().length)return;this.ac??=new AudioContext();if(this.ac.state==='suspended')this.ac.resume();this.quelle?.disconnect();this.quelle=this.ac.createMediaStreamSource(q);this.an??=Object.assign(this.ac.createAnalyser(),{fftSize:256,smoothingTimeConstant:.6});this.feld??=new Uint8Array(128);this.quelle.connect(this.an)}catch{this.an=null}},lies(){if(!this.an||player.paused||player.ended)return null;this.an.getByteFrequencyData(this.feld);return this.feld}}
 player.addEventListener('playing',()=>{ton.verbinde();weck(4)});for(const e of ['pause','ended'])player.addEventListener(e,()=>weck(4))
 const verlaufCpu=[];let verlaufZeit=0
 {const m=metrics;metrics=async function(){await m();if(data.source!=='Demo'&&Number.isFinite(data.values?.[0])&&performance.now()-verlaufZeit>1500){verlaufCpu.push(data.values[0]);if(verlaufCpu.length>60)verlaufCpu.shift();verlaufZeit=performance.now();weck(3)}}}

 // ---- Ablauf je Bild
 function weck(i){const k=kacheln.get(i);if(k)k.offen=true}
 function alles(){for(const k of kacheln.values()){k.offen=true;k.mass=false;k.tage=k.tb=undefined}}
 function male(k,i,voll){
  w=k.w;h=k.h;c=k.c;s=E(i);col=s.farbe||cfg.tints[i]||colors[cfg.theme];t=ruhig()?i*3.7:k.zeit;menge=s.teilchen/80*(s.stil==='minimal'?.35:s.stil==='cinematic'?1.5:1)*klemm(quality)*last2()
  c.setTransform(k.d,0,0,k.d,0,0);c.clearRect(0,0,w,h);c.lineCap='round';c.lineJoin='miter';k.regt=false
  if(i&&s.stil!=='minimal'){const f=k.gross||k.band;schein(f.x1-20,k.gross?f.y:0,h*.75,col,s.licht/420)}
  if(s.stil==='holo'){c.globalAlpha=i?.09:.05;c.fillStyle=col;for(let y=(t*7)%4;y<h;y+=4)c.fillRect(0,y,w,1)}
  if(s.stil==='cinematic'&&i)for(let n=1;n<26*menge;n++)punkt((R(n)*w+t*8)%w,R(n+2)*h,1,.42)
  let takt=0;try{takt=BILD[i](k)}catch(f){if(!k.fehler){k.fehler=true;console.error('Kachelbild',i,f)}}
  const a=k.treffer?(jetzt-k.treffer)/1000-.62:-1;if(a>=0&&a<2){const f=k.gross||k.band,[x,y]=i?k.ort&&i===5?k.ort:[(f.x0+f.x1)/2,f.y]:[w*.79,h*.5],p=klemm(a/1.5);if(i){ring(x,y,w*p,1,.6*(1-p));}for(let n=0;n<(k.gross?34:16)*menge;n++){const d=14+p*(40+R(n)*110);punkt(x+cos(n)*d,y+sin(n)*d*.85,1.1+R(n+3)*.8,.8*min(1,p*6)*(1-p))};takt=1}else if(k.treffer&&a>=2)k.treffer=0;else if(k.treffer)takt=1
  if(s.stil==='cinematic'&&i||s.stil==='holo')takt=takt?min(takt,45):45
  if(!s.daten&&i&&!k.treffer&&![5,15,9].includes(i))takt=0
  k.takt=ruhig()?(k.regt?1:0):k.regt?1:takt;k.cv.style.opacity=i?s.staerke/92:min(1,s.staerke/85)
 }
 let kosten=2,takt=8,letztesBild=0;const last2=()=>kosten>6?.45:kosten>4?.7:1
 /** Aus der Hauptschleife, einmal je Bild */
 function bild(z){
  if(document.hidden)return;strahl(z);if(cfg.mode!==0||mini||st.dataset.zieht)return
  takt+=(Math.min(60,z-letztesBild)-takt)*.06;letztesBild=z;const fps=B().gaming?20:B().fps;let d=fps?1000/fps:0;if(d<takt*1.4)d=0; // liegt die Bildrate nah am Takt der Hauptschleife, wird jedes Bild gezeichnet, statt ungleichmäßig auszulassen
  if(z-schuld>250)schuld=z-d;if(d&&z-schuld<d-1.2)return;schuld=d?max(schuld+d,z-d):z // gleichmäßig, ohne Aufholjagd
  const dt=min(.1,(z-letzte)/1000||0);letzte=z;jetzt=z;let n=0;const a=performance.now()
  for(const [i,k] of kacheln){
   if(k.e.hidden||!k.sicht||!E(i).an){if(k.gemalt){k.gemalt=false;k.cv.width=k.cv.height=0;k.grund=k.alt=null}continue}
   const tempo=E(i).tempo/100;k.zeit+=dt*tempo;k.sum=(k.sum||0)+dt;const faellig=k.offen||k.takt&&z-k.zuletzt>=k.takt-1.2;if(!faellig)continue
   const D=min(devicePixelRatio||1,2),W=k.e.clientWidth,H=k.e.clientHeight;if(!W||!H)continue;if(k.w!==W||k.h!==H||k.d!==D||!k.cv.width){k.w=W;k.h=H;k.d=D;k.cv.width=Math.round(W*D);k.cv.height=Math.round(H*D);k.mass=false}if(!k.mass){miss(k);k.tage=k.tb=undefined}
   k.dt=k.gemalt?min(.12,k.sum):0;k.sum=0;k.offen=false;k.zuletzt=z;k.gemalt=true;male(k,i);n++
  }
  if(n)kosten+=(performance.now()-a-kosten)*.05
 }

 // ---- Lichtimpuls vom unteren Knoten auf der Brust zur Kachel
 const sf=document.createElement('canvas');sf.id='strahl';sf.hidden=true;st.append(sf);let ziel=null
 function strahl(z){
  if(!ziel){if(!sf.hidden){sf.hidden=true;sf.width=sf.height=0}return}const d=(z-ziel.z)/1000
  if(d>2.6||ziel.e.hidden||cfg.mode!==0){st.removeAttribute('data-fokus');ziel.e.classList.remove('kaktiv');ziel=null;return}
  if(d>.6&&!ziel.da){ziel.da=true;ziel.e.classList.add('kaktiv')}
  if(d>1.15||!ziel.licht){if(!sf.hidden){sf.hidden=true}return}
  const D=min(devicePixelRatio||1,1.5),W=innerWidth,H=innerHeight;if(sf.hidden||sf.width!==Math.round(W*D)||sf.height!==Math.round(H*D)){sf.width=Math.round(W*D);sf.height=Math.round(H*D);sf.hidden=false}
  const a=$('#avatar').getBoundingClientRect(),b=ziel.e.getBoundingClientRect(),von=[a.x+a.width*.512,a.y+a.height*.737],links=b.x+b.width/2<von[0],nach=[links?b.right-3:b.x+3,b.y+min(b.height*.5,90)];const alt=c;c=sf.getContext('2d');c.setTransform(D,0,0,D,0,0);c.clearRect(0,0,W,H);c.globalCompositeOperation='lighter';const k=ziel.farbe
  for(let n=0;n<56;n++){const q=d/.7-n*.0065;if(q<0||q>1)continue;const [x,y]=himmel.weg(weich(q)*.5+q*.5,von,nach);punkt(x,y,2.9*(1-n/80),(1-n/56)*.85,k);if(!n){schein(x,y,26,k,.95);punkt(x,y,2.4,1,'#ffffff')}}
  if(d<.35)schein(...von,30*(1-d/.35),k,.6);c.globalCompositeOperation='source-over';c=alt
 }
 /** Eine Kachel wurde angesprochen oder bewusst ausgelöst. Klick und die Datenmeldung danach zählen als ein Ereignis. */
 function impuls(i){
  const k=kacheln.get(i),z=performance.now();if(!k||cfg.mode!==0||mini||k.e.hidden||!k.sicht||!E(i).an)return false;if(ruhig()){k.offen=true;return true}
  if(ziel?.i===i&&z-ziel.z<900)return true;if(ziel&&ziel.i!==i)ziel.e.classList.remove('kaktiv')
  const licht=B().strahl&&!ohneAvatar();ziel={i,e:k.e,z:licht?z:z-600,licht,farbe:E(i).farbe||cfg.tints[i]||colors[cfg.theme]};k.treffer=ziel.z;k.offen=true;st.dataset.fokus='1';all('#stage article').forEach(a=>a.classList.toggle('kziel',a===k.e));return true
 }
 const ohneAvatar=()=>{const a=$('#avatar');return !a||!a.getBoundingClientRect().width}

 // ---- Kacheln anmelden
 const groesse=new ResizeObserver(l=>{for(const x of l){const k=kacheln.get(kachelNr(x.target));if(k){k.mass=false;k.offen=true}}}),sicht=new IntersectionObserver(l=>{for(const x of l){const k=kacheln.get(kachelNr(x.target));if(k){k.sicht=x.isIntersecting;k.offen=true}}})
 const inhaltNeu=new MutationObserver(l=>{const da=new Set();for(const x of l){const a=(x.target.nodeType===1?x.target:x.target.parentNode)?.closest?.('#stage article');if(a)da.add(a)}for(const a of da){const k=kacheln.get(kachelNr(a));if(k){k.mass=false;k.offen=true}}})
 for(const a of all('#stage article')){
  const i=kachelNr(a),cv=document.createElement('canvas'),huelle=document.createElement('div');huelle.className='kfx';huelle.ariaHidden='true';huelle.append(cv);a.prepend(huelle);const k={e:a,cv,c:cv.getContext('2d'),zeit:i*5.3,zuletzt:0,takt:0,offen:true,sicht:true,treffer:0};kacheln.set(i,k)
  a.addEventListener('scroll',()=>{huelle.style.transform='translateY('+a.scrollTop+'px)';k.mass=false;k.offen=true},{passive:true});groesse.observe(a);sicht.observe(a);inhaltNeu.observe(a,{childList:true,subtree:true,characterData:true})
 }
 window.addEventListener('scroll',alles,{passive:true});wenig.addEventListener?.('change',()=>stelle())

 /** Einstellungen anwenden */
 function stelle(){
  for(const [i,k] of kacheln){const e=E(i),an=e.an;k.e.classList.toggle('kfxan',an);k.e.classList.toggle('nomaus',!e.maus);k.e.classList.toggle('noglas',!e.glas)}
  alles()
 }
 const tiefe=el=>E(kachelNr(el)).tiefe??cfg.depth
 return {bild,impuls,merk,weck,alles,stelle,E,kacheln,tiefe,ton,cpu:verlaufCpu,get kosten(){return kosten},wetter(x){wetter=x;const k=kacheln.get(0);if(k){k.sonneZeit=0;k.offen=true}},probe(x){probe=x;const k=kacheln.get(0);if(k){k.offen=true;k.sonneZeit=0}},ruhig,
  vorschau(i,cv,auf){ // zeichnet eine Kachel in das Einstellungsfenster
   const k=kacheln.get(i);if(!k||!cv.clientWidth)return;const D=min(devicePixelRatio||1,2);cv.width=k.cv.width||300*D;cv.height=k.cv.height||140*D;const o=k.takt;if(auf)impuls(i);if(k.cv.width){const z=cv.getContext('2d');z.drawImage(k.cv,0,0)}k.takt=o}}
})()
window.leben=leben

// ============================================================ Echte Ereignisse
const pulseAlt=pulse
/** Friday spricht über eine Kachel: Licht läuft dorthin. Ohne Bewegung bleibt das bisherige kurze Aufleuchten. */
pulse=function(i){if(cfg.mode===0&&!mini&&seiteZu(i)){setTimeout(()=>pulse(i),320);return}if(cfg.mode===0&&!mini&&!$('#w'+i)?.hidden&&leben.E(i).an){lightTarget=null;if(leben.impuls(i)){if(innerWidth<901)$('#w'+i).scrollIntoView({behavior:'smooth',block:'nearest'});return}}boost=0;pulseAlt(i);boost=0}
{const einkauf=x=>/^einkauf:/i.test(x.txt),bildVon=()=>({t:new Set(cfg.events.map(o=>o.at+o.txt)),a:cfg.tasks.map(o=>[o.txt,!!o.done,einkauf(o)])});let alt=bildVon()
 /** Vergleicht Termine und Aufgaben mit dem letzten Stand. So löst nur aus, was sich wirklich geändert hat, egal ob per Klick oder Stimme. */
 function listenEreignis(){
  const neu=bildVon();for(const id of neu.t)if(!alt.t.has(id)){leben.merk(1,'termin',{id});leben.impuls(1)}
  for(const [kauf,nr] of [[false,2],[true,7]]){const v=alt.a.filter(x=>x[2]===kauf),n=neu.a.filter(x=>x[2]===kauf),fa=v.filter(x=>x[1]).length,fn=n.filter(x=>x[1]).length
   if(n.length===v.length&&fn>fa){leben.merk(nr,'haken');if(fn===n.length&&nr===2)leben.merk(2,'fertig')}if(kauf&&n.length>v.length)leben.merk(7,'artikel');if(n.length!==v.length||fn!==fa)leben.weck(nr)}
  alt=neu;leben.weck(1)
 }
 const l=lists;lists=function(){l();listenEreignis()};st.addEventListener('change',e=>{if(e.target.closest('#w2,#w7'))setTimeout(listenEreignis,0)})
}
{const startRoh=launch;launch=function(i){leben.merk(5,'favorit',{nr:i});startRoh(i)}}
st.addEventListener('click',e=>{const b=e.target.closest('#w15 .kreihe button');if(b)leben.merk(15,'befehl',{nr:[...b.parentNode.children].indexOf(b),wartet:true})},true)
st.addEventListener('input',e=>{if(e.target.closest('#w8 .kein'))leben.merk(8,'tippen')});for(const x of ['focusin','focusout'])st.addEventListener(x,e=>{if(e.target.closest?.('#w8 .kein'))leben.weck(8)})
/** Zahlen laufen weich zum neuen Wert, am Ende steht immer der genaue */
function zaehle(e,von,bis,text){if(!e||leben.ruhig()||von===bis||!Number.isFinite(von))return;const ende=e.textContent,a=performance.now();(function weiter(){const p=Math.min(1,(performance.now()-a)/900);if(!e.isConnected)return;if(p>=1){e.textContent=ende;return}e.textContent=text(von+(bis-von)*kreis.weich(p));setTimeout(weiter,40)})()}
{const alt={};window.addEventListener('friday-nachricht',({detail:n})=>{
 if(n.type==='antwort'||n.type==='sprich'){const k=leben.kacheln.get(15),b=k?.ereignis?.befehl;if(n.type==='antwort'&&b?.wartet){b.wartet=false;leben.merk(15,'antwort',{gut:n.stimmung!=='fehler'})}}
 if(n.type==='routine_lauf'){const k=leben.kacheln.get(12);if(k){const l=k.lauf?.id===n.id&&!k.lauf.ende&&n.schritt?k.lauf:{id:n.id,von:n.von,stand:[]};k.lauf=l;l.schritt=n.schritt;l.stand[n.schritt]=n.status==='läuft'?undefined:n.status;if(n.status!=='läuft'&&(n.schritt>=n.von-1||n.status==='frage'))l.ende=performance.now();if(!n.schritt&&n.status==='läuft')leben.impuls(12);leben.weck(12)}}
 if(n.type==='status'){const q=n.kosten?.monat,b=$('#w13 .kzahl b');if(alt.q!==undefined&&q!==alt.q){leben.weck(13);zaehle(b,alt.q,q,x=>x.toFixed(2).replace('.',',')+' $')}else leben.weck(13);alt.q=q}
 if(n.type!=='kachel'||n.daten==null)return;const d=n.daten
 if(n.was==='notizen'&&Array.isArray(d)){if(alt.n&&d.length&&d[0].id>(alt.n[0]?.id||0))leben.merk(8,'notiz');alt.n=d;leben.weck(8)}
 if(n.was==='timer')leben.weck(9)
 if(n.was==='nachrichten'&&Array.isArray(d)){const h=d.map(x=>x.titel).join('|');if(alt.h!==h){leben.merk(10,'nachrichten');if(alt.h&&!leben.ruhig())all('#w10 .kmeldung').forEach((e,j)=>e.animate([{opacity:0,translate:'0 7px'},{opacity:1,translate:'0 0'}],{duration:480,delay:120+j*90,fill:'backwards',easing:'cubic-bezier(.2,.8,.2,1)'}));alt.h=h}else leben.weck(10)}
 if(n.was==='mail'&&Number.isFinite(d.anzahl)){if(alt.m!==undefined&&d.anzahl>alt.m)leben.merk(11,'mail');if(alt.m!==undefined)zaehle($('#w11 .kzahl b'),alt.m,d.anzahl,x=>Math.round(x));alt.m=d.anzahl;leben.weck(11)}
 if(n.was==='laufwerke')leben.weck(14);if(n.was==='platten'){const k=leben.kacheln.get(14);k.plattenZeit=performance.now();leben.weck(14)}if(n.was==='routinen')leben.weck(12)
})}
{const modus=mode;mode=function(i,c=true){modus(i,c);if(i===0)leben.alles()};const thema=theme;theme=function(...a){const r=thema(...a);leben.alles();return r};const anordnen=layout;layout=function(){anordnen();leben.alles()}}

// ============================================================ Wetterdaten für das Bild. Eine Abfrage wie bisher, alle 15 Minuten.
$('#date').insertAdjacentHTML('afterend','<small id=wetterart></small>')
function wetterDa(x){leben.wetter(x);const e=$('#weather'),hier=-new Date().getTimezoneOffset()*60;if(x&&e&&Number.isFinite(x.versatz)&&x.versatz!==hier){e.insertAdjacentHTML('beforeend',' · dort <span id=ortszeit></span>');ortszeit()}}
/** Uhrzeit am Ort, wenn dort eine andere Zeitzone gilt */
function ortszeit(){const e=$('#ortszeit'),v=wetterBild?.versatz;if(e&&Number.isFinite(v))e.textContent=new Date(Date.now()+v*1000).toLocaleTimeString('de-DE',{timeZone:'UTC',hour:'2-digit',minute:'2-digit'})+' Uhr'}
setInterval(ortszeit,15000)
if(wetterBild)wetterDa(wetterBild);window.addEventListener('wetter-neu',e=>wetterDa(e.detail))

// ============================================================ Einstellungen: Kacheln → Animationen
let bewegungFuer='alle',vorschauTakt=0
function bewegungFenster(){
 const b=cfg.bewegung,i=bewegungFuer,e=i==='alle'?b.alle:leben.E(i),eigen=i!=='alle'&&b.k[i],r=(k,n,a,z,ein,v)=>'<label>'+n+' <output>'+v+ein+'</output><input type=range min='+a+' max='+z+' value='+v+' data-b='+k+'></label>',h=(k,n)=>'<label>'+n+'<input type=checkbox data-b='+k+' '+(e[k]?'checked':'')+'></label>',wahl=(id,l,v)=>'<select id='+id+'>'+l.map(([w,n])=>'<option value="'+w+'" '+(String(w)===String(v)?'selected':'')+'>'+n+'</option>').join('')+'</select>'
 const html='<div id=bwvor><canvas></canvas><button type=button id=bwzeig>'+I('play')+'Effekt zeigen</button></div><label>Gilt für'+wahl('bwfuer',[['alle','Alle Kacheln'],...KACHELN.filter(k=>kachelListe().includes(k[0])).map(k=>[k[0],k[1]+(b.k[k[0]]?' (angepasst)':'')])],i)+'</label>'
  +h('an','Animation')+'<label>Stil'+wahl('bwstil',[['minimal','Minimalistisch'],['premium','Premium'],['holo','Holografisch'],['cinematic','Cinematic']],e.stil)+'</label>'+r('staerke','Intensität',0,100,' %',e.staerke)+r('tempo','Tempo',25,200,' %',e.tempo)+r('teilchen','Partikel',0,100,' %',e.teilchen)+r('licht','Licht',0,100,' %',e.licht)+r('tiefe','Räumliche Tiefe',0,100,' %',e.tiefe??cfg.depth)
  +'<label>Farbe<span class=row><button type=button id=bwauto '+(e.farbe?'':'hidden')+'>Wie das Design</button><input type=color id=bwfarbe value="'+(e.farbe||cfg.tints[i]||colors[cfg.theme])+'"></span></label>'+h('glas','Glasreflexion folgt der Maus')+h('maus','Kachel neigt sich zur Maus')+h('daten','Bewegung aus echten Daten')
  +(i==='alle'?'<h3>Für alles</h3><label>Bildrate'+wahl('bwfps',[[0,'Adaptiv'],[30,'30 FPS'],[60,'60 FPS'],[120,'120 FPS']],b.fps)+'</label><p class=dim>Mehr als die Bildrate unter Zahnrad → Design → Animation und Leistung geht nicht. </p><button type=button onclick="fpsMessung()">'+I('activity')+'FPS messen</button><label>Lichtverbindung vom Avatar<input type=checkbox id=bwstrahl '+(b.strahl?'checked':'')+'></label><label><span>Gaming-Modus<small style="display:block">Effekte ruhen und sparen Leistung</small></span><input type=checkbox id=bwgaming '+(b.gaming?'checked':'')+'></label>':'')
  +'<div class=tasten><button type=button onclick="kachelFenster()">← Kacheln</button><button type=button id=bwreset>'+(i==='alle'?'Alles zurücksetzen':eigen?'Wieder wie alle':'')+'</button></div>'
 const offen=$('#panel').open&&$('#bwvor'),roll=offen?$('#panel').scrollTop:0;if(offen)$('#content').innerHTML=html;else panel('Animationen',html);if(roll)$('#panel').scrollTop=roll
 if(i!=='alle'&&!eigen)$('#bwreset').hidden=true
 const setze=(k,v)=>{if(i==='alle')b.alle[k]=v;else (b.k[i]??={})[k]=v;save();leben.stelle()}
 all('#content [data-b]').forEach(x=>x.oninput=()=>{const v=x.type==='checkbox'?x.checked:+x.value;setze(x.dataset.b,v);if(x.type==='range')x.previousElementSibling.textContent=v+' %'})
 $('#bwstil').onchange=x=>setze('stil',x.target.value);$('#bwfarbe').oninput=x=>{setze('farbe',x.target.value);$('#bwauto').hidden=false};$('#bwauto').onclick=()=>{setze('farbe','');bewegungFenster()}
 $('#bwfuer').onchange=x=>{bewegungFuer=x.target.value==='alle'?'alle':+x.target.value;bewegungFenster()}
 if($('#bwfps')){$('#bwfps').onchange=x=>{b.fps=+x.target.value;save()};$('#bwstrahl').onchange=x=>{b.strahl=x.target.checked;save()};$('#bwgaming').onchange=x=>{b.gaming=x.target.checked;save();leben.stelle();gaming.zeige()}}
 $('#bwreset').onclick=()=>{if(i==='alle')cfg.bewegung=bewegungPruefe(null,cfg.fps);else delete b.k[i];save();leben.stelle();bewegungFenster()}
 const nr=()=>i==='alle'?kachelListe().find(n=>!kachelEl(n).hidden)??0:i;if(i!=='alle')seiteZu(i);$('#bwzeig').onclick=()=>{const n=nr();if(n===2)leben.merk(2,'haken');if(n===7)leben.merk(7,'artikel');if(n===10)leben.merk(10,'nachrichten');if(n===5)leben.merk(5,'favorit',{nr:0});if(n===8)leben.merk(8,'notiz');leben.impuls(n)}
 clearInterval(vorschauTakt);vorschauTakt=setInterval(()=>{const c=$('#bwvor canvas');if(!c||!$('#panel').open)return clearInterval(vorschauTakt);leben.vorschau(nr(),c)},40);leben.vorschau(nr(),$('#bwvor canvas'))
}
{const alt=kachelFenster;kachelFenster=function(){alt();const t=$('#content .tasten');if(t&&!$('#bwauf'))t.insertAdjacentHTML('afterbegin','<button type=button id=bwauf onclick="bewegungFenster()">Animationen</button>')}}

document.head.insertAdjacentHTML('beforeend',`<style>
.kfx{position:absolute;inset:0;z-index:0;overflow:hidden;border-radius:inherit;pointer-events:none}.kfx canvas{position:absolute;inset:0;width:100%;height:100%;z-index:auto;mask-image:none}
#stage article>:not(.kfx):not(.kweg){position:relative;z-index:2}#stage article:before,#stage article:after{z-index:1}
#stage article:not(.kfxan) .kfx{display:none}#stage .kfxan .weather.accent{visibility:hidden}#stage .kfxan .ktag span svg{opacity:0}#stage #w14.kfxan .meter{background:none;box-shadow:none}#stage #w14.kfxan .meter i{opacity:0}#stage #w13.kfxan .meter{visibility:hidden}
#w0.kfxan #clock,#w0.kfxan small,#w0.kfxan button{text-shadow:0 1px 5px #020a1cd9,0 0 14px #020a1c99}#wetterart{display:block;font-weight:600;color:#e9f4ff;margin-top:.15em}#wetterart:empty{display:none}#w0 .kfx{border-radius:calc(1.6em - 1px)}
#stage .meter i{transition:width .9s cubic-bezier(.3,.7,.2,1)}
#stage article.nomaus{--rx:0deg!important;--ry:0deg!important}#stage article.noglas{--gx:8%!important;--gy:-18%!important}
#stage article{transition:transform .28s ease-out,box-shadow .45s,border-color .45s,background-color 1.1s ease,opacity .45s}
#stage[data-fokus] article:not(.kziel){opacity:.74}#stage article.kaktiv{border-color:var(--t);box-shadow:inset 0 0 26px color-mix(in srgb,var(--t) 20%,transparent),0 0 30px color-mix(in srgb,var(--t) 34%,transparent)}
#strahl{position:fixed;inset:0;width:100%;height:100%;z-index:5;pointer-events:none;mask-image:none}#strahl[hidden]{display:none}
#bwvor{position:relative;height:150px;border-radius:16px;overflow:hidden;border:1px solid #ffffff24;background:#0a152c;margin-bottom:.9em;display:grid;place-items:center}#bwvor canvas{position:absolute;inset:0;height:100%;width:100%;object-fit:contain;mask-image:none;z-index:0}#panel:has(#bwvor) [hidden]{display:none!important}#panel:has(#bwvor) input[type=color]{width:3.2em;height:2em;padding:.2em;border-radius:.6em}#stage #weather{text-align:left}#bwvor button{position:absolute;z-index:1;right:.6em;bottom:.6em;border:1px solid #ffffff2b;background:#0c1934d9;font-size:.88em;padding:.4em .9em;border-radius:2em}
#panel:has(#bwvor){width:min(560px,95vw)}#panel:has(#bwvor)::backdrop{background:#0003;backdrop-filter:none}#panel:has(#bwvor) label input[type=range]{width:46%}#panel:has(#bwvor) output{margin-left:auto;margin-right:.8em;color:#b9c8e0;font-size:.92em}
</style>`)
leben.stelle()
