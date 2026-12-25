// Prüft auf echtem Windows den Weg des Knopfs „Einrichten“: laden, einstellen, starten, lesen
const S=require('../sensoren.cjs'),fs=require('node:fs')
const s=S.sensoren({melde:x=>console.log('Temperaturen:',x.text)})
s.richteEin().then(async()=>{
 const exe=S.finde(),d=await S.hole();console.log('Programm',exe);if(exe)console.log(fs.readFileSync(exe.replace(/exe$/,'config'),'utf8').slice(0,600))
 console.log('Schnittstelle',d?'antwortet, '+JSON.stringify(S.ausLhm(d)):'antwortet nicht');if(d)fs.writeFileSync('probe/lhm.json',JSON.stringify(d))
 process.exit(exe&&d?0:1)
}).catch(e=>{console.log(e);process.exit(1)})
