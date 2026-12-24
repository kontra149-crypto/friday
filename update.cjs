// Automatische Updates für die installierte Fassung. Quelle sind die Releases eines GitHub-Projekts.
// Die Quelle steckt entweder im Installer (Bau über GitHub Actions) oder du trägst sie im Zahnrad ein.
const {app,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
module.exports=(getWindow,vorEnde)=>{
 const datei=()=>path.join(app.getPath('userData'),'update.json')
 const lies=()=>{try{const x=JSON.parse(fs.readFileSync(datei(),'utf8'));return {auto:x.auto!==false,quelle:gueltig(x.quelle)?x.quelle:''}}catch{return {auto:true,quelle:''}}}
 const gueltig=q=>typeof q==='string'&&/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/.test(q)&&!/\/\.{1,2}$/.test(q)
 const eingebaut=()=>app.isPackaged&&fs.existsSync(path.join(process.resourcesPath,'app-update.yml'))
 let lage={zustand:'bereit',text:''},u=null
 const stand=()=>({version:app.getVersion(),installiert:app.isPackaged,eingebaut:eingebaut(),...lies(),...lage})
 const melde=(zustand,text,mehr={})=>{lage={zustand,text,...mehr};const w=getWindow();if(w&&!w.isDestroyed()){w.webContents.send('update-neu',stand());w.setProgressBar(zustand==='laedt'?Math.max(.01,(mehr.prozent||0)/100):-1)}} // Balken auch am Symbol in der Taskleiste
 function lade(){
  const {quelle}=lies();if(!app.isPackaged||!quelle&&!eingebaut())return null
  if(!u){
   u=require('electron-updater').autoUpdater
   u.autoDownload=true;u.autoInstallOnAppQuit=true;u.allowDowngrade=false;u.allowPrerelease=false;u.logger=null
   let neu='',zuletzt=0
   u.on('checking-for-update',()=>melde('sucht','Sucht nach Updates …'))
   u.on('update-not-available',()=>melde('aktuell','Friday ist aktuell.'))
   u.on('update-available',i=>{neu=i.version;melde('laedt','Version '+neu+' wird geladen …',{neu,prozent:0})})
   u.on('download-progress',p=>{const t=Date.now();if(t-zuletzt<200&&p.percent<100)return;zuletzt=t;melde('laedt','Version '+neu+' wird geladen: '+Math.round(p.percent)+' %',{neu,prozent:p.percent,geladen:p.transferred,gesamt:p.total,tempo:p.bytesPerSecond})})
   u.on('update-downloaded',i=>melde('fertig','Version '+i.version+' ist bereit.',{neu:i.version}))
   u.on('error',e=>melde('fehler',/ENOTFOUND|ECONN|ETIMEDOUT|ERR_INTERNET|net::/i.test(String(e?.message))?'Keine Verbindung zur Update-Quelle.':/404|latest\.yml|No published/i.test(String(e?.message))?'Dort gibt es noch kein Release mit Installer.':/sha512|checksum/i.test(String(e?.message))?'Das Update war beschädigt und wurde verworfen.':'Das Update hat nicht geklappt.'))
  }
  if(quelle){const [owner,repo]=quelle.split('/'),y=path.join(app.getPath('userData'),'update-quelle.yml');fs.writeFileSync(y,`provider: github\nowner: "${owner}"\nrepo: "${repo}"\nupdaterCacheDirName: friday-pearl-studio-updater\n`);u.updateConfigPath=y}
  return u
 }
 async function suche(){
  if(!app.isPackaged)return melde('aus','Updates gibt es nur in der installierten Fassung.')
  if(['sucht','laedt','fertig'].includes(lage.zustand))return
  const x=lade();if(!x)return melde('aus','Es ist noch keine Update-Quelle eingetragen.')
  try{await x.checkForUpdates()}catch{} // der Fehler kommt über das Ereignis „error“
 }
 app.whenReady().then(()=>{const los=()=>{if(app.isPackaged&&lies().auto)suche()};setTimeout(los,20000).unref?.();setInterval(los,6*36e5).unref?.()})
 ipcMain.handle('update',async(e,op,wert)=>{
  if(e.sender!==getWindow()?.webContents)return {error:'Zugriff verweigert.'}
  if(op==='auto'||op==='quelle'){
   const x=lies();if(op==='auto')x.auto=wert===true
   else{const q=String(wert||'').trim().replace(/^https:\/\/github\.com\//,'').replace(/\.git$|\/$/,'');if(q&&!gueltig(q))return {error:'Bitte so eintragen: name/projekt',...stand()};x.quelle=q;lage={zustand:'bereit',text:''}}
   fs.writeFileSync(datei(),JSON.stringify(x))
  }
  if(op==='suche')await suche()
  if(op==='installiere'&&lage.zustand==='fertig'){vorEnde();setImmediate(()=>u.quitAndInstall(true,true))}
  return stand()
 })
}
