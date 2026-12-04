/* Real browser rendering and transactions; state setup is routed only in the test. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const {chromium, webkit} = require("@playwright/test");
const [baseline, candidate, out, browserName="chrome"] = process.argv.slice(2);
const reviewRecording=process.env.RC31_RECORD==="1";
const dimensions = [[821,462],[907,510],[1920,1080],[390,844],[800,360]];
const mode = (page, value) => page.waitForFunction(value => SurvivorDemo.state()?.mode===value,value);
const saved = page => page.waitForFunction(() => SurvivorDemo.ready() && !SurvivorDemo.saving());
const state = page => page.evaluate(() => SurvivorDemo.state());
const click = (page, selector) => page.locator(selector).click();

async function contextFor(browser, width, height, film=false) {
  const viewport={width,height};
  const context=await browser.newContext({viewport,hasTouch:width<800,isMobile:width<800,deviceScaleFactor:1,
    ...(film ? {recordVideo:{dir:path.join(out,"raw"),size:viewport}} : {})});
  await context.addInitScript(()=>{
    const draw=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=items=>{
      if (items instanceof Uint32Array && items.length===1) {items[0]=413;return items;}
      return draw(items);
    };
  });
  return context;
}
async function fixtureAccess(page) {
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch();
    const raw=await response.text();
    const body=raw.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
      .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.fixtureHold) update(dt);')
      .replace("      start: reset,",`      start: reset,
      recipes: () => ({evo:EVO,fusion:FUSION}),
      hud: () => updateHud(true),
      cards(ids) {
        g.mode="play"; g.upgradeSource=null;
        g.presented=ids.map(id=>availableUpgrades().find(card=>card.id===id));
        if (g.presented.some(card=>!card)) throw Error("Illegal fixture option "+ids);
        setMode("upgrade");
        renderUpgrades(true);
      },
      fill() {
        g.active=Object.fromEntries(ACTIVE.slice(0,g.rules.activeSlots).map(id=>[id,activeMaximum()]));
        g.passive=Object.fromEntries(PASSIVE.slice(0,g.rules.passiveSlots).map(id=>[id,passiveMaximum()]));
        g.evolved={}; g.fused={};
      },
      setupArchive() {
        profile.discoveries={items:Object.fromEntries([...EVO,...FUSION].map((row,i)=>[row[2],{
          runId:"archive-layout-fixture",time:180+i*49,kind:i<EVO.length?"evo":"fusion"}]))};
      },
      load(id, rank, part, partRank) {
        g.active={[id]:rank};
        g.evolved={};
        g.fused={};
        g.passive=part ? {[part]:partRank} : {};
      },`);
    assert.notEqual(body,raw);
    await route.fulfill({response,body});
  });
}
async function waitForArt(page, everything=false) {
  return page.evaluate(async everything=>{
    await document.fonts.ready;
    const visible=[...document.images].filter(img=>img.getClientRects().length);
    await Promise.all(visible.map(img=>img.decode()));
    const backs=[...document.querySelectorAll("[data-armament]")].map(card=>card.style.getPropertyValue("--armament-art"));
    await Promise.all(backs.filter(Boolean).map(raw=>{
      const sprite=new Image(); sprite.src=raw.slice(5,-2); return sprite.decode();
    }));
    if (everything) {
      const catalog=await (await fetch("./assets/rc3/index.json")).json();
      await Promise.all(catalog.icons.flatMap(entry=>Object.entries(entry.files).map(async ([size,file])=>{
        const sprite=new Image();
        sprite.src="./assets/rc3/"+file.path;
        await sprite.decode();
        if (sprite.naturalWidth!==Number(size) || sprite.naturalHeight!==Number(size)) throw Error(file.path);
      })));
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return {icons:catalog.icons.length,decoded:catalog.icons.flatMap(entry=>Object.keys(entry.files)).length};
    }
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return visible.length;
  },everything);
}
async function shot(page, name) {
  await waitForArt(page);
  await page.screenshot({path:path.join(out,name+".png")});
}
async function bounds(page, selectors, options={}) {
  return page.evaluate(({selectors,options})=>{
    const rect=node=>{const {left:x,top:y,width:w,height:h}=node.getBoundingClientRect();return {x,y,w,h};};
    const app=rect(document.getElementById("app"));
    const intersects=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>0.75 &&
      Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>0.75;
    const contains=(a,b)=>b.x>=a.x-1 && b.y>=a.y-1 && b.x+b.w<=a.x+a.w+1 && b.y+b.h<=a.y+a.h+1;
    const boxes={}, issues=[];
    for (const selector of selectors) {
      const node=document.querySelector(selector);
      if (!node || !node.getClientRects().length || getComputedStyle(node).visibility==="hidden") {
        issues.push(selector+" hidden"); continue;
      }
      const r=boxes[selector]=rect(node);
      if (r.w<=0 || r.h<=0 || !contains({x:0,y:0,w:innerWidth,h:innerHeight},r)) issues.push(selector+" outside viewport");
      if (!contains(app,r)) issues.push(selector+" outside game");
      const hit=document.elementFromPoint(r.x+r.w/2,r.y+r.h/2);
      if (node.matches("button") && (!hit || !node.contains(hit) || node.disabled))
        issues.push(selector+" blocked by "+(hit?.id || hit?.className || hit?.tagName || "none"));
      for (let parent=node.parentElement;parent && parent.id!=="app";parent=parent.parentElement) {
        if (/^(auto|scroll|hidden|clip)$/.test(getComputedStyle(parent).overflowY) && !contains(rect(parent),r)) {
          issues.push(selector+" clipped by "+(parent.id || parent.className)); break;
        }
      }
    }
    if (options.disjoint) {
      const marked=Object.entries(boxes);
      for (let i=0;i<marked.length;i++)
        for (let j=i+1;j<marked.length;j++)
          if (intersects(marked[i][1],marked[j][1])) issues.push(marked[i][0]+" overlaps "+marked[j][0]);
    }
    return {boxes,issues};
  },{selectors,options});
}
function verify(measurement,id,kind) {
  if (kind==="after") assert.deepEqual(measurement.issues,[],id+" "+JSON.stringify(measurement.boxes));
}
const hudCore=[".ship-health","#xpWrap","#loadout",".run-clock",".kill-count","#pauseBtn"];
const resultButtons=["#resultDockBtn","#r3ResultArchive","#r5ResultRecords","#retryBtn","#menuBtn"];

async function newRun(page, button="#startBtn") {
  await click(page,button);
  await mode(page,"play");
  await saved(page);
}
async function setBattle(page, scene) {
  await page.evaluate(scene=>{
    const q=SurvivorQA,g=q.state();
    const boss=(profile,x,y)=>{
      const id=q.enemy("boss",x,y,3200,profile);
      return g.enemy.find(enemy=>enemy.id===id);
    };
    if (scene==="normal") {q.hud();return;}
    q.fill();
    document.getElementById("toast").classList.remove("visible");
    g.p.shield=1;
    g.enemy=[];
    q.forceEnemies(18);
    g.kills=2451;
    if (scene==="full") {g.time=165;q.hud();return;}
    g.time=682;
    const prime=boss("judicator",g.p.x+140,g.p.y+94);
    if (scene!=="boss-1") prime.hp=1310;
    if (scene==="endless" || scene==="multi-hour") {
      g.r5.phase="endless";g.r5.tier=scene==="multi-hour"?23:3;
      g.time=scene==="multi-hour"?3725:1078;
    }
    if (scene==="multi-hour") {
      boss("weaver",g.p.x-142,g.p.y+93);
      boss("ark",g.p.x+230,g.p.y+170);
      g.encounters.notice={title:"Signal contact",text:"Visitor has left the battlefield",until:g.time+7};
    }
    q.hud();
  },scene);
}
async function measurePanel(page, screen, controls, kind) {
  const initial=await bounds(page,controls,{disjoint:true});
  verify(initial,screen,kind);
  if (kind==="before") return {initial};
  const scroll=page.locator(screen+" .rc31-scroll");
  const reading=await scroll.evaluate(node=>({client:node.clientHeight,scroll:node.scrollHeight,before:node.scrollTop}));
  assert.equal(reading.before,0);
  await scroll.focus();
  await page.keyboard.press("End");
  await page.waitForTimeout(150);
  const after=await scroll.evaluate(node=>node.scrollTop);
  if (reading.scroll>reading.client+2) assert(after>0,screen+" scroll zone does not respond to keyboard End");
  const afterScroll=await bounds(page,controls,{disjoint:true});
  verify(afterScroll,screen+" after scroll",kind);
  assert.deepEqual(afterScroll.boxes,initial.boxes,screen+" footer shifted during scroll");
  await page.keyboard.press("Home");
  await scroll.evaluate(node=>{node.scrollTop=0;node.blur();});
  return {initial,reading,after};
}

async function ui(browser, address, width, height, kind) {
  const prefix=kind+"-"+width;
  const film=width===907 && browserName==="chrome";
  const context=await contextFor(browser,width,height,film);
  const page=await context.newPage();
  const errors=[], failed=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",response=>{if (response.status()>=400) failed.push(response.status()+" "+response.url());});
  const report={kind,width,height};
  async function capture(scene,selected=true) {
    if (selected && browserName==="chrome" && width!==800) {
      await shot(page,prefix+"-"+scene);
      if (film && reviewRecording) await page.waitForTimeout(1050);
    }
  }
  try {
    await fixtureAccess(page);
    await page.goto(address+"?lang=en");
    await saved(page);
    await page.evaluate(()=>window.fixtureHold=true);
    report.identity=await page.evaluate(()=>SurvivorBuild);
    report.art=await waitForArt(page,kind==="after" && width===821);
    await newRun(page);
    if (kind==="after" && width<800) {
      assert(await page.locator("#rc31TouchFlightHint").isVisible());
      assert.equal(await page.locator("#footHint").isVisible(),false);
    }
    report.hud={};
    for (const scene of ["normal","full","boss-1","boss-2","endless","multi-hour"]) {
      await setBattle(page,scene);
      const end=["endless","multi-hour"].includes(scene);
      const selectors=[...hudCore,...(end?["#r5Threat"]:[]),...(scene.startsWith("boss")||end?["#bossBar"]:[]),...(scene==="multi-hour"?["#encounterNotice"]:[])];
      const slots=await bounds(page,selectors,{disjoint:true});
      verify(slots,"HUD "+scene,kind);
      const readings=await page.evaluate(()=>({
        timer:document.getElementById("timeLabel").textContent,bosses:SurvivorQA.state().enemy.filter(e=>e.t==="boss").length,
        phase:document.getElementById("r2BossPhase").dataset.phase}));
      if (scene==="multi-hour") {
        assert.equal(readings.bosses,3); assert.match(readings.timer,/1:02:05|62:05/);
      }
      if (scene.startsWith("boss")) assert.equal(Number(readings.phase),Number(scene.slice(-1)));
      report.hud[scene]={...slots,readings};
      await capture(scene,width===821 || scene==="multi-hour" || (width===907 && ["boss-2","endless"].includes(scene)));
      if (film && ["boss-2","endless"].includes(scene)) {
        await page.evaluate(()=>window.fixtureHold=false);
        await page.waitForTimeout(1600);
        await page.evaluate(()=>window.fixtureHold=true);
      }
    }
    const pause=page.locator("#pauseBtn");
    if (kind==="before") await page.keyboard.press("p");
    else if (width<800) await pause.tap();
    else await pause.click();
    await mode(page,"pause");await saved(page);
    report.pause=await measurePanel(page,"#pause",["#resumeBtn","#leaveBtn"],kind);
    if (kind==="after") {
      assert.equal(await page.locator("#rc3PauseActive > .rc3-slot").count(),6);
      assert.equal(await page.locator("#rc3PausePassive > .rc3-slot").count(),6);
      assert.equal(await page.locator("#pause .rc31-keyboard").isVisible(),width>=800);
      assert.equal(await page.locator("#pause .rc31-touch").isVisible(),width<800);
      await page.locator("#musicVolume").focus();
      await page.keyboard.press("ArrowRight");
      assert.equal(await page.locator("#musicVolumeValue").textContent(),"30%");
      await page.locator("#musicVolume").press("ArrowLeft");
      const active=await page.evaluate(()=>document.activeElement.id);
      assert.equal(active,"musicVolume");
      await page.locator("#pause .rc31-scroll").evaluate(node=>node.scrollTop=0);
      await page.locator("#musicVolume").blur();
      const header=await bounds(page,["#pause h2","#rc3PausePhase","#pause .language-toggle"],{disjoint:true});
      verify(header,"pause header",kind);
    }
    await capture("pause");
    const resume=page.locator("#resumeBtn");
    if (kind==="before") await resume.evaluate(node=>node.click());
    else await resume.click();
    await mode(page,"play"); await saved(page);
    await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();
      g.enemy=[];g.r5.phase="standard";g.r5.tier=0;g.time=899.99;
      q.hud();q.step(.04);
    });
    await mode(page,"r5Gate"); await saved(page);
    report.gate=await measurePanel(page,"#r5Gate",["#r5Continue","#r5Return"],kind);
    await capture("victory");
    await click(page,"#r5Return");await mode(page,"results");await saved(page);
    report.victoryResult=await measurePanel(page,"#results",resultButtons,kind);
    await capture("victory-result",width!==1920);
    await page.evaluate(()=>SurvivorQA.setupArchive());
    const archive=page.locator("#r3ResultArchive");
    if (kind==="before") await archive.evaluate(node=>node.click());
    else await archive.click();
    assert.equal(await page.locator("#r3ArchiveCount").textContent(),"12 / 12");
    report.archive=await measurePanel(page,"#r3Archive",["#r3ArchiveClose"],kind);
    await capture("archive");
    if (kind==="after") {
      const evolution=page.locator('#r3Evolutions button').filter({has:page.locator('img[src*="reactiveaegis"]')});
      await evolution.focus();
      await page.keyboard.press("Space");
      assert(await page.locator("#rc31ArchiveDetail").isVisible());
      assert.equal(await page.locator('#rc31ArchiveDetail [data-chain="fusion"][data-state="known"] img').count(),3);
      await click(page,"#rc31ArchiveDetail summary");
      const video=page.locator("#rc31ArchiveDetail video");
      await video.evaluate(async node=>{await node.play();});
      await page.waitForFunction(()=>document.querySelector("#rc31ArchiveDetail video").currentTime>0);
      await capture("archive-detail",width!==1920);
      await page.locator('[data-pane="r3Fusions"]').click();
      assert.equal(await page.locator("#r3Fusions button").count(),4);
      assert.equal(await page.locator("#rc31ArchiveDetail video").count(),0);
    }
    const close=page.locator("#r3ArchiveClose");
    if (kind==="before") await close.evaluate(node=>node.click());
    else await close.click();
    if (kind==="before") await page.locator("#retryBtn").evaluate(node=>node.click());
    else await page.locator("#retryBtn").click();
    await mode(page,"play");await saved(page);
    await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();
      g.time=315;g.p.hp=1;q.forceDamage(500,"fixture contact");
    });
    await mode(page,"results");await saved(page);
    report.defeat=await measurePanel(page,"#results",resultButtons,kind);
    await capture("defeat",width!==1920);
    if (kind==="before") await page.locator("#retryBtn").evaluate(node=>node.click());
    else await click(page,"#retryBtn");
    await mode(page,"play");await saved(page);
    await page.keyboard.press("p");await mode(page,"pause");await saved(page);
    if (kind==="before") await page.locator("#leaveBtn").evaluate(node=>node.click());
    else await click(page,"#leaveBtn");
    await mode(page,"results"); await saved(page);
    report.return=await measurePanel(page,"#results",resultButtons,kind);
    await capture("return",width!==1920);
    if (kind==="before") await page.locator("#menuBtn").evaluate(node=>node.click());
    else await click(page,"#menuBtn");
    assert(await page.locator("#start").isVisible());
    assert.deepEqual(errors,[]);
    assert.deepEqual(failed,[]);
    return report;
  } finally {
    const movie=page.video();
    await context.close();
    if (movie) await movie.saveAs(path.join(out,prefix+"-tour.webm"));
  }
}

async function exploration(browser,address,kind) {
  const context=await contextFor(browser,907,510,browserName==="chrome");
  const page=await context.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const snap=async (route,step)=>{
    if (route===0 && browserName==="chrome") await shot(page,kind+"-exploration-"+step);
    if (browserName==="chrome" && reviewRecording && (route===0 || step==="first-discovery"))
      await page.waitForTimeout(step==="first-discovery"?750:1050);
  };
  const readDiscoveries=()=>page.evaluate(()=>SurvivorDemo.profile().discoveries?.items || {});
  const pick=async (id, route, step)=>{
    assert(await page.evaluate(()=>SurvivorQA.reward(true)),"reward must open");
    await mode(page,"upgrade"); await saved(page);
    const options=(await state(page)).presented;
    const option=options.findIndex(card=>card.id===id);
    assert(option>=0,id+" not in legal options "+JSON.stringify(options));
    const selector='#upgradeList [data-pick="'+option+'"]';
    const card=page.locator(selector);
    if (kind==="after") {
      const preview="#r3CardPreviews summary";
      await page.locator(preview).scrollIntoViewIfNeeded();
      verify(await bounds(page,[preview]),"visible advanced preview control",kind);
      await card.scrollIntoViewIfNeeded();
      verify(await bounds(page,[selector]),"real advanced card "+id,kind);
      await page.locator("#upgrade .rc31-scroll").evaluate(node=>node.scrollTop=0);
    }
    assert(await card.locator('[data-state="offer"]').count()===1);
    if ((await readDiscoveries())[id]) throw Error(id+" discovered before pick");
    if (route===0) await snap(route,step);
    await card.click();
    await mode(page,"play"); await saved(page);
    await page.locator("#rc3Discovery").waitFor({state:"visible"});
    assert((await readDiscoveries())[id],id+" receipt");
  };
  try {
    await fixtureAccess(page);
    await page.goto(address+"?lang=en");await saved(page);
    await page.evaluate(()=>window.fixtureHold=true);
    const recipes=await page.evaluate(()=>SurvivorQA.recipes());
    const reports=[];
    for (const [index,[left,right,fusion]] of recipes.fusion.entries()) {
      if (kind==="before" && index>0) break;
      const matches=[left,right].map(id=>recipes.evo.find(row=>row[0]===id));
      await newRun(page,index===0?"#startBtn":"#retryBtn");
      const [a,ap,ae]=matches[0], [b,bp,be]=matches[1];
      await page.evaluate(([a,ap])=>{
        const q=SurvivorQA;q.load(a,1);q.cards([a,ap]);
      },[a,ap]);
      const base=page.locator('#upgradeList [data-pick="0"]');
      assert.equal(await base.locator('[data-state="unknown"] img').count(),0);
      await snap(index,"unknown");
      await click(page,'#upgradeList [data-pick="1"]');await saved(page);
      await page.evaluate(([a,ap])=>SurvivorQA.cards([a,ap]),[a,ap]);
      assert.equal(await base.locator('[data-state="resonance"] img').count(),2);
      assert.equal(await base.locator('img[src*="'+ae+'"]').count(),0);
      await snap(index,"base-resonance");
      await click(page,'#upgradeList [data-pick="0"]');await saved(page);
      await page.evaluate(([a,ap])=>SurvivorQA.load(a,5,ap,5),[a,ap]);
      await pick(ae,index,"evolution");
      await page.keyboard.press("p");await mode(page,"pause");await saved(page);
      await page.locator('#rc3PauseActive button').first().focus();
      const detail=page.locator("#rc3PauseDetail");
      if (kind==="after") {
        assert.equal(await detail.locator('[data-chain="fusion"][data-state="unknown"]').count(),1);
        assert.equal(await detail.locator('img[src*="'+be+'"],img[src*="'+fusion+'"]').count(),0);
      }
      await snap(index,"unidentified-partner");
      if (kind==="before") await page.locator("#resumeBtn").evaluate(node=>node.click());
      else await click(page,"#resumeBtn");
      await mode(page,"play");await saved(page);
      await page.evaluate(([b,bp])=>{
        const g=SurvivorQA.state();g.active[b]=5;g.passive[bp]=5;
      },[b,bp]);
      if (kind==="after") {
        assert(await page.evaluate(()=>SurvivorQA.reward(true)));
        const second=(await state(page)).presented.findIndex(card=>card.id===be);
        assert(second>=0);
        const offered=page.locator('#upgradeList [data-pick="'+second+'"]');
        const partner=offered.locator('[data-chain="fusion"][data-state="resonance"]');
        assert.equal(await partner.locator('img[src*="'+ae+'"]').count(),1);
        assert.equal(await partner.locator('img[src*="'+fusion+'"]').count(),0);
        await snap(index,"partner-lit");
        await offered.click();await saved(page);
        assert((await readDiscoveries())[be]);
      } else await pick(be,index,"partner-lit");
      await page.keyboard.press("p");await mode(page,"pause");await saved(page);
      await page.locator('#rc3PauseActive button').first().focus();
      if (kind==="after") {
        const charged=detail.locator('[data-chain="fusion"][data-state="ready"]');
        assert.equal(await charged.locator("img").count(),2);
        assert.equal(await charged.locator(".rc3-unknown").count(),1);
        assert.equal(await charged.locator('img[src*="'+fusion+'"]').count(),0);
      }
      await snap(index,"charged");
      if (kind==="before") await page.locator("#resumeBtn").evaluate(node=>node.click());
      else await click(page,"#resumeBtn");
      await mode(page,"play");await saved(page);
      await pick(fusion,index,"legal-fusion");
      await snap(index,"first-discovery");
      assert((await state(page)).fused[fusion]);
      if (reviewRecording) {
        await page.evaluate(()=>{
          const q=SurvivorQA,g=q.state(),{x,y}=g.p;
          for (let i=0;i<14;i++) {
            const angle=i*Math.PI/7, radius=95+(i%3)*32;
            q.enemy("skimmer",x+Math.cos(angle)*radius,y+Math.sin(angle)*radius,90);
          }
          window.fixtureHold=false;
        });
        await page.waitForTimeout(2400);
        await page.evaluate(()=>window.fixtureHold=true);
      }
      const beforeReload=(await readDiscoveries())[fusion];
      const run=await page.evaluate(()=>SurvivorDemo.store().active.id);
      await page.reload();await saved(page);
      await page.evaluate(()=>window.fixtureHold=true);
      await click(page,"#continueBtn");await mode(page,"play");await saved(page);
      assert.equal(await page.evaluate(()=>SurvivorDemo.store().active.id),run);
      assert.equal(await page.locator("#rc3Discovery").isVisible(),false);
      assert.deepEqual((await readDiscoveries())[fusion],beforeReload);
      await page.keyboard.press("p");await mode(page,"pause");await saved(page);
      await page.locator('#rc3PauseActive button').first().focus();
      if (kind==="after") assert.equal(await detail.locator('[data-chain="fusion"][data-state="known"] img').count(),3);
      await snap(index,"first-persisted");
      if (index===0) {
        if (kind==="before") await page.locator("#resumeBtn").evaluate(node=>node.click());
        else await click(page,"#resumeBtn");
        await mode(page,"play");await saved(page);
        await page.evaluate(()=>{const q=SurvivorQA,g=q.state();g.time=899.99;q.step(.04);});
        await mode(page,"r5Gate");await saved(page);
        await click(page,"#r5Continue");await mode(page,"play");await saved(page);
        assert.equal((await state(page)).r5.phase,"endless");
        assert.equal(await page.evaluate(()=>SurvivorDemo.store().active.id),run);
        await snap(index,"entered-endless");
        await page.keyboard.press("p");await mode(page,"pause");await saved(page);
      }
      if (kind==="before") await page.locator("#leaveBtn").evaluate(node=>node.click());
      else await click(page,"#leaveBtn");
      await mode(page,"results");await saved(page);
      reports.push({evolutions:[ae,be],fusion,receipt:beforeReload,run});
    }
    assert.equal(Object.keys(await readDiscoveries()).length,kind==="after"?12:3);
    assert.deepEqual(errors,[]);
    return reports;
  } finally {
    const movie=page.video();
    await context.close();
    if (movie) await movie.saveAs(path.join(out,kind+"-exploration.webm"));
  }
}

async function ordinary(browser,address,transition) {
  const context=await contextFor(browser,821,462);
  const page=await context.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try {
    await page.goto(address+"?lang=en");await saved(page);
    await newRun(page);
    await mode(page,"upgrade");await saved(page);
    const first=await state(page);
    if (!transition) verify(await bounds(page,["#rerollBtn",'#upgradeList [data-pick="0"]'],{disjoint:true}),"ordinary first reward","after");
    if (browserName==="chrome") await shot(page,(transition?"before":"after")+"-821-ordinary-card");
    const id=await page.evaluate(()=>SurvivorDemo.store().active.id);
    await page.reload();await saved(page);
    await click(page,"#continueBtn");await mode(page,"upgrade");await saved(page);
    assert.deepEqual((await state(page)).presented,first.presented);
    if (transition) {
      // Switch immutable packages at the same origin; preserve the browser's existing IndexedDB.
      await page.route("**/*",async route=>{
        const current=new URL(route.request().url());
        if (current.origin!==new URL(address).origin) return route.continue();
        const response=await route.fetch({url:new URL(current.pathname+current.search,transition).href});
        await route.fulfill({response});
      });
      await page.reload();await saved(page);
      assert.equal(await page.evaluate(()=>SurvivorBuild.version),"0.7.0-rc3.1");
      await click(page,"#continueBtn");await mode(page,"upgrade");await saved(page);
      assert.deepEqual((await state(page)).presented,first.presented);
    }
    const rolled=page.locator("#rerollBtn");
    assert(await rolled.isEnabled());
    await rolled.click();await saved(page);
    assert.equal((await state(page)).rerollsRemaining,first.rerollsRemaining-1);
    await page.keyboard.press("1");
    await mode(page,"play");await saved(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.store().active.id),id);
    await click(page,"#pauseBtn");await mode(page,"pause");await saved(page);
    const paused=(await state(page)).time;
    await page.waitForTimeout(120);
    assert.equal((await state(page)).time,paused);
    await click(page,"#resumeBtn");await mode(page,"play");await saved(page);
    await page.waitForFunction(()=>SurvivorAudio.inspect().contextState==="running");
    await page.keyboard.press("p");await mode(page,"pause");await saved(page);
    await click(page,"#leaveBtn");await mode(page,"results");await saved(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.store().lastResult.id),id);
    assert.deepEqual(errors,[]);
    return {transition:!!transition,firstCardTime:first.time,presented:first.presented,saveId:id,rerolls:first.rerollsRemaining,
      audio:"running",version:await page.evaluate(()=>SurvivorBuild.version)};
  } finally { await context.close(); }
}


