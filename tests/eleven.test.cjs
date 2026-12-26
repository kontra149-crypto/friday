// Stimmkern mit simulierten ElevenLabs-Antworten. Kein Test verbindet sich mit dem Internet oder kostet Credits.
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {erstelle,koerper,teile,unpersoenlich,deute,STANDARD,PAKET}=require('../eleven.cjs')
const TON=Buffer.alloc(400,7),gut=()=>new Response(JSON.stringify({audio_base64:TON.toString('base64'),normalized_alignment:{characters:['H','i'],character_start_times_seconds:[0,.1],character_end_times_seconds:[.1,.2]}}))
const schlecht=(s,d)=>new Response(JSON.stringify({detail:d}),{status:s})
function bau(antwort=gut,mehr={}){const ordner=mehr.ordner||fs.mkdtempSync(path.join(os.tmpdir(),'eleven-')),rufe=[];return {ordner,rufe,d:erstelle({ordner,schluessel:()=>'sk_test_123456',hole:async(u,o)=>{rufe.push({u,o,k:o.body&&JSON.parse(o.body)});return antwort(u,o,rufe.length)},...mehr})}}

test('Anfrage enthält genau die festen Ausgangseinstellungen',async()=>{
 const {d,rufe}=bau();await d.sage('Hallo, das ist persönlich.')
 eq.deepEqual(rufe[0].k,{text:'Hallo, das ist persönlich.',model_id:'eleven_multilingual_v2',voice_settings:{stability:.8,similarity_boost:.95,style:0,use_speaker_boost:true,speed:1},seed:42})
 eq.ok(!('language_code' in rufe[0].k));eq.match(rufe[0].u,/text-to-speech\/8bkXKIU114gu1wYZeU5W\/with-timestamps/)
})
test('language_code und Regler nur, wo das Modell sie kennt',()=>{
 eq.equal(koerper('x',{...STANDARD,modell:'eleven_flash_v2_5'}).language_code,'de')
 eq.deepEqual(Object.keys(koerper('x',{...STANDARD,modell:'eleven_v4'}).voice_settings),['stability','similarity_boost'])
 eq.ok(!('seed' in koerper('x',{...STANDARD,seed_an:false})))
})
test('Unpersönliche Sätze werden einmal bezahlt und überleben einen Neustart bitgenau',async()=>{
 const a=bau(),r1=await a.d.sage('Guten Morgen, Boss.'),r2=await a.d.sage('Guten Morgen,  Boss.')
 eq.equal(r1.quelle,'neu');eq.equal(r2.quelle,'cache');eq.equal(a.rufe.length,1);eq.equal(a.d.verbrauch(),19)
 const b=bau(gut,{ordner:a.ordner}),r3=await b.d.sage('Guten Morgen, Boss.')
 eq.equal(b.rufe.length,0);eq.deepEqual(Buffer.from(r3.bytes),TON);eq.deepEqual(r3.zeiten.z,['H','i'])
})
test('Persönliches kommt nie auf die Festplatte',async()=>{
 const {d,ordner}=bau();await d.sage('Morgen um neun hast du Zahnarzt.');eq.equal(d.cacheStand().anzahl,0)
 eq.ok(!fs.readdirSync(ordner).some(f=>fs.statSync(path.join(ordner,f)).isFile()&&fs.readFileSync(path.join(ordner,f),'utf8').includes('Zahnarzt')))
 for(const t of ['Discord wurde geöffnet.','Ich bin bereit.','Einen Moment bitte.','Wie kann ich dir helfen?','Lautstärke dreißig Prozent.'])eq.ok(unpersoenlich(t),t)
 for(const t of ['Steuererklärung ist geöffnet.','Guten Morgen, Boss. Du hast Post.','Timer über Medikament ist abgelaufen.'])eq.ok(!unpersoenlich(t),t)
})
test('Andere Stimme oder Regler: eigener Cache-Eintrag, zurück gilt der alte wieder',async()=>{
 const {d,rufe}=bau();await d.sage('Ich bin bereit.');d.setze({stability:.5});await d.sage('Ich bin bereit.');d.setze({stimme:'qJiETdIVBVSa3DHekGHV'});await d.sage('Ich bin bereit.')
 eq.equal(rufe.length,3);d.zuruecksetzen();eq.equal((await d.sage('Ich bin bereit.')).quelle,'cache');eq.equal(rufe.length,3)
 d.setze({lautstaerke:.3});eq.equal((await d.sage('Ich bin bereit.')).quelle,'cache')
})
test('Cache lässt sich abschalten und leeren',async()=>{
 const {d}=bau();d.setze({cache:false});await d.sage('Notiert.');eq.equal(d.cacheStand().anzahl,0)
 d.setze({cache:true});d.cacheLeeren();await d.sage('Notiert.');eq.equal(d.cacheStand().anzahl,1);eq.equal(d.cacheLeeren().anzahl,0)
})
test('Einstellungen bleiben gespeichert, falsche Werte werden abgelehnt',()=>{
 const {d,ordner}=bau();eq.equal(d.setze({speed:1.1,testtext:'Na du?'}).einstellungen.speed,1.1)
 for(const x of [{speed:2},{stability:-1},{seed:1.5},{stimme:'../../x'},{modell:'boese'},{modell:'constructor'},{quatsch:1},{seed:''}])eq.ok(d.setze(x).error,JSON.stringify(x))
 eq.equal(bau(gut,{ordner}).d.einstellungen().testtext,'Na du?')
 fs.writeFileSync(path.join(ordner,'voice-settings.json'),'{"speed":99,"style":0.2}');eq.equal(d.einstellungen().speed,1);eq.equal(d.einstellungen().style,.2)
 fs.writeFileSync(path.join(ordner,'voice-settings.json'),'kaputt');eq.deepEqual(d.einstellungen(),{...STANDARD});eq.deepEqual(d.zuruecksetzen().einstellungen,{...STANDARD})
})
test('Monatslimit hält auch bei parallelen Sätzen, Ablehnung wird erstattet',async()=>{
 const {d,rufe}=bau();d.setze({monatslimit:30});const r=await Promise.all(['Zwanzig Zeichen sind','Noch einmal zwanzig!'].map(t=>d.sage(t)))
 eq.equal(rufe.length,1);eq.equal(r.filter(x=>x.art==='monatslimit').length,1)
 const b=bau(()=>schlecht(401,{status:'invalid_api_key',message:'Invalid API key'}));eq.equal((await b.d.sage('Hallo du')).art,'schluessel');eq.equal(b.d.verbrauch(),0)
})
test('Gleicher Satz gleichzeitig: eine Anfrage',async()=>{const {d,rufe}=bau();await Promise.all([d.sage('Ich höre.'),d.sage('Ich höre.')]);eq.equal(rufe.length,1)})
test('Abbruch wird als Abbruch gemeldet',async()=>{
 const {d}=bau((u,o)=>new Promise((_,n)=>o.signal.addEventListener('abort',()=>n(o.signal.reason))));const p=d.sage('Lange Antwort.');setTimeout(()=>d.stopp(),20);eq.equal((await p).art,'abbruch')
})
test('Offline spricht nur, was schon gespeichert ist',async()=>{const {d,rufe}=bau();await d.sage('Okay.');eq.equal((await d.sage('Okay.',{nurCache:true})).quelle,'cache');eq.equal((await d.sage('Neu.',{nurCache:true})).art,'offline');eq.equal(rufe.length,1)})
test('Fehlerarten',()=>{
 const f=(s,d)=>deute(s,{detail:d}).art
 eq.equal(f(401,{status:'invalid_api_key',message:'Invalid API key'}),'schluessel')
 eq.equal(f(401,{status:'missing_permissions',message:'The API key you used is missing the permission text_to_speech to execute this operation.'}),'berechtigung')
 eq.match(deute(403,{detail:{type:'authorization_error',code:'insufficient_permissions',message:'missing the permission voices_read'}}).text,/Voices \(Lesen\)/)
 eq.equal(f(401,{status:'quota_exceeded',message:'This request exceeds your API key quota of 5000. You have 12 credits remaining.'}),'schluessellimit')
 eq.equal(f(401,{status:'quota_exceeded',message:'This request exceeds your quota of 40000. You have 3 credits remaining, while 20 credits are required.'}),'guthaben')
 eq.equal(f(402,{type:'payment_required',code:'insufficient_credits',message:'x'}),'guthaben')
 eq.equal(f(401,{status:'quota_exceeded',message:'Quota exceeded'}),'kontingent') // nicht unterscheidbar: neutral
 eq.equal(f(404,{code:'voice_not_found'}),'stimme');eq.equal(f(400,{code:'unsupported_model'}),'modell');eq.equal(f(404,{code:'model_not_found'}),'modell')
 eq.equal(f(403,{code:'subscription_required'}),'tarif');eq.equal(f(429,{code:'rate_limit_exceeded'}),'tempo');eq.equal(f(503,null),'stoerung')
 eq.equal(deute(401,null).art,'unklar');eq.equal(deute(422,{detail:[{msg:'x'}]}).art,'unklar');eq.equal(deute(418,'x').art,'unklar')
})
test('Netzwerkfehler und leere Antwort',async()=>{
 eq.equal((await bau(()=>{throw new TypeError('fetch failed')}).d.sage('Hallo')).art,'netz');eq.equal((await bau(()=>new Response('{}')).d.sage('Hallo')).art,'unklar')
 eq.equal((await bau(gut,{schluessel:()=>null}).d.sage('Hallo')).art,'schluessel')
})
test('Verbindungstest erzeugt keine Sprache',async()=>{
 const a=u=>u.endsWith('/models')?new Response(JSON.stringify([{model_id:'eleven_multilingual_v2',name:'Eleven Multilingual v2',can_do_text_to_speech:true}])):u.includes('/voices/')?new Response('{"name":"Lina verspielt"}'):new Response('{"character_limit":40000,"character_count":7007}')
 const {d,rufe}=bau(a),r=await d.pruefe();eq.ok(r.ok);eq.match(r.zeilen.join(),/Lina verspielt.*Multilingual.*32\.993/);eq.ok(rufe.every(x=>!x.u.includes('text-to-speech')))
 const b=await bau(u=>u.includes('/voices/')?schlecht(404,{code:'voice_not_found'}):a(u)).d.pruefe();eq.equal(b.ok,false)
 const c=await bau(u=>u.includes('/user')?schlecht(401,{status:'missing_permissions',message:'missing the permission user_read'}):a(u)).d.pruefe();eq.ok(c.ok);eq.match(c.zeilen.join(),/nicht prüfbar/)
})
test('Sätze werden sinnvoll zusammengefasst',()=>{
 eq.deepEqual(teile(['Guten Morgen, Boss.','Heute ist Montag.','Du hast zwei Termine.','Wie kann ich dir helfen?']),['Guten Morgen, Boss.','Heute ist Montag. Du hast zwei Termine.','Wie kann ich dir helfen?'])
 eq.ok(teile(['x '.repeat(3000)]).every(t=>t.length<=2000));eq.deepEqual(teile(['  ',null].filter(Boolean)),[])
})
test('Stimmpaket: jeder Satz ist speicherbar und wird nur einmal erzeugt',async()=>{
 eq.ok(PAKET.every(unpersoenlich),PAKET.find(t=>!unpersoenlich(t)));eq.equal(new Set(PAKET).size,PAKET.length)
 const {d,rufe}=bau();const s=await d.paketLaden();eq.equal(s.offen,0);await d.paketLaden();eq.equal(rufe.length,PAKET.length)
 const b=bau((u,o,n)=>n>3?schlecht(402,{code:'insufficient_credits'}):gut());eq.match((await b.d.paketLaden()).error,/Guthaben/);eq.equal(b.rufe.length,4)
})

