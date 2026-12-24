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
const kontext=()=>({stadt:cfg.city||'',termine:cfg.events.map(({txt,at})=>({txt,at})),aufgaben:cfg.tasks.map(({txt,done})=>({txt,done:!!done})),gpu:desk&&Number.isFinite(data?.values?.[1])?data.values[1]:null})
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
 switch(n.type){
 case 'status':
  F.status=n;const neu=!F.verbunden;F.verbunden=true;versuch=0;states.talk='Spricht'
  if(cfg.eleven&&!cfg.stimmeUebernommen&&voiceInfo?.saved){cfg.stimmeUebernommen=true;save();setze('stimme','elevenlabs')} // deine bisherige Einstellung gilt weiter
  if(!gegruesst){gegruesst=true;sende({type:'gruss',start:true,kontext:kontext()});if(n.fehlend.length)notify('Noch nicht installiert: '+n.fehlend.join(', '));}
  if(neu){desk?.infobereich?.(!!cfg.hintergrund);if(!cfg.willkommen)setTimeout(willkommen,9000)}
  if(neu&&cfg.wach)setTimeout(()=>{if(F.modus!=='wach')wakeToggle()},600)
  if($('#mcpliste')&&$('#panel').open)mcpPanel()
  zeichneEinstellungen();break
 case 'ui':if(n.karte!=null&&cfg.mode<2)pulse(n.karte);for(const u of n.ui)aktion(u,n);break
 case 'kalender':F.kalender=n.liste;lists();break
 case 'agenten':agenten(n);break
 case 'erinnerungen':erinnerungen(n.liste);break
 case 'routinen':routinen(n.liste);break
 case 'sprich':elevenSprich(n);break
 case 'medien':laeuft(n.titel);break
 case 'laden':F.laden=n.text;all('.ladestand').forEach(x=>x.textContent=n.text);break
 case 'oeffne':desk?.oeffne?desk.oeffne(n.url):window.open(n.url,'_blank','noopener');break
 case 'zustand':zustand(n.name,n.text);break
 case 'antwort':lauf=n.lauf;antwort(n);break
 case 'teil':if(n.lauf>=lauf){lauf=n.lauf;zeige(n.text)}break
 case 'sprechen_ende':lauf=Math.max(lauf,n.lauf);ton.ende={lauf:n.lauf,stimmung:n.stimmung};pruefeEnde();break
 case 'stopp':tonStopp();schliesseFrage();ruhe(0);break
 case 'gehoert':zeige('„'+n.text+'“');command(n.text);break
 case 'mikrofon':mikrofonModus(n);break
 case 'hinweis':notify(n.text);break
 case 'notizen':notizen(n.liste);break
 case 'protokoll':protokoll(n.liste);break
 case 'recherche':recherche(n);break
 case 'kontakte':kontakte(n.liste);break
 case 'telefon_code':telefonCode(n);break
 case 'google_skript':googleSkript(n.text);break
 case 'mcp':F.mcpStand[n.name]=n;if($('#mcpliste')&&$('#panel').open)mcpPanel();if(n.fehler)notify(n.fehler);break
 }
}

