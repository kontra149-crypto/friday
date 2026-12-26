// Insel: Lage am Bildschirmrand, Klickdurchlass, Zeiger für den Blick, Formen
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {insel,lage,trifft}=require('../insel.cjs'),{inselForm,inselZustand}=require('../app/insel.js'),lies=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8')
const A={x:0,y:0,width:1920,height:1040}
test('Lage: allein in der Mitte, neben einer anderen Insel ohne Überdeckung, nie außerhalb',()=>{
 const m=lage(A,null);eq.equal(m.x+m.width/2,960);eq.equal(m.y,0);eq.equal(m.anker,'m')
 const zu={x:887,y:0,width:146,height:30},offen={x:778,y:0,width:364,height:151},a=lage(A,zu),b=lage(A,offen);eq.deepEqual(a,b);eq.equal(a.anker,'l');eq.ok(a.x>=offen.x+offen.width) // springt nicht, wenn die andere aufklappt
 const r=lage(A,{x:1700,y:0,width:146,height:30});eq.equal(r.anker,'r');eq.ok(r.x+r.width<=1700)
 eq.equal(lage(A,{x:887,y:900,width:146,height:30}).anker,'m') // unten am Rand stört sie nicht
 for(const x of [-500,0,1919,5000]){const l=lage(A,null,x);eq.ok(l.x>=0&&l.x+l.width<=1920)}
 const z=lage({x:1920,y:40,width:2560,height:1400},null,2100);eq.ok(z.x>=1920);eq.equal(z.y,40)
})
test('Trefferfläche mit Rand',()=>{const r={x:10,y:0,width:100,height:30};eq.ok(trifft(r,10,0));eq.ok(!trifft(r,110,10));eq.ok(trifft(r,113,10,6));eq.ok(!trifft(null,1,1))})
test('Form: nur die Maus klappt ganz auf, beim Reden bleibt sie schmal',()=>{
 eq.equal(inselZustand({mood:'idle'}),'ruhe');eq.equal(inselZustand({mood:'talk'}),'rede');eq.equal(inselZustand({mood:'idle',maus:true}),'offen');eq.equal(inselZustand({mood:'idle',tippt:true}),'offen');eq.equal(inselZustand({mood:'talk',maus:true,dialog:true}),'ruhe')
 for(const f of Object.values(inselForm))eq.ok(f.w<=404&&f.h<=190)
})
function welt(t){
 const w={b:{x:100,y:100,width:1500,height:900},sicht:true,klein:false,durch:null,post:[],isDestroyed:()=>false,isVisible:()=>w.sicht,isMinimized:()=>w.klein,getBounds:()=>w.b,setBounds:b=>{w.b=b},setIgnoreMouseEvents:x=>{w.durch=x},setMinimumSize(){},setAlwaysOnTop(){},setSkipTaskbar(){},hide(){w.sicht=false},show(){w.sicht=true},showInactive(){w.sicht=true},webContents:{send:(k,x)=>w.post.push([k,x])}}
 const c={x:500,y:500},d={id:1,workArea:A},datei=path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(),'insel-')),'insel.json'),h={}
 t.mock.timers.enable({apis:['setInterval']})
 const i=insel({ipcMain:{handle:(n,f)=>{h[n]=f}},fs,getWindow:()=>w,datei:()=>datei,screen:{getCursorScreenPoint:()=>({...c}),getDisplayMatching:()=>d,getDisplayNearestPoint:()=>d,getAllDisplays:()=>[d]}})
 return {w,c,i,datei,ruf:(...a)=>h.insel({sender:w.webContents},...a),tick:n=>t.mock.timers.tick(n)}
}
test('Zeiger: folgt auch außerhalb des Fensters, schweigt bei Stillstand und minimiert',t=>{
 const {w,c,i,tick}=welt(t);i.start();tick(16);eq.deepEqual(w.post,[['zeiger',[400,400]]]);tick(160);eq.equal(w.post.length,1)
 c.x=-900;c.y=20;tick(16);eq.deepEqual(w.post[1],['zeiger',[-1000,-80]]);w.klein=true;c.x=5;tick(160);eq.equal(w.post.length,2)
})
test('Klicks neben der Insel gehen durch, darauf nicht. Vollbild versteckt sie, Ende stellt alles zurück',t=>{
 const {w,c,i,ruf,tick}=welt(t);i.start();i.an();ruf('masse',{x:129,y:0,width:146,height:30});tick(16);eq.equal(w.durch,true)
 c.x=w.b.x+200;c.y=10;tick(16);eq.equal(w.durch,false);c.y=60;tick(16);eq.equal(w.durch,true)
 ruf('nachbar',{rect:null,voll:true});eq.equal(w.sicht,true);ruf('nachbar',{rect:null,voll:true});eq.equal(w.sicht,false);ruf('nachbar',{rect:null,voll:false});eq.equal(w.sicht,true)
 ruf('nachbar',{rect:null,voll:true});ruf('nachbar',{rect:null,voll:true});eq.equal(i.aus(),true);eq.equal(w.sicht,false);eq.equal(i.aus(),false);w.show();ruf('nachbar',{rect:null,voll:true});eq.equal(w.sicht,true);eq.equal(w.durch,false);eq.equal(i.aktiv,false)
})
test('Ziehen merkt sich die Stelle und bleibt oben',t=>{
 const {w,c,i,datei}=welt(t);i.an();c.x=w.b.x+202;c.y=10;i.zieh('start');c.x+=300;c.y=500;i.zieh('weiter');i.zieh('ende');eq.equal(w.b.y,0);eq.equal(w.b.x+w.b.width/2,1260);eq.equal(JSON.parse(fs.readFileSync(datei)).mitteX,1260);i.aus();i.an();eq.equal(w.b.x+w.b.width/2,1260)
})
test('Eingebaut: Paket, Brücke, Reihenfolge, Blick wird nicht mehr gelöscht',()=>{
 eq.match(lies('installer/electron-builder.yml'),/- insel\.cjs/);eq.match(lies('preload.cjs'),/'insel'/);const h=lies('app/index.html');eq.ok(h.indexOf('src="insel.js"')>h.indexOf('src="bewegung.js"'));eq.equal((h.match(/if\(!window\.zeigerWelt\)\{cursorTarget=null/g)||[]).length,2);eq.doesNotMatch(lies('app/insel.js'),/overflow:hidden!important/)
})
test('Übergang: Fenster ändert sich nur, während nichts zu sehen ist',()=>{
 const q=lies('app/insel.js').replace(/\r/g,'');for(const [a,b] of [["alt=await weg('translateY(-100%)');st.style.opacity=0","await desk.mini(false)"],["st.style.opacity=0\n   await desk.mini('insel')","await komm('translateY(-100%)',alt)"]]){eq.ok(q.includes(a),a);eq.ok(q.indexOf(b)>q.indexOf(a),b)}
 eq.match(q,/<span>Dynamic Island<\/span>/);eq.match(lies('app/index.html'),/document\.hidden\|\|window\.insel\?\.ruht/);eq.match(lies('main.cjs'),/if\(versteckt\)\{win\.show\(\);win\.focus\(\)\}/)
})
test('Gaming-Knopf: in Zentrale und Dynamic Island, schont die Grafikkarte',()=>{
 const g=lies('app/gaming.js'),h=lies('app/index.html');eq.ok(h.indexOf('src="gaming.js"')>h.indexOf('src="bewegung.js"')&&h.indexOf('src="gaming.js"')<h.indexOf('src="insel.js"'))
 eq.match(g,/id=gamingKnopf data-gaming/);eq.doesNotMatch(g,/sende\(/);eq.match(lies('app/insel.js'),/data-gaming/);eq.match(h,/bewegung\?\.gaming\)limit=Math\.min\(limit,30\)/)
})
