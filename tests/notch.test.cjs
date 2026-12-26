// Friday in der Notch von EdgeGlass: Protokoll, Verbindung, Zeiger, Bildausschnitt. Dazu Gaming-Knopf und Blick.
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),net=require('node:net'),os=require('node:os')
const {notch,pruefe}=require('../notch.cjs'),{notchAusschnitt}=require('../app/notch.js'),lies=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8')
const warte=ms=>new Promise(f=>setTimeout(f,ms))
test('Protokoll: nur bekannte Befehle, Grenzen für Text und Zahlen',()=>{
 for(const x of ['','{','null','5','"a"','{"op":"loesche"}','{"op":"befehl"}','{"op":"befehl","text":"  "}','{"op":"befehl","text":5}'])eq.equal(pruefe(x),null,x)
 eq.equal(pruefe(JSON.stringify({op:'befehl',text:'a'.repeat(900)})).text.length,500);eq.deepEqual(pruefe('{"op":"mikro","text":"x"}'),{op:'mikro'})
 eq.deepEqual(pruefe('{"op":"sichtbar","an":true,"hoehe":99999,"x":"q"}'),{op:'sichtbar',an:true,kopf:false,hoehe:600,x:null,y:null})
})
test('Ausschnitt: bleibt im Porträt, Kopf ist quadratisch',()=>{for(const k of [true,false]){const a=notchAusschnitt(512,768,k);eq.ok(a.x>=0&&a.y>=0&&a.x+a.w<=512&&a.y+a.h<=768);if(k)eq.equal(a.w,a.h)}})
async function welt(){
 const adresse=process.platform==='win32'?'\\\\.\\pipe\\friday-notch-test-'+process.pid+'-'+Math.random():path.join(fs.mkdtempSync(path.join(os.tmpdir(),'notch-')),'s')
 const w={sicht:true,fokus:true,post:[],drossel:null,ev:{},isDestroyed:()=>false,isVisible:()=>w.sicht,isMinimized:()=>false,isFocused:()=>w.fokus,getBounds:()=>({x:100,y:50}),hide(){w.sicht=false;w.ev.hide?.()},on(n,f){w.ev[n]=f},webContents:{send:(k,x)=>w.post.push([k,x]),setBackgroundThrottling:x=>{w.drossel=x}}}
 const c={x:500,y:500},h={},n=notch({adresse,getWindow:()=>w,zeige(){w.sicht=true},screen:{getCursorScreenPoint:()=>({...c}),screenToDipPoint:p=>({x:p.x/2,y:p.y/2})},ipcMain:{handle:(k,f)=>{h[k]=f}}});n.start();await warte(60)
 const s=net.connect(adresse),zeilen=[];let rest='';s.on('data',d=>{rest+=d;const z=rest.split('\n');rest=z.pop();zeilen.push(...z.map(x=>JSON.parse(x)))});s.on('error',()=>{});await new Promise(f=>s.on('connect',f));await warte(60)
 return {w,c,n,s,zeilen,ruf:(...a)=>h.notch({sender:w.webContents},...a),fremd:(...a)=>h.notch({sender:{}},...a),sage:async x=>{s.write((typeof x==='string'?x:JSON.stringify(x))+'\n');await warte(60)}}
}
test('Verbindung: Zustand, Befehle, Bild nur wenn jemand zusieht, Ende räumt auf',async()=>{
 const {w,c,n,s,zeilen,ruf,fremd,sage}=await welt();try{
  eq.equal(n.verbunden,true);eq.equal(w.drossel,false);ruf('stand',{laune:'talk',text:'Hallo',gaming:true});await warte(40);eq.deepEqual(zeilen.at(-1),{t:'stand',laune:'talk',text:'Hallo',frage:false,gaming:true})
  eq.equal(fremd('stand',{text:'x'}),null);const vor=zeilen.length;ruf('bild',new Uint8Array([1,2]));await warte(40);eq.equal(zeilen.length,vor)
  await sage({op:'sichtbar',an:true,hoehe:150,x:2000,y:40});ruf('bild',new Uint8Array([1,2]));await warte(40);eq.equal(zeilen.at(-1).png,'AQI=')
  w.post.length=0;await sage('kein json');await sage({op:'befehl',text:'Wie spät ist es?'});eq.deepEqual(w.post.filter(x=>x[0]==='notch'),[['notch',{op:'befehl',text:'Wie spät ist es?'}]])
  await sage({op:'fenster'});await warte(80);eq.equal(w.sicht,false);w.post.length=0;c.x=1300;c.y=220;await warte(50);eq.deepEqual(w.post.find(x=>x[0]==='zeiger'),['zeiger',[300,200,1]]) // Abstand zum Gesicht in der Notch
  await sage({op:'fenster'});eq.equal(w.sicht,true);eq.equal(ruf('rein'),true);eq.equal(w.sicht,false)
  s.destroy();await warte(60);eq.equal(n.verbunden,false);eq.equal(w.drossel,false);w.sicht=true;w.ev.show();eq.equal(w.drossel,true);eq.equal(ruf('rein'),false);eq.equal(w.sicht,true)
 }finally{n.ende();s.destroy()}
})
test('X blendet mit EdgeGlass nur aus, das Symbol neben der Uhr bleibt',()=>{const m=lies('main.cjs');eq.match(m,/\(imHintergrund\|\|notch\.verbunden\)&&!beendet\)\{e\.preventDefault\(\);versteckeFenster\(\)/);eq.match(m,/versteckeFenster=\(\)=>\{symbol\(\);win\.hide\(\)\}/);eq.match(m,/x==='verstecken'\)versteckeFenster\(\);if\(x==='zeigen'\)zeigeFenster\(\)/);eq.match(m,/label:'Beenden',click:\(\)=>\{beendet=true;app\.quit/)})
test('Ein ausgeblendetes Fenster kommt ohne Startanimation zurück',()=>{const z=lies('main.cjs').match(/const zeigeFenster=.*/)[0];eq.match(z,/showInactive\(\)/);eq.doesNotMatch(z,/win\.show\(\)/)})
test('Ein zweiter Start endet sofort und öffnet kein Fenster',()=>eq.match(lies('main.cjs'),/requestSingleInstanceLock\(\)\)app\.exit\(0\)/))
test('Endlose Zeile trennt die Verbindung',async()=>{const {n,s,sage}=await welt();try{s.write('x'.repeat(20000));await warte(80);eq.equal(n.verbunden,false)}finally{n.ende();s.destroy()}})
test('Eingebaut: Paket, Brücke, alte Island ist weg, Blick und Gaming-Modus bleiben',()=>{
 eq.match(lies('installer/electron-builder.yml'),/- notch\.cjs/);eq.match(lies('preload.cjs'),/'notch'/);const h=lies('app/index.html');eq.ok(h.indexOf('src="notch.js"')>h.indexOf('src="gaming.js"'));eq.equal((h.match(/if\(!window\.zeigerWelt\)\{cursorTarget=null/g)||[]).length,2)
 for(const f of ['main.cjs','preload.cjs','app/friday-bridge.js','app/gaming.js'])eq.doesNotMatch(lies(f),/insel/i,f);eq.ok(!fs.existsSync(path.join(__dirname,'../app/insel.js')))
 const g=lies('app/gaming.js');eq.match(g,/id=gamingKnopf data-gaming/);eq.doesNotMatch(g,/sende\(/);eq.match(h,/gaming\|\|window\.notch\?\.nur\)limit=Math\.min\(limit,30\)/)
})
