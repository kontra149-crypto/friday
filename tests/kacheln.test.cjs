// Kacheln und Orbit: Bahn, Plätze, gespeicherte Auswahl, Befehle
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const q=fs.readFileSync(path.join(__dirname,'../app/kacheln.js'),'utf8'),lies=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8')
const teil=(a,b)=>{const i=q.indexOf(a),j=q.indexOf(b,i);eq.ok(i>=0&&j>i,a);return q.slice(i,j)}
function welt(cfg={}){
 const k=vm.createContext({cfg,icons:{},window:{},console,$:()=>null,kachelFenster(){k.auf=true},mode(i){k.cfg.mode=i},zentrale(){k.cfg.mode=k.cfg.anordnung},kachelSchalte(i,an){k.schalt=[i,an]}})
 vm.runInContext(teil('Object.assign(icons','const kachelEl=')+teil('function kachelBefehl','// ============================================================ Orbit')+';this.kreis=kreis;this.KACHELN=KACHELN;this.pruefe=kachelPruefe;this.befehl=kachelBefehl;this.liste=kachelListe;this.ring=ring;this.ringSetzen=ringSetzen',k);return k
}
const k=welt({mode:1}),{kreis}=k,TAU=Math.PI*2,F=[[1500,910],[1920,1080],[2560,1440],[3440,1440],[1100,700]]
test('Bahn: vorn unter dem Kinn, hinten hinter dem Kopf, Kacheln immer im Fenster',()=>{
 for(const [b,h] of F){const breit=Math.max(190,b*.23),kachel=breit,m=kreis.mass(b,h,kachel*kreis.VORNE);eq.ok(Math.abs(kreis.punkt(m,Math.PI/2).y-.715*h)<1);eq.ok(Math.abs(kreis.punkt(m,-Math.PI/2).y-.305*h)<1)
  for(let u=0;u<TAU;u+=.02){const p=kreis.punkt(m,u),s=kreis.groesse(p.d,6);eq.ok(p.x-kachel*s/2>0&&p.x+kachel*s/2<b,b+'x'+h+' bei '+u.toFixed(2))}}
})
test('Vorn groß und deutlich, hinten klein und gedämpft, ohne Sprung',()=>{let g=0,d=0;for(let x=-1;x<=1;x+=.01){const s=kreis.groesse(x,6),o=kreis.deckung(x);eq.ok(s>=g-1e-9&&o>=d-1e-9);if(g)eq.ok(s-g<.02&&o-d<.03);g=s;d=o}eq.ok(Math.abs(g-kreis.VORNE)<.01&&d===1);eq.ok(kreis.groesse(-1,6)>.4);eq.ok(kreis.groesse(1,14)<.72)})
test('Feder: kein Überschwingen, gleiches Ergebnis bei 30, 60 und 144 Bildern',()=>{const e=[30,60,144].map(f=>{let x=0,v=0;for(let i=0;i<f;i++){[x,v]=kreis.feder(x,v,1,5,1/f);eq.ok(x<=1+1e-9)}return x});eq.ok(Math.max(...e)-Math.min(...e)<1e-9);eq.ok(e[0]>.95)})
test('Plätze: gleichmäßig, neue Kachel bewegt die anderen kaum',()=>{
 for(const n of [1,2,3,6,9,16]){const p=[...kreis.plaetze(Array.from({length:n},(_,j)=>j*TAU/n+1))].map(x=>((x%TAU)+TAU)%TAU).sort((a,b)=>a-b);for(let i=1;i<n;i++)eq.ok(Math.abs(p[i]-p[i-1]-TAU/n)<1e-9)}
 const alt=Array.from({length:6},(_,j)=>j*TAU/6+2.2),neu=kreis.plaetze([...alt,null]);alt.forEach((a,j)=>eq.ok(Math.abs(neu[j]-a)<TAU/6*.6));eq.equal(kreis.plaetze([]).length,0)
})
test('Gespeicherte Auswahl: Unsinn und Doppeltes fliegt raus, leer darf leer sein',()=>{
 const s=JSON.stringify;for(const x of [undefined,null,5,'x'])eq.equal(s(k.pruefe(x)),s({l:[0,1,2],r:[3,4,5]}))
 eq.equal(s(k.pruefe({l:[0,0,99,'1',8],r:[8,3]})),s({l:[0,8],r:[3]}));eq.equal(s(k.pruefe({l:[],r:[]})),s({l:[],r:[]}));eq.equal(new Set(k.KACHELN.map(x=>x[0])).size,16)
})
test('Befehle für Kacheln, andere Befehle bleiben unberührt',()=>{
 for(const [t,i,an] of [['Füge die Kachel Notizen hinzu',8,true],['Zeige die Einkaufs-Kachel',7,true],['Kachel Timer hinzufügen',9,true],['Entferne die Musik-Kachel',4,false],['Blende die Kachel System aus',3,false],['Nimm die Favoriten-Kachel weg',5,false]]){const w=welt({mode:1});eq.equal(typeof w.befehl(t),'string',t);eq.deepEqual([...w.schalt],[i,an],t)}
 for(const t of ['Öffne Spotify','Lösche alle Timer','Zeige meine Notizen','Musik abspielen','Füge Milch zur Einkaufsliste hinzu'])eq.equal(welt({mode:1}).befehl(t),null,t)
 const w=welt({mode:1});eq.match(w.befehl('Kacheln zeigen'),/Kacheln/);eq.equal(w.auf,true);eq.match(welt({mode:1}).befehl('Füge die Kachel Quatsch hinzu'),/kenne ich nicht/);eq.match(welt({mode:1}).befehl('Füge die Musik-Kachel hinzu'),/ist schon da/)
})
test('Fremde Texte in Kacheln werden immer maskiert',()=>{for(const x of ['n.titel','x.von','x.betreff','n.text','t.name','r.name','p.name','m.fehler','l.fehler'])for(const m of q.matchAll(new RegExp("\\+([\\w(]*"+x.replace('.','\\.')+")\\b",'g')))eq.ok(m[1].startsWith('esc('),m[0])})
test('Eingebunden vor der Anbindung, der Orbit steht schon beim ersten Bild bereit',()=>{const h=lies('app/index.html');eq.equal(h.split('<script src="kacheln.js">').length-1,1);eq.ok(h.indexOf('const orbit={an:false,mix:0,m:null}')<h.indexOf('<script src="kacheln.js">'));eq.match(lies('app/friday-bridge.js'),/kachelBefehl\(q\)/)})
test('Wechsel zwischen Zentrale und Orbit: nur Position und Größe, nichts springt mitten im Flug um',()=>{
 eq.match(q,/#stage\.kruhe aside,#stage\[data-orbit\] aside,#stage\.kruhe article,[^{]*\{transition:none!important\}/) // sonst wechselt die Spaltenbreite erst nach 0,38 s
 const flug=teil(' heimflug(dt){',' male(k,x,y,s,o,dreh,z){');for(const w of ['getBoundingClientRect','offset','innerHTML','.width','.height'])eq.ok(!flug.split('this.beende')[1].slice(60).includes(w),w)
 let v=0,a=0;for(let x=0;x<=1.0001;x+=1/120){const s=kreis.sanft(x);eq.ok(s>=v-1e-9);eq.ok(Math.abs((s-v)-a)<.001);a=s-v;v=s}eq.ok(Math.abs(v-1)<1e-9)
})
test('Umzug von 0.4.9: aus zwei Kachellisten wird eine, eigene Kacheln bleiben',()=>{
 const p=(z,orbit)=>JSON.stringify(k.pruefe({zentrale:z,orbit})),std={l:[0,1,2],r:[3,4,5]}
 eq.equal(p(std,[2,1,0,3,4,5]),JSON.stringify(std)) // nichts verändert
 eq.equal(p(std,[2,1,0,3,5,8,9]),JSON.stringify({l:[0,1,2],r:[3,5,8]}).replace('[0,1,2]','[0,1,2,9]')) // nur im Orbit angepasst: Musik weg, Notizen und Timer dazu
 eq.equal(p({l:[0,2],r:[3,7]},[2,1,0,3,4,5,14]),JSON.stringify({l:[0,2,14],r:[3,7]})) // Zentrale angepasst: Entferntes bleibt weg, Extras aus dem Orbit kommen dazu
 const einmal=k.pruefe({zentrale:std,orbit:[8]});eq.equal(JSON.stringify(k.pruefe(einmal)),JSON.stringify(einmal))
})
test('Spalten und Orbit teilen sich eine Auswahl, auch die Reihenfolge',()=>{
 const w=welt({mode:0,kacheln:{l:[0,1,2,8],r:[3,4]}});eq.deepEqual([...w.ring()],[8,2,1,0,3,4]);w.ringSetzen([2,8,1,0,4,3]);eq.equal(JSON.stringify(w.cfg.kacheln),JSON.stringify({l:[0,1,8,2],r:[4,3]}));eq.deepEqual([...w.ring()],[2,8,1,0,4,3])
 eq.equal(welt({mode:1}).cfg.anordnung,1);eq.equal(welt({mode:4}).cfg.anordnung,0);eq.equal(welt({mode:4,anordnung:1}).cfg.anordnung,1)
 for(const [t,m] of [['Zeige die Kacheln in Spalten',0],['Kacheln im Orbit',1],['Lass die Kacheln im Kreis fliegen',1]]){const w=welt({mode:4});eq.match(w.befehl(t),/^Die Kacheln/,t);eq.equal(w.cfg.mode,m,t)}
 const h=lies('app/index.html'),b=lies('app/friday-bridge.js');eq.match(h,/tags\.forEach\(\(name,i\)=>i===1\|\|/);eq.match(h,/on\('#back',\(\)=>zentrale\(\)\)/);eq.ok(!/if\((?:mini|cfg\.mode>1)\)mode\(0\)/.test(h+b+q),'zurück zur Zentrale behält die Anordnung')
})
test('Designs stehen mit Vorschau in den Einstellungen unter „Design“, nicht mehr unten links',()=>{
 const h=lies('app/index.html'),b=lies('app/friday-bridge.js');eq.ok(!/id=themes|id=themeName|class=thumb/.test(h));eq.match(h,/designWahl\(\)\+'<div id=mon>/);eq.match(b,/\['aussehen','Design','blend'\]/);eq.match(b,/x\.id==='designs'\)\$\('#ausD'\)/);eq.ok(!/>Aussehen</.test(h+b))
})
test('Kein Bild ändert eine Variable an der ganzen Bühne, sonst rechnet der Browser jedes Mal alle Stile neu',()=>{
 const h=lies('app/index.html'),i=h.indexOf('function skyFx('),f=h.slice(i,h.indexOf('\nfunction ',i+20));eq.ok(i>0&&/galaxie\.style\.transform=/.test(f));eq.ok(!/setProperty|\bv\('/.test(f))
})
