// Kacheln: Katalog, Inhalte, Hinzufügen und Entfernen. Eine Auswahl, zwei Anordnungen in der Zentrale: Spalten (cfg.mode 0) oder Orbit (cfg.mode 1), dort kreisen dieselben Kacheln auf einer geneigten Lichtbahn um Friday.
// Läuft nach dem Hauptskript in index.html und vor friday-bridge.js.
Object.assign(icons,{"cloud-rain": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\"/><path d=\"M16 14v6\"/><path d=\"M8 14v6\"/><path d=\"M12 16v6\"/></svg>", "sun": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/></svg>", "cloud": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9\"/></svg>", "cloud-snow": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\"/><path d=\"M8 15h.01\"/><path d=\"M8 19h.01\"/><path d=\"M12 17h.01\"/><path d=\"M12 21h.01\"/><path d=\"M16 15h.01\"/><path d=\"M16 19h.01\"/></svg>", "cloud-lightning": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973\"/><path d=\"m13 12-3 5h4l-3 5\"/></svg>", "cloud-fog": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\"/><path d=\"M16 17H7\"/><path d=\"M17 21H9\"/></svg>", "shopping-basket": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m15 11-1 9\"/><path d=\"m19 11-4-7\"/><path d=\"M2 11h20\"/><path d=\"m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4\"/><path d=\"M4.5 15.5h15\"/><path d=\"m5 11 4-7\"/><path d=\"m9 11 1 9\"/></svg>", "sticky-note": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z\"/><path d=\"M15 3v5a1 1 0 0 0 1 1h5\"/></svg>", "timer": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\"/><line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\"/><circle cx=\"12\" cy=\"14\" r=\"8\"/></svg>", "newspaper": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15 18h-5\"/><path d=\"M18 14h-8\"/><path d=\"M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2\"/><rect width=\"8\" height=\"4\" x=\"10\" y=\"6\" rx=\"1\"/></svg>", "zap": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z\"/></svg>", "coins": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M13.744 17.736a6 6 0 1 1-7.48-7.48\"/><path d=\"M15 6h1v4\"/><path d=\"m6.134 14.768.866-.5 2 3.464\"/><circle cx=\"16\" cy=\"8\" r=\"6\"/></svg>", "hard-drive": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 16h.01\"/><path d=\"M2.212 11.577a2 2 0 0 0-.212.896V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5.527a2 2 0 0 0-.212-.896L18.55 5.11A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/><path d=\"M21.946 12.013H2.054\"/><path d=\"M6 16h.01\"/></svg>", "repeat": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m17 2 4 4-4 4\"/><path d=\"M3 11v-1a4 4 0 0 1 4-4h14\"/><path d=\"m7 22-4-4 4-4\"/><path d=\"M21 13v1a4 4 0 0 1-4 4H3\"/></svg>", "layout-grid": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/></svg>", "check": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20 6 9 17l-5-5\"/></svg>", "rotate-ccw": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/></svg>", "plus": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 12h14\"/><path d=\"M12 5v14\"/></svg>", "trash-2": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/></svg>", "spalten": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"4\" width=\"6\" height=\"7\" rx=\"1.5\"/><rect x=\"3\" y=\"14\" width=\"6\" height=\"6\" rx=\"1.5\"/><rect x=\"15\" y=\"4\" width=\"6\" height=\"6\" rx=\"1.5\"/><rect x=\"15\" y=\"13\" width=\"6\" height=\"7\" rx=\"1.5\"/></svg>"})

