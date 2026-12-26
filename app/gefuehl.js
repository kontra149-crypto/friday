// Gefühle im Gesicht: 15 Ausdrücke nach der Vorlage „Mimik V6“, ihre Zeitkurven und wann welcher gezeigt wird.
// Hier steht nur, WAS zu sehen sein soll. Gemischt und gezeichnet wird es an einer Stelle: mimik.gesicht().
// Lidschlag, Atem und die kleinen Blicke in Ruhe gibt es dort schon. Die gleichnamigen Werte der Vorlage bleiben deshalb ungenutzt.
const gefuehl=(()=>{
'use strict'
const NEUTRAL={natur:1,tempo:1,ruhe:1,einzeln:1}
// ---- Vorlage V6, Zahlen und Kurven unverändert. Dazu gekommen sind nur die Regler (stell) sowie staerke, vorrang und wechsel.
function dialogueMotion(random=Math.random,stell=()=>NEUTRAL){
 const between=(a,b)=>a+(b-a)*random()
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 const arc=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)))
 let blinkScale=1,drift=0,driftAt=0,driftGoal=0,headFollow=0,neck=0,beat=0
 let pose=Array(13).fill(0),speechMix=0,last=null,action='idle',since=0,level=1,speed=1,dir=1,blink=0,glance=0,tiny=0,glanceDir=1,until=-1,previous='',seriousUntil=-1
 function signal(type,t,{preview=false,serious=false,confidence=1,vorrang=false,wechsel=false,staerke=1}={}){
  if(preview||wechsel)seriousUntil=-1
  const w=stell(type)
  if(type==='sad'||serious)seriousUntil=t+9
  if(type==='sad'&&!preview&&previous==='sad'&&t<until+3)return
  if(type==='stop'||type==='idle'){action='idle';return}
  if(serious&&type!=='sad'){action='idle';return}
  if(confidence<.62||t<seriousUntil&&['greet','joke','thanks','joy','wow'].includes(type)){if(action!=='sad')action='idle';return}
  if(!preview&&!vorrang&&!wechsel&&type!=='sad'&&(t<until||previous===type&&t<until+4)){if(['unclear','idle','listen','ask','confirm','think'].includes(type))action='idle';return}
  action=type;since=t;previous=type;level=(.88+w.natur*between(-.12,.12))*staerke*w.einzeln;speed=(1+w.natur*between(-.14,.14))*w.tempo;dir=random()<.5?1:-1;until=t+between(3.8,6.6)*w.ruhe
 }
 function sample(t,{speaking=false,lip=0,nurGesten=false}={}){
  if(last===null||t-last>1||t<last){if(last!==null){action='idle';pose.fill(0)}last=t;blink=t+between(2.4,5.6);glance=t+between(4,8);tiny=t+between(6,13)}
  const dt=Math.max(0,t-last);last=t
  if(t>blink+.32){blink=t+between(3.3,8.9);blinkScale=between(.86,1.14)}
  if(t>driftAt){driftGoal=between(-.59,.59);driftAt=t+between(.7,2.7)}
  drift+=(driftGoal-drift)*(1-Math.exp(-dt/.037))
  if(t>glance+.93){glance=t+between(4.5,11);glanceDir=random()<.5?-1:1}
  if(t>tiny+.45)tiny=t+between(8,16)
  const u=(t-since)*speed,env=arc(u,0,.62,1.3,2.52),small=arc(u,0,.34,.7,1.53)
  let smile=0,brow=0,nod=0,tilt=0,look=0,soft=0,emphasis=0
  let openEyes=0,furrow=0,skew=0,part=0,down=0,press=0
  const held=arc(u,.02,.46,1.66,2.95),spark=arc(u,.04,.32,1.05,2.08)
  switch(action){
  case 'greet':smile=.99*env;brow=.27*small;break
  case 'thanks':smile=.78*env;nod=1.04*arc(u,.08,.51,.64,1.14)-.115*arc(u,1.03,1.31,1.38,1.75);openEyes=-.33*env;break
  case 'joke':smile=.75*env;brow=.42*spark;skew=.44*spark;openEyes=-.64*env;tilt=.44*env;break
  case 'listen':tilt=.8*held;brow=.65*env;openEyes=.72*env;down=-.72*arc(u,.04,.32,1.23,1.95);if(level>.87)nod=.58*arc(u,2.18,2.54,2.62,3.04);break
  case 'think':look=dir*5.5*arc(u,.04,.25,1.25,1.59);tilt=.5*dir*held;down=-2.15*spark;furrow=.65*held;press=.65*env;break
  case 'ask':brow=1.05*held;openEyes=.87*spark;tilt=.68*env;part=.26*env;break
  case 'explain':emphasis=.92*arc(u,.28,.66,1.04,1.85);brow=.57*spark;tilt=-.64*env;skew=.25*spark;break
  case 'sad':soft=1.16*arc(u,0,.65,2.12,3.48);tilt=-.68*soft;down=2.62*arc(u,.1,.59,1.83,2.94);openEyes=-.50*soft;press=.18*soft;break
  case 'unclear':brow=.31*held;tilt=1.19*dir*held;skew=1.06*dir*held;press=.28*env;openEyes=-.24*held;break
  case 'confirm':nod=.98*arc(u,.06,.47,.6,1.23);openEyes=-.34*small;break
  case 'wow':openEyes=1.25*spark;brow=1.38*spark;part=1.18*arc(u,.12,.43,1.12,2.2);emphasis=-.91*spark;break
  case 'doubt':skew=1.1*held;furrow=.65*held;look=-2.4*env;openEyes=-.72*held;press=.82*held;tilt=-.58*held;break
  case 'joy':smile=.72*env;openEyes=-.32*env;brow=.32*spark;part=.09*env;tilt=.19*env;break
  case 'focus':furrow=1.12*held;press=.95*held;openEyes=-.74*held;emphasis=.76*env;break
  }
  if(u>3.7)action='idle'
  const settle=arc(u,.43,.75,1.05,1.69)
  if(action==='wow'){brow*=1-.24*settle;part*=1-.31*settle;openEyes*=1-.23*settle}
  if(action==='joy'){brow*=.85;smile*=1-.08*settle;part*=.84}
  if(action==='sad'){down*=1.24;soft*=1-.09*settle}
  if(action==='think'){look=dir*(5.2*arc(u,.035,.15,1.1,1.32)+.64*arc(u,.56,.67,.9,1.07));down=-1.85*arc(u,.09,.19,.94,1.35)}
  if(action==='doubt'){look=-2.9*arc(u,.04,.16,.82,1.13);skew*=1-.18*settle}
  if(action==='confirm')nod-=.12*arc(u,.76,1.14,1.22,1.72)
  if(action==='ask')brow*=1-.15*settle
  const goals=[smile,brow,nod,tilt,look,soft,emphasis,openEyes,furrow,skew,part,down,press]
  const tau=[.11,.066,.088,.166,.026,.13,.14,.044,.091,.088,.087,.045,.112]
  for(let i=0;i<goals.length;i++){
   let k=tau[i]*(Math.abs(pose[i])>Math.abs(goals[i])&&i!==4?1.26:1)
   pose[i]+=(goals[i]*level-pose[i])*(1-Math.exp(-dt/k))
  }
  headFollow+=(pose[4]-headFollow)*(1-Math.exp(-dt/.187))
  neck+=(pose[3]-neck)*(1-Math.exp(-dt/.21))
  beat+=(lip-beat)*(1-Math.exp(-dt/.11))
  const idle=action==='idle'&&!nurGesten
  speechMix+=((speaking?1:0)-speechMix)*(1-Math.exp(-dt/.08))
  return {turn:headFollow,neck,beat,drift,cheeks:pose[0],wide:pose[7],furrow:pose[8],skew:pose[9],part:pose[10]*(1-speechMix),down:pose[11],press:pose[12]*(1-speechMix),smile:pose[0]*(1-.74*speechMix)*(1-Math.min(1,Math.max(0,lip))),brow:pose[1]+(idle?.16*arc(t-tiny,0,.14,.18,.43):0),nod:pose[2],tilt:pose[3],gaze:pose[4]+(idle?glanceDir*1.22*arc(t-glance,0,.16,.59,.9):0),soft:pose[5],emphasis:pose[6],blink:arc((t-blink)/blinkScale,0,.076,.101,.243),breath:Math.sin(1.38*t+.39*Math.sin(.71*t))+.17*Math.sin(2.21*t)}
 }
 function clear(){blinkScale=1;drift=driftAt=driftGoal=headFollow=neck=beat=0;last=null;pose.fill(0);speechMix=0;action='idle';until=seriousUntil=-1;previous=''}
 return {signal,sample,clear,get aktion(){return action},get seit(){return since},get ernst(){return seriousUntil}}
}
// ---- Die 15 Ausdrücke: Kennung, Signal der Vorlage, Name, Beispiel für die Einstellungen
const LISTE=[['begruessung','greet','Begrüßung'],['zuhoeren','listen','Zuhören'],['humor','joke','Humor'],['nachdenken','think','Nachdenken'],['rueckfrage','ask','Rückfrage'],['erklaeren','explain','Erklären'],['dank','thanks','Dank'],['mitgefuehl','sad','Mitgefühl'],['unsicherheit','unclear','Unsicherheit'],['bestaetigung','confirm','Bestätigung'],['ruhe','idle','Ruhe'],['ueberraschung','wow','Überraschung'],['skepsis','doubt','Skepsis'],['freude','joy','Freude'],['konzentration','focus','Konzentration']]
const SIGNAL=Object.fromEntries(LISTE.map(([k,s])=>[k,s])),KENNUNG=Object.fromEntries(LISTE.map(([k,s])=>[s,k]))
/** Alle Regler, 1 = Vorlage V6: [Kennung, Name, kleinster, größter Wert, Hinweis] */
const REGLER=[['staerke','Gesamtintensität',0,1.5],['laecheln','Lächeln',0,1.5],['brauen','Augenbrauen',0,1.5],['augen','Augenbewegungen',0,1.5],['blinzeln','Blinzelhäufigkeit',.4,2],['kopf','Kopfbewegungen',0,1.5],['nicken','Nicken',0,1.5],['atem','Atmung',0,1.5],
 ['mikro','Kleine Regungen in Ruhe',0,2],['tempo','Übergangsgeschwindigkeit',.6,1.6],['natur','Natürliche Abweichung',0,2],['ruhe','Ruhezeit zwischen Gefühlen',.5,2.5]]
