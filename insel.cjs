// Insel: Friday als kleine Dynamic Island am oberen Bildschirmrand. Dazu der Mauszeiger für den Blick, auch außerhalb des Fensters.
// Das Fenster bleibt immer gleich groß und durchsichtig, die Insel darin wächst und schrumpft. Neben der Insel gehen Klicks an das Programm darunter.
const FENSTER={width:404,height:190},DIALOG={width:480,height:620},LUFT=8,NACHBAR=364
/** Wo steht sie? arbeit: Arbeitsfläche, nachbar: Rechteck einer anderen Insel am selben Rand, mitteX: gemerkte Mitte. anker: Kante, an der die Insel im Fenster hängt */
function lage(arbeit,nachbar,mitteX=null,masse=FENSTER){
 const w=Math.min(masse.width,arbeit.width),rechts=arbeit.x+arbeit.width,in_=x=>Math.round(Math.max(arbeit.x,Math.min(rechts-w,x))),y=arbeit.y
 if(Number.isFinite(mitteX))return {x:in_(mitteX-w/2),y,width:w,height:masse.height,anker:'m'}
 const n=nachbar&&nachbar.width>0&&nachbar.y<arbeit.y+60&&nachbar.x<rechts&&nachbar.x+nachbar.width>arbeit.x?nachbar:null
 if(n){ // Platz lassen für die aufgeklappte Nachbarinsel, sonst müsste Friday jedes Mal springen
  const m=n.x+n.width/2,halb=Math.max(n.width/2,NACHBAR/2),r=m+halb+LUFT,l=m-halb-LUFT-w
  if(r+w<=rechts)return {x:Math.round(r),y,width:w,height:masse.height,anker:'l'}
  if(l>=arbeit.x)return {x:Math.round(l),y,width:w,height:masse.height,anker:'r'}
 }
 return {x:in_(arbeit.x+(arbeit.width-w)/2),y,width:w,height:masse.height,anker:'m'}
}
const trifft=(r,x,y,rand=0)=>!!r&&x>=r.x-rand&&x<r.x+r.width+rand&&y>=r.y-rand&&y<r.y+r.height+rand

function insel({ipcMain,screen,getWindow,datei,fs}){
 let an=false,flaeche=null,drin=null,zuletzt='',nachbar=null,mitteX=null,zug=null,dialog=false,weg=false,uhr=null,anker='m',schirm=null,vollZahl=0
 const lies=()=>{try{const x=JSON.parse(fs.readFileSync(datei(),'utf8'));return Number.isFinite(x.mitteX)?x:{}}catch{return {}}}
 const win=()=>{const w=getWindow();return w&&!w.isDestroyed()?w:null}
 const sende=(k,x)=>win()?.webContents.send(k,x)
 const setze=()=>{const w=win();if(!w||!an)return;const d=schirm&&screen.getAllDisplays().find(x=>x.id===schirm)||screen.getDisplayMatching(w.getBounds())
  const l=lage(d.workArea,nachbar,mitteX,dialog?DIALOG:FENSTER);anker=l.anker;w.setBounds({x:l.x,y:l.y,width:l.width,height:l.height});sende('insel',{anker})}
 /** 60-mal je Sekunde nur die Stelle des Zeigers. Gesendet wird nur, wenn er sich bewegt hat. */
 function takt(){
  const w=win();if(!w||!w.isVisible()||w.isMinimized())return
  const c=screen.getCursorScreenPoint(),b=w.getBounds(),x=c.x-b.x,y=c.y-b.y,s=x+'|'+y
  if(s!==zuletzt){zuletzt=s;sende('zeiger',[x,y])}
  if(!an||zug)return
  const jetzt=dialog||trifft(flaeche,x,y,drin?6:0)
  if(jetzt!==drin){drin=jetzt;w.setIgnoreMouseEvents(!jetzt,{forward:true});sende('insel',{maus:jetzt})}
 }
 ipcMain.handle('insel',(e,op,x)=>{
  const w=win();if(!w||e.sender!==w.webContents)return null
  if(op==='masse'){if([x?.x,x?.y,x?.width,x?.height].every(Number.isFinite))flaeche=x}
  else if(op==='dialog'){dialog=x===true;drin=null;setze()}
  else if(op==='nachbar'){ // Rechteck in echten Bildpunkten, wie Windows es meldet
   const r=x?.rect&&[x.rect.x,x.rect.y,x.rect.width,x.rect.height].every(Number.isFinite)?x.rect:null,dip=r&&screen.screenToDipRect?screen.screenToDipRect(null,r):r
   const neu=JSON.stringify(dip)!==JSON.stringify(nachbar);nachbar=dip;if(an&&neu&&mitteX===null&&!zug)setze()
   const voll=!!x?.voll&&++vollZahl>1;if(!x?.voll)vollZahl=0 // erst die zweite Meldung zählt, ein kurzer Irrtum versteckt nichts
   if(an&&weg!==voll){weg=voll;drin=null;if(weg)w.hide();else w.showInactive()}
  }
  else if(op==='mitte'){mitteX=null;try{fs.rmSync(datei(),{force:true})}catch{};setze()}
  return {an,anker}
 })
 return {
  start(){uhr=setInterval(takt,16);uhr.unref?.()},
  an(){if(an)return;const w=win(),d=screen.getDisplayMatching(w.getBounds()),g=lies();an=true;dialog=weg=false;vollZahl=0;drin=null;flaeche=null;schirm=d.id;mitteX=null
   if(Number.isFinite(g.mitteX)){const q=screen.getDisplayNearestPoint({x:g.mitteX,y:g.y||0});schirm=q.id;mitteX=g.mitteX}
   w.hide();w.setMinimumSize(100,30);setze();w.setSkipTaskbar(true);w.setAlwaysOnTop(true,'screen-saver');w.showInactive()}, // versteckt umbauen, sonst sieht man es und Windows zeichnet manchmal nicht neu
  /** Das Fenster bleibt danach versteckt, bis der Aufrufer die Größe gesetzt hat und es zeigt */
  aus(){if(!an)return false;const w=win();an=weg=false;zug=null;drin=null;w.hide();w.setIgnoreMouseEvents(false);w.setSkipTaskbar(false);w.setAlwaysOnTop(false);w.setMinimumSize(280,320);return true},
  get aktiv(){return an},
  /** Ziehen: bleibt oben am Rand, wechselt mit der Maus auf den anderen Bildschirm */
  zieh(was){const w=win(),c=screen.getCursorScreenPoint();if(was==='start'){const b=w.getBounds(),m=b.x+(flaeche?flaeche.x+flaeche.width/2:b.width/2);zug={dx:c.x-m};nachbar=null}
   if(!zug)return;const d=screen.getDisplayNearestPoint(c);schirm=d.id;mitteX=Math.round(c.x-zug.dx);setze()
   if(was==='ende'){zug=null;drin=null;const b=w.getBounds();mitteX=b.x+Math.round(b.width/2);try{fs.writeFileSync(datei(),JSON.stringify({mitteX,y:d.workArea.y}))}catch{}}}
 }
}
module.exports={insel,lage,trifft}
