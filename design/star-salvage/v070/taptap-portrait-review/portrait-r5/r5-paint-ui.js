/* Cosmetic state only; core stats, input, persistence and combat data are untouched. */
(() => {
 const key="lostship.r5.cosmetic-paint.v1", names=["violet","blue","red","teal"];
 let selected="violet";
 try{const v=localStorage.getItem(key);if(names.includes(v))selected=v;}catch{}
 const art=window.SurvivorArt, original=art.draw, counts={};
 art.draw=function(ctx,id,x,y,options){
  if(selected!=="violet"&&(id==="player"||id==="r2_hull_armor")){
   const replacement="r5_"+id+"_"+selected;
   if(art.catalog[replacement]){id=replacement;counts[id]=(counts[id]||0)+1;}
  }
  return original.call(this,ctx,id,x,y,options);
 };
 const buttons=[...document.querySelectorAll("[data-paint]")];
 const panel=document.getElementById("r5PaintScreen"),home=document.getElementById("start");
 const render=()=>{
  for(const el of document.querySelectorAll("[data-r5-hero]"))el.src="./assets/r5-ui/hero-"+selected+".webp";
  document.getElementById("app").style.setProperty("--r5-hero-url",'url("'+new URL("./assets/r5-ui/hero-"+selected+".webp",document.baseURI).href+'")');
  for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.paint===selected));
  const b=buttons.find(x=>x.dataset.paint===selected);
  document.getElementById("r5PaintSelected").textContent=b.querySelector("span").textContent+(window.SurvivorBuild.fixedLocale==="en"?" · Equipped":" · 已装备");
 };
 document.getElementById("r5PaintBtn").onclick=()=>{home.hidden=true;panel.hidden=false;render();};
 document.getElementById("r5PaintBack").onclick=()=>{panel.hidden=true;home.hidden=false;};
 for(const b of buttons)b.onclick=()=>{selected=b.dataset.paint;try{localStorage.setItem(key,selected);}catch{}render();};
 // Always start refit at the top, including returning from the starter picker.
 const dock=document.getElementById("dock"),scroll=document.getElementById("r5DockScroll");
 new MutationObserver(()=>{if(!dock.hidden)scroll.scrollTop=0;}).observe(dock,{attributes:true,attributeFilter:["hidden"]});
 render();
 window.LostshipPaint=Object.freeze({get:()=>selected,drawCounts:()=>({...counts})});
})();