const STANDARD=Object.freeze({an:true,auto:true,...Object.fromEntries(REGLER.map(([k])=>[k,1])),einzeln:Object.freeze(Object.fromEntries(LISTE.map(([k])=>[k,1])))})
const grenze=(w,a,b,sonst)=>typeof w==='number'&&Number.isFinite(w)?Math.min(b,Math.max(a,w)):sonst
/** Gespeicherte Werte prüfen: Was fehlt oder kaputt ist, bekommt den Wert der Vorlage. */
function pruefe(roh){
 const r=roh&&typeof roh==='object'?roh:{},aus={an:r.an!==false,auto:r.auto!==false,einzeln:{}}
 for(const [k,,a,b] of REGLER)aus[k]=grenze(r[k],a,b,1)
 for(const [k] of LISTE)aus.einzeln[k]=grenze(r.einzeln?.[k],0,1.5,1)
 return aus
}
const LEISE=new Set(['listen','think','idle']) // solche Regungen weichen einem echten Gefühl sofort
/** Eine Steuerung für das ganze Gesicht. holen liefert die aktuellen Einstellungen. Alle Zeiten in Sekunden derselben Uhr. */
function steuerung(holen=()=>STANDARD,zufall=Math.random){
 const S=()=>holen()||STANDARD,m=dialogueMotion(zufall,type=>{const s=S();return {natur:s.natur,tempo:s.tempo,ruhe:s.ruhe,einzeln:s.einzeln[KENNUNG[type]]??1}})
 let wartet=null,zustand='',seit=0,naechste=0,lippe=0,vorschauBis=-1,letztes='idle'
 const streu=(a,b)=>a+(b-a)*zufall()
 /** n: {gefuehl,staerke 0–1,sicher 0–1,ernst,wechsel,wann:'jetzt'|'sprechen',lauf} */
 function melde(n,t){
  const s=S(),type=SIGNAL[n?.gefuehl];if(!type||!s.an||!s.auto||t<vorschauBis)return false
  if(n.wann==='sprechen'){wartet={...n,wann:'jetzt',bis:t+30};return true}
  const sicher=grenze(n.sicher,0,1,1);if(sicher<.62)return false // unsicher heißt neutral
  const vorher=letztes
  m.signal(type,t,{serious:!!n.ernst,confidence:sicher,wechsel:!!n.wechsel,vorrang:LEISE.has(vorher)&&!LEISE.has(type),staerke:.6+.6*grenze(n.staerke,0,1,.65)})
  if(m.aktion===type&&type!=='idle'&&m.seit===t){letztes=type;return true}
  return false
 }
 /** Der erste Ton ist zu hören: Jetzt passt das Gefühl der Antwort. */
 function hoerbar(lauf,t){const w=wartet;if(!w||w.lauf!=null&&lauf!=null&&w.lauf!==lauf)return false;wartet=null;return t<w.bis&&melde(w,t)}
 function stopp(t){wartet=null;vorschauBis=-1;m.signal('stop',t)}
 function vorschau(kennung,t){if(!SIGNAL[kennung])return;wartet=null;vorschauBis=t+4.2;m.signal(SIGNAL[kennung],t,{preview:true});letztes=SIGNAL[kennung]}
 /** Je Bild einmal. lage: {spricht, zu: wie sehr Lippenschluss, Rundung und Öffnung den Mund brauchen 0–1, stimmung: listen|think|…} */
 function bild(t,dt,{spricht=false,zu=0,stimmung='idle'}={}){
  const s=S()
  if(stimmung!==zustand){zustand=stimmung;seit=t;naechste=t+(stimmung==='think'?.5:.12)}
  // Zuhören und Nachdenken gehören zum Zustand. Beides unregelmäßig, nie über ein anderes Gefühl hinweg
  if((zustand==='listen'||zustand==='think')&&t>=naechste&&s.an&&s.auto&&t>=vorschauBis){
   if(m.aktion==='idle'&&t>=m.ernst-7){m.signal(zustand,t,{staerke:1});if(m.seit===t)letztes=zustand}
   naechste=t+(zustand==='listen'?streu(5.5,12):streu(4.6,8.5))}
  // Der Mund gehört der Sprache: sofort abgeben, langsam zurücknehmen
  lippe+=(zu-lippe)*(1-Math.exp(-dt/(zu>lippe?.018:.13)))
  const p=m.sample(t,{speaking:spricht,lip:lippe,nurGesten:true}),an=s.an||t<vorschauBis?s.staerke:0,L=an*s.laecheln,B=an*s.brauen,A=an*s.augen,K=an*s.kopf
   return {laecheln:L*p.smile,wangen:L*p.cheeks,brauen:B*p.brow,innen:B*p.soft,zorn:B*p.furrow,schief:B*p.skew,weit:A*p.wide,
   blickX:A*p.gaze,blickY:A*p.down,drehen:K*(.012*p.tilt+.0058*p.turn),nicken:K*(.055*p.nod*s.nicken+.031*p.emphasis+.031*p.soft),neigen:K*.041*p.tilt,sinken:K*4.5*p.nod*s.nicken,nacken:K*p.neck,
   offen:an*p.part,pressen:an*p.press*(1-lippe),winkel:an*p.soft*(1-Math.min(1,lippe*2)),aktion:m.aktion}
 }
 return {melde,hoerbar,stopp,vorschau,bild,get aktion(){return m.aktion},get wartet(){return !!wartet},neu(){wartet=null;m.clear()}}
}
return {dialogueMotion,steuerung,pruefe,STANDARD,LISTE,REGLER}
})()
if(typeof module!=='undefined')module.exports=gefuehl
