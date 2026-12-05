// v0.7.0 Q1: desktop presentation + input + damage feedback, deliberately isolated
// from game rules, saved state, original art and the domestic export pipeline.
function replaceOnce(s,before,after){
  if(s.split(before).length!==2)throw Error("Expected unique Q1 anchor: "+before.slice(0,120));
  return s.replace(before,()=>after);
}
const desktopQuery="(min-width: 800px) and (min-aspect-ratio: 5/4)";
const fusion=[
  ["./assets/weapons/thunderhive@2x.png","雷暴蜂群"],
  ["./assets/weapons/blastwheel@2x.png","爆裂刃环"],
  ["./assets/v061/eventhorizon@2x.png","星环奇点"],
  ["./assets/v065/weapons/ionbastion@2x.png","星舰壁垒"]
];
function keyIndex(mode,event){
  if(mode!=="upgrade" || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
     event.shiftKey || event.isComposing || event.target?.isContentEditable ||
     ["INPUT","TEXTAREA","SELECT"].includes(event.target?.tagName))return -1;
  return /^[1-3]$/.test(event.key)?Number(event.key)-1:-1;
}

// Shows the current genuine build recipe; never influences the random card pool,
// upgrade cost, RNG, profile, save format or game balance.
function routeProgress(game,recipes,fusions,names,activeMax,passiveMax){
  if(!game)return null;
  const active=game.active||{},passive=game.passive||{},evolved=game.evolved||{},fused=game.fused||{};
  const available=recipes.filter(([a])=>active[a]>0);
  const chosen=available.find(([a])=>a===game.buildFocus) ||
    available.slice().sort((a,b)=>(active[b[0]]||0)-(active[a[0]]||0))[0];
  if(!chosen)return null;
  const [weapon,support,result]=chosen;
  const advanced=fusions.find(([a,b,id])=>(a===weapon||b===weapon)&&!fused[id]);
  const hasEvolved=Boolean(evolved[weapon]);
  const basic=(hasEvolved?"✓ ":"")+(names[weapon]||weapon)+" "+(active[weapon]||0)+"/"+activeMax+
    " ＋ "+(names[support]||support)+" "+(passive[support]||0)+"/"+passiveMax+" → "+(names[result]||result);
  let ultimate="";
  if(advanced){
    const [a,b,id]=advanced,ra=recipes.find(x=>x[0]===a),rb=recipes.find(x=>x[0]===b);
    if(ra&&rb)ultimate=(evolved[a]?"✓ ":"")+(names[ra[2]]||ra[2])+" ＋ "+
      (evolved[b]?"✓ ":"")+(names[rb[2]]||rb[2])+" → "+(names[id]||id);
  }
  return {basic,ultimate};
}

