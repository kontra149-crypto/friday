// Mundmechanik mit nachgestelltem Ton: Lippenschluss, Rundung, Pause, keine Sprünge
const test=require('node:test'),eq=require('node:assert'),fs=require('fs'),path=require('path'),vm=require('vm')
let jetzt=0,pegel=()=>.25
class AC{constructor(){this.sampleRate=48000;this.state='running';this.outputLatency=0;this.destination={}}get currentTime(){return jetzt}
 createAnalyser(){return{connect(){},getFloatTimeDomainData(b){const p=pegel(jetzt);for(let i=0;i<b.length;i++)b[i]=p*Math.sin(i*.2)},getFloatFrequencyData(f){f.fill(-60)}}}
 createBufferSource(){return{connect(){},start(){},stop(){}}}createGain(){return{gain:{setTargetAtTime(){}},connect(){}}}async decodeAudioData(){return{duration:3}}}
function lauf(text,fps=60,dauer=text.length*.08+.5){
 jetzt=0;const k=vm.createContext({window:{addEventListener(){}},document:{getElementById(){}},console,setTimeout,AudioContext:AC,Float32Array});vm.runInContext(fs.readFileSync(path.join(__dirname,'../app/voice.js'),'utf8')+';this.st=sprachTon',k)
 const z=[...text];k.st.spiele(new ArrayBuffer(8),{zeiten:{z,a:z.map((_,i)=>i*.08),e:z.map((_,i)=>i*.08+.08)}})
 return new Promise(r=>setTimeout(()=>{const b=[];for(let i=0;i<dauer*fps;i++){jetzt=i/fps;const m=k.st.messe(1/fps);b.push({t:jetzt,offen:m.offen,breite:m.breite,rund:m.rund,zu:m.zu,zunge:m.zunge})}r(b)},10))}
const bei=(b,t)=>b.reduce((x,y)=>Math.abs(y.t-t)<Math.abs(x.t-t)?y:x)
test('m schließt die Lippen, a öffnet',async()=>{pegel=()=>.25;const b=await lauf('mama');eq.ok(bei(b,.19).zu>.75);eq.ok(bei(b,.11).offen>.12);eq.ok(Math.max(...b.map(x=>x.offen))>.25)})
test('u rundet schon im Laut davor',async()=>{const b=await lauf('hatuuu');eq.ok(bei(b,.27).rund>.2);eq.ok(bei(b,.42).rund>.7)})
test('i macht breit, nicht rund',async()=>{const b=await lauf('iiii'),m=bei(b,.25);eq.ok(m.breite>.35&&m.rund<.05)})
test('Pause schließt den Mund weich',async()=>{pegel=t=>t<.5?.25:0;const b=await lauf('aaaaaa      ',60,1.2);pegel=()=>.25;eq.ok(bei(b,1).offen<.03)})
test('Keine Sprünge, bei 30 und 144 Bildern gleich',async()=>{for(const f of [30,144]){const b=await lauf('guten morgen boss',f);for(let i=1;i<b.length;i++)eq.ok(Math.abs(b[i].offen-b[i-1].offen)*f<8);eq.ok(b.every(x=>x.offen>=-.02&&x.offen<=1&&x.zu<=1.05))}})
