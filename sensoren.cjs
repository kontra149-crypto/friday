// Temperaturen von Prozessor, Grafikkarte, RAM und Festplatte über den kostenlosen LibreHardwareMonitor.
// Friday selbst läuft ohne Administratorrechte. Der LibreHardwareMonitor ist ein eigenes Programm, das Windows vor jedem Start bestätigen lässt.
const {execFile}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const PAKET='LibreHardwareMonitor.LibreHardwareMonitor',EXE='LibreHardwareMonitor.exe',PORT=8085

const BILD={'cpu.png':'cpu','nvidia.png':'gpu3','ati.png':'gpu2','amd.png':'gpu2','intel.png':'gpu1','ram.png':'ram','hdd.png':'platte'}
// Feste Grenzwerte und Abstände sind keine gemessenen Temperaturen
const KEIN=/limit|resolution|warning|critical|distance|auflösung/i
const rang=(art,n)=>art==='cpu'?(/package|tctl\/tdie/.test(n)?0:/tctl|tdie\)$|core max|cpu cores/.test(n)&&!/ccd/.test(n)?1:/average/.test(n)?2:3):art==='platte'?(/^(composite )?temperature$/.test(n)?0:1):art==='ram'?0:/gpu core/.test(n)?0:/gpu temperature/.test(n)?1:2

/** Aus dem Messbaum je Bauteil ein Wert. Bei mehreren Riegeln oder Platten zählt der wärmste, bei mehreren Grafikkarten die eigenständige. */
function ausLhm(d){
 const geraete=[]
 const gehe=(k,g,tiefe)=>{
  if(!k||typeof k!=='object'||tiefe>12)return
  const art=BILD[String(k.ImageURL||'').split('/').pop()];if(art)geraete.push(g={art,werte:[]})
  const w=String(k.Value??''),n=String(k.Text??'').toLowerCase()
  if(g&&/°C\s*$/.test(w)&&!KEIN.test(n)){const t=parseFloat(w.replace(',','.'));if(t>5&&t<130)g.werte.push([rang(g.art.replace(/\d/,''),n),t])}
  if(Array.isArray(k.Children))for(const c of k.Children)gehe(c,g,tiefe+1)
 }
 gehe(d,null,0)
 const bester=g=>{const r=Math.min(...g.werte.map(x=>x[0]));return Math.max(...g.werte.filter(x=>x[0]===r).map(x=>x[1]))}
 const mit=geraete.filter(g=>g.werte.length),von=a=>mit.filter(g=>g.art===a).map(bester),max=l=>l.length?Math.max(...l):null
 return {cpu:max(von('cpu')),gpu:max(von('gpu3'))??max(von('gpu2'))??max(von('gpu1')),ram:max(von('ram')),platte:max(von('platte'))}
}

function hole(port=PORT){return new Promise(ja=>{
 const r=http.get({host:'127.0.0.1',port,path:'/data.json',timeout:1500},a=>{
  if(a.statusCode!==200){a.resume();return ja(null)}
  let t='';a.setEncoding('utf8');a.on('data',x=>{t+=x;if(t.length>4e6)r.destroy()});a.on('end',()=>{try{const d=JSON.parse(t);ja(Array.isArray(d?.Children)?d:null)}catch{ja(null)}})
 });r.on('timeout',()=>r.destroy());r.on('error',()=>ja(null))
})}

/** Wo winget das Programm ablegt: im Benutzerordner, bei Administratoren auch unter Programme. */
function finde(env=process.env){
 for(const o of [env.LOCALAPPDATA&&path.join(env.LOCALAPPDATA,'Microsoft','WinGet','Packages'),env.ProgramFiles&&path.join(env.ProgramFiles,'WinGet','Packages'),env.ProgramFiles])if(o)try{
  for(const n of fs.readdirSync(o))if(n===PAKET||n.startsWith(PAKET+'_')||n==='LibreHardwareMonitor'){const p=path.join(o,n,EXE);if(fs.existsSync(p))return p}
 }catch{}
 return null
}

/** Messwerte freigeben, bevor das Programm läuft. Andere Einstellungen darin bleiben, wie sie sind. */
function stelleEin(exe){
 const datei=exe.replace(/\.exe$/i,'.config'),soll={runWebServerMenuItem:'true',listenerPort:String(PORT),authenticationEnabled:'false',minTrayMenuItem:'true',minCloseMenuItem:'true'}
 let t='';try{t=fs.readFileSync(datei,'utf8').replace(/^\uFEFF/,'')}catch{}
 if(!/<appSettings>[\s\S]*<\/appSettings>/.test(t))t='<?xml version="1.0" encoding="utf-8"?>\n<configuration>\n  <appSettings>\n  </appSettings>\n</configuration>\n'
 for(const [k,v] of Object.entries(soll)){const zeile=`<add key="${k}" value="${v}" />`,alt=new RegExp(`<add key="${k}" value="[^"]*"\\s*/>`);t=alt.test(t)?t.replace(alt,zeile):t.replace('</appSettings>','  '+zeile+'\n  </appSettings>')}
 fs.writeFileSync(datei,t)
}

