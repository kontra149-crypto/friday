// Buchstaben-Zeitpunkte → Mundbilder
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const k=vm.createContext({window:{addEventListener(){}},document:{getElementById(){}},console,setTimeout});vm.runInContext(fs.readFileSync(path.join(__dirname,'../app/voice.js'),'utf8')+';this.mundbilder=mundbilder;this.satzpause=satzpause',k)
const zeit=t=>({z:[...t],a:[...t].map((_,i)=>i*.1),e:[...t].map((_,i)=>i*.1+.1)}),laute=t=>[...k.mundbilder(zeit(t))].map(x=>x.v).join(' ')
test('Deutsche Lautfolgen',()=>{
 eq.equal(laute('Mama'),'PP aa PP aa');eq.equal(laute('Schule'),'CH U nn E');eq.equal(laute('ich'),'I CH');eq.equal(laute('ach'),'aa kk')
 eq.equal(laute('Spiel'),'CH PP I I nn');eq.equal(laute('Wespe'),'FF E SS PP E');eq.equal(laute('heute'),'O I DD E');eq.equal(laute('sechs'),'SS E kk SS');eq.equal(laute('Boss.'),'PP O SS')
 eq.equal(laute('Pfau'),'PP FF aa U');eq.equal(laute('über'),'U PP aa')
})
test('Zeiten bleiben geordnet und in den Grenzen',()=>{
 const t='Guten Morgen, Boss. Wie kann ich dir helfen?',b=k.mundbilder(zeit(t));eq.ok(b.length>20);let v=-1
 for(const x of b){eq.ok(x.a>=v&&x.e>=x.a&&x.e<=t.length*.1+1e-9);v=x.a}
})
test('Fehlende oder kaputte Zeiten ergeben null statt Absturz',()=>{for(const x of [null,{},{z:['a'],a:[],e:[]},{z:[],a:[],e:[]}])eq.equal(k.mundbilder(x),null);eq.equal(k.mundbilder({z:['a'],a:[NaN],e:[1]}).length,0)})
test('Pausen nach Satzzeichen',()=>eq.ok(k.satzpause('Wie?')>k.satzpause('Gut.')&&k.satzpause('Gut.')>k.satzpause('und')))
