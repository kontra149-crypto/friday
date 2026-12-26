// Kacheln: Katalog, Inhalte, Hinzufügen und Entfernen in der Zentrale (cfg.mode 0). Dazu die Rechnung für die geneigte Lichtbahn, auf der „Mein Tag“ (tag.js) läuft.
// Läuft nach dem Hauptskript in index.html und vor friday-bridge.js.
Object.assign(icons,{"cloud-rain": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\"/><path d=\"M16 14v6\"/><path d=\"M8 14v6\"/><path d=\"M12 16v6\"/></svg>", "sun": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/></svg>", "cloud": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9\"/></svg>", "cloud-snow": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\"/><path d=\"M8 15h.01\"/><path d=\"M8 19h.01\"/><path d=\"M12 17h.01\"/><path d=\"M12 21h.01\"/><path d=\"M16 15h.01\"/><path d=\"M16 19h.01\"/></svg>", "cloud-lightning": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973\"/><path d=\"m13 12-3 5h4l-3 5\"/></svg>", "cloud-fog": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\"/><path d=\"M16 17H7\"/><path d=\"M17 21H9\"/></svg>", "shopping-basket": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m15 11-1 9\"/><path d=\"m19 11-4-7\"/><path d=\"M2 11h20\"/><path d=\"m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4\"/><path d=\"M4.5 15.5h15\"/><path d=\"m5 11 4-7\"/><path d=\"m9 11 1 9\"/></svg>", "sticky-note": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z\"/><path d=\"M15 3v5a1 1 0 0 0 1 1h5\"/></svg>", "timer": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\"/><line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\"/><circle cx=\"12\" cy=\"14\" r=\"8\"/></svg>", "newspaper": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15 18h-5\"/><path d=\"M18 14h-8\"/><path d=\"M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2\"/><rect width=\"8\" height=\"4\" x=\"10\" y=\"6\" rx=\"1\"/></svg>", "zap": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z\"/></svg>", "coins": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M13.744 17.736a6 6 0 1 1-7.48-7.48\"/><path d=\"M15 6h1v4\"/><path d=\"m6.134 14.768.866-.5 2 3.464\"/><circle cx=\"16\" cy=\"8\" r=\"6\"/></svg>", "hard-drive": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 16h.01\"/><path d=\"M2.212 11.577a2 2 0 0 0-.212.896V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5.527a2 2 0 0 0-.212-.896L18.55 5.11A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/><path d=\"M21.946 12.013H2.054\"/><path d=\"M6 16h.01\"/></svg>", "repeat": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m17 2 4 4-4 4\"/><path d=\"M3 11v-1a4 4 0 0 1 4-4h14\"/><path d=\"m7 22-4-4 4-4\"/><path d=\"M21 13v1a4 4 0 0 1-4 4H3\"/></svg>", "layout-grid": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/></svg>", "check": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20 6 9 17l-5-5\"/></svg>", "rotate-ccw": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/></svg>", "plus": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 12h14\"/><path d=\"M12 5v14\"/></svg>", "trash-2": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/></svg>", "chevron-left": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m15 18-6-6 6-6\" /></svg>", "chevron-right": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m9 18 6-6-6-6\" /></svg>"})

// ============================================================ Rechnen (ohne Seite prüfbar)
const kreis=(()=>{
 const TAU=Math.PI*2,VORN=Math.PI/2
 /** Kürzester Winkel, −π bis π */
 const kurz=x=>x-TAU*Math.round(x/TAU)
 /** Bahn für eine Fläche: vorn unter Fridays Kinn, hinten hinter ihrem Kopf. */
 function mass(b,h,kachel){
  const vorn=.685*h,hinten=.305*h,p=1/(1-.16),q=1/(1+.16),ry=(vorn-hinten)/(p+q),rx=Math.max(240,Math.min(b/2-kachel*.42-22,h*.86))
  return {cx:b/2,cy:vorn-ry*p,rx,ry}
 }
 /** Punkt auf der Bahn. d: 1 ganz vorn, −1 ganz hinten. f: Abstand zur Hauptbahn */
 function punkt(m,u,f=1){const d=Math.sin(u),p=1/(1-.16*d);return {x:m.cx+m.rx*f*Math.cos(u)*p,y:m.cy+m.ry*f*d*p,d}}
 const weich=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 /** Sehr weicher Anlauf und Auslauf */
 const sanft=x=>{x=Math.max(0,Math.min(1,x));return x*x*x*(x*(x*6-15)+10)}
 /** Kritisch gedämpfte Feder: kommt ohne Überschwingen an, unabhängig von der Bildrate */
 function feder(x,v,ziel,k,dt){const a=x-ziel,e=Math.exp(-k*dt),t=(v+k*a)*dt;return [ziel+(a+t)*e,(v-k*t)*e]}
 return {TAU,VORN,kurz,mass,punkt,weich,sanft,feder}
})()

// ============================================================ Katalog
const KACHELN=[
 [0,'Wetter & Zeit','cloud-sun','Uhr, Datum und Wetter'],[6,'Vorhersage','cloud-rain','Wetter der nächsten Tage'],
 [1,'Kalender','calendar-days','Nächste Termine'],[2,'Aufgaben','list-checks','Zum Abhaken'],[7,'Einkaufsliste','shopping-basket','Was noch fehlt'],
 [8,'Notizen','sticky-note','Schnell etwas merken'],[9,'Timer','timer','Läuft sichtbar herunter'],
 [3,'System','activity','Auslastung und Temperaturen'],[14,'Laufwerke','hard-drive','Freier Speicherplatz'],
 [4,'Musik','music-2','Wiedergabe steuern'],[5,'Favoriten','star','Spotify, Discord, YouTube, Mail'],[15,'Schnellbefehle','zap','Deine Befehle auf Knopfdruck'],
 [12,'Routinen','repeat','Mehrere Befehle auf einmal'],[10,'Nachrichten','newspaper','Aktuelle Schlagzeilen'],[11,'E-Mail','mail','Ungelesene Mails'],[13,'KI-Kosten','coins','Heute und in diesem Monat']
]
const kachelName=i=>KACHELN.find(k=>k[0]===i)?.[1]
const kachelStandard=()=>({l:[0,1,2],r:[3,4,5]})
/** Gespeichertes prüfen: nur bekannte Kacheln, jede höchstens einmal. Bis 0.4.9 hatten Zentrale und Orbit getrennte Listen: Eigene Kacheln aus beiden bleiben erhalten. */
function kachelPruefe(k){
 const s=kachelStandard(),da=new Set(),rein=l=>(Array.isArray(l)?l:[]).filter(i=>kachelName(i)&&!da.has(i)&&da.add(i));if(!k||typeof k!=='object')return s
 const z=k.zentrale&&typeof k.zentrale==='object'?k.zentrale:Array.isArray(k.l)||Array.isArray(k.r)?k:s,neu={l:rein(z.l),r:rein(z.r)}
 if(Array.isArray(k.orbit)){
  const o=k.orbit.filter(kachelName);if(JSON.stringify(neu)===JSON.stringify(s))for(const c of ['l','r'])neu[c]=neu[c].filter(i=>o.includes(i)||!da.delete(i)) // nur der Orbit war angepasst
  for(const i of o)if(i>5&&!da.has(i)){da.add(i);neu[neu.l.length<=neu.r.length?'l':'r'].push(i)}
 }
 return neu
}
if(cfg.kstand2&&cfg.kstand3===undefined)cfg.kstand3=1 // alte feste Plätze sind längst einsortiert
cfg.kacheln=kachelPruefe(cfg.kacheln);if(!cfg.kstand2){cfg.kstand2=1;delete cfg.kseite} // 0.9.6: Seiten aus alten festen Plätzen gelten nicht mehr
cfg.schnell=Array.isArray(cfg.schnell)?cfg.schnell.filter(x=>typeof x==='string').slice(0,8):['Guten Morgen','Was steht heute an?','Lautstärke auf 30']
delete cfg.anordnung // bis 0.4.11 kreisten dieselben Kacheln wahlweise im Orbit
const FL=()=>window.fridayLive?.verbunden?window.fridayLive:null
const kachelListe=()=>[...cfg.kacheln.l,...cfg.kacheln.r]
const kachelEl=i=>$('#w'+i),kachelNr=a=>+a.id.slice(1)

