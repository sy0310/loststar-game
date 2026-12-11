/* Actual runtime screenshots. No fixture or replacement of game state. */
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium, webkit } = require("@playwright/test");
const [base, out, engine="chromium", mode="main"] = process.argv.slice(2);
const language=mode==="en"?"en":"zh-CN";
const sizes=[[390,844,language],[360,640,language],[430,932,language],[844,390,language]];
const versions=[language==="en"?"en":"cn"];
const ready = () => window.SurvivorDemo?.ready() &&
  window.SurvivorArt && SurvivorArt.loaded()===Object.keys(SurvivorArt.catalog).length;
const report=[];
const assert = (condition,message) => { if(!condition) throw Error(message); };
async function panel(page,selector) {
  await page.locator(selector).waitFor({state:"visible",timeout:30000});
  await page.evaluate(()=>document.fonts.ready);
}
async function capture(page, dir, name, sel, result, enforce) {
  await panel(page,sel);
  const data=await page.locator(sel).evaluate((el)=>{
    const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
    const visible=e=>{const s=getComputedStyle(e);return !e.closest("[hidden]")&&!e.closest("details:not([open]) > :not(summary),details:not([open]) > :not(summary) *")&&s.display!=="none"&&s.visibility!=="hidden"&&e.getClientRects().length>0;};
    const app=document.querySelector("#app"), box=rect(el), appBox=rect(app);
    const controls=[...el.querySelectorAll("button:not(:disabled),select,summary,input:not([type=hidden])")].filter(visible).map(e=>{
      const b=rect(e),scroll=e.closest(".rc31-scroll");
      const sb=scroll?rect(scroll):box;
      return {id:e.id||e.getAttribute("data-pick")||e.textContent.trim().slice(0,45),...b,
        horizontalClip:b.x<sb.x-2||b.right>sb.right+2,verticallyVisible:b.y>=sb.y-2&&b.bottom<=sb.bottom+2};
    });
    const cards=[...el.querySelectorAll("#upgradeList button[data-pick]")].filter(visible).map(e=>{
      const b=rect(e),s=rect(e.closest(".rc31-scroll")||el);
      return {name:e.textContent.trim().slice(0,100),...b,fullyVisible:b.y>=s.y-2&&b.bottom<=s.bottom+2};
    });
    const pause=el.querySelector("#pauseBtn"),head=el.querySelector(".rc3-pause-head"),stats=el.querySelector(".rc3-pause-data"),audio=el.querySelector(".rc3-pause-actions");
    const slots=el.querySelectorAll("#loadout .slot").length;
    return {box,appBox,controls,cards,slots,text:el.innerText,viewport:{w:innerWidth,h:innerHeight},portrait:matchMedia("(orientation: portrait)").matches,
      pause:pause&&visible(pause)?rect(pause):null,head:head?rect(head):null,stats:stats?rect(stats):null,audio:audio?rect(audio):null,
      primary:[...el.querySelectorAll("#resumeBtn,#retryBtn,#r5Continue")].filter(visible).map(x=>({id:x.id,bg:getComputedStyle(x).backgroundImage,color:getComputedStyle(x).color,...rect(x)})),
      selected:[...el.querySelectorAll("#rc3ArchiveTabs [aria-pressed=true],.rc31-archive-item[aria-pressed=true]")].filter(visible).map(x=>({bg:getComputedStyle(x).backgroundColor,shadow:getComputedStyle(x).boxShadow})),
      scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,cssVersion:getComputedStyle(app).getPropertyValue("--r5-review").trim(),
      build:window.SurvivorBuild?.version,locale:document.documentElement.lang};
  });
  await page.screenshot({path:path.join(dir,name+".png"),animations:"disabled"});
  result.shots[name]=data;
  if(!enforce) return;
  const failures=result.failures;
  if (data.locale==="en" && /[\u3400-\u9fff]/.test(data.text)) failures.push(name+": Chinese text in the English build");
  const bad=data.controls.filter(x=>x.horizontalClip);
  if(data.portrait&&bad.length) failures.push(name+": horizontally clipped controls "+bad.map(x=>x.id).join(", "));
  if(data.portrait&&(data.box.x<data.appBox.x-2||data.box.right>data.appBox.right+2)) failures.push(name+": panel exceeds app safe bounds");
  if(name==="02-hud"&&data.portrait){
    if(!data.pause||data.pause.w<44||data.pause.h<44) failures.push("HUD pause hit target smaller than 44px");
    if(data.slots!==12) failures.push("HUD expected 12 slots, saw "+data.slots);
  }
  if(name==="03-upgrade"&&data.viewport.w===390&&data.viewport.h===844&&data.cards.length===3&&!data.cards.every(c=>c.fullyVisible)) failures.push("390x844 normal upgrade: not all three cards fully visible");
  if(name==="04-pause"&&data.portrait&&data.stats&&data.audio&&data.audio.h>0&&data.stats.y>data.audio.y) failures.push("Pause audio still precedes voyage status");
  if(data.portrait&&["04-pause","08-results"].includes(name)&&!data.primary.some(x=>x.color==="rgb(24, 32, 44)"&&x.h>=44)) failures.push(name+": primary action lacks R4 highlight");
  if(data.portrait&&name==="04-pause"&&data.controls.some(x=>x.id==="musicVolume")) failures.push("Pause settings not collapsed");
  if(data.portrait&&name==="08-results"&&data.controls.some(x=>x.id==="r5ResultRecords")) failures.push("Result extra shortcuts not collapsed");
  if(data.portrait&&name==="11-pause-audio"){
    const motion=data.controls.find(x=>x.id==="rc3Motion"),sfx=data.controls.find(x=>x.id==="sfxVolume");
    if(!motion?.verticallyVisible||!sfx?.verticallyVisible) failures.push("Audio controls not reachable after scrolling");
  }
  if(data.portrait&&name==="06-archive"&&!data.selected.some(x=>x.shadow!=="none")) failures.push("Active archive tab lacks selection treatment");
  if(data.portrait&&name==="10-starter-picker"){
    const back=data.controls.find(x=>x.id==="closeLaunchBtn");
    if(!back||!back.verticallyVisible||back.h<44) failures.push("Starter return not initially reachable");
  }
  if(data.portrait&&!data.cssVersion) failures.push(name+": R5 CSS scope inactive");
  if(!data.portrait&&data.cssVersion) failures.push(name+": R5 portrait CSS leaked into landscape");
}
async function visit(browser,version,w,h,locale) {
  const dir=path.join(out,engine,version,w+"x"+h+"-"+locale);
  await fs.mkdir(dir,{recursive:true});
  const result={version,engine,viewport:[w,h],locale,shots:{},errors:[],failures:[]};
  report.push(result);
  const portrait=h>w;
  const context=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:portrait,isMobile:portrait,locale});
  try {
    const page=await context.newPage();
    page.on("pageerror",e=>result.errors.push(String(e)));
    page.on("response",r=>{if(r.status()>=400) result.errors.push(r.status()+" "+r.url());});
    await context.addInitScript(({locale})=>{try{localStorage.setItem("loststar.survivor.locale.v1",locale==="en"?"zh-CN":"en");}catch{}},{locale});
    await page.goto(base+"/"+version+"/?lang="+(locale==="en"?"zh-CN":"en"),{waitUntil:"domcontentloaded",timeout:60000});
    await page.waitForFunction(ready,null,{timeout:90000});
    assert(await page.evaluate(()=>document.documentElement.lang)===locale,"fixed locale ignored");
    assert(await page.locator("[data-language-toggle]").count()===0,"language switch exists");
    await page.evaluate(()=>SurvivorI18n.setLocale(document.documentElement.lang==="en"?"zh-CN":"en"));
    assert(await page.evaluate(()=>SurvivorI18n.getLocale())===locale,"API overrides fixed locale");
    await page.evaluate(()=>document.fonts.ready);
    if(portrait) {
      const top=h===844?47:24,bottom=h===844?34:16;
      await page.addStyleTag({content:"body.taptap-mobile{--tap-top:"+top+"px;--tap-right:8px;--tap-bottom:"+bottom+"px;--tap-left:8px}"});
    }
    if(!portrait) {
      // A separate viewport regression: no R2 variables or layout in landscape.
      // The TapTap runtime may itself impose portrait rotation; don't bypass it.
      await page.screenshot({path:path.join(dir,"landscape.png")});
      const value=await page.evaluate(()=>getComputedStyle(document.querySelector("#app")).getPropertyValue("--r5-review").trim());
      if(value) result.failures.push("R5 portrait CSS leaked into landscape");
      return;
    }
    const enforce=true;
    const snap=(name,sel)=>capture(page,dir,name,sel,result,enforce);
    const click=async(sel)=>{await page.locator(sel).first().click({timeout:30000});};
    await snap("01-home","#start");
    if(enforce){
      const hero=await page.locator(".r4-home-art img").evaluate(el=>({loaded:el.complete&&el.naturalWidth>0,w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height,src:el.getAttribute("src")}));
      result.hero=hero;
      if(!hero.loaded||hero.w<200||hero.h<120||!hero.src.endsWith("/hero-violet.webp")) result.failures.push("Approved R5 hero art did not display");
    }
    assert(await page.locator("#start .tap-home-nav button").count()===4,"wrong homepage navigation count");
    await click("#r5PaintBtn");await snap("13-paint","#r5PaintScreen");
    await click('[data-paint="blue"]');await snap("14-paint-selected","#r5PaintScreen");
    assert(await page.evaluate(()=>LostshipPaint.get())==="blue","paint not applied");
    await click("#r5PaintBack");await panel(page,"#start");
    await page.reload({waitUntil:"domcontentloaded"});await page.waitForFunction(ready,null,{timeout:90000});
    assert(await page.evaluate(()=>LostshipPaint.get())==="blue","paint not persistent");
    if(portrait){const top=h===844?47:24,bottom=h===844?34:16;await page.addStyleTag({content:"body.taptap-mobile{--tap-top:"+top+"px;--tap-right:8px;--tap-bottom:"+bottom+"px;--tap-left:8px}"});}
    // Show the approved original art in the main hangar/archives, then reselect
    // blue for a genuine combat rendering test in a separate frame.
    await click("#r5PaintBtn");await click('[data-paint="violet"]');await click("#r5PaintBack");
    await click("#dockBtn"); await snap("05-refit","#dock");
    const dockGeometry=await page.locator("#dock").evaluate(e=>{const r=x=>{const b=x.getBoundingClientRect();return {top:b.top,bottom:b.bottom};};return {body:r(e.querySelector("#r5DockScroll")),footer:r(e.querySelector(".r3-action-row")),scrollHeight:e.querySelector("#r5DockScroll").scrollHeight,clientHeight:e.querySelector("#r5DockScroll").clientHeight};});
    result.dockGeometry=dockGeometry;
    const dockArt=await page.locator("#dock .rc3-dock-ship img").evaluate(i=>{const b=i.getBoundingClientRect(),p=i.parentElement.getBoundingClientRect();return {loaded:i.complete&&i.naturalWidth>0,fit:getComputedStyle(i).objectFit,contained:b.top>=p.top-1&&b.bottom<=p.bottom+1&&b.left>=p.left-1&&b.right<=p.right+1,image:{w:b.width,h:b.height},figure:{w:p.width,h:p.height}}});
    result.dockArt=dockArt;
    assert(dockArt.loaded&&dockArt.contained&&dockArt.fit==="contain","refit ship image clipped");
    assert(dockGeometry.body.bottom<=dockGeometry.footer.top+1,"refit footer overlaps scroll body");
    await page.locator("#chooseLaunchBtn").scrollIntoViewIfNeeded();
    await snap("15-refit-starting-weapon","#dock");
    await click("#chooseLaunchBtn"); await snap("10-starter-picker","#launchPicker");
    await click("#closeLaunchBtn"); await panel(page,"#dock");
    await click("#closeDockBtn"); await panel(page,"#start");
    await click("#rc3HomeArchive"); await panel(page,"#r3Archive");
    await click('#rc3ArchiveTabs button[data-pane="rc3ArchiveArms"]');
    await snap("06-archive","#r3Archive");
    const tabRows=await page.locator("#rc3ArchiveTabs button").evaluateAll(xs=>[...new Set(xs.map(x=>Math.round(x.getBoundingClientRect().top)))]);
    assert(tabRows.length===1,"archive categories wrap onto multiple rows");
    await click("#rc3ArchiveArms .rc31-archive-item");
    await panel(page,"#rc31ArchiveDetail");
    await page.locator("#rc31ArchiveDetail").scrollIntoViewIfNeeded();
    await snap("07-equipment-detail","#r3Archive");
    await click("#r3ArchiveClose"); await panel(page,"#start");
    await click("#r5PaintBtn");await click('[data-paint="blue"]');await click("#r5PaintBack");
    await page.locator("#startBtn").click({timeout:30000});
    await page.waitForFunction(()=>window.SurvivorDemo?.state()?.mode==="play",null,{timeout:30000});
    // Normal auto-fire, never inject cards. Capture after first genuine choice.
    await page.locator("#upgrade").waitFor({state:"visible",timeout:90000});
    await snap("03-upgrade","#upgrade");
    assert(await page.locator("#upgradeList button[data-pick]").count()>0,"no genuine cards");
    await click("#upgradeList button[data-pick]");
    await page.locator("#upgrade").waitFor({state:"hidden",timeout:30000});
    await snap("02-hud","#hud");
    await page.waitForFunction(()=>LostshipPaint.drawCounts().r5_player_blue>0&&LostshipPaint.drawCounts().r5_r2_hull_armor_blue>0);
    result.paintDrawCounts=await page.evaluate(()=>LostshipPaint.drawCounts());
    await click("#pauseBtn"); await snap("04-pause","#pause");
    if(enforce){
      await page.locator("#r4Settings summary").click();
      await page.locator("#rc3Motion").scrollIntoViewIfNeeded();
      await snap("11-pause-audio","#pause");
      await page.locator("#r4Settings summary").click();
      await page.locator("#resumeBtn").scrollIntoViewIfNeeded();
    }
    await click("#resumeBtn"); await page.locator("#pause").waitFor({state:"hidden"});
    await click("#pauseBtn"); await panel(page,"#pause");
    await click("#leaveBtn");
    // The original UI may prompt for confirmation; do not fabricate results.
    await snap("08-results","#results");
    assert(await page.locator("#results .cg-result-banner").evaluate(el=>getComputedStyle(el).backgroundImage.includes("hero-blue.webp")),"result uses stale ship artwork");
    result.stats=await page.locator("#results").evaluate(e=>Object.fromEntries(["statTime","statKills","statScrap","statLevel"].map(id=>[id,e.querySelector("#"+id)?.textContent])));
    if(enforce){await page.locator("#r4ResultMore summary").click();await snap("12-results-more","#results");}
    await click("#r5ResultRecords"); await snap("09-records","#r5BoardScreen");
    result.recordRows=await page.locator("#r5Scores tr").count();
    if(!result.recordRows) result.failures.push("No actual record row after return");
    await click("#r5BoardBack"); await panel(page,"#results");
    await click("#menuBtn");await panel(page,"#start");
    if(result.errors.length) result.failures.push("Runtime errors: "+result.errors.join("; "));
  } catch(e) {
    result.failures.push(String(e));
    try {const page=context.pages()[0];if(page)await page.screenshot({path:path.join(dir,"failure.png")});}catch{}
  } finally {
    await fs.writeFile(path.join(dir,"capture.json"),JSON.stringify(result,null,2));
    await context.close();
  }
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const type=engine==="webkit"?webkit:chromium;
  const browser=await type.launch(engine==="chromium"?{channel:"chrome",headless:true}:{headless:true});
  try {
    for(const [w,h,locale] of sizes) for(const version of versions) await visit(browser,version,w,h,locale);
  } finally {
    await browser.close();
    await fs.writeFile(path.join(out,"report-"+engine+"-"+mode+".json"),JSON.stringify(report,null,2));
  }
  // Baseline/R1 are diagnostic, R4 is a gate. All failures remain in JSON.
  const failed=report.filter(x=>x.failures.length);
  if(failed.length){console.error(JSON.stringify(failed.map(x=>({viewport:x.viewport,locale:x.locale,failures:x.failures})),null,2));process.exitCode=1;}
})().catch(e=>{console.error(e);process.exitCode=1;});
