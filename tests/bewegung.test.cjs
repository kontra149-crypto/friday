// Bewegung in den Kacheln: Sonnenstand, Wetterlage, Timerfarben, Lichtweg, Einstellungen und Schutzregeln
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const lies=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),q=lies('app/bewegung.js'),seite=lies('app/index.html')
const k=vm.createContext({kachelName:i=>i>=0&&i<16?'Kachel '+i:undefined});vm.runInContext(q.slice(q.indexOf('const himmel='),q.indexOf('// ============================================================ Der gemeinsame Ablauf'))+';this.himmel=himmel;this.pruefe=bewegungPruefe',k)
const {himmel:h,pruefe}=k,plan=x=>JSON.parse(JSON.stringify(x))
test('Sonnenstand: bekannte Höhen, Morgen und Abend',()=>{
 const hoch=(z,b,l)=>h.sonne(new Date(z),b,l)
 eq.ok(Math.abs(hoch('2026-06-21T12:00:00Z',52.52,0).alt-60.9)<.5);eq.ok(Math.abs(hoch('2026-12-21T12:00:00Z',52.52,0).alt-14)<.6);eq.ok(Math.abs(hoch('2026-03-20T12:07:00Z',0,0).alt-89.7)<.7) // 90 minus Breite plus Neigung
 eq.equal(hoch('2026-06-21T06:00:00Z',52.5,13.4).morgens,true);eq.equal(hoch('2026-06-21T16:00:00Z',52.5,13.4).morgens,false)
 eq.ok(Math.abs(hoch('2026-12-25T15:00:00Z',51,10).alt)<3,'kurz vor Sonnenuntergang in Mitteleuropa');eq.ok(hoch('2026-12-25T23:00:00Z',51,10).alt<-50)
 eq.ok(hoch('2026-12-25T03:00:00Z',-33.87,151.2).alt>50,'Sydney hat dann Tag: es zählt der Ort, nicht der Computer')
 for(let i=0,v=null;i<1440*2;i++){const a=hoch(+new Date('2026-12-25T00:00Z')+i*60000,51,10).alt;if(v!==null)eq.ok(Math.abs(a-v)<.3,'kein Sprung');v=a}
})
test('Tageszeiten mit den Grenzen der Vorgabe',()=>{
 for(const [alt,m,n] of [[-20,1,'Klare Nacht'],[-6.1,0,'Klare Nacht'],[-5.9,1,'Morgendämmerung'],[-.1,1,'Morgendämmerung'],[.1,1,'Sonnenaufgang'],[7.9,1,'Sonnenaufgang'],[8.1,1,'Sonnig'],[7.9,0,'Sonnenuntergang'],[-.9,0,'Sonnenuntergang'],[-1.1,0,'Abenddämmerung'],[-5.9,0,'Abenddämmerung']])eq.equal(h.phase({alt,morgens:!!m}),n,alt+' '+m)
})
test('Niederschlag, Nebel und Wolken gehen vor Sonne, fehlende Daten behaupten nichts',()=>{
 const tag={alt:30,morgens:true};for(const [c,a,frei] of [[0,'klar',true],[1,'klar',true],[2,'wolkig',true],[3,'bedeckt',false],[45,'nebel',false],[53,'regen',false],[65,'regen',false],[73,'schnee',false],[81,'regen',false],[86,'schnee',false],[95,'gewitter',false],[99,'gewitter',false]]){const l=h.lage(c,5);eq.equal(l.art,a,c);eq.equal(l.frei,frei,c);if(!frei)eq.ok(!/Sonn/.test(h.name(l,tag)),c)}
 for(const c of [undefined,NaN,null]){const l=h.lage(c);eq.equal(l.art,'unbekannt');eq.equal(l.frei,false);eq.equal(h.name(l,tag),'')}
 eq.equal(h.name(h.lage(0,60),tag),'Sonnig, windig');eq.equal(h.lage(73,60).wind,false)
})
test('Timer: Dauer aus dem Namen, Farbe von Eisblau über Violett und Orange zu Rot',()=>{
 eq.equal(h.dauer('10 Minuten'),600);eq.equal(h.dauer('1 Stunde und 30 Minuten'),5400);eq.equal(h.dauer('45 Sekunden'),45);eq.equal(h.dauer('Pizza'),0)
 eq.equal(h.restFarbe(1,'#9fd0ff'),'#9fd0ff');eq.equal(h.restFarbe(.5,'#9fd0ff'),'#d18bff');eq.equal(h.restFarbe(.25,'#9fd0ff'),'#ffaf62');eq.equal(h.restFarbe(0,'#9fd0ff'),'#ff7187')
 const z=f=>[1,3,5].map(i=>parseInt(f.slice(i,i+2),16));for(let i=0,v=null;i<=1000;i++){const f=h.restFarbe(i/1000,'#9fd0ff');eq.match(f,/^#[0-9a-f]{6}$/);if(v)eq.ok(z(f).every((x,j)=>Math.abs(x-z(v)[j])<=6),'weicher Übergang bei '+i);v=f}
})
test('Lichtweg beginnt auf der Brust, endet an der Kachel und bleibt unter dem Gesicht',()=>{
 for(const [b,ho] of [[980,817],[1600,960],[2560,1440],[3440,1440]]){const hoehe=ho*.78,von=[b/2,ho*.09+hoehe*.737];for(const zx of [b*.27,b*.73])for(const zy of [ho*.2,ho*.5,ho*.8]){
  eq.deepEqual(plan(h.weg(0,von,[zx,zy])),von);eq.deepEqual(plan(h.weg(1,von,[zx,zy])),[zx,zy]);for(let i=0;i<=100;i++){const [x,y]=h.weg(i/100,von,[zx,zy]);eq.ok(!(Math.abs(x-von[0])<b*.07&&y<von[1]-hoehe*.2),'Gesicht frei')}}}
})
test('Einstellungen: Vorgaben, Überschreiben je Kachel, Unsinn wird verworfen',()=>{
 const s=pruefe(undefined,60);eq.deepEqual(plan(s),{alle:{an:true,stil:'premium',staerke:85,tempo:100,teilchen:80,licht:75,tiefe:null,farbe:'',glas:true,maus:true,daten:true},k:{},fps:60,gaming:false,strahl:true});eq.equal(pruefe(null).fps,120)
 const x=pruefe({alle:{tempo:9999,stil:'kaputt',farbe:'javascript:',an:false,fremd:1},k:{9:{tempo:10,stil:'holo'},99:{an:false},a:{an:false},3:{quatsch:1}},fps:999,gaming:true,strahl:false})
 eq.equal(x.alle.tempo,200);eq.equal(x.alle.stil,'premium');eq.equal(x.alle.farbe,'');eq.equal(x.alle.an,false);eq.ok(!('fremd' in x.alle));eq.deepEqual(plan(x.k),{9:{stil:'holo',tempo:25}});eq.equal(x.fps,120);eq.equal(x.gaming,true);eq.equal(x.strahl,false)
 eq.deepEqual(plan(pruefe(plan(x))),plan(x),'gespeichert und neu geladen bleibt gleich')
})
test('Ein Ablauf für alles, nichts fängt Klicks ab, kein Netz und kein Befehl beim Zeichnen',()=>{
 eq.ok(!/requestAnimationFrame|fetch\(|XMLHttpRequest|WebSocket|<video|\.mp4/.test(q));eq.ok(!/\bsende\(|kachelTu\(|command\(/.test(q));eq.equal(seite.split('window.leben?.bild(now)').length,2)
 eq.match(q,/\.kfx\{[^}]*overflow:hidden[^}]*pointer-events:none/);eq.match(q,/#strahl\{[^}]*pointer-events:none/);eq.match(q,/prefers-reduced-motion/)
})
test('Augen und Gesicht bleiben unberührt',()=>{
 eq.ok(!/alertness|eyelid|glowPower|focusGoal|smile|drawPortrait|\bfeel\(/.test(q));const licht=seite.split('\n').find(z=>z.includes('gl.uniform1f(brightLoc'));eq.ok(!/boost|leben|lightTarget/.test(licht))
 eq.match(q,/pulseAlt\(i\);boost=0/) // auch das alte Aufleuchten hebt den Avatar nicht mehr an
})
test('Knöpfe rufen window.command auf: „command“ allein ist im Browser eine Eigenschaft des Knopfs',()=>{for(const x of [seite,lies('app/kacheln.js'),lies('app/tag.js'),lies('app/friday-bridge.js')])eq.ok(!/onclick="(?:[^">]*[^.\w">])?command\(/.test(x))})
const m=vm.createContext({});vm.runInContext(lies('app/messung.js').split('const messung=')[0]+';this.w=messWerte',m)
test('FPS-Messung rechnet aus echten Bildabständen',()=>{
 const reihe=(n,d)=>Array.from({length:n},(_,i)=>1000+i*d),a=m.w.werte(reihe(481,1000/120));eq.ok(Math.abs(a.fps-120)<.01&&Math.abs(a.tief-120)<.01);eq.equal(a.bilder,480)
 const z=[...reihe(240,1000/60)];z.push(z.at(-1)+200);const b=m.w.werte(z);eq.ok(b.fps<60&&b.fps>55);eq.ok(Math.abs(b.lang-200)<.01);eq.ok(b.tief<15,'ein Hänger drückt die schwächsten 1 %')
 eq.equal(m.w.werte([1,2]),null);eq.equal(m.w.werte([5,5,5,5]),null);eq.equal(m.w.takt(reihe(200,1000/143.9)),144);eq.equal(m.w.takt(reihe(50,1000/59.94)),60);eq.equal(m.w.takt(reihe(50,100)),10);eq.equal(m.w.takt([]),0)
 eq.match(m.w.urteil([{fps:119},{fps:118}],120),/voll flüssig/);eq.match(m.w.urteil([{fps:119},{fps:95}],120),/kleinen Einbrüchen/);eq.match(m.w.urteil([{fps:40}],120),/langsamer/);eq.match(m.w.urteil([{fps:9}],60),/Zu langsam/)
})
test('CPU-Kurve: Der Zeitgeber ruft die erweiterte Messung auf, nicht die ursprüngliche',()=>{
 const erweitert=[...q.matchAll(/(?:^|[;{])(\w+)=(?:async )?function\(/gm)].map(x=>x[1]);eq.ok(erweitert.includes('metrics'));for(const n of erweitert)eq.ok(!seite.includes('setInterval('+n+',')&&!seite.includes('requestAnimationFrame('+n+')'),n)
})
