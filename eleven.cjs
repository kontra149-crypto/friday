// ElevenLabs ohne Electron: Einstellungen, Anfrage, Cache, Limit, Fehlertexte. Dadurch mit simulierten Antworten testbar.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const ADRESSE='https://api.elevenlabs.io/v1'
const STANDARD=Object.freeze({stimme:'8bkXKIU114gu1wYZeU5W',modell:'eleven_multilingual_v2',stability:.8,similarity_boost:.95,style:0,speed:1,use_speaker_boost:true,seed_an:true,seed:42,lautstaerke:1,cache:true,monatslimit:10000,testtext:'Hallo! Ich bin Friday. Wie kann ich dir helfen?'})
// felder: welche Regler das Modell auswertet · sprache: nimmt language_code an (Multilingual v2 laut Dokumentation nicht)
const MODELLE={
 eleven_multilingual_v2:{name:'Multilingual v2, gleichmäßig',felder:['stability','similarity_boost','style','use_speaker_boost','speed']},
 eleven_v4:{name:'Eleven v4, ausdrucksstark',felder:['stability','similarity_boost']},
 eleven_v4_turbo:{name:'Eleven v4 Turbo, schnell',felder:['stability','similarity_boost']},
 eleven_flash_v2_5:{name:'Flash v2.5, günstig',felder:['stability','similarity_boost','use_speaker_boost','speed'],sprache:true}
}
const zahl=(a,b,ganz)=>x=>{x=typeof x==='string'&&x.trim()?Number(x):x;return typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b&&(!ganz||Number.isInteger(x))?x:undefined}
const janein=x=>typeof x==='boolean'?x:undefined
const PRUEFE={
 stimme:x=>typeof x==='string'&&/^[A-Za-z0-9]{10,40}$/.test(x.trim())?x.trim():undefined,
 modell:x=>typeof x==='string'&&Object.hasOwn(MODELLE,x)?x:undefined,
 stability:zahl(0,1),similarity_boost:zahl(0,1),style:zahl(0,1),speed:zahl(.7,1.2),use_speaker_boost:janein,
 seed_an:janein,seed:zahl(0,4294967295,true),lautstaerke:zahl(0,1),cache:janein,monatslimit:zahl(0,1e6,true),
 testtext:x=>typeof x==='string'&&x.trim()&&x.trim().length<=300?x.trim():undefined
}
const NAMEN={stimme:'Stimmen-ID',modell:'Modell',stability:'Stabilität',similarity_boost:'Ähnlichkeit',style:'Stilübertreibung',speed:'Sprechgeschwindigkeit',seed:'Seed',monatslimit:'Monatslimit',testtext:'Testtext',lautstaerke:'Lautstärke'}

function koerper(text,e){
 const m=MODELLE[e.modell],k={text,model_id:e.modell,voice_settings:Object.fromEntries(m.felder.map(f=>[f,e[f]]))}
 if(e.seed_an)k.seed=e.seed
 if(m.sprache)k.language_code='de'
 return k
}

