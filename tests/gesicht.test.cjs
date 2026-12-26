// Gesicht im Ablauf: gleiche Sprachposition bei jeder Bildrate, ein Lidschlag für beide Augen, alte Ereignisse nach Abbruch, Bildtakt
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),M=require('../app/mimik.js'),L=require('../app/laute.js'),T=require('../app/takt.js')
const {IX}=L,RUHE={laecheln:0,brauen:0,ernst:0,zuhoeren:0,schlaf:0},zz=s=>L.zufall('test',s)
const zeit=t=>({z:[...t],a:[...t].map((_,i)=>i*.075),e:[...t].map((_,i)=>i*.075+.075)}),baue=t=>L.rechne({zeiten:zeit(t),dauer:t.length*.075})
function film(x,fps,von=-.25,bis=x.dauer+.8){const G=M.gesicht(zz(1)),b=[];for(let i=0;i<=(bis-von)*fps+1e-9;i++){const t=von+i/fps;G.bild(1/fps,t<x.dauer+.6?{id:1,kurven:x,t}:null,RUHE);b.push({t,...G.mund,k:G.k})}return b}
test('Sprachposition ist bei 60 und 120 Bildern gleich, auch bei 30 und 144',()=>{
 const x=baue('Mama bringt Papa Blumen. Fünf flinke Vögel.'),a=film(x,120)
 for(const f of [30,60]){const b=film(x,f);for(const p of b){const q=a[Math.round((p.t+.25)*120)];eq.ok(Math.abs(p.t-q.t)<1e-6);for(const k of ['spalt','rund','breit','druck','fv'])eq.ok(Math.abs(p[k]-q[k])<.02,f+' '+k+' bei '+p.t.toFixed(2)+': '+p[k]+' / '+q[k])}}
})
test('Nach ausgelassenen Bildern gilt sofort die aktuelle Stelle, nichts wird nachgespielt',()=>{
 const x=baue('Alle Systeme sind online.'),G=M.gesicht(zz(2)),H=M.gesicht(zz(2));for(let t=-.2;t<.4;t+=1/120){G.bild(1/120,{id:1,kurven:x,t},RUHE);H.bild(1/120,{id:1,kurven:x,t},RUHE)}
 for(let t=.4;t<1;t+=1/120)H.bild(1/120,{id:1,kurven:x,t},RUHE);G.bild(.6,{id:1,kurven:x,t:1},RUHE);H.bild(1/120,{id:1,kurven:x,t:1},RUHE);eq.ok(Math.abs(G.mund.spalt-H.mund.spalt)<.02)
})
test('Steht der Ton, steht auch der Laut',()=>{const x=baue('Guten Abend'),G=M.gesicht(zz(3));for(let t=-.2;t<.35;t+=1/60)G.bild(1/60,{id:1,kurven:x,t},RUHE);const v=G.mund.spalt;for(let i=0;i<40;i++)G.bild(1/60,{id:1,kurven:x,t:.35},RUHE);eq.ok(Math.abs(G.sprache.w[IX.spalt]-L.lies(x,.35,new Float32Array(L.N))[IX.spalt])<1e-3&&Math.abs(v-G.mund.spalt)<1.5)})
test('Abbruch: der Mund geht weich in Ruhe, ohne Sprung',()=>{const x=baue('Aaaaah ja'),G=M.gesicht(zz(4));for(let t=-.2;t<.3;t+=1/120)G.bild(1/120,{id:1,kurven:x,t},RUHE);let v=G.mund.spalt;eq.ok(v>5);for(let i=0;i<90;i++){G.bild(1/120,null,RUHE);eq.ok(Math.abs(G.mund.spalt-v)<1.2);v=G.mund.spalt}eq.ok(v<.1)})
test('Zwei Antworten direkt hintereinander: kein Sprung, Lippenschluss bleibt dicht',()=>{
 const a=baue('Ja aaa'),b=baue('Boss mama'),G=M.gesicht(zz(5));let v=0;for(let t=-.2;t<.3;t+=1/120){G.bild(1/120,{id:1,kurven:a,t},RUHE);v=G.mund.spalt}
 for(let t=-.12;t<.6;t+=1/120){G.bild(1/120,{id:2,kurven:b,t},RUHE);eq.ok(Math.abs(G.mund.spalt-v)<4.8);v=G.mund.spalt;for(const l of b.laute)if(l.zuVon&&t>l.zuVon+.004&&t<l.zuBis-.004)eq.ok(G.mund.spalt<.6,'bei '+t+': '+G.mund.spalt)}
})
test('Lidschlag: rasch zu, kurz geschlossen, weich auf, rund 251 ms',()=>{const f=t=>M.Lid.form(t,[.083,.009,.159]);eq.equal(f(0),0);eq.ok(f(.0415)>.49&&f(.0415)<.51);eq.equal(f(.087),1);eq.ok(f(.17)>0&&f(.17)<1);eq.equal(f(.2511),0);let zu=0,auf=0;for(let t=0;t<.251;t+=.001){if(f(t)>.5)t<.0875?zu++:auf++}eq.ok(auf>zu)})
test('Ein Impuls für beide Augen, unregelmäßig, nie doppelt, auch bei Blicksprüngen',()=>{
 const l=new M.Lid(zz(6)),start=[];let alt=0;for(let i=0;i<120*300;i++){const k=l.bild(1/120,{sprung:i%90===0});eq.ok(typeof k==='number'&&k>=0&&k<=1);if(k>0&&alt===0)start.push(i/120);alt=k}
 const d=start.slice(1).map((t,i)=>t-start[i]);eq.ok(start.length>40&&start.length<160,start.length+'');eq.ok(Math.min(...d)>.7);const m=d.reduce((a,b)=>a+b)/d.length,s=Math.sqrt(d.reduce((a,b)=>a+(b-m)**2,0)/d.length);eq.ok(s>.6,'zu gleichmäßig: '+s)
 // Der Shader bekommt genau einen Lidwert und spiegelt ihn auf beide Augen
 const q=fs.readFileSync(path.join(__dirname,'../app/index.html'),'utf8');eq.equal(q.split('blickF.z*blickF.w').length-1,1);eq.ok(q.includes('d2=P.x*side'))
})
test('Beim Sprechen wartet der Lidschlag auf eine Pause',()=>{let inPause=0,alle=0;for(let s=0;s<30;s++){const l=new M.Lid(zz(100+s));l.faellig=.5;for(let i=0;i<240;i++){const t=i/120,pause=t>1&&t<1.3,n=l.anzahl;l.bild(1/120,{spricht:true,pause});if(l.anzahl>n){alle++;if(pause)inPause++;break}}}eq.equal(inPause,alle)})
test('Blick: Augen zuerst, Kopf folgt ohne Überschwingen, beide kommen an',()=>{for(const fps of [60,120]){const b=new M.Blick();let vor=0,max=0;for(let i=0;i<fps*2;i++){const {augen,kopf}=b.bild(.8,-.3,1/fps);if(i===Math.round(fps*.1)){eq.ok(augen[0]>.55&&kopf[0]<.2,augen[0]+' '+kopf[0])}max=Math.max(max,kopf[0],augen[0]);vor=kopf[0]}eq.ok(max<=.8001);eq.ok(Math.abs(vor-.8)<.01)}})
test('Atem hat echte Ruhephasen und tritt beim Sprechen zurück',()=>{const a=new M.Atem(zz(7));let ruhe=0,max=0;for(let i=0;i<60*40;i++){const v=a.bild(1/60,false);max=Math.max(max,v);if(v<.01)ruhe++}eq.ok(max>.6&&ruhe/60>4);let v=1;for(let i=0;i<180;i++)v=a.bild(1/60,true);eq.ok(v<.02)})

