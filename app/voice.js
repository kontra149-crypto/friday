// Sprachausgabe, Lippensynchronisation und Gesicht beim Sprechen. Wird von index.html vor dem Dashboard geladen.
// Namen wie voicePlayer, silence, speakLine und voicePanel benutzt das Dashboard selbst.
let voiceRun=0, voicePlayer=null, voicePending=false, voiceInfo=null

// ------------------------------------------------------------ Laute → Mundbilder
// Jeder Laut nennt für jedes Sprechwerkzeug [Ziel, Durchsetzung]. Was einem Laut egal ist, bestimmen die Nachbarn:
// beim k bleibt der Mund so offen wie beim Vokal daneben, beim u sind die Lippen schon im Laut davor rund.
const MUND={
 PP:{auf:[.1,.5],zu:[1,9]},FF:{auf:[.12,1.6],zu:[.42,5],breit:[.12,.5]},TH:{auf:[.18,.8],zunge:[.8,1]},
 DD:{auf:[.17,.75],zunge:[1,2.4]},nn:{auf:[.19,.6],zunge:[1,2]},kk:{auf:[.24,.28]},RR:{auf:[.24,.3]},
 SS:{auf:[.1,2],breit:[.3,.8],zunge:[.5,1]},CH:{auf:[.17,1.2],rund:[.62,1.6],zunge:[.3,.6]},
 aa:{auf:[.66,1],breit:[.08,.6],zunge:[0,.6]},E:{auf:[.43,1],breit:[.36,.9],zunge:[.15,.6]},I:{auf:[.21,1.1],breit:[.62,1.2],zunge:[.4,.6]},
 O:{auf:[.44,1],rund:[.72,1.6]},U:{auf:[.2,1.2],rund:[1,1.8]}}
const LAUTE=[['tsch','DD CH'],['sch','CH'],['chs','kk SS'],['äu','O I'],['eu','O I'],['ei','aa I'],['ai','aa I'],['ey','aa I'],['ay','aa I'],['au','aa U'],['ie','I I'],['ee','E E'],['oo','O O'],['aa','aa aa'],['ck','kk'],['ng','nn kk'],['pf','PP FF'],['ph','FF'],['qu','kk FF'],['tz','DD SS'],['th','DD'],['dt','DD'],['ss','SS'],['mm','PP'],['pp','PP'],['bb','PP'],
 ['a','aa'],['ä','E'],['e','E'],['i','I'],['j','I'],['y','U'],['o','O'],['ö','O'],['u','U'],['ü','U'],['b','PP'],['p','PP'],['m','PP'],['f','FF'],['v','FF'],['w','FF'],['d','DD'],['t','DD'],['l','nn'],['n','nn'],['g','kk'],['k','kk'],['c','kk'],['q','kk'],['x','kk SS'],['r','RR'],['s','SS'],['z','DD SS'],['ß','SS']]
function mundbilder(zeiten){
 const {z,a,e}=zeiten||{};if(!z?.length||z.length!==a?.length||z.length!==e?.length)return null
 const t=z.map(x=>String(x).toLowerCase()[0]||' ').join(''),aus=[]
 for(let i=0;i<t.length;){
  let laut=null
  if(t.startsWith('ch',i)&&!t.startsWith('chs',i))laut=['ch',/[aou]/.test(t[i-1]||'')?'kk':'CH']
  else if(/[^a-zäöüß]/.test(t[i-1]||' ')&&/^s[pt]/.test(t.slice(i)))laut=['s','CH']
  else if(t.startsWith('er',i)&&!/[a-zäöüß]/.test(t[i+2]||' '))laut=['er','aa',.42]
  else if(t[i]==='e'&&/[bdglmnrst]/.test(t[i-1]||'')&&/^e[nmlst]?(?![a-zäöüß])/.test(t.slice(i)))laut=['e','E',.6]
  else laut=LAUTE.find(l=>t.startsWith(l[0],i))
  if(!laut){i++;continue}
  const n=laut[0].length,bilder=laut[1].split(' '),von=a[i],bis=e[Math.min(t.length,i+n)-1],d=(bis-von)/bilder.length
  if(Number.isFinite(d)&&d>=0)bilder.forEach((v,k)=>aus.push({v,g:laut[2]||1,a:von+d*k,e:von+d*(k+1)}))
  i+=n
 }
 return aus
}