// ---------------------------------------------------------------- Welche Sätze dürfen auf die Festplatte?
const FEST=['Ich bin bereit.','Einen Moment bitte.','Einen Moment, bitte.','Wie kann ich dir helfen?','Na, gut geschlafen?','Ich höre.','Notiert.','Gern.','Immer wieder gern.','Dafür bin ich da.','Okay.','Gemerkt.','Notiz gelöscht.','In Ordnung, ich lasse es.','Was soll ich notieren?','Nächster Titel.','Vorheriger Titel.','Ton aus.','Ton an.','Timer gestoppt.','Es läuft kein Timer.','Es ist nichts offen.','Du hast noch keine Notizen.','Herunterfahren abgebrochen.','Gesperrt.','Du kannst es bis dahin abbrechen.','Das kann ich noch nicht.','Heute steht nichts mehr an.','Ich habe das Team losgeschickt.','Ich sage Bescheid, wenn es fertig ist.','Soll ich den Computer wirklich herunterfahren?','Dabei ist etwas schiefgegangen.','Der Fehler steht im Protokoll.','Ich bin Friday, deine persönliche Assistentin.','Ich laufe hier auf deinem Computer.','Alle Systeme sind online. Ich bin Friday.','So klinge ich.','Na, wie findest du mich?']
const ANREDE='(?:, [A-Za-zÄÖÜäöüß]{2,20})?'
const PROGRAMME=['Discord','Spotify','WhatsApp','Steam','Google Chrome','Google','YouTube','Outlook','Word','Excel','Claude','ChatGPT','Visual Studio Code','Microsoft Edge','Microsoft Teams','Telegram','Signal','Obs Studio','Firefox','Rechner','Editor','Datei[- ]Explorer','PowerPoint']
const MUSTER=[new RegExp('^(?:Guten Morgen|Guten Tag|Guten Abend|Gute Nacht|Ich bin bereit|Hallo)'+ANREDE+'[.!]$'),
 new RegExp('^(?:'+PROGRAMME.join('|')+') (?:ist|wurde) (?:geöffnet|geschlossen)\\.$','i'),/^Lautstärke [a-zäöüß0-9]{1,24} (?:%|Prozent)\.$/,/^Timer läuft: [a-zäöüß0-9]{1,24} Minuten?\.$/,/^Heute steh(?:t ein Termin|en [a-zäöüß0-9]{1,12} Termine) an\.$/]
const FESTE=new Set(FEST.map(x=>x.toLowerCase()))
// Die Begrüßung als eine Aufnahme: Zwei einzeln erzeugte Kurzsätze klingen bei ElevenLabs hörbar verschieden, fast wie zwei Stimmen
const BEGRUESSUNG=new RegExp('^Guten (?:Morgen|Tag|Abend)'+ANREDE+'\\.(?: Na, gut geschlafen\\?)?(?: Heute steh(?:t ein Termin|en [a-zäöüß0-9]{1,12} Termine) an\\.)? Wie kann ich dir helfen\\?$')
const sauber=t=>t.replace(/\s+/g,' ').trim()
const unpersoenlich=t=>FESTE.has(sauber(t).toLowerCase())||MUSTER.some(m=>m.test(sauber(t)))||BEGRUESSUNG.test(sauber(t))
const PAKET=['Guten Morgen, Boss.','Guten Tag, Boss.','Guten Abend, Boss.','Gute Nacht, Boss.','Ich bin bereit, Boss.',...FEST.filter(x=>!['Einen Moment, bitte.','So klinge ich.','Na, wie findest du mich?'].includes(x)),...['dreißig','vierzig','fünfzig','sechzig','siebzig'].map(n=>'Lautstärke '+n+' Prozent.'),...['zehn','fünfzehn','zwanzig','dreißig'].map(n=>'Timer läuft: '+n+' Minuten.'),
 ...['Discord','Spotify','WhatsApp','Steam','Google Chrome','YouTube','Outlook','Word','Excel'].map(p=>p+' ist geöffnet.'),...['Discord','Spotify','WhatsApp','Steam'].map(p=>p+' ist geschlossen.')]

/** Feste Sätze bleiben einzeln (Cache), der Rest wird zusammengefasst: eine Anfrage klingt gleichmäßiger als viele.
    Der erste Satz geht allein los, sonst wartet man auf den Ton der ganzen Antwort. weiter: Sie spricht schon. */
