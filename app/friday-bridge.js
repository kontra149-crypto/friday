// Verbindet das unveränderte Dashboard mit dem lokalen Backend.
// Wird nach dem Laden in die Seite gegeben und ersetzt nur Funktionen, die vorher simuliert waren.
// Ohne Backend bleibt jede ursprüngliche Funktion erhalten.
(()=>{
'use strict'
if(window.fridayLive)return
const F=window.fridayLive={verbunden:false,status:null,pegel:0,modus:'aus',fehler:''}
const alt={doCommand,reply,intro,settings,wakeToggle,wakeStop,mode,faceUpdate,loadSong}
let ws=null,versuch=0,lauf=0,gegruesst=false,ruheTimer=0

document.head.insertAdjacentHTML('beforeend','<style>#stage article{overflow-x:hidden}#live button:not([title]),#content>button:not(.cta),#content p>button:not(.cta),#mcpliste .states button,#content .ruf,#teamliste button,#schritte button{border:1px solid #ffffff25;background-color:#ffffff12}#live label+button,#live p+button{margin-bottom:.4em}.bericht p{margin:.5em 0}.bericht h3{margin:1em 0 .3em;font-size:1.05em;color:var(--a)}.bericht .punkt{padding-left:1em;text-indent:-.8em}.bericht .punkt:before{content:"· "}.bericht pre{white-space:pre-wrap;background:#0006;padding:.8em;border-radius:10px;font-size:.9em}.bericht .zeile{display:flex;gap:.8em;border-top:1px solid #ffffff1c;padding:.35em 0}.bericht .zeile span{flex:1;min-width:0;overflow-wrap:anywhere}#live textarea{width:100%;background:#162135;border:1px solid #ffffff30;border-radius:10px;padding:.65em;color:inherit;font:inherit;min-height:5em}.art.cover{background-size:cover;background-position:center}.art.cover svg{visibility:hidden}</style>') // kein waagerechter Balken in den Karten

// ------------------------------------------------------------ Verbindung
const sende=n=>{if(ws?.readyState===1)ws.send(JSON.stringify(n));return ws?.readyState===1}
const kontext=()=>({stadt:cfg.city||'',termine:cfg.events.map(({txt,at})=>({txt,at})),aufgaben:cfg.tasks.map(({txt,done})=>({txt,done:!!done})),gpu:desk&&Number.isFinite(data?.values?.[1])?data.values[1]:null,stimmlaut:stimmlaut(),mimik:cfg.mimik?.an!==false&&cfg.mimik?.auto!==false})
const stimmlaut=()=>(F.status?.einstellungen.stimme==='elevenlabs'?voiceInfo?.einstellungen?.lautstaerke:F.status?.einstellungen.lautstaerke)??null
async function verbinde(z){
 z=z||(desk?.backend?await desk.backend():window.FRIDAY_ZUGANG)
 if(!z)return
 if(z.fehler){F.fehler=z.fehler;notify(z.fehler);return}
 const s=ws=new WebSocket(z.url);s.binaryType='arraybuffer'
 let kopf=null
 s.onopen=()=>s.send(JSON.stringify({token:z.token}))
 s.onmessage=e=>{
  if(typeof e.data!=='string'){if(kopf)spiele(kopf,e.data);kopf=null;return}
  const n=JSON.parse(e.data);if(n.type==='ton')kopf=n;else empfange(n)
 }
 s.onclose=()=>{if(s!==ws)return;F.verbunden=false;mikroAus();tonStopp();showWake(false);if(versuch++<3)setTimeout(()=>{if(s===ws)verbinde(z)},1000*versuch)}
}
desk?.backendNeu?.(z=>{versuch=0;verbinde(z)})

function empfange(n){
 window.dispatchEvent(new CustomEvent('friday-nachricht',{detail:n}))
 switch(n.type){
 case 'status':
  F.status=n;F.gesichert?.();if(n.einstellungen.anrede!==cfg.anrede){cfg.anrede=n.einstellungen.anrede;save();clock()}if(n.einstellungen.anrede!==F.anredeStimme)desk?.voice?.('anrede',F.anredeStimme=n.einstellungen.anrede);const neu=!F.verbunden;F.verbunden=true;versuch=0;states.talk='Spricht'
  if(cfg.eleven&&!cfg.stimmeUebernommen&&voiceInfo?.saved){cfg.stimmeUebernommen=true;save();setze('stimme','elevenlabs')} // deine bisherige Einstellung gilt weiter
  if(!gegruesst){gegruesst=true;sende({type:'gruss',start:true,kontext:kontext()});if(n.fehlend.length)notify('Noch nicht installiert: '+n.fehlend.join(', '));}
  if(neu){desk?.infobereich?.(!!cfg.hintergrund);if(!cfg.willkommen)setTimeout(willkommen,9000)}
  if(neu){wachVersuch=0;setTimeout(haltWach,600);setTimeout(frageWach,7000)}
  if($('#mcpliste')&&$('#panel').open)mcpPanel()
  zeichneEinstellungen();break
 case 'ui':if(n.karte!=null&&cfg.mode<2)pulse(n.karte);for(const u of n.ui)aktion(u,n);break
 case 'kalender':F.kalender=n.liste;lists();break
 case 'agenten':agenten(n);break
 case 'erinnerungen':erinnerungen(n.liste);break
 case 'gespraeche':gespraeche(n.liste,n.suche);break
 case 'gewohnheiten':gewohnheiten(n.liste);break
 case 'bildschirm':bildFuer(n);break
 case 'routinen':routinen(n.liste);break
 case 'sprich':elevenSprich(n);break
 case 'gefuehl':gefuehle.melde(n,gefuehle.uhr());break // nur fürs Gesicht: wird nie angezeigt oder gesprochen
 case 'medien':laeuft(n.titel);break
 case 'laden':F.laden=n.text;all('.ladestand').forEach(x=>x.textContent=n.text);break
 case 'oeffne':desk?.oeffne?desk.oeffne(n.url):window.open(n.url,'_blank','noopener');break
 case 'routine_lauf':F.schritt=performance.now();break
 case 'insel':desk?.insel?.('nachbar',n);break
 case 'zustand':zustand(n.name,n.text);break
 case 'antwort':lauf=n.lauf;antwort(n);break
 case 'teil':if(n.lauf>=lauf){lauf=n.lauf;zeige(n.text)}break
 case 'sprechen_ende':lauf=Math.max(lauf,n.lauf);ton.ende={lauf:n.lauf,stimmung:n.stimmung};pruefeEnde();setTimeout(()=>{if(!F.spricht&&!ton.wartend&&!sprachTon.aktiv){gefuehle.hoerbar(n.lauf,gefuehle.uhr());gefuehle.ende(gefuehle.uhr())}},250);break // ohne Stimme passt das Gefühl zum Text
 case 'stopp':if(n.leer&&!F.spricht){if(url&&!player.paused)player.pause();else if(fremdTitel?.spielt)sende({type:'medientaste',taste:'pause'})}tonStopp();gefuehle.stopp(gefuehle.uhr());schliesseFrage();ruhe(0);break
 case 'notaus':F.wachPause=true;break
 case 'verstanden':F.gehoert=[{text:n.text,treffer:n.treffer},...(F.gehoert||[])].slice(0,4);zeigeGehoert();break
 case 'gehoert':zeige('„'+n.text+'“');command(n.text);break
 case 'mikrofon':mikrofonModus(n);break
 case 'hinweis':notify(n.text);break
 case 'notizen':notizen(n.liste);break
 case 'protokoll':protokoll(n.liste);break
 case 'recherche':recherche(n);break
 case 'kontakte':kontakte(n.liste);break
 case 'telefon_code':telefonCode(n);break
 case 'mail':F.mailText=n.text;zeichneEinstellungen();break
 case 'google_skript':googleSkript(n.text);break
 case 'mcp':F.mcpStand[n.name]=n;if($('#mcpliste')&&$('#panel').open)mcpPanel();if(n.fehler)notify(n.fehler);break
 }
}

// Ein neues Fenster darf nicht vom ausklingenden Schließen des alten gleich wieder zugehen
const panelAlt=panel
panel=function(t,b){$('#panel').getAnimations().forEach(a=>{if(a.onfinish){a.onfinish=null;a.cancel()}});const war=$('#panel').open&&($('#einst')||F.zurueck);panelAlt(t,b);if(war&&t!=='Darstellung'&&!$('#zurueck')){F.zurueck=true;$('#title').insertAdjacentHTML('beforebegin','<button type=button id=zurueck onclick="settings()">← Einstellungen</button>')}}

// ------------------------------------------------------------ Fenster verschieben
// Überall ziehen, wo kein Knopf, Feld oder Fenster liegt: Kopfleiste, Hintergrund, Figur und Mini-Modus.
if(desk?.ziehen){
 const FEST='button,a,input,select,textarea,label,summary,article,dialog,[contenteditable],[data-fest]'
 $('.brandtext').parentElement.style.webkitAppRegion='no-drag'
 document.head.insertAdjacentHTML('beforeend','<style>.mini #avatar{-webkit-app-region:no-drag;pointer-events:auto;cursor:grab}header{cursor:grab}body.zieht,body.zieht *{cursor:grabbing!important}</style>')
 $('header').title='Ziehen verschiebt das Fenster, Doppelklick maximiert es'
 let ab=null,zieht=false,rufe=Promise.resolve(),wartet=false
 const ruf=(w,g)=>{if(w==='weiter'){if(wartet)return;wartet=true}rufe=rufe.then(()=>desk.ziehen(w,g)).catch(()=>{}).then(()=>{if(w==='weiter')wartet=false})}
 const ende=()=>{if(zieht)ruf('ende');ab=null;zieht=false;document.body.classList.remove('zieht')}
 window.addEventListener('pointerdown',e=>{const r=e.target.tagName==='DIALOG'&&e.target.getBoundingClientRect(),neben=r&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) // Rand um ein offenes Fenster
  ab=e.button===0&&e.isPrimary&&(neben||!e.target.closest?.(FEST))?{x:e.screenX,y:e.screenY,id:e.pointerId,griff:{x:e.clientX,y:e.clientY}}:null})
 window.addEventListener('pointermove',e=>{
  if(!ab)return
  if(!(e.buttons&1))return ende()
  if(!zieht){if(Math.hypot(e.screenX-ab.x,e.screenY-ab.y)<5)return
   zieht=true;try{document.documentElement.setPointerCapture(ab.id)}catch{}
   document.body.classList.add('zieht');getSelection()?.removeAllRanges()
   if(document.fullscreenElement)rufe=document.exitFullscreen().catch(()=>{}).then(()=>new Promise(r=>setTimeout(r,120)))
   ruf('start',ab.griff)}
  ruf('weiter')
 })
 for(const t of ['pointerup','pointercancel','blur'])window.addEventListener(t,ende)
 window.addEventListener('dblclick',e=>{if(!mini&&e.target.closest?.('header')&&!e.target.closest(FEST))desk.window('max')})
}

// ------------------------------------------------------------ Darstellung
// Lange Antworten bleiben ganz lesbar: der Text wächst mit, der gesprochene Satz ist hervorgehoben und rollt mit
document.head.insertAdjacentHTML('beforeend',`<style>#stage[data-antwort=lang] #greet{display:none}#stage[data-antwort=lang] #identity{width:min(780px,44%);bottom:15%;pointer-events:none;background:none!important}
#stage[data-antwort=lang]:not([data-mode="4"]) #identity{padding:0}
#stage[data-antwort=lang] #answer{pointer-events:auto;max-height:min(25vh,250px);overflow:auto;overscroll-behavior:contain;margin:.5em 0 0;padding:.9em 1.2em;text-align:left;line-height:1.55;font-size:clamp(15px,1.06vw,20px);white-space:pre-line;overflow-wrap:anywhere;background:#0a1328e0;border:1px solid #e8f4ff26;border-radius:16px;box-shadow:0 10px 36px #04081866;text-shadow:none;user-select:text;cursor:auto;scrollbar-width:thin;scrollbar-color:#ffffff50 transparent;color:#dfe8f7;font-weight:400!important}
#answer span{transition:color .35s}#answer:has(.jetzt){color:#c3cfe2}#answer .jetzt{color:#fff}
#antwortTasten{display:none;gap:.5em;justify-content:center;margin-top:.6em;pointer-events:auto}#stage[data-antwort=lang] #antwortTasten,#stage[data-details] #antwortTasten{display:flex}#stage:not([data-antwort=lang]) #antwortTasten .nurlang,#stage:not([data-details]) #detailKnopf{display:none}#stage[data-mode="2"][data-details] #identity{display:block!important;opacity:1!important}#detailKnopf{color:var(--a)}#antwortTasten button{border:1px solid #ffffff2b;background:#0e1a33d9;padding:.42em .95em;font-size:.86em;text-shadow:none}
#stage[data-mode="2"][data-antwort=lang] #identity{display:block!important;opacity:1!important}#stage[data-mode="4"][data-antwort=lang] #identity{bottom:28%;width:min(560px,38%)}#stage[data-mode="4"][data-antwort=lang] #answer{max-height:46vh}
body.mini #stage[data-antwort=lang] #identity{width:92%;bottom:4%}body.mini #stage[data-antwort=lang] #answer{max-height:40vh;font-size:14px;padding:.7em .9em}
#panel:has(.verlauf){width:min(760px,94vw)}#panel .vorschau{max-height:46vh;overflow:auto;margin-bottom:1em}#panel:has(#gliste){width:min(680px,94vw)}#gsuche{width:100%;box-sizing:border-box;margin:.2em 0 .6em}#gliste h3{margin:1.3em 0 .2em}#gliste .gespraech{align-items:flex-start;padding:.7em 0;gap:.8em}#gliste details{all:unset;display:block;flex:1;min-width:0}#gliste details:not([open])>p{display:none}#gliste summary{list-style:none;cursor:pointer;display:flex;align-items:baseline;gap:.8em;color:inherit;border:0;padding:0}#gliste summary::-webkit-details-marker{display:none}#gliste summary b{flex:1;font-weight:500;overflow-wrap:anywhere}#gliste summary small{color:#b4c2d8;white-space:nowrap}#gliste summary:hover b{color:#cfe2ff}#gliste details p{margin:.6em 0 .2em;padding-left:.9em;border-left:2px solid #8fb8ff66;white-space:pre-line;line-height:1.5;user-select:text;overflow-wrap:anywhere;color:#d5deec}.verlauf article{all:unset;display:block;border-top:1px solid #ffffff1c;padding:.8em 0;white-space:pre-line;line-height:1.5;user-select:text;overflow-wrap:anywhere}.verlauf small{display:block;color:#b4c2d8;margin-bottom:.2em}
@media(max-width:900px){#stage[data-antwort=lang] #identity{width:94%}#stage[data-antwort=lang] #answer{max-height:120px}}</style>`)
$('#identity').insertAdjacentHTML('beforeend','<div id=antwortTasten><button type=button id=detailKnopf onclick="fridayLive.zeigeDetails()"></button><button type=button class=nurlang onclick="fridayLive.verlauf()">Groß anzeigen</button><button type=button class=nurlang onclick="fridayLive.antwortZu()">Schließen</button></div>')
F.antworten=[];const buchstaben=t=>String(t).toLowerCase().replace(/[^a-zäöüß0-9]/g,'')
/** Sätze für die Anzeige, getrennt wie beim Vorlesen: „25. Dezember“, „z. B.“ und „Dr. Meier“ bleiben zusammen */
function satzTeile(t){
 const aus=[];for(const x of t.match(/[^.!?…\n]*(?:[.!?…]+(?=["“»)\s]|$)["“»)]*|\n+|$|[.!?…]+)\s*/g).filter(Boolean)){const v=aus.at(-1);if(v&&!v.includes('\n')&&/(?:^|[^\wäöüß])(?:\d{1,2}|[a-zäöü]|ca|bzw|dr|nr|st|mio|mrd|ggf|evtl|inkl|vgl)\.\s*$/i.test(v))aus[aus.length-1]+=x;else aus.push(x)}return aus
}
function zeige(t){
 t=String(t??'');const a=$('#answer'),lang=t.length>105||t.includes('\n');F.satzNr=-1;F.selbstGerollt=false;F.textSeit=Date.now()
 if(t.length>1&&!t.startsWith('„')&&F.antworten.at(-1)?.text!==t){const l=F.antworten.at(-1);if(l&&t.startsWith(l.text)&&Date.now()-l.zeit<60000)l.text=t;else F.antworten.push({text:t,zeit:Date.now()});if(F.antworten.length>30)F.antworten.shift()} // Text, der nach und nach kommt, bleibt ein Eintrag
 if(lang){const s=satzTeile(t),y=a.scrollTop,gleich=st.dataset.antwort==='lang'&&t.startsWith(a.textContent.slice(0,40));a.replaceChildren(...s.map(x=>{const e=document.createElement('span');e.textContent=x;return e}));a.scrollTop=gleich?y:0;st.dataset.antwort='lang';if(F.aktuellerSatz&&buchstaben(t).includes(buchstaben(F.aktuellerSatz).slice(0,14)))mitlesen(F.aktuellerSatz)}
 else{a.textContent=t;delete st.dataset.antwort}
 if([2,3].includes(cfg.mode)&&!mini&&!lang)notify(t)
}
/** Hebt den Satz hervor, der gerade zu hören ist, und rollt nur dann mit, wenn du nicht selbst blätterst. */
function mitlesen(satz){
 F.aktuellerSatz=satz;if(st.dataset.antwort!=='lang')return
 const a=$('#answer'),alle=[...a.children],ziel=buchstaben(satz).slice(0,14);if(!ziel)return
 let i=alle.findIndex((e,k)=>k>F.satzNr&&buchstaben(e.textContent).startsWith(ziel.slice(0,Math.min(14,Math.max(4,buchstaben(e.textContent).length)))));if(i<0)i=Math.min(alle.length-1,F.satzNr+1);F.satzNr=i
 alle.forEach((e,k)=>e.className=k===i?'jetzt':k>i?'rest':'')
 const e=alle[i];if(e&&!F.selbstGerollt)a.scrollTo({top:Math.max(0,e.offsetTop-a.offsetTop-a.clientHeight*.3),behavior:'smooth'})
}
const gelesen=()=>{F.aktuellerSatz=null;all('#answer span').forEach(e=>e.className='')}
for(const x of ['wheel','pointerdown'])$('#answer').addEventListener(x,()=>{F.selbstGerollt=true},{passive:true})
// Nichts schiebt sich von selbst vor Friday: Quellen, Ergebnisse und laufende Arbeit warten hinter einem Knopf unter der Antwort
let detailUhr=0
const detailsWeg=()=>{clearTimeout(detailUhr);delete st.dataset.details} // „Zeig die Details“ geht danach trotzdem noch
function biete(name,auf){F.details=auf;$('#detailKnopf').textContent=name;st.dataset.details='1';clearTimeout(detailUhr);detailUhr=setTimeout(detailsWeg,120000);if(F.zeigen){F.zeigen=false;auf()}}
F.zeigeDetails=()=>{if(!F.details)return false;F.details();return true}
F.antwortZu=()=>{detailsWeg();delete st.dataset.antwort;$('#answer').textContent='Wie kann ich dir helfen?'}
F.verlauf=()=>panel('Antworten','<div class=verlauf>'+([...F.antworten].reverse().map(x=>'<article><small>'+new Date(x.zeit).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr</small>'+esc(x.text)+'</article>').join('')||'<p>Noch keine Antworten in dieser Sitzung.</p>')+'</div>')
function zustand(name,text){
 clearTimeout(ruheTimer);clearScene();showLook=0
 if(text)zeige(text)
 if(name==='denken'||name==='recherche'){engage(true);feel('think');if(name==='recherche')$('#state').textContent='Recherchiert'}
 if(name==='zuhoeren'){engage(true);feel('listen')}
 if(name==='fehler'){engage(false);feel('warn');ruhe(3500)}
}
function ruhe(ms){
 clearTimeout(ruheTimer)
 ruheTimer=setTimeout(()=>{if(F.offen)return;clearScene();feel('idle');engage(false);lightTarget=null
  if(st.dataset.antwort!=='lang')ruheTimer=setTimeout(()=>{if(mood==='idle'&&st.dataset.antwort!=='lang'&&Date.now()-(F.textSeit||0)>11000)$('#answer').textContent='Wie kann ich dir helfen?'},12000)},ms) // lange Antworten bleiben stehen, bis du sie schließt oder etwas Neues fragst
}
function antwort(n){
 clearTimeout(ruheTimer);clearScene();detailsWeg();zeige(n.text)
 if(n.karte!=null&&cfg.mode<2)pulse(n.karte)
 if(!n.ui.some(u=>u.aktion==='bestaetigen'))schliesseFrage()
 for(const u of n.ui)aktion(u,n)
 F.zeigen=false
}
function aktion(u,n){
 if(u.aktion==='termin'){cfg.events.push({txt:u.txt,at:u.at});lists()}
 else if(u.aktion==='termin_weg'){const i=cfg.events.findIndex(o=>o.txt===u.txt&&o.at===u.at);if(i>=0){cfg.events.splice(i,1);lists()}}
 else if(u.aktion==='termin_aendern'){const o=cfg.events.find(o=>o.txt===u.txt&&o.at===u.alt);if(o){o.at=u.at;delete o.notified;delete o.gesagt;lists()}}
 else if(u.aktion==='kontakte')sende({type:'kontakte'})
 else if(u.aktion==='aufgabe'){cfg.tasks.push({txt:u.txt});lists()}
 else if(u.aktion==='aufgabe_weg'){const i=cfg.tasks.findLastIndex(o=>o.txt===u.txt&&!o.done);if(i>=0){cfg.tasks.splice(i,1);lists()}}
 else if(u.aktion==='stimme_laut'){ // gilt schon für die Antwort, die gleich kommt
  if(F.status?.einstellungen.stimme==='elevenlabs')desk?.voice?.('set',{lautstaerke:u.wert}).then(r=>{if(r.einstellungen&&voiceInfo)voiceInfo.einstellungen=r.einstellungen;if(r.error)notify(r.error)})
  else if(F.status){F.status.einstellungen.lautstaerke=u.wert;setze('lautstaerke',u.wert)}
 }
 else if(u.aktion==='ort')weatherForm()
 else if(u.aktion==='musik'){library=u.titel;index=0;loadSong()}
 else if(u.aktion==='medien')medien(u.taste)
 else if(u.aktion==='notizen')notizen(u.liste)
 else if(u.aktion==='erinnerungen')erinnerungen(u.liste)
 else if(u.aktion==='gespraeche')gespraeche(u.liste,'')
 else if(u.aktion==='gewohnheiten')gewohnheiten(u.liste)
 else if(u.aktion==='routinen')sende({type:'routinen'})
 else if(u.aktion==='routine')sende({type:'routine',id:u.id})
 else if(u.aktion==='ansicht')ansicht(u.text)
 else if(u.aktion==='gaming')gaming.setze(u.an)
 else if(u.aktion==='fps')setTimeout(()=>fpsMessung(),1800) // erst zur Ruhe kommen
 else if(u.aktion==='quellen')biete(n.quellen.length===1?'1 Quelle':n.quellen.length+' Quellen',()=>quellenPanel(n))
 else if(u.aktion==='neu_laden')sende({type:'status'})
 else if(u.aktion==='bildschirmfoto')desk?.bildschirmfoto?.({monitor:u.monitor,fenster:u.fenster,kopieren:u.kopieren}).then(d=>u.telefon?sende({type:'telefon_bild',datei:d||''}):reply(d?'Das Bildschirmfoto liegt in deinen Bildern im Ordner FRIDAY'+(u.kopieren?' und in der Zwischenablage.':'.'):'Das Bildschirmfoto hat nicht geklappt.'))
 else if(u.aktion==='bestaetigen'){
  panel(u.titel||'Bestätigung',(u.text?'<div class="bericht vorschau">'+markdown(u.text)+'</div>':'')+'<p>'+esc(u.frage)+'</p><div class=states><button class=cta id=jaKnopf style="background:var(--a);color:#132535">Ja</button><button id=neinKnopf>Nein</button></div><small>Du kannst auch einfach antworten.</small>')
  F.frage=true;const waehle=x=>()=>{F.frage=false;$('#panel').close();command(x)};$('#jaKnopf').onclick=waehle('Ja');$('#neinKnopf').onclick=waehle('Nein')
 }
 else if(u.aktion==='ergebnis')biete('Details',()=>{panel(u.titel,'<div class=bericht>'+markdown(u.text)+'</div>'+quellenListe(n.quellen||[]));verknuepfe(n.quellen||[])})
}
const ansicht=t=>t==='gute nacht'?feel('sleep'):t==='spalten'||t==='zentrale'?mode(0):t==='orbit'||t==='mein tag'?tagBefehl('mein tag'):t==='mein team'?tagBefehl('mein team'):t==='avatar'?mode(2):t==='insel'?inselModus():t==='mini'?(performance.now()-(F.schritt??-1e4)<1500&&window.insel?.an?0:mode(3)):t==='kino'?mode(4):theme(Math.max(0,names.findIndex(x=>x.toLowerCase()===t)))
const quellenListe=q=>q.length?'<br><b>Quellen</b>'+q.map((x,i)=>'<p><a href="#" data-q="'+i+'">'+esc(x.titel)+'</a></p>').join(''):''
function verknuepfe(q){all('#content [data-q]').forEach(a=>a.onclick=e=>{e.preventDefault();const u=q[+a.dataset.q].url;desk?.oeffne?desk.oeffne(u):window.open(u,'_blank','noopener')})}
function quellenPanel(n){panel('Antwort mit Quellen','<p>'+esc(n.text)+'</p>'+quellenListe(n.quellen));verknuepfe(n.quellen)}
// Kleine, sichere Markdown-Darstellung: erst alles maskieren, dann nur bekannte Zeichen umwandeln
function markdown(t){
 const inline=x=>esc(x).replace(/&#42;&#42;(.+?)&#42;&#42;|\*\*(.+?)\*\*/g,(_,a,b)=>'<b>'+(a||b)+'</b>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\[([^\]]+)\]\(https?:[^)]+\)/g,'$1')
 let aus='',code=false
 for(const z of String(t).split('\n')){
  if(z.trim().startsWith('```')){aus+=code?'</pre>':'<pre>';code=!code;continue}
  if(code){aus+=esc(z)+'\n';continue}
  if(/^\s*\|?[\s:|-]{5,}\|?\s*$/.test(z)&&z.includes('-'))continue
  if(/^\s*\|.*\|\s*$/.test(z)){aus+='<div class=zeile>'+z.trim().slice(1,-1).split('|').map(c=>'<span>'+inline(c.trim())+'</span>').join('')+'</div>';continue}
  const h=z.match(/^#{1,4}\s+(.*)/),l=z.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/)
  aus+=h?'<h3>'+inline(h[1])+'</h3>':l?'<p class=punkt>'+inline(l[1])+'</p>':z.trim()?'<p>'+inline(z)+'</p>':''
 }
 return aus+(code?'</pre>':'')
}
function schliesseFrage(){if(F.frage){F.frage=false;if($('#panel').open)$('#panel').close()}}
$('#panel').addEventListener('close',()=>{if(F.frage){F.frage=false;command('Nein')}})
function notizen(liste){
 panel('Notizen',liste.length?liste.map(n=>'<div class=line><span title="'+esc(n.text)+'" style="white-space:normal">'+esc(n.text)+'<br><small>'+new Date(n.erstellt).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})+'</small></span><button title=Löschen data-n="'+n.id+'">'+I('x')+'</button></div>').join(''):'<p>Noch keine Notizen. Sag zum Beispiel „Notiz: Reifen wechseln“.</p>')
 all('#content [data-n]').forEach(b=>b.onclick=()=>sende({type:'notiz_loeschen',id:+b.dataset.n}))
}
function protokoll(liste){panel('Aktivitätsprotokoll',liste.map(p=>'<div class=line><span style="white-space:normal">'+esc(p.aktion)+'<br><small>'+new Date(p.zeit).toLocaleString('de-DE')+' · Stufe '+p.stufe+' · '+esc(p.ergebnis)+'</small></span></div>').join('')||'<p>Noch keine Einträge.</p>')}

function erinnerungen(liste){
 panel('Was ich über dich weiß',(liste.length?liste.map(n=>'<div class=line><input value="'+esc(n.text)+'" data-e="'+n.id+'" style="flex:1"><button title=Vergessen data-w="'+n.id+'">'+I('x')+'</button></div>').join('')+'<button id=export>Als Datei speichern</button>':'<p>Noch nichts. Sag zum Beispiel „Merke dir, dass ich Kaffee ohne Zucker trinke“.</p>'))
 all('#content [data-e]').forEach(b=>b.onchange=()=>sende({type:'erinnerungen',id:+b.dataset.e,text:b.value}))
 all('#content [data-w]').forEach(b=>b.onclick=()=>sende({type:'erinnerungen',loeschen:+b.dataset.w}))
 if($('#export'))$('#export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['# Erinnerungen\n\n'+liste.map(n=>'- '+n.text).join('\n')+'\n'],{type:'text/markdown'}));a.download='FRIDAY Erinnerungen.md';a.click()}
}
/** Friday will nachsehen, was auf dem Bildschirm steht. Das passiert nur, wenn du danach gefragt oder Ja gesagt hast. */
async function bildFuer(n){
 let daten=null;try{daten=await desk?.bildschirm?.({monitor:n.monitor})}catch{}
 sende({type:'bildschirm_bild',nr:n.nr,daten})
}
function gewohnheiten(liste){
 panel('Was ich über deine Gewohnheiten weiß','<p class=dim>Nur Programmname und Uhrzeit, höchstens 30 Tage, nur auf diesem Computer. Das geht an keine KI.</p>'+(liste.map(x=>'<div class=line><span>'+esc(x.was)+'<br><small>'+x.anzahl+(x.anzahl===1?' Start':' Starts')+', zuletzt '+new Date(x.zuletzt).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})+'</small></span></div>').join('')||'<p>Noch nichts.</p>')+(liste.length?'<p><button id=gweg>Alles löschen</button></p>':''))
 if($('#gweg'))$('#gweg').onclick=()=>sende({type:'gewohnheiten',loeschen:true})
}
/** Frühere Gespräche: nach Tagen, neueste zuerst, durchsuchbar, einzeln löschbar */
function gespraeche(liste,suche=''){
 const da=$('#gsuche'),tippt=da&&document.activeElement===da;if(tippt&&da.value.trim()!==suche)return // Antwort auf eine ältere Eingabe
 let tag='';const heute=new Date().toDateString(),gestern=new Date(Date.now()-864e5).toDateString()
 const zeilen=liste.map(x=>{const z=new Date(x.zeit),t=z.toDateString(),kopf=t===tag?'':'<h3>'+(t===heute?'Heute':t===gestern?'Gestern':z.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</h3>';tag=t
  return kopf+'<div class="line gespraech"><details><summary><b>'+esc(x.frage)+'</b><small>'+z.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr</small></summary><p>'+esc(x.antwort)+'</p></details><button title="Löschen" aria-label="Wortwechsel löschen" data-g="'+x.id+'">'+I('x')+'</button></div>'}).join('')
 const inhalt=zeilen||'<p>'+(suche?'Nichts gefunden.':'Noch kein Gespräch gespeichert.')+'</p>'
 if(da)$('#gliste').innerHTML=inhalt
 else{panel('Frühere Gespräche','<input id=gsuche type=search maxlength=200 autocomplete=off placeholder="Suchen, zum Beispiel: gestern Drucker" aria-label="Gespräche durchsuchen"><div id=gliste>'+inhalt+'</div>')
  $('#gsuche').value=suche;let uhr;$('#gsuche').oninput=e=>{clearTimeout(uhr);const q=e.target.value.trim();uhr=setTimeout(()=>sende({type:'gespraeche',suche:q}),250)}}
 all('#gliste [data-g]').forEach(b=>b.onclick=()=>sende({type:'gespraeche',loeschen:+b.dataset.g,suche:$('#gsuche').value.trim()}))
}
F.gespraechTage=(v,feld)=>{if(+v===0&&!confirm('Dann lösche ich alle gespeicherten Gespräche. Fortfahren?')){zeichneEinstellungen();return}F.setze('gespraeche_tage',+v)}
const WOCHE=['Mo','Di','Mi','Do','Fr','Sa','So']
function routinen(liste){
 F.routinen=liste
 panel('Routinen','<p class=dim>Starten per Knopf oder Stimme, zum Beispiel „Starte den Arbeitsmodus“.</p>'+liste.map(r=>'<div class=line><span style="white-space:normal">'+esc(r.name)+'<br><small>'+(r.zeit?r.zeit+' Uhr, '+(r.tage?[...r.tage].map(t=>WOCHE[t]).join(' '):'täglich')+' · ':'')+r.befehle.length+(r.befehle.length===1?' Schritt':' Schritte')+'</small></span><button data-r="'+r.id+'" data-t=start title=Starten>'+I('play')+'</button><button data-r="'+r.id+'" data-t=edit style="margin-left:0">Bearbeiten</button></div>').join('')+'<button class=cta id=neuR>Neue Routine</button>')
 all('#content [data-r]').forEach(b=>b.onclick=()=>{const r=F.routinen.find(x=>x.id===+b.dataset.r);if(b.dataset.t==='start'){$('#panel').close();sende({type:'routine',id:r.id,kontext:kontext()})}else routineEditor(r)})
 $('#neuR').onclick=()=>routineEditor({name:'',befehle:[''],zeit:'',tage:''})
}
const SCHRITTE=['Öffne Discord','Öffne Steam','Öffne Spotify','Öffne Outlook','Schließe Steam','Lautstärke auf 30','Stelle den Ton auf Kopfhörer','Schiebe Discord auf den zweiten Monitor','Wie wird das Wetter?','Was steht heute an?','Welche Aufgaben sind offen?','Lies die Nachrichten','Habe ich neue Mails?','Musik abspielen','Mini','Mein Tag','Zentrale','Kino','Timer auf 25 Minuten','Sag: Viel Spaß!']
function routineEditor(r){
 let b=[...r.befehle],tage=r.tage
 panel(r.id?'Routine bearbeiten':'Neue Routine','<form id=rf><input name=name required maxlength=60 placeholder="Name, zum Beispiel Feierabend" value="'+esc(r.name)+'"><datalist id=vor>'+SCHRITTE.map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist><div id=schritte></div><button type=button id=plus>'+I('plus')+'Schritt</button><label>Uhrzeit, optional<input type=time name=zeit value="'+esc(r.zeit)+'"></label><div class=states id=tage>'+WOCHE.map((t,i)=>'<button type=button data-d='+i+'>'+t+'</button>').join('')+'</div><small>Ohne Auswahl läuft sie täglich. Friday muss dafür geöffnet sein.</small><button class=cta>Speichern</button></form>'+(r.id?'<button id=rweg>Routine löschen</button>':''))
 const zeige=()=>{$('#schritte').innerHTML=b.map((x,i)=>'<div class=line><b style="min-width:1.4em">'+(i+1)+'</b><input list=vor maxlength=300 placeholder="Ein Befehl" value="'+esc(x)+'" data-i="'+i+'" style="flex:1"><button type=button data-h="'+i+'" title="Nach oben">↑</button><button type=button data-x="'+i+'" title=Entfernen style="margin-left:0">'+I('x')+'</button></div>').join('')
  all('#schritte input').forEach(e=>e.oninput=()=>b[+e.dataset.i]=e.value)
  all('#schritte [data-x]').forEach(e=>e.onclick=()=>{b.splice(+e.dataset.x,1);if(!b.length)b=[''];zeige()})
  all('#schritte [data-h]').forEach(e=>e.onclick=()=>{const i=+e.dataset.h;if(i)[b[i-1],b[i]]=[b[i],b[i-1]];zeige()})}
 const zeigeTage=()=>all('#tage [data-d]').forEach(e=>e.classList.toggle('active',tage.includes(e.dataset.d)))
 zeige();zeigeTage();$('#plus').onclick=()=>{b.push('');zeige();all('#schritte input').at(-1).focus()}
 all('#tage [data-d]').forEach(e=>e.onclick=()=>{tage=tage.includes(e.dataset.d)?tage.replace(e.dataset.d,''):tage+e.dataset.d;zeigeTage()})
 $('#rf').onsubmit=e=>{e.preventDefault();sende({type:'routinen',id:r.id,name:e.target.name.value,befehle:b,zeit:e.target.zeit.value,tage})}
 if($('#rweg'))$('#rweg').onclick=()=>sende({type:'routinen',loeschen:r.id})
}
function agenten(n){
 const neu=n.aktiv&&!F.team?.aktiv;F.team=n
 if(n.aktiv&&!tag.geht()&&(neu||!st.dataset.details))biete('Fortschritt',()=>agenten({...F.team,zeigen:true}))
 if(n.zeigen||$('#panel').open&&$('#teamliste')){ // in „Mein Tag“ steht das Team schon auf dem Ring
  const zeichen={wartet:'○','läuft':'◐',fertig:'●',fehler:'✕',abgebrochen:'–'}
  const inhalt='<div id=teamliste><p>'+esc(n.auftrag||'Noch kein Auftrag.')+'</p>'+(n.schritte.map(s=>'<div class=line><b style="min-width:1.4em">'+zeichen[s.status]+'</b><span style="white-space:normal">'+esc(s.agent)+' · '+s.status+'<br><small>'+esc(s.auftrag.slice(0,220))+'</small></span></div>').join('')||(n.aktiv?'<p class=dim>Friday plant die Schritte …</p>':''))+(n.usd?'<small>Kosten bisher '+n.usd.toFixed(3).replace('.',',')+' $</small>':'')+(n.aktiv?'<p><button id=teamstopp>Auftrag abbrechen</button></p>':'')+'</div>'
  if($('#teamliste')&&$('#panel').open)$('#content').innerHTML=inhalt;else panel(n.wer||'Agenten-Team',inhalt)
  if($('#teamstopp'))$('#teamstopp').onclick=()=>command(n.wer?'Agent abbrechen':'Team abbrechen')
 }
}
// ------------------------------------------------------------ Recherche live
function recherche(n,zeigen=false){
 const kurz=s=>{try{return new URL(s).hostname.replace(/^www\./,'')}catch{return s}}
 const letzte=n.schritte.at(-1)
 if(mood==='think')$('#state').textContent=!letzte?'Recherchiert':letzte.art==='suche'?'Sucht':letzte.art==='liest'?'Liest':letzte.art==='schritt'?'Plant':'Schreibt'
 if(!n.aktiv){if($('#rechercheliste')&&$('#panel').open)$('#panel').close();if(F.recherche&&$('#detailKnopf').textContent==='Fortschritt')detailsWeg();F.recherche=null;return}
 if(!F.recherche||!st.dataset.details)biete('Fortschritt',()=>F.recherche&&recherche(F.recherche,true))
 F.recherche=n
 const neu=!$('#rechercheliste')||!$('#panel').open
 if(neu&&!zeigen)return
 const zeile=(s,i)=>{const an=i===n.schritte.length-1;return '<div class=line><b style="min-width:1.4em">'+(an?'◐':'●')+'</b><span style="white-space:normal">'+(s.art==='schritt'||s.art==='fertig'?esc(s.text):s.art==='suche'?'Sucht nach „'+esc(s.text)+'“':s.art==='liest'?'Liest '+esc(kurz(s.text)):'Schreibt den Bericht'+(+s.text?' · '+s.text+' Wörter':''))+'</span></div>'}
 const plan=n.schritte.some(s=>s.art==='schritt'||s.art==='fertig'),inhalt='<div id=rechercheliste><p>'+esc(n.thema)+'</p>'+(n.schritte.map(zeile).join('')||'<p class=dim>Friday überlegt, wo sie suchen soll …</p>')+'<small>'+(plan?'':n.suchen===1?'1 Suche':n.suchen+' Suchen')+(n.seiten?' · '+(n.seiten===1?'1 Seite':n.seiten+' Seiten'):'')+'</small><p><button id=recherchestopp>Abbrechen</button></p></div>'
 if(neu){panel(plan?'Friday bereitet vor':'Recherche läuft',inhalt)}else $('#content').innerHTML=inhalt
 $('#recherchestopp').onclick=()=>{$('#panel').close();sende({type:'stopp'})}
}

// ------------------------------------------------------------ Smartphone, Kontakte, Google-Skript, MCP
function telefonCode(n){
 if(n.name){panel('Smartphone verbunden','<p>'+esc(n.name)+' ist jetzt mit Friday verbunden.</p><p class=dim>Schreib oder sprich im Chat mit ihr. Heikles fragt sie dort mit Ja und Nein ab.</p><button onclick="fridayLive.sende({type:\'telefon\',op:\'test\'})">Testnachricht senden</button>');return}
 if(!n.code)return
 panel('Smartphone verbinden','<p>Öffne in Telegram den Chat mit <b>@'+esc(n.bot)+'</b> und schick diesen Code:</p><p style="font-size:2.6em;letter-spacing:.18em;font-weight:600;text-align:center;margin:.4em 0">'+esc(n.code)+'</p><p class=dim>Der Code gilt zehn Minuten. Nur dieses eine Telegram-Konto darf danach mit Friday sprechen.</p>')
}
function kontakte(liste){
 panel('Kontakte','<p class=dim>Für „Ruf Lisa an“ und WhatsApp-Entwürfe. Sie bleiben auf diesem Computer.</p>'+(liste.map(k=>'<div class=line><span title="'+esc(k.nummer)+'">'+esc(k.name)+'<br><small>'+esc(k.nummer)+'</small></span><button title=Anrufen data-ruf="'+esc(k.name)+'" class=ruf>Anrufen</button><button title=Löschen data-kweg="'+k.id+'" style="margin-left:0">'+I('x')+'</button></div>').join('')||'<p>Noch keine Kontakte.</p>')
  +'<form id=kform><div class=states><input name=name required maxlength=80 placeholder=Name style="flex:1"><input name=nummer required maxlength=30 placeholder="0171 2345678" style="flex:1"></div><button class=cta>Hinzufügen</button></form><label style="display:block">Aus dem Handy übernehmen (.vcf)<input type=file id=vcf accept=".vcf,text/vcard"></label><p class=dim>Android: Kontakte-App → Einstellungen → Exportieren. iPhone: Kontakt oder Liste teilen.</p>')
 $('#kform').onsubmit=e=>{e.preventDefault();sende({type:'kontakte',name:e.target.name.value,nummer:e.target.nummer.value})}
 $('#vcf').onchange=async e=>{const t=await e.target.files[0]?.text();if(!t)return
  const ohneBild=t.replace(/\r?\n[ \t]/g,'').split(/\r?\n/).filter(z=>/^(?:BEGIN|END|(?:[\w-]+\.)?(?:FN|TEL))[;:]/i.test(z)).join('\n') // Fotos machen Kontaktdateien riesig
  if(ohneBild.length>9e5)return notify('Diese Datei ist zu groß.');sende({type:'kontakte',vcf:ohneBild})}
 all('#content [data-ruf]').forEach(b=>b.onclick=()=>{$('#panel').close();command('Ruf '+b.dataset.ruf+' an')})
 all('#content [data-kweg]').forEach(b=>b.onclick=()=>sende({type:'kontakte',loeschen:+b.dataset.kweg}))
}
function googleSkript(text){
 panel('Google Kalender verbinden','<style>#content .schritt{margin:.55em 0}</style><p class=dim>Einmalig, rund fünf Minuten. Das Skript läuft nur in deinem Google-Konto.</p>'
  +'<p class=schritt><b>1.</b> <button id=gkopie>Skript kopieren</button> <button id=gseite>script.google.com öffnen</button></p>'
  +'<p class=schritt><b>2.</b> Dort „Neues Projekt“, alles im Editor löschen, einfügen, speichern.</p>'
  +'<p class=schritt><b>3.</b> Oben die Funktion <b>erlauben</b> wählen und auf „Ausführen“ klicken. Google fragt nach der Erlaubnis: „Erweitert“, dann „Zu … wechseln“, dann zulassen. Die Warnung kommt, weil das Skript dein eigenes und nicht geprüftes ist.</p>'
  +'<p class=schritt><b>4.</b> „Bereitstellen“ → „Neue Bereitstellung“ → Zahnrad → „Web-App“. Ausführen als: <b>Ich</b>. Zugriff: <b>Jeder</b>. Bereitstellen.</p>'
  +'<p class=schritt><b>5.</b> Die Web-App-URL hier einfügen:</p><input id=gurl placeholder="https://script.google.com/macros/s/…/exec" style="width:100%"><p class=schritt><button class=cta id=gfertig>Verbinden und prüfen</button></p>'
  +'<p class=dim>„Jeder“ klingt offen, ist aber mit einem langen Geheimschlüssel im Skript gesichert. Gib das Skript und die Adresse niemandem.</p>')
 $('#gkopie').onclick=async e=>{try{await navigator.clipboard.writeText(text)}catch{const a=document.createElement('textarea');a.value=text;$('#content').append(a);a.select();document.execCommand('copy');a.remove()}e.target.textContent='Kopiert'}
 $('#gseite').onclick=()=>desk?.oeffne?.('https://script.google.com/home')
 $('#gfertig').onclick=()=>sende({type:'kalenderziel',op:'google_url',url:$('#gurl').value})
}
F.mcpStand={}
const teileZeile=z=>[...z.matchAll(/"([^"]*)"|(\S+)/g)].map(m=>m[1]??m[2])
const zeileAus=s=>[s.befehl,...s.args].map(x=>/\s/.test(x)?'"'+x+'"':x).join(' ')
function mcpPanel(){
 const liste=F.status?.einstellungen.mcp_server||[]
 const inhalt='<div id=mcpliste><p class=dim>MCP-Server geben Friday neue Werkzeuge, zum Beispiel für GitHub, Notion oder deine Dateien. Trag nur Server ein, denen du vertraust: Programme laufen auf deinem Computer.</p>'
  +(liste.map(s=>{const w=F.mcpStand[s.name],f=w?.fehler||F.status.mcp_fehler?.[s.name];return '<details open><summary>'+esc(s.name)+(f?' · geht nicht':w?' · '+w.werkzeuge.length+' Werkzeuge':'')+'</summary><p class=dim style="overflow-wrap:anywhere">'+esc(s.url||zeileAus(s))+'</p>'+(f?'<p>'+esc(f)+'</p>':'')
   +(w?.werkzeuge.length?'<small>Haken = ohne Rückfrage erlaubt</small>'+w.werkzeuge.map(x=>'<label title="'+esc(x.text)+'" style="white-space:normal">'+'<span>'+esc(x.name)+(x.lesen?' <small class=dim>liest nur</small>':'')+'</span><input type=checkbox data-frei="'+esc(s.name)+'" value="'+esc(x.name)+'" '+(s.frei.includes(x.name)?'checked':'')+'></label>').join(''):'')
   +'<div class=states><button data-mp="'+esc(s.name)+'">Prüfen</button><button data-ma="'+esc(s.name)+'">'+(s.an?'Ausschalten':'Einschalten')+'</button><button data-mw="'+esc(s.name)+'">Entfernen</button></div></details>'}).join('')||'<p>Noch kein Server eingetragen.</p>')
  +'<form id=mform><br><b>Neuer Server</b><input name=name required pattern="[a-z0-9_\\-]{1,24}" title="Kleinbuchstaben, Ziffern, - und _" maxlength=24 placeholder="Name, zum Beispiel dateien" style="width:100%"><input name=was required maxlength=900 placeholder="Befehl oder https-Adresse" style="width:100%"><p class=dim>Beispiel: npx -y @modelcontextprotocol/server-filesystem "C:\\Users\\du\\Documents"<br>npx braucht Node.js. Der erste Start lädt das Paket und dauert etwas.</p><textarea name=zugang placeholder="Zugang, optional, eine Zeile je Wert:&#10;GITHUB_TOKEN=…&#10;oder bei Adressen: Authorization=Bearer …"></textarea><button class=cta>Eintragen und prüfen</button></form></div>'
 const alt=$('#mform')&&$('#panel').open?Object.fromEntries(new FormData($('#mform'))):null
 if($('#mcpliste')&&$('#panel').open)$('#content').innerHTML=inhalt;else panel('MCP-Server',inhalt)
 if(alt&&!F.mcpNeu)for(const k in alt)$('#mform')[k].value=alt[k]
 F.mcpNeu=false
 all('#content [data-frei]').forEach(e=>e.onchange=()=>sende({type:'mcp',op:'speichern',name:e.dataset.frei,frei:all('#content [data-frei="'+e.dataset.frei+'"]').filter(x=>x.checked).map(x=>x.value)}))
 all('#content [data-mp]').forEach(e=>e.onclick=()=>{e.textContent='Prüft …';sende({type:'mcp',op:'pruefen',name:e.dataset.mp})})
 all('#content [data-ma]').forEach(e=>e.onclick=()=>sende({type:'mcp',op:'speichern',name:e.dataset.ma,an:!liste.find(s=>s.name===e.dataset.ma).an}))
 all('#content [data-mw]').forEach(e=>e.onclick=()=>{delete F.mcpStand[e.dataset.mw];sende({type:'mcp',op:'loeschen',name:e.dataset.mw})})
 $('#mform').onsubmit=e=>{e.preventDefault();const f=e.target,w=f.was.value.trim(),netz=/^https?:/.test(w),t=netz?[]:teileZeile(w);F.mcpNeu=true
  sende({type:'mcp',op:'speichern',name:f.name.value,befehl:t[0]||'',args:t.slice(1),url:netz?w:'',an:true,zugang:f.zugang.value})}
}
F.mcp=mcpPanel

function willkommen(){
 if(cfg.willkommen||!F.verbunden)return
 if(F.spricht||$('#panel').open)return setTimeout(willkommen,3000)
 cfg.willkommen=true;save();const s=F.status.schluessel
 const eleven=!!voiceInfo?.saved,ki=s.anthropic||s.openai||s.google
 panel('Friday einrichten','<p>'+(F.status.fehlend.length?'Damit ich hören und sprechen kann, fehlt noch ein Download. Alles Weitere ist freiwillig.':'Ich laufe schon komplett kostenlos auf deinem Computer. Diese Dinge machen mich besser, alle sind freiwillig.')+'</p>'+(F.status.fehlend.length?'<br><b>Hören und lokale Stimme</b><p class=dim>Einmaliger Download, rund 590 MB. Danach bleibt alles auf diesem Computer.</p><button id=w0>Jetzt laden</button> <span class="dim ladestand"></span><br>':'')+'<br><b>Lina als Stimme</b><p class=dim>Braucht deinen ElevenLabs-Schlüssel und verbraucht deine Credits, mit Monatslimit.</p><button id=w1>'+(eleven?'Eingerichtet':'Lina einrichten')+'</button><br><br><b>Kluges Gehirn und Websuche</b><p class=dim>Claude, GPT oder Gemini mit eigenem API-Schlüssel, höchstens '+F.status.einstellungen.budget_usd+' $ im Monat. Kostenlos geht es mit Ollama.</p><button id=w2>'+(ki?'Eingerichtet':'Gehirn einrichten')+'</button><br><br><button class=cta id=w3>Loslegen</button><p class=dim>Alles findest du später im Zahnrad.</p>')
 const auf=k=>()=>settings(k)
 if($('#w0'))$('#w0').onclick=()=>sende({type:'modelle'})
 $('#w1').onclick=()=>desk?.voice?voicePanel():auf('sprache')();$('#w2').onclick=auf('ki');$('#w3').onclick=()=>$('#panel').close()
}

// Termine aus verbundenen Kalendern stehen in der Karte, bleiben aber im Original
const listsAlt=lists
let kontextZeit=0
const kontextMelden=()=>{clearTimeout(kontextZeit);kontextZeit=setTimeout(()=>sende({type:'kontext',kontext:kontext()}),300)} // Smartphone und Warnungen brauchen den aktuellen Stand
lists=function(){listsAlt();kontextMelden();const k=(F.kalender||[]).filter(t=>(new Date(t.at)>Date.now()-36e5||t.ganz)&&!cfg.events.some(o=>o.at===t.at&&o.txt.toLowerCase()===t.txt.toLowerCase())).slice(0,5);if(!k.length)return
 const leer=!cfg.events.length;$('#events').insertAdjacentHTML('beforeend',(leer?'':'')+k.map(o=>'<div class=line><b>'+new Date(o.at).toLocaleString('de-DE',o.ganz?{day:'2-digit',month:'2-digit'}:{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'</b><span title="'+esc(o.txt)+'">'+esc(o.txt)+'</span></div>').join(''))}

// ------------------------------------------------------------ Sprachausgabe
// Alle Stimmen laufen durch dasselbe Tonwerk in voice.js. Dort entstehen auch die Mundbewegungen.
const ton={wartend:0,ende:null,lauf:0,kette:Promise.resolve()}
function neuerLauf(l){if(l<lauf)return false;lauf=l;if(ton.lauf!==l){tonStopp();ton.lauf=l}return true}
/** holt: Versprechen auf {bytes,zeiten} oder null. Die Reihenfolge der Sätze bleibt erhalten. */
function reihe(l,holt,text,lautstaerke){
 ton.wartend++
 ton.kette=ton.kette.then(async()=>{
  let t=null;try{t=await holt}catch{notify('Ton konnte nicht geladen werden.')}
  if(!t||ton.lauf!==l){ton.wartend--;return pruefeEnde()}
  await new Promise(weiter=>{ // der nächste Satz kommt erst dran, wenn dieser eingeplant ist
   let offen=true;const los=()=>{if(offen){offen=false;ton.wartend--;weiter()}}
   sprachTon.spiele(t.bytes,{zeiten:t.zeiten,text,lautstaerke,pause:satzpause(text),hoerbar(){mitlesen(text);gefuehle.hoerbar(l,gefuehle.uhr(),Math.max(text.length,$("#answer").textContent.length))},beginn({dauer}){
    los();F.letzterTon={satz:text,quelle:t.quelle,dauer}
    if(F.spricht)return
    F.spricht=true;sende({type:'wiedergabe',an:true,lauf:l});clearTimeout(ruheTimer);clearScene();engage(true);feel('talk');leiserMusik(true)
   }}).then(()=>{los();pruefeEnde()},()=>{los();notify('Ton konnte nicht gelesen werden.');pruefeEnde()})
  })
 })
}
function spiele(kopf,bytes){if(neuerLauf(kopf.lauf))reihe(kopf.lauf,Promise.resolve({bytes,zeiten:null,quelle:kopf.quelle}),kopf.satz,F.status?.einstellungen.lautstaerke??1)}
function elevenSprich(n){
 if(!neuerLauf(n.lauf))return
 if(!desk?.voice){notify('ElevenLabs gibt es nur in der Desktop-App.');return}
 const l=n.lauf
 // Vorab laden: der nächste Satz wird geholt, während der erste schon spricht
 ton.wartend++
 ton.kette=ton.kette.then(async()=>{
  const {teile=[],lautstaerke=1}=await desk.voice('parts',n.saetze,{weiter:sprachTon.aktiv}).catch(()=>({}))
  ton.wartend--
  if(ton.lauf!==l||!lautstaerke||!teile.length)return pruefeEnde() // stumm: keine Anfrage, keine Credits
  let vorher=Promise.resolve(true),davor=vorher,gemeldet=false // zwei Sätze laden gleichzeitig, damit nach einem kurzen ersten keine Lücke entsteht
  for(const t of teile){
   const holt=davor.then(async gut=>{if(!gut||ton.lauf!==l)return null;const r=await desk.voice('say',t,{nurCache:n.nur_cache});if(r.error){if(r.art!=='abbruch'&&!gemeldet){gemeldet=true;notify(r.error)}return null}return r})
   davor=vorher;vorher=holt.then(x=>!!x,()=>false);reihe(l,holt,t,lautstaerke)
  }
 })
}
function pruefeEnde(){
 if(!ton.ende||ton.ende.lauf!==lauf||sprachTon.aktiv||ton.wartend)return
 const {stimmung,lauf:l}=ton.ende;ton.ende=null;gelesen();F.spricht=false;leiserMusik(false);gefuehle.ende(gefuehle.uhr())
 sende({type:'wiedergabe',an:false,lauf:l})
 if(stimmung==='fehler'){engage(false);feel('warn');ruhe(3200)}
 else if(stimmung==='frage')ruhe(1200)
 else{engage(false);feel('success');ruhe(1500)}
}
function tonStopp(){gelesen();ton.ende=null;ton.lauf=-1;if(ton.wartend)desk?.voice?.('stop');sprachTon.stopp();if(F.spricht)leiserMusik(false);F.spricht=false}
let vorher=null
function leiserMusik(an){if(an&&!player.paused&&vorher===null){vorher=player.volume;player.volume*=.25}else if(!an&&vorher!==null&&!F.offen){player.volume=vorher;vorher=null}}
faceUpdate=function(dt,t){
 alt.faceUpdate(dt,t)
 if(F.offen&&mood==='listen')boost=Math.max(boost,Math.min(.55,F.pegel*5)) // Licht folgt deiner Stimme
}

delete cfg.gesicht3d // Rest aus 0.3.0: es gibt nur noch deinen ursprünglichen Charakter

// ------------------------------------------------------------ Was gerade läuft, auch aus Spotify
let coverZu='',fremdTitel=null
function laeuft(t){
 const art=$('#w4 .art')
 if(!t||!player.paused&&url){if(fremdTitel&&!url){$('#track').textContent='Lokale Musik';$('#duration').textContent='Dateien auswählen';$('#seek').value=0;$('#play').innerHTML=I('play')}fremdTitel=null;art.classList.remove('cover');art.style.backgroundImage='';coverZu='';return}
 fremdTitel=t;$('#track').textContent=t.titel;$('#track').title=t.titel
 const zeit=t.dauer>1?' · '+fmt(t.position)+' / '+fmt(t.dauer):'';$('#duration').textContent=(t.kuenstler||t.album||'Unbekannt')+zeit
 $('#seek').value=t.dauer>1?1000*t.position/t.dauer:0;$('#play').innerHTML=I(t.spielt?'pause':'play')
 const k=t.titel+'|'+t.kuenstler;if(t.cover!==undefined){coverZu=k;const da=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(t.cover);art.classList.toggle('cover',da);art.style.backgroundImage=da?'url('+t.cover+')':''}
 else if(coverZu!==k){art.classList.remove('cover');art.style.backgroundImage=''}
}
const playAlt=$('#play').onclick;$('#play').onclick=e=>fremdTitel&&(!url||player.paused)?sende({type:'medientaste',taste:'pause'}):playAlt?.call($('#play'),e)
const skipAlt=skip;skip=d=>fremdTitel&&(!url||player.paused)?sende({type:'medientaste',taste:d>0?'weiter':'zurueck'}):skipAlt(d)

// ------------------------------------------------------------ Mikrofon
const mikro={strom:null,ctx:null,knoten:null,startet:null,zeit:0,spitze:0,neustart:0}
const WORKLET=`registerProcessor('friday-mikro',class extends AudioWorkletProcessor{constructor(){super();this.b=new Int16Array(1024);this.n=0;this.s=0}
process(i){const x=i[0][0];if(x)for(let k=0;k<x.length;k++){const v=Math.max(-1,Math.min(1,x[k]));this.b[this.n++]=v*32767;this.s+=v*v;if(this.n===1024){const c=this.b.slice();this.port.postMessage([c.buffer,Math.sqrt(this.s/1024)],[c.buffer]);this.n=0;this.s=0}}return true}})`
function mikroAn(leise){
 return mikro.startet||=(async()=>{
  const wahl=cfg.mikro?{deviceId:{exact:cfg.mikro}}:{}
  const ton={channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}
  let strom;try{strom=await navigator.mediaDevices.getUserMedia({audio:{...ton,...wahl}})}
  catch(e){if(!cfg.mikro)throw e
   // Windows vergibt nach dem Umstecken manchmal eine neue Kennung: dann zählt der Name
   const d=(await navigator.mediaDevices.enumerateDevices()).find(d=>d.kind==='audioinput'&&cfg.mikroName&&d.label===cfg.mikroName&&!['default','communications'].includes(d.deviceId))
   if(d){cfg.mikro=d.deviceId;save()}
   strom=await navigator.mediaDevices.getUserMedia({audio:d?{...ton,deviceId:{exact:d.deviceId}}:ton})
   if(!d)notify('Dein gewähltes Mikrofon ist nicht da. Ich nehme „'+(strom.getAudioTracks()[0].label||'das Windows-Mikrofon')+'“.')}
  const ctx=new AudioContext({sampleRate:16000}),url=URL.createObjectURL(new Blob([WORKLET],{type:'text/javascript'}))
  await ctx.audioWorklet.addModule(url);URL.revokeObjectURL(url)
  const k=new AudioWorkletNode(ctx,'friday-mikro',{numberOfOutputs:0})
  k.port.onmessage=({data:[pcm,p]})=>{mikro.zeit=performance.now();mikro.spitze=Math.max(mikro.spitze,p);if(F.test)pruefeTest(p);F.pegel+=(p-F.pegel)*.45;if($('#pegel'))$('#pegel').style.width=Math.min(100,F.pegel*420)+'%';if(p>STUMM)mikro.laut=mikro.zeit;if(ws?.readyState===1&&(F.modus!=='aus'||F.test))ws.send(pcm)}
  ctx.createMediaStreamSource(strom).connect(k)
  strom.getAudioTracks()[0].onended=()=>setTimeout(()=>mikroNeu('Das Mikrofon wurde getrennt.'),1500)
  mikro.zeit=performance.now()
  Object.assign(mikro,{strom,ctx,knoten:k})
 })().catch(e=>{mikro.startet=null;if(!leise)notify(e.name==='NotAllowedError'?'Windows erlaubt den Mikrofonzugriff nicht. Einstellungen, Datenschutz, Mikrofon.':'Kein Mikrofon gefunden.');throw e})
}
function mikroAus(){mikro.strom?.getTracks().forEach(t=>{t.onended=null;t.stop()});mikro.ctx?.close();mikro.strom=mikro.ctx=mikro.knoten=mikro.startet=null;F.pegel=0;F.modus='aus';F.offen=false;listening=false;$('#mic').classList.remove('active')}
/** Mikrofon neu öffnen, ohne den Zuhör-Zustand zu verlieren: nach Standby, Umstecken oder wenn kein Ton mehr ankommt. */
async function mikroNeu(grund){
 if(F.modus==='aus'&&!F.test||performance.now()-mikro.neustart<8000)return
 mikro.neustart=performance.now();const {modus,offen}=F;mikroAus();F.modus=modus;F.offen=offen
 try{await mikroAn();showWake(modus==='wach')}catch{if(grund)notify(grund);F.modus='aus';sende({type:'mikrofon',modus:'aus'})}
}
setInterval(()=>{
 if(!mikro.ctx||F.modus==='aus'&&!F.test)return
 if(mikro.ctx.state!=='running')mikro.ctx.resume().catch(()=>{})
 if(performance.now()-mikro.zeit>5000||mikro.strom?.getAudioTracks()[0]?.readyState==='ended')mikroNeu()
},2500)
navigator.mediaDevices.addEventListener('devicechange',()=>{if(mikro.strom?.getAudioTracks()[0]?.readyState==='ended')mikroNeu();tonZiel();if($('#live'))zeichneEinstellungen()})
const STUMM=1e-4,LEISE=.004 // Effektivwert: darunter kommt gar nichts beziehungsweise kaum etwas an
const mikroName=()=>mikro.strom?.getAudioTracks()[0]?.label||'Dein Mikrofon'
const stummText=()=>/quadcast/i.test(mikroName())?'Dein QuadCast liefert keinen Ton. Tippe oben auf das Mikrofon, bis es leuchtet: Dunkel heißt stumm.':'„'+mikroName()+'“ liefert keinen Ton. Ist es am Gerät oder in Windows stummgeschaltet?'
/** Nur im Mikrofontest: der unbearbeitete Ton daneben. Übersteuern sieht man nach Echofilter und Pegelautomatik nicht mehr. */
const roh=F.roh={strom:null,ctx:null,uhr:0,bloecke:[]}
/** Ein Block roher Ton: lauteste Stelle, Effektivwert und wie viele Proben am Anschlag kleben */
F.rohBlock=x=>{let s=0,m=0,n=0;for(const v of x){const a=Math.abs(v);if(a>m)m=a;if(a>=.985)n++;s+=v*v}return {spitze:m,rms:Math.sqrt(s/x.length),anschlag:n}}
F.rohUrteil=(bloecke)=>{ // letzte Sekunden: zu laut, viel Nebengeräusch oder in Ordnung
 if(bloecke.length<10)return ''
 if(bloecke.filter(b=>b.anschlag>=3).length>=2)return 'laut'
 const still=bloecke.map(b=>b.rms).sort((a,b)=>a-b)[Math.floor(bloecke.length*.1)]
 return still>.02?'rauschen':'gut'
}
async function rohAn(){
 rohAus();const d=mikro.strom?.getAudioTracks()[0]?.getSettings().deviceId
 try{
  const strom=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,...(d?{deviceId:{exact:d}}:{})}})
  if(!F.test)return strom.getTracks().forEach(t=>t.stop())
  const ctx=new AudioContext(),a=ctx.createAnalyser(),x=new Float32Array(a.fftSize=8192);ctx.createMediaStreamSource(strom).connect(a)
  Object.assign(roh,{strom,ctx,bloecke:[],uhr:setInterval(()=>{a.getFloatTimeDomainData(x);roh.bloecke.push(F.rohBlock(x));if(roh.bloecke.length>40)roh.bloecke.shift()},150)})
 }catch{} // geht das nicht, bleibt es beim einfachen Urteil
}
function rohAus(){clearInterval(roh.uhr);roh.strom?.getTracks().forEach(t=>t.stop());roh.ctx?.close();roh.strom=roh.ctx=null;roh.bloecke=[]}
const zuLaut=()=>'Dein Mikrofon ist zu laut eingestellt und übersteuert. Dadurch verstehe ich dich schlechter. '+(/quadcast/i.test(mikroName())?'Dreh den Regler unten am QuadCast zurück':'Stell es in Windows oder am Gerät leiser')+', bis diese Meldung bei normalem Sprechen verschwindet.'
function pruefeTest(p){
 F.testMax=Math.max((F.testMax||0)*.992,p);const e=$('#mikrourteil');if(!e||performance.now()-(F.testZeit||0)<400)return;F.testZeit=performance.now()
 e.textContent=performance.now()-F.testStart<1500?'Sprich jetzt …':F.testMax<STUMM?stummText():F.testMax<LEISE?'Ich höre fast nichts. '+(/quadcast/i.test(mikroName())?'Leuchtet dein QuadCast nicht, ist es stumm: oben antippen. Sonst dreh unten am Regler auf.':'Geh näher heran oder dreh die Empfindlichkeit am Mikrofon hoch.'):{laut:zuLaut(),rauschen:'Ich höre dich, aber auch viel Nebengeräusch. Geh näher ans Mikrofon oder dreh es etwas leiser.'}[F.rohUrteil(roh.bloecke)]||'Ich höre dich gut.'
}

// ------------------------------------------------------------ Tonausgabe
async function tonZiel(){
 const id=cfg.ausgabe||'';if(!id&&!F.ausgabeGesetzt)return
 let ziel=id
 if(id){const da=(await navigator.mediaDevices.enumerateDevices().catch(()=>[])).filter(d=>d.kind==='audiooutput');const d=da.find(d=>d.deviceId===id)||da.find(d=>cfg.ausgabeName&&d.label===cfg.ausgabeName&&!['default','communications'].includes(d.deviceId));ziel=d?.deviceId||''
  if(!d&&!F.ausgabeFehlt)notify('„'+(cfg.ausgabeName||'Die Tonausgabe')+'“ ist nicht angeschlossen. Der Ton kommt über den Windows-Standard.');F.ausgabeFehlt=!d}
 F.ausgabeGesetzt=true
 try{await sprachTon.ziel(ziel);await player.setSinkId?.(ziel)}catch{notify('Diese Tonausgabe lässt sich nicht benutzen.');sprachTon.ziel('').catch(()=>{});player.setSinkId?.('').catch(()=>{})}
}
F.ausgabe=async(id,name)=>{cfg.ausgabe=id;cfg.ausgabeName=id?name:'';save();F.ausgabeFehlt=false;await tonZiel();sprachTon.probe()}
F.tonprobe=()=>sprachTon.probe()

async function mikrofonModus(n){
 const warOffen=F.offen
 if(n.grund)notify(n.grund)
 F.modus=n.modus;F.offen=n.offen>0
 if(F.offen&&!warOffen)mikro.spitze=0,mikro.auf=performance.now()
 if(!F.offen&&warOffen&&mikro.strom&&mikro.spitze<STUMM&&performance.now()-mikro.auf>4000)notify(stummText())
 if(n.modus!=='aus')try{await mikroAn()}catch{sende({type:'mikrofon',modus:'aus'});showWake(false);return}
 if(F.modus==='aus'&&!F.test)mikroAus()
 showWake(F.modus==='wach');listening=F.offen;$('#mic').classList.toggle('active',F.offen)
 if(F.offen&&!F.spricht){zustand('zuhoeren');leiserMusik(true)}
 else if(!F.offen&&mood==='listen'){leiserMusik(false);ruhe(150)}
}
async function sprechen(){
 if(!F.verbunden)return
 if(F.offen)return sende({type:'mikrofon',modus:F.modus==='wach'?'wach':'aus'}),F.modus!=='wach'&&ruhe(0)
 try{await mikroAn()}catch{return}
 sende({type:'mikrofon',modus:'einmal',kontext:kontext()})
}

// ------------------------------------------------------------ Ersetzte Dashboard-Funktionen
const ANSICHT=/^(?:(?:zeige?|öffne|wechsle zu[rm]?|gehe? zu[rm]?)\s+)?(?:de[nr]\s+|die\s+|das\s+)?(?:(?:command center|kommandozentrale|zentrale)|spalten|(?:pure )?avatar|kino|cinematic|(?:dynamic |dynamische )?(?:island|insel)|mini|floating(?: assistant)?)(?:-?\s?(?:modus|mode|ansicht))?$/
const TEST=/^(?:mimik(?: testen)?|warnung|erfolg|nachdenken|sprechen|zuhören|aufwachen|wach auf|(?:gute nacht|schlaf(?:e|en)?|schlafmodus)(?: friday)?)$/
doCommand=function(roh){
 if(!F.verbunden)return alt.doCommand(roh)
 const text=roh.trim(),q=text.toLowerCase().replace(/[.,!?]+/g,' ').replace(/^(?:hey|hallo|hi)\s+(?:friday|freitag|freidei)\s*/,'').replace(/\s+/g,' ').trim()
 if(!q){if(text)intro();return}
 if(/^(?:zeig(?:e)?|öffne|mach)? ?(?:mir )?(?:mal )?(?:bitte )?(?:die |das |den )?(?:details|quellen?|fortschritt|ergebnis|mehr(?: dazu)?|einzelheiten|fenster)(?: (?:an|auf|anzeigen|zeigen|öffnen))?$/.test(q)&&F.zeigeDetails())return
 if(/^(?:schlie(?:ß|ss)e?|mach) (?:bitte )?(?:das |die )?(?:fenster|details|quellen)(?: (?:zu|wieder))?$/.test(q)&&$('#panel').open)return $('#panel').close()
 F.zeigen=/^(?:zeig|öffne)/.test(q) // ausdrücklich verlangt: dann gleich aufmachen
 if(/^(friday|hallo|hi|hey|demo)$/.test(q))return intro()
 if(/^(?:öffne )?(?:die )?(?:dashboard[- ]?)?einstellungen(?: öffnen)?$/.test(q))return settings()
 if(ANSICHT.test(q)&&/island|insel/.test(q)){inselModus();return}
 if(TEST.test(q)||ANSICHT.test(q)||names.some(x=>q.replace(/^(?:design|zeige|wechsle zu)\s+/,'')===x.toLowerCase()))return alt.doCommand(q)
 const tagT=tagBefehl(q);if(tagT)return reply(tagT)
 const kachel=kachelBefehl(q);if(kachel)return reply(kachel)
 zustand('denken');sende({type:'befehl',text,kontext:kontext()})
}
reply=function(x){if(!F.verbunden)return alt.reply(x);zeige(x);sende({type:'sag',text:x})}
{const ruheAlt=idleNow;idleNow=function(){delete st.dataset.antwort;ruheAlt()}}
intro=function(){if(!F.verbunden)return alt.intro();if(mini&&!window.insel?.an)zentrale();sende({type:'gruss',kontext:kontext()});if(F.status.hoeren)mikroAn().catch(()=>{})}
wakeToggle=async function(){
 if(!F.verbunden)return alt.wakeToggle()
 if(F.modus==='wach')return wakeStop()
 cfg.wach=true;F.wachPause=false;wachVersuch=0;save()
 try{await mikroAn()}catch{return}
 sende({type:'mikrofon',modus:'wach'})
}
// „Hey Friday“ bleibt an, bis du es ausschaltest: nach Neustart, Update, Standby und wenn das Mikrofon beim Hochfahren noch fehlt
let wachVersuch=0,wachAb=0
/** Einmalige Frage nach dem Update: Frühere Versionen haben den Schalter beim Beenden gelöscht. */
function frageWach(){
 if(cfg.wach||cfg.wachGefragt||!cfg.willkommen||!F.verbunden||!F.status?.hoeren)return
 if(F.spricht||F.offen||$('#panel').open||mini)return setTimeout(frageWach,4000)
 cfg.wachGefragt=true;save();panel('Soll ich zuhören?','<p>„Hey Friday“ ist gerade aus, ich reagiere also nicht, wenn du mich ansprichst.</p><p class=dim style="margin:.8em 0 1.1em">Eingeschaltet hört das Mikrofon mit. Die Erkennung läuft nur auf diesem Computer, gespeichert wird nichts. Es bleibt an, bis du es ausschaltest.</p><div class=tasten><button class=cta id=wachJa>Ja, einschalten</button> <button id=wachNein>Nein</button></div>')
 $('#wachJa').onclick=()=>{$('#panel').close();if(F.modus!=='wach')wakeToggle()};$('#wachNein').onclick=()=>$('#panel').close()
}
async function haltWach(){
 if(!cfg.wach||F.wachPause||!F.verbunden||!F.status?.hoeren||F.modus==='wach'&&mikro.strom||F.offen||F.spricht||F.test||performance.now()<wachAb)return
 wachAb=performance.now()+Math.min(30000,2500*2**Math.min(wachVersuch,4));const leise=wachVersuch++!==2
 try{await mikroAn(leise)}catch{return}
 if(cfg.wach)sende({type:'mikrofon',modus:'wach'})
}
setInterval(haltWach,2000)
wakeStop=function(){if(!F.verbunden)return alt.wakeStop();cfg.wach=false;save();sende({type:'mikrofon',modus:'aus'});ruhe(0)}
mode=function(i,c=true){const w=wakeOn;if(F.verbunden)wakeOn=false;alt.mode(i,c);wakeOn=w} // Aktivierungswort bleibt im Mini-Modus an
on('#wakeBadge',()=>wakeStop())
const micAlt=$('#mic').onclick;$('#mic').onclick=e=>F.verbunden?(F.modus==='wach'&&!F.offen?sende({type:'mikrofon',modus:'einmal'}):sprechen()):micAlt(e)
desk?.kurztaste?.(x=>x==='notaus'?sende({type:'notaus'}):x==='zentrale'?zentrale():sprechen())
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&(F.spricht||F.offen))sende({type:'stopp'})})
$('#focusKey').onclick=()=>F.spricht?sende({type:'stopp'}):mood==='idle'||mood==='success'?intro():idleNow()

// Musik: Dateien vom Rechner oder aus dem Musikordner
loadSong=function(){
 const f=library[index];if(!f?.url)return alt.loadSong()
 if(url.startsWith('blob:'))URL.revokeObjectURL(url)
 player.src=url=f.url;$('#track').textContent=f.name;player.play().catch(()=>notify('Dieses Audioformat ist nicht verfügbar.'))
}
function medien(t){
 if(!url)return sende({type:'medientaste',taste:t})
 if(t==='pause')player.paused?player.play():player.pause();else skip(t==='weiter'?1:-1)
}

// Fällige Termine werden zusätzlich angesagt
const notifyAlt=notify
notify=function(x){notifyAlt(x);if(F.verbunden&&cfg.events.some(o=>o.txt===x&&o.notified&&Date.now()-new Date(o.at)<60000&&!o.gesagt&&(o.gesagt=true))){reply('Erinnerung: '+x);sende({type:'faellig',text:'Erinnerung: '+x})}}

// Echte Beispiele statt der Demo-Liste
examples.splice(0,examples.length,'Hey Friday','Kacheln zeigen','Füge die Kachel Notizen hinzu','Guten Morgen','Starte den Gaming-Modus','Routinen bearbeiten','Öffne Discord','Öffne Spotify','Öffne Twitch','Suche auf YouTube nach Katzenvideos','Mach den Computer etwas leiser','Sprich leiser','Mach einen Systemcheck','Was sind 15 Prozent von 80?','Wie wird das Wetter am Samstag?','Wie schnell warst du?','Zeig die Details','Mach das rückgängig','Wenn ich Feierabend sage, schließe Discord','Lautstärke auf 30','Wie hoch ist meine CPU-Auslastung?','Wie wird das Wetter?','Was steht heute noch an?','Erinnere mich morgen um 15 Uhr an meinen Termin','Stelle einen Timer auf 20 Minuten','Wie lange noch?','Notizen erstellen','Notizen vorlesen','Setze Milch auf die Einkaufsliste','Wikipedia-Suche nach Python','Google nach 3D-Drucker','Wie viele Tage sind es noch bis Weihnachten?','Musik abspielen','Schiebe Discord auf meinen zweiten Monitor','Mit Messenger meine ich immer WhatsApp','Merke dir, dass ich Kaffee ohne Zucker trinke','Was weißt du über mich?','Recherchiere, was ein guter 3D-Drucker bis 700 Euro ist','Was läuft gerade?','Spiele Bohemian Rhapsody von Queen','Frag Gemini: Was ist ein Quasar?','Wechsle zu GPT','Codex, erkläre mir dieses Projekt','Lass das Team ein Konzept für eine Rezepte-App erstellen','Lies die Nachrichten','Habe ich neue Mails?','Schreibe eine WhatsApp-Nachricht an Lisa: ich komme später','Erinnere mich jeden Tag um 9 Uhr an die Tabletten','Stelle den Ton auf Kopfhörer','Mach einen Screenshot','Trage einen Termin morgen um 15 Uhr Zahnarzt ein','Verschiebe den Termin Zahnarzt auf Freitag','Gibt es Unwetterwarnungen?','Wie warm ist mein PC?','Was habe ich zuletzt heruntergeladen?','Ruf Lisa an','Zeig meine Kontakte','Schick mir die Einkaufsliste aufs Handy','Copilot, erkläre mir dieses Projekt','Welche MCP-Server sind verbunden?','Erstelle eine Sicherung','Erzähl mir einen Witz','Fahre meinen Computer in 30 Minuten herunter','Brich das Herunterfahren ab','Orbit','Kino','Zentrale','Gute Nacht','Pearl Infinity')
on('#help',()=>panel('Befehle','<p class=dim>Anklicken, tippen oder sprechen. Beim Sprechen genügt „Hey Friday“ davor, wenn das Aktivierungswort eingeschaltet ist.</p><br>'+examples.map((x,i)=>'<button class=glass style="margin:.25em" data-b='+i+'>'+esc(x)+'</button>').join('')+'<p class=dim>Unterbrechen: „Stopp“, Escape oder Strg+Umschalt+F12 für den Not-Aus. Sprechen ohne Aktivierungswort: Strg+Umschalt+Leertaste.</p>')||all('#content [data-b]').forEach(b=>b.onclick=()=>{$('#panel').close();command(examples[+b.dataset.b])}))

// ------------------------------------------------------------ Einstellungen: links die Bereiche, rechts der Inhalt
const SEITEN=[['allgemein','Allgemein','settings'],['sprache','Sprache und Ton','mic'],['ki','KI','cpu'],['konten','Konten und Geräte','link'],['wissen','Wissen','library'],['hinweise','Hinweise','bell'],['aussehen','Design','blend'],['avatar','Avatar','user-round']]
document.head.insertAdjacentHTML('beforeend',`<style>
#panel{color-scheme:dark;scrollbar-width:thin;scrollbar-color:#ffffff40 transparent}
#panel[open]:has(#einst){display:flex;flex-direction:column;width:min(max(900px,60em),95vw);height:min(max(700px,46em),90dvh);max-height:none;padding:0;overflow:hidden}
#panel:has(#einst)>.spread{padding:1.1em 1.4em .9em;margin:0;border-bottom:1px solid #ffffff1c}
#panel:has(#einst)>#content{flex:1;min-height:0}
#einst{display:grid;grid-template-columns:minmax(215px,max-content) minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;height:100%}
#sichern{grid-column:1/-1;display:flex;align-items:center;justify-content:flex-end;gap:1.2em;padding:.8em 1.4em;border-top:1px solid #ffffff1c}#sichern span{color:#b4c2d8;font-size:.92em}#sichern button.cta{background:var(--a);color:#132535;font-weight:600;padding:.62em 1.5em}#sichern button:disabled{opacity:.6}
#wachstand{margin:.1em 0 .7em;font-size:.93em;color:#ffcf9b}#wachstand.gut{color:#8fe3b4}
.worte{border-top:1px solid #ffffff14;padding:.7em 0 .2em}.worte>span small{display:block;color:#b4c2d8;font-size:.86em;margin-top:.15em}.worte>div:not(.reihe){display:flex;flex-wrap:wrap;gap:.45em;margin:.7em 0 .2em}.wort{display:inline-flex;align-items:center;gap:.25em;background:#ffffff14;border:1px solid #ffffff26;border-radius:2em;padding:.18em .3em .18em .85em}#seiten .wort button{padding:.3em;border-radius:50%}#seiten .worte .reihe{border-top:0}#seiten .worte .reihe input#wortfeld:not([type=checkbox]){flex:1;width:auto}
#einst nav{all:unset;display:flex;flex-direction:column;gap:.2em;padding:1em .8em;border-right:1px solid #ffffff1c;overflow:hidden auto;box-sizing:border-box}
#einst nav button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:.75em;padding:.68em .85em;border-radius:10px;cursor:pointer;color:#c9d5e8;white-space:nowrap}
#einst nav button:hover{background:#ffffff12}#einst nav button[aria-current=true]{background:color-mix(in srgb,var(--a) 22%,transparent);color:#fff;font-weight:600}
#einst nav button:focus-visible{outline:2px solid var(--a);outline-offset:-2px}#einst nav svg{width:18px;height:18px;flex:none}
#seiten{overflow:auto;padding:.4em 1.6em 2em;scrollbar-width:thin;scrollbar-color:#ffffff40 transparent}
#seiten section{display:none}${SEITEN.map(([k])=>'#einst[data-seite='+k+'] section[data-seite='+k+']').join(',')}{display:block}
#seiten h3{font-size:1.04em;margin:1.5em 0 .2em;color:#fff}
#seiten label,#seiten .reihe{display:flex;align-items:center;justify-content:space-between;gap:1em;margin:0;padding:.68em 0;border-top:1px solid #ffffff14}
#seiten h3+label,#seiten h3+.reihe,#seiten summary+label,#seiten summary+.reihe{border-top:0}
#seiten label small,#seiten .reihe small{display:block;color:#b4c2d8;font-size:.86em;line-height:1.4;margin-top:.15em}
#seiten .reihe label{padding:0;border:0;flex:1}
#seiten select,#seiten input:not([type=checkbox]):not([type=range]):not([type=number]){width:min(290px,54%);flex:none;box-sizing:border-box}
#seiten .reihe input:not([type=checkbox]){width:min(210px,40%)}
#seiten input[type=range]{width:min(230px,44%);flex:none}#seiten output{margin-left:auto}
#seiten p.dim{margin:.3em 0 .7em;line-height:1.45}
#seiten .tasten{display:flex;flex-wrap:wrap;gap:.5em;padding:.6em 0}
#seiten button.cta:not([title]){background:var(--a);color:#132535;font-weight:600}#seiten button.cta:not([title]):hover{background:#fff}#seiten button:not([title]){padding:.6em .95em}#ausA>label:first-child{border-top:0}
#seiten button:not([title]):not(.cta){border:1px solid #ffffff2b;background:#ffffff12}#seiten button:not([title]):not(.cta):hover{background:#ffffff24}
#seiten input[type=checkbox]{appearance:none;flex:none;width:42px;height:24px;border-radius:12px;border:0;padding:0;margin:0;background:#ffffff30;position:relative;cursor:pointer;transition:background .18s}
#seiten input[type=checkbox]:after{content:'';position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .18s}
#seiten input[type=checkbox]:checked{background:var(--a)}#seiten input[type=checkbox]:checked:after{transform:translateX(18px);background:#132535}
#seiten input[type=checkbox]:focus-visible{outline:2px solid #fff;outline-offset:2px}
#seiten details{border:1px solid #ffffff1f;border-radius:12px;padding:0 1em;margin:.7em 0;background:#ffffff08}
#seiten summary{display:flex;align-items:center;gap:.7em;padding:.85em 0;color:#fff;font-weight:550;list-style:none;cursor:pointer}
#seiten summary:before{content:'';width:.42em;height:.42em;border:solid #b4c2d8;border-width:0 2px 2px 0;transform:rotate(-45deg);transition:transform .15s;flex:none}
#seiten details[open]>summary:before{transform:rotate(45deg)}#seiten details[open]{padding-bottom:.8em}
#seiten .stand{margin-left:auto;font-weight:400;font-size:.88em;color:#b4c2d8;text-align:right;overflow-wrap:anywhere}#seiten .stand.gut{color:#8fe3b4}
#seiten textarea{box-sizing:border-box;width:100%;background:#162135;border:1px solid #ffffff30;border-radius:10px;padding:.65em;color:inherit;font:inherit;min-height:5em}
#seiten .urteil{margin:.4em 0;line-height:1.45}#seiten .urteil:empty{display:none}
#zurueck{margin-right:auto;border:1px solid #ffffff2b;background:#ffffff12;font-size:.9em}#panel>.spread:has(#zurueck) h2{order:1;margin-right:auto}#panel>.spread:has(#zurueck) button[title]{order:2}#panel>.spread:has(#zurueck) #zurueck{margin:0 .6em 0 0}
@media(min-width:681px){#einst nav button span{display:inline}} /* sonst blendet die Regel für die Reiter oben auch diese Namen aus */
@media(max-width:680px){#einst{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto}#einst nav{flex-flow:row wrap;justify-content:space-between;gap:0;border-right:0;border-bottom:1px solid #ffffff1c;padding:.5em}#einst nav button{padding:.6em .7em}#seiten{padding:.2em 1em 1.5em}#einst nav button{padding:.6em .55em}}
</style>`)
// ------------------------------------------------------------ Bildtakt: echte Monitorfrequenz und Messung
const monitor=async()=>{const m=await desk?.monitor?.().catch(()=>null);if(m){F.monitor=m;bildtakt.monitor=m.hz}};monitor();setInterval(monitor,5000)
const MESSTEXT='Guten Abend. Alle Systeme sind online. Ich bin Friday. Mama bringt Papa Blumen. Fünf flinke Vögel. Iris und Udo hören zu, und danach mache ich eine kleine Pause. Was kann ich heute für dich tun?'
F.messung=async(sekunden=30)=>{
 if(F.misst)return;if(sprachTon.aktiv)return notify('Bitte erst ausreden lassen.');F.misst=true;$('#panel').close();lastAction=performance.now()
 notify('Messung läuft '+sekunden+' Sekunden. Bitte nichts anklicken.');let an=true
 const rede=async()=>{while(an){lastAction=performance.now();const d=await sprachTon.stumm(MESSTEXT);if(!d)break;await new Promise(r=>setTimeout(r,d*1000+500))}};rede()
 const b=await bildtakt.miss(sekunden,3.5);an=false;sprachTon.stummEnde();F.misst=false
 const gl=$('#photo canvas'),x=gl?.getContext('webgl'),i=x?.getExtension('WEBGL_debug_renderer_info'),k=(v,n=1)=>v.toFixed(n).replace('.',','),m=F.monitor
 const z=[['Monitor',m?m.breite+' × '+m.hoehe+', '+Math.round(m.hz)+' Hz':'unbekannt'],['Grafikkarte',i?x.getParameter(i.UNMASKED_RENDERER_WEBGL).replace(/^ANGLE \((?:[^,]*, )?([^,]*?)(?: Direct3D.*)?(?:,.*)?\)$/,'$1'):'unbekannt'],['Gezeichnete Fläche',cv.width+' × '+cv.height+', Gesicht '+(gl?gl.width+' × '+gl.height:'–')],['Bilder pro Sekunde',k(b.fps)+' von '+k(b.ziel,0)],['Bildabstand Median',k(b.median,2)+' ms'],['95 % der Bilder unter',k(b.p95,2)+' ms'],['Längster Abstand',k(b.laengster)+' ms'],['Aussetzer',b.aussetzer+' von '+b.bilder+' ('+k(100*b.aussetzer/Math.max(1,b.bilder))+' %)'],['Rechenzeit je Bild',k(b.rechenMedian,2)+' ms, 95 %: '+k(b.rechenP95,2)+' ms'],['Hintergrund',['volle Effekte','weniger Lichtpartikel','Hintergrund mit halbem Takt','60 Bilder pro Sekunde'][b.stufe]],['Tonlatenz, ausgeglichen',sprachTon.ctx?.outputLatency?Math.round(sprachTon.ctx.outputLatency*1000)+' ms':'noch kein Ton abgespielt']]
 F.messwerte=b;const urteil=b.fps>=b.ziel*.97&&b.aussetzer/b.bilder<.02?'Läuft flüssig.':b.fps>=b.ziel*.85?'Läuft fast durchgehend flüssig.':'Hier ruckelt es noch.'
 panel('Messung','<p><b>'+urteil+'</b></p><style>#content .messung span{flex:0 0 38%;overflow-wrap:normal}#content .messung b{flex:1;text-align:right;overflow-wrap:anywhere;font-weight:500}</style><div class="bericht messung">'+z.map(([a,c])=>'<div class=zeile><span>'+a+'</span><b>'+esc(c)+'</b></div>').join('')+'</div><div class=states><button id=messKopie>Kopieren</button><button onclick="fridayLive.messung()">Noch einmal</button></div>')
 $('#messKopie').onclick=()=>navigator.clipboard.writeText(urteil+'\n'+z.map(x=>x.join(': ')).join('\n')).then(()=>notify('Kopiert.'))
 return b
}
const zurueckWeg=()=>{F.zurueck=false;$('#zurueck')?.remove()}
$('#panel').addEventListener('close',zurueckWeg)
F.seite=k=>{F.seiteJetzt=k;const e=$('#einst');if(!e)return;e.dataset.seite=k;e.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.seite===k));$('#seiten').scrollTop=0}
settings=function(seite,konto){
 alt.settings();zurueckWeg();$('#title').textContent='Einstellungen'
 const c=$('#content'),alles=[...c.childNodes],e=document.createElement('div');e.id='einst'
 e.innerHTML='<nav aria-label="Bereiche">'+SEITEN.map(([k,n,i])=>'<button type=button title="'+n+'" aria-label="'+n+'" data-seite='+k+' onclick="fridayLive.seite(\''+k+'\')">'+I(i)+'<span>'+n+'</span></button>').join('')+'</nav><div id=seiten><div id=live></div><section data-seite=avatar id=mimikSeite></section><section data-seite=aussehen><h3>Design wählen</h3><div id=ausD></div><h3>Darstellung</h3><div id=ausA></div><label><span>Gesicht beim Sprechen<small>Rosé hat räumliche Lippen, Zähne und Zunge und eine ruhigere Mimik.</small></span><select onchange="cfg.gesicht=this.value;save()"><option value=rose '+(cfg.gesicht!=='klassisch'?'selected':'')+'>Rosé</option><option value=klassisch '+(cfg.gesicht==='klassisch'?'selected':'')+'>Klassisch</option></select></label><details data-d=fein><summary>Feineinstellung</summary><div id=ausF></div></details><details data-d=leistung><summary>Animation und Leistung</summary><div id=ausL></div></details></section></div>'
 c.append(e)
 // Die vorhandenen Regler des Dashboards ziehen um, ihre Funktion bleibt unverändert
 const [A,Fe,Le]=['#ausA','#ausF','#ausL'].map(x=>$(x)),vorn=/^(Avatargröße|Animation pausieren)/,leist=/^(FPS-Ziel|Gemessen)/
 for(const x of alles){
  const t=x.textContent.trim()
  if(x.id==='designs')$('#ausD').append(x)
  else if(x.nodeName==='LABEL')(vorn.test(t)?A:leist.test(t)?Le:Fe).append(x)
  else if(x.nodeName==='DETAILS'&&/^Animation/.test(t)){x.querySelector('summary').remove();Le.prepend(...x.childNodes);x.remove()}
  else if(x.id==='resolution'||x.nodeName==='P')Le.append(x)
  else if(x.id==='mon'||x.className==='states'||x.nodeName==='BUTTON'&&!/ElevenLabs/.test(t))A.append(x)
  else if(F.verbunden)x.remove()                  // Stimme und Aktivierung stehen jetzt unter „Sprache und Ton“
  else A.append(x)
 }
 const k=[...A.querySelectorAll(':scope>button')],r=document.createElement('div');r.className='tasten';r.append(...k,...[...A.querySelectorAll('.states')].flatMap(s=>{const b=[...s.children];s.remove();return b}));A.append(r)
 e.insertAdjacentHTML('beforeend','<div id=sichern><span id=sichertext role=status>Änderungen gelten sofort.</span><button type=button class=cta onclick="fridayLive.speichern()">Speichern</button></div>')
 F.kontoAuf=konto||null
 F.seite(SEITEN.some(x=>x[0]===seite)?seite:F.verbunden?F.seiteJetzt||'allgemein':'aussehen')
 mimikSeite();zeichneEinstellungen();if(F.verbunden)sende({type:'status'})
}
// ------------------------------------------------------------ Einstellungen → Avatar → Mimik und Emotionen
document.head.insertAdjacentHTML('beforeend',`<style>#mimikBild{position:sticky;top:-.45em;z-index:2;display:flex;align-items:center;gap:1.2em;padding:.8em 0;margin-bottom:.2em;background:#0f1b31;border-bottom:1px solid #ffffff1c}#mimikBild canvas{position:static;width:180px;height:180px;border-radius:16px;border:1px solid #ffffff2b;background:#0a1328;flex:none}#mimikBild p{margin:0;line-height:1.45;color:#b4c2d8}#mimikBild b{color:#fff;font-weight:600}
#mimikSeite .aus{display:grid;grid-template-columns:minmax(0,1fr) minmax(90px,200px) 3.4em auto;align-items:center;gap:.9em;padding:.5em 0;border-top:1px solid #ffffff14}#mimikSeite .aus:first-of-type{border-top:0}#mimikSeite .aus input[type=range]{width:100%}#mimikSeite .aus output{text-align:right}
@media(max-width:680px){#mimikBild canvas{width:130px;height:130px}#mimikSeite .aus{grid-template-columns:minmax(0,1fr) auto;row-gap:.2em}#mimikSeite .aus output{display:none}}</style>`)
const prozent=x=>Math.round(x*100)+' %'
F.mimik=(k,w)=>{cfg.mimik[k]=w;cfg.mimik=gefuehl.pruefe(cfg.mimik);save();if(k==='an'||k==='auto'){if(!w)gefuehle.stopp(gefuehle.uhr());sende({type:'kontext',kontext:kontext()})}}
F.mimikEinzeln=(k,w)=>{cfg.mimik.einzeln[k]=w;save()}
F.mimikProbe=k=>{if(cfg.still)notify('Die Animation ist pausiert. Unter „Design“ schaltest du sie wieder ein.');lastAction=performance.now();gefuehle.vorschau(k,gefuehle.uhr());const n=gefuehl.LISTE.find(x=>x[0]===k);if($('#mimikName'))$('#mimikName').textContent=n[2]}
F.mimikStandard=()=>{cfg.mimik=gefuehl.pruefe();save();sende({type:'kontext',kontext:kontext()});mimikSeite();notify('Die Mimik steht wieder auf den Werten der Vorlage V6.')}
function mimikSeite(){
 const z=$('#mimikSeite');if(!z)return
 const m=cfg.mimik,rolle=$('#seiten').scrollTop,schalter=(k,n,t)=>'<label><span>'+n+'<small>'+t+'</small></span><input type=checkbox '+(m[k]?'checked':'')+' onchange="fridayLive.mimik(\''+k+'\',this.checked)"></label>'
 z.innerHTML='<h3>Mimik und Emotionen</h3><div id=mimikBild><canvas width=420 height=420 aria-label="Live-Vorschau"></canvas><p><b id=mimikName>Live-Vorschau</b><br>'+(cfg.gesicht==='klassisch'?'Gefühle gibt es nur mit dem Gesicht „Rosé“. Du stellst es unter „Design“ um.':'Klick unten bei einem Gefühl auf „Ansehen“. Alles gilt sofort.')+'</p></div>'
  +schalter('an','Emotionale Mimik','Aus: Das Gesicht bleibt ruhig. Lippen, Lidschlag und Atem laufen weiter.')+schalter('auto','Gefühle automatisch erkennen','Friday reagiert auf den Zusammenhang eures Gesprächs. Kostet keine zusätzliche Anfrage.')
  +gefuehl.REGLER.map(([k,n,a,b])=>'<label><span>'+n+'</span> <output>'+prozent(m[k])+'</output><input type=range min='+a+' max='+b+' step=.05 value='+m[k]+' oninput="this.previousElementSibling.value=Math.round(this.value*100)+\' %\';fridayLive.mimik(\''+k+'\',+this.value)"></label>').join('')
  +'<h3>Die 15 Ausdrücke</h3>'+gefuehl.LISTE.map(([k,,n])=>'<div class=aus><span>'+n+'</span>'+(k==='ruhe'?'<span></span><span></span>':'<input type=range aria-label="'+n+'" min=0 max=1.5 step=.05 value='+m.einzeln[k]+' oninput="this.nextElementSibling.value=Math.round(this.value*100)+\' %\';fridayLive.mimikEinzeln(\''+k+'\',+this.value)"><output>'+prozent(m.einzeln[k])+'</output>')+'<button type=button onclick="fridayLive.mimikProbe(\''+k+'\')">Ansehen</button></div>').join('')
  +'<div class=tasten><button type=button onclick="fridayLive.mimikStandard()">Auf Werte der Vorlage V6 zurücksetzen</button></div>'
 $('#seiten').scrollTop=rolle
 const c=z.querySelector('canvas'),x=c.getContext('2d') // dasselbe Bild wie im Dashboard, keine zweite Zeichenschleife
 window.nachPortrait=()=>{if(!c.isConnected||!$('#panel').open){window.nachPortrait=null;return}if($('#einst')?.dataset.seite!=='avatar')return;const q=$('#photo canvas');if(!q)return;const r=.55*q.width;try{x.drawImage(q,.548*q.width-r/2,.383*q.height-r/2,r,r,0,0,420,420)}catch{}}
}
function setze(k,v){sende({type:'einstellung',werte:{[k]:v}})}
F.setze=setze;F.sende=sende;F.empfange=empfange;F.willkommen=()=>{cfg.willkommen=false;willkommen()}
F.anhoeren=()=>{$('#panel').close();sende({type:'sag',text:'So klinge ich. Na, wie findest du mich?'})}
F.mikrotest=async()=>{F.test=!F.test;F.testMax=0;F.gehoert=[];F.testStart=performance.now();if(F.test)try{await mikroAn();rohAn()}catch{F.test=false}else rohAus();sende({type:'hoerprobe',an:F.test});clearTimeout(F.testEnde);if(F.test)F.testEnde=setTimeout(()=>F.test&&F.mikrotest(),90000);else if(F.modus==='aus')mikroAus();zeichneEinstellungen()}
/** Was die Erkennung beim Test verstanden hat, mit einem Klick als Aktivierungswort übernehmbar */
function zeigeGehoert(){const e=$('#gehoert');if(!e)return;if(F.gehoert?.length)setTimeout(()=>e.scrollIntoView({block:'nearest',behavior:'smooth'}),30);e.innerHTML=(F.gehoert||[]).map((x,i)=>'<div class=reihe><span>'+(x.treffer?'✓ ':'')+'„'+esc(x.text)+'“<small>'+(x.treffer?'Darauf reagiere ich.':'Darauf reagiere ich noch nicht.')+'</small></span>'+(!x.treffer&&x.text.split(/\s+/).length<4?'<button onclick="fridayLive.wort('+i+')">Als Aktivierungswort</button>':'')+'</div>').join('')}
const wortGlatt=x=>x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
F.wort=x=>{const w=wortGlatt(typeof x==='number'?F.gehoert[x].text:x),l=F.status.einstellungen.wake_woerter;if(w.length<3)return notify('Ein Aktivierungswort braucht mindestens drei Zeichen.');if(!l.includes(w)){if(l.length>=12)return notify('Mehr als zwölf gehen nicht. Entferne zuerst eines.');setze('wake_woerter',[...l,w])}if(typeof x==='number'){F.gehoert[x].treffer=true;zeigeGehoert()}}
F.wortWeg=i=>{const l=F.status.einstellungen.wake_woerter.filter((_,j)=>j!==i);if(!l.length)return notify('Mindestens ein Aktivierungswort muss bleiben.');setze('wake_woerter',l)}
F.wortNeu=()=>{const e=$('#wortfeld');if(e?.value.trim()){const w=e.value;e.value='';w.split(',').forEach((x,i)=>setTimeout(()=>F.wort(x),i*350))}}
/** In einem Satz: Hört Friday gerade zu, und wenn nicht, warum? */
function wachStand(){
 if(!F.status?.hoeren)return ['','Die Spracherkennung ist noch nicht installiert.']
 if(!cfg.wach)return ['','Aus: Ich reagiere nicht, wenn du mich ansprichst.']
 if(F.wachPause)return ['','Nach dem Not-Aus höre ich nicht zu. Schalte es aus und wieder ein.']
 if(F.modus!=='wach'||!mikro.strom)return ['','Ich warte auf das Mikrofon.']
 return performance.now()-(mikro.laut||0)>20000?['','Ich höre zu, aber seit einer Weile kommt kein Ton an. Sag etwas. Bleibt das hier stehen: '+stummText()]:['gut','Ich höre zu.']
}
setInterval(()=>{const e=$('#wachstand');if(!e)return;const [a,t]=wachStand();if(e.textContent!==t){e.textContent=t;e.className='urteil '+a}},700)
/** Alles festschreiben und nachsehen, ob es wirklich gespeichert ist */
F.speichern=async()=>{
 const k=$('#sichern button'),t=$('#sichertext');if(!k||k.disabled)return
 document.activeElement?.blur?.();F.wortNeu();for(const f of all('#live input[id^=k_],#live textarea[id^=k_]'))if(f.value.trim())F.schluessel(f.id.slice(2),'#'+f.id)
 if($('#m_pw')?.value)F.mailVerbinden()
 k.disabled=true;t.textContent='Wird gespeichert …';save()
 const antwort=F.verbunden?new Promise(ja=>{F.gesichert=()=>ja(true);setTimeout(()=>ja(false),6000)}):Promise.resolve(false)
 if(F.verbunden)setTimeout(()=>sende({type:'status',sicher:true}),500);const da=await antwort;F.gesichert=null
 try{await desk?.sichern?.()}catch{}
 let hier=false;try{hier=localStorage.friday3===JSON.stringify(cfg)}catch{}
 k.disabled=false;t.textContent=hier&&da?'Alles gespeichert um '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr.':hier?'Design gespeichert. Das Backend antwortet nicht, seine Einstellungen konnte ich nicht prüfen.':'Speichern hat nicht geklappt. Ist auf dem Laufwerk noch Platz?'
}
F.wach=an=>{if(!an)wakeStop();else if(F.modus!=='wach')wakeToggle()}
F.mikrowahl=async(id,name)=>{cfg.mikro=id;cfg.mikroName=id?name:'';save();const m=F.modus,t=F.test;mikroAus();F.modus=m;if(m!=='aus'||t)await mikroAn().catch(()=>{});showWake(m==='wach')}
F.schluessel=(dienst,id)=>{const f=$(id),w=f.value.trim();if(!w)return notify('Füge zuerst etwas ein.');sende({type:'schluessel',dienst,wert:w});f.value='';}
F.ordner=async(k='wissen_ordner')=>{const o=await desk?.ordner?.();if(o)setze(k,o)}
F.stimme=()=>desk?.voice?voicePanel():notify('ElevenLabs gibt es nur in der Desktop-App.')
F.update=async(op,w)=>{const r=await desk?.update?.(op,w);if(r?.error)notify(r.error);if(r)F.updateStand=r;zeichneEinstellungen()}
// Fortschritt beim Laden: Leiste im Dashboard und in den Einstellungen, ohne das Fenster neu aufzubauen
document.head.insertAdjacentHTML('beforeend',`<style>.ladebalken{display:block;height:8px;border-radius:8px;background:#ffffff24;overflow:hidden;margin:.55em 0 .35em}.ladebalken i{display:block;height:100%;width:0;border-radius:8px;background:var(--a);transition:width .25s linear}
#updleiste{position:fixed;right:max(24px,3.3vw);top:88px;z-index:40;width:min(330px,calc(100vw - 48px));box-sizing:border-box;padding:.85em 1em;border-radius:14px;background:#101b30f2;border:1px solid #e8f4ff31;box-shadow:0 12px 40px #04081870;color:#fff;font-size:.92em}
body.mini #updleiste{display:none}#updleiste .kopfz{display:flex;justify-content:space-between;gap:1em;align-items:center}#updleiste .proz{margin-left:auto}#updleiste .kopfz button{padding:.2em;margin:-.3em -.3em -.3em 0}#updleiste small{color:#b4c2d8}#updleiste .tasten{display:flex;gap:.5em;margin-top:.7em}#updleiste .tasten button:not(.cta){border:1px solid #ffffff2b;background:#ffffff12}</style>`)
const mb=b=>(b/1048576).toFixed(b<104857600?1:0).replace('.',',')
const ladeText=u=>{if(!(u.gesamt>0))return 'Download startet …';const r=u.tempo>1e4?Math.ceil((u.gesamt-u.geladen)/u.tempo):0;return mb(u.geladen)+' von '+mb(u.gesamt)+' MB'+(r>90?' · noch rund '+Math.round(r/60)+' Minuten':r>1?' · noch rund '+r+' Sekunden':'')}
const balken=u=>{const p=Math.round(u.prozent||0);return '<span class=ladebalken role=progressbar aria-label="Update wird geladen" aria-valuemin=0 aria-valuemax=100 aria-valuenow='+p+'><i style="width:'+p+'%"></i></span>'}
function updateLeiste(u){
 let e=$('#updleiste')
 if(!['laedt','fertig'].includes(u?.zustand)||F.leisteZu===u.zustand){e?.remove();return}
 if(!e||e.dataset.z!==u.zustand){e?.remove();e=document.createElement('div');e.id='updleiste';e.dataset.z=u.zustand;e.setAttribute('role','status')
  e.innerHTML=u.zustand==='laedt'?'<div class=kopfz><b></b><span class=proz></span><button title="Ausblenden, lädt weiter" aria-label="Ausblenden, lädt weiter">'+I('x')+'</button></div>'+balken(u)+'<small></small>':'<div class=kopfz><b></b></div><small>Friday startet dafür kurz neu. Sonst wird es beim Beenden installiert.</small><div class=tasten><button class=cta>Jetzt neu starten</button><button>Später</button></div>'
  const zu=()=>{F.leisteZu=u.zustand;e.remove()}
  if(u.zustand==='laedt')e.querySelector('.kopfz button').onclick=zu;else{const [ja,nein]=e.querySelectorAll('.tasten button');ja.onclick=()=>F.update('installiere');nein.onclick=zu}
  st.append(e)}
 e.querySelector('b').textContent=u.zustand==='laedt'?'Update '+(u.neu||''):'Version '+(u.neu||'')+' ist bereit'
 if(u.zustand==='laedt')fuelle(e,u)
}
function fuelle(e,u){const p=Math.round(u.prozent||0),b=e.querySelector('.ladebalken');b.firstChild.style.width=p+'%';b.setAttribute('aria-valuenow',p);e.querySelector('small').textContent=ladeText(u);e.querySelector('.proz').textContent=p+' %'}
F.updateNeu=x=>{
 const vorher=F.updateStand?.zustand;F.updateStand=x;if(!['laedt','fertig'].includes(x.zustand))F.leisteZu=null;updateLeiste(x)
 const k=$('#updkasten');if(x.zustand==='laedt'&&k)fuelle(k,x);else if(x.zustand!==vorher||!k)zeichneEinstellungen()
}
desk?.updateNeu?.(F.updateNeu)
F.temperaturen=()=>{F.gradStand={...F.gradStand,arbeitet:true,text:'Ich sehe nach …'};desk.temperaturen('einrichten').then(()=>metrics());zeichneEinstellungen()}
desk?.sensorenNeu?.(x=>{F.gradStand={...F.gradStand,...x};if($('#live'))zeichneEinstellungen()})
F.hintergrund=an=>{cfg.hintergrund=an;save();desk?.infobereich?.(an)}
F.verknuepfung=async()=>notify(await desk?.verknuepfung?.()?'Das Symbol liegt auf deinem Desktop.':'Das geht nur unter Windows.')
F.zeigeTeam=()=>agenten({...(F.team||{auftrag:'',schritte:[],aktiv:false}),zeigen:true})
$('#panel').addEventListener('close',()=>{if(F.test){F.test=false;rohAus();clearTimeout(F.testEnde);sende({type:'hoerprobe',an:false});if(F.modus==='aus')mikroAus()}})
// Postfächer: Anbieter, Server, Adressen, Hinweis zur Anmeldung
const POST=[
 ['gmx','GMX','imap.gmx.net',/@gmx\.(?:de|net|at|ch)$/i,'Einmal bei GMX im Browser erlauben: E-Mail → Einstellungen → POP3/IMAP Abruf → „POP3 und IMAP Zugriff erlauben“. Danach gilt dein normales GMX-Passwort. Nur mit Zwei-Faktor-Anmeldung brauchst du ein anwendungsspezifisches Passwort von GMX.'],
 ['web','WEB.DE','imap.web.de',/@web\.de$/i,'Einmal bei WEB.DE im Browser erlauben: E-Mail → Einstellungen → POP3/IMAP Abruf. Mit Zwei-Faktor-Anmeldung brauchst du ein anwendungsspezifisches Passwort.'],
 ['gmail','Gmail','imap.gmail.com',/@(?:gmail|googlemail)\.com$/i,'Google verlangt ein App-Passwort: Google-Konto → Sicherheit → Bestätigung in zwei Schritten → App-Passwörter.'],
 ['icloud','iCloud','imap.mail.me.com',/@(?:icloud|me|mac)\.com$/i,'Apple verlangt ein app-spezifisches Passwort von account.apple.com.'],
 ['tonline','T-Online','secureimap.t-online.de',/@(?:t-online|magenta)\.de$/i,'Hier gilt das eigene „Passwort für E-Mail-Programme“ aus dem Telekom-Kundencenter.'],
 ['anderer','Anderer Anbieter','',null,'Den IMAP-Server nennt dir dein Anbieter. Outlook.com und Microsoft 365 lassen diese Anmeldung nicht mehr zu.']]
F.mailArt=k=>{F.mailAnbieter=k;zeichneEinstellungen()}
F.mailAdresse=w=>{const p=POST.find(p=>p[3]?.test(w.trim()));if(p&&p[0]!==(F.mailAnbieter||'gmx'))F.mailArt(p[0])}
F.mailVerbinden=()=>{
 const p=POST.find(p=>p[0]===(F.mailAnbieter||'gmx')),name=$('#m_name').value.trim(),wert=$('#m_pw').value,server=p[2]||$('#m_server').value.trim()
 F.mailText=!/^\S+@\S+\.\S+$/.test(name)?'Trag deine ganze Mail-Adresse ein.':!wert?'Trag das Passwort ein.':!server?'Trag den IMAP-Server ein.':''
 if(!F.mailText){F.mailText='Ich melde mich an …';sende({type:'mail',op:'verbinden',name,server,wert});$('#m_pw').value=''}
 zeichneEinstellungen()
}
F.trenne=dienst=>sende({type:'schluessel',dienst,wert:''})
async function zeichneEinstellungen(){
 const ziel=$('#live');if(!ziel)return
 const seite=(k,h)=>'<section data-seite='+k+'>'+h+'</section>'
 if(!F.verbunden){const t='<p class=dim>'+esc(F.fehler||'Das Backend ist nicht verbunden. Es laufen nur die ursprünglichen Dashboard-Funktionen.')+'</p>';ziel.innerHTML=SEITEN.filter(x=>!['aussehen','avatar'].includes(x[0])).map(x=>seite(x[0],t)).join('');return}
 const s=F.status,e=s.einstellungen,sch=s.schluessel
 const alleGeraete=(await navigator.mediaDevices.enumerateDevices().catch(()=>[])).filter(d=>!['default','communications'].includes(d.deviceId)),geraete=alleGeraete.filter(d=>d.kind==='audioinput'),ausgaben=alleGeraete.filter(d=>d.kind==='audiooutput')
 const start=await desk?.autostart?.();F.updateStand||=await desk?.update?.('status');if(!F.gradStand?.arbeitet)F.gradStand=await desk?.temperaturen?.('stand')
 if($('#live')!==ziel)return
 // Offene Klappen, halb Getipptes und die Schreibmarke überstehen das Neuzeichnen
 const offen=new Set([...ziel.querySelectorAll('details[open]')].map(d=>d.dataset.d)),getippt=[...ziel.querySelectorAll('[data-halt]')].map(x=>[x.id,x.value]),fokus=ziel.contains(document.activeElement)?document.activeElement:null
 const marke=fokus&&(fokus.id||fokus.dataset.k),strich=fokus?.type==='text'||fokus?.nodeName==='TEXTAREA'?[fokus.selectionStart,fokus.selectionEnd]:null,rolle=$('#seiten').scrollTop
 const n_=(n,mehr)=>'<span>'+n+(mehr?'<small>'+mehr+'</small>':'')+'</span>'
 const wahlRoh=(k,liste)=>'<select data-k='+k+' onchange="fridayLive.setze(\''+k+'\',this.value)">'+liste.map(([v,n])=>'<option value="'+esc(v)+'" '+(String(e[k])===String(v)?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select>'
 const wahl=(k,n,liste,mehr)=>'<label>'+n_(n,mehr)+wahlRoh(k,liste)+'</label>'
 const haken=(k,n,mehr)=>'<label>'+n_(n,mehr)+'<input type=checkbox data-k='+k+' '+(e[k]?'checked':'')+' onchange="fridayLive.setze(\''+k+'\',this.checked)"></label>'
 const regler=(k,n,a,b,st,mehr)=>'<label>'+n_(n,mehr)+' <output>'+String(e[k]).replace('.',',')+'</output><input type=range data-k='+k+' min='+a+' max='+b+' step='+st+' value='+e[k]+' oninput="this.previousElementSibling.value=this.value.replace(\'.\',\',\')" onchange="fridayLive.setze(\''+k+'\',+this.value)"></label>'
 const zahl=(k,n,max,st,mehr)=>'<label>'+n_(n,mehr)+'<input type=number data-k='+k+' min=0 max='+max+' step='+st+' value='+e[k]+' style="width:7em" onchange="fridayLive.setze(\''+k+'\',+this.value)"></label>'
 const feld=(k,n,p)=>'<label>'+n_(n)+'<input type=text data-k='+k+' maxlength=120 placeholder="'+p+'" value="'+esc(e[k])+'" onchange="fridayLive.setze(\''+k+'\',this.value.trim())"></label>'
 const geheim=(dienst,name)=>'<div class=reihe><label for=k_'+dienst+'>'+n_(name,sch[dienst]?'Gespeichert. Zum Ersetzen neu eingeben.':'Noch nicht hinterlegt.')+'</label><input id=k_'+dienst+' data-halt type=password autocomplete=off placeholder="'+(sch[dienst]?'••••••••':'Einfügen')+'"><button onclick="fridayLive.schluessel(\''+dienst+'\',\'#k_'+dienst+'\')">Speichern</button>'+(sch[dienst]?'<button onclick="if(confirm(\'Diesen Schlüssel löschen?\'))fridayLive.trenne(\''+dienst+'\')">Löschen</button>':'')+'</div>'
 const knopf=(t,was,art='')=>'<button '+(art?'class='+art+' ':'')+'onclick="'+was+'">'+t+'</button>',tasten=(...k)=>'<div class=tasten>'+k.filter(Boolean).join('')+'</div>'
 const klappe=(id,titel,inhalt,stand,gut)=>'<details data-d='+id+'><summary>'+titel+(stand?'<span class="stand'+(gut?' gut':'')+'">'+esc(stand)+'</span>':'')+'</summary>'+inhalt+'</details>'
 const dim=t=>'<p class=dim>'+t+'</p>',geld=x=>x.toFixed(2).replace('.',',')+' $',S=x=>'fridayLive.sende('+JSON.stringify(x).replace(/"/g,"'")+')'
 const fehlt=s.fehlend.length?dim('Noch nicht installiert: '+esc(s.fehlend.join(', '))+'. Einmaliger Download, rund 590 MB.')+tasten(knopf(s.laedt?'Lädt …':'Jetzt laden',S({type:'modelle'})),'<span class="dim ladestand">'+esc(F.laden||'')+'</span>'):''
 const geraet=(liste,jetzt,ersatz)=>'<option value="">Windows-Standard</option>'+liste.map((d,i)=>'<option value="'+esc(d.deviceId)+'" '+(jetzt===d.deviceId?'selected':'')+'>'+esc(d.label||ersatz+(i+1))+'</option>').join('')
 const u=F.updateStand

 const allgemein='<h3>Start</h3><label>'+n_('So spricht sie dich an')+'<input type=text data-k=anrede maxlength=30 value="'+esc(e.anrede)+'" onchange="fridayLive.setze(\'anrede\',this.value)"></label>'
  +(start==null?'':'<label>'+n_('Mit Windows starten')+'<input type=checkbox '+(start?'checked':'')+' onchange="desk.autostart(this.checked)"></label>')
  +haken('begruessung','Beim Start begrüßen')+'<label>'+n_('Im Hintergrund weiterlaufen','Beim Schließen bleibt Friday im Infobereich neben der Uhr.')+'<input type=checkbox '+(cfg.hintergrund?'checked':'')+' onchange="fridayLive.hintergrund(this.checked)"></label>'+tasten(knopf('Symbol auf den Desktop','fridayLive.verknuepfung()'))
  +(u?'<h3>Updates</h3>'+dim('Version '+esc(u.version)+(u.installiert?u.text&&u.zustand!=='laedt'?' · '+esc(u.text):'':', gestartet aus dem Projektordner. Automatische Updates gibt es in der installierten Fassung.'))
   +(u.installiert?(u.eingebaut?'':'<label>'+n_('Update-Quelle auf GitHub')+'<input type=text data-k=quelle maxlength=140 placeholder="name/projekt" value="'+esc(u.quelle)+'" onchange="fridayLive.update(\'quelle\',this.value)"></label>')+'<label>'+n_('Automatisch suchen und laden',u.auto?'Installiert wird erst, wenn du neu startest.':'Aus: Neue Versionen kommen nur, wenn du auf „Jetzt suchen“ klickst.')+'<input type=checkbox '+(u.auto?'checked':'')+' onchange="fridayLive.update(\'auto\',this.checked)"></label>'+(u.zustand==='laedt'?'<div id=updkasten><div class=reihe style="padding-bottom:0"><span>Update '+esc(u.neu||'')+'</span><b class=proz>'+Math.round(u.prozent||0)+' %</b></div>'+balken(u)+'<small class=dim>'+ladeText(u)+'</small></div>':'')+tasten(u.zustand==='laedt'?'':u.zustand==='fertig'?knopf('Neu starten und aktualisieren','fridayLive.update(\'installiere\')','cta'):knopf('Jetzt suchen','fridayLive.update(\'suche\')')):''):'')
  +'<h3>Sicherheit</h3>'+dim('Herunterfahren, Neustart, Löschen und Wiederherstellen führt Friday nur nach deinem Ja aus.')+tasten(knopf('Protokoll',S({type:'protokoll'})),knopf('Sicherung erstellen','command(\'Erstelle eine Sicherung\')'),knopf('Wiederherstellen','command(\'Letzte Sicherung wiederherstellen\')'),knopf('Not-Aus',S({type:'notaus'})))

 const sprache='<h3>Zuhören</h3>'+(s.hoeren?'':fehlt)+'<label>'+n_('Auf „Hey Friday“ hören','Bleibt an, auch nach Neustart und Update. Aus: Sie hört nur nach Klick auf das Mikrofon oder Strg+Umschalt+Leertaste.')+'<input type=checkbox '+(cfg.wach?'checked':'')+' onchange="fridayLive.wach(this.checked)"></label><p id=wachstand class="urteil '+wachStand()[0]+'" role=status>'+wachStand()[1]+'</p>'
  +'<div class=worte><span>Aktivierungswörter<small>Darauf reagiere ich. Der Name darf auch am Satzende stehen: „Wie spät ist es, Friday?“</small></span><div>'+e.wake_woerter.map((w,i)=>'<span class=wort>'+esc(w)+'<button title="Entfernen" aria-label="'+esc(w)+' entfernen" onclick="fridayLive.wortWeg('+i+')">'+I('x')+'</button></span>').join('')+'</div><div class=reihe><input id=wortfeld data-halt maxlength=60 autocomplete=off placeholder="Neues Wort, zum Beispiel: Guten Morgen Friday" onkeydown="if(event.key===\'Enter\'){event.preventDefault();fridayLive.wortNeu()}">'+knopf('Hinzufügen','fridayLive.wortNeu()')+'</div></div>'
  +'<label>'+n_('Mikrofon')+'<select onchange="fridayLive.mikrowahl(this.value,this.selectedOptions[0].text)">'+geraet(geraete,cfg.mikro,'Mikrofon ')+'</select></label>'
  +'<div class=reihe><span>Pegel</span><span class=meter style="flex:1"><i id=pegel style="width:0"></i></span>'+knopf(F.test?'Test beenden':'Ansprache testen','fridayLive.mikrotest()')+'</div><p class=urteil id=mikrourteil>'+(F.test?'Sprich jetzt …':'')+'</p>'+(F.test?dim('Sag zum Beispiel „Hey Friday“. Hier siehst du, was bei mir ankommt. Befehle führe ich beim Testen nicht aus.'):'')+'<div id=gehoert></div>'
  +'<h3>Stimme</h3><label>'+n_('Ton kommt aus','Gilt für Fridays Stimme und die Musik in Friday.')+'<select onchange="fridayLive.ausgabe(this.value,this.selectedOptions[0].text)">'+geraet(ausgaben,cfg.ausgabe,'Ausgabe ')+'</select></label>'
  +wahl('stimme','Friday spricht mit',[['elevenlabs','Lina (ElevenLabs), kostet Credits'],['lokal','Lokaler Stimme, kostenlos'],['windows','Windows-Stimme'],['aus','Keiner Stimme, nur Text']],'Fällt sie aus, bleibt Friday stumm. Eine andere springt nie von selbst ein.')
  +(e.stimme==='elevenlabs'&&!voiceInfo?.saved?dim('Es ist noch kein ElevenLabs-Schlüssel gespeichert.'):'')
  +(e.stimme==='lokal'?(s.hoeren?fehlt:'')+wahl('sprecherin','Lokale Sprecherin',[[0,'Lina am ähnlichsten'],[4,'Sanft'],[2,'Klar'],[3,'Bestimmt'],[1,'Lebhaft']])+regler('tempo','Sprechtempo',.8,1.3,.01):'')+(['lokal','windows'].includes(e.stimme)?regler('lautstaerke','Lautstärke',0,1,.05):'')
  +(s.absenken==null?'':'<label>'+n_('Windows soll anderen Ton nicht leiser machen','Sonst regelt Windows Musik, Spiele und manchmal auch mich herunter, solange mein Mikrofon offen ist. Das ändert die Windows-Einstellung unter Sound, Kommunikation. Danach Friday neu starten.')+'<input type=checkbox '+(s.absenken===3?'checked':'')+' onchange="fridayLive.sende({type:\'absenken\',aus:this.checked})"></label>')
  +tasten(knopf('Testton','fridayLive.tonprobe()'),knopf('Stimme anhören','fridayLive.anhoeren()'),knopf('Lina einstellen (ElevenLabs)','fridayLive.stimme()'))
  +klappe('hoerfein','Feineinstellung',regler('empfindlichkeit','Schwelle gegen Geräusche',.2,.9,.05,'Höher hilft bei lauter Umgebung.')+regler('folgefenster','Zeit für Folgefragen, Sekunden',0,30,1)+dim('Alles wird auf diesem Computer erkannt. Aufnahmen werden nicht gespeichert.'))

 const ki='<h3>Cloud-KI</h3>'+wahl('ki_anbieter','Anbieter',[['claude','Claude'],['gpt','GPT (OpenAI)'],['gemini','Gemini (Google)']])
  +(e.ki_anbieter==='claude'?geheim('anthropic','Claude-API-Schlüssel')+wahl('claude_modell','Modell',[['claude-haiku-5-5','Haiku 5.5, sehr günstig'],['claude-sonnet-5-6','Sonnet 5.6, 20-mal teurer'],['claude-opus-5-6','Opus 5.6, 40-mal teurer']])
  :e.ki_anbieter==='gpt'?geheim('openai','OpenAI-API-Schlüssel')+wahl('gpt_modell','Modell',[['gpt-6-luna','GPT-6 Luna, sehr günstig'],['gpt-6.1-terra','GPT-6.1 Terra, 10-mal teurer'],['gpt-6.2-sol','GPT-6.2 Sol, 20-mal teurer']],'Ein ChatGPT-Abo zählt hier nicht, die API hat eigenes Guthaben.')
  :geheim('google','Gemini-API-Schlüssel')+wahl('gemini_modell','Modell',[['gemini-3.5-flash-lite','3.5 Flash-Lite, günstig'],['gemini-3.8-flash','3.8 Flash'],['gemini-4-hydrogen','4 Hydrogen']],'Im kostenlosen Kontingent darf Google deine Eingaben zur Verbesserung nutzen. Friday rechnet immer mit dem bezahlten Preis.'))
  +(e.ki_anbieter==='gpt'?haken('gpt_schnell','GPT schneller antworten lassen','Nutzt den Schnellmodus von OpenAI. Er kostet je Anfrage das Doppelte. Dein Monatslimit gilt weiter.'):'')
  +haken('klug','Schwere Fragen an ein stärkeres Modell geben',({'claude-haiku-5-5':'Haiku gibt Kniffliges an Sonnet 5.6 ab.','gpt-6-luna':'Luna gibt Kniffliges an GPT-6.1 Terra ab.','gemini-3.5-flash-lite':'Flash-Lite gibt Kniffliges an 3.8 Flash ab.'}[e[e.ki_anbieter+'_modell']]||'Dein gewähltes Modell ist schon stark, es wird nicht gewechselt.')+' Dein Monatslimit gilt weiter.')
  +haken('bildschirm','Bildschirm ansehen, wenn du danach fragst','Zum Beispiel „Was bedeutet dieser Fehler?“. Dann geht ein Bild des ganzen Bildschirms an die gewählte KI. Friday speichert es nicht.')
  +wahl('ki_modus','Betriebsart',[['hybrid','Hybrid'],['offline','Offline'],['cloud','Cloud']])
  +'<h3>Kosten</h3>'+dim('Heute '+geld(s.kosten.heute)+' · Monat '+geld(s.kosten.monat)+' · '+s.kosten.anfragen+' Anfragen · '+s.kosten.suchen+' Websuchen')+zahl('budget_usd','Höchstens $ im Monat',500,.5)+zahl('auftrag_usd','Höchstens $ je Team-Auftrag',20,.1)
  +'<h3>Kostenlos auf diesem Computer</h3>'+haken('ollama','Lokales Modell mit Ollama nutzen')+(s.gehirn.length?wahl('ollama_modell','Lokales Modell',s.gehirn.map(m=>[m,m])):dim('Ollama wurde nicht gefunden. Die Einrichtung steht in README.md.'))
  +'<h3>Agenten-Team</h3>'+tasten(knopf('Team ansehen','fridayLive.zeigeTeam()'))

 const pa=POST.find(p=>p[0]===(F.mailAnbieter||'gmx')),mailDa=!!(e.mail_server&&e.mail_name&&sch.mail),mailVon=POST.find(p=>p[2]&&p[2]===e.mail_server)?.[1]
 const mail=mailDa?dim(esc(e.mail_name)+' über '+esc(mailVon||e.mail_server)+'. Mails werden nur gelesen, nie verändert oder gesendet.')+'<p class=urteil role=status>'+esc(F.mailText||'')+'</p>'+tasten(knopf('Neue Mails ansehen','command(\'Habe ich neue Mails?\')'),knopf('Trennen',S({type:'mail',op:'trennen'})))
  :'<label>'+n_('Anbieter')+'<select id=m_art onchange="fridayLive.mailArt(this.value)">'+POST.map(p=>'<option value='+p[0]+' '+(p===pa?'selected':'')+'>'+p[1]+'</option>').join('')+'</select></label><label>'+n_('Mail-Adresse')+'<input type=text id=m_name data-halt maxlength=120 autocomplete=off spellcheck=false placeholder="'+(pa[0]==='gmx'?'name@gmx.de':'name@beispiel.de')+'" value="'+esc(e.mail_name)+'" oninput="fridayLive.mailAdresse(this.value)"></label>'
  +(pa[2]?'':'<label>'+n_('IMAP-Server')+'<input type=text id=m_server data-halt maxlength=120 spellcheck=false placeholder="imap.beispiel.de" value="'+esc(e.mail_server)+'"></label>')
  +'<label>'+n_('Passwort','Liegt nur im Windows-Anmeldeinformationsmanager.')+'<input type=password id=m_pw data-halt autocomplete=off></label>'+dim(pa[4])+'<p class=urteil role=status>'+esc(F.mailText||'')+'</p>'+tasten(knopf('Verbinden','fridayLive.mailVerbinden()','cta'))
 const kalStand=[sch.google_kalender&&'Google',sch.outlook&&'Outlook',sch.kalender&&'Abo'].filter(Boolean).join(', ')
 const kal=wahl('kalender_ziel','Neue Termine eintragen in',[['friday','Nur Friday'],...(sch.google_kalender?[['google','Google Kalender, automatisch']]:[]),...(sch.outlook?[['outlook','Outlook, automatisch']]:[]),['google_link','Google, Formular öffnen'],['outlook_link','Outlook, Formular öffnen']],'„Formular öffnen“ geht ohne Einrichtung, du klickst im Browser nur auf Speichern.')
  +'<div class=reihe>'+n_('Google Kalender',sch.google_kalender?'Verbunden.':'Einmalig verbinden, dann trägt Friday selbst ein.')+(sch.google_kalender?knopf('Trennen',S({type:'kalenderziel',op:'google_trennen'})):knopf('Verbinden',S({type:'kalenderziel',op:'google_skript'})))+'</div>'
  +(sch.outlook?'<div class=reihe>'+n_('Outlook','Verbunden.')+knopf('Trennen',S({type:'kalenderziel',op:'outlook_trennen'}))+'</div>':feld('outlook_client','Outlook: Anwendungs-ID','aus entra.microsoft.com')+dim('Die Schritte stehen in README.md. Umleitungs-URI dort: http://localhost')+tasten(knopf('Mit Outlook verbinden',S({type:'kalenderziel',op:'outlook'}))))
  +'<label for=k_kalender>'+n_('Vorhandene Termine anzeigen','Geheime iCal-Adresse aus Google oder Outlook, eine je Zeile.')+'</label><textarea id=k_kalender data-halt placeholder="'+(sch.kalender?'Gespeichert. Zum Ersetzen neu eingeben.':'https://…')+'"></textarea>'+tasten(knopf('Speichern','fridayLive.schluessel(\'kalender\',\'#k_kalender\')'),sch.kalender?knopf('Löschen','if(confirm(\'Die Kalender-Adressen löschen?\'))fridayLive.trenne(\'kalender\')'):'')
 const handy=e.telefon_chat?wahl('telefon_hinweise','Hinweise aufs Handy',[['abwesend','Wenn ich nicht am PC bin'],['immer','Immer'],['aus','Nie']])+tasten(knopf('Testnachricht',S({type:'telefon',op:'test'})),knopf('Trennen',S({type:'telefon',op:'trennen'})))
  :dim('Kostenlos über Telegram: 1. In Telegram <b>@BotFather</b> öffnen und <b>/newbot</b> schicken. 2. Einen Namen wählen, der Benutzername muss auf „bot“ enden. 3. Den Schlüssel hier einfügen.')+geheim('telegram','Bot-Schlüssel')+(sch.telegram?tasten(knopf('Code anzeigen',S({type:'telefon',op:'koppeln'}),'cta')):'')
 const spot=sch.spotify?dim('Sag zum Beispiel „Spiele Bohemian Rhapsody von Queen“.')+tasten(knopf('Trennen','fridayLive.trenne(\'spotify\')')):dim('Titel und Cover zeige ich auch ohne Anmeldung. Zum gezielten Abspielen brauchst du Premium und eine eigene Client-ID. Redirect-URI dort: http://127.0.0.1:43879/callback')+feld('spotify_client','Client-ID','32 Zeichen von developer.spotify.com')+tasten(knopf('Mit Spotify verbinden',S({type:'spotify'})))
 const ag=Object.entries({codex:'Codex',claude:'Claude Code',copilot:'Copilot'}),agDa=ag.filter(([k])=>s.agenten_da[k]).map(x=>x[1]),mcpAn=e.mcp_server.filter(x=>x.an).length
 const gs=F.gradStand,gw=gs?.werte,gradTeile=gw?[['cpu','Prozessor'],['gpu','Grafikkarte'],['ram','Arbeitsspeicher'],['platte','Festplatte']].map(([k,n])=>n+' '+(gw[k]==null?'kein Messwert':Math.round(gw[k])+' °C')).join(' · '):''
 const grad=!gs?'':'<h3>Computer</h3>'+klappe('temperatur','Temperaturen',(gw?dim(gradTeile)+dim('Damit sie nach jedem Neustart da sind: im Fenster von LibreHardwareMonitor unter <b>Options</b> die Haken bei <b>Run On Windows Startup</b> und <b>Start Minimized</b> setzen.')
   :dim('Die Grafikkarte lese ich ohne Hilfe. Prozessor, Arbeitsspeicher und Festplatte gibt Windows nur an Programme mit Administratorrechten heraus. Das übernimmt der kostenlose <b>LibreHardwareMonitor</b>. Friday selbst bekommt keine höheren Rechte.')
    +(gs.installiert?'':dim('Beim Einrichten lade ich ihn und seinen Treiber PawnIO aus der Paketquelle von Windows. Du stimmst damit ihren Lizenzen zu (Open Source). Windows fragt ein- bis zweimal nach, bitte mit Ja bestätigen.')))
   +'<p class=urteil role=status>'+esc(gs.text||'')+'</p>'+(gw?'':tasten(gs.arbeitet?'':knopf(gs.installiert?'Starten':'Einrichten','fridayLive.temperaturen()','cta'))),gw?'Aktiv':gs.arbeitet?'Wird eingerichtet':gs.installiert?'Nicht gestartet':'Nicht eingerichtet',!!gw)
 const konten='<h3>Konten</h3>'+klappe('mail','E-Mail',mail,mailDa?e.mail_name:'Nicht verbunden',mailDa)+klappe('kalender','Kalender',kal,kalStand||'Nicht verbunden',!!kalStand)
  +klappe('spotify','Spotify und Musik',haken('medien_anzeige','Laufende Musik mit Cover zeigen')+spot,sch.spotify?'Verbunden':'Nicht verbunden',!!sch.spotify)
  +'<h3>Handy</h3>'+klappe('handy','Smartphone',handy+dim('Telegram kann Chats mit Bots lesen. Schick dort keine Passwörter.'),e.telefon_chat?'Verbunden mit '+e.telefon_name:'Nicht verbunden',!!e.telefon_chat)
  +klappe('anrufe','Kontakte und Anrufe',dim('Anrufe laufen über die Telefon-App von Windows, meist „Smartphone-Link“. Auf den Hörer klickst du selbst.')+tasten(knopf('Kontakte öffnen',S({type:'kontakte'}))),s.kontakte?s.kontakte+(s.kontakte===1?' Kontakt':' Kontakte'):'Keine Kontakte',!!s.kontakte)
  +grad+'<h3>Werkzeuge für Fortgeschrittene</h3>'+klappe('agenten','Codex, Claude Code und Copilot',dim(ag.map(([k,n])=>n+': '+(s.agenten_da[k]?'gefunden':'nicht installiert')).join(' · '))+'<div class=reihe>'+n_('Projektordner',esc(e.agent_ordner||'Noch keiner gewählt'))+knopf('Ordner wählen','fridayLive.ordner(\'agent_ordner\')')+'</div>'+haken('agent_schreiben','Darf Dateien im Projektordner ändern','Ich frage vor jedem Auftrag nach und sichere den Ordner vor Änderungen.'),agDa.join(', ')||'Nicht installiert',!!agDa.length)
  +klappe('mcp','MCP-Server',dim((e.mcp_server.length?e.mcp_server.map(x=>esc(x.name)+(x.an?'':' (aus)')).join(' · ')+'. ':'')+'Neue Werkzeuge für Claude, GPT und Gemini. Vor jedem Aufruf frage ich, außer du erlaubst ein Werkzeug ausdrücklich.')+tasten(knopf('Verwalten','fridayLive.mcp()')),mcpAn?mcpAn+' aktiv':'Keiner aktiv',!!mcpAn)

 const wissen='<h3>Gedächtnis</h3>'+tasten(knopf('Was Friday über dich weiß',S({type:'erinnerungen'})),knopf('Notizen',S({type:'notizen'})))
  +'<label>'+n_('Gespräche behalten','Damit sie weiß, worüber ihr gestern geredet habt. Sie liegen nur auf diesem Computer. Passende Auszüge gehen mit deiner Frage an die gewählte Cloud-KI.')+'<select onchange="fridayLive.gespraechTage(this.value)">'+[[0,'Nicht'],[30,'30 Tage'],[90,'90 Tage'],[365,'1 Jahr']].map(([v,t])=>'<option value='+v+(e.gespraeche_tage===v?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'+(e.gespraeche_tage?tasten(knopf('Frühere Gespräche',S({type:'gespraeche'}))):'')
  +'<h3>Eigene Dokumente</h3><div class=reihe>'+n_('Ordner',esc(e.wissen_ordner||'Noch keiner gewählt'))+knopf('Ordner wählen','fridayLive.ordner()')+(e.wissen_ordner?knopf('Entfernen','fridayLive.setze(\'wissen_ordner\',\'\')'):'')+'</div>'+dim('Markdown, Text und PDF. Fragst du danach, gehen nur die passenden Auszüge an die gewählte Cloud-KI.')
  +'<h3>Nachrichten</h3><label>'+n_('Quellen (RSS-Feeds)','Mit Komma trennen.')+'<input type=text data-k=feeds value="'+esc(e.feeds.join(', '))+'" onchange="fridayLive.setze(\'feeds\',this.value.split(\',\'))"></label>'
  +(Object.keys(s.programmnamen).length?'<h3>Gemerkte Namen und Sätze</h3>'+Object.entries(s.programmnamen).map(([a,z])=>'<div class=line><span>'+esc(a)+' = '+esc(z)+'</span><button title=Vergessen data-a="'+esc(a)+'">'+I('x')+'</button></div>').join(''):'')

 const hinweise='<h3>Friday meldet sich von selbst</h3>'+haken('ruhe_bei_vollbild','Im Spiel und bei Vollbild still bleiben')+zahl('kalender_vorlauf','Termine ansagen, Minuten vorher',120,5)+wahl('warnung_ab','Wetterwarnungen ansagen',[['minor','Alle, ab Stufe 1'],['moderate','Ab markantem Wetter, Stufe 2'],['severe','Nur Unwetter, ab Stufe 3'],['aus','Aus']])+haken('hinweis_download','Fertige Downloads melden')+haken('hinweis_speicher','Bei wenig Speicherplatz warnen')+zahl('hinweis_pause','Pause vorschlagen nach Minuten',240,5,'0 schaltet es aus.')
  +'<h3>Routinen</h3>'+dim('Mehrere Befehle auf einmal, per Stimme oder zu festen Zeiten.')+tasten(knopf('Routinen bearbeiten',S({type:'routinen'})))+haken('gewohnheiten','Gewohnheiten erkennen','Öffnest du oft dieselben Programme zusammen, schlage ich eine Routine vor. Gespeichert werden nur Programmname und Uhrzeit, nur auf diesem Computer.')+(e.gewohnheiten?tasten(knopf('Ansehen',S({type:'gewohnheiten'}))):'')

 ziel.innerHTML=seite('allgemein',allgemein)+seite('sprache',sprache)+seite('ki',ki)+seite('konten',konten)+seite('wissen',wissen)+seite('hinweise',hinweise)
 all('#live [data-a]').forEach(b=>b.onclick=()=>sende({type:'name_loeschen',name:b.dataset.a}))
 zeigeGehoert()
 const ziele=F.kontoAuf;if(ziele){offen.add(ziele);F.kontoAuf=null}
 ziel.querySelectorAll('details').forEach(d=>d.open=offen.has(d.dataset.d))
 for(const [id,w] of getippt){const x=document.getElementById(id);if(x&&w)x.value=w}
 $('#seiten').scrollTop=rolle
 if(ziele)ziel.querySelector('[data-d="'+ziele+'"]')?.scrollIntoView({block:'center'})
 if(marke){const x=document.getElementById(marke)||ziel.querySelector('[data-k="'+marke+'"]');x?.focus({preventScroll:true});if(strich)try{x?.setSelectionRange(...strich)}catch{}}
}
// Der ursprüngliche Text beschreibt die alte Windows-Erkennung
const controlsAlt=controls
controls=function(){const h=controlsAlt();return F.verbunden?h.replace('innerhalb von 7 Sekunden deinen Befehl','deinen Befehl, auch in einem Satz').replace('Lokale Windows-Spracherkennung.','Die Erkennung läuft vollständig auf diesem Computer.'):h}

tonZiel()
verbinde()
})()