function rewriteQuality(input){
  let {html,game,css}=input;
  const body=html.match(/<body class="crazygames cg-layout-[bc]">/);
  if(!body)throw Error("Q1 must be applied after B or C layout");
  html=replaceOnce(html,body[0],body[0].replace('">',' cg-quality">'));
  html=replaceOnce(html,'<div class="intro-art" aria-hidden="true">','<div class="intro-art">');
  html=replaceOnce(html,'<span class="intro-star star-one">','<span class="intro-star star-one" aria-hidden="true">');
  html=replaceOnce(html,'<span class="intro-star star-two">','<span class="intro-star star-two" aria-hidden="true">');
  const heroAnchor='<span class="intro-star star-two" aria-hidden="true">✦</span>';
  const tiles=fusion.map(([path,name])=>'<div class="cg-fusion-tile"><img src="'+path+'" alt="" width="40" height="40"><span>'+name+'</span></div>').join("");
  html=replaceOnce(html,heroAnchor,heroAnchor+
    '<div class="cg-fusion-preview"><strong>终极融合</strong><div class="cg-fusion-tiles">'+tiles+'</div></div>');
  html=replaceOnce(html,'<p class="small" id="fusionGuide"></p>','<p class="small" id="fusionGuide"></p><div id="cgRouteGuide" class="cg-route-guide" hidden><div id="cgRouteBasic"></div><div id="cgRouteUltimate"></div></div>');
  // A local, nonpersistent visual cue. No RNG calls, no new gameplay state.
  game=replaceOnce(game,"  function resize() {",
    "  const cgDesktop = () => window.matchMedia?.("+JSON.stringify(desktopQuery)+")?.matches === true;\n"+
    "  let cgImpact = null;\n  "+keyIndex.toString()+"\n  "+routeProgress.toString()+"\n  function resize() {");
  game=replaceOnce(game,'      g.metrics.shieldsBlocked++;',
    '      g.metrics.shieldsBlocked++;\n      cgImpact = { world:g, time:g.time, type:"shield" };');
  game=replaceOnce(game,'    g.metrics.shipDamage += damage;',
    '    g.metrics.shipDamage += damage;\n    cgImpact = { world:g, time:g.time, type:"hull" };');
  game=replaceOnce(game,'    drawShip();\n    for (const text of g.texts) {',
    '    drawShip();\n    cgDrawFeedback();\n    for (const text of g.texts) {');
  game=replaceOnce(game,'  function updateHud(force = false) {',
    '  function cgDrawFeedback() {\n'+
    '    if (!cgDesktop() || !g || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;\n'+
    '    if (!cgImpact || cgImpact.world !== g) return;\n'+
    '    const age = g.time - cgImpact.time;\n'+
    '    if (age < 0 || age >= 0.28) return;\n'+
    '    const shield = cgImpact.type === "shield";\n'+
    '    const point = toScreen(g.p.x,g.p.y);\n'+
    '    ctx.save();\n'+
    '    ctx.globalAlpha = (1-age/0.28)*0.55;\n'+
    '    ctx.strokeStyle = shield ? "#73d9e8" : "#ff7597";\n'+
    '    ctx.lineWidth = 3;\n'+
    '    ctx.beginPath();\n'+
    '    ctx.arc(point.x,point.y,26+age*48,0,T);\n'+
    '    ctx.stroke();\n'+
    '    if (!shield) { ctx.globalAlpha *= 0.55; ctx.lineWidth=5; ctx.strokeRect(3,3,VW-6,VH-6); }\n'+
    '    ctx.restore();\n'+
    '  }\n  function updateHud(force = false) {');
  // Keep original control semantics for touch. Make desktop instructions accurate.
  game=replaceOnce(game,
    '    $("footHint").textContent = showOpeningHint ? "拖动躲避 · 经验会自动飞回" : "按住并拖动 · 自动攻击";',
    '    $("footHint").textContent = cgDesktop() ? (showOpeningHint ? "WASD / ↑↓←→ · 经验会自动飞回" : "WASD / ↑↓←→ · 自动攻击") : (showOpeningHint ? "拖动躲避 · 经验会自动飞回" : "按住并拖动 · 自动攻击");');
  // Same pick() handler as mouse; repeated/modifier keys never select a card.
  game=replaceOnce(game,'    const key = event.key.toLowerCase();',
    '    const key = event.key.toLowerCase();\n'+
    '    if (cgDesktop() && g.mode === "upgrade" && /^[1-3]$/.test(key)) {\n'+
    '      const index = keyIndex(g.mode,event);\n'+
    '      if (index >= 0) { event.preventDefault(); pick(index); }\n'+
    '      return;\n'+
    '    }');
  game=replaceOnce(game,'    updateRerollButton();\n    $("upgradeBuild").textContent =',
    '    const cgRoute=cgDesktop()?routeProgress(g,EVO,FUSION,NAMES,activeMaximum(),passiveMaximum()):null;\n'+
    '    $("cgRouteGuide").hidden=!cgRoute;\n'+
    '    if(cgRoute){ $("cgRouteBasic").textContent=cgRoute.basic; $("cgRouteUltimate").textContent=cgRoute.ultimate; $("cgRouteUltimate").hidden=!cgRoute.ultimate; }\n'+
    '    if (cgDesktop()) for (const button of $("upgradeList").querySelectorAll?.("[data-pick]") || []) {\n'+
    '      button.setAttribute("aria-keyshortcuts",String(Number(button.dataset.pick)+1));\n'+
    '    }\n    updateRerollButton();\n    $("upgradeBuild").textContent =');
  // A less cluttered desktop HUD leaves more room for the actual battle.
  // Offscreen warnings must use actual screen edges instead of the old 195px mobile top reserve.
  game=replaceOnce(game,'    if (point.x > 20 && point.x < VW - 20 && point.y > 195 && point.y < VH - 25)\n      return;\n    const x = clamp(point.x, 15, VW - 15),\n      y = clamp(point.y, 195, VH - 25),',
    '    const top = cgDesktop() ? 20 : 195;\n    if (point.x > 20 && point.x < VW - 20 && point.y > top && point.y < VH - 25)\n      return;\n    const x = clamp(point.x, 15, VW - 15),\n      y = clamp(point.y, top, VH - 25),');
  css+=qualityCSS;
  return {html,game,css};
}