function teile(saetze,cache=true,weiter=false){
 const ganz=sauber(saetze.join(' '));if(BEGRUESSUNG.test(ganz))return [ganz]
 const aus=[];let puffer='',erst=!weiter
 for(const s of saetze.map(x=>sauber(String(x))).filter(Boolean)){
  const fest=cache&&unpersoenlich(s)
  if(puffer&&(fest||puffer.length+s.length>320)){aus.push(puffer);puffer=''}
  if(fest){aus.push(s);if(s.length>=25)erst=false}else puffer+=(puffer?' ':'')+s
  if(erst&&puffer.length>=25){ // ein sehr langer erster Satz beginnt schon bis zum Komma
   const k=puffer.length>120?[...puffer.matchAll(/, /g)].map(m=>m.index+1).filter(i=>i>=40&&i<=110&&puffer.length-i>=25).at(0):0
   aus.push(k?puffer.slice(0,k):puffer);puffer=k?puffer.slice(k+1):'';erst=false}
 }
 if(puffer)aus.push(puffer)
 return aus.flatMap(t=>{const r=[];while(t.length>2000){const i=t.lastIndexOf(' ',2000);r.push(t.slice(0,i>0?i:2000));t=t.slice(i>0?i+1:2000)}return [...r,t]})
}

// ---------------------------------------------------------------- Fehler
const RECHTE={text_to_speech:'Text to Speech',voices_read:'Voices (Lesen)',models_read:'Models (Lesen)',user_read:'User (Lesen)'}
function deute(status,roh){
 const d=roh?.detail??roh??{},o=Array.isArray(d)?(d[0]||{}):typeof d==='string'?{message:d}:d
 const code=String(o.code||o.status||''),text=String(o.message||o.msg||''),t=text.toLowerCase(),hat=(...x)=>x.includes(code)
 const f=(art,satz)=>({art,text:satz,code,status})
 if(hat('invalid_api_key','missing_api_key','invalid_authorization_header'))return f('schluessel','Der API-Schlüssel ist ungültig oder wurde gelöscht. Bitte neu einfügen.')
 if(hat('missing_permissions','insufficient_permissions')||/missing the permission/.test(t)){
  const r=Object.keys(RECHTE).find(k=>t.includes(k));return f('berechtigung','Dem API-Schlüssel fehlt '+(r?'das Recht „'+RECHTE[r]+'“':'eine Berechtigung')+'. Das änderst du bei ElevenLabs unter API Keys.')}
 if(hat('quota_exceeded','insufficient_credits','api_key_quota_exceeded','payment_required')||status===402){
  if(code==='api_key_quota_exceeded'||/api[ -]?key/.test(t)&&/quota|limit|credit/.test(t))return f('schluessellimit','Das Credit-Limit dieses API-Schlüssels ist erreicht. Du kannst es bei ElevenLabs unter API Keys erhöhen.')
  if(code==='insufficient_credits'||/you have (?:only )?\d+ credits|your (?:account|quota|subscription)/.test(t))return f('guthaben','ElevenLabs meldet: kein Guthaben mehr frei. Hat dein Konto noch Credits, ist das Credit-Limit deines Schlüssels erreicht: ElevenLabs, API Keys.')
  return f('kontingent','ElevenLabs meldet ein erschöpftes Kontingent. Ob Konto oder Schlüssel betroffen ist, lässt sich nicht erkennen. Bitte beides prüfen.')}
 if(hat('voice_not_found','invalid_voice_id','voice_access_denied'))return f('stimme',code==='voice_access_denied'?'Dein Konto darf diese Stimme nicht verwenden.':'Diese Stimme gibt es in deinem ElevenLabs-Konto nicht.')
 if(hat('model_not_found','unsupported_model','model_access_denied','invalid_model_id','model_can_not_do_text_to_speech'))return f('modell','Dieses Modell ist für dein Konto nicht verfügbar. Bitte ein anderes wählen.')
 if(hat('feature_not_available','subscription_required'))return f('tarif','Das ist in deinem ElevenLabs-Tarif nicht enthalten.')
 if(hat('invalid_voice_settings'))return f('einstellung','ElevenLabs lehnt die Stimmeinstellungen ab. „Zurücksetzen“ behebt das.')
 if(hat('text_too_long','max_character_limit_exceeded'))return f('text','Der Text ist für dieses Modell zu lang.')
 if(hat('detected_unusual_activity'))return f('gesperrt','ElevenLabs hat den Zugriff wegen ungewöhnlicher Aktivität gesperrt. Bitte im Konto prüfen.')
 if(status===429)return f('tempo','ElevenLabs hat gerade zu viele Anfragen. Versuch es gleich noch einmal.')
 if(status>=500)return f('stoerung','ElevenLabs hat gerade eine Störung (HTTP '+status+').')
 if(status===401)return f('unklar','ElevenLabs hat den Zugriff abgelehnt. Schlüssel, Rechte oder Kontingent können die Ursache sein.')
 if(status===403)return f('berechtigung','ElevenLabs verweigert den Zugriff. Bitte Rechte des Schlüssels und Tarif prüfen.')
 return f('unklar','ElevenLabs hat die Anfrage abgelehnt (HTTP '+status+').')
}
const netzfehler=e=>e?.name==='TimeoutError'?{art:'netz',text:'ElevenLabs antwortet nicht. Bitte die Internetverbindung prüfen.'}:{art:'netz',text:'Netzwerkfehler: ElevenLabs ist nicht erreichbar. Bitte die Internetverbindung prüfen.'}

