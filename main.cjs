// F.R.I.D.A.Y. – Electron-Hauptprozess.
// Fenster, Sensoren, Mini-Modus und Monitorwahl stammen unverändert aus dem ursprünglichen Projekt.
// Neu: Start des Python-Backends, Anbindung des Dashboards, Kurztasten, Autostart.
const {app,BrowserWindow,ipcMain,screen,shell,globalShortcut,session,desktopCapturer,clipboard,dialog,Tray,Menu}=require('electron')
const si=require('systeminformation'),{execFile,spawn}=require('node:child_process'),path=require('node:path')
const fs=require('node:fs'),crypto=require('node:crypto'),readline=require('node:readline')
let win,previous,busy=false
// Derselbe Datenordner wie bisher, auch nach der Installation: dort liegen dein Layout und der verschlüsselte ElevenLabs-Schlüssel.
if(app.isPackaged)app.setPath('userData',path.join(app.getPath('appData'),'friday-pearl-studio'))

// Läuft Friday schon, endet der zweite Start sofort. app.quit() ließ ihn noch ein leeres Fenster über das echte legen und wieder schließen.
if(!app.requestSingleInstanceLock())app.exit(0)
// Ein ausgeblendetes Fenster kommt mit showInactive zurück. show() sieht für Fenstereffekte wie die Genie-Mods von Windhawk aus wie ein Programmstart.
const zeigeFenster=()=>{if(win&&!win.isDestroyed()){if(!sichtbar(win.getBounds()))win.center();if(!win.isVisible())win.showInactive();if(win.isMinimized())win.restore();const oben=win.isAlwaysOnTop();win.setAlwaysOnTop(true);win.moveTop();win.focus();if(!oben)win.setAlwaysOnTop(false)}} // kurz ganz oben: Windows lässt ein Programm sonst nicht vor das aktive Fenster
app.on('second-instance',zeigeFenster)

// ---------------------------------------------------------------- Backend
let backend=null,zugang=null,neustarts=0,beendet=false,wartende=[]
const backendOrdner=()=>app.isPackaged?path.join(process.resourcesPath,'backend'):path.join(__dirname,'backend')
function python(){
 if(app.isPackaged)return path.join(process.resourcesPath,'python','python.exe')
 if(process.env.FRIDAY_PYTHON)return process.env.FRIDAY_PYTHON
 const p=process.platform==='win32'?['Scripts','python.exe']:['bin','python']
 return path.join(__dirname,'backend','.venv',...p)
}
function melde(z){zugang=z;wartende.splice(0).forEach(f=>f(z));if(win&&!win.isDestroyed())win.webContents.send('backend-neu',z)}
function starteBackend(){
 const exe=python()
 if(!fs.existsSync(exe))return melde({fehler:(app.isPackaged?'Dateien fehlen. Bitte FRIDAY neu installieren.':'Das Backend ist noch nicht eingerichtet. Bitte Start.cmd ausführen.')})
 const token=crypto.randomBytes(32).toString('base64url'),start=Date.now()
 const ordner=app.getPath('userData');fs.mkdirSync(ordner,{recursive:true})
 const log=fs.openSync(path.join(ordner,'backend.log'),'w')
 // stdin bleibt offen: Endet Electron, auch durch Absturz, beendet sich das Backend von selbst.
 const proc=backend=spawn(exe,['-m','friday.server'],{cwd:backendOrdner(),windowsHide:true,stdio:['pipe','pipe',log],env:{...process.env,...(app.isPackaged?{PYTHONPATH:'',PYTHONHOME:undefined,PYTHONNOUSERSITE:'1'}:{}),FRIDAY_TOKEN:token,FRIDAY_KIND:'1',PYTHONUTF8:'1',PYTHONDONTWRITEBYTECODE:'1'}})
 fs.closeSync(log)
 readline.createInterface({input:proc.stdout}).on('line',z=>{try{const {port}=JSON.parse(z);if(port)melde({url:'ws://127.0.0.1:'+port+'/ws',token})}catch{}})
 let fertig=false
 const ende=()=>{
  if(fertig||proc!==backend)return
  fertig=true;backend=null
  if(beendet)return
  if(Date.now()-start>60000)neustarts=0
  if(++neustarts<=3)setTimeout(starteBackend,800*neustarts)
  else melde({fehler:'Das Backend startet nicht. Details stehen in backend.log.',log:path.join(ordner,'backend.log')})
 }
 proc.on('error',ende);proc.on('exit',ende)
}
ipcMain.handle('backend',()=>zugang||new Promise(r=>wartende.push(r)))
app.on('before-quit',()=>{beendet=true;try{session.defaultSession.flushStorageData()}catch{};try{backend?.stdin.end()}catch{};const p=backend;setTimeout(()=>{try{p?.kill()}catch{}},3000).unref()})