const qualityCSS=String.raw`
/* Q1 presentation hypothesis. Original PNGs, no substitute art, no extra network dependencies. */
.cg-fusion-preview { display:none; }
.cg-route-guide {display:none;}
@media (min-width:800px) and (min-aspect-ratio:5/4) {
  body.cg-quality #start {
    width:100%; left:0; transform:none;
    display:grid; grid-template-columns:minmax(0,1.03fr) minmax(0,1fr);
    grid-template-areas:"hero lang" "hero subtitle" "hero title" "hero copy"
      "hero promise" "hero continue" "hero start" "hero dock" "hero record" "hero stamp";
    grid-template-rows:repeat(10,auto); gap:clamp(4px,1vh,10px) clamp(16px,3vw,48px);
    align-content:safe center; align-items:center;
    padding:clamp(14px,5vh,64px) clamp(18px,5vw,96px);
    background:linear-gradient(105deg,#111427aa,#141427ed 65%,#17172bf8),
      url('../assets/v062/space/deep_space@2x.png') center / cover;
    text-align:left; backdrop-filter:none;
  }
  body.cg-quality #start > .language-toggle {grid-area:lang;justify-self:end;align-self:center;min-height:32px;padding:5px 12px;}
  body.cg-quality #start > .subtitle {grid-area:subtitle;font-size:12px;letter-spacing:3px;color:#bda8d9;}
  body.cg-quality #start > h1 {grid-area:title;font-size:clamp(31px,4vw,64px);line-height:1.02;letter-spacing:1px;color:#ffe3ab;}
  body.cg-quality #start > .intro-copy {grid-area:copy;text-align:left;font-size:clamp(12px,1.25vw,17px);line-height:1.5;color:#e7ddf0;}
  body.cg-quality #start > .run-promise {grid-area:promise;justify-content:flex-start;gap:5px;flex-wrap:wrap;font-size:11px;}
  body.cg-quality #start > #continueBtn {grid-area:continue;}
  body.cg-quality #start > #startBtn {grid-area:start;margin:0;}
  body.cg-quality #start > #dockBtn {grid-area:dock;}
  body.cg-quality #start > #recordText {grid-area:record;font-size:11px;}
  body.cg-quality #start > #buildStamp {grid-area:stamp;font-size:9px;}
  body.cg-quality #start > .intro-art {
    grid-area:hero; height:auto; min-height:260px; align-self:stretch;
    display:flex; flex-direction:column; justify-content:center; align-items:center;
    gap:10px; background:radial-gradient(ellipse at 50% 35%,#634e9b55,transparent 63%);
    border:1px solid #8d78b24d; box-shadow:inset 0 0 40px #0c132c99;
    padding:14px 8px;
  }
  body.cg-quality .intro-art > img {
    width:clamp(104px,16vw,208px);height:clamp(104px,16vw,208px);
    max-width:84%;object-fit:contain;image-rendering:pixelated;
    filter:drop-shadow(0 0 12px #93f0e04d) drop-shadow(0 7px 0 #0b1229bb);
  }
  body.cg-quality .intro-orbit { top:27%;width:65%;height:27%;border-color:#a3a8e58a; }
  body.cg-quality .intro-star { display:none; }
  body.cg-quality .cg-fusion-preview {display:grid;gap:9px;text-align:center;align-self:stretch;z-index:2;}
  body.cg-quality .cg-fusion-preview > strong {font-size:12px;letter-spacing:1px;color:#9de9ed;}
  body.cg-quality .cg-fusion-tiles {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;}
  body.cg-quality .cg-fusion-tile {
    display:grid;grid-template-columns:34px minmax(0,1fr);gap:4px;align-items:center;
    min-width:0;padding:5px;border:1px solid #537c9299;background:#18233aeb;
    text-align:left;font-size:10px;line-height:1.2;color:#d5ecf3;overflow-wrap:anywhere;
  }
  body.cg-quality .cg-fusion-tile img {width:32px;height:32px;image-rendering:pixelated;}
  body.cg-quality #start .primary {min-height:44px;box-shadow:0 3px #795b4f,0 0 18px #f4c57a22;}
  body.cg-quality #start .secondary {min-height:38px;}
  body.cg-quality #hud .ship-health,
  body.cg-quality #hud .run-clock,
  body.cg-quality #hud .kill-count {
    background:#101729ec;border-color:#62768e;box-shadow:0 2px 0 #070a16;
  }
  body.cg-quality #hud .mini-label {color:#c2d3eb;font-size:11px;}
  body.cg-quality #hud .slot {background:#15243ad9;border-color:#52647d;}
  body.cg-quality #hud .slot.evo {border-color:#f4c57a;}
  body.cg-quality #hud .slot.fused {border-color:#73d9e8;}
  body.cg-quality #hud .slot.empty {opacity:.18;}
  body.cg-quality #hud .slot small {font-size:9px;}
  body.cg-quality #hud .ship-health.low {border-color:#ff7597;background:#391b32ee;}
  body.cg-quality #upgrade {
    background:linear-gradient(160deg,#17243beF,#17152af7);
    border:1px solid #7182a0;box-shadow:0 0 0 9999px #080b17a8;
    text-align:center;
  }
  body.cg-quality #upgradeList .skill {
    border-color:#71829b;background:linear-gradient(155deg,#25354e,#222239);
    min-height:176px;position:relative;padding:10px 9px;
  }
  body.cg-quality #upgradeList .skill:focus-visible,
  body.cg-quality #upgradeList .skill:hover {outline:2px solid #9be5ef;outline-offset:1px;}
  body.cg-quality #upgradeList .skill.evolution {border:2px solid #f4c57a;background:linear-gradient(155deg,#584032,#29243c);}
  body.cg-quality #upgradeList .skill.fusion {border:2px solid #73d9e8;background:linear-gradient(155deg,#255565,#232942);}
  body.cg-quality #upgradeList .skill::after {
    position:absolute;right:8px;top:8px;color:#dce8f5;background:#132034;
    padding:3px 7px;border:1px solid #708aa6;font:700 12px monospace;
  }
  body.cg-quality #upgradeList [data-pick="0"]::after {content:"1";}
  body.cg-quality #upgradeList [data-pick="1"]::after {content:"2";}
  body.cg-quality #upgradeList [data-pick="2"]::after {content:"3";}
  body.cg-quality #upgradeList .skill .ico {background:#10192a;border-color:#60768f;}
  body.cg-quality #upgradeList .skill .tag {color:#a3e4ee;font-size:11px;}
  body.cg-quality #upgradeList .skill .rank {color:#ffe1a9;}
  body.cg-quality #upgrade .build-footer {font-size:12px;}
  body.cg-quality #upgrade #fusionGuide {display:none;}
  body.cg-quality #upgrade .cg-route-guide {display:grid;gap:3px;font-size:11px;line-height:1.35;padding:6px 10px;text-align:center;background:#111c30;border:1px solid #60768e;color:#c6e6ef;overflow-wrap:anywhere;}
  body.cg-quality #cgRouteUltimate {color:#f4d59c;}
  body.cg-quality #toast.visible {
    background:#142538eF;border:1px solid #73d9e8;color:#e6f9f9;
    width:fit-content;max-width:80%;left:50%;transform:translateX(-50%);
    padding:8px 16px;text-shadow:0 1px #0b1423;
  }
  body.cg-quality #results {width:min(100%,780px);text-align:left;gap:8px;}
  body.cg-quality #results .result-grid {grid-template-columns:repeat(4,minmax(0,1fr));}
  body.cg-quality #results .result-grid > div {background:#223148;border-color:#61738f;}
  body.cg-quality #results .result-grid b {font-size:clamp(16px,2vw,25px);color:#ffe1a9;}
  body.cg-quality #results .actions {grid-template-columns:2fr 1fr;}
  body.cg-quality #results .ship-perks {background:#19283d;border-color:#61738f;}
  body.cg-quality #results .result-weapon {font-size:11px;border-color:#657793;background:#20304a;}
}
@media (min-width:800px) and (min-aspect-ratio:5/4) and (max-height:540px) {
  body.cg-quality #start {padding:12px 18px;gap:4px 16px;}
  body.cg-quality #start > .intro-art {min-height:224px;gap:6px;}
  body.cg-quality #start > h1 {font-size:clamp(29px,4vw,43px);}
  body.cg-quality .intro-art > img {width:112px;height:112px;}
  body.cg-quality #start .primary {min-height:38px;}
  body.cg-quality #start .secondary {min-height:32px;}
  body.cg-quality #upgradeList .skill {min-height:154px;}
}
@media (prefers-reduced-motion: reduce) {
  body.cg-quality .intro-art > img {filter:none;}
}
`;