// Lebendigkeit: Kopf, Blick und Lächeln
const lauf=(G,x,bis,fps,tu)=>{for(let i=0;i<=(bis+.25)*fps;i++){const t=-.25+i/fps;G.bild(1/fps,x&&t<x.dauer+.6?{id:1,kurven:x,t}:null,RUHE);tu(t,G)}}
test('Beim Sprechen gehen Kopf, Brauen und Blick mit, ohne zu rucken und ohne auszureißen',()=>{
 for(const [text,s] of [['Guten Abend. Schön, dass du da bist! Was kann ich heute für dich tun?',1],['Morgen wird es kalt, aber sonnig. Um drei hast du einen Termin, und danach ist noch genug Zeit für einen Kaffee.',2],['Leider hat das nicht geklappt. Die Verbindung wurde unterbrochen.',3]]){
  const x=L.rechne({text,salz:s}),G=M.gesicht(zz(20+s)),m={drehen:[9,-9],nicken:[9,-9],neigen:[9,-9],brau:[9,-9]};let alt=null,blicke=0,bx=0
  lauf(G,x,x.dauer,120,(t,g)=>{const p={...g.pose,brau:g.uniform[9]};for(const k in m)m[k]=[Math.min(m[k][0],p[k]),Math.max(m[k][1],p[k])]
   if(alt)for(const k of ['drehen','nicken','neigen'])eq.ok(Math.abs(p[k]-alt[k])*120<.75,k+' ruckt bei '+t.toFixed(2)+': '+Math.abs(p[k]-alt[k])*120)
   if(Math.abs(g.wort.blickX-bx)>.3){blicke++;bx=g.wort.blickX}alt=p})
  const w=k=>m[k][1]-m[k][0];eq.ok(w('nicken')>.02&&w('drehen')>.03,text+' '+w('nicken')+' '+w('drehen'));eq.ok(w('brau')>.08);eq.ok(blicke>3)
  eq.ok(Math.max(...m.drehen.map(Math.abs))<.11&&Math.max(...m.nicken.map(Math.abs))<.078&&Math.max(...m.neigen.map(Math.abs))<.07)
 }
})
test('Nach dem Satz klingt das Lächeln aus, statt wegzufallen, und das Gesicht kommt zur Ruhe',()=>{
 const x=L.rechne({text:'Schön, dass du da bist!',salz:1}),G=M.gesicht(zz(31));let alt=null,ende=0,spaet=0
 lauf(G,x,x.dauer+4,120,(t,g)=>{const v=g.uniform[8];if(alt!==null&&t>x.dauer)eq.ok(Math.abs(v-alt)*120<2.2,'Sprung bei '+(t-x.dauer).toFixed(2)+': '+Math.abs(v-alt)*120);alt=v;if(Math.abs(t-x.dauer-.75)<.005)ende=v;if(t>x.dauer+3.5)spaet=Math.max(spaet,v)})
 eq.ok(ende>.1,'0,75 s danach '+ende);eq.ok(spaet<ende,'später '+spaet)
})
test('In Ruhe schwebt der Kopf nur minimal, Zuhören nickt ab und zu, bei „Bewegung aus“ und im Schlaf steht er',()=>{
 const spanne=(st,opt={})=>{const G=M.gesicht(zz(41));let a=9,b=-9,l=0;for(let i=0;i<60*150;i++){G.bild(1/60,null,{...RUHE,...st},opt);if(i>300){a=Math.min(a,G.pose.nicken);b=Math.max(b,G.pose.nicken)}l=Math.max(l,G.mund.laecheln)}return [b-a,l]}
 const [r,l]=spanne({});eq.ok(r>.002&&r<.02,'Ruhe '+r);eq.ok(l>.2,'ein kleines Lächeln zwischendurch: '+l);eq.ok(spanne({zuhoeren:1})[0]>.018);eq.ok(spanne({},{ruhig:true})[0]<1e-6);eq.ok(spanne({schlaf:1})[0]<.001)
})
test('Mundöffnung läuft weich aus, statt am Anschlag stehen zu bleiben',()=>{const x=baue('Aaaaah ja'),v=[];for(let i=0;i<x.n;i++)v.push(x.k[i*x.N+IX.kiefer]);const m=Math.max(...v);eq.ok(m<1.37);eq.ok(v.filter(k=>k===m).length<4)})