// ------------------------------------------------------------ Ein Tonwerk für alle Stimmen
const sprachTon=(()=>{
 let ctx=null,an=null,puffer,frq,naechste=0,generation=0,ausgabe=''
 const quellen=new Set(),mund={aktiv:false,laut:0,offen:0,breite:0,rund:0,zu:0,zunge:0,v:{}}
 const weich=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 // Muskeln springen nicht: jedes Werkzeug ist eine gedämpfte Feder. Zahl = Tempo, Kiefer träge, Lippenschluss flink
 const FEDER={offen:27,breite:21,rund:19,zu:52,zunge:34},tempo={offen:0,breite:0,rund:0,zu:0,zunge:0}
 let huelle=0,stillSeit=0
 function feder(k,soll,dt,w=FEDER[k]){ // genaue Lösung der kritisch gedämpften Feder, bei jeder Bildrate gleich
  const x=mund[k]-soll,e=Math.exp(-w*dt),c=tempo[k]+w*x;mund[k]=soll+(x+c*dt)*e;tempo[k]=(tempo[k]-w*c*dt)*e
 }
 function kontext(){
  if(!ctx){ctx=new AudioContext();an=ctx.createAnalyser();an.fftSize=1024;an.smoothingTimeConstant=.45;puffer=new Float32Array(1024);frq=new Float32Array(512);if(ausgabe)ctx.setSinkId?.(ausgabe).catch(()=>{})}
  if(ctx.state==='suspended')ctx.resume();return ctx
 }
 /** Kein Laut sieht zweimal gleich aus; kurze Vokale öffnen den Mund weniger als lange. */
 function lebendig(bilder){bilder?.forEach(b=>{b.k=(.9+.2*Math.random())*(.62+.38*Math.min(1,(b.e-b.a)/.12))});return bilder}
 /** Spielt nach allem, was schon läuft. Ergebnis erst am Ende: true, oder false nach Abbruch. */
 async function spiele(bytes,{zeiten=null,lautstaerke=1,pause=.12,beginn=()=>{},hoerbar=()=>{}}={}){
  const g=generation,c=kontext()
  const b=await c.decodeAudioData(bytes instanceof ArrayBuffer?bytes:bytes.slice().buffer)
  if(g!==generation)return false
  const q=c.createBufferSource(),laut=c.createGain();laut.gain.value=lautstaerke;q.buffer=b;q.connect(an);q.connect(laut);laut.connect(c.destination)
  const start=Math.max(c.currentTime+.03,naechste);naechste=start+b.duration+pause
  return new Promise(fertig=>{
   const x={q,laut,start,ende:start+b.duration,bilder:lebendig(mundbilder(zeiten)),fertig};quellen.add(x)
   q.onended=()=>{if(quellen.delete(x))fertig(true)}
   q.start(start);beginn({start,dauer:b.duration});x.uhr=setTimeout(hoerbar,Math.max(0,(start-c.currentTime+(c.outputLatency||0))*1000)) // beginn: eingeplant, hoerbar: jetzt zu hören
  })
 }
 function stopp(){
  generation++;naechste=0
  for(const x of quellen){clearTimeout(x.uhr);x.q.onended=null;try{x.laut.gain.setTargetAtTime(0,ctx.currentTime,.006);x.q.stop(ctx.currentTime+.03)}catch{}x.fertig(false)} // 30 ms ausblenden statt knacken
  quellen.clear();Object.assign(mund,{aktiv:false,laut:0,v:{}}) // der Mund schließt sich danach weich
 }
 function messe(dt){
  dt=Math.min(.1,dt)
  if(!quellen.size||!an){
   mund.aktiv=false;mund.laut=huelle=stillSeit=0;for(const k in FEDER)feder(k,0,dt,k==='offen'?15:12);for(const k in mund.v)mund.v[k]*=Math.exp(-dt*26);return mund}
  an.getFloatTimeDomainData(puffer);let s=0;for(const v of puffer)s+=v*v
  const laut=Math.min(1,Math.pow(Math.max(0,Math.sqrt(s/puffer.length)-.01)*4.8,.78)),t=ctx.currentTime-(ctx.outputLatency||0)+.035
  huelle+=(laut-huelle)*(1-Math.exp(-dt*(laut>huelle?22:9)));stillSeit=laut<.02?stillSeit+dt:0 // Silben statt Flackern
  const ziel={};let x=null;for(const q of quellen)if(t>=q.start-.2&&t<=q.ende+.1)x=q
  const summe={auf:0,breit:0,rund:0,zu:0,zunge:0},gewicht={auf:.12,breit:.3,rund:.35,zu:.6,zunge:.4} // Startgewicht = Ruhelage
  const dazu=(v,w,k=1,fern=w)=>{for(const n in MUND[v]){const [z,d]=MUND[v][n],g=d*(n==='rund'?fern:w);summe[n]+=g*z*(n==='auf'?k:1);gewicht[n]+=g}}
  if(x?.bilder){ // Zeitpunkte jedes Buchstabens von ElevenLabs
   const u=t-x.start
   for(const b of x.bilder){
    if(b.a>u+.2)break;if(b.e<u-.16)continue
    const eng=b.v==='PP'||b.v==='FF',vor=eng?.055:.09,nach=eng?.05:.1
    const w=b.g*Math.min(weich((u-b.a+vor)/vor),weich((b.e+nach-u)/nach)),fern=b.g*Math.min(weich((u-b.a+.19)/.17),weich((b.e+.14-u)/.13))
    if(w>(ziel[b.v]||0))ziel[b.v]=w;dazu(b.v,w,b.k,fern)}
  }else if(laut>.03){ // ohne Zeitpunkte: Klangfarbe schätzen (Formanten F1 und F2, Zischlaute)
   an.getFloatFrequencyData(frq);const hz=ctx.sampleRate/1024,band=(a,b)=>{let s=0,n=0;for(let i=Math.round(a/hz);i<=b/hz&&i<512;i++){s+=Math.pow(10,frq[i]/20);n++}return s/n||0}
   const f1t=band(230,430),f1h=band(560,1000),f2t=band(700,1150),f2h=band(1750,2700),zisch=band(4500,9000),z=zisch/(zisch+f1t*.09+f1h*.12+1e-9)
   const a=weich((f1h/(f1h+f1t+1e-9)-.2)/.42),hell=weich((f2h/(f2h+f2t*.45+1e-9)-.2)/.45)
   if(z>.6)ziel.SS=.9;else Object.assign(ziel,{aa:a*(1-.45*hell),E:hell*a*.8,I:hell*(1-a),O:(1-hell)*(1-a)*.75,U:(1-hell)*(1-a)*.35})
   if(laut<huelle*.5)ziel.PP=.12*(1-laut/(huelle*.5)) // kurzer Einbruch der Lautstärke = Verschluss
   for(const v in ziel)dazu(v,ziel[v])
  }
  const soll=n=>summe[n]/gewicht[n],zu=soll('zu'),pause=weich((stillSeit-.1)/.12) // Pause: Mund schließt weich
  mund.aktiv=true;mund.laut=laut
  feder('offen',Math.min(.92,soll('auf')*(.66+.62*huelle)*(1-pause)),dt)
  feder('breite',soll('breit')*(1-.8*pause),dt);feder('rund',Math.min(1,soll('rund'))*(1-pause),dt)
  feder('zu',Math.min(1,zu*1.1)*(1-pause),dt);feder('zunge',soll('zunge')*(1-pause),dt)
  for(const k in MUND)mund.v[k]=(mund.v[k]||0)+((laut<.018?0:(ziel[k]||0))-(mund.v[k]||0))*(1-Math.exp(-dt*32))
  return mund
 }
 /** Gerät für die Sprachausgabe, '' = Windows-Standard. Wirft, wenn es das Gerät nicht gibt. */
 async function ziel(id){ausgabe=id||'';if(ctx?.setSinkId)await ctx.setSinkId(ausgabe)}
 /** Kurzer Zweiklang, kostenlos und ohne Stimme. */
 function probe(){
  const c=kontext(),t=c.currentTime+.05
  for(const [f,s] of [[660,0],[880,.16]]){const o=c.createOscillator(),g=c.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t+s);g.gain.linearRampToValueAtTime(.22,t+s+.02);g.gain.exponentialRampToValueAtTime(.001,t+s+.5);o.connect(g);g.connect(c.destination);o.start(t+s);o.stop(t+s+.55)}
 }
 return {spiele,stopp,messe,mund,ziel,probe,get aktiv(){return quellen.size>0},get ctx(){return ctx}}
})()
const satzpause=t=>/[?!]["“]?\s*$/.test(t)?.3:/[.:;…]["“]?\s*$/.test(t)?.24:.12