// Q2 experiment: shorten early regular-enemy arrival travel without increasing
// their spawn count, health, damage, speed, weapon power or XP rewards.
// 280 comes from the fixed-seed probe. Hold through 120s, blend back by 180s.
// This is not yet a tested or selected release balance.
function earlyReach(halfWidth,time,desktop,special){
  if(!desktop||special)return halfWidth;
  const mix=Math.max(0,Math.min(1,(time-120)/60));
  return Math.min(halfWidth,280+(halfWidth-280)*mix);
}
function rewriteRhythm(input){
  let {html,game,css}=input;
  const body=html.match(/<body class="crazygames cg-layout-[bc] cg-quality">/);
  if(!body)throw Error("Q2 requires Q1 layout");
  html=replaceOnce(html,body[0],body[0].replace('">',' cg-rhythm">'));
  game=replaceOnce(game,"  let cgImpact = null;",
    "  let cgImpact = null;\n  let cgArrivalWorld = null, cgArrivals = [];\n  "+earlyReach.toString());
  game=replaceOnce(game,"ex = VW / 2 + 30,","ex = earlyReach(VW / 2 + 30,g.time,cgDesktop(),special),");
  game=replaceOnce(game,"    g.enemy.push(enemy);\n    g.metrics.spawned[type]",
    "    g.enemy.push(enemy);\n    if (cgDesktop() && !special && g.time < 180) {\n"+
    "      if (cgArrivalWorld !== g) { cgArrivalWorld=g; cgArrivals=[]; }\n"+
    "      const point=toScreen(enemy.x,enemy.y);\n"+
    "      if (point.x >= 0 && point.x <= VW && point.y >= 0 && point.y <= VH) {\n"+
    "        cgArrivals.push({x:enemy.x,y:enemy.y,time:g.time,r:enemy.radius});\n"+
    "        if (cgArrivals.length>32) cgArrivals.shift();\n"+
    "      }\n"+
    "    }\n    g.metrics.spawned[type]");
  game=replaceOnce(game,"  function render() {\n    background();\n    if (!g || !window.SurvivorArt.loaded()) return;",
    "  function cgDrawArrivals() {\n"+
    "    if (cgArrivalWorld!==g || !cgDesktop()) return;\n"+
    "    cgArrivals=cgArrivals.filter(a=>g.time>=a.time&&g.time-a.time<0.42);\n"+
    "    if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;\n"+
    "    ctx.save();\n"+
    "    for(const a of cgArrivals){\n"+
    "      const p=toScreen(a.x,a.y),t=(g.time-a.time)/0.42;\n"+
    "      ctx.globalAlpha=(1-t)*0.65;\n"+
    "      ctx.strokeStyle='#b697f0';ctx.lineWidth=2;\n"+
    "      ctx.beginPath();ctx.ellipse(p.x,p.y,a.r*(1.6+t),a.r*(0.65+t*0.5),0,0,T);ctx.stroke();\n"+
    "      ctx.strokeStyle='#d7b7ff';ctx.lineWidth=1;\n"+
    "      ctx.beginPath();ctx.ellipse(p.x,p.y,a.r*(1+t),a.r*(0.4+t*0.4),0,0,T);ctx.stroke();\n"+
    "    }\n"+
    "    ctx.restore();\n"+
    "  }\n"+
    "  function render() {\n    background();\n    if (!g || !window.SurvivorArt.loaded()) return;\n    cgDrawArrivals();");
  return {html,game,css};
}

module.exports={rewriteQuality,rewriteRhythm,earlyReach,keyIndex,fusion,routeProgress};
