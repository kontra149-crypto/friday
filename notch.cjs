// Friday in der Notch von EdgeGlass. Beide Programme reden über eine Named Pipe auf diesem PC miteinander: eine JSON-Zeile je Nachricht, kein Netzwerk.
// Dazu der Mauszeiger für den Blick, auch außerhalb des Fensters.
const net=require('node:net'),MAX_ZEILE=8192,STAU=400000
const ADRESSE=process.platform==='win32'?'\\\\.\\pipe\\friday-notch':process.env.FRIDAY_NOTCH||null
/** Was EdgeGlass schicken darf. Alles andere fällt weg. null: ungültig */
function pruefe(zeile){
 let x;try{x=JSON.parse(zeile)}catch{return null}
 if(!x||typeof x!=='object')return null
 const zahl=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):null
 switch(x.op){
  case 'befehl':{const t=typeof x.text==='string'?x.text.trim().slice(0,500):'';return t?{op:'befehl',text:t}:null}
  case 'mikro':case 'stopp':case 'gaming':case 'fenster':case 'ja':case 'nein':return {op:x.op}
  case 'sichtbar':return {op:'sichtbar',an:x.an===true,kopf:x.kopf===true,hoehe:Math.round(zahl(x.hoehe,16,600)??120),x:zahl(x.x,-1e5,1e5),y:zahl(x.y,-1e5,1e5)}
 }
 return null
}
function notch({ipcMain,screen,getWindow,zeige,adresse=ADRESSE}){
 let kunde=null,stand=null,sicht={an:false},uhr=null,zuletzt='',server=null,neustart=null
 const win=()=>{const w=getWindow();return w&&!w.isDestroyed()?w:null},sende=(k,x)=>win()?.webContents.send(k,x)
 const offen=()=>{const w=win();return !!w&&w.isVisible()&&!w.isMinimized()}
 const schreib=x=>{if(kunde&&!kunde.destroyed)kunde.write(JSON.stringify(x)+'\n')}
 /** Sagt der Oberfläche, wer gerade zusieht. Ist nur die Notch offen, zeichnet sie weiter, aber sparsam. */
 function melde(){const w=win();if(!w)return;w.webContents.setBackgroundThrottling(!kunde&&offen());sende('notch',{...sicht,op:'lage',da:!!kunde,fenster:offen()});schreib({t:'fenster',an:offen()})}
 function fenster(){const w=win();if(!w)return;if(offen()&&w.isFocused())w.hide();else zeige();setTimeout(melde,60)}
 function nimm(x){
  if(x.op==='fenster')return fenster()
  if(x.op==='sichtbar'){sicht={an:x.an,kopf:x.kopf,hoehe:x.hoehe,x:x.x,y:x.y};zuletzt='';return melde()}
  sende('notch',x)
 }
 function verbinde(s){
  kunde?.destroy();kunde=s;sicht={an:false};s.setEncoding('utf8');let rest=''
  s.on('data',d=>{rest+=d;const z=rest.split('\n');rest=z.pop();if(rest.length>MAX_ZEILE)return s.destroy();for(const l of z)if(l.length<=MAX_ZEILE){const x=pruefe(l);if(x)nimm(x)}})
  s.on('error',()=>{});s.on('close',()=>{if(kunde===s){kunde=null;sicht={an:false};melde()}})
  if(stand)schreib({t:'stand',...stand});melde()
 }
 /** 60-mal je Sekunde nur die Stelle des Zeigers. Gesendet wird nur, wenn er sich bewegt hat. */
 function takt(){
  const w=win();if(!w)return
  const c=screen.getCursorScreenPoint()
  if(offen()){const b=w.getBounds(),x=c.x-b.x,y=c.y-b.y,s=x+'|'+y;if(s!==zuletzt){zuletzt=s;sende('zeiger',[x,y])}}
  else if(sicht.an&&sicht.x!==null&&sicht.x!==undefined){const p=screen.screenToDipPoint?screen.screenToDipPoint({x:Math.round(sicht.x),y:Math.round(sicht.y)}):sicht,x=c.x-p.x,y=c.y-p.y,s='n'+x+'|'+y;if(s!==zuletzt){zuletzt=s;sende('zeiger',[x,y,1])}} // Abstand zu ihrem Gesicht in der Notch
 }
 ipcMain.handle('notch',(e,op,x)=>{
  const w=win();if(!w||e.sender!==w.webContents)return null
  if(op==='stand'&&x&&typeof x==='object'){stand={laune:String(x.laune||'idle').slice(0,12),text:String(x.text||'').slice(0,4000),frage:x.frage===true,gaming:x.gaming===true};schreib({t:'stand',...stand})}
  else if(op==='bild'){if(kunde&&sicht.an&&x?.length<600000&&kunde.writableLength<STAU)schreib({t:'bild',png:Buffer.from(x).toString('base64')})}
  else if(op==='rein'){if(!kunde)return false;w.hide();setTimeout(melde,60)}
  return !!kunde
 })
 function lausche(){
  if(!adresse)return;server=net.createServer(verbinde)
  server.on('error',()=>{server=null;neustart=setTimeout(lausche,5000);neustart.unref?.()});server.listen(adresse)
 }
 return {
  start(){uhr=setInterval(takt,16);uhr.unref?.();const w=win();for(const n of ['show','hide','minimize','restore'])w?.on(n,()=>melde());lausche()},
  ende(){clearInterval(uhr);clearTimeout(neustart);kunde?.destroy();server?.close()},
  get verbunden(){return !!kunde}
 }
}
module.exports={notch,pruefe}
