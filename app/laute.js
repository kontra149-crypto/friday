// Aus Text und Ton werden Laut- und Mimikkurven: für jede Äußerung neu, einmal vorab berechnet, danach nur noch
// an der hörbaren Stelle abgelesen. Dadurch hängt nichts an der Bildrate, und nach einem Sprung stimmt sofort alles.
// Läuft im Hintergrund-Thread (mimik.js startet ihn) und in den Tests unter Node. Maße: Punkte im Porträt der Vorlage.
function lauteModul(){
'use strict'
const RATE=200,VOR=.3,NACH=.6
const KANAL=['kiefer','rundWeich','breitWeich','druck','spalt','hoehe','betont','kraft','reibung','fv','spitze','ruecken','vorschub','rund','breit','zahn',
 'traegSpalt','rundOben','rundUnten','kontakt','kieferMasse','kieferWange','wange','kinn','laut','atem','grinsen','waerme','brauen','ernst','zuhoeren','loesen','vorbereiten','drehen','nicken','neigen','blickX','blickY','neigung','frage']
const N=KANAL.length,IX=Object.fromEntries(KANAL.map((k,i)=>[k,i])),LANGSAM=IX.grinsen

// ---- Laute. g Lippenspalt, r Rundung, w Breite: [Ziel, Durchsetzung]. z Zahnanteil, t Zungenspitze, d Zungenrücken, ms übliche Dauer
const L={
 a:{g:[19,1.15],r:[.03,.6],w:[.22,.6],z:.82,ms:75,ak:'a'},A:{g:[23,1.3],r:[.04,.7],w:[.2,.6],z:.85,ms:125,ak:'a'},
 E:{g:[14,1.15],r:[0,.6],w:[.5,.9],z:.95,ms:75,ak:'e'},e:{g:[9.2,1.1],r:[0,.8],w:[.78,1.1],z:1,ms:110,ak:'i'},
 '@':{g:[6,0.5],r:[.06,.2],w:[.17,.3],z:.72,ms:48,ak:'e'},'6':{g:[10.5,0.7],r:[.05,.25],w:[.15,.3],z:.78,ms:62,ak:'a'},
 I:{g:[8,1],r:[0,.7],w:[.62,1],z:1,ms:60,ak:'i'},i:{g:[7.2,1.1],r:[0,.9],w:[.9,1.3],z:1,ms:100,ak:'i'},
 O:{g:[16.5,1.15],r:[.78,1.5],w:[0,.8],z:.34,ms:75,ak:'o'},o:{g:[12.5,1.2],r:[1,1.8],w:[0,.9],z:.25,ms:115,ak:'o'},
 U:{g:[8.6,1.05],r:[.86,1.6],w:[0,.9],z:.17,ms:60,ak:'u'},u:{g:[7,1.15],r:[1.06,2],w:[0,1],z:.11,ms:105,ak:'u'},
 Y:{g:[7.4,1],r:[.82,1.6],w:[.08,.7],z:.3,ms:60,ak:'i',d:.4},y:{g:[6.4,1.1],r:[1,1.9],w:[.05,.8],z:.24,ms:100,ak:'i',d:.45},
 9:{g:[13,1.1],r:[.7,1.4],w:[.06,.6],z:.42,ms:75,ak:'e',d:.2},2:{g:[9.6,1.1],r:[.94,1.8],w:[.03,.7],z:.3,ms:110,ak:'e',d:.25},
 p:{zu:1,g:[4.5,.55],r:[.1,.2],w:[0,.2],z:.3,ms:78,ak:'stop'},b:{zu:1,g:[4.8,.55],r:[.1,.2],w:[0,.2],z:.3,ms:62,ak:'stimm'},m:{zu:1,g:[4.8,.55],r:[.1,.2],w:[0,.2],z:.3,ms:72,ak:'nasal'},
 f:{fv:1,g:[3.5,3.2],r:[.1,.4],w:[.18,.6],z:1,ms:88,ak:'f'},v:{fv:1,g:[3.7,2.8],r:[.1,.4],w:[.18,.5],z:1,ms:60,ak:'v'},
 t:{g:[3.4,1.15],r:[0,.12],w:[.24,.35],z:.85,t:.95,ms:62,ak:'stop'},d:{g:[3.7,1.05],r:[0,.12],w:[.22,.3],z:.82,t:.9,ms:48,ak:'stimm'},
 n:{g:[3.5,0.95],r:[.02,.12],w:[.12,.25],z:.6,t:.78,ms:58,ak:'nasal'},l:{g:[5,0.9],r:[0,.15],w:[.24,.35],z:.76,t:1,ms:54,ak:'liquid'},
 s:{g:[2.7,2.2],r:[.02,.5],w:[.42,.9],z:1,t:.5,d:.3,ms:88,ak:'zisch'},z:{g:[2.9,2],r:[.02,.5],w:[.4,.8],z:1,t:.5,d:.3,ms:66,ak:'zisch'},
 S:{g:[4.4,1.8],r:[.6,1.7],w:[0,.7],z:.9,t:.3,d:.35,ms:92,ak:'sch'},C:{g:[4.2,1.3],r:[.06,.4],w:[.34,.7],z:.88,d:.7,ms:78,ak:'sch'},
 x:{g:[6,0.55],r:[.05,.15],w:[.05,.15],z:.6,d:.75,ms:76,ak:'h'},k:{g:[4.8,0.6],r:[0,.08],w:[.1,.12],z:.6,d:.85,ms:68,ak:'stop'},g:{g:[5,0.55],r:[0,.08],w:[.1,.12],z:.6,d:.8,ms:52,ak:'stimm'},
 N:{g:[4.4,0.6],r:[0,.08],w:[.1,.12],z:.55,d:.85,ms:66,ak:'nasal'},r:{g:[5.6,0.45],r:[.04,.1],w:[.08,.12],z:.6,d:.5,ms:50,ak:'liquid'},
 h:{g:[6.5,.15],r:[0,.03],w:[0,.03],z:.4,ms:46,ak:'h'},j:{g:[4.8,0.9],r:[0,.4],w:[.62,.8],z:.95,d:.6,ms:50,ak:'i'},
 _:{g:[0,1],r:[.03,.5],w:[0,.5],z:.15,ms:0,ak:'_'}}
const VOKAL=/[aeiouäöüy]/,LANG={a:'A',e:'e',i:'i',o:'o',u:'u','ä':'E','ö':'2','ü':'y',y:'y'},KURZ={a:'a',e:'E',i:'I',o:'O',u:'U','ä':'E','ö':'9','ü':'Y',y:'Y'}
const KURZWORT=new Set('an am ab in im ist hat das was mit bin um es ob von vom zum zur hab bis des man wen den dem der wer her er ihn hin ich mich dich sich noch doch auch nicht und uns plus weg'.split(' ')),LANGCH=/^(?:nach|hoch|buch|such|tuch|besuch|versuch|sprach|gesprach|spräch)/
const FREMD={friday:'fraIdEI',online:'OnlaIn',offline:'OflaIn',okay:'okEI',ok:'okEI',team:'tim',computer:'kOmpjut6',update:'apdEIt',updates:'apdEIts',download:'daUnlOUt',downloads:'daUnlOUts',discord:'dIskOrt',windows:'vIndOUs',chrome:'krOUm',
 whatsapp:'vOtsEp',spotify:'spOtifaI',youtube:'jutjup',google:'gugl',gaming:'gEImIN',design:'dizaIn',code:'kOUt',browser:'braUz6',screenshot:'skrinSOt',playlist:'plEIlIst',app:'Ep',apps:'Eps',claude:'klOt',laptop:'lEptOp',musik:'muzik',steam:'stim',mail:'mEIl',mails:'mEIls',outlook:'aUtlUk',internet:'Int6nEt',
 system:'zystem',systeme:'zysteme',job:'dSOp',chat:'tSEt',orange:'orONS@',lina:'lina',boss:'bOs',termin:'tErmin',musikordner:'muzikOrdn6'}
const BUCHSTABE={a:'A',b:'be',c:'tse',d:'de',e:'e',f:'Ef',g:'ge',h:'hA',i:'i',j:'jOt',k:'kA',l:'El',m:'Em',n:'En',o:'o',p:'pe',q:'ku',r:'Er',s:'Es',t:'te',u:'u',v:'faU',w:'ve',x:'Iks',y:'YpsIlOn',z:'tsEt','ä':'E','ö':'2','ü':'y','ß':'s'}

/** Ein Wort in Kleinbuchstaben → [[Laut, erster Buchstabe, hinter letztem], …] */
function wortLaute(w){
 const n=w.length,aus=[],p=(l,i,j)=>aus.push([l,i,j]),fremd=FREMD[w]
 if(fremd){[...fremd].forEach((l,k,a)=>p(l,n*k/a.length,n*(k+1)/a.length));return aus}
 const V=i=>i<n&&i>=0&&VOKAL.test(w[i]);let i=0,silben=0
 const lang=(i,nach)=>{ // folgt eine offene Silbe oder nur ein Mitlaut, klingt der Vokal lang
  let k=nach;while(k<n&&!V(k))k++
  const mit=w.slice(nach,k)
  if(!mit)return w[i]!=='e'
  if(mit[0]==='ß')return true
  if(/^(?:ch|sch)$/.test(mit))return LANGCH.test(w)||/^(?:äch|üch|öch)$/.test(w[i]+mit)&&false
  if(mit.length===1)return mit!=='x'&&(k<n||!KURZWORT.has(w))
  return k<n&&/^(?:[bdgptkf][rl])$/.test(mit)||/^(?:rd|rt|rz)$/.test(mit)&&/[eäa]/.test(w[i])&&n<6
 }
 const vorsilbe=/^(?:be|ge)(?=[^aeiouäöü]{1,3}[aeiouäöü])/.test(w)&&n>4&&!/^(?:geb(?:e|en|er|est)$|gegen|gestern|gestrig|gelb|geld|besser|beste[nrsm]?$|besen|beten$|beben|bett)/.test(w)?2:0
 while(i<n){
  const c=w[i],r=w.slice(i)
  if(V(i)){
   let m
   if(m=/^(?:ei|ai|ey|ay)/.exec(r)){p('a',i,i+1);p('I',i+1,i+2);i+=2}
   else if(/^(?:eu|äu)/.test(r)){p('O',i,i+1);p('Y',i+1,i+2);i+=2}
   else if(/^au/.test(r)){p('a',i,i+1);p('U',i+1,i+2);i+=2}
   else if(/^ie/.test(r)){const h=w[i+2]==='h'?1:0;p('i',i,i+2+h);i+=2+h}
   else if(/^(?:aa|ee|oo)/.test(r)){p(LANG[c],i,i+2);i+=2}
   else if(w[i+1]==='h'&&!V(i+2)){p(LANG[c],i,i+2);i+=2}
   else if(w[i+1]==='h'&&V(i+2)&&i>0){p(LANG[c],i,i+2);i+=2}
   else if(c==='e'&&vorsilbe===2&&i===1){p('@',i,i+1);i++}
   else if(silben&&/^er(?:n|s|t|e?n?)?$/.test(r)&&r.length<=3&&!V(i+2)){p('6',i,i+2);i+=2}
   else if(/^(?:v|z|h)?er/.test(w)&&i<=1&&r.startsWith('er')&&n>4&&!V(i+2)&&/^(?:ver|zer|er)/.test(w)){p('6',i,i+2);i+=2}
   else if(c==='e'&&silben&&/^e(?:n|l|m|s|t|st|nd|ns|ln|te|ten|nde|nden)?$/.test(r)){p('@',i,i+1);i++}
   else if(r.startsWith('ig')&&i+2===n&&silben){p('I',i,i+1);p('C',i+1,i+2);i+=2}
   else{p(lang(i,i+1)?LANG[c]:KURZ[c],i,i+1);i++}
   silben++;continue
  }
  let m
  if(/^tion/.test(r)){p('t',i,i+.5);p('s',i+.5,i+1);p('i',i+1,i+2);p('o',i+2,i+3);p('n',i+3,i+4);i+=4;silben+=2;continue}
  if(/^tsch/.test(r)){p('t',i,i+1);p('S',i+1,i+4);i+=4;continue}
  if(/^sch/.test(r)){p('S',i,i+3);i+=3;continue}
  if(/^chs/.test(r)&&(V(i+3)||i+3>=n)){p('k',i,i+2);p('s',i+2,i+3);i+=3;continue}
  if(/^ch/.test(r)){p(i===0&&/[aolr]/.test(w[2]||'')?'k':/[aou]/.test(w[i-1]||'')?'x':'C',i,i+2);i+=2;continue}
  if(/^s[pt]/.test(r)&&(i===0||i===vorsilbe&&i>0)){p('S',i,i+1);i++;continue}
  if(/^ng/.test(r)&&!/^ng(?:l|r)/.test(r)){p('N',i,i+2);i+=2;continue}
  if(/^nk/.test(r)){p('N',i,i+1);p('k',i+1,i+2);i+=2;continue}
  if(/^qu/.test(r)){p('k',i,i+1);p('v',i+1,i+2);i+=2;continue}
  if(/^(?:tz|dt|th|ck)/.test(r)){if(r[1]==='z'){p('t',i,i+1);p('s',i+1,i+2)}else p(r[1]==='k'?'k':'t',i,i+2);i+=2;continue}
  if(/^ph/.test(r)){p('f',i,i+2);i+=2;continue}
  const d=w[i+1]===c?2:1 // doppelt geschrieben, einmal gesprochen
  if(c==='h'){if(i===0||!V(i-1)||V(i+1)&&!/[aeiouäöü]/.test(w[i-1]))p('h',i,i+1);else if(aus.length)aus[aus.length-1][2]=i+1;i++;continue}
  if(c==='z'){p('t',i,i+.4);p('s',i+.4,i+d);i+=d;continue}
  if(c==='x'){p('k',i,i+.4);p('s',i+.4,i+1);i++;continue}
  if(c==='c'){if(/[eiy]/.test(w[i+1]||'')){p('t',i,i+.4);p('s',i+.4,i+1)}else p('k',i,i+d);i+=d;continue}
  if(c==='r'&&i>0&&!V(i+d)&&(V(i-1)||w[i-1]==='h')){p('6',i,i+d);i+=d;continue}
  if(c==='s'){p(d===1&&V(i+1)&&(i===0||V(i-1)||/[nlr]/.test(w[i-1]))?'z':'s',i,i+d);i+=d;continue}
  const l={v:'f',w:'v','ß':'s',b:'b',p:'p',m:'m',f:'f',t:'t',d:'d',n:'n',l:'l',k:'k',g:'g',j:'j',r:'r',q:'k'}[c];if(l)p(l,i,i+d);i+=d
 }
 return aus
}
const EINER=['null','eins','zwei','drei','vier','fünf','sechs','sieben','acht','neun','zehn','elf','zwölf','dreizehn','vierzehn','fünfzehn','sechzehn','siebzehn','achtzehn','neunzehn'],ZEHNER=['','','zwanzig','dreißig','vierzig','fünfzig','sechzig','siebzig','achtzig','neunzig']
function zahlwort(n){
 if(n<20)return EINER[n]
 if(n<100)return (n%10?(n%10===1?'ein':EINER[n%10])+'und':'')+ZEHNER[n/10|0]
 if(n<1000)return (n<200?'ein':EINER[n/100|0])+'hundert'+(n%100?zahlwort(n%100):'')
 if(n<1e6)return (n<2000?'ein':zahlwort(n/1000|0))+'tausend'+(n%1000?zahlwort(n%1000):'')
 return String(n).split('').map(z=>EINER[+z]).join(' ')
}
function zahlText(z){
 let m;if(m=/^(\d{1,2}):(\d{2})$/.exec(z))return zahlwort(+m[1])+' uhr'+(+m[2]?' '+zahlwort(+m[2]):'')
 if(/^\d{1,3}(?:\.\d{3})+$/.test(z))return zahlwort(+z.replace(/\./g,''))
 if(m=/^(\d+)[.,](\d+)$/.exec(z))return zahlwort(+m[1])+' komma '+[...m[2]].map(x=>EINER[+x]).join(' ')
 return /^\d+$/.test(z)&&z.length<7?zahlwort(+z):[...z].filter(x=>/\d/.test(x)).map(x=>EINER[+x]).join(' ')
}
const ZEICHEN={'%':'prozent','€':'euro','$':'dollar','&':'und','+':'plus','°':'grad','°C':'grad zelsius','=':'gleich','@':'ät','§':'paragraf'}
/** Ganzer Text → Laute mit Buchstabenspannen, dazwischen Pausen. pause: 0 Wortgrenze, 1 Komma, 2 Satzende */
function textLaute(text){
 const t=String(text),aus=[],worte=[];let wort=0
 const re=/F\.?\s?R\.?\s?I\.?\s?D\.?\s?A\.?\s?Y\.?(?![A-Za-zäöüß])|[A-Za-zÄÖÜäöüßéèáàóç]+|\d+(?:[.,:]\d+)*|°C|[%€$&+°=@§]|[.,;:!?…–—]+/g;let m
 while(m=re.exec(t)){
  const a=m.index,x=m[0]
  if(/^[.,;:!?…–—]+$/.test(x)){const p=/[.!?…]/.test(x)?2:1;if(aus.length)aus.push({l:'_',a,b:a+x.length,pause:p,wort:-1});continue}
  const satzWort=x!=='°C'&&/\p{L}/u.test(x),roh=x.toLowerCase().replace(/[éè]/g,'e').replace(/[áà]/g,'a').replace('ó','o').replace('ç','s')
  if(aus.length&&aus.at(-1).l!=='_')aus.push({l:'_',a,b:a,pause:0,wort:-1})
  worte.push({text:x,a,b:a+x.length})
  if(/^f\.?\s?r/.test(roh)&&roh.replace(/[^a-z]/g,'')==='friday')[...FREMD.friday].forEach((l,k,q)=>aus.push({l,a:a+x.length*k/q.length,b:a+x.length*(k+1)/q.length,wort,gestreckt:1}))
  else if(satzWort&&x.length>1&&x.length<5&&x===x.toUpperCase()&&!/^(?:OK|JA|NEIN)$/.test(x)||satzWort&&x.length===1&&!/[aeiouäöü]/i.test(x)){const q=[...roh].flatMap(b=>[...(BUCHSTABE[b]||'')]);q.forEach((l,k)=>aus.push({l,a:a+x.length*k/q.length,b:a+x.length*(k+1)/q.length,wort,gestreckt:1}))}
  else if(satzWort)for(const [l,i,j] of wortLaute(roh))aus.push({l,a:a+i,b:a+j,wort})
  else{const q=(ZEICHEN[x]||zahlText(x)).split(' ').flatMap(w=>wortLaute(w).map(y=>y[0]));q.forEach((l,k)=>aus.push({l,a:a+x.length*k/q.length,b:a+x.length*(k+1)/q.length,wort,gestreckt:1}))}
  wort++
 }
 return {laute:aus.filter(x=>L[x.l]),worte}
}

/** Zeiten je Buchstabe (ElevenLabs) → Laute mit Sekunden. null, wenn die Zeiten unbrauchbar sind. */
function ausZeiten(zeiten){
 const {z,a,e}=zeiten||{};if(!z?.length||z.length!==a?.length||z.length!==e?.length||!a.every(Number.isFinite)||!e.every(Number.isFinite))return null
 const {laute,worte}=textLaute(z.map(x=>[...String(x)][0]||' ').map(x=>x.length===1?x:' ').join('')),n=z.length
 const zeit=(p,ende)=>{const i=Math.min(n-1,Math.max(0,ende?Math.ceil(p)-1:Math.floor(p))),f=ende?p-i:p-i;return a[i]+(e[i]-a[i])*Math.min(1,Math.max(0,f))}
 const aus=[];let vor=0
 for(const x of laute){let von=Math.max(vor,zeit(x.a,false)),bis=Math.max(von,zeit(x.b,true));if(x.l==='_'&&x.pause===0)continue;aus.push({...x,von,bis});vor=bis}
 // gestreckte Wörter (Zahlen, Abkürzungen): nach üblicher Lautdauer verteilen
 for(let i=0;i<aus.length;){if(!aus[i].gestreckt){i++;continue}let j=i,s=0;while(j<aus.length&&aus[j].wort===aus[i].wort){s+=L[aus[j].l].ms;j++}
  const von=aus[i].von,d=aus[j-1].bis-von;let t=von;for(let k=i;k<j;k++){aus[k].von=t;t+=d*L[aus[k].l].ms/s;aus[k].bis=t}i=j}
 return {laute:aus,worte}
}

// ---- Ton vermessen: alle 10 ms Lautstärke, Zischen, Öffnung (F1), vorne/hinten (F2), Tonhöhe
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let l=2;l<=n;l<<=1){const w=-2*Math.PI/l,cr=Math.cos(w),ci=Math.sin(w);for(let i=0;i<n;i+=l){let a=1,b=0;for(let k=0;k<l/2;k++){const p=i+k,q=p+l/2,x=re[q]*a-im[q]*b,y=re[q]*b+im[q]*a;re[q]=re[p]-x;im[q]=im[p]-y;re[p]+=x;im[p]+=y;const t=a*cr-b*ci;b=a*ci+b*cr;a=t}}}}
const sat=x=>x<0?0:x>1?1:x,weich=x=>(x=sat(x),x*x*(3-2*x)),quint=(t,a,b)=>{const u=sat((t-a)/(b-a));return u*u*u*(10+u*(-15+6*u))}
function merkmale(pcm,sr){
 const q=Math.max(1,Math.round(sr/16000)),fs=sr/q,m=Math.floor(pcm.length/q),x=new Float32Array(m)
 for(let i=0;i<m;i++){let s=0;for(let k=0;k<q;k++)s+=pcm[i*q+k];x[i]=s/q}
 const hop=fs/100,T=Math.max(1,Math.floor(m/hop)),W=Math.round(fs*.025),F=512,o={T,db:new Float32Array(T),laut:new Float32Array(T),zisch:new Float32Array(T),offen:new Float32Array(T),vorn:new Float32Array(T),hz:new Float32Array(T),reib:new Float32Array(T)}
 const re=new Float32Array(F),im=new Float32Array(F),han=Float32Array.from({length:W},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(W-1))),b=h=>Math.min(F/2-1,Math.round(h*F/fs))
 for(let t=0;t<T;t++){
  const c=Math.round((t+.5)*hop)-(W>>1);re.fill(0);im.fill(0);let e=0,p=0,d=0
  for(let i=0;i<W;i++){const v=x[c+i]||0;e+=v*v;d+=(v-(x[c+i-1]||0))**2;re[i]=v*han[i]}
  fft(re,im);const S=(u,v)=>{let s=0;for(let i=b(u);i<=b(v);i++)s+=re[i]*re[i]+im[i]*im[i];return s}
  const tief=S(90,420),mitte=S(520,1050),hinten=S(650,1200),vorn=S(1700,3100),hoch=S(3600,7600),alles=S(90,7600)+1e-9
  o.db[t]=10*Math.log10(e/W+1e-9);o.laut[t]=sat(Math.sqrt(e/W)*5.5);o.zisch[t]=sat(hoch/alles*1.5);o.offen[t]=mitte/(mitte+tief+1e-9);o.vorn[t]=vorn*4/(vorn*4+hinten+1e-9)
  o.reib[t]=sat((d/(e+1e-5)-.17)*1.6)*sat(o.laut[t]*8)
 }
 // Tonhöhe über Eigenähnlichkeit, alle 20 ms
 for(let t=0;t<T;t+=2){let hz=0;if(o.laut[t]>.07){const c=Math.round(t*hop),R=320,A=Math.round(fs/380),B=Math.round(fs/105),k=new Float32Array(B+2);let best=0
   for(let l=A-1;l<=B+1;l++){let s=0,u=1e-9,v=1e-9;for(let i=c-R;i<c+R;i+=2){const p=x[i]||0,r=x[i+l]||0;s+=p*r;u+=p*p;v+=r*r}k[l]=s/Math.sqrt(u*v);if(k[l]>best)best=k[l]}
   for(let l=A;l<=B;l++)if(k[l]>=Math.max(.55,best*.9)&&k[l]>k[l-1]&&k[l]>=k[l+1]){hz=fs/l;break}}
  o.hz[t]=hz;if(t+1<T)o.hz[t+1]=hz}
 const s=Float32Array.from(o.db).sort(),oben=s[Math.floor(T*.95)];o.pegel=Float32Array.from(o.db,v=>sat((v-oben+42)/42))
 return o
}