// ============================================================ Inhalte der neuen Kacheln
for(const [i,n,s] of KACHELN)if(i>5){
 widgets[i]=n
 const knopf={6:'arrow-up-right',7:'',8:'arrow-up-right',9:'',10:'rotate-ccw',11:'rotate-ccw',12:'plus',13:'arrow-up-right',14:'arrow-up-right',15:'plus'}[i],titel={6:'Ort ändern',8:'Alle Notizen',10:'Neu laden',11:'Neu laden',12:'Routinen bearbeiten',13:'Einstellungen',14:'Systemstatus',15:'Befehl hinzufügen'}[i]
 $('#right').insertAdjacentHTML('beforeend','<article id=w'+i+'><h3>'+I(s)+esc(n)+(knopf?button(knopf,titel,'openCard('+i+')'):'')+'</h3><div class=kinhalt></div></article>')
 griffe($('#w'+i));glanz($('#w'+i))
}
all('#stage article').forEach(a=>a.insertAdjacentHTML('beforeend','<button type=button class=kweg title="Kachel entfernen" aria-label="'+esc(widgets[kachelNr(a)])+' entfernen">'+I('x')+'</button>'))
const inhalt=i=>$('#w'+i+' .kinhalt'),zeile=(links,rechts='')=>'<div class=line>'+links+rechts+'</div>',leer=t=>'<small class=kleer>'+t+'</small>'
const eingabe=(i,text)=>'<form class=kein data-k='+i+'><input maxlength=200 autocomplete=off placeholder="'+text+'" aria-label="'+text+'"><button title=Hinzufügen aria-label=Hinzufügen>'+I('plus')+'</button></form>'
/** Halb Getipptes übersteht das Neuzeichnen */
function setze(i,html){
 const z=inhalt(i);if(!z||z.dataset.h===html)return
 const e=z.querySelector('.kein input'),w=e?.value,f=e&&document.activeElement===e;z.dataset.h=html;z.innerHTML=html
 const n=z.querySelector('.kein input');if(n&&w)n.value=w;if(n&&f)n.focus({preventScroll:true})
}
const kDaten={},OHNE='Gibt es im installierten Friday.'
const WETTER=c=>c===0?['sun','Klar']:c<3?['cloud-sun','Heiter']:c===3?['cloud','Bewölkt']:c<50?['cloud-fog','Nebel']:c<70||c>=80&&c<83?['cloud-rain','Regen']:c<80||c<87?['cloud-snow','Schnee']:['cloud-lightning','Gewitter']
const rest=s=>{s=Math.max(0,Math.ceil(s));const h=s/3600|0,m=s%3600/60|0;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0')}
const ZEICHNE={
 6(){const v=kDaten.vorhersage;setze(6,!cfg.city?'<button style="padding:0" onclick="weatherForm()">'+I('map-pin')+' Ort festlegen</button>':!v?leer('Wird geladen …'):v.fehler?leer('Gerade nicht erreichbar.'):v.tage.map(t=>'<div class="line ktag"><b>'+t.tag+'</b><span title="'+t.text+'">'+I(t.bild)+'</span><small>'+(t.regen>=10?t.regen+' %':'')+'</small><span class=kgrad>'+t.hoch+'° <i>'+t.tief+'°</i></span></div>').join(''))},
 7(){const l=cfg.tasks.map((t,i)=>[t,i]).filter(([t])=>/^einkauf:\s*/i.test(t.txt));setze(7,(l.slice(0,6).map(([t,i])=>zeile('<label class=khaken><input type=checkbox '+(t.done?'checked':'')+' onchange="cfg.tasks['+i+'].done=this.checked;lists()"><span>'+esc(t.txt.replace(/^einkauf:\s*/i,''))+'</span></label>',button('x','Entfernen',"del('tasks',"+i+")"))).join('')||leer('Die Liste ist leer.'))+eingabe(7,'Milch, Brot …'))},
 8(){const l=kDaten.notizen;setze(8,!FL()?leer(OHNE):(l?.length?l.slice(0,4).map(n=>zeile('<span title="'+esc(n.text)+'">'+esc(n.text)+'</span>',button('x','Löschen','kachelTu(\'notizen\',{weg:'+(+n.id)+'})'))).join(''):leer(l?'Noch keine Notizen.':'Wird geladen …'))+eingabe(8,'Neue Notiz'))},
 9(){const l=kDaten.timer||[];setze(9,!FL()?leer(OHNE):l.slice(0,4).map(t=>zeile('<b class=kuhr data-ende='+(+t.faellig)+'>'+rest(t.faellig-Date.now()/1000)+'</b><span>'+esc(t.name)+'</span>',button('x','Timer löschen','kachelTu(\'timer\',{weg:'+(+t.id)+'})'))).join('')+'<div class=kreihe>'+[5,10,25].map(m=>'<button onclick="kachelTu(\'timer\',{neu:'+m+'})">'+m+' min</button>').join('')+'</div>')},
 10(){const l=kDaten.nachrichten;setze(10,!FL()?leer(OHNE):!l?leer('Wird geladen …'):l.fehler?leer(esc(l.fehler)):l.slice(0,4).map((n,i)=>'<button class=kmeldung title="'+esc(n.titel)+'" onclick="kachelLink('+i+')">'+esc(n.titel)+'</button>').join('')||leer('Keine Schlagzeilen.'))},
 11(){const m=kDaten.mail;setze(11,!FL()?leer(OHNE):!m?leer('Wird geladen …'):m.fehlt?'<button style="padding:0" onclick="event.stopPropagation();settings(\'konten\',\'mail\')">'+I('mail')+' Postfach verbinden</button>':m.fehler?leer(esc(m.fehler)):'<div class=kzahl><b>'+(+m.anzahl)+'</b> ungelesen</div>'+m.liste.map(x=>'<div class="line kmail"><span title="'+esc(x.betreff)+'"><b>'+esc(x.von)+'</b> '+esc(x.betreff)+'</span></div>').join(''))},
 12(){const l=kDaten.routinen;setze(12,!FL()?leer(OHNE):!l?leer('Wird geladen …'):l.length?'<div class=kreihe>'+l.slice(0,6).map(r=>'<button onclick="fridayLive.sende({type:\'routine\',id:'+(+r.id)+'})" title="Routine starten">'+I('play')+esc(r.name)+'</button>').join('')+'</div>':leer('Noch keine Routine angelegt.'))},
 13(){const s=FL()?.status,k=s?.kosten,b=s?.einstellungen?.budget_usd,g=x=>(+x).toFixed(2).replace('.',',')+' $';setze(13,!k?leer(OHNE):'<div class=kzahl><b>'+g(k.monat)+'</b> im Monat</div>'+(b>0?'<div class=meter><i style="width:'+Math.min(100,100*k.monat/b)+'%"></i></div>':'')+'<div class=spread><small>Heute '+g(k.heute)+'</small><small>'+(b>0?'Grenze '+g(b):'Keine Grenze')+'</small></div>')},
 14(){const l=kDaten.laufwerke;setze(14,!FL()?leer(OHNE):!l?leer('Wird geladen …'):l.slice(0,4).map(p=>'<div class=klauf><span>'+esc(p.name)+'</span><small>'+(+p.frei)+' GB frei</small><div class=meter><i style="width:'+(+p.voll)+'%"></i></div></div>').join('')||leer('Kein Laufwerk gefunden.'))},
 15(){setze(15,cfg.schnell.length?'<div class=kreihe>'+cfg.schnell.map((x,i)=>'<button onclick="window.command(cfg.schnell['+i+'])">'+esc(x)+'</button>').join('')+'</div>':leer('Leg oben mit dem Plus einen Befehl an.'))}
}
function kachelTu(was,mehr){FL()?.sende({type:'kachel',was,...mehr})}
function kachelLink(i){const u=kDaten.nachrichten?.[i]?.url;if(!/^https:\/\//.test(u||''))return;if(desk?.oeffne)desk.oeffne(u);else window.open(u,'_blank','noopener')}
const TAKT={8:['notizen',300],9:['timer',30],10:['nachrichten',900],11:['mail',300],12:['routinen',300],14:['laufwerke',60]},zuletzt={}
/** Nur sichtbare Kacheln holen Daten, jede in ihrem eigenen Abstand */
function kachelFrisch(sofort){
 const l=cfg.mode===0?kachelListe():[];if(mini||document.hidden)return
 for(const i of l){const t=TAKT[i];if(t&&FL()&&(sofort===true||sofort===t[0]||!(performance.now()-zuletzt[i]<t[1]*1000))){zuletzt[i]=performance.now();kachelTu(t[0])}
  if(i===6&&(sofort===true||sofort==='wetter'||!(performance.now()-zuletzt[6]<1800000))){zuletzt[6]=performance.now();vorhersage()}
  ZEICHNE[i]?.()}
}
async function vorhersage(){
 const ort=cfg.city;if(!ort){kDaten.vorhersage=null;return ZEICHNE[6]()}
 try{
  const g=await(await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&name='+encodeURIComponent(ort))).json(),p=g.results[0]
  const w=(await(await fetch('https://api.open-meteo.com/v1/forecast?latitude='+p.latitude+'&longitude='+p.longitude+'&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5')).json()).daily
  kDaten.vorhersage={tage:w.time.slice(0,4).map((d,i)=>{const [bild,text]=WETTER(w.weather_code[i]);return {tag:i?new Date(d+'T12:00').toLocaleDateString('de-DE',{weekday:'short'}):'Heute',bild,text,hoch:Math.round(w.temperature_2m_max[i]),tief:Math.round(w.temperature_2m_min[i]),regen:w.precipitation_probability_max[i]||0}})}
 }catch{kDaten.vorhersage={fehler:true};zuletzt[6]=performance.now()-1740000}
 ZEICHNE[6]()
}
window.addEventListener('friday-nachricht',({detail:n})=>{
 if(n.type==='kachel'){kDaten[n.was]=n.daten;const i=Object.keys(TAKT).find(k=>TAKT[k][0]===n.was);if(i&&kachelListe().includes(+i))ZEICHNE[i]();return}
 if(n.type==='status'){if(!kDaten.da){kDaten.da=true;kachelFrisch(true)}else if(kachelListe().includes(13))ZEICHNE[13]()}
 if(n.type==='antwort'||n.type==='routinen'||n.type==='notizen')setTimeout(()=>{for(const w of ['notizen','timer','routinen'])kachelFrisch(w)},400) // per Stimme geändert
})
setInterval(kachelFrisch,5000)
// Lesen und Schreiben der Laufwerke, nur solange man es auch sieht
setInterval(()=>{if(cfg.mode===0&&!mini&&!document.hidden&&kachelListe().includes(14)&&!kachelEl(14).hidden&&window.leben&&!leben.ruhig()&&leben.E(14).an&&leben.E(14).daten)kachelTu('platten')},2000)
setInterval(()=>{if(cfg.mode===0)all('#w9:not([hidden]) .kuhr').forEach(e=>{const s=e.dataset.ende-Date.now()/1000;e.textContent=rest(s);if(s<-1)kachelFrisch('timer')})},1000)
st.addEventListener('submit',e=>{
 const f=e.target.closest('.kein');if(!f)return;e.preventDefault();const x=f.querySelector('input'),w=x.value.trim();if(!w)return;x.value=''
 if(+f.dataset.k===7){for(const t of w.split(/\s*,\s*/).filter(Boolean).slice(0,20))cfg.tasks.push({txt:'Einkauf: '+t});lists()}else kachelTu('notizen',{neu:w})
})
const listenRoh=lists;lists=function(){listenRoh();if(kachelListe().includes(7))ZEICHNE[7]()}
const karteRoh=openCard;openCard=function(i){
 if(i<6)return karteRoh(i)
 ;({6:()=>weatherForm(),8:()=>FL()?.sende({type:'notizen'}),10:()=>kachelFrisch('nachrichten'),11:()=>kachelFrisch('mail'),12:()=>FL()?.sende({type:'routinen'}),13:()=>settings('ki'),14:()=>systemInfo(),15:()=>schnellFenster()})[i]?.()
}
const wetterRoh=weather;weather=async function(){kachelFrisch('wetter');return wetterRoh()}
function schnellFenster(){
 panel('Schnellbefehle','<p class=dim>Alles, was du Friday auch sagen kannst. Höchstens acht.</p><div id=schnellListe>'+cfg.schnell.map((x,i)=>zeile('<span>'+esc(x)+'</span>',button('x','Entfernen','cfg.schnell.splice('+i+',1);save();ZEICHNE[15]();schnellFenster()'))).join('')+'</div>'+(cfg.schnell.length<8?'<form id=schnellNeu><input required maxlength=120 autocomplete=off placeholder="Zum Beispiel: Öffne Discord"><button class=cta>Hinzufügen</button></form>':''))
 const f=$('#schnellNeu');if(f)f.onsubmit=e=>{e.preventDefault();const w=f.querySelector('input').value.trim();if(w)cfg.schnell.push(w);save();ZEICHNE[15]();schnellFenster()}
}

// ============================================================ Anordnen, Gleiten
const sichtbare=()=>all('#stage article').filter(a=>!a.hidden)
const merke=()=>new Map(cfg.mode===0&&innerWidth>900?sichtbare().map(a=>[a,a.getBoundingClientRect()]).filter(x=>x[1].width):[])
function ordne(){
 const z=cfg.kacheln,liste=new Set(kachelListe())
 for(const [s,l] of [['#left',z.l],['#right',z.r]]){const ziel=$(s);let nach=null;for(const i of l){const a=kachelEl(i);if(a.parentNode!==ziel||a.previousElementSibling!==nach)nach?nach.after(a):ziel.prepend(a);nach=a}}
 all('#stage article').forEach(a=>{const h=!liste.has(kachelNr(a));if(a.hidden!==h)a.hidden=h})
}
// ---- Seiten: Es stehen nie mehr Kacheln da, als in Ruhe passen. Der Rest liegt auf weiteren Seiten.
/** Verteilt Höhen der Reihe nach auf Seiten, jede höchstens platz hoch. ab(i): früheste Seite für diese Kachel */
function kachelSeiten(hoehen,platz,abstand,ab=()=>0){const s=[];let summe=0;for(const [i,h] of hoehen){while(s.length<=ab(i)){s.push([]);summe=-abstand}if(s.at(-1).length&&summe+abstand+h>platz){s.push([]);summe=-abstand}s.at(-1).push(i);summe+=abstand+h}return s}
/** Läuft eine Spalte über, ziehen Kacheln in die andere um, so wenige wie nötig. l und r: [[Nummer, Höhe], …]. fest: gerade selbst abgelegt, bleibt stehen */
function ausgleichen(l,r,pl,pr,abstand,fest=null){
 const summe=x=>x.reduce((a,b)=>a+b[1]+abstand,-abstand),zuviel=(a,b)=>Math.max(0,summe(a)-pl)+Math.max(0,summe(b)-pr);let jetzt=[l,r],k=zuviel(l,r)
 for(let n=0;k>0&&n<l.length+r.length;n++){
  let gut=null;const pruefe=(a,b)=>{const z=zuviel(a,b);if(z<(gut?.z??k)-4)gut={z,a,b}},[a,b]=jetzt
  for(const x of a)if(x[0]!==fest)pruefe(a.filter(y=>y!==x),[...b,x])
  for(const x of b)if(x[0]!==fest)pruefe([...a,x],b.filter(y=>y!==x))
  if(!gut||gut.z>0)for(const x of a)for(const y of b)if(x[0]!==fest&&y[0]!==fest)pruefe(a.map(q=>q===x?y:q),b.map(q=>q===y?x:q)) // zwei Kacheln tauschen
  if(!gut)break;jetzt=[gut.a,gut.b];k=gut.z
 }
 return {l:jetzt[0].map(x=>x[0]),r:jetzt[1].map(x=>x[0]),rest:k}
}
/** Wohin mit einer neuen Kachel? Auf die früheste Seite, auf der sie in einer Spalte noch passt. Passen beide, dorthin, wo mehr frei ist. nach: hinter dieser Kachel */
function freieStelle(spalten,h,abstand){
 const wahl=[];for(const {c,platz,hoehen} of spalten){
  const map=new Map(hoehen),s=kachelSeiten(hoehen,platz,abstand,typeof abSeite==='function'?abSeite:undefined);let letzte=null
  s.forEach((l,j)=>{const frei=platz-l.reduce((x,i)=>x+map.get(i)+abstand,-abstand);letzte=l.at(-1);if(frei>=h+abstand)wahl.push({c,nach:letzte,seite:j,frei})})
  wahl.push({c,nach:letzte,seite:s.length,frei:platz})}
 return wahl.sort((a,b)=>a.seite-b.seite||b.frei-a.frei)[0]
}
let kSeite=0,kSeiten=[],kZiel=null,kStand='';const kHoehe=new Map()
const kFrei=a=>a.style.position==='fixed',abSeite=i=>cfg.kseite?.[i]||0
/** Wo eine Kachel wirklich steht, auch während sie gerade gleitet */
const ortVon=a=>{let x=0,y=0,e=a;while(e){x+=e.offsetLeft;y+=e.offsetTop;e=e.offsetParent}return {i:kachelNr(a),x,y,w:a.offsetWidth,h:a.offsetHeight}}
/** Gehört dieses Rechteck in eine Spalte? 'l', 'r' oder null für die freie Mitte */
function spalteVon(r){for(const [s,c] of [['#left','l'],['#right','r']]){const q=ortVon($(s));if(Math.min(r.x+r.w,q.x+q.w)-Math.max(r.x,q.x)>=.3*Math.min(r.w,q.w))return c}return null}
/** In den Spalten gibt es keine festen Plätze, nur Reihenfolge und Seite. Alte feste Plätze werden dorthin einsortiert, wo die Kachel stand. */
function spaltenOrdnen(){
 if(innerWidth<=900||mini||drag||cfg.kstand3)return false
 cfg.kstand3=1 // nur einmal, sonst rutscht eine Kachel aus der Mitte bei kleinerem Fenster für immer in eine Spalte
 const um=[];for(const i of kachelListe()){const p=cfg.layout['0-'+i];if(!p)continue;const r={i,x:Math.min(innerWidth-p.w,p.x*innerWidth),y:p.y*innerHeight,w:p.w,h:p.h},c=spalteVon(r);if(c)um.push({...r,c,s:p.s||0})}
 if(!um.length)return false
 const ys=new Map();for(const a of all('#stage article')){const i=kachelNr(a);if(kachelListe().includes(i)&&!um.some(u=>u.i===i)){const o=a.hidden?null:ortVon(a);ys.set(i,o?o.y+o.h/2:1e5)}}
 for(const u of um){ys.set(u.i,u.y+u.h/2);cfg.kacheln.l=cfg.kacheln.l.filter(x=>x!==u.i);cfg.kacheln.r=cfg.kacheln.r.filter(x=>x!==u.i)}
 for(const u of um.sort((a,b)=>a.s-b.s||a.y-b.y)){const l=cfg.kacheln[u.c],k=u.s?-1:l.findIndex(i=>ys.get(i)>ys.get(u.i));l.splice(k<0?l.length:k,0,u.i);if(u.s)(cfg.kseite??={})[u.i]=u.s;delete cfg.layout['0-'+u.i];einreihen(u.i)}
 save();ordne();return true
}
$('#stage').insertAdjacentHTML('beforeend','<div id=kseiten hidden data-fest role=group aria-label="Seiten der Kacheln"><button type=button title="Vorige Kacheln" aria-label="Vorige Kacheln" data-s=-1>'+I('chevron-left')+'</button><span></span><button type=button title="Weitere Kacheln" aria-label="Weitere Kacheln" data-s=1>'+I('chevron-right')+'</button><small></small></div>')
$('#kseiten').onclick=e=>{const b=e.target.closest('button');if(b)blaettere(b.dataset.s?kSeite+ +b.dataset.s:+b.dataset.p)}
/** Zeigt genau die Kacheln der aktuellen Seite */
function seiteZeigen(){
 const n=Math.max(1,kSeiten.length);kSeite=Math.max(0,Math.min(n-1,kSeite));const da=kSeiten[kSeite];for(const i of kachelListe()){const a=kachelEl(i),weg=!!da&&!da.includes(i);if(a.hidden!==weg)a.hidden=weg}
 const e=$('#kseiten');e.hidden=n<2||cfg.mode!==0||mini;if(n<2)return;const p=e.querySelector('span');if(p.childElementCount!==n)p.innerHTML=Array.from({length:n},(_,j)=>'<button type=button data-p='+j+' title="Seite '+(j+1)+'" aria-label="Seite '+(j+1)+'"><i></i></button>').join('')
 ;[...p.children].forEach((x,j)=>j===kSeite?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current'));e.querySelector('[data-s="-1"]').disabled=!kSeite;e.querySelector('[data-s="1"]').disabled=kSeite===n-1;e.querySelector('small').textContent='Seite '+(kSeite+1)+' von '+n
}
/** Liegen zwei Rechtecke sichtbar übereinander? */
const ueberlappt=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>12&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>12
/** Feste Plätze aufgeben: Die Kacheln kehren in die Spalten und Seiten zurück. Die alten Plätze bleiben gemerkt. */
function kachelLoesen(){const alt={};for(const k of Object.keys(cfg.layout))if(k.startsWith('0-')){alt[k]=cfg.layout[k];delete cfg.layout[k]}if(cfg.khoehe||cfg.kseite){delete cfg.khoehe;delete cfg.kseite;kStand=''}if(!Object.keys(alt).length)return false;cfg.layoutAlt=alt;kStand='';save();return true}
/** Ein fester Platz gilt nur, solange die Kachel dort nichts verdeckt. Sonst reiht sie sich ein, ihr Platz bleibt gespeichert. */
const kLos=new Set(),einreihen=i=>{for(const x of ['position','left','top','width','height','min-height','max-height','max-width'])kachelEl(i).style.removeProperty(x)}
const stoerer=()=>{const l=sichtbare().map(ortVon);return l.find(a=>kFrei(kachelEl(a.i))&&l.some(b=>b!==a&&ueberlappt(a,b)))?.i}
function kachelAufraeumen(zurueck){
 const alt=merke();if(zurueck){const da=cfg.layoutAlt||{};for(const k of Object.keys(da))cfg.layout[k]={...da[k],s:da[k].s||0};delete cfg.layoutAlt;cfg.kstand3=0;kStand='';save()}else if(!kachelLoesen())notify('Alles steht schon an seinem Platz.')
 layout();gleiteKacheln(alt);kachelFenster()
}
const hoeheVon=a=>Math.max(Math.min(a.offsetHeight,innerHeight*.4),Math.min(a.scrollHeight+2,innerHeight*.4))
/** Die Aufteilung auf Seiten wird je Fenstergröße gemerkt. Beim Start sind Inhalte noch nicht geladen und die Höhen falsch, dann gilt die gemerkte. */
const BLATT_RUHE=30000,blattOrt=()=>innerWidth+'x'+innerHeight;let blattZeit=0,blattFrisch=false
const blattSchluessel=()=>JSON.stringify([cfg.kacheln,kachelListe().map(i=>cfg.layout['0-'+i]||0),cfg.khoehe||0,cfg.kseite||0])
function blattHolen(stand,frei){const b=cfg.kblatt?.[blattOrt()];if(blattFrisch||!b||b.k!==blattSchluessel()||!Array.isArray(b.s))return;frei();kLos.clear();kSeiten=b.s.map(x=>[...x]);kStand=stand;seiteZeigen()}
function blattMerken(){
 clearTimeout(blattZeit);if(edit)return
 blattZeit=setTimeout(()=>{
  if(cfg.mode!==0||mini||edit||drag||innerWidth<=900||document.hidden)return
  if(!blattFrisch){blattFrisch=true;kStand='';passe();blattFrisch=false;clearTimeout(blattZeit)} // jetzt ist alles geladen: einmal richtig messen
  const alt=cfg.kblatt||{},o=blattOrt();cfg.kblatt=Object.fromEntries([[o,{k:blattSchluessel(),s:kSeiten.map(x=>[...x])}],...Object.entries(alt).filter(x=>x[0]!==o)].slice(0,4));save()
 },Math.max(6000,BLATT_RUHE+1000-performance.now()))
}
/** Passt alles, bleibt es bei einer Seite. Fehlt nur ein wenig Platz, rückt die Spalte enger zusammen. Sonst wird geblättert. */
function passe(){
 if(cfg.mode!==0||st.dataset.zieht)return
 const spalten=[[$('#left'),cfg.kacheln.l],[$('#right'),cfg.kacheln.r]],frei=()=>{for(const [s] of spalten){s.removeAttribute('data-dicht');s.removeAttribute('data-voll')}for(const a of all('.klang'))a.classList.remove('klang')}
 spaltenOrdnen()
 if(innerWidth<=900||mini){frei();kSeiten=[];kStand='';return seiteZeigen()}
 const abstand=innerHeight*.0145,platz=s=>s.clientHeight+8,summe=l=>l.reduce((x,h)=>x+h+abstand,-abstand),stand=JSON.stringify([cfg.kacheln,innerWidth,innerHeight,kachelListe().map(i=>cfg.layout['0-'+i]||0),cfg.khoehe||0,cfg.kseite||0,!!edit])
 if(kZiel===null&&!edit&&!drag&&(stand!==kStand||performance.now()<BLATT_RUHE))blattHolen(stand,frei)
 if(stand===kStand&&kZiel===null&&stoerer()===undefined){kLos.forEach(einreihen);seiteZeigen();if(spalten.every(([s,l])=>s.dataset.voll||s.querySelector('.klang')||summe(l.map(kachelEl).filter(a=>!a.hidden&&!kFrei(a)).map(hoeheVon))<=platz(s)))return} // nichts drängt: Kacheln wechseln nicht von selbst die Seite
 kStand=stand;kLos.clear();const merkSeite=kSeite
 for(let runde=0;runde<=kachelListe().length;runde++){
  verteile(spalten,abstand,platz,summe,frei);if(drag||!kachelListe().some(i=>kFrei(kachelEl(i))))break
  let x;for(let n=0;n<Math.max(1,kSeiten.length)&&x===undefined;n++){kSeite=n;seiteZeigen();x=stoerer()}if(x===undefined)break;kLos.add(x);einreihen(x)
 }
 kSeite=merkSeite;if(kZiel!==null){const j=kSeiten.findIndex(x=>x.includes(kZiel));if(j>=0)kSeite=j;kZiel=null}
 seiteZeigen();for(const [s,l] of spalten)if(kSeiten.length&&summe(l.filter(i=>!kachelEl(i).hidden&&!kFrei(kachelEl(i))).map(i=>kHoehe.get(i)||0))>platz(s))s.dataset.voll=1
 blattMerken()
}
function verteile(spalten,abstand,platz,summe,frei){
 frei();for(const i of kachelListe())kachelEl(i).hidden=false
 const miss=()=>spalten.map(([s,l])=>[s,l.filter(i=>!kFrei(kachelEl(i))).map(i=>[i,hoeheVon(kachelEl(i))])]);let m=miss();for(const [,l] of m)for(const [i,h] of l)kHoehe.set(i,h)
 const zuviel=([s,l])=>summe(l.map(x=>x[1]))-platz(s);kSeiten=[]
 const verlegt=m.some(([,l])=>l.some(([i])=>abSeite(i)))
 if(kZiel!==null&&!verlegt&&!drag&&m.some(x=>zuviel(x)>0)){ // Nur wenn du gerade eine Kachel abgelegt oder hinzugefügt hast: erst beide Spalten füllen, dann erst eine zweite Seite. Von selbst wechselt keine die Spalte
  const z=cfg.kacheln,frei=c=>z[c].filter(i=>kFrei(kachelEl(i))),n=ausgleichen(m[0][1],m[1][1],platz(m[0][0]),platz(m[1][0]),abstand,kZiel)
  const nl=[...n.l,...frei('l')],nr=[...n.r,...frei('r')];if(String(nl)!==String([...z.l.filter(i=>!kFrei(kachelEl(i))),...frei('l')])||nr.length!==z.r.length){z.l=nl;z.r=nr;spalten[0][1]=nl;spalten[1][1]=nr;save();ordne();for(const i of kachelListe())kachelEl(i).hidden=false;m=miss()}
 }
 if(verlegt||m.some(x=>zuviel(x)>0)){
  let eng=!verlegt&&m.every(x=>x[1].length<=3||zuviel(x)<x[0].clientHeight*.16);if(eng){for(const x of m)if(zuviel(x)>0)x[0].dataset.dicht=1
   const e=miss();for(const x of e)if(zuviel(x)>0){if(x[1].length<=3)kachelEl(x[1].reduce((a,b)=>b[1]>a[1]?b:a)[0]).classList.add('klang');else eng=false}if(!eng)frei()} // bis drei je Spalte bleibt es bei einer Seite, dann rollt die längste Kachel innen
  if(!eng){const t=m.map(([s,l])=>kachelSeiten(l,platz(s),abstand,abSeite)),n=Math.max(...t.map(x=>x.length));kSeiten=Array.from({length:n},(_,j)=>t.flatMap(x=>x[j]||[])).filter(x=>x.length)}
 }
 const fest=kachelListe().filter(i=>kFrei(kachelEl(i))),seiteVon=i=>cfg.layout['0-'+i]?.s||0 // Verschobene Kacheln bleiben auf der Seite, auf der sie abgelegt wurden
 if(fest.length&&(kSeiten.length||fest.some(seiteVon))){if(!kSeiten.length)kSeiten=[m.flatMap(x=>x[1].map(y=>y[0]))];for(const i of fest)(kSeiten[seiteVon(i)]??=[]).push(i);kSeiten=Array.from(kSeiten,x=>x||[]).filter(x=>x.length);if(kSeiten.length<2)kSeiten=[]}
 if(edit){if(!kSeiten.length)kSeiten=[kachelListe()];kSeiten.push([])} // beim Bearbeiten steht immer eine leere Seite bereit
}
let blattLauf=0
/** Eine Seite weiter: Die alten Kacheln gleiten hinaus, die neuen herein */
function blaettere(n){
 n=Math.max(0,Math.min(kSeiten.length-1,n));if(cfg.mode!==0||n===kSeite||!kSeiten.length)return false
 const r=n>kSeite?1:-1,lauf=++blattLauf,rein=()=>{if(lauf!==blattLauf||cfg.mode!==0)return;for(const a of sichtbare())a.getAnimations().filter(x=>x.id==='blatt').forEach(x=>x.cancel());passe();kachelFrisch();if(!cfg.still)sichtbare().forEach((a,j)=>a.animate([{opacity:0,translate:r*30+'px 0'},{opacity:1,translate:'0 0'}],{id:'blatt',duration:420,delay:j%4*28,fill:'backwards',easing:'cubic-bezier(.2,.85,.2,1)'}))}
 const alt=sichtbare();kSeite=n;if(cfg.still)return rein(),true
 for(const a of alt)a.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:-r*30+'px 0'}],{id:'blatt',duration:150,easing:'ease-in',fill:'forwards'});setTimeout(()=>{for(const a of alt)a.getAnimations().filter(x=>x.id==='blatt').forEach(x=>x.cancel());rein()},150);return true
}
/** Blättert zu der Seite, auf der diese Kachel liegt. true, wenn dafür geblättert wurde. */
function seiteZu(i){const j=kSeiten.findIndex(s=>s.includes(i));return j>=0&&j!==kSeite&&blaettere(j)}
let radZeit=0,radWeg=0,radLetzte=0
/** Mausrad blättert überall. Hat die Kachel darunter selbst mehr Inhalt, rollt sie zuerst bis zum Ende. */
const rolltInnen=(e,d)=>{for(let x=e.target;x&&x!==st;x=x.parentElement)if(x.scrollHeight>x.clientHeight+3&&/auto|scroll/.test(getComputedStyle(x).overflowY)&&(d>0?x.scrollTop+x.clientHeight<x.scrollHeight-2:x.scrollTop>1))return true;return false}
st.addEventListener('wheel',e=>{
 const z=performance.now();if(cfg.mode!==0||st.dataset.zieht||kSeiten.length<2||e.ctrlKey||!e.deltaY)return
 if(rolltInnen(e,e.deltaY)){radZeit=z;return}if(z-radLetzte>220||Math.sign(radWeg)!==Math.sign(e.deltaY))radWeg=0;radLetzte=z;radWeg+=e.deltaY*(e.deltaMode?30:1);if(Math.abs(radWeg)<40||z-radZeit<420)return
 radZeit=z;radWeg=0;blaettere(kSeite+Math.sign(e.deltaY))
},{passive:true})
document.addEventListener('keydown',e=>{const r={PageDown:1,PageUp:-1}[e.key];if(r&&cfg.mode===0&&!$('#panel').open&&!e.target.closest?.('input,textarea,select'))blaettere(kSeite+r)})
/** dauer: beim Verschieben kurz und alle zugleich, sonst ruhig und leicht versetzt */
function gleiteKacheln(alt,neu=true,dauer=0){
 if(cfg.still||innerWidth<=900)return
 sichtbare().forEach((a,j)=>{
  a.getAnimations().filter(x=>x.id==='kachel').forEach(x=>x.cancel());const n=a.getBoundingClientRect(),v=alt.get(a);if(!n.width)return
  if(v){const k=v.width/n.width,dx=v.x+v.width/2-n.x-n.width/2,dy=v.y+v.height/2-n.y-n.height/2;if(Math.abs(dx)+Math.abs(dy)>1||Math.abs(k-1)>.01)a.animate([{translate:dx+'px '+dy+'px',scale:String(k)},{translate:'0 0',scale:'1'}],{id:'kachel',duration:dauer||760,delay:dauer?0:Math.min(j,8)*22,fill:'backwards',easing:'cubic-bezier(.2,.85,.2,1)'})}
  else if(neu)a.animate([{opacity:0,scale:'.82',translate:'0 18px'},{opacity:1,scale:'1',translate:'0 0'}],{id:'kachel',duration:520,delay:90+Math.min(j,8)*22,fill:'backwards',easing:'cubic-bezier(.2,.9,.25,1)'})})
}
let passeZeit;const passeBald=()=>{clearTimeout(passeZeit);passeZeit=setTimeout(passe,120)}
const wuchs=new ResizeObserver(()=>{if(cfg.mode===0)passeBald()});all('#stage article').forEach(a=>wuchs.observe(a))

const modusRoh=mode;mode=function(i,c=true){
 const vor=cfg.mode,alt=merke();modusRoh(i,c);ordne();for(const k of kachelListe())ZEICHNE[k]?.()
 if(i===0){passe();if(c&&vor!==0)gleiteKacheln(alt)}
 knopfStand();setTimeout(kachelFrisch,c&&!cfg.still?900:0) // neue Daten erst nach der Bewegung
}
const layoutRoh=layout;layout=function(){layoutRoh();if(cfg.mode===0&&innerWidth>900)for(const i of kachelListe()){const h=cfg.khoehe?.[i],a=kachelEl(i);if(h&&!kFrei(a)){a.style.height=Math.min(h*innerHeight,innerHeight*.4)+'px';a.style.flexShrink=0}}if(cfg.mode===0)passe()}
const bearbeitenRoh=toggleEdit;toggleEdit=function(){bearbeitenRoh();st.toggleAttribute('data-edit',edit)}
window.addEventListener('resize',passeBald)

// ---- Bearbeiten: Kacheln liegen nie übereinander. In den Spalten rücken die anderen zur Seite, was nicht mehr passt, kommt auf die nächste Seite
const mitteY=r=>r.y+r.h/2
/** Nächster freier Platz für ein Rechteck, das keines der anderen verdeckt. null, wenn es keinen gibt. */
function freierPlatz(r,andere,b,h,oben=0){
 const gut=(x,y)=>x>=0&&y>=oben&&x+r.w<=b&&y+r.h<=h&&!andere.some(a=>ueberlappt({x:x-20,y:y-20,w:r.w+40,h:r.h+40},a))
 const x0=Math.max(0,Math.min(b-r.w,r.x)),y0=Math.max(oben,Math.min(h-r.h,r.y));if(gut(x0,y0))return {x:x0,y:y0}
 for(let d=14;d<Math.max(b,h);d+=14)for(let k=0;k<24;k++){const w=k/24*kreis.TAU,x=x0+d*Math.cos(w),y=y0+d*Math.sin(w);if(gut(x,y))return {x,y}}
 return null
}
/** Kachel losgelassen. true: erledigt, sonst merkt sich das Dashboard den freien Platz. */
window.ablegen=(a,r)=>{
 if(cfg.mode!==0||innerWidth<=900)return false
 const i=kachelNr(a),z=cfg.kacheln,andere=sichtbare().filter(x=>x!==a).map(x=>{const q=x.getBoundingClientRect();return {el:x,x:q.x,y:q.y,w:q.width,h:q.height}})
 const lk=luecke.isConnected?luecke:null,neben=r=>{let x=lk;do x=x?.[r];while(x&&(x===a||x.hidden||x.tagName!=='ARTICLE'||kFrei(x)));return x&&{el:x}}
 zielWeg()
 const c=lk?(lk.parentNode===$('#left')?'l':'r'):spalteVon(r);if(c){
  const s=c==='l'?'#left':'#right',da=andere.filter(x=>x.el.parentNode===$(s)&&!kFrei(x.el)).sort((x,y)=>x.y-y.y),vor=lk?neben('nextElementSibling'):da.find(x=>mitteY(x)>mitteY(r)),nach=lk?neben('previousElementSibling'):da.at(-1);lk?.remove()
  z.l=z.l.filter(x=>x!==i);z.r=z.r.filter(x=>x!==i);const l=z[c]
  // Ist die Spalte auf dieser Seite leer, kommt die Kachel hinter alles, was auf früheren Seiten steht
  const davor=kSeiten.slice(0,kSeite).flat(),letzte=l.reduce((n,x,j)=>davor.includes(x)?j+1:n,0),k=vor?l.indexOf(kachelNr(vor.el)):nach?l.indexOf(kachelNr(nach.el))+1:letzte
  l.splice(k,0,i);cfg.kseite??={};if(kSeite)cfg.kseite[i]=kSeite;else delete cfg.kseite[i]
  delete cfg.layout['0-'+i];kZiel=i;save();ordne();return true
 }
 const p=freierPlatz(r,andere,innerWidth,innerHeight,kopfRand());if(!p){delete cfg.layout['0-'+i];kZiel=i;save();return true}
  remember(a,{x:p.x,y:p.y,width:r.w,height:r.h});return true
}
/** Größe geändert: In der Spalte bleibt die Kachel an ihrem Platz und wird nur höher oder flacher. */
window.kachelGroesse=a=>{if(cfg.mode!==0||kFrei(a))return false;(cfg.khoehe??={})[kachelNr(a)]=Math.round(a.offsetHeight/innerHeight*1000)/1000;save();return true}
// ---- Lücke: Schon beim Ziehen rücken die anderen Kacheln beiseite und zeigen, wohin sie kommt
const luecke=document.createElement('div');luecke.id='kluecke'
/** Welcher Platz? orte: Kacheln der Spalte von oben nach unten, jetzt: Platz der Lücke oder −1. Erst wenn die Kante die Mitte der Nachbarin erreicht, wird getauscht, sonst flattert es. */
function lueckePlatz(orte,r,jetzt){
 if(jetzt<0)return orte.filter(o=>mitteY(o)<mitteY(r)).length
 let k=jetzt;while(k>0&&r.y<mitteY(orte[k-1]))k--;if(k===jetzt)while(k<orte.length&&r.y+r.h>mitteY(orte[k]))k++;return k
}
/** Gemessen wird nur, wenn sich etwas verschoben hat, nicht in jedem Bild */
function spaltenMessen(){
 const seiten={};for(const [s,c] of [['#left','l'],['#right','r']]){const e=$(s),q=ortVon(e);seiten[c]={e,x:q.x,w:q.w,orte:[...e.children].filter(x=>x.tagName==='ARTICLE'&&x!==drag.a&&!x.hidden&&!kFrei(x)).map(x=>({el:x,...ortVon(x)}))}}
 drag.spalten=seiten;drag.punkte=null
}
function lueckeSetzen(c,k){
 const alt=merke();alt.delete(drag.a);luecke.remove();drag.platz=c?k:-1;drag.spalte=c
 if(c){const {e,orte}=drag.spalten[c];if(orte[k])orte[k].el.before(luecke);else if(orte.length)orte.at(-1).el.after(luecke);else e.append(luecke)
  const frei=e.clientHeight-orte.reduce((x,o)=>x+o.h+innerHeight*.0145,0);luecke.style.height=Math.max(44,Math.min(drag.h0,Math.max(frei,drag.h0*.35)))+'px'}
 gleiteKacheln(alt,false,260);spaltenMessen()
}
function lueckeFolgt(){
 if(!drag.spalten)spaltenMessen();const r={x:drag.x,y:drag.y,w:drag.b.width,h:drag.b.height};let c=null
 for(const n of ['l','r']){const q=drag.spalten[n];if(Math.min(r.x+r.w,q.x+q.w)-Math.max(r.x,q.x)>=.3*Math.min(r.w,q.w)){c=n;break}}
 if(!c){if(drag.spalte)lueckeSetzen(null);return}
 const k=lueckePlatz(drag.spalten[c].orte,r,drag.spalte===c?drag.platz:-1);if(c!==drag.spalte||k!==drag.platz)lueckeSetzen(c,k)
}
/** Kachel aufgenommen: Ihre Lücke bleibt zuerst genau dort, es verschiebt sich nichts. */
window.angehoben=a=>{
 if(cfg.mode!==0||innerWidth<=900||drag.fest)return;const s=a.parentNode,c=s===$('#left')?'l':s===$('#right')?'r':null;if(!c)return
 luecke.style.height=drag.h0+'px';a.before(luecke);spaltenMessen();drag.spalte=c;drag.platz=drag.spalten[c].orte.filter(o=>o.el.compareDocumentPosition(luecke)&4).length
}
// Ziehen auf die Seitenpunkte oder Pfeile blättert, die Kachel kommt mit
let zielSeite=null,zielZeit=0
const zielWeg=()=>{clearTimeout(zielZeit);zielSeite=null;all('#kseiten .ziel').forEach(b=>b.classList.remove('ziel'))}
window.ziehtUeber=(x,y)=>{
 if(cfg.mode!==0||!drag?.an||innerWidth<=900)return;lueckeFolgt();if(kSeiten.length<2)return
 const nah=(drag.punkte??=all('#kseiten button').map(b=>{const q=b.getBoundingClientRect();return {b,x:q.x,r:q.right,y:q.y,u:q.bottom}})).map(q=>({...q,d:Math.abs(x-(q.x+q.r)/2)})).filter(q=>x>q.x-6&&x<q.r+6&&y>q.y-10&&y<q.u+10).sort((a,b)=>a.d-b.d),b=nah[0]?.b,n=b?Math.max(0,Math.min(kSeiten.length-1,b.dataset.s?kSeite+ +b.dataset.s:+b.dataset.p)):null
 if(n===zielSeite&&b?.classList.contains('ziel'))return;zielWeg();if(n===null||n===kSeite)return
 zielSeite=n;b.classList.add('ziel');zielZeit=setTimeout(()=>{if(!drag)return;const i=kachelNr(drag.a);kSeiten=kSeiten.map((s,j)=>j===n?[...s.filter(k=>k!==i),i]:s.filter(k=>k!==i));kSeite=n;if(cfg.layout['0-'+i])cfg.layout['0-'+i].s=n;luecke.remove();drag.spalte=null;drag.platz=-1;seiteZeigen();zielWeg();spaltenMessen();if(!drag.geplant){drag.geplant=true;requestAnimationFrame(ziehBild)}},380)
}

/** Kachel zeigen oder entfernen */
function kachelSchalte(i,an){
 if(!kachelName(i))return
 const k=cfg.kacheln,da=kachelListe().includes(i);if(an===undefined)an=!da;if(an===da)return
 const alt=merke()
 if(an){
  delete cfg.layout['0-'+i];if(cfg.kseite)delete cfg.kseite[i];const a=kachelEl(i);if(cfg.mode===0){delete zuletzt[i];ZEICHNE[i]?.();const war=a.hidden;a.hidden=false;kHoehe.set(i,a.offsetHeight||160);a.hidden=war}
  const spalte=(c,s)=>({c,platz:$(s).clientHeight+8,hoehen:k[c].filter(j=>!kFrei(kachelEl(j))).map(j=>[j,kHoehe.get(j)||kachelEl(j).offsetHeight||160])}),z=freieStelle([spalte('l','#left'),spalte('r','#right')],kHoehe.get(i)||160,innerHeight*.0145)
  k[z.c].splice(z.nach===null?0:k[z.c].indexOf(z.nach)+1,0,i);kZiel=i}
 else{k.l=k.l.filter(x=>x!==i);k.r=k.r.filter(x=>x!==i)}
 save();delete zuletzt[i];kachelFrisch() // erst der Inhalt, dann messen
 if(cfg.mode===0){
  const a=kachelEl(i);if(!an&&!cfg.still&&innerWidth>900){const g=a.cloneNode(true),r=a.getBoundingClientRect();g.removeAttribute('id');g.classList.add('kgeist');Object.assign(g.style,{position:'fixed',left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px',margin:0});st.append(g);g.animate([{opacity:1,scale:'1'},{opacity:0,scale:'.8'}],{duration:260,easing:'ease-in',fill:'forwards'}).onfinish=()=>g.remove()}
  ordne();layout();gleiteKacheln(alt)}
 knopfStand()
}
st.addEventListener('click',e=>{const x=e.target.closest('.kweg');if(!x)return;e.stopPropagation();const a=x.closest('article');kachelSchalte(kachelNr(a),false)})

// ============================================================ Auswahlfenster
function kachelFenster(){
 if(edit)toggleEdit();if(cfg.mode)zentrale()
 const l=kachelListe(),neu='<p class=dim id=kstand></p><div class=kgalerie>'+KACHELN.map(([i,n,s,t])=>'<button type=button data-nr='+i+' aria-pressed='+l.includes(i)+' onclick="kachelKlick('+i+')">'+I(s)+'<span><b>'+esc(n)+'</b><small>'+esc(t)+'</small></span><i class=kan>'+I('plus')+I('check')+'</i></button>').join('')+'</div>'
  +'<div class=tasten><button type=button onclick="$(\'#panel\').close();toggleEdit()">Anordnen</button><button type=button onclick="widgetsUI()">Farben und Glas</button>'+(Object.keys(cfg.layout).some(k=>k.startsWith('0-'))?'<button type=button onclick="kachelAufraeumen()">Aufräumen</button>':'')+(cfg.layoutAlt?'<button type=button onclick="kachelAufraeumen(true)">Alte Plätze</button>':'')+'<button type=button onclick="kachelZurueck()">Standard</button></div>'
 if($('#panel').open&&$('.kgalerie')){const r=$('.kgalerie').scrollTop;$('#content').innerHTML=neu;$('.kgalerie').scrollTop=r}else panel('Kacheln',neu)
 kachelZahl()
}
function kachelZahl(){const n=kachelListe().length,e=$('#kstand');if(e)e.textContent=(n===1?'1 Kachel':n+' Kacheln')+' in der Zentrale.'+(kSeiten.length>1?' Sie stehen auf mehreren Seiten, blättern geht mit dem Mausrad.':'')}
function kachelKlick(i){kachelSchalte(i);const b=$('.kgalerie [data-nr="'+i+'"]');b?.setAttribute('aria-pressed',kachelListe().includes(i));kachelZahl()}
function kachelZurueck(){const alt=merke();delete cfg.khoehe;delete cfg.kseite;cfg.kacheln=kachelStandard();for(const k of Object.keys(cfg.layout))if(k.startsWith('0-'))delete cfg.layout[k];save();ordne();layout();gleiteKacheln(alt);kachelFrisch();kachelFenster()}
$('#edit').insertAdjacentHTML('beforebegin','<button type=button class=icon id=kachelKnopf title="Kacheln hinzufügen oder entfernen" aria-label="Kacheln hinzufügen oder entfernen">'+I('layout-grid')+'</button>');on('#kachelKnopf',()=>kachelFenster())
function knopfStand(){$('#kseiten').hidden=kSeiten.length<2||cfg.mode!==0||mini;$('#kachelKnopf').hidden=cfg.mode!==0||mini}
/** „Füge die Kachel Notizen hinzu“, „Entferne die Musik-Kachel“. null, wenn es kein Kachelbefehl ist. */
function kachelBefehl(q){
 q=q.toLowerCase().replace(/[.,!?„“"]+/g,' ').replace(/\s+/g,' ').trim()
 const seite=/^(?:zeige? (?:mir )?)?(?:die )?(?:(nächste|weitere|mehr|andere)|(vorige|vorherige|letzte|erste))n? (?:kacheln|kachelseite|seite(?: der kacheln)?)$/.exec(q);if(seite&&cfg.mode===0&&kSeiten.length>1){const n=seite[1]?(kSeite+1)%kSeiten.length:/erste/.test(q)?0:Math.max(0,kSeite-1);blaettere(n);return 'Seite '+(n+1)+' von '+kSeiten.length+'.'}
 if(!/\b(?:kacheln?|widgets?)\b|-kachel\b/.test(q))return null
 if(/^(?:(?:zeige?|öffne|wähle?) )?(?:mir )?(?:die |alle )?(?:kacheln|widgets)(?: (?:auswählen|wählen|bearbeiten|öffnen|zeigen|anzeigen|hinzufügen|ändern))?$/.test(q)){kachelFenster();return 'Hier sind deine Kacheln.'}
 const weg=/\b(?:entfern\w*|lösch\w*|ausblenden|blende .*aus|nimm .*(?:weg|raus)|weg|raus|schließ\w*)\b/.test(q),her=/\b(?:füge?|hinzu\w*|zeige?|einblenden|blende .*ein|setze?|hol\w*|pack\w*)\b/.test(q);if(!weg&&!her)return null
 const glattK=s=>s.toLowerCase().replace(/[^a-zäöüß]/g,''),frage=glattK(q),i=[...KACHELN].map(([i,n])=>[i,[glattK(n),...({0:['wetter','uhr'],2:['aufgabe','todo'],3:['pc'],7:['einkauf'],8:['notiz'],10:['news','schlagzeile'],11:['mail'],13:['kosten'],14:['festplatte','laufwerk','speicher'],15:['schnellbefehl'],12:['routine']}[i]||[])]]).map(([i,w])=>[i,Math.max(0,...w.filter(x=>frage.includes(x)).map(x=>x.length))]).sort((a,b)=>b[1]-a[1])[0]
 if(!i[1])return 'Diese Kachel kenne ich nicht. Sag „Kacheln zeigen“, dann siehst du alle.'
 if(cfg.mode)zentrale();const da=kachelListe().includes(i[0]),n=kachelName(i[0]);if(da===!weg){if(!weg)pulse(i[0]);return weg?n+' ist gar nicht zu sehen.':/hinzu/.test(q)?n+' ist schon da.':'Hier ist '+n+'.'}kachelSchalte(i[0],!weg);return n+(weg?' ist weg.':' ist jetzt da.')
}

// ============================================================ Aussehen
document.head.insertAdjacentHTML('beforeend',`<style>
#stage article[hidden]{display:none!important}
#stage article{scrollbar-width:thin;scrollbar-color:#cfe3fb55 transparent}#stage article::-webkit-scrollbar{width:6px;height:6px}#stage article::-webkit-scrollbar-thumb{background:#cfe3fb55;border-radius:6px}
#kseiten{position:absolute;left:3.35%;width:23%;bottom:3.2%;z-index:6;display:flex;justify-content:center;align-items:center;gap:.15em}#kseiten[hidden]{display:none}#kseiten button{border:0;background:none;padding:.55em;border-radius:50%;color:#cfe3fb;display:inline-flex}#kseiten button:hover:not(:disabled),#kseiten .ziel{background:#ffffff2e}#stage[data-edit] #kseiten{background:#0e1a33d9;border:1px solid #ffffff2b;border-radius:2em;width:auto;z-index:21}#kseiten button:disabled{opacity:.25;cursor:default}#kseiten span{display:flex}#kseiten small{color:#dbe8fb;font-size:.86em;padding:0 .9em 0 .2em;white-space:nowrap}#kseiten span button{padding:.62em .34em}#kseiten i{display:block;width:.55em;height:.55em;border-radius:1em;background:#d8e8ff;opacity:.38;transition:width .35s cubic-bezier(.2,.85,.2,1),opacity .35s}#kseiten [aria-current] i{width:1.5em;opacity:1;background:var(--a);box-shadow:0 0 10px color-mix(in srgb,var(--a) 60%,transparent)}
#stage aside:has(.klang) article:not(.klang){flex-shrink:0}#stage article.klang{flex-shrink:1;min-height:7em}
#stage[data-edit] article h3{cursor:grab}#stage[data-zieht] article{transition:none!important}#stage article.zieht{will-change:translate;z-index:20;cursor:grabbing;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background-color:rgb(10 22 50 / .93)!important;box-shadow:0 22px 60px #01051299,0 0 0 1px var(--t)}#stage article.zieht h3{cursor:grabbing}#stage article.landet{z-index:19}
#kluecke{flex:none;border-radius:20px;border:1.5px dashed color-mix(in srgb,var(--a) 45%,transparent);background:color-mix(in srgb,var(--a) 7%,transparent);pointer-events:none}
@media(min-width:901px){#stage[data-mode="1"]:not([data-antwort=lang]) #identity{bottom:11.6%}#stage[data-mode="1"][data-antwort=lang] #identity{z-index:9;bottom:12%}}
#stage aside[data-dicht]{gap:1vh}#stage aside[data-dicht] article{padding:.78em 1.2em}#stage aside[data-dicht] article h3{margin-bottom:.4em}#stage aside[data-dicht] .metric{margin:.42em 0}#stage aside[data-dicht] .line{padding:.24em 0}#stage aside[data-dicht] #clock{font-size:clamp(28px,2.6vw,58px)}#stage aside[data-dicht] #seek{margin:.8em 0 .4em}
#stage aside[data-voll]{justify-content:flex-start;overflow:hidden auto;scrollbar-width:none;pointer-events:auto;padding:10px 0;mask-image:linear-gradient(transparent,#000 14px calc(100% - 26px),transparent)}#stage aside[data-voll] article{flex:none}#stage aside[data-voll] :is(article,#nie){background-color:rgb(8 17 40 / var(--opacity,.86))!important}
.kweg{display:none!important;position:absolute;top:.55em;right:.6em;z-index:3;padding:.38em!important;border-radius:50%!important;background:#ff7d8c!important;color:#2a0710!important;font-size:.82em}.kweg:hover{background:#ffa3ad!important}#stage[data-edit] article .kweg{display:inline-flex!important}#stage[data-edit] article h3>button{visibility:hidden}
.kinhalt b{font-weight:550}.kleer{display:block;padding:.15em 0 .3em}.kreihe{display:flex;flex-wrap:wrap;gap:.4em;padding:.15em 0}.kreihe button{border:1px solid #ffffff26;background:#ffffff0d;padding:.36em .8em;font-size:.88em;border-radius:2em;max-width:100%}.kreihe svg{width:1em;height:1em}
.kein{display:flex;gap:.3em;margin-top:.45em}.kein input{flex:1;padding:.42em .7em;background:#0a142c;font-size:.9em}.kein button{padding:.35em}
.khaken{display:flex;align-items:center;gap:.6em;min-width:0;flex:1;cursor:pointer}.khaken span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ktag{justify-content:space-between}.ktag b{min-width:3.2em}.ktag small{min-width:3em;text-align:right;color:#9fd0ff}.kgrad{font-variant-numeric:tabular-nums;min-width:4.6em;text-align:right}.kgrad i{font-style:normal;color:#9fb0c9}.ktag svg{color:var(--t)}
.kuhr{font-variant-numeric:tabular-nums;font-size:1.12em;min-width:4em!important}.kzahl{padding:.1em 0 .45em}.kzahl b{font-size:1.7em;font-weight:450;letter-spacing:-.02em}.kinhalt .meter{margin:.35em 0 .55em}
.kmeldung{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;text-align:left;padding:.42em 0;width:100%;border-radius:0;line-height:1.35;font-size:.93em}.kmeldung+.kmeldung{border-top:1px solid #ffffff12}.kmeldung:hover{background:none}
.klauf{display:grid;grid-template-columns:1fr auto;align-items:baseline}.klauf .meter{grid-column:1/-1}.kgeist{pointer-events:none;z-index:5}
#kachelKnopf[hidden]{display:none}
#panel:has(.kgalerie){width:min(max(760px,50em),95vw)}#panel:has(.kgalerie)::backdrop{background:#0003;backdrop-filter:none}
.kwahl{display:flex;gap:.3em;padding:.3em;background:#ffffff0b;border-radius:3em;width:max-content;margin-bottom:.9em}.kwahl button{border-radius:3em;padding:.5em 1.2em}.kschalter{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:0}.kschalter:before{content:"";position:absolute;inset:.3em 50% .3em .3em;border-radius:3em;background:var(--a);transition:transform .5s cubic-bezier(.3,1.25,.4,1)}.kschalter:has([data-a="1"][aria-pressed=true]):before{transform:translateX(100%)}.kschalter button{position:relative;transition:color .3s}#stage .kschalter button:hover,#content .kschalter button:hover{background:none}#stage .kschalter [aria-pressed=true],#content .kschalter [aria-pressed=true]{color:#10203a;background:none;border-color:transparent}

.kgalerie{display:grid;grid-template-columns:repeat(auto-fill,minmax(15.5em,1fr));gap:.6em;margin:.8em 0 1.1em;max-height:52dvh;overflow:auto;scrollbar-width:thin;padding:2px}
#content .kgalerie button{display:flex;justify-content:flex-start;gap:.8em;text-align:left;padding:.8em .9em;border:1px solid #ffffff1f;background:#ffffff08;border-radius:14px}.kgalerie span{flex:1;min-width:0}.kgalerie b{display:block;font-weight:550}.kgalerie small{display:block;line-height:1.3}.kgalerie button>svg{color:var(--a)}
#content .kgalerie button:hover{background:#ffffff14;color:inherit}#content .kgalerie [aria-pressed=true]{border-color:color-mix(in srgb,var(--a) 70%,transparent);background:color-mix(in srgb,var(--a) 14%,transparent)}
.kan{display:grid;place-items:center;width:1.75em;height:1.75em;border-radius:50%;border:1px solid #ffffff38;flex:none}.kan svg{width:1em;height:1em}.kan svg:last-child,[aria-pressed=true]>.kan svg:first-child{display:none}[aria-pressed=true]>.kan svg:last-child{display:block}[aria-pressed=true]>.kan{background:var(--a);color:#10203a;border-color:transparent}
</style>`)
ordne();knopfStand();layout();for(const i of kachelListe())ZEICHNE[i]?.();kachelFrisch()
