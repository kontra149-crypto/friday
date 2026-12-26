// Sprachausgabe, Lippensynchronisation und Gesicht beim Sprechen. Wird von index.html vor dem Dashboard geladen.
// Namen wie voicePlayer, silence, speakLine und voicePanel benutzt das Dashboard selbst.
let voiceRun=0, voicePlayer=null, voicePending=false, voiceInfo=null

// ------------------------------------------------------------ Gleiche Lautstärke für jeden Satz
/** Faktor, der einen Satz auf die übliche Sprechlautstärke bringt. Gemessen wird nur, wo gesprochen wird: Pausen zählen nicht. */
function tonAusgleich(pcm,sr){
 const n=Math.round(sr*.05),b=[];let spitze=0
 for(let i=0;i+n<=pcm.length;i+=n){let s=0;for(let k=i;k<i+n;k++){const v=pcm[k];s+=v*v;const a=v<0?-v:v;if(a>spitze)spitze=a}b.push(s/n)}
 const max=b.reduce((a,x)=>Math.max(a,x),0);if(!(max>1e-6))return 1 // Stille bleibt Stille
 const laut=b.filter(x=>x>max*.03),rms=Math.sqrt(laut.reduce((a,x)=>a+x,0)/laut.length)
 return Math.min(Math.max(.35,Math.min(2.5,.1/rms)),.95/spitze) // −20 dB, ohne zu übersteuern
}