// ---------------------------------------------------------------- Infobereich
let tray=null,imHintergrund=false
// Aus der Notch gestartet: ohne großes Fenster. Schließen legt sie dann nur in den Hintergrund.
const ausNotch=process.argv.includes('--notch')
/** Das Symbol neben der Uhr: Ohne Fenster ist es der Weg zurück und zum Beenden */
function symbol(){
  if(tray)return
  tray=new Tray(path.join(__dirname,'app','friday.ico'));tray.setToolTip('F.R.I.D.A.Y.')
  const sende=x=>()=>win.webContents.send('kurztaste',x)
  tray.setContextMenu(Menu.buildFromTemplate([{label:'Öffnen',click:zeigeFenster},{label:'Sprechen',click:sende('sprechen')},{label:'Fenster zurückholen',click:()=>{gross=null;win.setFullScreen(false);const a=screen.getPrimaryDisplay().workArea,b=passend(1500,910,a);win.setBounds(b);zeigeFenster()}},{label:'Not-Aus',click:sende('notaus')},{type:'separator'},{label:'Beenden',click:()=>{beendet=true;app.quit()}}]))
  tray.on('click',zeigeFenster)
}
function infobereich(an){
 an||=ausNotch;imHintergrund=!!an
 if(an)symbol();else if(tray&&win?.isVisible()!==false){tray.destroy();tray=null}
 return imHintergrund
}
ipcMain.handle('infobereich',(_,an)=>infobereich(an===true))
ipcMain.handle('ordner',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openDirectory'],title:'Ordner mit deinen Dokumenten'});return r.canceled?null:r.filePaths[0]})
ipcMain.handle('verknuepfung',()=>process.platform==='win32'&&shell.writeShortcutLink(path.join(app.getPath('desktop'),'FRIDAY.lnk'),app.isPackaged?{target:process.execPath}:{target:process.execPath,args:'"'+__dirname+'"',cwd:__dirname,icon:path.join(__dirname,'app','friday.ico'),iconIndex:0}))
/** Bild vom Bildschirm oder vom vordersten fremden Fenster. monitor: 0 = da, wo die Maus ist, 1, 2, 3 von links, -1 = der andere. */
async function aufnahme({monitor=0,fenster=false,ohneFriday=false}={}){
 const alle=[...screen.getAllDisplays()].sort((a,b)=>a.bounds.x-b.bounds.x||a.bounds.y-b.bounds.y),hier=screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
 const d=monitor===-1?alle.find(x=>x.id!==hier.id)||hier:monitor>0?alle[monitor-1]||hier:hier,k=d.scaleFactor
 const ich=win.getMediaSourceId?.(),flaeche={width:Math.round(d.size.width*k),height:Math.round(d.size.height*k)}
 const verstecke=ohneFriday&&!fenster&&process.platform==='win32'&&win.isVisible()&&!win.isMinimized()
 try{
  if(verstecke){win.setContentProtection(true);await new Promise(r=>setTimeout(r,140))} // Windows lässt Friday auf dem Bild weg, du siehst sie weiter
  const q=await desktopCapturer.getSources({types:[fenster?'window':'screen'],thumbnailSize:flaeche})
  const x=fenster?q.find(x=>x.id!==ich&&!x.thumbnail.isEmpty()&&x.name!=='Program Manager'):q.find(x=>x.display_id===String(d.id))||q[0]
  return x&&!x.thumbnail.isEmpty()?x:null
 }finally{if(verstecke)win.setContentProtection(false)}
}
/** Für „Was bedeutet dieser Fehler?“: nur auf Anforderung, nur im Arbeitsspeicher, verkleinert als JPEG. */
ipcMain.handle('bildschirm',async(e,wahl)=>{
 if(e.sender!==win?.webContents)return null
 const x=await aufnahme({monitor:Number(wahl?.monitor)||0,ohneFriday:true});if(!x)return null
 const g=x.thumbnail.getSize(),f=Math.min(1,1920/Math.max(g.width,g.height)),bild=f<1?x.thumbnail.resize({width:Math.round(g.width*f),quality:'best'}):x.thumbnail
 for(const q of [85,70,55,40]){const b=bild.toJPEG(q);if(b.length<1e6)return b.toString('base64')}
 return null
})
ipcMain.handle('bildschirmfoto',async(_,wahl={})=>{
 const bild=(await aufnahme({monitor:Number(wahl?.monitor)||0,fenster:wahl?.fenster===true}))?.thumbnail
 if(!bild)return null
 if(wahl?.kopieren===true)clipboard.writeImage(bild)
 const ordner=path.join(app.getPath('pictures'),'FRIDAY');fs.mkdirSync(ordner,{recursive:true})
 const n=new Date(),z=x=>String(x).padStart(2,'0'),datei=path.join(ordner,`Bildschirm ${n.getFullYear()}-${z(n.getMonth()+1)}-${z(n.getDate())} ${z(n.getHours())}${z(n.getMinutes())}${z(n.getSeconds())}.png`)
 fs.writeFileSync(datei,bild.toPNG());return datei
})

// ---------------------------------------------------------------- Fenster
// Ein rahmenloses, durchsichtiges Fenster meldet unter Windows nicht zuverlässig, ob es maximiert ist, und lässt sich dann
// nicht ziehen. Deshalb merkt sich FRIDAY Größe und Zustand selbst: gross = Maße vor dem Maximieren.
let gross=null,zug=null,merkZeit=null
const merkDatei=()=>path.join(app.getPath('userData'),'fenster.json')
const sichtbar=b=>screen.getAllDisplays().some(({workArea:a})=>Math.min(b.x+b.width,a.x+a.width)-Math.max(b.x,a.x)>=120&&b.y+20>=a.y&&b.y<a.y+a.height-60)
const passend=(w,h,a)=>{const width=Math.min(w,a.width),height=Math.min(h,a.height);return{x:Math.round(a.x+(a.width-width)/2),y:Math.round(a.y+(a.height-height)/2),width,height}}
function startMasse(){
 try{const {bounds:b,gross:g}=JSON.parse(fs.readFileSync(merkDatei(),'utf8'));if([b.x,b.y,b.width,b.height].every(Number.isInteger)&&b.width>=480&&b.height>=400&&sichtbar(b))return{b,g:!!g}}catch{}
 return{b:passend(1500,910,screen.getPrimaryDisplay().workArea),g:false}
}
function merke(){
 clearTimeout(merkZeit);merkZeit=setTimeout(()=>{if(!win||win.isDestroyed()||previous||win.isFullScreen()||win.isMinimized())return
  try{fs.writeFileSync(merkDatei(),JSON.stringify({bounds:gross||win.getBounds(),gross:!!gross}))}catch{}},400)
}
function maximiere(an=!gross){
 if(win.isFullScreen())win.setFullScreen(false)
 if(an&&!gross){gross=win.getBounds();win.setBounds(screen.getDisplayMatching(gross).workArea)}
 else if(!an&&gross){const b=gross;gross=null;win.setBounds(sichtbar(b)?b:passend(b.width,b.height,screen.getDisplayMatching(win.getBounds()).workArea))}
 merke();return !!gross
}
// Friday in der Notch von EdgeGlass. Dazu der Zeiger für ihren Blick
const notch=require('./notch.cjs').notch({ipcMain,screen,getWindow:()=>win,zeige:()=>zeigeFenster()})
ipcMain.handle('ziehen',(_,was,griff)=>{
 if(!win||win.isDestroyed())return
 const c=screen.getCursorScreenPoint()
 if(was==='start'){
  let b=win.getBounds(),dx=+griff?.x||0,dy=+griff?.y||0 // Griffstelle im Fenster beim Drücken, nicht jetzt: sonst hinkt das Fenster nach
  if(gross||win.isFullScreen()){ // aus der vollen Größe lösen, die Stelle unter der Maus bleibt unter der Maus
   const v=gross&&gross.width<b.width?gross:passend(1500,910,screen.getDisplayNearestPoint(c).workArea),anteil=dx/b.width
   win.setFullScreen(false);gross=null;dx=v.width*anteil;dy=Math.min(dy,v.height-40);b=v
  }
  zug={dx,dy,width:b.width,height:b.height}
 }
 if(zug){
  // immer dieselbe Größe mitgeben, sonst wächst das Fenster bei 125 % oder 150 % Skalierung mit jedem Schritt
  win.setBounds({x:Math.round(c.x-zug.dx),y:Math.round(c.y-zug.dy),width:zug.width,height:zug.height})
  if(was==='ende'){zug=null;if(!sichtbar(win.getBounds()))win.setBounds({...passend(win.getBounds().width,win.getBounds().height,screen.getDisplayNearestPoint(c).workArea)});merke()}
 }
})
function main(){
 const start=startMasse()
 win=new BrowserWindow({...start.b,show:!ausNotch,minWidth:280,minHeight:320,transparent:true,frame:false,icon:path.join(__dirname,'app','friday.ico'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,autoplayPolicy:'no-user-gesture-required'}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault())
 // Nur Mikrofon, Wahl der Tonausgabe und Vollbild, sonst keine Berechtigungen für die Oberfläche
 const darf=(art,d)=>art==='fullscreen'||art==='speaker-selection'||art==='media'&&!(d?.mediaTypes||[]).includes('video')&&d?.mediaType!=='video'
 session.defaultSession.setPermissionRequestHandler((_,art,ok,d)=>ok(darf(art,d)))
 session.defaultSession.setPermissionCheckHandler((_,art,__,d)=>darf(art,d))
 win.webContents.on('did-finish-load',()=>{
  // app/index.html bleibt Byte für Byte das Original. Die Anbindung kommt erst nach dem Laden dazu.
  win.webContents.executeJavaScript(fs.readFileSync(path.join(__dirname,'app','friday-bridge.js'),'utf8')+'\n;0').catch(e=>console.error('Anbindung:',e))
 })
 win.loadFile(path.join('app','index.html'))
 if(start.g)maximiere(true)
 win.on('resize',merke);win.on('move',()=>{if(!zug)merke()})
 // Solange EdgeGlass verbunden ist, blendet das X nur aus: Friday bleibt in der Notch erreichbar
 win.on('close',e=>{if((imHintergrund||notch.verbunden)&&!beendet){e.preventDefault();versteckeFenster()}})
 win.on('closed',()=>app.quit())
 if(ausNotch)infobereich(true)
}
app.whenReady().then(()=>{
 starteBackend();main();notch.start()
 const taste=(k,x)=>globalShortcut.register(k,()=>{if(win&&!win.isDestroyed())win.webContents.send('kurztaste',x)})
 taste('Control+Shift+Space','sprechen');taste('Control+Shift+F12','notaus')
})
app.on('will-quit',()=>{globalShortcut.unregisterAll();notch.ende()})
ipcMain.handle('sichern',async()=>{session.defaultSession.flushStorageData();await session.defaultSession.cookies.flushStore();return true})
ipcMain.handle('oeffne',(_,u)=>{try{if(new URL(u).protocol==='https:')return shell.openExternal(u)}catch{}})
ipcMain.handle('autostart',(_,an)=>{
 if(process.platform!=='win32')return null
 const o={path:process.execPath,args:app.isPackaged?[]:['"'+__dirname+'"']}
 if(typeof an==='boolean')app.setLoginItemSettings({openAtLogin:an,...o})
 return app.getLoginItemSettings(o).openAtLogin
})

// ---------------------------------------------------------------- Ursprüngliche Funktionen
const fuehler=require('./sensoren.cjs').sensoren({melde:x=>{if(win&&!win.isDestroyed())win.webContents.send('sensoren-neu',x)}})
ipcMain.handle('temperaturen',(_,op)=>op==='einrichten'?fuehler.richteEin():fuehler.stand())
ipcMain.handle('stats',async()=>{
 const get=p=>p.catch(()=>null)
 let [cpu,mem,gpu,temp,lhm]=await Promise.all([get(si.currentLoad()),get(si.mem()),get(si.graphics()),get(si.cpuTemperature()),get(fuehler.lies())])
 let cards=gpu?.controllers||[],g=cards.find(x=>Number.isFinite(x.utilizationGpu))||cards[0]
 const grad=(...w)=>{const t=w.find(x=>Number.isFinite(x)&&x>0);return t?Math.round(t):null},ct=grad(lhm?.cpu,temp?.main)
 return {values:[cpu?Math.round(cpu.currentLoad):null,Number.isFinite(g?.utilizationGpu)?Math.round(g.utilizationGpu):null,mem?Math.round(mem.active/mem.total*100):null],temp:ct,temps:[ct,grad(g?.temperatureGpu,lhm?.gpu),grad(lhm?.ram)],platte:grad(lhm?.platte),fuehler:!!lhm,windows:process.platform==='win32',source:'Lokale Sensoren',cpu:require('node:os').cpus()[0]?.model,gpu:g?.model}
})
ipcMain.handle('mini',(_,on)=>{if(on&&!previous){let box=screen.getDisplayMatching(win.getBounds()).workArea;previous={bounds:win.getBounds(),full:win.isFullScreen()};win.setFullScreen(false);win.setBounds({x:box.x+box.width-336,y:box.y+box.height-464,width:310,height:440});win.setAlwaysOnTop(true)}else if(!on&&previous){win.setAlwaysOnTop(false);win.setBounds(previous.bounds);if(previous.full)win.setFullScreen(true);previous=null}})
ipcMain.handle('monitor',()=>{const d=screen.getDisplayMatching(win.getBounds());return {hz:d.displayFrequency||0,breite:Math.round(d.size.width*d.scaleFactor),hoehe:Math.round(d.size.height*d.scaleFactor),skala:d.scaleFactor}})
ipcMain.handle('screens',()=>screen.getAllDisplays().map((d,i)=>d.label||'Monitor '+(i+1)))
ipcMain.handle('move',(_,i)=>{let d=screen.getAllDisplays()[i];if(d){win.setFullScreen(false);gross||=passend(1500,910,d.workArea);win.setBounds(d.workArea);merke()}})
ipcMain.handle('launch',(_,i)=>{if(Number.isInteger(i)&&i>=0&&i<4)return shell.openExternal(['spotify:','discord:','https://www.youtube.com','mailto:'][i])})
/** „Versteck dich“ und „Zeig dich“: Friday läuft weiter und hört weiter zu. Ohne EdgeGlass bleibt das Symbol neben der Uhr. */
const versteckeFenster=()=>{symbol();win.hide()}
ipcMain.handle('window',(_,x)=>{if(x==='verstecken')versteckeFenster();if(x==='zeigen')zeigeFenster();if(x==='close')win.close();if(x==='min')win.minimize();if(x==='max')return maximiere()})
ipcMain.handle('listen',()=>new Promise(resolve=>{
 if(busy||process.platform!=='win32')return resolve('')
 busy=true
 const cmd=`$ErrorActionPreference='Stop'
 [Console]::OutputEncoding=[System.Text.Encoding]::UTF8
 Add-Type -AssemblyName System.Speech
 $r=[System.Speech.Recognition.SpeechRecognitionEngine]::new([System.Globalization.CultureInfo]::GetCultureInfo('de-DE'))
 try {
 $r.SetInputToDefaultAudioDevice()
 $r.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
 $res=$r.Recognize([TimeSpan]::FromSeconds(7))
 if($res -and $res.Confidence -ge 0.5){$res.Text}
 } finally {$r.Dispose()}`
 execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',cmd],{timeout:17000,windowsHide:true},(err,out)=>{busy=false;resolve(err?'':out.trim())})
}))
let recognizer
function shutdownWake(){
 const proc=recognizer;recognizer=null
 if(proc)proc.kill()
}
app.on('before-quit',shutdownWake)
ipcMain.handle('wake',(_,enable)=>{
 shutdownWake()
 if(!enable)return true
 if(process.platform!=='win32'||busy)return false
 const cmd=`$ErrorActionPreference='Stop'
 [Console]::OutputEncoding=[System.Text.Encoding]::UTF8
 Add-Type -AssemblyName System.Speech
 $r=[System.Speech.Recognition.SpeechRecognitionEngine]::new([System.Globalization.CultureInfo]::GetCultureInfo('de-DE'))
 try{
 $r.SetInputToDefaultAudioDevice()
 $r.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
 while($true){
 $v=$r.Recognize([TimeSpan]::FromSeconds(5))
 if($v -and $v.Confidence -ge 0.60){[Console]::WriteLine($v.Text)}
 }
 }finally{$r.Dispose()}`
 const proc=recognizer=spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command',cmd],{windowsHide:true,stdio:['ignore','pipe','ignore']})
 const rl=readline.createInterface({input:proc.stdout})
 rl.on('line',line=>{if(proc===recognizer&&!win.isDestroyed())win.webContents.send('speech',line.slice(0,320))})
 function end(){if(proc===recognizer){recognizer=null;if(!win.isDestroyed())win.webContents.send('speech',null)}}
 proc.on('error',end);proc.on('close',end)
 return true
})
app.on('web-contents-created',(_,contents)=>{contents.on('did-start-navigation',shutdownWake);contents.on('render-process-gone',shutdownWake);contents.on('destroyed',shutdownWake)})

require('./voice.cjs')(()=>win)
require('./update.cjs')(()=>win,()=>{beendet=true;try{backend?.stdin.end()}catch{}})
