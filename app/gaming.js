// Gaming-Modus: Effekte ruhen, das Gesicht zeichnet höchstens 30 FPS, das Fenster geht in den Mini-Modus. Programme öffnet er nicht.
// Läuft Friday gerade nur in der Notch von EdgeGlass, bleibt sie dort.
{
 icons.gamepad='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/><path d="M17.32 5H6.68a4 4 0 0 0-3.98 3.59C2.6 9.42 2 14.46 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.41-1.41A2 2 0 0 1 9.83 16h4.34a2 2 0 0 1 1.42.59L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.54-.6-6.58-.69-7.26A4 4 0 0 0 17.32 5z"/></svg>'
 let vorher=null
 const gaming=window.gaming={
  get an(){return !!cfg.bewegung?.gaming},
  zeige(){for(const e of all('[data-gaming]')){e.classList.toggle('an',gaming.an);e.setAttribute('aria-pressed',gaming.an);e.title=gaming.an?'Gaming-Modus ausschalten':'Gaming-Modus: Effekte ruhen, Mini-Modus, weniger Leistung'}},
  setze(an){
   const neu=!!an!==gaming.an;cfg.bewegung.gaming=!!an;save();leben.stelle();gaming.zeige()
   if(an){if(!window.notch?.nur&&!window.notch?.ruht&&!mini){vorher=cfg.mode;if($('#panel').open)$('#panel').close();mode(3)}}
   else if(neu&&vorher!==null){const z=vorher;vorher=null;if(mini)mode(z===3?0:z)}
  },
  um(){gaming.setze(!gaming.an);notify(gaming.an?'Gaming-Modus ist an.':'Gaming-Modus ist aus.')}
 }
 document.head.insertAdjacentHTML('beforeend','<style>#gamingKnopf.an{background:var(--a);color:#10203a;border-color:transparent}@media(max-width:1250px){#gamingKnopf span{display:none}}</style>')
 $('#help').insertAdjacentHTML('beforebegin','<button type=button id=gamingKnopf data-gaming>'+I('gamepad')+'<span>Gaming-Modus</span></button>')
 document.addEventListener('click',e=>{if(e.target.closest?.('[data-gaming]'))gaming.um()})
 gaming.zeige()
 // „Mikro an“ sitzt in der Eingabeleiste vor dem Senden-Knopf. Rechts daneben ist zu wenig Platz, dort lag es über dem Gaming-Knopf
 const mikroAn=$('#wakeBadge');$('#bar').insertBefore(mikroAn,$('#cmd').nextElementSibling)
 document.head.insertAdjacentHTML('beforeend','<style>#stage #bar #wakeBadge:not([hidden]){position:static;translate:none;flex:none;white-space:nowrap;margin:0 .3em}#stage #bar #cmd{min-width:0}</style>')
}
