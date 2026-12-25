// Temperaturen: Auswertung und Einrichtung, ohne echtes Windows
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),S=require('../sensoren.cjs')
const baum=JSON.parse(fs.readFileSync(path.join(__dirname,'lhm.json'),'utf8')),leer={cpu:null,gpu:null,ram:null,platte:null}
const intel=n=>({Children:[{ImageURL:'images_icon/cpu.png',Children:n.map(([Text,Value])=>({Text,Value}))}]})
test('Je Bauteil der richtige Wert, keine Grenzwerte, eigene Grafikkarte vor der eingebauten',()=>{
 eq.deepEqual(S.ausLhm(baum),{cpu:61.5,gpu:71,ram:45.8,platte:41});for(const x of [null,{},[],{Children:null},{Children:[1,'x',null]}])eq.deepEqual(S.ausLhm(x),leer)
 eq.equal(S.ausLhm(intel([['CPU Core #1','66,0 °C'],['CPU Core #1 Distance to TjMax','40,0 °C'],['Core Average','60,0 °C'],['CPU Package','68,0 °C']])).cpu,68)
 eq.equal(S.ausLhm(intel([['CPU Package','154.4 °F']])).cpu,null)
})
test('Einstellungen: nur die nötigen Schalter, vorhandene bleiben',()=>{
 const o=fs.mkdtempSync(path.join(os.tmpdir(),'lhm-')),exe=path.join(o,'LibreHardwareMonitor.exe'),k=path.join(o,'LibreHardwareMonitor.config');S.stelleEin(exe);let t=fs.readFileSync(k,'utf8')
 eq.match(t,/<add key="runWebServerMenuItem" value="true" \/>/);eq.match(t,/^<\?xml/);eq.equal(t.split('<add ').length-1,5)
 fs.writeFileSync(k,'\uFEFF<?xml version="1.0" encoding="utf-8"?><configuration><appSettings><add key="hddMenuItem" value="false" /><add key="runWebServerMenuItem" value="false" /></appSettings></configuration>');S.stelleEin(exe);S.stelleEin(exe);t=fs.readFileSync(k,'utf8')
 eq.match(t,/hddMenuItem" value="false"/);eq.equal(t.split('runWebServerMenuItem').length-1,1);eq.match(t,/runWebServerMenuItem" value="true"/)
})
test('Findet das Programm im Ordner des Windows-Paketmanagers',()=>{
 const o=fs.mkdtempSync(path.join(os.tmpdir(),'wg-')),p=path.join(o,'Microsoft','WinGet','Packages','LibreHardwareMonitor.LibreHardwareMonitor_Microsoft.Winget.Source_8wekyb3d8bbwe');eq.equal(S.finde({LOCALAPPDATA:o}),null);fs.mkdirSync(p,{recursive:true});fs.writeFileSync(path.join(p,'LibreHardwareMonitor.exe'),'');eq.equal(S.finde({LOCALAPPDATA:o}),path.join(p,'LibreHardwareMonitor.exe'))
})
function welt(o={}){
 const w={rufe:[],texte:[],da:!!o.da,laeuft:!!o.laeuft,web:!!o.web},s=S.sensoren({platform:'win32',melde:x=>w.texte.push(x.text),warte:async()=>{},suche:()=>w.da?'C:\\x\\LibreHardwareMonitor.exe':null,einstellen:()=>{w.ein=true},holen:async()=>w.web?baum:null,
  aufruf:async(d,a,x)=>{w.rufe.push([d,...a]);if(d==='tasklist.exe')return {code:0,text:w.laeuft?'LibreHardwareMonitor.exe 1':'INFO'};if(d==='winget.exe'){if(o.winget)return o.winget;w.da=true;return {code:0,text:''}}if(o.nein)return {code:1,text:'abgebrochen'};eq.ok(w.ein,'erst einstellen, dann starten');eq.equal(x.env.FRIDAY_LHM,'C:\\x\\LibreHardwareMonitor.exe');w.web=!o.stumm;return {code:0,text:''}}})
 return {w,s}
}
test('Einrichten: laden, einstellen, starten, melden',async()=>{const {w,s}=welt();eq.equal(await s.richteEin(),true);eq.deepEqual(w.rufe.map(x=>x[0]),['winget.exe','tasklist.exe','powershell.exe']);eq.ok(w.rufe[0].includes('--exact')&&w.rufe[0].includes('LibreHardwareMonitor.LibreHardwareMonitor'));eq.match(w.texte.at(-1),/^Fertig\. Ich lese: Prozessor, Grafikkarte, RAM, Festplatte\.$/);eq.equal((await s.stand()).arbeitet,false)})
test('Einrichten: schon da, abgelehnt, läuft ohne Freigabe, kein Paketmanager, keine Antwort',async()=>{
 let x=welt({web:true});eq.equal(await x.s.richteEin(),true);eq.equal(x.w.rufe.length,0)
 x=welt({da:true,nein:true});eq.equal(await x.s.richteEin(),false);eq.match(x.w.texte.at(-1),/nicht gestartet/);eq.ok(!x.w.rufe.some(r=>r[0]==='winget.exe'))
 x=welt({da:true,laeuft:true});eq.equal(await x.s.richteEin(),false);eq.match(x.w.texte.at(-1),/Remote Web Server/)
 x=welt({winget:{code:-1,fehlt:true,text:''}});eq.equal(await x.s.richteEin(),false);eq.match(x.w.texte.at(-1),/Paketmanager/)
 x=welt({winget:{code:5,text:''}});eq.equal(await x.s.richteEin(),false);eq.match(x.w.texte.at(-1),/Code 5/)
 x=welt({da:true,stumm:true});eq.equal(await x.s.richteEin(),false);eq.match(x.w.texte.at(-1),/antwortet nicht/)
})
test('Fehlt das Programm, wird selten nachgefragt; ohne Klick wird nichts gestartet',async()=>{let n=0;const s=S.sensoren({holen:async()=>{n++;return null},aufruf:()=>{throw Error('kein Aufruf erlaubt')}});for(let t=1;t<=120000;t+=4500)await s.lies(t);eq.ok(n>=4&&n<=8,n+'')})
test('Liest die echte Schnittstelle, Unsinn und Ausfall ergeben null',async()=>{let k=JSON.stringify(baum),c=200;const q=http.createServer((a,b)=>{eq.equal(a.url,'/data.json');b.statusCode=c;b.end(k)});await new Promise(r=>q.listen(0,'127.0.0.1',r));const p=q.address().port;eq.equal(S.ausLhm(await S.hole(p)).cpu,61.5);k='<html>';eq.equal(await S.hole(p),null);k='{}';eq.equal(await S.hole(p),null);c=401;eq.equal(await S.hole(p),null);q.closeAllConnections();await new Promise(r=>q.close(r));eq.equal(await S.hole(p),null)})
