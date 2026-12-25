// ElevenLabs im Hauptprozess. Der Schlüssel bleibt, wo er war: eleven.key, verschlüsselt mit deinem Windows-Konto.
// Er verlässt diesen Prozess nur in Richtung ElevenLabs, nie zum Dashboard und nie zum Python-Backend.
const {app,safeStorage,ipcMain}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const {erstelle,teile,MODELLE,STANDARD}=require('./eleven.cjs')
const file=()=>path.join(app.getPath('userData'),'eleven.key')
let dienst
module.exports=getWindow=>{
 const test=!app.isPackaged&&/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.FRIDAY_ELEVEN_TEST||'')?process.env.FRIDAY_ELEVEN_TEST:undefined // simulierte Antworten, nur in der Entwicklung
 if(test&&process.platform==='linux')app.whenReady().then(()=>safeStorage.setUsePlainTextEncryption(true)) // Testrechner ohne Schlüsselbund
 const d=()=>dienst||=erstelle({ordner:app.getPath('userData'),schluessel:()=>fs.existsSync(file())?safeStorage.decryptString(fs.readFileSync(file())):null,...(test?{adresse:test}:{})})
 const melde=x=>{const w=getWindow();if(w&&!w.isDestroyed())w.webContents.send('voice-paket',x)}
 const lage=()=>({saved:fs.existsSync(file()),einstellungen:d().einstellungen(),standard:STANDARD,modelle:Object.entries(MODELLE).map(([id,m])=>({id,name:m.name,felder:m.felder})),cache:d().cacheStand(),paket:d().paketStand(),verbrauch:d().verbrauch()})
 ipcMain.handle('voice',async(e,op,value,mehr)=>{
  if(e.sender!==getWindow()?.webContents||e.senderFrame!==e.sender.mainFrame)return {error:'Zugriff verweigert.'}
  try{
   switch(op){
   case 'status':return lage()
   case 'stop':return d().stopp()
   case 'anrede':d().setzeAnrede(value);return {ok:true}
   case 'set':return {...d().setze(value),paket:d().paketStand()}
   case 'reset':return {...d().zuruecksetzen(),paket:d().paketStand()}
   case 'parts':return Array.isArray(value)?{teile:teile(value.slice(0,200),d().einstellungen().cache,mehr?.weiter===true),lautstaerke:d().einstellungen().lautstaerke}:{teile:[]}
   case 'cache-clear':d().cacheLeeren();return lage()
   case 'pack-stop':return d().paketHalt()
   case 'remove':d().paketHalt();fs.rmSync(file(),{force:true});return {saved:false}
   }
   if(!safeStorage.isEncryptionAvailable())return {error:'Windows-Schlüsselschutz nicht verfügbar.'}
   switch(op){
   case 'save':
    if(typeof value!=='string'||!/^\S{12,512}$/.test(value.trim()))return {error:'Bitte den vollständigen API-Key einfügen.'}
    d().stopp();fs.writeFileSync(file(),safeStorage.encryptString(value.trim()),{mode:0o600});return {saved:true}
   case 'say':return await d().sage(value,{nurCache:mehr?.nurCache===true})
   case 'check':return await d().pruefe()
   case 'voices':return await d().stimmen()
   case 'pack':return await d().paketLaden(melde)
   }
   return {error:'Unbekannter Auftrag.'}
  }catch{return {error:'Lokaler Schlüsselzugriff fehlgeschlagen. Bitte den API-Schlüssel erneut speichern.',art:'lokal'}}
 })
}