// ------------------------------------------------------------ Ein Tonwerk für alle Stimmen
// Jede Äußerung bringt ihre eigenen Laut- und Mimikkurven mit (laute.js). Gezeigt wird immer der Wert an der Stelle,
// die gerade aus dem Lautsprecher kommt. Pausen, Sprünge und ausgelassene Bilder brauchen deshalb keine Sonderbehandlung.
const sprachTon=(()=>{
 let ctx=null,naechste=0,generation=0,ausgabe='',nummer=0,stummSeit=0
 const quellen=new Set() // was noch klingt oder klingen wird
 let spur=[]             // dieselben Äußerungen mit Nachlauf, bis der Mund wieder ruht
 const BILDVORLAUF=.012  // so lange braucht ein gezeichnetes Bild ungefähr bis auf den Monitor
 function kontext(){
  if(!ctx){ctx=new AudioContext();if(ausgabe)ctx.setSinkId?.(ausgabe).catch(()=>{})}
  if(ctx.state==='suspended')ctx.resume();return ctx
 }
 /** Stelle auf der Tonuhr, die gerade zu hören ist. Die Ausgabelatenz steckt genau einmal darin. */
 function hoerzeit(){
  if(!ctx)return 0
  const grob=ctx.currentTime-(ctx.outputLatency||0),o=ctx.state==='running'?ctx.getOutputTimestamp?.():null
  if(o?.contextTime>0&&o.performanceTime>0){const t=o.contextTime+(performance.now()-o.performanceTime)/1000;if(Math.abs(t-grob)<.15)return t} // läuft zwischen den Tonblöcken gleichmäßig weiter
  return grob
 }
 /** Spielt nach allem, was schon läuft. Ergebnis erst am Ende: true, oder false nach Abbruch. */
 async function spiele(bytes,{zeiten=null,text='',lautstaerke=1,pause=.12,beginn=()=>{},hoerbar=()=>{}}={}){
  const g=generation,c=kontext()
  const b=await c.decodeAudioData(bytes instanceof ArrayBuffer?bytes:bytes.slice().buffer)
  if(g!==generation)return false
  const x={id:++nummer,kurven:null,ende:Infinity,start:Infinity}
  // Kurven rechnet ein eigener Thread. Dauert das einmal länger, beginnt der Ton trotzdem
  const fertig=mimik.rechne({pcm:b.getChannelData?.(0)?.slice()||null,sr:b.sampleRate||48000,dauer:b.duration,zeiten,text,salz:x.id}).then(k=>{if(g===generation)x.kurven=k},e=>console.warn('Lautkurven:',e))
  await Promise.race([fertig,new Promise(r=>setTimeout(r,450))])
  if(g!==generation)return false
  const q=c.createBufferSource(),laut=c.createGain();laut.gain.value=lautstaerke*tonAusgleich(b.getChannelData(0),b.sampleRate);q.buffer=b;q.connect(laut);laut.connect(c.destination)
  x.q=q;x.laut=laut;x.start=Math.max(c.currentTime+.03,naechste);x.ende=x.start+b.duration;naechste=x.ende+pause;spur.push(x);stummSeit=0
  return new Promise(fertig=>{
   x.fertig=fertig;quellen.add(x)
   q.onended=()=>{if(quellen.delete(x))fertig(true)}
   q.start(x.start);beginn({start:x.start,dauer:b.duration});x.uhr=setTimeout(hoerbar,Math.max(0,(x.start-c.currentTime+(c.outputLatency||0))*1000)) // beginn: eingeplant, hoerbar: jetzt zu hören
  })
 }
 function stopp(){
  generation++;naechste=0;stummSeit=0
  for(const x of quellen){clearTimeout(x.uhr);x.q.onended=null;try{x.laut.gain.setTargetAtTime(0,ctx.currentTime,.006);x.q.stop(ctx.currentTime+.03)}catch{}x.fertig(false)} // 30 ms ausblenden statt knacken
  quellen.clear();spur=[] // der Mund geht danach weich in Ruhe
 }
 /** Bewegung ohne Ton: Vorschau und Messung. Nutzt denselben Weg wie echte Sprache. */
 async function stumm(text){const g=generation,k=await mimik.rechne({text,salz:++nummer});if(g!==generation||quellen.size)return 0;const x={id:nummer,kurven:k,start:performance.now()/1000,ende:0,stumm:true};x.ende=x.start+k.dauer;spur=[x];stummSeit=x.start;return k.dauer}
 /** Welche Äußerung ist jetzt zu sehen, und an welcher Stelle? null in Ruhe. */
 function lage(){
  if(!spur.length)return null
  const t=(stummSeit?performance.now()/1000:hoerzeit())+BILDVORLAUF
  while(spur.length&&t>spur[0].ende+.6)spur.shift()
  let x=null;for(const s of spur)if(t>=s.start-.12)x=s;else if(!x&&t>=s.start-.3)x=s
  return x?.kurven?{id:x.id,kurven:x.kurven,t:t-x.start}:null
 }
 /** Gerät für die Sprachausgabe, '' = Windows-Standard. Wirft, wenn es das Gerät nicht gibt. */
 async function ziel(id){ausgabe=id||'';if(ctx?.setSinkId)await ctx.setSinkId(ausgabe)}
 /** Kurzer Zweiklang, kostenlos und ohne Stimme. */
 function probe(){
  const c=kontext(),t=c.currentTime+.05
  for(const [f,s] of [[660,0],[880,.16]]){const o=c.createOscillator(),g=c.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t+s);g.gain.linearRampToValueAtTime(.22,t+s+.02);g.gain.exponentialRampToValueAtTime(.001,t+s+.5);o.connect(g);g.connect(c.destination);o.start(t+s);o.stop(t+s+.55)}
 }
 return {spiele,stopp,stumm,stummEnde(){if(stummSeit){spur=[];stummSeit=0}},lage,hoerzeit,ziel,probe,get aktiv(){return quellen.size>0},get ctx(){return ctx}}
})()
const satzpause=t=>/[?!]["“]?\s*$/.test(t)?.3:/[.:;…]["“]?\s*$/.test(t)?.24:.12

// ------------------------------------------------------------ Gesicht
// Eine Stelle mischt alles: Stimmung aus dem Dashboard, Sprache, Lidschlag, Atem. Danach schreibt niemand mehr Lippen, Lider oder Kopf.
window.addEventListener('load',()=>{
 const alt=faceUpdate,G=window.gesichtBild=mimik.gesicht()
 cfg.mimik=gefuehl.pruefe(cfg.mimik)
 const G6=window.gefuehle=gefuehl.steuerung(()=>cfg.mimik),uhr=()=>performance.now()/1000,sanft=matchMedia('(prefers-reduced-motion: reduce)')
 G6.uhr=uhr
 const g=x=>x>0?Math.min(1,x):0 // auch NaN wird 0: Das Gesicht kann nie über seine Grenzen gezogen werden
 // Die Grundhaltung ist entspannt. Lächeln, Brauen und Nicken kommen nur aus einem Gefühl oder der Betonung beim Sprechen
 const stimmung=()=>({laecheln:.03,brauen:0,ernst:g(.5*alertness),zuhoeren:g(listeningFace),schlaf:g(eyelid)})
 const ausdruck=(dt,l)=>{const p=G6.bild(uhr(),dt,{...l,stimmung:mood});if(sanft.matches)for(const k of ['drehen','nicken','neigen','sinken','nacken'])p[k]*=.35;return p}
 G.bild(0,null,{laecheln:0,brauen:0,ernst:0,zuhoeren:0,schlaf:0})
 faceUpdate=function(dt,t){
  alt(dt,t);G.bild(dt,sprachTon.lage(),stimmung(),{ausdruck,regler:cfg.mimik})
  // Klassisches Gesicht: dieselben Laute, nur mit dem alten Mund gezeichnet
  const m=G.mund;jaw=m.spalt/27;mundform.breit=.8*m.breit;mundform.rund=m.rund;mundform.zu=m.druck;mundform.zunge=Math.max(0,m.spitze)
 }
 const vorschau=previewState;previewState=k=>{vorschau(k);if(k==='talk')sprachTon.stumm('Alle Systeme sind online. Ich bin Friday. Was kann ich für dich tun?')}
 const still=silence;silence=function(){const sprach=voicePlayer||voicePending;still();sprachTon.stummEnde();if(sprach)G6.stopp(uhr())}
 if(desk?.voice)desk.voice('status').then(s=>{if(!s.error)voiceInfo=s}).catch(()=>{})
 desk?.voicePaket?.(p=>{if(voiceInfo)voiceInfo.paket=p;zeigePaket()})
})

