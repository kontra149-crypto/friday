// Insel-Modus in der Oberfläche: Ruhe (146 × 30), Sprechen (270 × 42), offen (364 × 151). Friday selbst ist dieselbe Figur, nur klein.
// Fenster, Klickdurchlass und Zeiger regelt insel.cjs.
const inselForm={
 ruhe:{w:146,h:30,r:12,ax:18,ay:15,ah:55},rede:{w:270,h:42,r:17,ax:25,ay:21,ah:78},offen:{w:364,h:151,r:190,ax:62,ay:82,ah:236}
}
/** Welche Form passt? Von selbst klappt sie nie ganz auf, das macht nur die Maus. */
const inselZustand=({dialog,maus,tippt,mood})=>dialog?'ruhe':maus||tippt?'offen':mood==='talk'||mood==='listen'||mood==='think'?'rede':'ruhe'
if(typeof module!=='undefined')module.exports={inselForm,inselZustand}
if(typeof document!=='undefined'){
 const insel=window.insel={an:false,maus:false,tippt:false,anker:'m',form:'',zu:null}
 document.head.insertAdjacentHTML('beforeend',`<style>
body.insel{overflow:clip!important}body.insel #stage{position:absolute!important;top:0;left:var(--ix,0px);width:var(--iw);height:var(--ih)!important;min-height:0!important;padding:0!important;border-radius:0 0 var(--ir) var(--ir)!important;overflow:clip!important;perspective:none;
 background:radial-gradient(120% 150% at 12% 0,color-mix(in srgb,var(--a) 20%,#14203a),#0e182c 62%)!important;border:1px solid #ffffff24;border-top:0;box-sizing:border-box;transition:width .3s cubic-bezier(.2,.9,.25,1.04),height .3s cubic-bezier(.2,.9,.25,1.04),left .3s cubic-bezier(.2,.9,.25,1.04),border-radius .3s!important}
body.insel #stage>*:not(#avatar):not(#insel),body.insel #shine{display:none!important}
body.insel #stage #avatar{left:var(--ax)!important;top:var(--ay)!important;height:var(--ah)!important;width:auto;transform:translate(-51%,-43%)!important;scale:1!important;filter:none!important;mask-image:none!important;pointer-events:none!important;clip-path:circle(var(--ac) at 51% 43%);
 transition:left .3s cubic-bezier(.2,.9,.25,1.04),top .3s cubic-bezier(.2,.9,.25,1.04),height .3s cubic-bezier(.2,.9,.25,1.04),clip-path .3s!important}
body.insel #photo{animation:none!important;transform:none!important}body.insel[data-insel=offen] #stage #avatar{mask-image:linear-gradient(90deg,#000 66%,transparent 97%)!important}
#inselBild{display:none}body.insel #inselBild{display:block;position:absolute;inset:0;width:100%;height:100%;z-index:1}body.insel #photo>canvas{opacity:0!important}
#insel{display:none}body.insel #insel{display:block;position:absolute;inset:0;z-index:5;font:12px/1.35 'Segoe UI',sans-serif;color:#eef4ff}
#insel .kurz{position:absolute;inset:0 12px 0 calc(var(--ax) + var(--ac) + 8px);display:flex;align-items:center;gap:8px;transition:opacity .16s}#insel .kurz b{flex:1;min-width:0;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#insel .wellen{display:flex;gap:2px;align-items:center;height:16px}#insel .wellen i{width:2.5px;height:100%;border-radius:2px;background:var(--a);transform:scaleY(.18);transition:transform .09s}body[data-insel=ruhe] #insel .wellen i{width:3.5px;height:3.5px;transform:none;border-radius:50%;opacity:.75}
#insel .voll{position:absolute;inset:9px 12px 10px 130px;display:flex;flex-direction:column;gap:6px;opacity:0;visibility:hidden;transition:opacity .18s}
body[data-insel=offen] #insel .kurz{opacity:0;pointer-events:none}body[data-insel=offen] #insel .voll{opacity:1;visibility:visible;transition-delay:.1s}
#insel .kopf{display:flex;align-items:center;gap:7px;font-weight:600;cursor:grab}#insel .kopf span{color:#b4c2d8;font-weight:400;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#insel p{margin:0;flex:1;min-height:0;overflow:auto;white-space:pre-line;overflow-wrap:anywhere;color:#d5e0f2;scrollbar-width:thin;scrollbar-color:#ffffff50 transparent;user-select:text;cursor:auto}
#insel form{display:flex;gap:5px;margin:0}#insel input{flex:1;min-width:0;height:27px;box-sizing:border-box;padding:0 10px;border-radius:14px;border:1px solid #ffffff2b;background:#ffffff12;color:#fff;font:inherit}#insel input:focus{outline:1.5px solid var(--a)}
#insel button{width:27px;height:27px;flex:none;padding:0;display:grid;place-items:center;border-radius:50%;border:1px solid #ffffff2b;background:#ffffff14;color:#eef4ff}#insel button:hover{background:#ffffff2e}#insel button svg{width:14px;height:14px}#insel button.an{background:var(--a);color:#10203a}#insel .kopf button{width:22px;height:22px;border:0;background:none}
body.insel #panel{max-height:calc(100dvh - 60px);width:calc(100vw - 20px);box-sizing:border-box;margin-top:46px}
</style>`)
 $('nav').insertAdjacentHTML('beforeend','<button id=inselKnopf title="Dynamic Island: Friday klein am oberen Rand" aria-label="Insel" onclick="inselModus()">'+I('minus')+'<span>Insel</span></button>')
 st.insertAdjacentHTML('beforeend','<div id=insel><div class=kurz><b>Friday</b><div class=wellen aria-hidden=true>'+'<i></i>'.repeat(4)+'</div></div><div class=voll><div class=kopf>Friday<span></span><button type=button data-w=stopp title="Stopp" aria-label="Stopp">'+I('square')+'</button><button type=button data-w=gross title="Großes Fenster" aria-label="Großes Fenster">'+I('maximize')+'</button></div><p data-fest></p><form><input placeholder="Frag Friday …" aria-label="Frag Friday" maxlength=500 autocomplete=off><button type=button data-w=mikro title="Sprechen" aria-label="Sprechen">'+I('mic')+'</button></form></div></div>')
 // Ein Gesicht mit 30 Punkten Höhe flimmert, wenn der Browser es nur grob verkleinert: Hier wird jedes Bild sauber gemittelt
 const klein=document.createElement('canvas'),pinsel=klein.getContext('2d');klein.id='inselBild';$('#avatar').append(klein)
 insel.male=()=>{
  if(!insel.an)return;const q=$('#photo canvas');if(!q?.width)return
  const h=Math.round(inselForm[document.body.dataset.insel||'ruhe'].ah*devicePixelRatio),w=Math.round(h*2/3);if(klein.height!==h||klein.width!==w){klein.width=w;klein.height=h}
  pinsel.imageSmoothingQuality='high';pinsel.clearRect(0,0,w,h);pinsel.drawImage(q,0,0,w,h)
 }
 const E=$('#insel'),kurz=E.querySelector('.kurz b'),wellen=[...E.querySelectorAll('.wellen i')],lage=E.querySelector('.kopf span'),text=E.querySelector('p'),feld=E.querySelector('input'),mikro=E.querySelector('[data-w=mikro]'),LAGE={idle:'Bereit',listen:'Hört zu',think:'Denkt nach',talk:'Spricht',sleep:'Schläft',success:'Erledigt',warn:'Achtung'}
 const setze=(e,k,v)=>{if(e[k]!==v)e[k]=v}
 function forme(){
  if(!insel.an)return;const n=inselZustand({dialog:$('#panel').open,maus:insel.maus,tippt:insel.tippt,mood}),f=inselForm[n],x=insel.anker==='l'?0:insel.anker==='r'?innerWidth-f.w:Math.round((innerWidth-f.w)/2)
  const s=n+x;if(s===insel.form)return;insel.form=s;document.body.dataset.insel=n
  for(const [k,v] of Object.entries({ix:x,iw:f.w,ih:f.h,ir:n==='offen'?22:Math.round(f.h/2),ax:f.ax,ay:f.ay,ah:f.ah,ac:f.r}))document.body.style.setProperty('--'+k,v+'px')
  desk.insel('masse',{x,y:0,width:f.w,height:f.h})
 }
 function bild(){
  if(!insel.an)return
  forme();const a=$('#answer'),satz=a.querySelector('.jetzt')?.textContent||a.textContent
  setze(kurz,'textContent',mood==='talk'?satz:mood==='listen'?'Ich höre zu':mood==='think'?'Einen Moment …':'Friday');setze(lage,'textContent',LAGE[mood]||$('#state').textContent);setze(text,'textContent',a.textContent)
  mikro.classList.toggle('an',mood==='listen')
  const p=mood==='talk'?.35+.65*(window.gesichtBild?.wort?.offen??.5):mood==='listen'?Math.min(1,.2+(window.fridayLive?.pegel||0)*5):0,t=performance.now()/1000
  if(mood!=='idle')wellen.forEach((w,i)=>w.style.transform='scaleY('+(.18+.82*p*Math.abs(Math.sin(t*(7+i*1.7)+i*1.9))).toFixed(2)+')');else if(wellen[0].style.transform)wellen.forEach(w=>w.style.transform='')
 }
 const nachbar=()=>{if(insel.an&&window.fridayLive?.verbunden)fridayLive.sende({type:'insel'})}
 const pulsInsel=pulse;pulse=function(i){if(!insel.an)pulsInsel(i)} // eine Antwort holt sie nicht aus der Insel
 const modusInsel=mode;mode=function(i,c=true){
  if(insel.an&&!insel.wechsel){insel.an=false;insel.form='';clearInterval(insel.uhr);clearInterval(insel.sucht);document.body.classList.remove('insel');delete document.body.dataset.insel;cfg.insel=false;desk.mini(false);mini=false}
  modusInsel(i,c)
 }
 window.inselModus=()=>{
  if(!desk?.insel)return notify('Die Insel gibt es im Desktop-Programm.');if(insel.an)return
  insel.an=insel.wechsel=true;insel.maus=insel.tippt=false;if($('#panel').open)$('#panel').close();if(edit)toggleEdit()
  desk.mini('insel').then(()=>{document.body.classList.add('insel');cfg.insel=true;mode(3);st.scrollTop=0;insel.wechsel=false;insel.uhr=setInterval(bild,66);nachbar();insel.sucht=setInterval(nachbar,2500);bild()})
 }
 if(cfg.insel&&desk?.insel)setTimeout(()=>inselModus(),1500) // so weiter, wie du sie verlassen hast
 desk?.inselNeu?.(x=>{
  if(x.anker){insel.anker=x.anker;insel.form='';forme()}
  if('maus' in x){clearTimeout(insel.zu);if(x.maus){insel.maus=true;forme()}else insel.zu=setTimeout(()=>{insel.maus=false;forme()},380)}
 })
 window.addEventListener('resize',()=>{insel.form='';forme()})
 feld.addEventListener('focus',()=>{insel.tippt=true});feld.addEventListener('blur',()=>{insel.tippt=false})
 E.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const t=feld.value.trim();if(t){feld.value='';command(t)}})
 E.addEventListener('click',e=>{const w=e.target.closest('button')?.dataset.w;if(w==='gross')zentrale();else if(w==='mikro')$('#mic').click();else if(w==='stopp')window.fridayLive?.verbunden?fridayLive.sende({type:'stopp'}):idleNow()})
 // Rückfragen und Einstellungen brauchen Platz: Das Fenster wächst unter der Insel und wird danach wieder klein
 new MutationObserver(()=>{if(!insel.an)return;desk.insel('dialog',$('#panel').open);forme()}).observe($('#panel'),{attributes:true,attributeFilter:['open']})
 // ---- Blick: Der Zeiger kommt vom Hauptprozess, deshalb folgt sie ihm auch über der Kopfleiste, anderen Fenstern und dem zweiten Bildschirm
 let selbst=0;window.addEventListener('pointermove',()=>{selbst=performance.now()},true)
 desk?.zeiger?.(([x,y])=>{const t=performance.now();window.zeigerWelt=true;if(t-selbst<60)return
  if(cursorTarget&&Math.hypot(x-cursorTarget[0],y-cursorTarget[1])<2)return
  lastPointer=t;cursorTarget=[x,y];px=Math.max(-.5,Math.min(.5,x/innerWidth-.5));py=Math.max(-.5,Math.min(.5,y/innerHeight-.5))})
}