// ---- Ausrichtung am Ton, wenn die Stimme keine Zeiten liefert: beste Aufteilung der Lautfolge auf die Tonspur (Viterbi mit Dauern)
//      je Klasse: [Pegel, Gewicht, Zischen, Gewicht, Öffnung, Gewicht, vorne, Gewicht]
const AK={a:[.92,2,.05,3,.72,3,.45,.5],e:[.87,2,.08,3,.42,1.4,.78,1.6],i:[.78,2,.12,2,.1,2.4,.88,2.2],o:[.87,2,.03,3,.42,1,.15,2.2],u:[.78,2,.03,3,.1,2,.15,2.2],nasal:[.66,2,.05,2,.08,1.6,.35,.6],stimm:[.52,2,.08,1.5,.12,1,.4,0],
 stop:[.28,2.6,.3,.3,.3,0,.5,0],liquid:[.72,1.5,.06,1.5,.3,.5,.4,.2],zisch:[.55,.8,.95,5,.3,0,.8,0],sch:[.58,.8,.7,3.6,.3,0,.8,.3],f:[.4,1.5,.65,2,.3,0,.6,0],v:[.58,1.5,.18,1,.15,.6,.4,0],h:[.48,1.5,.3,1,.4,.2,.5,0],_:[.04,9,.2,0,.3,0,.5,0]}
