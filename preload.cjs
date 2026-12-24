const {contextBridge,ipcRenderer}=require('electron')
const namen=['voice','update','stats','launch','listen','move','screens','mini','window','wake','backend','oeffne','autostart','infobereich','ordner','verknuepfung','bildschirmfoto','ziehen']
const methods=Object.fromEntries(namen.map(k=>[k,(...args)=>ipcRenderer.invoke(k,...args)]))
methods.speech=f=>ipcRenderer.on('speech',(_,x)=>f(x))
methods.voicePaket=f=>ipcRenderer.on('voice-paket',(_,x)=>f(x))
methods.updateNeu=f=>ipcRenderer.on('update-neu',(_,x)=>f(x))
methods.kurztaste=f=>ipcRenderer.on('kurztaste',(_,x)=>f(x))
methods.backendNeu=f=>ipcRenderer.on('backend-neu',(_,x)=>f(x))
contextBridge.exposeInMainWorld('friday',methods)
