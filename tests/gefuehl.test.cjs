// Gefühle: Zuerst die mitgelieferte Prüfung der Vorlage V6 (test6.cjs), unverändert gegen unsere Fassung. Danach unser Mischer.
const assert=require('node:assert/strict')
const {dialogueMotion:bau,steuerung,pruefe,STANDARD,LISTE,REGLER}=require('../app/gefuehl.js'),M=require('../app/mimik.js'),L=require('../app/laute.js'),test=require('node:test')
const dialogueMotion=(r=Math.random)=>bau(r)
function check(id,key,threshold,extra={}){
 let c=dialogueMotion(()=>.7),v=0
 c.signal(id,0)
 for(let i=0;i<600;i++){
  const p=c.sample(i/120,extra)
  Object.values(p).forEach(n=>assert.ok(Number.isFinite(n)))
  v=Math.max(v,Math.abs(p[key]))
  if(i===599&&key!=='breath')assert.ok(Math.abs(p[key])<.02)
 }
 assert.ok(v>threshold,id+' '+key+' '+v)
}
for(const [id,key] of Object.entries({greet:'smile',listen:'nod',joke:'smile',think:'gaze',ask:'brow',explain:'emphasis',thanks:'smile',sad:'soft',unclear:'tilt',confirm:'nod',idle:'breath',wow:'wide',doubt:'skew',focus:'furrow',joy:'smile'}))check(id,key,.2)
let c=dialogueMotion(()=>.5)
c.signal('greet',0)
for(let i=0;i<120;i++)c.sample(i/120)
assert.ok(c.sample(1).smile>.55)
c.signal('sad',1)
for(let i=120;i<300;i++)c.sample(i/120)
c.signal('thanks',2.5)
for(let i=300;i<1100;i++)assert.ok(c.sample(i/120).smile<.01)
c.signal('greet',10,{preview:true})
for(let i=1100;i<1380;i++)assert.equal(c.sample(i/120,{speaking:true,lip:1}).smile,0)
c.clear();c.signal('thanks',0)
let peaks=0
for(let i=0;i<1200;i++){if(i%120===0)c.signal('thanks',i/120);if(c.sample(i/120).smile>.1)peaks++}
assert.ok(peaks<360)
c.clear();let idleSmiles=0,blinks=0,prev=0
for(let i=0;i<7200;i++){const o=c.sample(i/120);if(o.smile>.01)idleSmiles++;if(prev<.5&&o.blink>=.5)blinks++;prev=o.blink}
assert.equal(idleSmiles,0);assert.ok(blinks>4&&blinks<21)
function maxima(id){
 const ctrl=dialogueMotion(()=>.7),peaks={}
 ctrl.signal(id,0)
 for(let i=0;i<600;i++){
  const pose=ctrl.sample(i/120)
  for(const [k,v] of Object.entries(pose))peaks[k]=Math.max(Math.abs(v),peaks[k]||0)
 }
 return peaks
}
const joy=maxima('joy'),listen=maxima('listen'),thanks=maxima('thanks'),sad=maxima('sad')
assert.ok(joy.part<.09 && joy.smile<.75)
assert.ok(listen.brow>.52 && listen.wide>.60 && listen.down>.5)
assert.ok(thanks.nod>.84)
assert.ok(sad.down>2.7&&sad.soft>.95)

