/* Only disclosure state. No original input/game handlers replaced. */
(() => {
 const m=matchMedia('(orientation: portrait)');
 const groups=[document.getElementById('r4Settings'),document.getElementById('r4ResultMore')];
 const sync=()=>groups.forEach(e=>{e.open=!m.matches;});
 m.addEventListener('change',sync);sync();
 // Collapse secondary actions when a fresh result is shown; keep language-aware real home action.
 const result=document.getElementById('results');
 new MutationObserver(()=>{if(!result.hidden&&m.matches)document.getElementById('r4ResultMore').open=false;}).observe(result,{attributes:true,attributeFilter:['hidden']});
 const menu=document.getElementById('menuBtn');
 const name=()=>{if(m.matches){const label=document.documentElement.lang.toLowerCase().startsWith('en')?'Home':'主页';if(menu.textContent!==label)menu.textContent=label;}};
 new MutationObserver(name).observe(menu,{childList:true,characterData:true,subtree:true});
 new MutationObserver(name).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 name();
})();