// ------------------------------------------------------------ Sprechen ohne Backend und Stimmtest
function voiceNote(msg){
 const out=document.getElementById('voiceNote')
 if(out)out.textContent=msg
 else if(msg)notify(msg)
}
function silence(){
 voiceRun++
 if(voicePending)desk.voice('stop')
 voicePending=false
 if(voicePlayer){voicePlayer=null;sprachTon.stopp()}
}
async function speakLine(line,test=false){
 if(!desk?.voice||(!test&&!cfg.eleven))return
 silence()
 const run=voiceRun,leise=voiceInfo?.einstellungen.lautstaerke===0
 if(leise)return test?voiceNote('Die Lautstärke steht auf 0.'):undefined // stumm heißt auch: keine Credits
 voicePending=true
 if(test)voiceNote('Stimme wird geladen …')
 try{
  const {teile,lautstaerke}=await desk.voice('parts',[line])
  for(const teil of teile){
   const result=await desk.voice('say',teil)
   if(run!==voiceRun)return
   if(result.error){voicePending=false;voicePlayer=null;voiceNote(result.error);if(mood==='talk'){feel('idle');engage(false)}return}
   voicePlayer=sprachTon
   const ok=await sprachTon.spiele(result.bytes,{zeiten:result.zeiten,text:teil,lautstaerke,pause:satzpause(teil),beginn(){voicePending=false;feel('talk');$('#state').textContent='Spricht';if(test)voiceNote(result.quelle==='cache'?'Aus dem Speicher, ohne Credits.':'Friday spricht.')}})
   if(!ok||run!==voiceRun)return
  }
  voicePlayer=null;voicePending=false
  if(test)voiceNote('Stimmtest abgeschlossen.')
  if(mood==='talk'){feel('idle');engage(false)}
 }catch{if(run===voiceRun){silence();voiceNote('Sprachausgabe fehlgeschlagen. Bitte erneut testen.');if(mood==='talk'){feel('idle');engage(false)}}}
}