const rufe=(datei,args,o={})=>new Promise(ja=>execFile(datei,args,{windowsHide:true,timeout:600000,maxBuffer:4e6,...o},(f,aus,err)=>ja({code:f?(typeof f.code==='number'?f.code:-1):0,fehlt:f?.code==='ENOENT',text:String(aus||'')+String(err||'')})))
const PS=[['-NoProfile','-NonInteractive','-Command'],'$ErrorActionPreference="Stop"; Start-Process -FilePath $env:FRIDAY_LHM -WorkingDirectory (Split-Path $env:FRIDAY_LHM) -Verb RunAs']

function sensoren({melde=()=>{},platform=process.platform,aufruf=rufe,holen=hole,suche=finde,einstellen=stelleEin,warte=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 let naechste=0,letzte=null,ohne=0,arbeit=false,text=''
 const sage=(t,laeuft)=>{text=t;melde({text:t,arbeitet:!!laeuft})}
 /** null, solange nichts läuft. Fehlt das Programm, wird nur alle 30 Sekunden nachgesehen. */
 async function lies(jetzt=Date.now(),sofort=false){
  if(!sofort&&jetzt<naechste)return letzte
  const d=await holen();letzte=d?ausLhm(d):null
  naechste=d?jetzt+2000:jetzt+(++ohne<3?6000:30000);if(d)ohne=0
  return letzte
 }
 const laeuft=async()=>/LibreHardwareMonitor\.exe/i.test((await aufruf('tasklist.exe',['/FI','IMAGENAME eq '+EXE,'/NH'],{timeout:15000})).text)
 const stand=async()=>({werte:await lies(Date.now(),true),installiert:!!suche(),arbeitet:arbeit,text,windows:platform==='win32'})
 async function starte(exe){
  if(await laeuft()){sage('LibreHardwareMonitor läuft, gibt die Werte aber nicht frei. Dort: Options → Remote Web Server → Run.');return false}
  try{einstellen(exe)}catch{sage('Ich konnte die Einstellungen von LibreHardwareMonitor nicht schreiben.');return false}
  sage('Windows fragt jetzt, ob LibreHardwareMonitor starten darf. Bitte mit Ja bestätigen.',true)
  const r=await aufruf('powershell.exe',[...PS[0],PS[1]],{env:{...process.env,FRIDAY_LHM:exe},timeout:180000})
  if(r.code){sage('LibreHardwareMonitor wurde nicht gestartet. Ohne deine Bestätigung bleiben die Temperaturen leer.');return false}
  sage('LibreHardwareMonitor startet …',true)
  for(let i=0;i<60;i++){
   await warte(2000);const w=await lies(Date.now(),true);if(!w)continue
   if(w.cpu==null&&w.ram==null&&w.platte==null&&i<59)continue // die ersten Sekunden sind die Fühler noch leer
   const da=[['cpu','Prozessor'],['gpu','Grafikkarte'],['ram','RAM'],['platte','Festplatte']],hat=da.filter(([k])=>w[k]!=null).map(x=>x[1]),leer=da.filter(([k])=>w[k]==null).map(x=>x[1])
   sage(hat.length?'Fertig. Ich lese: '+hat.join(', ')+'.'+(leer.length?' Keinen Messwert liefert: '+leer.join(', ')+'.':''):'LibreHardwareMonitor läuft, findet auf diesem Computer aber keine Temperaturfühler.');return hat.length>0
  }
  sage('LibreHardwareMonitor antwortet nicht. Ist dort ein Fenster offen? Dann bitte bestätigen und noch einmal auf Starten klicken.');return false
 }
 async function richteEin(){
  if(platform!=='win32'){sage('Das geht nur unter Windows.');return false}
  if(arbeit)return false
  arbeit=true
  try{
   if(await lies(Date.now(),true)){sage('Alles bereit. Die Temperaturen kommen schon an.');return true}
   let exe=suche()
   if(!exe){
    sage('LibreHardwareMonitor wird geladen. Fragt Windows nach dem Treiber „PawnIO“, bitte mit Ja bestätigen.',true)
    const r=await aufruf('winget.exe',['install','--id',PAKET,'--exact','--source','winget','--silent','--accept-package-agreements','--accept-source-agreements','--disable-interactivity'])
    exe=suche()
    if(!exe){sage(r.fehlt?'Auf diesem Computer fehlt der Windows-Paketmanager (App-Installer aus dem Microsoft Store).':'Das Laden hat nicht geklappt (Code '+r.code+'). Prüf die Internetverbindung und versuch es noch einmal.');return false}
   }
   return await starte(exe)
  }finally{arbeit=false;melde({text,arbeitet:false})}
 }
 return {lies,stand,richteEin}
}
module.exports={sensoren,ausLhm,finde,stelleEin,hole}