// ---------------------------------------------------------------- Dienst
function erstelle({ordner,schluessel,hole=fetch,adresse=ADRESSE}){
 const eDatei=path.join(ordner,'voice-settings.json'),vDatei=path.join(ordner,'voice-usage.json'),cOrdner=path.join(ordner,'voice-cache')
 const lies=(d,x)=>{try{return JSON.parse(fs.readFileSync(d,'utf8'))}catch{return x}}
 const schreibe=(d,inhalt)=>{fs.mkdirSync(path.dirname(d),{recursive:true});const t=d+'.'+crypto.randomBytes(3).toString('hex')+'.teil';fs.writeFileSync(t,inhalt);fs.renameSync(t,d)}
 let laufende=new Map(),sitzung=new Map(),paket=null

 function einstellungen(){
  const roh=lies(eDatei,{}),e={...STANDARD}
  for(const [k,p] of Object.entries(PRUEFE)){const w=p(roh?.[k]);if(w!==undefined)e[k]=w} // ein kaputter Wert reißt die anderen nicht mit
  return e
 }
 function setze(werte){
  const e=einstellungen()
  for(const [k,w] of Object.entries(werte||{})){
   if(!Object.hasOwn(PRUEFE,k))return {error:'Unbekannte Einstellung.'}
   const v=PRUEFE[k](w);if(v===undefined)return {error:'Ungültiger Wert für '+(NAMEN[k]||k)+'.',einstellungen:einstellungen()}
   e[k]=v
  }
  schreibe(eDatei,JSON.stringify(e,null,1));return {einstellungen:e}
 }
 const zuruecksetzen=()=>{schreibe(eDatei,JSON.stringify(STANDARD,null,1));return {einstellungen:{...STANDARD}}}

 const monat=()=>new Date().toISOString().slice(0,7)
 const verbrauch=()=>{const v=lies(vDatei,{});return v.monat===monat()&&v.zeichen>0?v.zeichen:0}
 const buche=n=>schreibe(vDatei,JSON.stringify({monat:monat(),zeichen:Math.max(0,verbrauch()+n)}))

 // Alles, was den Klang ändert, steckt im Namen: andere Stimme oder Regler ergeben andere Dateien
 const kennung=(text,e)=>crypto.createHash('sha256').update(JSON.stringify(['v1',adresse===ADRESSE?'':adresse,e.stimme,koerper(text,e)])).digest('hex')
 const dateien=k=>[path.join(cOrdner,k+'.mp3'),path.join(cOrdner,k+'.json')]
 function ausCache(k){const [m,j]=dateien(k);try{const b=fs.readFileSync(m);return b.length>200?{bytes:new Uint8Array(b),zeiten:lies(j,null),quelle:'cache'}:null}catch{return null}}
 function inCache(k,text,r){const [m,j]=dateien(k);try{schreibe(j,JSON.stringify(r.zeiten));schreibe(m,Buffer.from(r.bytes))}catch{}}
 function cacheStand(){let anzahl=0,bytes=0;try{for(const f of fs.readdirSync(cOrdner))if(f.endsWith('.mp3')){anzahl++;bytes+=fs.statSync(path.join(cOrdner,f)).size}}catch{}return {anzahl,bytes}}
 function cacheLeeren(){try{for(const f of fs.readdirSync(cOrdner))if(/^[0-9a-f]{64}\.(?:mp3|json)$/.test(f))fs.rmSync(path.join(cOrdner,f),{force:true})}catch{}sitzung.clear();return cacheStand()}

 async function frage(pfad,optionen={},ms=25000){
  const key=schluessel();if(!key)return {fehler:{art:'schluessel',text:'Bitte zuerst den API-Schlüssel speichern.'}}
  const abbruch=optionen.signal
  try{
   const r=await hole(adresse+pfad,{redirect:'error',...optionen,signal:abbruch?AbortSignal.any([abbruch,AbortSignal.timeout(ms)]):AbortSignal.timeout(ms),headers:{'xi-api-key':key,Accept:'application/json',...optionen.headers}})
   const inhalt=await r.json().catch(e=>{if(e?.name==='AbortError'||e?.name==='TimeoutError')throw e;return null})
   return r.ok?{ok:inhalt}:{fehler:deute(r.status,inhalt),abgelehnt:true}
  }catch(e){return abbruch?.aborted?{fehler:{art:'abbruch',text:'Abgebrochen.'}}:{fehler:netzfehler(e)}}
 }

 async function sage(roh,{nurCache=false,frisch=false}={}){
  const text=typeof roh==='string'?sauber(roh):''
  if(!text||text.length>2000)return {error:'Ungültiger oder zu langer Text.',art:'text'}
  const e=einstellungen(),k=kennung(text,e),fest=e.cache&&unpersoenlich(text)
  if(!frisch){
   const da=(fest&&ausCache(k))||sitzung.get(k)&&{...sitzung.get(k),quelle:'cache'};if(da)return da
  }
  if(nurCache)return {error:'Der Offline-Modus ist an. Diesen Satz kann ich deshalb nicht sprechen.',art:'offline'}
  if(laufende.has(k))return laufende.get(k).versprechen
  if(verbrauch()+text.length>e.monatslimit)return {error:'Dein eigenes Monatslimit für ElevenLabs ist erreicht ('+e.monatslimit.toLocaleString('de-DE')+' Zeichen).',art:'monatslimit'}
  const steuer=new AbortController(),eintrag={steuer};laufende.set(k,eintrag)
  eintrag.versprechen=(async()=>{
   buche(text.length) // vor der Anfrage buchen, damit das Limit auch bei parallelen Sätzen hält
   try{
    const {ok,fehler,abgelehnt}=await frage('/text-to-speech/'+e.stimme+'/with-timestamps?output_format=mp3_44100_128',{method:'POST',signal:steuer.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(koerper(text,e))})
    if(fehler){if(abgelehnt||fehler.art==='schluessel')buche(-text.length);return {error:fehler.text,art:fehler.art}}
    const bytes=ok?.audio_base64?new Uint8Array(Buffer.from(ok.audio_base64,'base64')):null
    if(!bytes||bytes.length<200)return {error:'ElevenLabs hat keinen Ton geliefert.',art:'unklar'}
    const a=ok.normalized_alignment||ok.alignment
    const r={bytes,zeiten:Array.isArray(a?.characters)&&Array.isArray(a.character_start_times_seconds)?{z:a.characters,a:a.character_start_times_seconds,e:a.character_end_times_seconds}:null}
    if(fest)inCache(k,text,r)
    sitzung.set(k,r);if(sitzung.size>40)sitzung.delete(sitzung.keys().next().value) // nur im Arbeitsspeicher
    return {...r,quelle:'neu'}
   }finally{laufende.delete(k)}
  })()
  return eintrag.versprechen
 }
 function stopp(){for(const l of laufende.values())l.steuer.abort();return {}}

 /** Kostenlos: liest nur Stimme, Modelle und Kontostand. */
 async function pruefe(){
  const e=einstellungen(),zeilen=[],[m,s,u]=await Promise.all([frage('/models'),frage('/voices/'+e.stimme),frage('/user/subscription')])
  const hart=[m,s,u].map(x=>x.fehler).find(x=>x&&['schluessel','netz','gesperrt'].includes(x.art));if(hart)return {ok:false,art:hart.art,zeilen:[hart.text]}
  const unlesbar=x=>x.fehler&&['berechtigung','unklar'].includes(x.fehler.art)
  let ok=true
  if(s.ok)zeilen.push('Stimme: '+(s.ok.name||e.stimme));else if(unlesbar(s))zeilen.push('Stimme: nicht prüfbar. '+s.fehler.text);else{ok=false;zeilen.push(s.fehler.text)}
  if(Array.isArray(m.ok)){const x=m.ok.find(x=>x.model_id===e.modell);if(x&&x.can_do_text_to_speech!==false)zeilen.push('Modell: '+(x.name||e.modell));else{ok=false;zeilen.push('Dieses Modell ist für dein Konto nicht verfügbar.')}}
  else zeilen.push('Modell: nicht prüfbar. '+(m.fehler?.text||''))
  if(Number.isFinite(u.ok?.character_limit)){const rest=u.ok.character_limit-u.ok.character_count;zeilen.push('Guthaben: '+Math.max(0,rest).toLocaleString('de-DE')+' Credits übrig');if(rest<=0)ok=false}
  else zeilen.push('Guthaben: nicht prüfbar. '+(u.fehler?.text||''))
  return {ok,zeilen}
 }
 async function stimmen(){const {ok,fehler}=await frage('/voices');return fehler?{error:fehler.text}:{liste:(ok?.voices||[]).filter(v=>v.category!=='premade').slice(0,60).map(v=>({id:String(v.voice_id),name:String(v.name||v.voice_id)}))}}

 let anrede='Boss';const paketSaetze=()=>PAKET.map(t=>t.replace(', Boss',anrede?', '+anrede:'')) // Grüße mit deiner Anrede
 const paketOffen=()=>{const e=einstellungen();return paketSaetze().filter(t=>!fs.existsSync(dateien(kennung(t,e))[0]))}
 const paketStand=()=>{const o=paketOffen();return {offen:o.length,gesamt:PAKET.length,zeichen:o.reduce((a,t)=>a+t.length,0),laeuft:!!paket}}
 async function paketLaden(melde=()=>{}){
  if(paket)return {error:'Das Stimmpaket wird schon geladen.'}
  if(!einstellungen().cache)return {error:'Bitte zuerst den Sprach-Cache einschalten.'}
  paket={halt:false};const p=paket
  try{for(const t of paketOffen()){if(p.halt)break;const r=await sage(t);if(r.error)return {error:r.error,...paketStand()};melde(paketStand())}}finally{paket=null}
  return paketStand()
 }
 const paketHalt=()=>{if(paket)paket.halt=true;return stopp()}

 return {einstellungen,setze,zuruecksetzen,sage,stopp,pruefe,stimmen,cacheStand,cacheLeeren,verbrauch,paketStand,paketLaden,paketHalt,setzeAnrede:n=>{anrede=/^[A-Za-zÄÖÜäöüß]{2,20}$/.test(String(n||'').trim())?String(n).trim():''}}
}
module.exports={erstelle,koerper,teile,unpersoenlich,deute,STANDARD,MODELLE,PAKET}