// ------------------------------------------------------------ Gesicht
const rede={mittel:0,betont:0,zuletzt:-9,stille:0,lid:0,lidBasis:0,letztesLid:-9,blick:[0,0],wechsel:0,t:0}
window.addEventListener('load',()=>{
 const alt=faceUpdate
 faceUpdate=function(dt,t){
  eyelid=rede.lidBasis;alt(dt,t);rede.lidBasis=eyelid
  const m=sprachTon.messe(dt),r=rede;r.t+=dt
  if(m.aktiv||m.offen>.01){jaw=Math.max(0,m.offen);mundform.breit=m.breite;mundform.rund=Math.max(0,m.rund);mundform.zu=Math.max(0,m.zu);mundform.zunge=Math.max(0,m.zunge)}
  else if(voicePending||voiceInfo?.saved&&cfg.eleven&&mood==='talk'){const f=Math.exp(-dt*20);jaw*=f;for(const k in mundform)mundform[k]*=f} // keine Bewegung ohne Ton
  smile+=(m.breite-m.rund)*.16*Math.min(1,dt*12)
  if(m.aktiv){
   r.mittel+=(m.laut-r.mittel)*(1-Math.exp(-dt*1.6));r.stille=m.laut<.03?r.stille+dt:0
   if(m.laut>r.mittel*1.35+.05&&r.t-r.zuletzt>.55){r.betont=1;r.zuletzt=r.t} // betonte Silbe: kleines Nicken, Brauen
   if(r.t>r.wechsel){const weit=Math.random()<.22;r.wechsel=r.t+(weit?.35+Math.random()*.4:.8+Math.random()*1.7);r.blick=[(Math.random()-.5)*(weit?.42:.15),(Math.random()-.62)*(weit?.2:.09)]}
   if(r.stille>.16&&r.t-r.letztesLid>2.1){r.lid=.17;r.letztesLid=r.t} // Blinzeln in der Sprechpause
   const kraft=150*Math.min(.05,dt);vxG+=kraft*r.blick[0];vyG+=kraft*(r.blick[1]+.17*r.betont)
   listeningFace+=r.betont*.3*Math.min(1,dt*9)
  }else{r.mittel=r.stille=0;r.blick=[0,0]}
  r.betont*=Math.exp(-dt*6)
  if(r.lid>0){r.lid-=dt;eyelid=Math.max(eyelid,Math.sin(Math.PI*Math.max(0,Math.min(1,1-r.lid/.17))))}
 }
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
   const ok=await sprachTon.spiele(result.bytes,{zeiten:result.zeiten,lautstaerke,pause:satzpause(teil),beginn(){voicePending=false;feel('talk');$('#state').textContent='Spricht';if(test)voiceNote(result.quelle==='cache'?'Aus dem Speicher, ohne Credits.':'Friday spricht.')}})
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