// Tonwerk mit nachgestellter Tonausgabe
function werk(){
 const uhr={t:0};class AC{constructor(){this.state='running';this.outputLatency=.04;this.destination={}}get currentTime(){return uhr.t}createGain(){return{gain:{setTargetAtTime(){}},connect(){}}}async decodeAudioData(b){return{duration:1,sampleRate:16000,getChannelData:()=>new Float32Array(16000)}}createBufferSource(){const q={connect(){},start(){},stop(){},onended:null};uhr.q=q;return q}}
 const lauf=[],k=vm.createContext({window:{addEventListener(){}},document:{getElementById(){}},console,setTimeout,clearTimeout,performance:{now:()=>uhr.t*1000},AudioContext:AC,Float32Array,mimik:{rechne:a=>new Promise(ja=>lauf.push({a,ja}))}})
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../app/voice.js'),'utf8')+';this.st=sprachTon;this.ausgleich=tonAusgleich',k);return {uhr,lauf,st:k.st,ausgleich:k.ausgleich}
}
test('Jeder Satz klingt gleich laut: laute werden leiser, leise lauter, nichts übersteuert',()=>{
 const {ausgleich}=werk(),sr=44100,satz=(h,pause=0)=>Float32Array.from({length:sr*(1+pause)},(_,i)=>i<sr?h*Math.sin(i*.05):0),laut=(x,g)=>g*Math.sqrt(x.slice(0,sr).reduce((a,v)=>a+v*v,0)/sr)
 for(const h of [.06,.12,.3,.38]){const x=satz(h),g=ausgleich(x,sr);eq.ok(Math.abs(laut(x,g)-.1)<.004,h+': '+laut(x,g))}
 eq.ok(Math.abs(ausgleich(satz(.2,3),sr)-ausgleich(satz(.2),sr))<.03,'Pausen zählen nicht')
 const knall=satz(.05);for(let i=0;i<9;i++)knall[i*4000]=.9;eq.ok(ausgleich(knall,sr)*.9<=.951)
 eq.equal(ausgleich(new Float32Array(sr),sr),1);eq.equal(ausgleich(new Float32Array(3),sr),1);eq.ok(ausgleich(satz(.001),sr)<=2.5)
})
const gleich=()=>new Promise(r=>setImmediate(r)),kurve={dauer:1}
test('Verspätete Lautkurven einer abgebrochenen Antwort werden verworfen',async()=>{
 const {uhr,lauf,st}=werk(),alt=st.spiele(new ArrayBuffer(8),{text:'alt'});await gleich();eq.equal(lauf.length,1);st.stopp();lauf[0].ja({...kurve,name:'alt'});eq.equal(await alt,false);eq.equal(st.lage(),null);eq.equal(st.aktiv,false)
 st.spiele(new ArrayBuffer(8),{text:'neu'});await gleich();lauf[1].ja({...kurve,name:'neu'});await gleich();await gleich();uhr.t+=.4;eq.equal(st.lage().kurven.name,'neu');st.stopp();eq.equal(st.lage(),null)
})
test('Ausgabelatenz steckt genau einmal in der Sprachposition',async()=>{const {uhr,lauf,st}=werk();uhr.t=5;st.spiele(new ArrayBuffer(8),{text:'x'});await gleich();lauf[0].ja(kurve);await gleich();await gleich();uhr.t=5.53;eq.ok(Math.abs(st.lage().t-(5.53-.04-5.03+.012))<1e-6)})
test('Der Text geht mit zur Ausrichtung, wenn die Stimme keine Zeiten liefert',async()=>{const {lauf,st}=werk();st.spiele(new ArrayBuffer(8),{text:'Guten Abend'});await gleich();eq.equal(lauf[0].a.text,'Guten Abend');eq.equal(lauf[0].a.zeiten,null)})

