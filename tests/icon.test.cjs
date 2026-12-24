// App-Symbol: alle Größen mit Transparenz, überall eingebunden, nirgends als Gesicht benutzt
const test=require('node:test'),eq=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),lies=p=>fs.readFileSync(path.join(__dirname,'..',p))
test('ICO enthält alle zehn Größen in 32 Bit',()=>{
 const b=lies('app/friday.ico');eq.equal(b.readUInt16LE(2),1);const g=[];for(let i=0;i<b.readUInt16LE(4);i++){const o=6+16*i;g.push(b[o]||256);eq.equal(b[o],b[o+1]);eq.equal(b.readUInt16LE(o+6),32);eq.ok(b.readUInt32LE(o+12)+b.readUInt32LE(o+8)<=b.length)}
 eq.deepEqual(g.sort((a,c)=>a-c),[16,20,24,32,40,48,64,96,128,256])
})
test('PNG hat 1024 Pixel und einen Alphakanal',()=>{const b=lies('app/friday.png');eq.equal(b.toString('latin1',1,4),'PNG');eq.equal(b.readUInt32BE(16),1024);eq.equal(b.readUInt32BE(20),1024);eq.equal(b[25],6)})
test('Fenster, Infobereich, Verknüpfung, Programm und Installer nutzen das Symbol',()=>{
 const m=lies('main.cjs')+'',y=lies('installer/electron-builder.yml')+'',h=lies('app/index.html').subarray(0,400000)+''
 eq.equal(m.split("path.join(__dirname,'app','friday.ico')").length-1,3);eq.match(y,/^  icon: app\/friday\.ico$/m);eq.match(y,/installerIcon: app\/friday\.ico/);eq.match(y,/uninstallerIcon: app\/friday\.ico/)
 eq.match(y,/^appId: app\.friday\.assistent$/m);eq.match(y,/guid: ab175e35-9a85-518e-945f-b10498b7bf63/) // Identität bleibt, sonst greifen Updates nicht
 const t=lies('app/index.html')+'';eq.equal(t.split('friday.png').length-1,1);eq.match(h,/<link rel=icon href=friday\.ico>/)
})