// Ein neues Fenster darf nicht vom ausklingenden Schließen des alten gleich wieder zugehen
const panelAlt=panel
panel=function(t,b){$('#panel').getAnimations().forEach(a=>{if(a.onfinish){a.onfinish=null;a.cancel()}});panelAlt(t,b)}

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
function zeige(t){$('#answer').textContent=t;if([2,3].includes(cfg.mode)&&!mini)notify(t)}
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
  ruheTimer=setTimeout(()=>{if(mood==='idle')$('#answer').textContent='Wie kann ich dir helfen?'},12000)},ms)
}
function antwort(n){
 clearTimeout(ruheTimer);clearScene();zeige(n.text)
 if(n.karte!=null&&cfg.mode<2)pulse(n.karte)
 if(!n.ui.some(u=>u.aktion==='bestaetigen'))schliesseFrage()
 for(const u of n.ui)aktion(u,n)
}
function aktion(u,n){
 if(u.aktion==='termin'){cfg.events.push({txt:u.txt,at:u.at});lists()}
 else if(u.aktion==='termin_weg'){const i=cfg.events.findIndex(o=>o.txt===u.txt&&o.at===u.at);if(i>=0){cfg.events.splice(i,1);lists()}}
 else if(u.aktion==='termin_aendern'){const o=cfg.events.find(o=>o.txt===u.txt&&o.at===u.alt);if(o){o.at=u.at;delete o.notified;delete o.gesagt;lists()}}
 else if(u.aktion==='kontakte')sende({type:'kontakte'})
 else if(u.aktion==='aufgabe'){cfg.tasks.push({txt:u.txt});lists()}
 else if(u.aktion==='ort')weatherForm()
 else if(u.aktion==='musik'){library=u.titel;index=0;loadSong()}
 else if(u.aktion==='medien')medien(u.taste)
 else if(u.aktion==='notizen')notizen(u.liste)
 else if(u.aktion==='erinnerungen')erinnerungen(u.liste)
 else if(u.aktion==='routinen')sende({type:'routinen'})
 else if(u.aktion==='routine')sende({type:'routine',id:u.id})
 else if(u.aktion==='ansicht')ansicht(u.text)
 else if(u.aktion==='quellen')quellenPanel(n)
 else if(u.aktion==='neu_laden')sende({type:'status'})
 else if(u.aktion==='bildschirmfoto')desk?.bildschirmfoto?.().then(d=>u.telefon?sende({type:'telefon_bild',datei:d||''}):reply(d?'Das Bildschirmfoto liegt in deinen Bildern im Ordner FRIDAY.':'Das Bildschirmfoto hat nicht geklappt.'))
 else if(u.aktion==='bestaetigen'){
  panel('Bestätigung','<p>'+esc(u.frage)+'</p><div class=states><button class=cta id=jaKnopf style="background:var(--a);color:#132535">Ja</button><button id=neinKnopf>Nein</button></div><small>Du kannst auch einfach antworten.</small>')
  F.frage=true;const waehle=x=>()=>{F.frage=false;$('#panel').close();command(x)};$('#jaKnopf').onclick=waehle('Ja');$('#neinKnopf').onclick=waehle('Nein')
 }
 else if(u.aktion==='ergebnis'){panel(u.titel,'<div class=bericht>'+markdown(u.text)+'</div>'+quellenListe(n.quellen||[]));verknuepfe(n.quellen||[])}
}
const ansicht=t=>t==='gute nacht'?feel('sleep'):t==='zentrale'?mode(0):t==='orbit'?mode(1):t==='avatar'?mode(2):t==='mini'?mode(3):t==='kino'?mode(4):theme(Math.max(0,names.findIndex(x=>x.toLowerCase()===t)))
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
const WOCHE=['Mo','Di','Mi','Do','Fr','Sa','So']
function routinen(liste){
 F.routinen=liste
 panel('Routinen','<p class=dim>Starten per Knopf oder Stimme, zum Beispiel „Starte den Gaming-Modus“.</p>'+liste.map(r=>'<div class=line><span style="white-space:normal">'+esc(r.name)+'<br><small>'+(r.zeit?r.zeit+' Uhr, '+(r.tage?[...r.tage].map(t=>WOCHE[t]).join(' '):'täglich')+' · ':'')+r.befehle.length+(r.befehle.length===1?' Schritt':' Schritte')+'</small></span><button data-r="'+r.id+'" data-t=start title=Starten>'+I('play')+'</button><button data-r="'+r.id+'" data-t=edit style="margin-left:0">Bearbeiten</button></div>').join('')+'<button class=cta id=neuR>Neue Routine</button>')
 all('#content [data-r]').forEach(b=>b.onclick=()=>{const r=F.routinen.find(x=>x.id===+b.dataset.r);if(b.dataset.t==='start'){$('#panel').close();sende({type:'routine',id:r.id,kontext:kontext()})}else routineEditor(r)})
 $('#neuR').onclick=()=>routineEditor({name:'',befehle:[''],zeit:'',tage:''})
}
const SCHRITTE=['Öffne Discord','Öffne Steam','Öffne Spotify','Öffne Outlook','Schließe Steam','Lautstärke auf 30','Stelle den Ton auf Kopfhörer','Schiebe Discord auf den zweiten Monitor','Wie wird das Wetter?','Was steht heute an?','Welche Aufgaben sind offen?','Lies die Nachrichten','Habe ich neue Mails?','Musik abspielen','Mini','Orbit','Zentrale','Kino','Timer auf 25 Minuten','Sag: Viel Spaß!']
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
 if(neu||n.zeigen||$('#panel').open&&$('#teamliste')){
  const zeichen={wartet:'○','läuft':'◐',fertig:'●',fehler:'✕',abgebrochen:'–'}
  const inhalt='<div id=teamliste><p>'+esc(n.auftrag||'Noch kein Auftrag.')+'</p>'+(n.schritte.map(s=>'<div class=line><b style="min-width:1.4em">'+zeichen[s.status]+'</b><span style="white-space:normal">'+esc(s.agent)+' · '+s.status+'<br><small>'+esc(s.auftrag.slice(0,220))+'</small></span></div>').join('')||(n.aktiv?'<p class=dim>Friday plant die Schritte …</p>':''))+(n.usd?'<small>Kosten bisher '+n.usd.toFixed(3).replace('.',',')+' $</small>':'')+(n.aktiv?'<p><button id=teamstopp>Auftrag abbrechen</button></p>':'')+'</div>'
  if($('#teamliste')&&$('#panel').open)$('#content').innerHTML=inhalt;else panel(n.wer||'Agenten-Team',inhalt)
  if($('#teamstopp'))$('#teamstopp').onclick=()=>command(n.wer?'Agent abbrechen':'Team abbrechen')
 }
}
// ------------------------------------------------------------ Recherche live
let rechercheZu=''
function recherche(n){
 const kurz=s=>{try{return new URL(s).hostname.replace(/^www\./,'')}catch{return s}}
 const letzte=n.schritte.at(-1)
 if(mood==='think')$('#state').textContent=!letzte?'Recherchiert':letzte.art==='suche'?'Sucht':letzte.art==='liest'?'Liest':'Schreibt'
 if(!n.aktiv){if($('#rechercheliste')&&$('#panel').open)$('#panel').close();rechercheZu=F.rechercheOffen='';return}
 if(rechercheZu===n.thema)return                    // von dir geschlossen: nicht wieder aufdrängen
 const neu=!$('#rechercheliste')||!$('#panel').open
 if(neu&&n.schritte.length&&F.rechercheOffen===n.thema){rechercheZu=n.thema;F.rechercheOffen='';return}
 const zeile=(s,i)=>{const an=i===n.schritte.length-1;return '<div class=line><b style="min-width:1.4em">'+(an?'◐':'●')+'</b><span style="white-space:normal">'+(s.art==='suche'?'Sucht nach „'+esc(s.text)+'“':s.art==='liest'?'Liest '+esc(kurz(s.text)):'Schreibt den Bericht'+(+s.text?' · '+s.text+' Wörter':''))+'</span></div>'}
 const inhalt='<div id=rechercheliste><p>'+esc(n.thema)+'</p>'+(n.schritte.map(zeile).join('')||'<p class=dim>Friday überlegt, wo sie suchen soll …</p>')+'<small>'+(n.suchen===1?'1 Suche':n.suchen+' Suchen')+(n.seiten?' · '+(n.seiten===1?'1 Seite':n.seiten+' Seiten'):'')+'</small><p><button id=recherchestopp>Abbrechen</button></p></div>'
 if(neu){panel('Recherche läuft',inhalt);F.rechercheOffen=n.thema}else $('#content').innerHTML=inhalt
 $('#recherchestopp').onclick=()=>{rechercheZu='';F.rechercheOffen='';$('#panel').close();sende({type:'stopp'})}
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
 const auf=i=>()=>{settings();setTimeout(()=>{const d=$('#live')?.querySelectorAll('details')[i];if(d){d.open=true;d.scrollIntoView({block:'start'})}},350)}
 if($('#w0'))$('#w0').onclick=()=>sende({type:'modelle'})
 $('#w1').onclick=()=>desk?.voice?voicePanel():auf(0)();$('#w2').onclick=auf(2);$('#w3').onclick=()=>$('#panel').close()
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
   sprachTon.spiele(t.bytes,{zeiten:t.zeiten,lautstaerke,pause:satzpause(text),beginn({dauer}){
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
  const {teile=[],lautstaerke=1}=await desk.voice('parts',n.saetze).catch(()=>({}))
  ton.wartend--
  if(ton.lauf!==l||!lautstaerke||!teile.length)return pruefeEnde() // stumm: keine Anfrage, keine Credits
  let vorher=Promise.resolve(true)
  for(const t of teile){
   const holt=vorher.then(async gut=>{if(!gut||ton.lauf!==l)return null;const r=await desk.voice('say',t,{nurCache:n.nur_cache});if(r.error){if(r.art!=='abbruch')notify(r.error);return null}return r})
   vorher=holt.then(x=>!!x,()=>false);reihe(l,holt,t,lautstaerke)
  }
 })
}
function pruefeEnde(){
 if(!ton.ende||ton.ende.lauf!==lauf||sprachTon.aktiv||ton.wartend)return
 const {stimmung,lauf:l}=ton.ende;ton.ende=null;F.spricht=false;leiserMusik(false)
 sende({type:'wiedergabe',an:false,lauf:l})
 if(stimmung==='fehler'){engage(false);feel('warn');ruhe(3200)}
 else if(stimmung==='frage')ruhe(1200)
 else{engage(false);feel('success');ruhe(1500)}
}
function tonStopp(){ton.ende=null;ton.lauf=-1;if(ton.wartend)desk?.voice?.('stop');sprachTon.stopp();if(F.spricht)leiserMusik(false);F.spricht=false}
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
function mikroAn(){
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
  k.port.onmessage=({data:[pcm,p]})=>{mikro.zeit=performance.now();mikro.spitze=Math.max(mikro.spitze,p);if(F.test)pruefeTest(p);F.pegel+=(p-F.pegel)*.45;if($('#pegel'))$('#pegel').style.width=Math.min(100,F.pegel*420)+'%';if(ws?.readyState===1&&F.modus!=='aus')ws.send(pcm)}
  ctx.createMediaStreamSource(strom).connect(k)
  strom.getAudioTracks()[0].onended=()=>setTimeout(()=>mikroNeu('Das Mikrofon wurde getrennt.'),1500)
  mikro.zeit=performance.now()
  Object.assign(mikro,{strom,ctx,knoten:k})
 })().catch(e=>{mikro.startet=null;notify(e.name==='NotAllowedError'?'Windows erlaubt den Mikrofonzugriff nicht. Einstellungen, Datenschutz, Mikrofon.':'Kein Mikrofon gefunden.');throw e})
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
function pruefeTest(p){
 F.testMax=Math.max((F.testMax||0)*.992,p);const e=$('#mikrourteil');if(!e||performance.now()-(F.testZeit||0)<400)return;F.testZeit=performance.now()
 e.textContent=performance.now()-F.testStart<1500?'Sprich jetzt …':F.testMax<STUMM?stummText():F.testMax<LEISE?'Ich höre fast nichts. '+(/quadcast/i.test(mikroName())?'Leuchtet dein QuadCast nicht, ist es stumm: oben antippen. Sonst dreh unten am Regler auf.':'Geh näher heran oder dreh die Empfindlichkeit am Mikrofon hoch.'):'Ich höre dich gut.'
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
const ANSICHT=/^(?:(?:zeige?|öffne|wechsle zu[rm]?|gehe? zu[rm]?)\s+)?(?:de[nr]\s+|die\s+|das\s+)?(?:(?:command center|kommandozentrale|zentrale)|(?:holographic )?orbit|(?:pure )?avatar|kino|cinematic|mini|floating(?: assistant)?|gaming)(?:-?\s?(?:modus|mode|ansicht))?$/
const TEST=/^(?:mimik(?: testen)?|warnung|erfolg|nachdenken|sprechen|zuhören|aufwachen|wach auf|(?:gute nacht|schlaf(?:e|en)?|schlafmodus)(?: friday)?)$/
doCommand=function(roh){
 if(!F.verbunden)return alt.doCommand(roh)
 const text=roh.trim(),q=text.toLowerCase().replace(/[.,!?]+/g,' ').replace(/^(?:hey|hallo|hi)\s+(?:friday|freitag|freidei)\s*/,'').replace(/\s+/g,' ').trim()
 if(!q){if(text)intro();return}
 if(/^(friday|hallo|hi|hey|demo)$/.test(q))return intro()
 if(/^(?:öffne )?(?:die )?(?:dashboard[- ]?)?einstellungen(?: öffnen)?$/.test(q))return settings()
 if(TEST.test(q)||ANSICHT.test(q)||names.some(x=>q.replace(/^(?:design|zeige|wechsle zu)\s+/,'')===x.toLowerCase()))return alt.doCommand(q)
 zustand('denken');sende({type:'befehl',text,kontext:kontext()})
}
reply=function(x){if(!F.verbunden)return alt.reply(x);zeige(x);sende({type:'sag',text:x})}
intro=function(){if(!F.verbunden)return alt.intro();if(mini)mode(0);sende({type:'gruss',kontext:kontext()});if(F.status.hoeren)mikroAn().catch(()=>{})}
wakeToggle=async function(){
 if(!F.verbunden)return alt.wakeToggle()
 if(F.modus==='wach')return wakeStop()
 try{await mikroAn()}catch{return}
 cfg.wach=true;save();sende({type:'mikrofon',modus:'wach'})
}
wakeStop=function(){if(!F.verbunden)return alt.wakeStop();cfg.wach=false;save();sende({type:'mikrofon',modus:'aus'});ruhe(0)}
mode=function(i,c=true){const w=wakeOn;if(F.verbunden)wakeOn=false;alt.mode(i,c);wakeOn=w} // Aktivierungswort bleibt im Mini-Modus an
on('#wakeBadge',()=>wakeStop())
const micAlt=$('#mic').onclick;$('#mic').onclick=e=>F.verbunden?(F.modus==='wach'&&!F.offen?sende({type:'mikrofon',modus:'einmal'}):sprechen()):micAlt(e)
desk?.kurztaste?.(x=>x==='notaus'?sende({type:'notaus'}):sprechen())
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
examples.splice(0,examples.length,'Hey Friday','Guten Morgen','Starte den Gaming-Modus','Routinen bearbeiten','Öffne Discord','Öffne Spotify','Mach den Computer etwas leiser','Lautstärke auf 30','Wie hoch ist meine CPU-Auslastung?','Wie wird das Wetter?','Was steht heute noch an?','Erinnere mich morgen um 15 Uhr an meinen Termin','Stelle einen Timer auf 20 Minuten','Wie lange noch?','Notizen erstellen','Notizen vorlesen','Setze Milch auf die Einkaufsliste','Wikipedia-Suche nach Python','Google nach 3D-Drucker','Wie viele Tage sind es noch bis Weihnachten?','Musik abspielen','Schiebe Discord auf meinen zweiten Monitor','Mit Messenger meine ich immer WhatsApp','Merke dir, dass ich Kaffee ohne Zucker trinke','Was weißt du über mich?','Recherchiere, was ein guter 3D-Drucker bis 700 Euro ist','Was läuft gerade?','Spiele Bohemian Rhapsody von Queen','Frag Gemini: Was ist ein Quasar?','Wechsle zu GPT','Codex, erkläre mir dieses Projekt','Lass das Team ein Konzept für eine Rezepte-App erstellen','Lies die Nachrichten','Habe ich neue Mails?','Schreibe eine WhatsApp-Nachricht an Lisa: ich komme später','Erinnere mich jeden Tag um 9 Uhr an die Tabletten','Stelle den Ton auf Kopfhörer','Mach einen Screenshot','Trage einen Termin morgen um 15 Uhr Zahnarzt ein','Verschiebe den Termin Zahnarzt auf Freitag','Gibt es Unwetterwarnungen?','Wie warm ist mein PC?','Was habe ich zuletzt heruntergeladen?','Ruf Lisa an','Zeig meine Kontakte','Schick mir die Einkaufsliste aufs Handy','Copilot, erkläre mir dieses Projekt','Welche MCP-Server sind verbunden?','Erstelle eine Sicherung','Erzähl mir einen Witz','Fahre meinen Computer in 30 Minuten herunter','Brich das Herunterfahren ab','Orbit','Kino','Zentrale','Gute Nacht','Pearl Infinity')
on('#help',()=>panel('Befehle','<p class=dim>Anklicken, tippen oder sprechen. Beim Sprechen genügt „Hey Friday“ davor, wenn das Aktivierungswort eingeschaltet ist.</p><br>'+examples.map((x,i)=>'<button class=glass style="margin:.25em" data-b='+i+'>'+esc(x)+'</button>').join('')+'<p class=dim>Unterbrechen: „Stopp“, Escape oder Strg+Umschalt+F12 für den Not-Aus. Sprechen ohne Aktivierungswort: Strg+Umschalt+Leertaste.</p>')||all('#content [data-b]').forEach(b=>b.onclick=()=>{$('#panel').close();command(examples[+b.dataset.b])}))

// ------------------------------------------------------------ Einstellungen im vorhandenen Fenster
settings=function(){alt.settings();$('#resolution').insertAdjacentHTML('afterend','<div id=live></div>');zeichneEinstellungen();if(F.verbunden)sende({type:'status'})}
function setze(k,v){sende({type:'einstellung',werte:{[k]:v}})}
F.setze=setze;F.sende=sende;F.empfange=empfange;F.willkommen=()=>{cfg.willkommen=false;willkommen()}
F.anhoeren=()=>{$('#panel').close();sende({type:'sag',text:'So klinge ich. Na, wie findest du mich?'})}
F.mikrotest=async()=>{F.test=!F.test;F.testMax=0;F.testStart=performance.now();if(F.test)try{await mikroAn()}catch{F.test=false}else if(F.modus==='aus')mikroAus();zeichneEinstellungen()}
F.wach=an=>{if(an!==(F.modus==='wach'))an?wakeToggle():wakeStop()}
F.mikrowahl=async(id,name)=>{cfg.mikro=id;cfg.mikroName=id?name:'';save();const m=F.modus,t=F.test;mikroAus();F.modus=m;if(m!=='aus'||t)await mikroAn().catch(()=>{});showWake(m==='wach')}
F.schluessel=(dienst,id)=>{const f=$(id),w=f.value.trim();sende({type:'schluessel',dienst,wert:w});f.value='';}
F.ordner=async(k='wissen_ordner')=>{const o=await desk?.ordner?.();if(o)setze(k,o)}
F.stimme=()=>desk?.voice?voicePanel():notify('ElevenLabs gibt es nur in der Desktop-App.')
F.update=async(op,w)=>{const r=await desk?.update?.(op,w);if(r?.error)notify(r.error);if(r)F.updateStand=r;zeichneEinstellungen()}
desk?.updateNeu?.(x=>{F.updateStand=x;if(x.zustand==='fertig')notify(x.text+' Installiert wird beim Beenden oder im Zahnrad.');zeichneEinstellungen()})
F.hintergrund=an=>{cfg.hintergrund=an;save();desk?.infobereich?.(an)}
F.verknuepfung=async()=>notify(await desk?.verknuepfung?.()?'Das Symbol liegt auf deinem Desktop.':'Das geht nur unter Windows.')
F.zeigeTeam=()=>agenten({...(F.team||{auftrag:'',schritte:[],aktiv:false}),zeigen:true})
$('#panel').addEventListener('close',()=>{if(F.test){F.test=false;if(F.modus==='aus')mikroAus()}})
function updates(){
 const u=F.updateStand;if(!u)return ''
 if(!u.installiert)return '<br><br><b>Updates</b><p class=dim>Version '+esc(u.version)+', gestartet aus dem Projektordner. Automatische Updates gibt es in der installierten Fassung.</p>'
 return '<br><br><b>Updates</b><p class=dim>Version '+esc(u.version)+(u.text?' · '+esc(u.text):'')+'</p>'+(u.eingebaut?'':'<label>Update-Quelle auf GitHub<input maxlength=140 placeholder="name/projekt" value="'+esc(u.quelle)+'" onchange="fridayLive.update(\'quelle\',this.value)"></label>')+'<label>Automatisch suchen und laden<input type=checkbox '+(u.auto?'checked':'')+' onchange="fridayLive.update(\'auto\',this.checked)"></label>'+(u.zustand==='fertig'?'<button class=cta onclick="fridayLive.update(\'installiere\')">Neu starten und aktualisieren</button>':'<button onclick="fridayLive.update(\'suche\')">Jetzt suchen</button>')
}
async function zeichneEinstellungen(){
 const ziel=$('#live');if(!ziel)return
 if(!F.verbunden){ziel.innerHTML='<p class=dim>'+esc(F.fehler||'Das Backend ist nicht verbunden. Es laufen nur die ursprünglichen Dashboard-Funktionen.')+'</p>';return}
 const offen=[...ziel.querySelectorAll('details')].map(d=>d.open)
 const s=F.status,e=s.einstellungen
 const alleGeraete=(await navigator.mediaDevices.enumerateDevices().catch(()=>[])).filter(d=>!['default','communications'].includes(d.deviceId)),geraete=alleGeraete.filter(d=>d.kind==='audioinput'),ausgaben=alleGeraete.filter(d=>d.kind==='audiooutput')
 const start=await desk?.autostart?.();F.updateStand||=await desk?.update?.('status')
 const wahl=(k,liste)=>'<select onchange="fridayLive.setze(\''+k+'\',this.value)">'+liste.map(([v,n])=>'<option value="'+esc(v)+'" '+(String(e[k])===String(v)?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select>'
 const haken=(k,n)=>'<label>'+n+'<input type=checkbox '+(e[k]?'checked':'')+' onchange="fridayLive.setze(\''+k+'\',this.checked)"></label>'
 const regler=(k,n,a,b,st)=>'<label>'+n+' <output>'+e[k]+'</output><input type=range min='+a+' max='+b+' step='+st+' value='+e[k]+' oninput="this.previousElementSibling.value=this.value" onchange="fridayLive.setze(\''+k+'\',+this.value)"></label>'
 if(!$('#live'))return
 const geheim=(dienst,name,mehr)=>'<label>'+name+(mehr?'':'<input id=k_'+dienst+' type=password autocomplete=off placeholder="'+(s.schluessel[dienst]?'gespeichert':'nicht hinterlegt')+'">')+'</label>'+(mehr?'<textarea id=k_'+dienst+' placeholder="'+esc(s.schluessel[dienst]?'gespeichert, neu eingeben zum Ersetzen':mehr)+'"></textarea>':'')+'<button onclick="fridayLive.schluessel(\''+dienst+'\',\'#k_'+dienst+'\')">Sicher speichern</button>'
 const zahl=(k,n,max,st)=>'<label>'+n+'<input type=number min=0 max='+max+' step='+st+' value='+e[k]+' style="width:7.5em" onchange="fridayLive.setze(\''+k+'\',+this.value)"></label>'
 const feld=(k,n,p)=>'<label>'+n+'<input maxlength=120 placeholder="'+p+'" value="'+esc(e[k])+'" onchange="fridayLive.setze(\''+k+'\',this.value.trim())"></label>'
 const geld=x=>x.toFixed(2).replace('.',',')+' $'
 const fehlt=s.fehlend.length?'<p class=dim>Noch nicht installiert: '+esc(s.fehlend.join(', '))+'. Einmaliger Download, rund 590 MB.</p><button onclick="fridayLive.sende({type:\'modelle\'})">'+(s.laedt?'Lädt …':'Jetzt laden')+'</button> <span class="dim ladestand">'+esc(F.laden||'')+'</span>':''
 const da=voiceInfo?.saved
 ziel.innerHTML='<details><summary>Stimme und Tonausgabe</summary><label>Ton kommt aus<select onchange="fridayLive.ausgabe(this.value,this.selectedOptions[0].text)"><option value="">Windows-Standard</option>'+ausgaben.map((d,i)=>'<option value="'+esc(d.deviceId)+'" '+(cfg.ausgabe===d.deviceId?'selected':'')+'>'+esc(d.label||'Ausgabe '+(i+1))+'</option>').join('')+'</select></label><button onclick="fridayLive.tonprobe()">Testton</button><p class=dim>Gilt für Fridays Stimme und die Musik in Friday. Andere Programme bleiben, wie sie sind.</p><label>Friday spricht mit'+wahl('stimme',[['elevenlabs','Lina (ElevenLabs), kostet Credits'],['lokal','Lokaler Stimme, kostenlos'],['windows','Windows-Stimme'],['aus','Keiner Stimme, nur Text']])+'</label>'
 +(e.stimme==='elevenlabs'&&!da?'<p class=dim>Es ist noch kein ElevenLabs-Schlüssel gespeichert.</p>':'')+'<button onclick="fridayLive.stimme()">ElevenLabs einstellen</button> <button onclick="fridayLive.anhoeren()">Anhören</button><p class=dim>Fällt die gewählte Stimme aus, bleibt Friday stumm und sagt dir warum. Eine andere Stimme springt nie von selbst ein.</p>'
 +(e.stimme==='lokal'?fehlt+'<label>Lokale Sprecherin'+wahl('sprecherin',[[0,'Lina am ähnlichsten'],[4,'Sanft'],[2,'Klar'],[3,'Bestimmt'],[1,'Lebhaft']])+'</label>'+regler('tempo','Sprechtempo lokal',.8,1.3,.01):'')+(['lokal','windows'].includes(e.stimme)?regler('lautstaerke','Lautstärke',0,1,.05):'')+'</details>'
 +'<details><summary>Mikrofon und Zuhören</summary>'+(s.hoeren?'':fehlt)
 +'<label>Auf „Hey Friday“ hören<input type=checkbox '+(F.modus==='wach'||cfg.wach?'checked':'')+' onchange="fridayLive.wach(this.checked)"></label><p class=dim>Aus heißt: Sie hört nur, wenn du auf das Mikrofon klickst oder Strg+Umschalt+Leertaste drückst.</p>'
 +'<label>Mikrofon<select onchange="fridayLive.mikrowahl(this.value,this.selectedOptions[0].text)"><option value="">Windows-Standard</option>'+geraete.map((d,i)=>'<option value="'+esc(d.deviceId)+'" '+(cfg.mikro===d.deviceId?'selected':'')+'>'+esc(d.label||'Mikrofon '+(i+1))+'</option>').join('')+'</select></label>'
 +'<label>Pegel<span class=meter style="width:48%"><i id=pegel style="width:0"></i></span></label><button onclick="fridayLive.mikrotest()">'+(F.test?'Test beenden':'Mikrofon testen')+'</button><p class=dim id=mikrourteil>'+(F.test?'Sprich jetzt …':'')+'</p>'
 +regler('empfindlichkeit','Schwelle gegen Geräusche',.2,.9,.05)+regler('folgefenster','Folgefragen, Sekunden',0,30,1)
 +'<label>Aktivierungswörter<input value="'+esc(e.wake_woerter.join(', '))+'" onchange="fridayLive.setze(\'wake_woerter\',this.value.split(\',\'))"></label><p class=dim>Alles wird auf diesem Computer erkannt. Aufnahmen werden nicht gespeichert.</p></details>'
 +'<details><summary>Gehirn und Kosten</summary><label>Betriebsart'+wahl('ki_modus',[['hybrid','Hybrid'],['offline','Offline'],['cloud','Cloud']])+'</label>'+'<label>Cloud-KI'+wahl('ki_anbieter',[['claude','Claude'],['gpt','GPT (OpenAI)'],['gemini','Gemini (Google)']])+'</label>'
 +(e.ki_anbieter==='claude'?geheim('anthropic','Claude-API-Schlüssel')+'<label>Modell'+wahl('claude_modell',[['claude-haiku-5-5','Haiku 5.5, sehr günstig'],['claude-sonnet-5-6','Sonnet 5.6, 20-mal teurer'],['claude-opus-5-6','Opus 5.6, 40-mal teurer']])+'</label>'
 :e.ki_anbieter==='gpt'?geheim('openai','OpenAI-API-Schlüssel')+'<label>Modell'+wahl('gpt_modell',[['gpt-6-luna','GPT-6 Luna, sehr günstig'],['gpt-6.1-terra','GPT-6.1 Terra, 10-mal teurer'],['gpt-6.2-sol','GPT-6.2 Sol, 20-mal teurer']])+'</label><p class=dim>Ein ChatGPT-Abo zählt hier nicht, die API hat eigenes Guthaben.</p>'
 :geheim('google','Gemini-API-Schlüssel')+'<label>Modell'+wahl('gemini_modell',[['gemini-3.5-flash-lite','3.5 Flash-Lite, günstig'],['gemini-3.8-flash','3.8 Flash'],['gemini-4-hydrogen','4 Hydrogen']])+'</label><p class=dim>Im kostenlosen Google-Kontingent darf Google deine Eingaben zur Verbesserung nutzen. Friday rechnet immer mit dem bezahlten Preis.</p>')
 +zahl('budget_usd','Höchstens $ im Monat',500,.5)+zahl('auftrag_usd','Höchstens $ je Team-Auftrag',20,.1)
 +'<p class=dim>Heute '+geld(s.kosten.heute)+' · Monat '+geld(s.kosten.monat)+' · '+s.kosten.anfragen+' Anfragen · '+s.kosten.suchen+' Websuchen</p>'
 +haken('ollama','Lokales Modell mit Ollama')+(s.gehirn.length?'<label>Lokales Modell'+wahl('ollama_modell',s.gehirn.map(m=>[m,m]))+'</label>':'<p class=dim>Ollama wurde nicht gefunden. Die Einrichtung steht in README.md.</p>')+'<button onclick="fridayLive.zeigeTeam()">Agenten-Team</button></details>'
 +'<details><summary>Gedächtnis und Wissen</summary><button onclick="fridayLive.sende({type:\'erinnerungen\'})">Was Friday über dich weiß</button> <button onclick="fridayLive.sende({type:\'notizen\'})">Notizen</button><label>Dokumente<span class=dim style="overflow-wrap:anywhere;max-width:60%">'+esc(e.wissen_ordner||'kein Ordner')+'</span></label><button onclick="fridayLive.ordner()">Ordner wählen</button>'+(e.wissen_ordner?' <button onclick="fridayLive.setze(\'wissen_ordner\',\'\')">Entfernen</button>':'')+'<p class=dim>Markdown, Text und PDF. Fragst du danach, gehen nur die passenden Auszüge an die gewählte Cloud-KI.</p>'
 +(Object.keys(s.programmnamen).length?'<b>Gemerkte Namen</b>'+Object.entries(s.programmnamen).map(([a,z])=>'<div class=line><span>'+esc(a)+' = '+esc(z)+'</span><button title=Vergessen data-a="'+esc(a)+'">'+I('x')+'</button></div>').join(''):'')+'</details>'
 +'<details><summary>Verbindungen</summary>'+geheim('kalender','Kalender, nur lesen','Geheime iCal-Adresse aus Google oder Outlook, eine je Zeile')+'<br><br><b>Spotify</b>'+(s.schluessel.spotify?'<p class=dim>Verbunden. Sag zum Beispiel „Spiele Bohemian Rhapsody von Queen“.</p><button onclick="fridayLive.schluessel(\'spotify\',\'#k_spotify\')">Trennen</button><input id=k_spotify hidden>':feld('spotify_client','Client-ID','32 Zeichen von developer.spotify.com')+'<p class=dim>Titel und Cover zeige ich auch ohne Anmeldung. Zum gezielten Abspielen brauchst du Premium und eine eigene Client-ID. Redirect-URI dort: http://127.0.0.1:43879/callback</p><button onclick="fridayLive.sende({type:\'spotify\'})">Mit Spotify verbinden</button>')+haken('medien_anzeige','Laufende Musik mit Cover zeigen')+'<br><br><b>Codex, Claude Code und Copilot</b><p class=dim>'+Object.entries({codex:'Codex',claude:'Claude Code',copilot:'Copilot'}).map(([k,n])=>n+': '+(s.agenten_da[k]?'gefunden':'nicht installiert')).join(' · ')+'</p><label>Projektordner<span class=dim style="overflow-wrap:anywhere;max-width:60%">'+esc(e.agent_ordner||'keiner')+'</span></label><button onclick="fridayLive.ordner(\'agent_ordner\')">Ordner wählen</button>'+haken('agent_schreiben','Darf Dateien im Projektordner ändern')+'<p class=dim>Ich frage vor jedem Auftrag nach. Vor Änderungen sichere ich den Ordner.</p><br>'+feld('mail_server','Mail-Server (IMAP)','imap.gmail.com')+feld('mail_name','Mail-Adresse','du@beispiel.de')+geheim('mail','App-Passwort')+'<p class=dim>Mails werden nur gelesen, nie verändert oder gesendet.</p><label>Nachrichten-Feeds<input value="'+esc(e.feeds.join(', '))+'" onchange="fridayLive.setze(\'feeds\',this.value.split(\',\'))"></label></details>'
 +'<details><summary>Kalender</summary><label>Neue Termine eintragen in'+wahl('kalender_ziel',[['friday','Nur Friday'],...(s.schluessel.google_kalender?[['google','Google Kalender, automatisch']]:[]),...(s.schluessel.outlook?[['outlook','Outlook, automatisch']]:[]),['google_link','Google, Formular öffnen'],['outlook_link','Outlook, Formular öffnen']])+'</label><p class=dim>Mit „Formular öffnen“ brauchst du keine Einrichtung und klickst im Browser nur noch auf Speichern. Automatisch geht nach einmaligem Verbinden.</p>'
 +'<b>Google Kalender</b><br>'+(s.schluessel.google_kalender?'<p class=dim>Verbunden.</p><button onclick="fridayLive.sende({type:\'kalenderziel\',op:\'google_trennen\'})">Trennen</button>':'<button onclick="fridayLive.sende({type:\'kalenderziel\',op:\'google_skript\'})">Google Kalender verbinden</button>')
 +'<br><br><b>Outlook</b><br>'+(s.schluessel.outlook?'<p class=dim>Verbunden.</p><button onclick="fridayLive.sende({type:\'kalenderziel\',op:\'outlook_trennen\'})">Trennen</button>':feld('outlook_client','Anwendungs-ID','aus entra.microsoft.com')+'<p class=dim>Die Schritte stehen in README.md. Umleitungs-URI dort: http://localhost</p><button onclick="fridayLive.sende({type:\'kalenderziel\',op:\'outlook\'})">Mit Outlook verbinden</button>')+'</details>'
 +'<details><summary>Smartphone und Anrufe</summary>'+(e.telefon_chat?'<p>Verbunden mit '+esc(e.telefon_name)+'.</p><label>Hinweise aufs Handy'+wahl('telefon_hinweise',[['abwesend','Wenn ich nicht am PC bin'],['immer','Immer'],['aus','Nie']])+'</label><button onclick="fridayLive.sende({type:\'telefon\',op:\'test\'})">Testnachricht</button> <button onclick="fridayLive.sende({type:\'telefon\',op:\'trennen\'})">Trennen</button>'
  :'<p class=dim>Kostenlos über Telegram: 1. In Telegram <b>@BotFather</b> öffnen und <b>/newbot</b> schicken. 2. Einen Namen wählen, der Benutzername muss auf „bot“ enden. 3. Den Schlüssel hier einfügen.</p>'+geheim('telegram','Bot-Schlüssel')+(s.schluessel.telegram?' <button class=cta onclick="fridayLive.sende({type:\'telefon\',op:\'koppeln\'})">Code anzeigen</button>':''))
 +'<p class=dim>Telegram kann Chats mit Bots lesen. Schick dort keine Passwörter.</p><button onclick="fridayLive.sende({type:\'kontakte\'})">Kontakte'+(s.kontakte?' ('+s.kontakte+')':'')+'</button><p class=dim>Anrufe laufen über die Telefon-App von Windows, meist „Smartphone-Link“. Auf den Hörer klickst du selbst.</p></details>'
 +'<details><summary>MCP-Server</summary><p class=dim>'+(e.mcp_server.length?e.mcp_server.map(x=>esc(x.name)+(x.an?'':' (aus)')).join(' · '):'Keiner eingetragen.')+'</p><button onclick="fridayLive.mcp()">Verwalten</button><p class=dim>Neue Werkzeuge für Claude, GPT und Gemini. Vor jedem Aufruf frage ich, außer du erlaubst ein Werkzeug ausdrücklich.</p></details>'
 +'<details><summary>Routinen und Hinweise</summary><button onclick="fridayLive.sende({type:\'routinen\'})">Routinen bearbeiten</button>'+haken('begruessung','Begrüßung beim Start')+haken('hinweis_speicher','Warnung bei wenig Speicherplatz')+'<label>Wetterwarnungen ansagen'+wahl('warnung_ab',[['minor','Alle, ab Stufe 1'],['moderate','Ab markantem Wetter, Stufe 2'],['severe','Nur Unwetter, ab Stufe 3'],['aus','Aus']])+'</label>'+haken('hinweis_download','Fertige Downloads melden')+zahl('hinweis_pause','Pause vorschlagen nach Minuten, 0 = aus',240,5)+zahl('kalender_vorlauf','Termine ansagen, Minuten vorher',120,5)+haken('ruhe_bei_vollbild','Im Spiel und bei Vollbild still bleiben')+'</details>'
 +'<details><summary>Allgemein</summary><label>Anrede<input maxlength=30 value="'+esc(e.anrede)+'" onchange="fridayLive.setze(\'anrede\',this.value)"></label>'
 +(start==null?'':'<label>Mit Windows starten<input type=checkbox '+(start?'checked':'')+' onchange="desk.autostart(this.checked)"></label>')+'<label>Beim Schließen im Infobereich weiterlaufen<input type=checkbox '+(cfg.hintergrund?'checked':'')+' onchange="fridayLive.hintergrund(this.checked)"></label><button onclick="fridayLive.verknuepfung()">Symbol auf den Desktop</button>'+updates()+'</details>'
 +'<details><summary>Sicherheit</summary><p class=dim>Herunterfahren, Neustart, Löschen und Wiederherstellen führt Friday nur nach deinem Ja aus.</p><div class=states><button onclick="fridayLive.sende({type:\'protokoll\'})">Protokoll</button><button onclick="command(\'Erstelle eine Sicherung\')">Sicherung erstellen</button><button onclick="command(\'Letzte Sicherung wiederherstellen\')">Wiederherstellen</button><button onclick="fridayLive.sende({type:\'notaus\'})">Not-Aus</button></div></details>'
 all('#live [data-a]').forEach(b=>b.onclick=()=>sende({type:'name_loeschen',name:b.dataset.a}))
 ziel.querySelectorAll('details').forEach((d,i)=>d.open=!!offen[i])
}
// Der ursprüngliche Text beschreibt die alte Windows-Erkennung
const controlsAlt=controls
controls=function(){const h=controlsAlt();return F.verbunden?h.replace('innerhalb von 7 Sekunden deinen Befehl','deinen Befehl, auch in einem Satz').replace('Lokale Windows-Spracherkennung.','Die Erkennung läuft vollständig auf diesem Computer.'):h}

tonZiel()
verbinde()
})()