// ============================================================ Rechnen (ohne Seite prüfbar)
const kreis=(()=>{
 const TAU=Math.PI*2,VORN=Math.PI/2
 /** Kürzester Winkel, −π bis π */
 const kurz=x=>x-TAU*Math.round(x/TAU)
 /** Bahn für eine Fläche: vorn unter Fridays Kinn, hinten hinter ihrem Kopf. */
 function mass(b,h,kachel){
  const vorn=.715*h,hinten=.305*h,p=1/(1-.16),q=1/(1+.16),ry=(vorn-hinten)/(p+q),rx=Math.max(240,Math.min(b/2-kachel*.42-22,h*.86))
  return {cx:b/2,cy:vorn-ry*p,rx,ry}
 }
 /** Punkt auf der Bahn. d: 1 ganz vorn, −1 ganz hinten. f: Abstand zur Hauptbahn */
 function punkt(m,u,f=1){const d=Math.sin(u),p=1/(1-.16*d);return {x:m.cx+m.rx*f*Math.cos(u)*p,y:m.cy+m.ry*f*d*p,d}}
 const weich=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 /** Kacheln behalten im Orbit ihre Größe aus der Zentrale und werden nur verkleinert gezeigt: kein neues Layout beim Wechsel */
 const VORNE=.8,groesse=(d,n)=>VORNE*(.53+.47*Math.pow((d+1)/2,.92))*Math.min(1,.55+4.2/Math.max(1,n))
 /** Sehr weicher Anlauf und Auslauf */
 const sanft=x=>{x=Math.max(0,Math.min(1,x));return x*x*x*(x*(x*6-15)+10)}
 const deckung=d=>.46+.54*weich((d+1)/1.3)
 /** Kritisch gedämpfte Feder: kommt ohne Überschwingen an, unabhängig von der Bildrate */
 function feder(x,v,ziel,k,dt){const a=x-ziel,e=Math.exp(-k*dt),t=(v+k*a)*dt;return [ziel+(a+t)*e,(v-k*t)*e]}
 /** Gleichmäßige Plätze, so gedreht, dass sich die vorhandenen Kacheln möglichst wenig bewegen */
 function plaetze(win){
  const n=win.length;if(!n)return []
  let s=0,c=0;win.forEach((w,j)=>{if(w!=null){const x=w-j*TAU/n;s+=Math.sin(x);c+=Math.cos(x)}});const mitte=s||c?Math.atan2(s,c):0
  return win.map((w,j)=>{const z=mitte+j*TAU/n;return w==null?z:w+kurz(z-w)})
 }
 return {TAU,VORN,VORNE,kurz,mass,punkt,weich,sanft,groesse,deckung,feder,plaetze}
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
cfg.kacheln=kachelPruefe(cfg.kacheln);cfg.schnell=Array.isArray(cfg.schnell)?cfg.schnell.filter(x=>typeof x==='string').slice(0,8):['Guten Morgen','Was steht heute an?','Lautstärke auf 30']
cfg.anordnung=cfg.anordnung===1||cfg.anordnung===undefined&&cfg.mode===1?1:0
const FL=()=>window.fridayLive?.verbunden?window.fridayLive:null
const kachelListe=()=>[...cfg.kacheln.l,...cfg.kacheln.r]
/** Reihenfolge auf der Bahn: linke Spalte von unten nach oben, dann rechte von oben nach unten. So fliegt jede Kachel auf kurzem Weg. */
const ring=()=>[...cfg.kacheln.l].reverse().concat(cfg.kacheln.r)
function ringSetzen(o){const n=cfg.kacheln.l.length;cfg.kacheln={l:o.slice(0,n).reverse(),r:o.slice(n)}}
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
 15(){setze(15,cfg.schnell.length?'<div class=kreihe>'+cfg.schnell.map((x,i)=>'<button onclick="command(cfg.schnell['+i+'])">'+esc(x)+'</button>').join('')+'</div>':leer('Leg oben mit dem Plus einen Befehl an.'))}
}
function kachelTu(was,mehr){FL()?.sende({type:'kachel',was,...mehr})}
function kachelLink(i){const u=kDaten.nachrichten?.[i]?.url;if(!/^https:\/\//.test(u||''))return;if(desk?.oeffne)desk.oeffne(u);else window.open(u,'_blank','noopener')}
const TAKT={8:['notizen',300],9:['timer',30],10:['nachrichten',900],11:['mail',300],12:['routinen',300],14:['laufwerke',60]},zuletzt={}
/** Nur sichtbare Kacheln holen Daten, jede in ihrem eigenen Abstand */
function kachelFrisch(sofort){
 const l=cfg.mode<2?kachelListe():[];if(mini||document.hidden)return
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
setInterval(()=>{if(cfg.mode<2)all('#w9:not([hidden]) .kuhr').forEach(e=>{const s=e.dataset.ende-Date.now()/1000;e.textContent=rest(s);if(s<-1)kachelFrisch('timer')})},1000)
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
const merke=()=>new Map(cfg.mode<2&&innerWidth>900?sichtbare().map(a=>[a,a.getBoundingClientRect()]).filter(x=>x[1].width):[])
function ordne(){
 const z=cfg.kacheln,liste=new Set(kachelListe())
 for(const [s,l] of [['#left',z.l],['#right',z.r]]){const ziel=$(s);let nach=null;for(const i of l){const a=kachelEl(i);if(a.parentNode!==ziel||a.previousElementSibling!==nach)nach?nach.after(a):ziel.prepend(a);nach=a}}
 all('#stage article').forEach(a=>{const h=!liste.has(kachelNr(a));if(a.hidden!==h)a.hidden=h})
}
/** Zu viele Kacheln in einer Spalte: erst enger, dann rollt die Spalte */
function passe(vorab){
 if(cfg.mode!==0&&!vorab)return // im Orbit bleibt alles, wie es war
 for(const s of all('#left,#right')){s.removeAttribute('data-dicht');s.removeAttribute('data-voll');if(innerWidth<=900)continue
  const zuviel=()=>{const k=[...s.children].filter(a=>!a.hidden&&getComputedStyle(a).position!=='fixed'&&!(vorab&&cfg.layout['0-'+kachelNr(a)]));return k.reduce((x,a)=>x+Math.max(a.offsetHeight,Math.min(a.scrollHeight,innerHeight*.4))+innerHeight*.0145,0)>s.clientHeight+8}
  if(zuviel()){s.dataset.dicht=1;if(zuviel())s.dataset.voll=1}}
}
function gleiteKacheln(alt,neu=true){
 if(cfg.still||innerWidth<=900)return
 sichtbare().forEach((a,j)=>{
  a.getAnimations().filter(x=>x.id==='kachel').forEach(x=>x.cancel());const n=a.getBoundingClientRect(),v=alt.get(a);if(!n.width)return
  if(v){const k=v.width/n.width,dx=v.x+v.width/2-n.x-n.width/2,dy=v.y+v.height/2-n.y-n.height/2;if(Math.abs(dx)+Math.abs(dy)>1||Math.abs(k-1)>.01)a.animate([{translate:dx+'px '+dy+'px',scale:String(k)},{translate:'0 0',scale:'1'}],{id:'kachel',duration:760,delay:Math.min(j,8)*22,fill:'backwards',easing:'cubic-bezier(.2,.85,.2,1)'})}
  else if(neu)a.animate([{opacity:0,scale:'.82',translate:'0 18px'},{opacity:1,scale:'1',translate:'0 0'}],{id:'kachel',duration:520,delay:90+Math.min(j,8)*22,fill:'backwards',easing:'cubic-bezier(.2,.9,.25,1)'})})
}
let passeZeit;const passeBald=()=>{clearTimeout(passeZeit);passeZeit=setTimeout(passe,120)}
const wuchs=new ResizeObserver(()=>{if(cfg.mode===0&&!orbit.heim&&!orbit.an)passeBald()});all('#stage article').forEach(a=>wuchs.observe(a))

const modusRoh=mode;mode=function(i,c=true){
 const vor=cfg.mode,alt=merke();st.classList.add('kruhe') // keine zweite Bewegung aus den Stilregeln
 if(i<2)cfg.anordnung=i
 modusRoh(i,c);ordne();for(const k of kachelListe())ZEICHNE[k]?.()
 const an=orbitGeht(),fliegt=c&&!cfg.still&&innerWidth>900&&!mini
 if(an){if(orbit.an&&!orbit.heim&&vor===1)orbit.liste();else{const wo=orbit.heim?new Map([...orbit.karten.values()].filter(k=>k.jetzt).map(k=>[k.e,k.jetzt])):null;orbit.beende();ordne();orbit.beginne(alt,c,wo)}} // Umkehr mitten im Flug beginnt genau dort, wo die Kachel gerade ist
 else if(orbit.an&&fliegt)orbit.zurueck(i)
 else{orbit.beende();ordne();if(i===0){passe();if(c&&vor!==0)gleiteKacheln(alt)}}
 knopfStand();ruheEnde();setTimeout(kachelFrisch,fliegt?1400:0) // neue Daten erst nach der Bewegung
}
let ruheZeit;function ruheEnde(){clearTimeout(ruheZeit);if(!orbit.heim)ruheZeit=setTimeout(()=>st.classList.remove('kruhe'),120)}
const layoutRoh=layout;layout=function(){layoutRoh();if(orbit.an&&!orbit.heim){if(cfg.mode===1)orbit.dichte();orbit.vermiss()}else if(orbit.an)orbit.vermiss();else if(cfg.mode===0)passe()}
const bearbeitenRoh=toggleEdit;toggleEdit=function(){bearbeitenRoh();st.toggleAttribute('data-edit',edit);if(orbit.an)notify(edit?'Kachel ziehen ändert die Reihenfolge, das X entfernt sie':'Reihenfolge gespeichert')}
window.addEventListener('resize',()=>{if(orbit.heim){orbit.beende();ordne()}const an=orbitGeht();if(an!==orbit.an){an?orbit.beginne(new Map(),false):orbit.beende();layout()}else if(an)orbit.vermiss();else passeBald()})

/** Kachel zeigen oder entfernen, gilt für Spalten und Orbit */
function kachelSchalte(i,an){
 if(!kachelName(i))return
 const k=cfg.kacheln,da=kachelListe().includes(i);if(an===undefined)an=!da;if(an===da)return
 const alt=merke()
 if(an){const h=s=>[...$(s).children].reduce((x,a)=>x+(a.hidden?0:a.offsetHeight),0);const seite=cfg.mode===0?h('#left')<=h('#right')?'l':'r':k.l.length<=k.r.length?'l':'r';k[seite].push(i)}
 else{k.l=k.l.filter(x=>x!==i);k.r=k.r.filter(x=>x!==i)}
 save();delete zuletzt[i];kachelFrisch() // erst der Inhalt, dann messen
 if(orbit.an)orbit.liste()
 else if(cfg.mode<2){
  const a=kachelEl(i);if(!an&&!cfg.still&&innerWidth>900){const g=a.cloneNode(true),r=a.getBoundingClientRect();g.removeAttribute('id');g.classList.add('kgeist');Object.assign(g.style,{position:'fixed',left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px',margin:0});st.append(g);g.animate([{opacity:1,scale:'1'},{opacity:0,scale:'.8'}],{duration:260,easing:'ease-in',fill:'forwards'}).onfinish=()=>g.remove()}
  ordne();layout();gleiteKacheln(alt)}
 knopfStand()
}
st.addEventListener('click',e=>{const x=e.target.closest('.kweg');if(!x)return;e.stopPropagation();const a=x.closest('article');kachelSchalte(kachelNr(a),false)})

// ============================================================ Auswahlfenster
const umschalter=()=>[['spalten','Spalten'],['orbit','Orbit']].map(([s,n],i)=>'<button type=button data-a='+i+' aria-pressed='+(cfg.anordnung===i)+' title="Kacheln '+(i?'im Orbit um Friday':'in Spalten')+'" onclick="anordnen('+i+')">'+I(s)+'<span>'+n+'</span></button>').join('')
/** Spalten oder Orbit: dieselben Kacheln, nur anders angeordnet */
function anordnen(i){if(cfg.mode!==i)mode(i)}
function kachelFenster(){
 if(edit)toggleEdit();if(cfg.mode>1)zentrale()
 const l=kachelListe(),neu='<div class="kwahl kschalter" role=group aria-label="Kacheln anordnen">'+umschalter()+'</div>'
  +'<p class=dim id=kstand></p><div class=kgalerie>'+KACHELN.map(([i,n,s,t])=>'<button type=button data-nr='+i+' aria-pressed='+l.includes(i)+' onclick="kachelKlick('+i+')">'+I(s)+'<span><b>'+esc(n)+'</b><small>'+esc(t)+'</small></span><i class=kan>'+I('plus')+I('check')+'</i></button>').join('')+'</div>'
  +'<div class=tasten><button type=button onclick="$(\'#panel\').close();toggleEdit()">Anordnen</button><button type=button onclick="widgetsUI()">Farben und Glas</button><button type=button onclick="kachelZurueck()">Standard</button></div>'
 if($('#panel').open&&$('.kgalerie')){const r=$('.kgalerie').scrollTop;$('#content').innerHTML=neu;$('.kgalerie').scrollTop=r}else panel('Kacheln',neu)
 kachelZahl()
}
function kachelZahl(){const n=kachelListe().length,e=$('#kstand');if(e)e.textContent=(n===1?'1 Kachel':n+' Kacheln')+', in Spalten und im Orbit dieselben.'+(n>10?' Ab zehn wird es im Orbit eng, volle Spalten lassen sich rollen.':'')}
function kachelKlick(i){kachelSchalte(i);const b=$('.kgalerie [data-nr="'+i+'"]');b?.setAttribute('aria-pressed',kachelListe().includes(i));kachelZahl()}
function kachelZurueck(){const alt=merke();cfg.kacheln=kachelStandard();for(const k of Object.keys(cfg.layout))if(k.startsWith('0-'))delete cfg.layout[k];save();if(orbit.an)orbit.liste();else{ordne();layout();gleiteKacheln(alt)}kachelFrisch();kachelFenster()}
document.querySelector('footer').insertAdjacentHTML('afterbegin','<div id=anordnung class="kwahl kschalter" role=group aria-label="Kacheln anordnen">'+umschalter()+'</div>')
$('#edit').insertAdjacentHTML('beforebegin','<button type=button class=icon id=kachelKnopf title="Kacheln hinzufügen oder entfernen" aria-label="Kacheln hinzufügen oder entfernen">'+I('layout-grid')+'</button>');on('#kachelKnopf',()=>kachelFenster())
function knopfStand(){$('#kachelKnopf').hidden=$('#anordnung').hidden=cfg.mode>1||mini;all('.kschalter button').forEach(b=>b.setAttribute('aria-pressed',cfg.anordnung===+b.dataset.a))}
/** „Füge die Kachel Notizen hinzu“, „Entferne die Musik-Kachel“. null, wenn es kein Kachelbefehl ist. */
function kachelBefehl(q){
 q=q.toLowerCase().replace(/[.,!?„“"]+/g,' ').replace(/\s+/g,' ').trim();if(!/\b(?:kacheln?|widgets?)\b|-kachel\b/.test(q))return null
 if(/^(?:(?:zeige?|öffne|wähle?) )?(?:mir )?(?:die |alle )?(?:kacheln|widgets)(?: (?:auswählen|wählen|bearbeiten|öffnen|zeigen|anzeigen|hinzufügen|ändern))?$/.test(q)){kachelFenster();return 'Hier sind deine Kacheln.'}
 const als=/\bkacheln?\b.*\b(?:in|im|als)\s+(spalten|orbit|kreis)\b/.exec(q);if(als&&!/hinzu|füge|entfern|lösch/.test(q)){mode(als[1]==='spalten'?0:1);return als[1]==='spalten'?'Die Kacheln stehen in Spalten.':'Die Kacheln kreisen im Orbit.'}
 const weg=/\b(?:entfern\w*|lösch\w*|ausblenden|blende .*aus|nimm .*(?:weg|raus)|weg|raus|schließ\w*)\b/.test(q),her=/\b(?:füge?|hinzu\w*|zeige?|einblenden|blende .*ein|setze?|hol\w*|pack\w*)\b/.test(q);if(!weg&&!her)return null
 const glattK=s=>s.toLowerCase().replace(/[^a-zäöüß]/g,''),frage=glattK(q),i=[...KACHELN].map(([i,n])=>[i,[glattK(n),...({0:['wetter','uhr'],2:['aufgabe','todo'],3:['pc'],7:['einkauf'],8:['notiz'],10:['news','schlagzeile'],11:['mail'],13:['kosten'],14:['festplatte','laufwerk','speicher'],15:['schnellbefehl'],12:['routine']}[i]||[])]]).map(([i,w])=>[i,Math.max(0,...w.filter(x=>frage.includes(x)).map(x=>x.length))]).sort((a,b)=>b[1]-a[1])[0]
 if(!i[1])return 'Diese Kachel kenne ich nicht. Sag „Kacheln zeigen“, dann siehst du alle.'
 if(cfg.mode>1)zentrale();const da=kachelListe().includes(i[0]),n=kachelName(i[0]);if(da===!weg)return n+(weg?' ist gar nicht zu sehen.':' ist schon da.');kachelSchalte(i[0],!weg);return n+(weg?' ist weg.':' ist jetzt da.')
}

// ============================================================ Orbit
function orbitGeht(){return cfg.mode===1&&!mini&&innerWidth>900&&innerHeight>480}
Object.assign(orbit,{
 an:false,phi:0,w:0,mix:0,m:null,karten:new Map(),ziel:null,halteBis:0,hover:null,regung:0,zug:null,lesen:0,heim:null,
 punkt(u,f){return kreis.punkt(this.m,u,f)},
 /** Für die Lichtbahn: Winkel und Stärke jeder Kachel */
 perlen(){return [...this.karten.values()].map(k=>[this.phi+k.win,k.auf*(k.ein),k.warm])},
 vermiss(){const zs=new Map([...this.karten.values()].map(k=>[k,k.z]));for(const k of this.karten.values())k.z=k.fest=null;const b=st.clientWidth,h=st.clientHeight,o=$('#left article:not([hidden]),#right article:not([hidden])');this.b=b;this.h=h;this.m=kreis.mass(b,h,(o?.offsetWidth||b*.23)*kreis.VORNE);for(const k of this.karten.values()){k.b=k.e.offsetWidth;k.hoch=k.e.offsetHeight;const j=k.jetzt;if(j)this.male(k,j.x,j.y,j.s,j.o,j.dreh,zs.get(k)??4)}},
 /** Wie eng die Spalten werden, steht schon im Orbit fest: Sonst änderten die Kacheln erst beim Rückflug ihre Höhe. */
 dichte(){const r=st.classList.contains('kruhe');st.classList.add('kruhe');delete st.dataset.orbit;ordne();passe(true);st.dataset.orbit='1';if(!r){void st.offsetWidth;st.classList.remove('kruhe')}for(const k of this.karten.values())if(k.weg)k.e.hidden=false},
 beginne(alt,c,wo){
  this.an=true;st.dataset.orbit='1';ordne();all('#stage article').forEach(a=>{a.getAnimations().filter(x=>x.id==='kachel').forEach(x=>x.cancel());for(const p of ['position','left','top','width','height','maxHeight','maxWidth','resize'])a.style[p]=''})
  this.karten.clear();this.ziel=null;this.w=0;this.zug=null;this.hover=null
  const bahn=ring(),n=bahn.length;bahn.forEach((i,j)=>{const e=kachelEl(i),v=alt.get(e);this.karten.set(i,this.karte(e,j*kreis.TAU/n,v,c&&!cfg.still,j))})
  if(!c)this.dichte();this.vermiss();for(const k of this.karten.values()){const j=wo?.get(k.e);if(j&&c)k.von={...j};else if(k.von)k.von.s/=k.b||1}
  {let best=Infinity,wahl=kreis.VORN+Math.PI/Math.max(1,n);const l=[...this.karten.values()].filter(k=>k.von);if(l.length)for(let g=0;g<72;g++){const f=g*kreis.TAU/72;let s=0;for(const k of l){const q=this.punkt(f+k.win);s+=(q.x-k.von.x)**2+(q.y-k.von.y)**2}if(s<best){best=s;wahl=f}}this.phi=wahl}
  if(!c||cfg.still)this.mix=1;this.letzte=0;cancelAnimationFrame(this.raf);this.schritt(performance.now()) // erstes Bild sofort, sonst blitzen die Kacheln oben links auf
  for(const k of this.karten.values())wuchsO.observe(k.e)
 },
 karte(e,win,v,sanft,j){return {e,win,wv:0,platz:win,auf:1,weg:false,warm:0,ein:sanft?0:1,ab:sanft?j*.032:0,t:0,von:v?{x:v.x+v.width/2,y:v.bottom,s:v.width}:null,b:0,hoch:0,z:null}},
 /** Zurück in die Zentrale: Ziele einmal messen, dann nur noch verschieben. Erst am Ende übernimmt das normale Layout. */
 zurueck(ziel){
  const da=new Map([...this.karten].filter(([,k])=>!k.weg).map(([i,k])=>[i,{...k.jetzt||{x:this.m.cx,y:this.m.cy,s:.3,o:0,dreh:0}}])),orte=new Map()
  if(ziel===0){delete st.dataset.orbit;for(const a of all('#stage article'))for(const p of ['transform','opacity','zIndex','pointerEvents'])a.style[p]='';passe();for(const i of kachelListe()){const v=kachelEl(i).getBoundingClientRect();if(v.width)orte.set(i,{x:v.x+v.width/2,y:v.bottom,b:v.width})}st.dataset.orbit='1'}
  for(const [i,k] of this.karten)if(k.weg){this.raeume(k);this.karten.delete(i)}else k.e.hidden=false
  for(const i of orte.keys())if(!this.karten.has(i)){this.karten.set(i,this.karte(kachelEl(i),0,null,false,0));da.set(i,null)}
  this.vermiss();let j=0;for(const [i,k] of this.karten){const z=orte.get(i);k.nach=z&&{x:z.x,y:z.y,s:z.b/(k.b||z.b)};k.ab0=da.get(i)||{x:z.x,y:z.y+14,s:k.nach.s*.9,o:0,dreh:0};k.spaet=z?j++*.032:0}
  this.heim={t:0,ende:ziel===0?.95+j*.032:.38};this.zug=null;this.ziel=null;document.body.classList.remove('odreh');this.heimflug(0)
 },
 heimflug(dt){
  const f=this.heim;f.t+=dt;this.mix+=(0-this.mix)*(1-Math.exp(-dt*4))
  if(f.t>=f.ende){this.beende();ordne();if(cfg.mode===0)layout();ruheEnde();return}
  for(const k of this.karten.values()){
   const a=k.ab0,z=k.nach,q=kreis.sanft(z?(f.t-k.spaet)/.95:f.t/.36);let x=a.x,y=a.y,s=a.s,o=a.o,d=a.dreh
   if(z){x+=(z.x-x)*q;y+=(z.y-y)*q-(a.o?Math.sin(Math.PI*q)*.03*this.h:0);s+=(z.s-s)*q;o+=(1-o)*(a.o?q:kreis.sanft(q*1.4));d*=1-q}else{o*=1-q;s*=1-.25*q}
   this.male(k,x,y,s,o,d,z?6:1)
  }
 },
 male(k,x,y,s,o,dreh,z){
  const e=k.e.style;k.jetzt={x,y,s,o,dreh}
  e.transform='translate3d('+(x-k.b/2).toFixed(2)+'px,'+(y-k.hoch).toFixed(2)+'px,0) scale('+s.toFixed(4)+') perspective(1100px) rotateX(var(--rx,0deg)) rotateY(calc('+dreh.toFixed(2)+'deg + var(--ry,0deg)))'
  e.opacity=o.toFixed(3);if(k.z!==z){k.z=z;e.zIndex=z}
  const fest=o<.2||!!this.heim;if(k.fest!==fest){k.fest=fest;e.pointerEvents=fest?'none':''}
 },
 beende(){this.heim=null;this.an=false;cancelAnimationFrame(this.raf);wuchsO.disconnect();delete st.dataset.orbit;for(const k of this.karten.values())this.raeume(k);this.karten.clear();document.body.classList.remove('odreh')},
 raeume(k){for(const p of ['transform','opacity','zIndex','pointerEvents'])k.e.style[p]='';k.e.classList.remove('ohinten')},
 /** Nach Hinzufügen, Entfernen oder Umsortieren: neue Plätze, alle gleiten dorthin */
 liste(){
  const l=ring()
  for(const [i,k] of this.karten)if(!l.includes(i)&&!k.weg)k.weg=true
  const neu=[];for(const i of l){let k=this.karten.get(i);if(!k){const e=kachelEl(i);e.hidden=false;k=this.karte(e,null,null,!cfg.still,0);k.win=null;this.karten.set(i,k);wuchsO.observe(e);neu.push(i)}k.weg=false}
  const p=kreis.plaetze(l.map(i=>this.karten.get(i).win));l.forEach((i,j)=>{const k=this.karten.get(i);k.platz=p[j];if(k.win===null)k.win=p[j]})
  this.dichte();this.vermiss();if(neu.length)this.vor(neu[neu.length-1],2500)
 },
 /** Holt eine Kachel nach vorn */
 vor(i,halt=7000){const k=this.karten.get(i);if(!k||k.weg)return;this.ziel=this.phi+kreis.kurz(kreis.VORN-this.phi-k.platz);this.halt=halt},
 weiter(d){const l=[...this.karten].filter(x=>!x[1].weg);if(!l.length)return;const j=l.map(([i,k])=>[i,Math.abs(kreis.kurz(kreis.VORN-this.phi-k.win))]).sort((a,b)=>a[1]-b[1])[0][0],o=ring();this.vor(o[(o.indexOf(j)+d+o.length)%o.length],9000)},
 schritt(jetzt){
  if(!this.an)return;this.raf=requestAnimationFrame(t=>this.schritt(t));if(document.hidden||!this.m){this.letzte=0;return}
  const dt=this.letzte?Math.min(.05,Math.max(0,(jetzt-this.letzte)/1000)):1/120;this.letzte=jetzt
  if(this.heim)return this.heimflug(dt)
  const {kurz,TAU,VORN,feder,weich}=kreis,n=kachelListe().length||1,ruhig=cfg.still
  this.mix+=(1-this.mix)*(1-Math.exp(-dt*3.2));if(ruhig)this.mix=1
  // Drehung
  const schaut=this.hover!==null&&jetzt-this.regung<9000||document.activeElement?.closest?.('#stage article'),grund=ruhig?0:TAU/86*cfg.speed/100
  if(this.zug?.dreht){}
  else if(this.ziel!==null){[this.phi,this.w]=ruhig?[this.ziel,0]:feder(this.phi,this.w,this.ziel,4.6,dt);if(Math.abs(this.phi-this.ziel)<.002&&Math.abs(this.w)<.01){this.ziel=null;this.w=0;this.halteBis=jetzt+(this.halt||0)}}
  else{
   const e=[...this.karten.values()].find(k=>!k.weg),takt=e?1-.3*Math.cos(n*(this.phi+e.platz-VORN)):1 // vorn verweilt jede Kachel einen Moment
   const soll=edit||schaut||jetzt<this.halteBis?0:grund*takt*(mood==='talk'||mood==='listen'?.4:$('#panel').open?.35:1);this.w+=(soll-this.w)*(1-Math.exp(-dt*(Math.abs(this.w)>grund*3?1.5:3.4)));this.phi+=this.w*dt}
  // Lange Antwort: Was vor dem Text schwebt, macht Platz
  const lang=st.dataset.antwort==='lang'?1:0;this.lesen+=(lang-this.lesen)*(1-Math.exp(-dt*5));const ruecken=mood==='talk'||mood==='listen'?.8:1;this.rueck=(this.rueck??1)+(ruecken-(this.rueck??1))*(1-Math.exp(-dt*3))
  for(const [i,k] of this.karten){
   if(this.zug?.i===i&&this.zug.ordnet){}else if(ruhig)k.win=k.platz;else [k.win,k.wv]=feder(k.win,k.wv,k.platz,5.2,dt)
   k.auf=k.weg?Math.max(0,k.auf-dt/.34):1;if(k.weg&&(k.auf<=0||ruhig)){this.raeume(k);k.e.hidden=true;this.karten.delete(i);wuchsO.unobserve(k.e);continue}
   if(k.ein<1){k.t+=dt;k.ein=Math.max(0,Math.min(1,(k.t-k.ab)/1.05))}
   const heiss=this.hover===i&&schaut?1:0;k.warm+=(heiss-k.warm)*(1-Math.exp(-dt*9))
   const u=this.phi+k.win,p=this.punkt(u),q=kreis.sanft(k.ein),d=p.d;let s=kreis.groesse(d,n)*(1+.045*k.warm),x=p.x,y=p.y-9*s,o=kreis.deckung(d)
   if(!ruhig)y+=Math.sin(jetzt*.00075+i*1.9)*3.2*s
   o=Math.max(o,k.warm*.96)*(1-(1-this.rueck)*(1-k.warm));if(this.lesen>.01)o*=1-this.lesen*.96*weich((d+.15)*2.2)*weich((.46-Math.abs(x-this.m.cx)/this.b)*9)
   if(q<1){const v=k.von||{x:this.m.cx,y:this.m.cy+this.m.ry*.9,s:.12};x=v.x+(x-v.x)*q;y=v.y+(y-v.y)*q-Math.sin(Math.PI*q)*(k.von?.03:.1)*this.h;s=v.s+(s-v.s)*q;o=k.von?(v.o??1)+(o-(v.o??1))*q:o*weich(k.ein*1.6)}
   const a=weich(k.auf);s*=.35+.65*a;o*=a;y-=(1-a)*18
   const dreh=ruhig?0:(k.von?.dreh||0)*(1-q)+Math.cos(u)*17*q+Math.max(-13,Math.min(13,-this.w*11))
   this.male(k,x,y,s,o,dreh,q<.6&&k.von?6:d<0&&k.warm<.5?0:4+Math.round((d+1)*3)+(k.warm>.5?1:0))
  }
 }
})
let dichteZeit;const dichteBald=()=>{clearTimeout(dichteZeit);dichteZeit=setTimeout(()=>{if(orbit.an&&!orbit.heim){orbit.dichte();orbit.vermiss()}},140)}
const wuchsO=new ResizeObserver(l=>{for(const x of l){const k=orbit.karten.get(kachelNr(x.target));if(k){k.b=x.target.offsetWidth;k.hoch=x.target.offsetHeight}}dichteBald()})
{ // Bedienung: ziehen dreht mit Schwung, Mausrad dreht, Klick holt nach vorn, Pfeiltasten blättern
 let klickAus=false
 const karteVon=e=>orbit.an&&e.target.closest?.('#stage article')
 st.addEventListener('pointerover',e=>{const a=karteVon(e);orbit.hover=a?kachelNr(a):null})
 st.addEventListener('pointerleave',()=>orbit.hover=null)
 let ox=-1,oy=-1;st.addEventListener('pointermove',e=>{if(e.clientX!==ox||e.clientY!==oy){ox=e.clientX;oy=e.clientY;orbit.regung=performance.now()}})
 st.addEventListener('pointerdown',e=>{klickAus=false;const a=karteVon(e);if(!a||e.button!==0||e.target.closest('input,select,textarea,.kweg'))return;const k=orbit.karten.get(kachelNr(a));if(k)orbit.zug={i:kachelNr(a),x:e.clientX,x0:e.clientX,y0:e.clientY,t:performance.now(),d:orbit.punkt(orbit.phi+k.win).d,id:e.pointerId,a}})
 window.addEventListener('pointermove',e=>{
  const z=orbit.zug;if(!z||!orbit.an)return;if(!(e.buttons&1))return los()
  if(!z.dreht&&!z.ordnet){if(Math.hypot(e.clientX-z.x0,e.clientY-z.y0)<6)return;klickAus=true;orbit.ziel=null;if(edit)z.ordnet=true;else z.dreht=true;document.body.classList.add('odreh');try{z.a.setPointerCapture(z.id)}catch{}}
  const jetzt=performance.now(),m=orbit.m
  if(z.ordnet){const k=orbit.karten.get(z.i),u=Math.atan2((e.clientY-m.cy)/m.ry,(e.clientX-m.cx)/m.rx);k.win+=kreis.kurz(u-orbit.phi-k.win);k.wv=0;umsortieren(z.i);return}
  const dphi=-(e.clientX-z.x)/m.rx/Math.max(.45,Math.abs(z.d))*(z.d<-.1?-1:1),dt=Math.max(.004,(jetzt-z.t)/1000);orbit.phi+=dphi;orbit.w+=(Math.max(-5,Math.min(5,dphi/dt))-orbit.w)*Math.min(1,dt*22);z.x=e.clientX;z.t=jetzt
 })
 function los(){const z=orbit.zug;orbit.zug=null;document.body.classList.remove('odreh');if(!z)return;if(z.dreht&&performance.now()-z.t>90)orbit.w=0;if(z.ordnet){const k=orbit.karten.get(z.i);k.platz=k.win+kreis.kurz(k.platz-k.win);orbit.dichte();orbit.vermiss();save()}}
 window.addEventListener('pointerup',los);window.addEventListener('pointercancel',los)
 function umsortieren(i){
  const l=ring(),k=orbit.karten.get(i),n=l.length,j=l.indexOf(i),abstand=kreis.kurz(k.win-k.platz);if(Math.abs(abstand)<Math.PI/n*1.05||n<2)return
  const o=(j+Math.sign(abstand)+n)%n,b=orbit.karten.get(l[o]);[l[j],l[o]]=[l[o],l[j]];ringSetzen(l);const p=k.platz;k.platz=k.platz+Math.sign(abstand)*kreis.TAU/n;b.platz=b.win+kreis.kurz(p-b.win)
 }
 st.addEventListener('click',e=>{
  if(klickAus){klickAus=false;e.stopPropagation();e.preventDefault();return}
  const a=karteVon(e);if(!a||edit||e.target.closest('.kweg'))return;const i=kachelNr(a),k=orbit.karten.get(i),d=k?orbit.punkt(orbit.phi+k.win).d:1
  if(d<-.02){e.stopPropagation();e.preventDefault();orbit.vor(i,9000)}else if(d<.9&&!e.target.closest('button,input,label,a'))orbit.vor(i,9000)
 },true)
 st.addEventListener('wheel',e=>{
  if(!orbit.an||e.target.closest('dialog,#answer'))return;const a=e.target.closest('article');if(a&&a.scrollHeight>a.clientHeight+3&&(e.deltaY>0?a.scrollTop+a.clientHeight<a.scrollHeight-1:a.scrollTop>0))return
  orbit.ziel=null;orbit.halteBis=0;orbit.regung=0;orbit.w=Math.max(-4.5,Math.min(4.5,orbit.w+(Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX)*(e.deltaMode?16:1)*.0045))
 },{passive:true})
 window.addEventListener('keydown',e=>{if(!orbit.an||$('#panel').open||e.target.closest?.('input,select,textarea')||e.ctrlKey||e.altKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();orbit.weiter(e.key==='ArrowRight'?1:-1)}})
}
document.head.insertAdjacentHTML('beforeend',`<style>
#stage article[hidden]{display:none!important}
#stage[data-orbit] aside{display:contents}
#stage[data-orbit] article{position:absolute!important;left:0!important;top:0!important;width:23%!important;height:auto!important;max-height:35vh!important;margin:0;transform-style:flat;transform-origin:50% 100%;will-change:transform,opacity;resize:none!important;cursor:grab;touch-action:none;transition:border-color .3s,box-shadow .3s;animation:none;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:inset 0 1px 1px #ffffff38,inset 0 -2px 8px #b4e5ff14,0 18px 34px #01041680}
#stage[data-orbit] :is(article,#nie){background-color:rgb(8 17 40 / var(--opacity,.9))!important}#stage.kruhe aside,#stage[data-orbit] aside,#stage.kruhe article,#stage.kruhe article:before,#stage.kruhe article:after{transition:none!important}#stage[data-orbit] article:after{animation:none}
#stage[data-orbit] article.flash{animation:oleuchten 2.2s ease}@keyframes oleuchten{25%,65%{border-color:var(--t);box-shadow:0 0 0 1px var(--t),0 0 44px color-mix(in srgb,var(--t) 45%,transparent)}}
body.odreh,body.odreh *{cursor:grabbing!important;user-select:none}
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
#anordnung{margin:0;padding:.22em;border:1px solid #ffffff1f;background:#0a142c8c}#anordnung:before{inset:.22em 50% .22em .22em}#anordnung button{padding:.42em .95em;font-size:.93em}#anordnung[hidden]{display:none}@media(max-width:900px){#anordnung{display:none}}
.kgalerie{display:grid;grid-template-columns:repeat(auto-fill,minmax(15.5em,1fr));gap:.6em;margin:.8em 0 1.1em;max-height:52dvh;overflow:auto;scrollbar-width:thin;padding:2px}
#content .kgalerie button{display:flex;justify-content:flex-start;gap:.8em;text-align:left;padding:.8em .9em;border:1px solid #ffffff1f;background:#ffffff08;border-radius:14px}.kgalerie span{flex:1;min-width:0}.kgalerie b{display:block;font-weight:550}.kgalerie small{display:block;line-height:1.3}.kgalerie button>svg{color:var(--a)}
#content .kgalerie button:hover{background:#ffffff14;color:inherit}#content .kgalerie [aria-pressed=true]{border-color:color-mix(in srgb,var(--a) 70%,transparent);background:color-mix(in srgb,var(--a) 14%,transparent)}
.kan{display:grid;place-items:center;width:1.75em;height:1.75em;border-radius:50%;border:1px solid #ffffff38;flex:none}.kan svg{width:1em;height:1em}.kan svg:last-child,[aria-pressed=true]>.kan svg:first-child{display:none}[aria-pressed=true]>.kan svg:last-child{display:block}[aria-pressed=true]>.kan{background:var(--a);color:#10203a;border-color:transparent}
</style>`)
ordne();knopfStand();if(orbitGeht())orbit.beginne(new Map(),false);layout();for(const i of kachelListe())ZEICHNE[i]?.();kachelFrisch()