// ------------------------------------------------------------ Einstellungen
const groesse=b=>b<1e6?Math.max(b?1:0,Math.round(b/1e3))+' KB':(b/1e6).toFixed(1).replace('.',',')+' MB'
function zeigePaket(){const p=voiceInfo?.paket,z=document.getElementById('voicePack');if(z&&p)z.textContent=p.laeuft?'Lädt … noch '+p.offen+' von '+p.gesamt+' Sätzen':p.offen?p.offen+' von '+p.gesamt+' Sätzen fehlen, zusammen '+p.zeichen+' Zeichen.':'Vollständig geladen. Diese Sätze kosten nichts mehr.';const b=document.getElementById('voicePackLoad');if(b&&p){b.textContent=p.laeuft?'Anhalten':'Stimmpaket laden';b.hidden=!p.offen&&!p.laeuft}}
async function voicePanel(){
 const s=await desk.voice('status');if(s.error)return notify(s.error)
 voiceInfo=s
 const e=s.einstellungen,hat=k=>s.modelle.find(m=>m.id===e.modell).felder.includes(k)
 const live=window.fridayLive?.verbunden?window.fridayLive:null,an=live?live.status.einstellungen.stimme==='elevenlabs':!!cfg.eleven
 const regler=(k,n,a,b,aus='')=>'<label'+(aus?' style="opacity:.5"':'')+'>'+n+' <output>'+String(e[k]).replace('.',',')+'</output><input type=range min='+a+' max='+b+' step=.01 value='+e[k]+' data-v='+k+(aus?' disabled title="'+aus+'"':'')+'></label>'
 const nur=k=>hat(k)?'':'Dieses Modell wertet den Regler nicht aus'
 panel('ElevenLabs · Stimme',`<p class="dim">Der Schlüssel ist mit deinem Windows-Konto verschlüsselt und bleibt auf diesem Computer. Neue Sätze gehen als Text an ElevenLabs und kosten Credits.</p>
 <input id="voiceKey" type="password" maxlength="512" autocomplete="off" placeholder="${s.saved?'Schlüssel ist gespeichert':'ElevenLabs API-Key'}" style="width:100%;padding:12px">
 <div class="states"><button id="voiceSave" style="background:var(--a);color:#132535">Schlüssel speichern</button><button id="voiceCheck">Verbindung prüfen, kostenlos</button><button id="voiceRemove">Schlüssel löschen</button></div>
 <p id="voiceNote" role="status" style="white-space:pre-line"></p>
 <label>Antworten mit dieser Stimme sprechen<input type="checkbox" id="voiceEnabled" ${an?'checked':''}></label>
 <label style="gap:.9em">Testtext<input data-v="testtext" maxlength="300" value="${esc(e.testtext)}" style="flex:1"></label>
 <div class="states"><button id="voiceTest">Stimme testen</button><button id="voiceStop">Stopp</button></div>
 <label>Lautstärke <output>${Math.round(e.lautstaerke*100)} %</output><input type="range" min="0" max="1" step=".01" value="${e.lautstaerke}" data-v="lautstaerke"></label>
 <details id="voiceSound"><summary>Klang</summary>
 <label style="gap:.9em">Stimmen-ID<input data-v="stimme" maxlength="40" list="voiceList" spellcheck="false" value="${esc(e.stimme)}" style="flex:1"></label><datalist id="voiceList"></datalist><div class="states"><button id="voiceVoices">Meine Stimmen laden</button></div>
 <label>Modell<select data-v="modell">${s.modelle.map(m=>'<option value="'+m.id+'" '+(m.id===e.modell?'selected':'')+'>'+m.name+'</option>').join('')}</select></label>
 ${regler('stability','Stabilität',0,1,nur('stability'))}${regler('similarity_boost','Ähnlichkeit',0,1,nur('similarity_boost'))}${regler('style','Stilübertreibung',0,1,nur('style'))}${regler('speed','Sprechgeschwindigkeit',.7,1.2,nur('speed'))}
 <label ${hat('use_speaker_boost')?'':'style="opacity:.5"'}>Speaker Boost<input type="checkbox" data-v="use_speaker_boost" ${e.use_speaker_boost?'checked':''} ${hat('use_speaker_boost')?'':'disabled'}></label>
 <label>Fester Seed<input type="checkbox" data-v="seed_an" ${e.seed_an?'checked':''}><input type="number" min="0" max="4294967295" step="1" data-v="seed" value="${e.seed}" style="width:8em" ${e.seed_an?'':'disabled'}></label>
 <p class="dim">Der Seed macht Wiederholungen ähnlicher. Exakt gleich klingt nur ein Satz aus dem Speicher.</p><div class="states"><button id="voiceReset">Einstellungen zurücksetzen</button></div></details>
 <details id="voiceSaving"><summary>Sprach-Cache und Kosten</summary>
 <label>Häufige, unpersönliche Sätze speichern<input type="checkbox" data-v="cache" ${e.cache?'checked':''}></label>
 <p class="dim">Gespeichert: ${s.cache.anzahl} Sätze, ${groesse(s.cache.bytes)}. Persönliche Antworten landen nie auf der Festplatte. Änderst du die Stimme, werden neue Dateien angelegt.</p>
 <p class="dim" id="voicePack"></p><div class="states"><button id="voicePackLoad"></button><button id="voiceClear">Cache leeren</button></div>
 <label>Höchstens Zeichen im Monat<input type="number" min="0" max="1000000" step="500" data-v="monatslimit" value="${e.monatslimit}" style="width:8em"></label><p class="dim">Diesen Monat von Friday angefragt: ${s.verbrauch.toLocaleString('de-DE')} Zeichen.</p></details>
 <button onclick="settings()">Zurück</button>`)
 zeigePaket()
 const key=$('#voiceKey'),neu=async()=>{const [a,b]=['#voiceSound','#voiceSaving'].map(x=>$(x)?.open),y=$('#panel').scrollTop,n=$('#voiceNote')?.textContent;if(!key.isConnected)return;await zeichne();if($('#voiceSound')){$('#voiceSound').open=a;$('#voiceSaving').open=b;$('#panel').scrollTop=y;voiceNote(n||'')}}
 const zeichne=async()=>{const p=$('#panel'),auf=p.showModal;p.showModal=()=>{};try{await voicePanel()}finally{p.showModal=auf}}
 all('#content [data-v]').forEach(x=>{
  if(x.type==='range')x.oninput=()=>{x.previousElementSibling.value=x.dataset.v==='lautstaerke'?Math.round(x.value*100)+' %':x.value.replace('.',',')}
  x.onchange=async()=>{
   const k=x.dataset.v,w=x.type==='checkbox'?x.checked:x.type==='range'||x.type==='number'?+x.value:x.value,r=await desk.voice('set',{[k]:w})
   if(r.einstellungen)voiceInfo.einstellungen=r.einstellungen
   if(r.error){voiceNote(r.error);x.value=r.einstellungen?.[k]??x.value;return}
   if(['modell','seed_an','stimme'].includes(k))neu();else if(r.paket){voiceInfo.paket=r.paket;zeigePaket()}
  }
 })
 const schalte=on=>{cfg.eleven=on;save();if(live)live.setze('stimme',on?'elevenlabs':'aus');if(!on)silence()}
 $('#voiceEnabled').onchange=x=>schalte(x.target.checked)
 $('#voiceSave').onclick=async()=>{
  const request=desk.voice('save',key.value.trim());key.value=''
  const r=await request
  if(r.saved){voiceInfo.saved=true;$('#voiceEnabled').checked=true;schalte(true);key.placeholder='Schlüssel ist gespeichert'}
  voiceNote(r.error||'Gespeichert. „Verbindung prüfen“ kostet nichts.')
 }
 $('#voiceCheck').onclick=async()=>{voiceNote('Verbindung wird geprüft …');const r=await desk.voice('check');voiceNote(r.error||(r.ok?'Verbindung steht.\n':'')+r.zeilen.join('\n'))}
 $('#voiceTest').onclick=()=>speakLine($('#content [data-v=testtext]').value,true)
 $('#voiceStop').onclick=()=>{live?live.sende({type:'stopp'}):0;idleNow();voiceNote('Gestoppt.')}
 $('#voiceRemove').onclick=async()=>{if(!confirm('Den gespeicherten ElevenLabs-Schlüssel wirklich löschen?'))return;silence();key.value='';const r=await desk.voice('remove');$('#voiceEnabled').checked=false;schalte(false);voiceNote(r.error||'Schlüssel gelöscht.')}
 $('#voiceReset').onclick=async()=>{await desk.voice('reset');await neu();voiceNote('Alle Stimmeinstellungen stehen wieder auf den Ausgangswerten. Schlüssel und Cache sind unverändert.')}
 $('#voiceVoices').onclick=async()=>{const r=await desk.voice('voices');if(r.error)return voiceNote(r.error);$('#voiceList').innerHTML=r.liste.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.name)+'</option>').join('');voiceNote(r.liste.length?r.liste.length+' Stimmen geladen. Das Feld leeren, dann auswählen:\n'+r.liste.map(v=>v.name+' · '+v.id).join('\n'):'Keine eigenen Stimmen gefunden.')}
 $('#voiceClear').onclick=async()=>{const r=await desk.voice('cache-clear');voiceInfo=r;neu()}
 $('#voicePackLoad').onclick=async()=>{const p=voiceInfo.paket;if(p.laeuft)return desk.voice('pack-stop');if(!confirm(p.offen+' Sätze mit zusammen '+p.zeichen+' Zeichen bei ElevenLabs erzeugen? Das verbraucht Credits aus deinem Konto.'))return
  voiceInfo.paket={...p,laeuft:true};zeigePaket();const r=await desk.voice('pack');if(r.error)voiceNote(r.error);const n=await desk.voice('status');if(!n.error)voiceInfo=n;zeigePaket()}
 $('#panel').addEventListener('close',()=>{key.value=''},{once:true})
}
