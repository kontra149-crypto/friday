// Mein Tag und Team: Uhr auf der Lichtbahn, Einträge, Plätze, Befehle, Live-Stand
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const lies=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),q=lies('app/tag.js'),kk=lies('app/kacheln.js')
const teil=(t,a,b)=>{const i=t.indexOf(a),j=t.indexOf(b,i);eq.ok(i>=0&&j>i,a);return t.slice(i,j)}
function welt(mehr={}){
 const k=vm.createContext({URL,cfg:{mode:0,events:[],tasks:[],city:''},icons:{},window:{},console,FL:()=>k.live,OHNE:'Gibt es im installierten Friday.',leiste(){},setTimeout,clearTimeout,mode(i){k.cfg.mode=i},ringZeige(w){k.cfg.mode=1;k.tag.sicht=w},tag:{sicht:'tag',punkte:new Map(),leute:new Map(),zeige(w){k.tag.sicht=w},frisch(){}},...mehr})
 vm.runInContext(teil(kk,'const kreis=','// ============================================================ Katalog')+teil(q,'const uhr=','async function tagWetter')+teil(q,'const ROLLE=',"window.addEventListener('friday-nachricht'")+teil(q,'function tagBefehl','// ============================================================ Bedienung')+';this.kreis=kreis;this.uhr=uhr;this.liste=tagListe;this.daten=tagDaten;this.team=team;this.befehl=tagBefehl;this.leer=tagLeer;this.feiertag=feiertag',k);return k
}
const {uhr,kreis}=welt(),H=3600000
test('Zeitskala: vorn ist jetzt, rechts kommt, links war, ohne Knick',()=>{
 eq.equal(uhr.winkel(0),Math.PI/2);const m=kreis.mass(1920,1080,300);eq.ok(kreis.punkt(m,uhr.winkel(2)).x>m.cx+100);eq.ok(kreis.punkt(m,uhr.winkel(-2)).x<m.cx-100)
 let a=uhr.winkel(-uhr.ZURUECK),va=null;for(let h=-uhr.ZURUECK+.01;h<=uhr.VOR;h+=.01){const w=uhr.winkel(h),v=a-w;eq.ok(v>0);if(va!==null)eq.ok(Math.abs(v-va)<.00002,'Knick bei '+h);va=v;a=w}
 eq.ok(uhr.winkel(-uhr.ZURUECK)-uhr.winkel(uhr.VOR)<Math.PI*2*.72,'hinter dem Kopf bleibt frei');eq.equal(uhr.sicht(0),1);eq.equal(uhr.sicht(uhr.VOR),0);eq.equal(uhr.sicht(-uhr.ZURUECK),0)
})
test('Bahn liegt in jedem Fenster zwischen Kopfleiste und Begrüßung',()=>{for(const [b,h] of [[1100,700],[1500,910],[1920,1080],[2560,1440],[3440,1440]]){const m=kreis.mass(b,h,300);for(let u=0;u<Math.PI*2;u+=.05){const p=kreis.punkt(m,u);eq.ok(p.x>20&&p.x<b-20&&p.y>h*.3&&p.y<h*.69)}}})
test('Kärtchen verdecken sich nie, Überzähliges bleibt ein Punkt',()=>{
 for(let n=1;n<40;n++){const l=Array.from({length:n},(_,i)=>({x:1300+(i*97)%420,y:700-(i*31)%200,b:220,h:70,rang:i,stufe:i%5}));uhr.stapel(l,960,1920,130);const da=l.filter(k=>k.neu!==null).map(k=>({x0:k.x-110,x1:k.x+110,y1:k.y-k.neu*78,y0:k.y-k.neu*78-70}));eq.ok(da.length>0);da.forEach((a,i)=>da.slice(0,i).forEach(b=>eq.ok(a.x1<=b.x0||b.x1<=a.x0||a.y1<=b.y0||b.y1<=a.y0)))}
 const l=[{x:960,y:700,b:200,h:70,rang:0},{x:970,y:700,b:200,h:70,rang:1},{x:980,y:700,b:200,h:70,rang:2}];uhr.stapel(l,960,1920,130);eq.deepEqual(l.map(k=>k.neu),[0,1,null],'vor Fridays Gesicht wird nicht gestapelt')
})
test('Zeitangaben auf Deutsch',()=>{
 const j=+new Date('2026-12-25T14:00');for(const [m,t] of [[0,'jetzt'],[1,'in 1 Minute'],[45,'in 45 Minuten'],[120,'in 2 Stunden'],[-180,'vor 3 Stunden'],[60*50,'in 2 Tagen']])eq.equal(uhr.abstand(j+m*60000,j),t)
 eq.equal(uhr.tagName(j,j),'Heute');eq.equal(uhr.tagName(j+11*H,j),'Morgen');eq.equal(uhr.tagName(j-20*H,j),'Gestern');eq.equal(uhr.tagName(j+48*H,j),'Sonntag');eq.equal(uhr.hm(j+5*60000),'14:05')
})
test('Routinen: nur an ihren Tagen, zur richtigen Uhrzeit, auch über die Zeitumstellung',()=>{
 const j=+new Date('2026-12-25T14:00');eq.equal(uhr.wiederholt('18:00','',j,0,6).length,7);const w=[...uhr.wiederholt('07:30','01234',j,0,6)].map(t=>new Date(t));eq.equal(w.length,5);w.forEach(d=>{eq.ok(d.getDay()>0&&d.getDay()<6);eq.equal(d.getHours()*60+d.getMinutes(),450)})
 eq.equal(uhr.wiederholt('','',j).length,0);eq.equal(uhr.wiederholt('99','',j).length,0);const z=+new Date('2026-03-28T12:00');for(const t of uhr.wiederholt('09:00','',z,0,3))eq.equal(new Date(t).getHours(),9)
})
test('Regen: zusammenhängende Stunden, unwahrscheinlicher Regen zählt nicht',()=>{
 const h=[3,61,61,3,61,95,3].map((code,i)=>({t:i*H,code,p:i===4?20:80})),r=uhr.regen(h);eq.equal(r.length,2);eq.deepEqual([r[0].von,r[0].bis,r[0].gewitter],[H,3*H,false]);eq.equal(r[1].gewitter,true);eq.equal(uhr.regen([]).length,0)
})
test('Einträge: Termine, Kalender ohne Doppelte, Timer, Erinnerungen und Wetter, nach Zeit sortiert',()=>{
 const j=+new Date('2026-12-25T14:00'),k=welt({window:{fridayLive:{kalender:[{txt:'zahnarzt',at:'2026-12-25T16:15'},{txt:'Weihnachten',at:'2026-12-25T00:00',ganz:true},{txt:'Büro',at:'2026-12-25T17:00'}]}}})
 k.cfg.events=[{txt:'Zahnarzt',at:'2026-12-25T16:15'},{txt:'kaputt',at:'quatsch'}];k.daten.timer=[{id:1,name:'10 Minuten',faellig:j/1000+600}];k.daten.routinen=[{id:2,name:'Erinnerung Tabletten',zeit:'18:00',tage:'4'},{id:3,name:'Feierabend',zeit:'17:30',tage:'0'}];k.daten.wetter={regen:[{von:j-H,bis:j+H,p:90},{von:j+5*H,bis:j+6*H,p:60,schnee:true},{von:j-9*H,bis:j-8*H,p:90}]}
 const l=k.liste(j).filter(x=>Math.abs(x.t-j)<12*H);eq.deepEqual([...l.map(x=>x.art+' '+x.txt)],['regen Regen bis etwa 15 Uhr','timer Timer 10 Minuten','termin Zahnarzt','kalender Büro','erinnerung Tabletten','schnee Schnee ab 19 Uhr'])
})
test('Team: nur echte Angaben, Agenten auf Deutsch, Recherche mit gezählten Seiten',()=>{
 const k=welt();k.team.lauf={type:'agenten',aktiv:true,auftrag:'x',schritte:[{agent:'Research',auftrag:'a',status:'fertig'},{agent:'Finanzen',auftrag:'b',status:'läuft'},{agent:'Neu',auftrag:'c',status:'wartet'}]};eq.deepEqual([...k.team.liste().map(x=>x.name+' '+x.status)],['Recherche fertig','Finanzen läuft','Neu wartet']);eq.equal(k.team.satz(),'1 von 3 Schritten fertig.')
 k.team.lauf={type:'recherche',aktiv:true,thema:'Laptops?',suchen:2,seiten:1,schritte:[{art:'suche',text:'a'},{art:'suche',text:'b'},{art:'liest',text:'https://www.heise.de/x'}]};eq.deepEqual([...k.team.liste().map(x=>x.status)],['fertig','läuft','wartet']);eq.match(k.team.liste()[0].text,/^2 Suchen, zuletzt „b“/);eq.equal(k.team.liste()[1].text,'1 Seite, zuletzt heise.de')
 k.team.lauf={type:'agenten',aktiv:true,auftrag:'Fehler suchen',wer:'Codex',schritte:[{agent:'Codex',auftrag:'Liest main.py',status:'läuft'}]};eq.equal(k.team.liste().length,1);eq.equal(k.team.liste()[0].text,'Liest main.py');eq.ok(!/Math\.random/.test(q))
 k.team.lauf=null;k.live={status:{einstellungen:{ki_anbieter:'gpt'},schluessel:{openai:true,google:false,anthropic:true},agenten_da:{codex:true,claude:false},gehirn:[]}};eq.deepEqual([...k.team.liste().map(x=>x.name)],['ChatGPT','Claude','Codex'],'nur Eingerichtetes, die gewählte KI zuerst')
})
test('Plätze fürs Team: vorn in der Mitte bleibt frei, niemand hinter dem Kopf',()=>{for(let n=1;n<=8;n++){const p=[...uhr.plaetze(n)];eq.equal(p.length,n);p.forEach((u,i)=>{eq.ok(Math.abs(u-Math.PI/2)>.27);eq.ok(Math.abs(u-Math.PI/2)<2.35);if(i)eq.ok(p[i-1]-u>.5)})}})
test('Befehle: Mein Tag und Team, anderes bleibt unberührt',()=>{
 for(const [t,w] of [['Mein Tag','tag'],['Zeig mir meinen Tag','tag'],['Orbit','tag'],['Zeige den Tagesring','tag'],['Zeig mir mein Team','team'],['Team anzeigen','team']]){const k=welt();eq.equal(typeof k.befehl(t),'string',t);eq.equal(k.cfg.mode,1,t);eq.equal(k.tag.sicht,w,t)}
 for(const t of ['Team, plane meinen Umzug','Team abbrechen','Wie wird mein Tag morgen','Was steht heute an?','Timer auf 5 Minuten'])eq.equal(welt().befehl(t),null,t)
})
test('Leerer Ring: Felder zum Anklicken, mit Einträgen nicht, Kalender nur wenn keiner verbunden ist',()=>{
 const j=+new Date('2026-12-25T15:08'),k=welt();eq.deepEqual([...k.leer([],j).map(x=>x.txt)],['Termin eintragen','Erinnerung anlegen']);k.live={status:{schluessel:{}}};const l=k.leer([{art:'regen',t:j+H}],j);eq.deepEqual([...l.map(x=>x.tu)],['termin','erinnerung','kalender']);eq.equal(l[0].unter,'17:00 · noch frei');l.forEach(x=>eq.ok(x.t>j&&new Date(x.t).getMinutes()===0))
 k.live.status.schluessel.outlook=true;eq.equal(k.leer([],j).length,2);eq.equal(k.leer([{art:'termin',t:j+3*H}],j).length,0);eq.equal(k.leer([{art:'termin',t:j-3*H}],j).length,2)
})
test('Tag und Nacht: Sonnenzeiten stimmen ungefähr für Deutschland',()=>{
 for(const [d,a,b] of [['2026-12-21',8.3,16.3],['2026-06-21',5.1,21.5]]){const [x,y]=uhr.sonne(+new Date(d+'T12:00'),0,0)[0],h=t=>new Date(t).getHours()+new Date(t).getMinutes()/60,ort=Intl.DateTimeFormat().resolvedOptions().timeZone;if(!/Berlin/.test(ort))continue;eq.ok(Math.abs(h(x)-a)<.5&&Math.abs(h(y)-b)<.5,d)}
 const s=[[10*H,18*H]];eq.equal(uhr.hell(14*H,s),1);eq.equal(uhr.hell(3*H,s),0);eq.equal(uhr.hell(10*H,s),.5);let v=0;for(let t=8*H;t<12*H;t+=60000){const x=uhr.hell(t,s);eq.ok(x>=v&&x-v<.05);v=x}
})
test('Feiertage, auch die beweglichen',()=>{const k=welt();for(const [d,n] of [['2026-12-25','1. Weihnachtstag'],['2026-04-03','Karfreitag'],['2026-04-05','Ostersonntag'],['2027-03-29','Ostermontag'],['2026-05-14','Christi Himmelfahrt'],['2026-05-25','Pfingstmontag'],['2026-12-27','']])eq.equal(k.feiertag(+new Date(d+'T10:00')),n,d)})
test('Eingebunden, Fremdtext maskiert, keine Fenster über dem Ring',()=>{
 const h=lies('app/index.html'),b=lies('app/friday-bridge.js');eq.ok(h.indexOf('<script src="kacheln.js">')<h.indexOf('<script src="tag.js">'));eq.match(lies('main.cjs'),/executeJavaScript\(fs\.readFileSync\(path\.join\(__dirname,'app','friday-bridge\.js'/);for(const x of [/nav \[data-w\]/,/data-w=team/])eq.match(q,x);eq.ok(!/kschalter/.test(q),'kein Schalter mehr unten links');eq.ok(!/max-width:1000px\)\{nav button span/.test(h),'Reiter behalten ihre Namen');eq.match(h,/orbit\.zeichne\?\.\(ctx/);eq.match(h,/setInterval\(\(\)=>clock\(\),15000\)/)
 eq.match(b,/\n if\(n\.zeigen\|\|\$\('#panel'\)\.open&&\$\('#teamliste'\)\)\{/);eq.match(b,/if\(neu&&!zeigen\)return/);
 // nirgends: Quellen und Ergebnisse gehen nie direkt auf, sie melden sich als Knopf
 eq.match(b,/u\.aktion==='quellen'\)biete\(/);eq.match(b,/u\.aktion==='ergebnis'\)biete\(/);for(const x of ['x.txt','x.name','k.name','k.text','cfg.city'])for(const m of q.matchAll(new RegExp("'\\+([\\w(]*"+x.replace('.','\\.')+")\\b[^']*\\+'<",'g')))eq.ok(m[1].startsWith('esc(')||/^I\(/.test(m[1]),m[0])
})
