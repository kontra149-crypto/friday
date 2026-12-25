// FPS messen: ein kurzer Lauf durch alles, was Leistung kostet. Gezählt werden wirklich gezeichnete Bilder, nichts wird geschätzt.
const messWerte=(()=>{
 /** Aus Zeitpunkten in Millisekunden: Bilder je Sekunde, die schwächsten 1 % und die längste Pause */
 function werte(z){
  if(z.length<3)return null;const d=[];for(let i=1;i<z.length;i++)d.push(z[i]-z[i-1]);const s=[...d].sort((a,b)=>a-b),spanne=z.at(-1)-z[0];if(!(spanne>0))return null
  const n=Math.max(1,Math.ceil(d.length*.01)),lang=s.slice(-n).reduce((a,x)=>a+x,0)/n
  return {fps:d.length*1000/spanne,tief:1000/lang,lang:s.at(-1),bilder:d.length}
 }
 /** Takt des Monitors aus dem mittleren Abstand, auf übliche Werte gerundet, wenn er nahe liegt */
 function takt(z){const d=[];for(let i=1;i<z.length;i++)d.push(z[i]-z[i-1]);if(!d.length)return 0;d.sort((a,b)=>a-b);const hz=1000/d[d.length>>1];return [60,75,90,100,120,144,165,170,180,200,240,280,360].find(x=>Math.abs(x-hz)<x*.03)||Math.round(hz)}
 function urteil(l,ziel){const m=Math.min(...l.map(x=>x.fps));return m>=ziel*.95?'Läuft voll flüssig.':m>=ziel*.75?'Läuft gut, mit kleinen Einbrüchen.':m>=30?'Läuft, aber langsamer als eingestellt.':'Zu langsam für flüssige Bewegung.'}
 return {werte,takt,urteil}
})()
const messung={laeuft:false,letzte:null}
async function fpsMessung(){
 if(messung.laeuft)return;if(cfg.still)return notify('Die Animationen sind angehalten. Schalte sie zum Messen wieder ein.');if(window.fridayLive?.spricht||mood!=='idle'&&mood!=='success')return notify('Ich messe, sobald ich fertig bin. Versuch es gleich noch einmal.')
 messung.laeuft=true;$('#panel').close();if(mini)zentrale();const vor=cfg.mode,sicht=tag.sicht;if(vor!==0)mode(0,false)
 const warte=ms=>new Promise(r=>setTimeout(r,ms)),bild=leben.bild,l=[];let z=[],alle=[],an=true;leben.bild=x=>{z.push(x);bild(x)};(function zaehle(x){if(x)alle.push(x);if(an)requestAnimationFrame(zaehle)})()
 const kacheln=()=>kachelListe().filter(i=>!$('#w'+i).hidden),teil=async(name,sek,tu,alleMs)=>{$('#toast').textContent='FPS-Messung: '+name;lastAction=performance.now();if(tu&&!alleMs)tu(0);await warte(350);z=[];const ende=performance.now()+sek*1000;let n=0;while(performance.now()<ende&&!document.hidden){lastAction=performance.now();if(alleMs){tu(n++);await warte(alleMs)}else await warte(200)}if(!document.hidden)l.push({name,...messWerte.werte(z)||{fps:z.length/sek,tief:z.length/sek,lang:sek*1000,bilder:z.length}})}
 try{
  await warte(700);await teil('Ruhe',4)
  await teil('Kacheln mit Lichtimpuls',5,n=>{const k=kacheln();if(k.length)leben.impuls(k[n%k.length])},900)
  await teil('Friday spricht',3,()=>previewState('talk'));idleNow()
  await teil('Ansicht wechseln',5,n=>mode(n%2?0:1),1250)
 }finally{an=false;leben.bild=bild;$('#toast').textContent='';clearScene();mode(0,false);if(vor===1)ringZeige(sicht);else if(vor!==0)mode(vor,false);messung.laeuft=false}
 if(document.hidden||l.length<4)return notify('Messung abgebrochen, das Fenster war nicht sichtbar.')
 const gl=document.createElement('canvas').getContext('webgl'),e=gl?.getExtension('WEBGL_debug_renderer_info'),karte=e?String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)).replace(/^ANGLE \([^,]*, ?/,'').replace(/ \(0x.*$| Direct3D.*$/,''):'unbekannt',echt=await Promise.resolve(window.friday?.monitor?.()).catch(()=>0),hz=Math.round(echt?.hz??echt)||messWerte.takt(alle),wunsch=Math.min(cfg.fps,hz),ziel=typeof bildtakt==='undefined'?wunsch:Math.round(hz/Math.max(1,Math.round(hz/wunsch)))
 gl?.getExtension('WEBGL_lose_context')?.loseContext();messung.letzte={wann:Date.now(),l,hz,ziel,karte,fenster:innerWidth+' × '+innerHeight,schaerfe:Math.round(devicePixelRatio*100),software:/swiftshader|basic render|llvmpipe/i.test(karte),guete:Math.round(quality*100)};messErgebnis();return messung.letzte
}
function messErgebnis(){
 const m=messung.letzte;if(!m)return;const r=x=>Math.round(x),zeilen=m.l.map(x=>'<tr><td>'+x.name+'</td><td><b>'+r(x.fps)+'</b></td><td>'+r(x.tief)+'</td><td>'+r(x.lang)+' ms</td></tr>').join('')
 panel('FPS-Messung','<p><b>'+(m.software?'Friday läuft gerade ohne Grafikkarte, deshalb ruckelt es.':messWerte.urteil(m.l,m.ziel))+'</b> Möglich sind hier '+m.ziel+' FPS'+(m.ziel>cfg.fps?' (jedes '+Math.round(m.hz/m.ziel)+'. Bild deines Monitors, so bleiben die Abstände gleich)':cfg.fps>m.hz?', mehr zeigt dein Monitor nicht':'')+'.</p><table id=messung><tr><th></th><th>FPS</th><th>schwächste 1 %</th><th>längste Pause</th></tr>'+zeilen+'</table><p class=dim>Grafikkarte: '+esc(m.karte)+'<br>Monitor: '+m.hz+' Hz · Fenster: '+m.fenster+' · Skalierung: '+m.schaerfe+' %<br>Eingestellt: '+cfg.fps+' FPS'+(cfg.bewegung.gaming?' · Gaming-Modus an':'')+(m.guete<100?' · Friday hat die Partikel auf '+m.guete+' % verringert':'')+'</p><div class=tasten><button type=button onclick="fpsMessung()">Noch einmal</button><button type=button id=messKopie>Ergebnis kopieren</button></div>')
 $('#messKopie').onclick=()=>{const t=document.createElement('textarea');t.value='F.R.I.D.A.Y. FPS-Messung\n'+m.l.map(x=>x.name+': '+r(x.fps)+' FPS, schwächste 1 %: '+r(x.tief)+', längste Pause: '+r(x.lang)+' ms').join('\n')+'\nGrafikkarte: '+m.karte+'\nMonitor: '+m.hz+' Hz, Fenster: '+m.fenster+', Skalierung: '+m.schaerfe+' %, eingestellt: '+cfg.fps+' FPS, Partikel: '+m.guete+' %';$('#content').append(t);t.select();const gut=document.execCommand('copy');t.remove();$('#messKopie').textContent=gut?'Kopiert':'Kopieren ging nicht'}
}
document.head.insertAdjacentHTML('beforeend','<style>#messung{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}#messung th{font-weight:400;font-size:.86em;color:#b9c8e0;text-align:right;padding:.3em 0}#messung td{padding:.5em 0;border-top:1px solid #ffffff1c;text-align:right}#messung td:first-child{text-align:left}</style>')
