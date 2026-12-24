// Baut FRIDAY-Setup-<Version>.exe: node installer/bauen.mjs [--publish]
// Schritt 1 holt ein eigenes Python für Windows samt Paketen, Schritt 2 packt alles mit electron-builder.
import {execFileSync} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url'
const wurzel=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),ziel=path.join(wurzel,'installer','laufzeit'),win=process.platform==='win32'
const los=(exe,args,mehr={})=>execFileSync(exe,args,{cwd:wurzel,stdio:'inherit',shell:win&&/^np[mx]$/.test(exe),...mehr})
const PY='3.13',veroeffentlichen=process.argv.includes('--publish')
const uv=[['uv',[]],['py',['-m','uv']],['python',['-m','uv']],['python3',['-m','uv']]].find(([e,a])=>{try{execFileSync(e,[...a,'--version'],{stdio:'ignore'});return true}catch{return false}})
if(!uv)throw Error('Bitte zuerst uv installieren: py -m pip install uv')
const ruf=a=>los(uv[0],[...uv[1],...a])
const marke=path.join(ziel,'stand.txt'),soll=PY+'\n'+fs.readFileSync(path.join(wurzel,'backend','requirements.txt'),'utf8')
if(!fs.existsSync(marke)||fs.readFileSync(marke,'utf8')!==soll){
 fs.rmSync(ziel,{recursive:true,force:true});fs.mkdirSync(ziel,{recursive:true})
 ruf(['python','install','cpython-'+PY+'-windows-x86_64-none','--install-dir',path.join(ziel,'roh'),'--no-bin'])
 const [n]=fs.readdirSync(path.join(ziel,'roh')).filter(x=>x.startsWith('cpython-'+PY+'.')&&fs.lstatSync(path.join(ziel,'roh',x)).isDirectory())
 const py=path.join(ziel,'python');fs.renameSync(path.join(ziel,'roh',n),py);fs.rmSync(path.join(ziel,'roh'),{recursive:true,force:true})
 for(const x of ['include','libs','tcl','Scripts','Lib/test','Lib/idlelib','Lib/tkinter','Lib/ensurepip','Lib/turtledemo','Lib/site-packages/pip','python','Lib/venv','DLLs/_tkinter.pyd','DLLs/tcl86t.dll','DLLs/tk86t.dll'])fs.rmSync(path.join(py,x),{recursive:true,force:true})
 ruf(['pip','install','--python-platform','x86_64-pc-windows-msvc','--python-version',PY,'--only-binary',':all:','--no-binary','docopt','--target',path.join(py,'Lib','site-packages'),'-r',path.join('backend','requirements.txt')])
 for(const x of ['bin','Scripts'])fs.rmSync(path.join(py,'Lib','site-packages',x),{recursive:true,force:true})
 // Vorab übersetzen, damit der Start nicht jedes Mal wartet. Geht nur mit derselben Python-Version.
 try{const e=win?path.join(py,'python.exe'):'python3';if(execFileSync(e,['-c','import sys;print("%d.%d"%sys.version_info[:2])']).toString().trim()===PY)los(e,['-m','compileall','-q','-j','0','--invalidation-mode','unchecked-hash',path.join(py,'Lib')])}catch{console.log('Hinweis: Vorab-Übersetzung übersprungen')}
 fs.writeFileSync(marke,soll)
}
const repo=process.env.GITHUB_REPOSITORY?.split('/')
const ziele=repo?['-c.publish.provider=github','-c.publish.owner='+repo[0],'-c.publish.repo='+repo[1],'-c.publish.releaseType=release']:[]
los('npx',['--yes','electron-builder@26.18.0','--win','--x64','--config','installer/electron-builder.yml',...ziele,'--publish',veroeffentlichen&&repo?'always':'never'])