function richteAus(text,mk){
 const {laute,worte}=textLaute(text),T=mk.T;if(!laute.some(x=>x.l!=='_')||T<6)return null
 const x=[{l:'_',pause:3,wort:-1},...laute.filter((y,i)=>!(y.l==='_'&&i===laute.length-1)),{l:'_',pause:3,wort:-1}],n=x.length
 const S={};for(const y of x){const k=L[y.l].ak;if(S[k])continue;const [a,b,c,d,e,f,g,h]=AK[k],s=S[k]=new Float32Array(T+1);for(let t=0;t<T;t++)s[t+1]=s[t]+b*(mk.pegel[t]-a)**2+d*(mk.zisch[t]-c)**2+(mk.pegel[t]>.3?f*(mk.offen[t]-e)**2+h*(mk.vorn[t]-g)**2:0)}
 let sprech=0;for(let t=0;t<T;t++)if(mk.pegel[t]>.16)sprech++
 const soll=x.reduce((s,y)=>s+L[y.l].ms/10,0),mass=Math.min(2.2,Math.max(.45,sprech/Math.max(1,soll)))
 let alt=new Float32Array(T+1).fill(Infinity),neu=new Float32Array(T+1);alt[0]=0;const zurueck=Array.from({length:n},()=>new Uint16Array(T+1)),lage=[0];x.forEach((y,i)=>lage.push(lage[i]+L[y.l].ms/10*mass))
 for(let i=0;i<n;i++){
  const y=x[i],s=S[L[y.l].ak],z=zurueck[i];neu.fill(Infinity)
  const still=y.l==='_',d0=still?0:Math.max(2,Math.floor(L[y.l].ms/10*mass*.4)),dn=still?(y.pause===0?14:y.pause===1?70:y.pause===2?110:T):Math.max(d0+2,Math.ceil(L[y.l].ms/10*mass*3)),soll=L[y.l].ms/10*mass
  const mitte=lage[i+1]+(T-lage[n])*(i+1)/n,breit=T*.35+90,von=Math.max(d0,Math.floor(mitte-breit)),bis=Math.min(T,Math.ceil(mitte+breit))
  for(let t=von;t<=bis;t++){let best=Infinity,bd=0;const dm=Math.min(dn,t)
   for(let d=d0;d<=dm;d++){const v=alt[t-d];if(v===Infinity)continue;let k=v+s[t]-s[t-d];if(still)k+=y.pause===0?(d?.5+.05*d:0):y.pause===3?0:d<4?.6:0;else{const q=Math.log(d/soll);k+=1.15*q*q}if(k<best){best=k;bd=d}}
   neu[t]=best;z[t]=bd}
  ;[alt,neu]=[neu,alt]
 }
 let t=T;if(alt[T]===Infinity)return null
 for(let i=n-1;i>=0;i--){const d=zurueck[i][t];x[i].bis=t/100;t-=d;x[i].von=t/100}
 return {laute:x.filter(y=>!(y.l==='_'&&y.bis-y.von<.05)),worte}
}