test('Der erste Satz geht allein los, der Rest in handlichen Stücken, kein Zeichen doppelt',()=>{
 const s=['Morgen in Köln: bedeckt, zwei bis fünf Grad.','Es bleibt trocken.','Am Abend klart es auf.'],a=teile(s);eq.deepEqual(a,[s[0],s[1]+' '+s[2]])
 eq.deepEqual(teile(['Gern.',...s]),['Gern.',s[0],s[1]+' '+s[2]]);eq.deepEqual(teile(['Na klar!',s[1],s[2]]),['Na klar! '+s[1],s[2]])
 eq.deepEqual(teile(s,true,true),[s.join(' ')]) // sie spricht schon: zusammen klingt es gleichmäßiger
 const w='Ich steuere deine Programme und Fenster, stelle Timer, trage Termine ein, schreibe Notizen, recherchiere, merke mir Dinge und starte Routinen.';eq.equal(teile([w])[0],'Ich steuere deine Programme und Fenster,');eq.equal(teile([w]).join(' '),w)
 const lang=Array.from({length:12},(_,i)=>'Das ist der Satz mit der Nummer '+i+' in einer langen Antwort.'),t=teile(lang);eq.equal(t.join(' '),lang.join(' '));eq.ok(t.every(x=>x.length<=330)&&t.length>2)
})
test('Begrüßung ist eine zusammenhängende Aufnahme und bleibt gespeichert',()=>{
 for(const s of [['Guten Abend, Boss.','Wie kann ich dir helfen?'],['Guten Morgen, Boss.','Na, gut geschlafen?','Heute stehen zwei Termine an.','Wie kann ich dir helfen?']]){const t=teile(s);eq.equal(t.length,1);eq.ok(unpersoenlich(t[0]))}
 eq.ok(teile(['Guten Abend, Boss.','Der Zahnarzt hat angerufen und möchte dich morgen sprechen.','Wie kann ich dir helfen?']).length>1)
})
