// Laute, Zeitachse und Mimikkurven: rein rechnerisch, ohne Browser und ohne Kosten
const test=require('node:test'),eq=require('node:assert/strict'),L=require('../app/laute.js')
const laute=w=>L.wortLaute(w).map(x=>x[0]).join(''),{IX}=L
const zeit=(t,d=.075)=>({z:[...t],a:[...t].map((_,i)=>i*d),e:[...t].map((_,i)=>i*d+d)})
const baue=(t,d=.075)=>L.rechne({zeiten:zeit(t,d),dauer:t.length*d}),bei=(x,t,k)=>L.lies(x,t,new Float32Array(L.N))[IX[k]]
/** Künstliche Stimme: Silben als Ton, m und Pausen leise. Reicht, um die Ausrichtung am Ton zu prüfen. */
function ton(teile,sr=16000){const a=[];for(const [d,p,f,rausch] of teile)for(let i=0;i<d*sr;i++){const t=i/sr;a.push(p*(rausch?(Math.random()*2-1):(Math.sin(2*Math.PI*f*t)+.5*Math.sin(2*Math.PI*f*5*t))/1.5))}return Float32Array.from(a)}

test('Deutsche Lautschrift',()=>{
 for(const [w,s] of [['mama','mAmA'],['schule','Sul@'],['ich','IC'],['ach','ax'],['nacht','naxt'],['fünf','fYnf'],['vögel','f2g@l'],['heute','hOYt@'],['blumen','blum@n'],['spiel','Spil'],['uhr','u6'],['boss','bOs'],['friday','fraIdEI'],['quatsch','kvatS'],['zeit','tsaIt']])eq.equal(laute(w),s,w)
})
test('Zahlen, Uhrzeiten, Abkürzungen und der Name bekommen Laute',()=>{
 eq.equal(L.zahlText('42'),'zweiundvierzig');eq.equal(L.zahlText('15:30'),'fünfzehn uhr dreißig');eq.equal(L.zahlText('21,5'),'einundzwanzig komma fünf');eq.equal(L.zahlText('3.500'),'dreitausendfünfhundert')
 const s=t=>L.textLaute(t).laute.map(x=>x.l).join('');eq.equal(s('F.R.I.D.A.Y.'),s('Friday'));eq.equal(s('KI'),'kAi');eq.ok(s('15 %').length>10)
})
test('Buchstabenzeiten: geordnet, in den Grenzen, kaputte Zeiten ergeben null',()=>{
 const t='Guten Abend, Boss. Alle Systeme sind online. Es ist 15:30 Uhr.',q=L.ausZeiten(zeit(t)).laute;let v=0;for(const x of q){eq.ok(x.von>=v-1e-9&&x.bis>=x.von&&x.bis<=t.length*.075+1e-9);v=x.bis}
 for(const x of [null,{},{z:['a'],a:[],e:[]},{z:['a'],a:[NaN],e:[1]}])eq.equal(L.ausZeiten(x),null)
})
test('m, b und p schließen beide Lippen vollständig, auch bei schnellem Sprechen',()=>{
 for(const d of [.045,.075,.11])for(const t of ['Mama bringt Papa Blumen','Bitte komm am Abend zum Bahnhof']){const x=baue(t,d),z=x.laute.filter(l=>l.zuVon);eq.ok(z.length>3)
  for(const l of z)for(let u=l.zuVon+.003;u<=l.zuBis-.003;u+=.002)eq.ok(bei(x,u,'spalt')<.05,t+' '+l.l+' bei '+u.toFixed(3)+': '+bei(x,u,'spalt'))
  for(const l of z)eq.ok(bei(x,(l.zuVon+l.zuBis)/2,'druck')>.6)}
})
test('Der Kiefer darf beim Lippenschluss noch auslaufen',()=>{const x=baue('Mama'),l=x.laute.filter(l=>l.l==='m')[1];eq.ok(bei(x,(l.zuVon+l.zuBis)/2,'kiefer')>.12)})
test('F und W: Unterlippe an die Schneidezähne, Mund fast zu',()=>{const x=baue('Fünf flinke Vögel',.09);for(const l of x.laute.filter(l=>l.l==='f'||l.l==='v')){const m=(l.von+l.bis)/2;eq.ok(bei(x,m,'fv')>.9);eq.ok(bei(x,m,'spalt')<6.5);eq.ok(bei(x,m,'zahn')>.6)}})
test('O und U runden, I wird breit, die Rundung kommt schon vor dem Vokal',()=>{
 const m=(x,l,n=0)=>{const q=x.laute.filter(y=>y.l===l)[n];return (q.von+q.bis)/2},x=baue('Iris und Udo',.1);eq.ok(bei(x,m(x,'u'),'rund')>.75);eq.ok(bei(x,m(x,'o'),'rund')>.7);eq.ok(bei(x,m(x,'i'),'breit')>.5&&bei(x,m(x,'i'),'rund')<.15)
 const y=baue('hatuuu',.1);eq.ok(bei(y,.27,'rund')>.25)
})
test('A öffnet weiter als E, E weiter als S',()=>{const g=(w,l)=>{const x=baue(w,.1),q=x.laute.find(y=>y.l===l);return bei(x,(q.von+q.bis)/2,'spalt')};eq.ok(g('sagen','A')>g('geben','e')+3);eq.ok(g('geben','e')>g('essen','s')+1)})
test('Keine Sprünge zwischen Mundformen, Anfang und Ende in Ruhe',()=>{const x=baue('Guten Abend, Boss. Alle Systeme sind online.');for(let i=1;i<x.n;i++)for(const k of ['spalt','rund','breit','druck'])eq.ok(Math.abs(x.k[i*x.N+IX[k]]-x.k[(i-1)*x.N+IX[k]])<(k==='spalt'?2.6:.17),k);for(const i of [0,x.n-1])for(let k=0;k<(i?L.LANGSAM:x.N);k++)eq.ok(Math.abs(x.k[i*x.N+k])<.06)}) // Mimik und Kopf klingen erst danach aus, siehe gesicht.test.cjs
test('Ausrichtung am Ton findet Silben und Pause',()=>{
 const pcm=ton([[.12,.004,120],[.09,.12,110],[.16,.5,700/5],[.09,.12,110],[.18,.5,700/5],[.5,.002,100],[.09,.12,110],[.2,.5,700/5],[.12,.004,120]]),x=L.rechne({pcm,sr:16000,dauer:pcm.length/16000,text:'Mama. Ma.'})
 eq.equal(x.art,'ton');eq.equal(x.pausen.length,1);const [a,b]=x.pausen[0];eq.ok(a>.58&&a<.78&&b>1.0&&b<1.22,a+' '+b);eq.ok(bei(x,(a+b)/2,'laut')<.05)
})
test('Nur Pegel: dezenter Kiefer, keine erfundenen Laute',()=>{const pcm=ton([[.3,.5,140],[.2,.002,140],[.3,.5,140]]),x=L.rechne({pcm,sr:16000,dauer:.8});eq.equal(x.art,'pegel');let g=0,r=0;for(let t=0;t<.8;t+=.01){g=Math.max(g,bei(x,t,'spalt'));r=Math.max(r,bei(x,t,'rund'))}eq.ok(g>1&&g<9);eq.ok(r<.2)})
test('Gruß lächelt, Meldung bleibt ruhig, Frage hebt die Brauen',()=>{
 const spitze=(t,k)=>{const x=baue(t);let m=0;for(let u=-.2;u<x.dauer+.4;u+=.01)m=Math.max(m,bei(x,u,k));return m}
 eq.ok(spitze('Guten Abend, Boss.','grinsen')>.7);eq.ok(spitze('Der Speicher ist fast voll.','grinsen')<.02);eq.ok(spitze('Der Download hat einen Fehler gemeldet.','ernst')>.25)
 eq.ok(spitze('Was kann ich heute für dich tun?','frage')>.9);eq.equal(spitze('Das ist fertig.','frage'),0)
})
test('Jede Äußerung bekommt eigene Kurven',()=>{const a=L.rechne({text:'Alles klar, das mache ich gern für dich.',salz:1}),b=L.rechne({text:'Alles klar, das mache ich gern für dich.',salz:2});eq.notDeepEqual([...a.k],[...b.k]);eq.equal(a.art,'stumm')})
test('Mikrofontest: übersteuert, Nebengeräusch und gut werden am rohen Ton unterschieden',()=>{
 const q=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/friday-bridge.js'),'utf8').replace(/\r/g,''),a=q.indexOf('F.rohBlock='),b=q.indexOf('async function rohAn');const F={};new Function('F',q.slice(a,b))(F)
 const bl=(l,g=.002)=>F.rohBlock(Float32Array.from({length:4096},(_,i)=>Math.max(-1,Math.min(1,l*Math.sin(i/9)+g*Math.sin(i*2.7))))),z=(l,g)=>[...Array(12)].map((_,i)=>bl(i%3?l:0,g))
 eq.equal(F.rohUrteil(z(.4)),'gut');eq.equal(F.rohUrteil(z(1.6)),'laut');eq.equal(F.rohUrteil(z(.4,.06)),'rauschen');eq.equal(F.rohUrteil(z(1.6).slice(0,5)),'')
})
test('Deutliche Aussprache: Vokale öffnen den Mund sichtbar, der Kiefer geht mit, Rundes bleibt rund, i macht die Wangen voll',()=>{
 const max=(w,l,k)=>{const x=L.rechne({text:w,salz:1}),q=x.laute.find(y=>y.l===l);let m=-9;for(let t=q.von;t<=q.bis;t+=.005)m=Math.max(m,bei(x,t,k));return m}
 eq.ok(max('Aber ja','A','spalt')>17);eq.ok(max('Aber ja','A','kieferMasse')>.6);eq.ok(max('Danke','a','spalt')>11);eq.ok(max('so gut','o','rund')>.85);eq.ok(max('viele','i','wange')>max('gut','u','wange')+.05)
})