test('Bildtakt: fester Teiler je Monitor, nie 240 Bilder erzwungen',()=>{for(const [hz,ziel,soll] of [[60,120,1],[120,120,1],[144,120,1],[165,120,1],[240,120,2],[120,60,2],[144,24,6]]){const t=new T.Takt();t.monitor=hz;let n=0;for(let i=1;i<=hz*4;i++)if(t.schlag(i*1000/hz,ziel)&&i>hz*2)n++;eq.equal(t.teiler,soll,hz+'/'+ziel);eq.ok(Math.abs(n/2-hz/soll)<=1)}})
test('Bildtakt: bei Aussetzern erst Hintergrund, dann 60; kein ständiges Hin und Her',()=>{
 const t=new T.Takt();t.monitor=120;let z=0;const lauf=(s,abstand)=>{for(let i=0;i<s*1000/abstand;i++){z+=abstand;if(t.schlag(z,120))t.bild(z,3)}};lauf(6,8.333);eq.equal(t.stufe,0);const w=[];for(let i=0;i<8;i++){lauf(3,16.67);w.push(t.stufe)}eq.deepEqual([...new Set(w)].sort(),[...new Set(w)]);eq.equal(t.stufe,3);lauf(10,8.333);eq.equal(t.stufe,3)
})
test('Bildtakt: Bei 280 Hz kostet ein Takt Verspätung keine Partikel, echte Aussetzer schon',()=>{
 const lauf=(hz,teiler,spaet,anteil)=>{const t=new T.Takt();t.monitor=hz;t.hz=hz;t.teiler=teiler;let z=1000;for(let i=0;i<4000;i++){z+=1000/hz*(teiler+(i%10<anteil*10?spaet:0));t.bild(z,2)}return t.stufe}
 eq.equal(lauf(280,2,1,.3),0,'ein Takt später');eq.ok(lauf(280,2,2,.3)>0,'zwei Takte später');eq.ok(lauf(120,1,1,.3)>0,'ausgelassenes Bild bei 120 Hz')
})
test('Zeichencode des Mundes: jede eigene Funktion steht vor ihrer ersten Benutzung',()=>{ // GLSL kennt kein Vorgreifen; sonst fällt Friday still auf den alten Mund zurück
 const q=fs.readFileSync(path.join(__dirname,'../app/mimik.js'),'utf8'),teil=n=>{const a=q.indexOf('const '+n+'=`')+n.length+8;return q.slice(a,q.indexOf('`',a)).replace(/\/\/[^\n\r]*/g,'')}
 for(const n of ['MUND_V','MUND_F']){const s=teil(n),re=/\b(?:float|vec[234]|void|mat[234])\s+(\w+)\s*\([^)]*\)\s*\{/g;let m,z=0;while(m=re.exec(s)){z++;const erste=s.search(new RegExp('\\b'+m[1]+'\\s*\\('));eq.ok(erste>=m.index,n+': '+m[1]+' wird vor der Vereinbarung benutzt')}eq.ok(z>2,n)}
})
test('Betonung: ein langes a öffnet deutlich weiter als ein kurzes, Zungenlaute bleiben eng, das Kinn geht mit',()=>{
 const lies=(x,l,k)=>{const v=new Float32Array(x.N),o=x.laute.find(p=>p.l===l),a=[];for(let t=o.von;t<=o.bis;t+=.005){L.lies(x,t,v);a.push(v[IX[k]])}return a},mit=(d)=>L.rechne({zeiten:{z:[...'tat'],a:[0,.08,.08+d],e:[.08,.08+d,.16+d]},dauer:.2+d})
 const kurz=mit(.05),lang=mit(.2),a=x=>x.laute.find(p=>/^[aA]$/.test(p.l)).l,gk=Math.max(...lies(kurz,a(kurz),'spalt')),gl=Math.max(...lies(lang,a(lang),'spalt'))
 eq.ok(gl>gk*1.25,'kurz '+gk+', lang '+gl);eq.ok(gl>10,'lang '+gl);eq.ok(Math.min(...lies(lang,'t','spalt'))<gl*.45)
 eq.ok(Math.max(...lies(lang,a(lang),'kiefer'))>.55,'Kiefer');eq.ok(Math.max(...lies(lang,a(lang),'kiefer'))>Math.max(...lies(kurz,a(kurz),'kiefer'))*1.2)
})
test('Ruhiger Mund: große Öffnungen werden gestaucht, kleine bleiben, M schließt ganz, die Breite springt nicht',()=>{
 const x=L.rechne({text:'Heute wird es sonnig, am Nachmittag ziehen ein paar Wolken auf.',salz:3}),G=M.gesicht(zz(9));let weit=0,roh=0,zu=9,breite=[9,-9]
 lauf(G,x,x.dauer,120,(t,g)=>{const w=g.sprache.w;weit=Math.max(weit,g.mund.spalt);roh=Math.max(roh,w[IX.spalt]);if(w[IX.druck]>.9)zu=Math.min(zu,g.mund.spalt);if(w[IX.spalt]>1&&w[IX.spalt]<3)eq.ok(g.mund.spalt>.9*w[IX.spalt]);const b=.05*g.mund.breit-.105*g.mund.rund;breite=[Math.min(breite[0],b),Math.max(breite[1],b)]})
 eq.ok(roh>20&&weit<17&&weit>12,roh+' '+weit);eq.ok(zu<.05,'zu '+zu);eq.ok(breite[1]-breite[0]<.09,'Breite '+breite)
})
test('Relief: Licht und Verschiebung der Haut entstehen aus derselben Höhe',()=>{eq.match(M.KOPF_V,/float relief\(float x,float y\)/);eq.match(M.KOPF_V,/h0\*\(\.7\*\(motion\.x\+poseNeu\.x\)/);eq.ok(M.KOPF_V.indexOf('float relief')<M.KOPF_V.indexOf('vec3 mimikNeu'))})
test('Beim Reden blickt sie freundlich: innere Brauen leicht oben, keine gespannte Stirn',()=>{
 const S=require('../app/gefuehl.js'),x=L.rechne({text:'Der Drucker hat zwei Düsen und ist geschlossen.',salz:2}),G=M.gesicht(zz(12)),s=S.steuerung(()=>S.STANDARD,zz(13));let t=50,innen=0,zorn=0,n=0
 for(let i=0;i<x.dauer*60;i++){t+=1/60;G.bild(1/60,{id:1,kurven:x,t:i/60},RUHE,{ausdruck:(d,l)=>s.bild(t,d,{...l,stimmung:'talk'}),regler:S.STANDARD});if(i>90){innen+=G.ausdruck[2];zorn=Math.max(zorn,G.ausdruck[5]);n++}}
 eq.ok(innen/n>.1,'innen '+innen/n);eq.ok(zorn<.06,'Stirn '+zorn)
})
test('Kinn gleitet vor dem Hals: Unter der Kieferkante endet die Bewegung, und das Netz überschlägt sich nicht',()=>{
 const m=M.KOPF_V.match(/unter=y-\(229\.5-\.0052\*ax\*ax\),gesichtW=1\.-smoothstep\(1\.,3\.\+max\(5\.,([\d.]+)\*lower\)\+16\./);eq.ok(m,'Kante fehlt')
 const ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
 for(const lower of [.1,.3,.5,.75,.95]){const hub=25*lower,w=y=>1-ss(1,3+Math.max(5,m[1]*lower),y-229.5);let alt=-1e9
  for(let y=200;y<300;y+=.5){const neu=y+hub*w(y);eq.ok(neu>alt,'überschlägt sich bei '+lower+' / '+y);alt=neu}
  eq.equal(w(229.5),1);eq.equal(w(229.5+45),0,'Hals steht')}
 eq.doesNotMatch(M.KOPF_V,/sehne\*jaw/)
})
test('Tiefe: Relief und Formlicht sind eingebaut, begrenzt und lassen Mund, Augen und Lider in Ruhe',()=>{
 const T=require('../app/tiefe.js'),h=fs.readFileSync(path.join(__dirname,'../app/index.html'),'utf8');eq.ok(h.indexOf('src="tiefe.js"')>0&&h.indexOf('src="tiefe.js"')<h.indexOf('src="voice.js"'))
 for(const x of ['${tiefe.FRAG}','${tiefe.FORM}'])eq.equal(h.split(x).length,2,x)
 eq.match(T.FRAG,/clamp\(s\/\(m\+\.12\),-\.34,\.30\)/);eq.match(h,/plastisch\(base,uv0,\(1\.-\.8\*exp\(.*\(1\.-\.75\*openEye\)\*\(1\.-kB/);eq.match(h,/lichtW=vec2\(-\.42-5\.5\*yaw/)
 const s=fs.readFileSync(path.join(__dirname,'../app/tiefe.js'),'utf8');eq.doesNotMatch(s,/Date|performance|random/,'ruhiges Bild ohne Flimmern')
})
test('Mundtiefe: Glanz wandert mit Kopf und Öffnung, Lippen sind rund schattiert und nicht knallig',()=>{
 const q=fs.readFileSync(path.join(__dirname,'../app/mimik.js'),'utf8'),h=fs.readFileSync(path.join(__dirname,'../app/index.html'),'utf8')
 eq.match(q,/cx=-5\.-120\.\*kopf\.x,cn=.*\*auf/);eq.equal(q.split('lippentiefe(lippenfarbe(').length,3,'beide Lippenteile');eq.match(q,/uniform vec4 m0;uniform vec2 kopf;/);eq.match(q,/gB\(x\/33\.,\(y-177\.\)\/7\.5\)/)
 eq.ok(+h.match(/rot:(\.\d+),/)[1]<.4)
})