const RUHE={laecheln:.03,brauen:0,ernst:0,zuhoeren:0,schlaf:0}
/** Spielt ein Gesicht ab und ruft je Bild auf, was zu sehen wäre. */
function spiele({signal,hz=60,dauer=4,lage=()=>null,regler=STANDARD,stimmung=()=>'idle',tun={},z=()=>.5,sieh=()=>{}}){
 const S=steuerung(()=>regler,z),G=M.gesicht(z);let t=100
 const los=()=>{for(const [k,f] of Object.entries(tun))if(t-100>=+k){f(S,t);delete tun[k]}}
 if(signal)S.vorschau(signal,t)
 for(let i=0;i<dauer*hz;i++){t+=1/hz;los();G.bild(1/hz,lage(t-100),RUHE,{ausdruck:(dt,l)=>S.bild(t,dt,{...l,stimmung:stimmung(t-100)}),regler});sieh(G,t-100,S)}
 return {S,G}
}
const max=(o,f)=>{let m=0;spiele({...o,sieh:(G,t,S)=>{m=Math.max(m,Math.abs(f(G,t,S)))}});return m}
test('Alle 15 Ausdrücke kommen im Gesicht an und klingen vollständig ab',()=>{
 assert.equal(LISTE.length,15)
 const ist={begruessung:G=>G.gefuehl.laecheln,zuhoeren:G=>G.gefuehl.weit,humor:G=>G.gefuehl.laecheln,nachdenken:G=>G.wort.fuehltX/3,rueckfrage:G=>G.gefuehl.brauen,erklaeren:G=>G.gefuehl.nicken*15,dank:G=>G.gefuehl.sinken/3,mitgefuehl:G=>G.gefuehl.innen,unsicherheit:G=>G.gefuehl.schief,bestaetigung:G=>G.gefuehl.sinken/3,ueberraschung:G=>G.gefuehl.weit,skepsis:G=>G.gefuehl.schief,freude:G=>G.gefuehl.laecheln,konzentration:G=>G.gefuehl.zorn}
 for(const [k,f] of Object.entries(ist)){assert.ok(max({signal:k},f)>.25,k);const {G}=spiele({signal:k,dauer:6});for(const [n,w] of Object.entries(G.gefuehl))if(n!=='aktion')assert.ok(Math.abs(w)<.03,k+' '+n+' '+w)}
 assert.equal(max({signal:'ruhe'},G=>G.gefuehl.laecheln+G.gefuehl.brauen),0)
})
test('Beide Mundwinkel gehen gleich weit: kein einseitiges Lächeln, auch nicht beim Sprechen',()=>{
 const k=L.rechne({text:'Hallo! Schön, dass du da bist. Danke dir.'})
 for(const s of ['begruessung','humor','freude','dank'])assert.equal(max({signal:s,lage:t=>({id:1,kurven:k,t}),dauer:k.dauer},G=>G.uniform[20]+G.mund.grinsen),0)
 assert.match(M.KOPF_V,/nah=\.64;/);assert.doesNotMatch(M.KOPF_V,/a0\.x\*side|side\*a0\.x/)
})
test('Die Lippen gehören der Sprache: M, B und P schließen, auch mitten im Gefühl',()=>{
 const k=L.rechne({text:'Mama bringt mir morgen Blumen. Papa probt.'})
 for(const s of ['ueberraschung','freude','rueckfrage','mitgefuehl']){let zu=0,n=0
  const ohne=[],mit=[];for(const [sig,ziel] of [[null,ohne],[s,mit]])spiele({signal:sig,hz:120,dauer:k.dauer,lage:t=>({id:1,kurven:k,t}),sieh:(G,t)=>{ziel.push(G.mund.spalt);if(sig&&t>.5&&G.sprache.w[L.IX.druck]>.9){n++;if(G.mund.spalt<=ohne[ziel.length-1]+.02)zu++;assert.ok(G.gefuehl.laecheln<.32&&G.gefuehl.winkel<.5,s+' '+G.gefuehl.laecheln+' '+G.gefuehl.winkel)}}})
  assert.ok(n>20&&zu===n,s+' '+zu+'/'+n)
  assert.ok(mit.every((x,i)=>i<60||Math.abs(x-ohne[i])<.2),s+': Mundöffnung unverändert')}
})
test('Gleiche Bewegung bei 60, 120 und 280 Bildern pro Sekunde',()=>{
 const bei=hz=>{let a=0;spiele({signal:'dank',hz,dauer:.7,sieh:G=>{a=Math.max(a,G.gefuehl.sinken)}});return a}
 const x=bei(120);for(const hz of [30,60,280])assert.ok(Math.abs(bei(hz)-x)<.12*x,hz+' '+bei(hz)+' '+x)
})
test('Schnelle Wechsel und Abbruch springen nicht',()=>{
 let alt=null,sprung=0
 spiele({hz:120,dauer:9,tun:Object.fromEntries(['freude','mitgefuehl','ueberraschung','dank','skepsis','humor','konzentration'].map((k,i)=>[i*.6,(S,t)=>S.vorschau(k,t)]).concat([[4.4,(S,t)=>S.stopp(t)]])),
  sieh:G=>{const p=[G.gefuehl.laecheln,G.gefuehl.brauen,G.gefuehl.innen,G.gefuehl.winkel,G.pose.nicken*10,G.pose.neigen*10];if(alt)p.forEach((x,i)=>sprung=Math.max(sprung,Math.abs(x-alt[i])));alt=p}})
 assert.ok(sprung<.13,'größter Schritt je Bild '+sprung)
})
test('Gespräch: Kummer sperrt Lächeln, eine echte Wende hebt es auf, Unsicheres bleibt ruhig',()=>{
 const S=steuerung(()=>STANDARD,()=>.5);S.bild(0,0)
 assert.ok(S.melde({gefuehl:'mitgefuehl',staerke:.8,ernst:true},1));assert.equal(S.melde({gefuehl:'dank'},4),false);assert.equal(S.melde({gefuehl:'freude'},5),false)
 assert.ok(S.melde({gefuehl:'freude',wechsel:true},5.5));assert.equal(S.aktion,'joy')
 assert.equal(S.melde({gefuehl:'freude',sicher:.4},40),false);assert.equal(S.melde({gefuehl:'gibtsnicht'},41),false);assert.equal(S.melde(null,42),false)
})
test('Das Gefühl der Antwort wartet auf den ersten Ton und gehört zu genau dieser Antwort',()=>{
 const S=steuerung(()=>STANDARD,()=>.5);S.bild(0,0)
 S.melde({gefuehl:'freude',wann:'sprechen',lauf:7},1);assert.equal(S.aktion,'idle');assert.equal(S.hoerbar(6,2),false);assert.ok(S.hoerbar(7,2.5));assert.equal(S.aktion,'joy');assert.equal(S.hoerbar(7,3),false)
 S.melde({gefuehl:'freude',wann:'sprechen',lauf:8},20);S.stopp(21);assert.equal(S.hoerbar(8,22),false);assert.equal(S.aktion,'idle')
})
test('Nachdenken und Zuhören weichen einem echten Gefühl und überdecken keines',()=>{
 const S=steuerung(()=>STANDARD,()=>.5);let t=0;const lauf=(bis,stimmung)=>{while(t<bis){t+=1/60;S.bild(t,1/60,{stimmung})}}
 lauf(1.2,'think');assert.equal(S.aktion,'think');assert.ok(S.melde({gefuehl:'erklaeren'},t));assert.equal(S.aktion,'explain')
 S.neu();lauf(30,'idle');S.melde({gefuehl:'mitgefuehl',ernst:true},t);lauf(31.5,'think');assert.equal(S.aktion,'sad')
})
test('Zuhören wiederholt sich unregelmäßig, 60 Sekunden Ruhe bleiben ruhig',()=>{
 let z=1;const zufall=()=>(z=z*16807%2147483647)/2147483647,wann=[];let alt='idle'
 spiele({dauer:90,z:zufall,stimmung:()=>'listen',sieh:(G,t,S)=>{if(S.aktion==='listen'&&alt!=='listen')wann.push(t);alt=S.aktion}})
 const ab=wann.slice(1).map((x,i)=>Math.round((x-wann[i])*10));assert.ok(wann.length>5&&wann.length<17,''+wann.length);assert.ok(new Set(ab).size>ab.length*.6,''+ab)
 let l=0,lid=0,zu=false;spiele({dauer:60,z:zufall,sieh:(G,t,S)=>{assert.equal(S.aktion,'idle');l=Math.max(l,G.gefuehl.laecheln);if(G.k>.5&&!zu)lid++;zu=G.k>.5}})
 assert.equal(l,0);assert.ok(lid>7&&lid<30,'Lidschläge '+lid)
})
test('Regler: Standard ist die Vorlage, Unsinn wird aufgefangen, Aus heißt ruhig, Lippen laufen weiter',()=>{
 assert.deepEqual(pruefe(undefined),JSON.parse(JSON.stringify(STANDARD)));assert.deepEqual(pruefe(JSON.parse(JSON.stringify(pruefe({laecheln:.4,einzeln:{freude:.2}})))).einzeln.freude,.2)
 const p=pruefe({staerke:99,kopf:'x',natur:NaN,einzeln:{dank:-3}});assert.equal(p.staerke,1.5);assert.equal(p.kopf,1);assert.equal(p.natur,1);assert.equal(p.einzeln.dank,0)
 for(const [k] of REGLER)assert.equal(STANDARD[k],1)
 const S=steuerung(()=>pruefe({an:false}),()=>.5);S.bild(0,0);assert.equal(S.melde({gefuehl:'freude'},1),false)
 const k=L.rechne({text:'Hallo Papa'});assert.ok(max({regler:pruefe({an:false}),lage:t=>({id:1,kurven:k,t}),dauer:1},G=>G.mund.spalt)>4)
 assert.ok(max({signal:'freude',regler:pruefe({laecheln:.5})},G=>G.gefuehl.laecheln)<.6*max({signal:'freude'},G=>G.gefuehl.laecheln));assert.equal(max({signal:'dank',regler:pruefe({nicken:0})},G=>G.gefuehl.sinken),0)
})
test('Eine Uhr, eine Schleife: kein eigener Timer, keine zweite Zeichenschleife, keine Anfrage',()=>{
 const q=require('node:fs').readFileSync(__dirname+'/../app/gefuehl.js','utf8');assert.doesNotMatch(q,/requestAnimationFrame|setInterval|setTimeout|fetch\(|WebSocket/)
})
/** Antwort mit Ton: ab 1 s spricht sie n Sekunden lang, gefuehl kommt mit dem ersten Wort. */
function rede(gefuehl,sek,nachher=4,laenge=60){
 const S=steuerung(()=>STANDARD,()=>.5),aus=[];let t=100;S.bild(t,0);S.melde({gefuehl,staerke:.8,wann:'sprechen',lauf:1},t)
 for(let i=0,an=false,zu=false;i<(1+sek+nachher)*60;i++){t+=1/60;const x=t-100;if(x>1&&!an){an=true;S.hoerbar(1,t,laenge)}if(x>1+sek&&!zu){zu=true;S.ende(t)}aus.push({x,...S.bild(t,1/60,{spricht:x>1&&x<1+sek,zu:0,stimmung:'talk'})})}
 return {bei:x=>aus[Math.round(x*60)],aus}
}
test('Nachklang: Das Gefühl bleibt schwach stehen, solange sie spricht, und klingt danach ganz ab',()=>{
 const f=rede('freude',9);assert.ok(f.bei(8).aktion==='idle'&&f.bei(8).laecheln>.08&&f.bei(8).wangen>.25);assert.ok(f.bei(8).wangen<f.bei(2).wangen);assert.ok(f.bei(13.8).laecheln<.05&&f.bei(13.8).wangen<.06,JSON.stringify(f.bei(13.8)))
 const m=rede('mitgefuehl',9);assert.ok(m.bei(8).innen>.3&&m.bei(8).laecheln===0);assert.ok(m.bei(13.8).innen<.03)
 const r=rede('ruhe',9);assert.equal(Math.max(...r.aus.map(x=>x.laecheln+x.innen+x.wangen)),0)
})
test('Witz: Während des Erzählens nur verschmitzt, das Schmunzeln kommt nach der Pointe',()=>{
 const w=rede('humor',5);assert.ok(w.bei(4).laecheln<.2);const nach=Math.max(...w.aus.filter(p=>p.x>6).map(p=>p.laecheln));assert.ok(nach>.4,''+nach)
})
test('Wer länger ausholt, schaut kurz weg und dann wieder her, bei kurzen Antworten nicht',()=>{
 const b=l=>rede('ruhe',5,1,l).aus;assert.ok(Math.max(...b(300).map(p=>Math.abs(p.blickX)))>2);assert.ok(b(300).filter(p=>p.x>2.6).every(p=>Math.abs(p.blickX)<.01));assert.equal(Math.max(...b(60).map(p=>Math.abs(p.blickX))),0)
})
test('Mitgefühl: tiefer Atemzug, schwerere Lider. Ja nickt, Nein schüttelt den Kopf',()=>{
 let s=[0,0],schwer=0;spiele({signal:'mitgefuehl',sieh:G=>{s=[Math.min(s[0],G.gefuehl.seufzer),Math.max(s[1],G.gefuehl.seufzer)];schwer=Math.max(schwer,G.lid.schwer)}});assert.ok(s[1]>.4&&s[0]<-.05&&schwer>.4,s+' '+schwer)
 const wechsel=(text,k)=>{const q=L.rechne({text,salz:3}),z=new Float32Array(L.N),w=[];for(let t=-.2;t<q.dauer;t+=.01){L.lies(q,t,z);w.push(z[IX2[k]])}return w},IX2=L.IX
 const hub=w=>Math.max(...w)-Math.min(...w);assert.ok(hub(wechsel('Nein, das geht heute nicht.','drehen'))>hub(wechsel('Also, das geht heute gut.','drehen'))+.01);assert.ok(Math.max(...wechsel('Ja, das geht heute gut.','nicken'))>.02)
})
test('Haltung: Sie sitzt nicht starr, die Bewegung ist langsam und klein',()=>{
 let z=7;const zufall=()=>(z=z*16807%2147483647)/2147483647;let alt=null,schnell=0,min=9,max=-9;spiele({dauer:120,z:zufall,sieh:G=>{const n=G.pose.neigen;if(alt!==null)schnell=Math.max(schnell,Math.abs(n-alt)*60);alt=n;min=Math.min(min,n);max=Math.max(max,n)}})
 assert.ok(max-min>.012&&max-min<.09,''+(max-min));assert.ok(schnell<.06,''+schnell)
})
test('Lächeln: Augen und Wangen gehen mit, große Freude zeigt Zähne, es kommt schneller als es geht',()=>{
 const zeit=[];let w=0,z=0;spiele({signal:'freude',hz:120,dauer:6,sieh:(G,t)=>{zeit.push([t,G.gefuehl.laecheln]);w=Math.max(w,G.gefuehl.wangen);z=Math.max(z,G.gefuehl.offen)}})
 const hoch=Math.max(...zeit.map(x=>x[1])),an=k=>zeit.find(x=>x[1]>k*hoch)[0],ab=k=>zeit.filter(x=>x[1]>k*hoch).at(-1)[0],auf=an(.9)-an(.1),zu=ab(.1)-ab(.9);assert.ok(hoch>.7&&w>.7&&z>.45,[hoch,w,z]+'')
 assert.ok(auf>.35&&zu>1.3*auf,'auf '+auf+', ab '+zu);assert.ok(max({signal:'mitgefuehl'},G=>G.ausdruck[0])<.2)
 const spaet=[];spiele({signal:'mitgefuehl',sieh:(G,t)=>{if(t>.8&&t<1.8)spaet.push(G.ausdruck[0])}});assert.equal(Math.max(...spaet),0,'im Kummer kein Rest vom Lächeln')
})
test('Grundspannung: In Ruhe steht kein Muskel ganz still, bei „Bewegung aus“ schon, und nichts springt',()=>{
 let z=11;const zufall=()=>(z=z*16807%2147483647)/2147483647,lauf=ruhig=>{const G=M.gesicht(zufall),S=steuerung(()=>STANDARD,zufall),a=[];let sprung=0,alt=null;for(let i=0;i<60*40;i++){G.bild(1/60,null,RUHE,{ruhig,ausdruck:(dt,l)=>S.bild(i/60,dt,l),regler:STANDARD});const p=[G.ausdruck[0],G.ausdruck[3],G.ausdruck[1],G.ausdruck[4]-G.ausdruck[8]];if(alt)p.forEach((x,k)=>{if(k!==2)sprung=Math.max(sprung,Math.abs(x-alt[k]))});alt=p;if(i>300)a.push(p)}
  return {hub:alt.map((_,k)=>Math.max(...a.map(p=>p[k]))-Math.min(...a.map(p=>p[k]))),sprung}}
 const b=lauf(false);assert.ok(b.hub.every(x=>x>.05),b.hub+'');assert.ok(b.sprung<.05,'Schritt '+b.sprung);const r=lauf(true);assert.ok(r.hub[0]<.001&&r.hub[1]<.001&&r.hub[3]<.001,r.hub+'')
})
test('Kopf beim Reden: bleibt nirgends stehen, pendelt nicht und ruckt nicht, auch nicht bei Beginn und Ende',()=>{
 const text='Heute wird es sonnig bei acht Grad, am Nachmittag ziehen ein paar Wolken auf. Du hast um drei einen Termin, vergiss den nicht. Danach hast du frei, und am Abend läuft noch dein Film.'
 const alle=[];for(let s=1;s<6;s++){let z=s*77;const zufall=()=>(z=z*16807%2147483647)/2147483647,k=L.rechne({text,salz:s}),v=[];let alt=null,ruck=0,av=null
  spiele({hz:60,dauer:k.dauer+4,z:zufall,lage:t=>t>2&&t<k.dauer+2.5?{id:1,kurven:k,t:t-2}:null,sieh:(G,t)=>{const p=[G.pose.drehen,G.pose.nicken,G.pose.neigen];if(alt){const w=p.map((x,i)=>(x-alt[i])*60);if(av)w.forEach((x,i)=>ruck=Math.max(ruck,Math.abs(x-av[i])*60));av=w;if(t>2.5&&t<k.dauer+1.5)v.push(p[0])}alt=p}})
  // Wie lange bleibt die Drehung in einem Fenster von 0,3 Grad?
  let lang=0;for(let i=0;i<v.length;i++){let a=v[i],b=v[i],j=i;while(j<v.length&&(a=Math.min(a,v[j]),b=Math.max(b,v[j]),b-a<.0052))j++;lang=Math.max(lang,(j-i)/60)}alle.push(lang);assert.ok(ruck<9,'ruckt '+ruck+' bei '+s)}
 if(process.env.ZEIG)console.log(alle)
 assert.ok(alle.reduce((a,b)=>a+b)/alle.length<1.7,'steht im Schnitt '+alle)
})
test('Lächeln flackert beim Sprechen nicht',()=>{
 const k=L.rechne({text:'Aber bitte, mein bester Papa, probier mal bunte Pommes am Abend.'}),v=[];spiele({signal:'freude',hz:60,dauer:2,lage:t=>({id:1,kurven:k,t}),sieh:(G,t)=>{if(t>.7)v.push(G.ausdruck[0])}})
 assert.ok(Math.min(...v)>.25*Math.max(...v),Math.min(...v)+' '+Math.max(...v))
})