// ---- Kurven
function zufall(text,salz=0){let h=2166136261^salz;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=h+0x6D2B79F5|0;let t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const GRUSS=/\b(?:hallo|hi|hey|guten (?:morgen|tag|abend)|willkommen|schön, dass|freut mich|gute nacht|bis (?:bald|später|morgen)|tschüss)\b/gi,FROH=/\b(?:gern(?:e)?|danke|super|prima|perfekt|klasse|glückwunsch|geschafft|bereit|viel spaß|freue)\b/gi,ERNST=/\b(?:fehler|leider|warnung|achtung|vorsicht|unwetter|nicht möglich|geht nicht|kann ich nicht|abgelehnt|gefahr|unwiderruflich|löschen)\b/i
/** laute: [{l,von,bis,wort,pause}], dauer in Sekunden, mk: Merkmale oder null. art: zeiten | ton | pegel */
function kurven(laute,dauer,mk,text='',{salz=0,art='zeiten',worte=[]}={}){
 const n=Math.ceil((VOR+dauer+NACH)*RATE)+1,dt=1/RATE,K=new Float32Array(n*N),c=()=>new Float32Array(n),T=i=>i*dt-VOR,I=t=>Math.min(n-1,Math.max(0,Math.round((t+VOR)*RATE)))
 const antwort=a=>1-Math.pow(1-a,50*dt),puls=(t,m,v,h)=>Math.exp(-(((t-m)/(t<m?v:h))**2))
 // Ton in dieselbe Zeitachse holen
 const hol=(f,i)=>{if(!mk)return 0;const p=T(i)*100-.5;if(p<-1||p>mk.T)return 0;const a=Math.floor(p),r=p-a,g=k=>k<0||k>=mk.T?0:f[k];return g(a)*(1-r)+g(a+1)*r}
 const laut=c(),reib=c(),hoehe=c(),betont=c(),kraft=c()
 if(mk){const roh=c(),rr=c();for(let i=0;i<n;i++){roh[i]=hol(mk.laut,i);rr[i]=hol(mk.reib,i)}
  glatt(roh,laut,.022);glatt(rr,reib,.018);const lang=c();glatt(laut,lang,.22);for(let i=0;i<n;i++)betont[i]=laut[Math.min(n-1,i+8)]-lang[i]
  let s=0,k=0;for(let t=0;t<mk.T;t++)if(mk.hz[t]){s+=Math.log2(mk.hz[t]);k++}const mitte=k?s/k:0,hh=c();let l=0;for(let i=0;i<n;i++){const p=Math.floor(T(i)*100),h=p>=0&&p<mk.T?mk.hz[p]:0;if(h)l=Math.max(-1,Math.min(1,(Math.log2(h)-mitte)*2.6));else l*=.985;hh[i]=l}glatt(hh,hoehe,.05)
 }else for(const x of laute)if(x.l!=='_')for(let i=I(x.von);i<=I(x.bis);i++)laut[i]=VOKAL.test(x.l.toLowerCase())?.55:.35
 function glatt(a,b,s){const r=Math.max(1,Math.round(s*RATE*2.6)),g=[];let q=0;for(let k=-r;k<=r;k++){const w=Math.exp(-.5*(k*dt/s)**2);g.push(w);q+=w}for(let i=0;i<n;i++){let v=0;for(let k=-r;k<=r;k++)v+=g[k+r]*a[Math.min(n-1,Math.max(0,i+k))];b[i]=v/q}return b}
 // Zielwerte: jeder Laut zieht nach seiner Durchsetzung, die Nachbarn füllen den Rest. Rundung greift weit voraus
 const lautOben=mk?Math.max(.08,Float32Array.from(laut).sort()[Math.floor(n*.93)]):1
 const KAN={g:[.058,.066,.08],r:[.17,.12,.3],w:[.11,.09,.3],z:[.07,.07,.3],t:[.05,.05,.5],d:[.08,.08,.5]},s={},g={}
 for(const k in KAN){s[k]=c();g[k]=c().fill(KAN[k][2])}
 const pausen=[];const reihe=laute.filter(x=>x.bis>x.von)
 const mitRuhe=[{l:'_',von:-9,bis:reihe[0]?.von??0},...reihe,{l:'_',von:reihe.at(-1)?.bis??0,bis:dauer+9}]
 const stark=x=>{ // 0,62 flüchtig bis 1,12 betont
  const d=x.bis-x.von;let l=.5;if(mk){let m=0;for(let i=I(x.von);i<=I(x.bis);i++)m=Math.max(m,laut[i]);l=sat(m/lautOben)}return .74+.3*weich((d-.04)/.1)+.28*l*l}
 for(const x of mitRuhe){
  const q=L[x.l];if(x.l==='_'&&x.bis-x.von>.28&&x.von>0&&x.bis<dauer)pausen.push(x)
  const setze=(k,ziel,macht)=>{const [vor,nach]=KAN[k],a=x.von,b=x.bis;for(let i=I(a-vor);i<=I(b+nach);i++){const t=T(i),w=macht*Math.min(weich((t-a+vor)/vor),weich((b+nach-t)/nach));s[k][i]+=w*ziel;g[k][i]+=w}}
  const kurz=x.l==='_'?Math.min(1,(x.bis-x.von)/.12):1
  const vokal=/[aAEeIiOoUuYy92@6]/.test(x.l)?stark(x):1;setze('g',q.g[0]*vokal*(vokal===1?1:1.17),q.g[1]*kurz*(vokal===1?1:1.5));setze('r',q.r[0],q.r[1]*kurz);setze('w',q.w[0],q.w[1]*kurz);setze('z',q.z,q.fv?3:1);if(x.l!=='_'){setze('t',q.t||0,q.t?1.6:.5);setze('d',q.d||0,q.d?1.2:.4)}
 }
 for(const k in KAN){const roh=c();for(let i=0;i<n;i++)roh[i]=s[k][i]/g[k][i];glatt(roh,s[k],{g:.02,r:.055,w:.055,z:.03,t:.014,d:.03}[k])}
 // Kraft, Lippenschluss, F und W
 const huelle=c().fill(1),druck0=c(),fv=c()
 for(const x of reihe){
  if(L[x.l].zu){let a=x.von+.010,b=x.bis-.010;if(b-a<.034){const m=(x.von+x.bis)/2;a=m-.017;b=m+.017}x.zuVon=a;x.zuBis=b
   for(let i=I(a-.09);i<=I(b+.09);i++){const t=T(i);huelle[i]=Math.min(huelle[i],t>=a-1e-9&&t<=b+1e-9?0:weich(Math.max(a-t,t-b)/.068));druck0[i]=Math.max(druck0[i],weich((t-a+.068)/.068)*(1-weich((t-b+.004)/.054)))}}
  if(L[x.l].fv)for(let i=I(x.von-.06);i<=I(x.bis+.06);i++){const t=T(i);fv[i]=Math.max(fv[i],Math.min(weich((t-x.von+.045)/.05),weich((x.bis+.045-t)/.05)))}
 }
 for(let i=1,k=0;i<n;i++){k+=(laut[i]-k)*antwort(.32);kraft[i]=k}
 // Mimik aus dem Satz: Gruß lächelt, Frage hebt die Brauen, Sachliches bleibt ruhig
 const M=gesten(text,laute,worte,dauer,laut,{T,I,n,c,quint,pausen,salz,hoehe,glatt})
 // Atem: Luftholen in längeren Pausen, dabei öffnen sich die Lippen minimal
 const atem=c(),luft=c();for(const p of pausen){const d=p.bis-p.von,a=p.von+.08,b=p.bis-.03;if(d<.34)continue;const st=Math.min(1,d/.55);for(let i=I(a);i<=I(b+.9);i++){const t=T(i);atem[i]=Math.max(atem[i],st*(quint(t,a,b)-quint(t,b+.06,b+.85)));luft[i]=Math.max(luft[i],st*2.9*(quint(t,a+.04,a+d*.5)-quint(t,b-.09,b+.02)))}}
 const los=reihe.find(x=>x.l!=='_');if(los&&dauer>.8){const a=los.von-.27,b=los.von-.02;for(let i=I(a);i<=I(b+.5);i++){const t=T(i);atem[i]=Math.max(atem[i],.42*(quint(t,a,b)-quint(t,b+.05,b+.5)));luft[i]=Math.max(luft[i],1.9*(quint(t,a+.02,a+.16)-quint(t,b-.06,b+.03)))}} // vor dem ersten Wort öffnen sich die Lippen
 // Gedämpfte Nachläufer mit festem Zeitschritt
 const feder=w=>{let p=0,v=0;return z=>{const e=Math.exp(-w*dt),d=p-z,q=v+w*d;p=z+(d+q*dt)*e;v=(v-w*q*dt)*e;return p}}
 const fS=feder(68),fO=feder(91),fU=feder(55),fK=feder(72),fM=feder(48),fW=feder(33);let kiefer=0,rw=0,bw=0,druck=0,zahn=0,sp=0,ru=0,vo=0,wange=0,kinn=0
 const satt=x=>x<.8?x:.8+.56*(1-Math.exp((.8-x)/.56)) // läuft weich aus, statt am Anschlag stehen zu bleiben
 for(let i=0;i<n;i++){
  const spaeter=Math.min(n-1,i+Math.round(.042*RATE)),voll=.86+.15*(mk?.35*laut[i]+.65*kraft[i]:.6)-.07*reib[i]
  const vorher=s.g[i]*voll,spalt=Math.max(vorher*(1+.07*s.r[i])*huelle[i],luft[i]*huelle[i]),rund=sat(s.r[i]),breit=s.w[i]
  const zielK=.52*spalt+.21*vorher+.27*s.g[spaeter]*voll;kiefer+=(zielK-kiefer)*antwort(zielK>kiefer?.43:.305)
  rw+=(rund-rw)*antwort(.39);bw+=(breit-bw)*antwort(.37);druck+=(druck0[i]-druck)*antwort(.62);zahn+=(sat(s.z[i]+.1*reib[i])-zahn)*antwort(.56)
  sp+=(s.t[i]-sp)*antwort(s.t[i]>sp?.74:.43);ru+=(.42*Math.max(0,breit)*.5+s.d[i]*.8+.2*reib[i]-ru)*antwort(.36);vo+=(.86*sp+.24*breit-.33*rund-vo)*antwort(.47)
  const jaw=satt(kiefer/15),traeg=fS(spalt),oben=fO(rund),unten=fU(rund),kontakt=fK(druck*(1-weich(spalt/5.5))),masse=fM(jaw),unter=(.61*jaw+.39*masse)*(1-.2*druck),folge=fW(unter)
  wange+=antwort(.21)*(.46*breit+.06*jaw+.13*kraft[i]-wange);kinn+=(druck+.23*rund-kinn)*antwort(.31)
  const o=i*N,w={kiefer:jaw,rundWeich:rw,breitWeich:bw,druck,spalt,hoehe:hoehe[i]*sat(laut[i]*2.7),betont:betont[i],kraft:kraft[i],reibung:reib[i],fv:fv[i],spitze:sp,ruecken:ru,vorschub:vo,rund,breit,zahn,traegSpalt:traeg,rundOben:oben,rundUnten:unten,kontakt,kieferMasse:masse,kieferWange:folge,wange,kinn,laut:laut[i],atem:atem[i]}
  for(const k in w)K[o+IX[k]]=w[k];for(const k in M)K[o+IX[k]]=M[k][i]
 }
 // Die letzten Werte müssen Ruhe sein, damit nach dem Satz nichts stehen bleibt
 const aus=Math.round(.12*RATE);for(let i=n-aus;i<n;i++){const f=1-weich((i-(n-aus))/(aus-1));for(let k=0;k<N;k++)if(k<LANGSAM)K[i*N+k]*=f} // Mimik und Kopf lässt mimik.js danach langsam los
 return {k:K,n,N,rate:RATE,vor:VOR,dauer,art,laute:reihe.map(({l,von,bis,wort,zuVon,zuBis})=>({l,von,bis,wort,zuVon,zuBis})),pausen:pausen.map(p=>[p.von,p.bis])}
}
function gesten(text,laute,worte,dauer,laut,{T,I,n,c,quint,pausen,salz,hoehe,glatt}){
 const M=Object.fromEntries(['grinsen','waerme','brauen','ernst','zuhoeren','loesen','vorbereiten','drehen','nicken','neigen','blickX','blickY','neigung','frage'].map(k=>[k,c()])),r=zufall(text,salz)
 const add=(k,m,a,b,d,e)=>{for(let i=I(a);i<=I(e);i++)M[k][i]+=m*(quint(T(i),a,b)-quint(T(i),d,e))}
 const zeitVon=pos=>{const w=worte.findIndex(w=>pos>=w.a&&pos<w.b),x=laute.filter(l=>l.wort===w);return x.length?[x[0].von,x.at(-1).bis]:null}
 const sprich=laute.filter(x=>x.l!=='_');if(!sprich.length)return M
 const start=sprich[0].von,ende=sprich.at(-1).bis,ernst=ERNST.test(text),frage=/\?/.test(text)
 // Phrasen zwischen den Pausen
 const ph=[];let a=start;for(const p of pausen){if(p.von>a)ph.push([a,p.von]);a=p.bis}if(ende>a)ph.push([a,ende])
 if(!ernst)for(const [re,st] of [[GRUSS,1],[FROH,.62]]){for(const m of text.matchAll(re)){const z=zeitVon(m.index);if(!z)continue;const [v,b]=z
  add('grinsen',.95*st,v-.12,v+.28,b+.12,b+.75);add('waerme',.72*st,v-.16,v+.34,b+.5,b+1.5);add('loesen',.6*st,b+.05,b+.3,b+.42,b+.8);add('brauen',.22*st,v-.1,v+.16,v+.3,v+.75);add('nicken',-.018*st,v-.1,v+.2,v+.42,v+1);add('neigen',-.03*st*(r()<.5?-1:1),v-.1,v+.5,b+.5,b+1.4);break}}
  // Ja nickt, Nein schüttelt leicht den Kopf. Einmal je Äußerung, klein und nie wie eingeübt
 for(const [re,ja] of [[/(?<![a-zäöüß])(?:nein|nee|niemals|auf keinen fall|leider(?: nicht)?|gar nicht)(?![a-zäöüß])/i,0],[/(?<![a-zäöüß])(?:ja|klar|genau|stimmt|natürlich|gerne?|na gut|richtig|logisch)(?![a-zäöüß])/i,1]]){const x=re.exec(text),z=x&&zeitVon(x.index);if(!z||r()<.12)continue;const v=z[0],g=.8+.4*r(),e=.9+.25*r()
  if(ja){add('nicken',-.008*g,v-.22*e,v-.1,v-.08,v+.04);add('nicken',.034*g,v-.08,v+.12*e,v+.15*e,v+.5*e);if(r()<.4)add('nicken',.018*g,v+.42*e,v+.6*e,v+.63*e,v+.95*e)}
  else{const s=r()<.5?-1:1;add('drehen',s*.024*g,v-.1,v+.07*e,v+.08*e,v+.25*e);add('drehen',-s*.027*g,v+.1*e,v+.28*e,v+.29*e,v+.47*e);add('drehen',s*.015*g,v+.32*e,v+.5*e,v+.52*e,v+.85*e);add('brauen',.1,v-.1,v+.1,v+.4,v+.9)}
  break}
 if(ernst){add('ernst',.36,start-.15,start+.3,ende,ende+.45);add('nicken',.008,start,start+.4,ende,ende+.5)}
 else add('waerme',.26,start-.2,start+.35,ende+.7,ende+2.1)
 // Jede Phrase hat eine kleine eigene Haltung
 let seite=r()<.5?-1:1;ph.forEach(([v,b],i)=>{if(r()<.64)seite=-seite;const d=b-v;if(d<.35)return;const g=.3+.7*r(),los=v+d*(.3+.45*r()),aus=Math.max(b,los+.5)+.35+.7*r() // mal mehr, mal weniger, und sie kehrt allmählich zurück, statt stehen zu bleiben
  add('drehen',seite*.036*g,v-.12,v+Math.min(.95,d*.6),los,aus);add('neigen',-seite*(r()<.75?1:-.7)*(.01+.018*r())*g,v+.05,v+.95,los+.2,aus+.3);add('nicken',(r()-.62)*.018,v-.1,v+.5,b-.1,b+.6);add('neigung',seite*.5*g,v,v+.6,b,b+.7);if(i)add('vorbereiten',.55,v-.3,v-.06,v+.08,v+.42)})
 // Der Kopf geht mit der Satzmelodie: höhere Stimme hebt Kinn und Brauen leicht
 const melodie=glatt(hoehe,c(),.13);for(let i=0;i<n;i++){M.nicken[i]-=.013*melodie[i];M.brauen[i]+=.13*Math.max(0,melodie[i])-.03*Math.max(0,-melodie[i])}
 // Betonung: die kräftigsten Silben bekommen eine Geste, mal Nicken, mal Kinn, mal Kopfwendung, mal nur die Brauen
 let zuletzt=-9,art=-1;const hoch=[];for(let i=I(start)+4;i<I(ende)-4;i++){let s=0;for(let k=-3;k<=3;k++)s+=laut[i+k];hoch.push([s/7+.12*Math.max(0,melodie[i]),T(i)])}
 const top=hoch.map(x=>x[0]).sort((x,y)=>y-x)[Math.floor(hoch.length*.12)]??9;let spitze=null
 const geste=()=>{const t=spitze?.[1];spitze=null;if(t===undefined||t-zuletzt<.78)return
  const m=(.6+.5*r())*(t-zuletzt<1.3?.62:1);zuletzt=t;let a=Math.floor(r()*4);if(a===art)a=(a+1)%4;art=a
  if(a<2){add('nicken',-.007*m,t-.34,t-.18,t-.16,t+.02);add('nicken',.027*m,t-.16,t+.04,t+.08,t+.52)}
  else if(a===2){add('nicken',-.017*m,t-.18,t+.03,t+.12,t+.6);add('neigen',(r()<.5?-1:1)*.014*m,t-.16,t+.08,t+.2,t+.8)}
  else{add('drehen',(r()<.5?-1:1)*.021*m,t-.2,t+.05,t+.2,t+.8);add('nicken',.010*m,t-.14,t+.04,t+.08,t+.45)}
  add('brauen',(ernst?.12:a===2?.38:.27)*m*(r()<.3?.2:.6+.8*r()),t-.2-.08*r(),t,t+.02+.1*r(),t+.45+.55*r())}
 for(const x of hoch){if(x[0]>=top){if(!spitze||x[0]>spitze[0])spitze=x}else if(spitze&&x[1]-spitze[1]>.12)geste()}geste()
 // Die Augen stehen nie ganz still: kleine Sprünge im Gesicht des Gegenübers, bei längeren Sätzen auch ein kurzer Blick zur Seite
 for(let t=start-.1,x=0,y=0;t<ende;){const d=.4+1.25*r(),b=Math.min(ende+.2,t+d);x=(r()-.5)*1.9;y=(r()-.5)*1.1;add('blickX',x,t,t+.045,b,b+.045);add('blickY',y,t,t+.045,b,b+.045);t=b}
 ph.forEach(([v,b],i)=>{if(!i||b-v<1.5||frage&&i===ph.length-1||r()>.55)return;const s=r()<.5?-1:1,d=.38+.4*r();add('blickX',s*(2.4+1.2*r()),v+.02,v+.075,v+d,v+d+.06);add('blickY',(r()-.3)*1.3,v+.02,v+.075,v+d,v+d+.06);add('drehen',s*.013,v+.06,v+.3,v+d+.05,v+d+.5)})
 // Frage: Brauen hoch zum Satzende, danach hält sie den Blick
 if(frage){const m=text.lastIndexOf('?'),vor=worte.filter(w=>w.b<=m).at(-1),z=vor&&zeitVon(vor.a),b=z?z[1]:ende,v=Math.max(start,b-Math.min(1.1,(b-start)*.6));add('brauen',.42,v,b-.08,b+.45,b+1.15);add('frage',1,v,b-.05,b+.5,b+1.2);add('neigen',.022*seite,v,b,b+.4,b+1.2);add('nicken',-.01,v,b,b+.35,b+1)}
 // In längeren Denkpausen wandert der Blick kurz weg und ist vor dem nächsten Wort zurück
 for(const p of pausen){const d=p.bis-p.von;add('zuhoeren',.3,p.von,p.von+.2,p.bis,p.bis+.5);if(d>.42&&!frage&&r()<.6){const s=r()<.5?-1:1;add('blickX',s*(2.2+1.3*r()),p.von+.02,p.von+.08,p.bis-.14,p.bis-.07);add('blickY',(.8+.8*r())*(r()<.35?-1:1),p.von+.02,p.von+.08,p.bis-.14,p.bis-.07)}}
 return M
}
/** Ohne Ton: übliche Dauern hintereinander, für die stumme Vorschau und die Messung. */
function schaetze(text){
 const {laute,worte}=textLaute(text);let t=.12;const aus=[];for(const x of laute){const d=x.l==='_'?[0,.16,.42][x.pause||0]:L[x.l].ms/1000*1.06;if(!d)continue;aus.push({...x,von:t,bis:t+d});t+=d}
 return {laute:aus,worte,dauer:t+.05}
}
/** Alles in einem: pcm Float32 einkanalig, zeiten oder null, text oder ''. */
function rechne({pcm,sr,dauer,zeiten,text='',salz=0}){
 if(!pcm&&!zeiten&&text){const q=schaetze(text);return kurven(q.laute,q.dauer,null,text,{salz,art:'stumm',worte:q.worte})}
 const mk=pcm?.length?merkmale(pcm,sr):null;let q=ausZeiten(zeiten),art='zeiten'
 if(q)text=zeiten.z.join('');else if(mk&&text&&(q=richteAus(text,mk)))art='ton'
 if(q)return kurven(q.laute,dauer,mk,text,{salz,art,worte:q.worte})
 // Nur Pegel: dezente Kieferbewegung, keine vorgetäuschten Laute
 const l=[];if(mk){let an=-1;for(let t=0;t<=mk.T;t++){const s=t<mk.T&&mk.pegel[t]>.35;if(s&&an<0)an=t;if(!s&&an>=0){l.push({l:'@',von:an/100,bis:t/100,wort:-1});an=-1}}}
 return kurven(l,dauer,mk,'',{salz,art:'pegel'})
}
/** Wert eines Kanals an der Stelle t (Sekunden ab Tonbeginn), dazwischen gerade verbunden. */
function lies(x,t,ziel){const p=(t+x.vor)*x.rate;if(p<=0||p>=x.n-1){ziel.fill(0);return ziel}const i=Math.floor(p),f=p-i,a=i*x.N;for(let k=0;k<x.N;k++)ziel[k]=x.k[a+k]+f*(x.k[a+k+x.N]-x.k[a+k]);return ziel}
return {KANAL,IX,N,LANGSAM,L,RATE,wortLaute,zahlText,textLaute,ausZeiten,merkmale,richteAus,kurven,schaetze,rechne,lies,zufall}
}
const Laute=lauteModul()
if(typeof module!=='undefined')module.exports=Object.assign(Laute,{lauteModul})
