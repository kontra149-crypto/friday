// Kacheln: gespeicherte Auswahl, Inhalte, Befehle
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const q=fs.readFileSync(path.join(__dirname,'../app/kacheln.js'),'utf8'),lies=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8')
const teil=(a,b)=>{const i=q.indexOf(a),j=q.indexOf(b,i);eq.ok(i>=0&&j>i,a);return q.slice(i,j)}
function welt(cfg={}){
 const k=vm.createContext({cfg,icons:{},window:{},console,$:()=>null,kachelFenster(){k.auf=true},mode(i){k.cfg.mode=i},zentrale(){k.cfg.mode=0},kachelSchalte(i,an){k.schalt=[i,an]},pulse(i){k.puls=i},blaettere(n){k.blatt=n}})
 vm.runInContext(teil('Object.assign(icons','const kachelEl=')+teil('function kachelBefehl','// ============================================================ Aussehen')+';this.kreis=kreis;this.KACHELN=KACHELN;this.pruefe=kachelPruefe;this.befehl=kachelBefehl;this.liste=kachelListe',k);return k
}
const k=welt({mode:0}),{kreis}=k
test('Feder: kein Überschwingen, gleiches Ergebnis bei 30, 60 und 144 Bildern',()=>{const e=[30,60,144].map(f=>{let x=0,v=0;for(let i=0;i<f;i++){[x,v]=kreis.feder(x,v,1,5,1/f);eq.ok(x<=1+1e-9)}return x});eq.ok(Math.max(...e)-Math.min(...e)<1e-9);eq.ok(e[0]>.95)})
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
test('Umzug von 0.4.9: aus zwei Kachellisten wird eine, eigene Kacheln bleiben',()=>{
 const p=(z,orbit)=>JSON.stringify(k.pruefe({zentrale:z,orbit})),std={l:[0,1,2],r:[3,4,5]}
 eq.equal(p(std,[2,1,0,3,4,5]),JSON.stringify(std)) // nichts verändert
 eq.equal(p(std,[2,1,0,3,5,8,9]),JSON.stringify({l:[0,1,2],r:[3,5,8]}).replace('[0,1,2]','[0,1,2,9]')) // nur im Orbit angepasst: Musik weg, Notizen und Timer dazu
 eq.equal(p({l:[0,2],r:[3,7]},[2,1,0,3,4,5,14]),JSON.stringify({l:[0,2,14],r:[3,7]})) // Zentrale angepasst: Entferntes bleibt weg, Extras aus dem Orbit kommen dazu
 const einmal=k.pruefe({zentrale:std,orbit:[8]});eq.equal(JSON.stringify(k.pruefe(einmal)),JSON.stringify(einmal))
})
test('Einstellungen: Namen der Bereiche bleiben auch im schmalen Fenster sichtbar',()=>{eq.match(lies('app/friday-bridge.js'),/@media\(min-width:681px\)\{#einst nav button span\{display:inline\}\}/)})
test('Designs stehen mit Vorschau in den Einstellungen unter „Design“, nicht mehr unten links',()=>{
 const h=lies('app/index.html'),b=lies('app/friday-bridge.js');eq.ok(!/id=themes|id=themeName|class=thumb/.test(h));eq.match(h,/designWahl\(\)\+'<div id=mon>/);eq.match(b,/\['aussehen','Design','blend'\]/);eq.match(b,/x\.id==='designs'\)\$\('#ausD'\)/);eq.ok(!/>Aussehen</.test(h+b))
})
test('Kein Bild ändert eine Variable an der ganzen Bühne, sonst rechnet der Browser jedes Mal alle Stile neu',()=>{
 const h=lies('app/index.html'),i=h.indexOf('function skyFx('),f=h.slice(i,h.indexOf('\nfunction ',i+20));eq.ok(i>0&&/galaxie\.style\.transform=/.test(f));eq.ok(!/setProperty|\bv\('/.test(f))
})
test('Seiten: Reihenfolge bleibt, keine Kachel fehlt, nichts läuft über',()=>{
 const f=vm.runInNewContext('('+q.slice(q.indexOf('function kachelSeiten'),q.indexOf('/** Läuft eine Spalte über'))+')');const j=x=>JSON.parse(JSON.stringify(x))
 eq.deepEqual(j(f([[0,100],[1,100],[2,100]],320,10)),[[0,1,2]]);eq.deepEqual(j(f([[0,100],[1,100],[2,100]],319,10)),[[0,1],[2]]);eq.deepEqual(j(f([[5,900],[6,50]],300,10)),[[5],[6]]);eq.deepEqual(j(f([],300,10)),[])
 for(let n=1;n<17;n++){const l=Array.from({length:n},(_,i)=>[i,60+i*37%170]),s=f(l,480,12);eq.deepEqual(j(s.flat()),l.map(x=>x[0]));for(const t of s)eq.ok(t.reduce((a,i)=>a+l[i][1]+12,-12)<=480&&t.length)}
})
test('Ziehen misst nur am Anfang und schreibt höchstens einmal je Bild',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','app/index.html'),'utf8').replace(/\r/g,''),i=s.indexOf("window.addEventListener('pointermove',e=>{\n if(!drag)"),z=s.slice(i,s.indexOf('function lasseLos',i));eq.ok(i>0);eq.ok(!/getBoundingClientRect|offsetWidth|layout\(|style\.left/.test(z));eq.match(z,/if\(!drag\.geplant\)/);eq.match(z,/a\.style\.translate=/)
})
test('Feste Plätze: Überdeckung wird erkannt, Berühren zählt nicht, Höhe folgt dem Inhalt',()=>{
 const i=q.indexOf('const ueberlappt='),f=vm.runInNewContext(q.slice(i+17,q.indexOf('\n',i)).replace(/\r/g,''));const r=(x,y,w=200,h=100)=>({x,y,w,h})
 eq.equal(f(r(0,0),r(0,60)),true);eq.equal(f(r(0,0),r(0,100)),false);eq.equal(f(r(0,0),r(195,0)),false,'ein paar Pixel sind keine Überdeckung');eq.equal(f(r(0,0),r(150,50)),true);eq.equal(f(r(0,0),r(500,0)),false)
 eq.match(lies('app/index.html'),/height:p\.g\?p\.h\+'px':'auto'/)
})
test('Hauptprozess: jede Schnittstelle genau einmal angemeldet und in der Vorschaltdatei bekannt',()=>{
 const l=['main.cjs','voice.cjs','update.cjs'].flatMap(f=>[...lies(f).matchAll(/ipcMain\.handle\('(\w+)'/g)].map(m=>m[1]));eq.deepEqual(l.filter((x,i)=>l.indexOf(x)!==i),[]);const p=lies('preload.cjs');for(const x of l)eq.ok(p.includes("'"+x+"'"),x)
})
test('Mitlesen: Datum und Abkürzungen teilen keinen Satz, nichts geht verloren, die Schrift wird nicht dicker',()=>{
 const b=lies('app/friday-bridge.js').replace(/\r/g,''),i=b.indexOf('function satzTeile'),f=vm.runInNewContext('('+b.slice(i,b.indexOf('\n}',i)+2)+')'),j=x=>JSON.parse(JSON.stringify(x))
 const t='Für Musterstadt zeigen die Vorhersagen mildes Wetter, mit Regen am Freitag, dem 25. Dezember. Für Samstag stimmen sie überein. Ob das zutrifft?'
 eq.deepEqual(j(f(t)),['Für Musterstadt zeigen die Vorhersagen mildes Wetter, mit Regen am Freitag, dem 25. Dezember. ','Für Samstag stimmen sie überein. ','Ob das zutrifft?'])
 eq.equal(f('Frag z. B. Dr. Meier. Er weiß es.').length,2);eq.equal(f('Es kostet 3.50 Euro. Gut.').length,2);eq.equal(f('Im Jahr 2026. Danach mehr.').length,2)
 for(const x of [t,'- Eins\n- Zwei am 3. Mai\n\nDrei!','…','Ohne Punkt'])eq.equal(f(x).join(''),x);eq.ok(!/#answer \.jetzt\{[^}]*font-weight/.test(b))
})
test('Neue Kachel: kommt dorthin, wo wirklich Platz ist, zuerst auf Seite 1, nicht immer nach rechts',()=>{
 const f=vm.runInNewContext(q.slice(q.indexOf('function kachelSeiten'),q.indexOf('let kSeite=0'))+';freieStelle'),s=(l,r,p=600)=>[{c:'l',platz:p,hoehen:l},{c:'r',platz:p,hoehen:r}],o=x=>x.c+x.seite+':'+x.nach
 eq.equal(o(f(s([[0,200]],[[3,200],[4,200]]),150,10)),'l0:0');eq.equal(o(f(s([[0,200],[1,200]],[[3,200]]),150,10)),'r0:3')
 eq.equal(o(f(s([[0,200],[1,250]],[[3,200],[4,200],[5,180]]),130,10)),'l0:1','links ist noch Platz, rechts nicht')
 eq.equal(o(f(s([[0,300],[1,250]],[[3,250],[4,300],[5,100]]),200,10)),'l1:1','Seite 1 voll: weiter auf Seite 2, wo mehr frei ist')
 eq.equal(o(f(s([[0,200],[1,500]],[[3,300],[4,280]]),200,10)),'l0:0','Lücke auf Seite 1 vor einer großen Kachel');eq.equal(o(f(s([],[]),100,10)),'l0:null')
})
test('Bearbeiten: Kacheln landen nie übereinander und nie unter der Kopfzeile',()=>{
 const u=q.indexOf('const ueberlappt='),a=q.indexOf('function freierPlatz'),f=vm.runInNewContext(q.slice(u,q.indexOf('\n',u))+'\nconst kreis={TAU:Math.PI*2};'+q.slice(a,q.indexOf('/** Kachel losgelassen',a))+';[freierPlatz,ueberlappt]'),[frei,ueber]=f
 const da=[{x:1087,y:93,w:344,h:203},{x:1087,y:336,w:344,h:214},{x:1087,y:613,w:344,h:135}],p=frei({x:1071,y:27,w:345,h:220},da,1451,888,75);eq.ok(p&&p.y>=75&&!da.some(x=>ueber({...p,w:345,h:220},x)))
 eq.equal(frei({x:0,y:0,w:900,h:800},[{x:500,y:100,w:400,h:700}],1000,850,0),null);eq.doesNotMatch(q,/gewollt/)
 eq.match(q,/if\(edit\)\{if\(!kSeiten\.length\)kSeiten=\[kachelListe\(\)\];kSeiten\.push\(\[\]\)\}/)
})
test('Spalten: keine festen Plätze, Seite bleibt gemerkt, Prüfung bei jeder Änderung',()=>{
 const f=vm.runInNewContext('('+q.slice(q.indexOf('function kachelSeiten'),q.indexOf('/** Läuft eine Spalte über'))+')'),j=x=>JSON.parse(JSON.stringify(x)),ab=o=>i=>o[i]||0
 eq.deepEqual(j(f([[0,100],[1,100],[2,100]],400,10,ab({2:1}))),[[0,1],[2]]);eq.deepEqual(j(f([[0,100],[1,100]],400,10,ab({1:2}))),[[0],[],[1]]);eq.deepEqual(j(f([[0,100],[1,300],[2,100]],320,10,ab({2:1}))),[[0],[1],[2]])
 eq.match(q,/spaltenOrdnen\(\)\r?\n if\(innerWidth/);eq.match(q,/kZiel===null&&stoerer\(\)===undefined/);eq.match(q,/stoerer=\(\)=>\{const l=sichtbare\(\)\.map\(ortVon\)/)
})
test('Spalten gleichen sich aus: Eine zweite Seite gibt es erst, wenn beide Spalten voll sind',()=>{
 const f=vm.runInNewContext('('+q.slice(q.indexOf('function ausgleichen'),q.indexOf('/** Wohin mit einer neuen'))+')'),j=x=>JSON.parse(JSON.stringify(x))
 let n=j(f([[1,104],[2,104],[11,121]],[[3,204],[4,214],[5,136],[6,218]],690,690,13));eq.equal(n.rest,0);eq.deepEqual([...n.l,...n.r].sort((a,b)=>a-b),[1,2,3,4,5,6,11])
 eq.deepEqual(j(f([[1,100]],[[2,100]],300,300,10)),{l:[1],r:[2],rest:0},'passt alles, bewegt sich nichts')
 n=j(f([],[[1,200],[2,200],[3,200]],430,430,10,3));eq.ok(n.r.includes(3)&&n.rest===0,'die gerade abgelegte Kachel bleibt')
 for(let k=0;k<200;k++){const h=()=>90+Math.floor(Math.random()*160),a=Array.from({length:1+k%6},(_,i)=>[i,h()]),b=Array.from({length:k%5},(_,i)=>[20+i,h()]);n=f(a,b,600,600,12);eq.equal(n.l.length+n.r.length,a.length+b.length);eq.equal(new Set([...n.l,...n.r]).size,a.length+b.length)}
})
test('Lücke beim Ziehen: folgt der Kachel, springt nicht hin und her, bleibt in der Spalte',()=>{
 const i=q.indexOf('function lueckePlatz'),f=vm.runInNewContext('const mitteY=r=>r.y+r.h/2;'+q.slice(i,q.indexOf('\n}',i)+2)+';lueckePlatz')
 const h=[100,200,80,150],stelle=k=>{let y=0;return h.map((x,j)=>{if(j===k)y+=130;const o={y,h:x};y+=x+12;return o})} // Lücke von 118 Punkten an Platz k
 let k=0,wechsel=0,alt=0;for(let y=0;y<700;y+=3){const n=f(stelle(k),{y,h:118},k);if(n!==k){wechsel++;eq.ok(n>k)}k=n;eq.equal(f(stelle(k),{y,h:118},k),k,'flattert bei '+y)}
 eq.equal(k,4);eq.equal(wechsel,4);for(let y=700;y>=0;y-=3)k=f(stelle(k),{y,h:118},k);eq.equal(k,0);eq.equal(f([],{y:50,h:100},-1),0)
})
test('Ziehen: keine Hilfslinien in den Spalten, Anziehen ist weich, beim Loslassen gleitet alles',()=>{
 const s=lies('app/index.html');eq.match(s,/drag\.spalte\?x:rastet\(x,xs\)/);eq.match(s,/drag\.ox\+=\(drag\.zx-drag\.ox\)\*k/);eq.match(s,/gleiteKacheln\(alt,false,320\)/);eq.match(q,/duration:dauer\|\|760/)
})
test('Anordnung bleibt bei Neustart, Update und anderer Fenstergröße',()=>{
 eq.match(q,/if\(kZiel!==null&&!verlegt&&!drag&&m\.some/) // Spalten füllt sie nur nach einer eigenen Änderung auf, sonst wechselt keine Kachel die Seite
 eq.match(q,/drag\|\|cfg\.kstand3\)return false/);const h=q.slice(q.indexOf('const BLATT_RUHE'),q.indexOf('function blattMerken'))
 const k=vm.createContext({cfg:{kacheln:{l:[0,1],r:[2]},layout:{},kblatt:{'1900x1000':{k:'',s:[[0,2],[1]]}}},innerWidth:1900,innerHeight:1000,kachelListe:()=>[0,1,2],kLos:new Set(),seiteZeigen(){}})
 vm.runInContext('let kSeiten=[],kStand="";'+h+';this.hole=()=>{kSeiten=[];blattHolen("x",()=>{});return JSON.stringify(kSeiten)};this.schluessel=blattSchluessel',k)
 eq.equal(k.hole(),'[]');k.cfg.kblatt['1900x1000'].k=k.schluessel();eq.equal(k.hole(),'[[0,2],[1]]') // gilt nur für genau diese Kacheln
 k.cfg.kacheln.l=[1,0];eq.equal(k.hole(),'[]');k.cfg.kacheln.l=[0,1];k.innerWidth=1200;eq.equal(k.hole(),'[]')
})
