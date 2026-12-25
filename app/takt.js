// Bildtakt: zeichnet im Gleichschritt mit dem Monitor, nimmt bei Bedarf zuerst dem Hintergrund Arbeit ab und misst auf Wunsch.
// Gesichtsschärfe, Tempo, Lautzeitpunkte und Stimme bleiben in jeder Stufe gleich.
const takt=(()=>{
'use strict'
const mitte=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[s.length>>1]:0},anteil=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.min(s.length-1,Math.floor(s.length*p))]:0}
class Takt{
 constructor(){this.alt=0;this.takte=[];this.hz=60;this.n=0;this.stufe=0;this.fenster=[];this.gut=0;this.schlecht=0;this.sperre=20;this.zuletzt=0;this.messung=null;this.seit=0;this.monitor=0}
 /** Bei jedem Bildschirmtakt aufrufen. true: jetzt zeichnen. Ein fester Teiler hält die Abstände gleichmäßig. */
 schlag(jetzt,ziel){
  const d=jetzt-this.alt;this.alt=jetzt
  if(d>0&&d<60){this.takte.push(d);if(this.takte.length>90)this.takte.shift();if(this.takte.length>=30&&this.n%15===0)this.hz=this.monitor>=24?this.monitor:Math.min(500,1000/anteil(this.takte,.3))} // echte Monitorfrequenz, wenn bekannt: unter Last käme der Takt sonst zu langsam und nichts würde nachgeregelt
  const wunsch=this.stufe>=3?Math.min(60,ziel):ziel;this.teiler=Math.max(1,Math.round(this.hz/wunsch))
  this.n++;return this.n%this.teiler===0
 }
 /** Ab wann ein Abstand auffällt. Bei 280 Hz kommt ein Bild leicht einmal 3,6 ms später, das sieht niemand und soll nichts kosten. */
 spaet(soll){return this.teiler===1?soll*1.5:soll+1500/this.hz}
 /** Nach dem Zeichnen: Abstand und Rechenzeit merken, Stufe nachführen. */
 bild(jetzt,rechen,regeln=true){
  const d=jetzt-this.zuletzt,soll=1000*this.teiler/this.hz,m=this.messung;this.zuletzt=jetzt
  if(m){if(d>0){m.d.push(d);m.r.push(rechen)}if(jetzt-m.start>m.dauer){this.messung=null;m.fertig(this.bericht(m))}}
  if(!(d>0&&d<1000))return
  if(!regeln){this.fenster.length=0;return}
  this.fenster.push(d>this.spaet(soll));if(this.fenster.length<Math.max(30,2000/soll))return
  const aus=this.fenster.filter(Boolean).length/this.fenster.length;this.fenster.length=0
  if(aus>.12){this.gut=0;if(++this.schlecht>=2&&this.stufe<3){this.stufe++;this.schlecht=0;this.seit=jetzt;this.sperre=Math.min(320,this.sperre*2)}}
  else{this.schlecht=0;if(aus<.02){this.gut++;if(this.stufe&&(jetzt-this.seit)/1000>this.sperre&&this.gut>5){this.stufe--;this.gut=0;this.seit=jetzt}}} // jede Rücknahme macht den nächsten Versuch seltener
 }
 miss(sekunden=30,warm=3){return new Promise(fertig=>setTimeout(()=>{this.messung={start:performance.now(),dauer:sekunden*1000,d:[],r:[],fertig}},warm*1000))}
 bericht({d,r}){const soll=1000*this.teiler/this.hz;return {bilder:d.length,hz:this.hz,ziel:1000/soll,median:mitte(d),p95:anteil(d,.95),p99:anteil(d,.99),laengster:Math.max(...d),aussetzer:d.filter(x=>x>this.spaet(soll)).length,fps:1000*d.length/d.reduce((a,b)=>a+b,0),rechenMedian:mitte(r),rechenP95:anteil(r,.95),stufe:this.stufe}}
}
return {Takt,mitte,anteil}
})()
if(typeof module!=='undefined')module.exports=takt