async function parity(browser, addresses) {
  const reports=[];
  for (const address of addresses) {
    const context=await contextFor(browser,907,510);
    try {
      const page=await context.newPage();
      await fixtureAccess(page);
      await page.goto(address);await saved(page);
      reports.push(await page.evaluate(()=>{
        window.fixtureHold=true;
        const q=SurvivorQA;
        return [413,701,1079].map(seed=>{
          const game=q.startModel(seed);
          while (game.time<52 && ["play","upgrade"].includes(game.mode)) {
            if (game.mode==="upgrade") q.select(0);
            else q.step(.25);
          }
          const snapshot=q.snapshot();
          delete snapshot.game.r5.conditions.date;
          return {seed,snapshot};
        });
      }));
    } finally {await context.close();}
  }
  assert.deepEqual(reports[0],reports[1]);
  return reports[0].map(({seed,snapshot})=>({
    seed,time:snapshot.game.time,kills:snapshot.game.kills,hull:snapshot.game.p.hp,
    active:snapshot.game.active,passive:snapshot.game.passive
  }));
}

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const runner=browserName==="webkit" ? webkit : chromium;
  const browser=await runner.launch(browserName==="chrome"?{channel:"chrome"}:
    browserName==="edge"?{executablePath:process.env.RC31_EDGE}:{});
  try {
    const report={engine:browser.version(),browser:browserName,ui:[],exploration:{},ordinary:[]};
    if (reviewRecording) {
      for (const [kind,address] of [["before",baseline],["after",candidate]]) {
        report.ui.push(await ui(browser,address,907,510,kind));
        report.exploration[kind]=await exploration(browser,address,kind);
      }
    } else if (process.env.RC31_EXPLORE) {
      const variant=process.env.RC31_EXPLORE;
      report.exploration[variant]=await exploration(browser,variant==="before"?baseline:candidate,variant);
    } else if (process.env.RC31_QUICK) {
      const quick=process.env.RC31_QUICK.split("x").map(Number);
      if (quick.length===1) quick.push(quick[0]===390?844:462);
      report.ui.push(await ui(browser,candidate,...quick,"after"));
    } else {
      for (const [kind,address] of (browserName==="chrome"?[["before",baseline],["after",candidate]]:[["after",candidate]])) {
        for (const [width,height] of (browserName==="chrome"?dimensions:[dimensions[0]])) {
          console.log(browserName,kind,width,height);
          report.ui.push(await ui(browser,address,width,height,kind));
        }
        console.log(browserName,kind,"exploration");
        report.exploration[kind]=await exploration(browser,address,kind);
      }
      console.log(browserName,"ordinary");
      report.ordinary.push(await ordinary(browser,candidate,null));
      if (browserName==="chrome") {
        report.ordinary.push(await ordinary(browser,baseline,candidate));
        assert.deepEqual(report.ordinary[0].presented,report.ordinary[1].presented);
        report.battleParity=await parity(browser,[baseline,candidate]);
      }
    }
    await fs.writeFile(path.join(out,reviewRecording?"browser-video.json":"browser-"+browserName+".json"),JSON.stringify(report,null,2)+"\n");
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
