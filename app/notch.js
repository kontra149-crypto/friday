// Friday in der Notch von EdgeGlass: schickt Zustand, Text und das gezeichnete Gesicht, nimmt Befehle an. Die Verbindung hält notch.cjs.
/** Welchen Ausschnitt des Porträts (2:3) braucht die Notch? kopf: nur das Gesicht als Quadrat für die zugeklappte Anzeige */
const notchAusschnitt=(b,h,kopf)=>kopf?{x:b*.2,y:h*.2,w:b*.62,h:b*.62}:{x:b*.02,y:h*.035,w:b*.96,h:h*.72}
if(typeof module!=='undefined')module.exports={notchAusschnitt}
if(typeof document!=='undefined'){
 const notch=window.notch={da:false,an:false,kopf:false,hoehe:120,fenster:true,letztes:0,packt:false,stand:''}
 /** Zeichnet gerade nur für die Notch: kleineres Bild, kein Hintergrund, höchstens 30 Bilder */
 Object.defineProperty(notch,'nur',{get:()=>notch.da&&notch.an&&!notch.fenster})
 /** Fenster ausgeblendet und niemand sieht in der Notch zu: gar nicht zeichnen. Zuhören und Antworten laufen weiter */
 Object.defineProperty(notch,'ruht',{get:()=>!notch.fenster&&!(notch.da&&notch.an)})
 if(cfg.insel||'insel' in cfg){if(cfg.insel){cfg.mode=0;mode(0,false)}delete cfg.insel;save()} // bis 0.9.20 hatte Friday eine eigene Dynamic Island
 const klein=document.createElement('canvas'),pinsel=klein.getContext('2d')
 notch.male=()=>{
  const t=performance.now();if(!notch.da||!notch.an||notch.packt||t-notch.letztes<(notch.kopf?60:32))return
  const q=$('#photo canvas');if(!q?.width)return;const a=notchAusschnitt(q.width,q.height,notch.kopf),h=notch.hoehe,w=Math.round(h*a.w/a.h)
  if(klein.width!==w||klein.height!==h){klein.width=w;klein.height=h}
  pinsel.globalCompositeOperation='source-over';pinsel.imageSmoothingQuality='high';pinsel.clearRect(0,0,w,h);pinsel.drawImage(q,a.x,a.y,a.w,a.h,0,0,w,h)
  if(!notch.kopf){ // weich auslaufen, damit keine Kante im Glas steht
   pinsel.globalCompositeOperation='destination-in';let g=pinsel.createLinearGradient(0,0,w,0);for(const [s,o] of [[0,0],[.16,1],[.84,1],[1,0]])g.addColorStop(s,'rgba(0,0,0,'+o+')');pinsel.fillStyle=g;pinsel.fillRect(0,0,w,h)
   g=pinsel.createLinearGradient(0,0,0,h);for(const [s,o] of [[0,0],[.06,1],[.86,1],[1,0]])g.addColorStop(s,'rgba(0,0,0,'+o+')');pinsel.fillStyle=g;pinsel.fillRect(0,0,w,h)}
  notch.packt=true;notch.letztes=t;klein.toBlob(async b=>{try{if(b&&notch.an)await desk.notch('bild',new Uint8Array(await b.arrayBuffer()))}catch{}finally{notch.packt=false}},'image/png')
 }
 function zustand(){
  if(!notch.da)return;const a=$('#answer'),x={laune:mood,text:(a.innerText??a.textContent).trim(),frage:!!window.fridayLive?.frage,gaming:gaming.an},s=JSON.stringify(x);if(s===notch.stand)return
  notch.stand=s;desk.notch('stand',x)
 }
 const TUN={befehl:x=>command(x.text),mikro:()=>$('#mic').click(),stopp:()=>window.fridayLive?.verbunden?fridayLive.sende({type:'stopp'}):idleNow(),gaming:()=>gaming.um(),ja:()=>$('#jaKnopf')?.click(),nein:()=>$('#neinKnopf')?.click()}
 desk?.notchNeu?.(x=>{
  if(x.op!=='lage')return TUN[x.op]?.(x)
  if(x.da&&!notch.da)notch.stand='';Object.assign(notch,{da:x.da,an:x.an===true,kopf:x.kopf===true,hoehe:x.hoehe||120,fenster:x.fenster});if(notch.an)notch.letztes=0;zustand()
 })
 setInterval(zustand,120)
 /** „Geh in die Notch“: das große Fenster verschwindet, wenn EdgeGlass da ist */
 window.inDieNotch=async()=>{if(!await desk?.notch?.('rein'))notify('EdgeGlass ist gerade nicht mit mir verbunden.')}
 // ---- Blick: Der Zeiger kommt vom Hauptprozess, deshalb folgt sie ihm auch über der Kopfleiste, anderen Fenstern und dem zweiten Bildschirm
 let selbst=0;window.addEventListener('pointermove',()=>{selbst=performance.now()},true)
 desk?.zeiger?.(([x,y,rel])=>{const t=performance.now();window.zeigerWelt=true
  if(rel){const b=$('#photo canvas')?.getBoundingClientRect();if(!b)return;x=b.left+b.width*.525+x*1.5;y=b.top+b.height*.36+y*1.5}
  else if(t-selbst<60)return
  if(cursorTarget&&Math.hypot(x-cursorTarget[0],y-cursorTarget[1])<2)return
  lastPointer=t;cursorTarget=[x,y];px=Math.max(-.5,Math.min(.5,x/innerWidth-.5));py=Math.max(-.5,Math.min(.5,y/innerHeight-.5))})
}
