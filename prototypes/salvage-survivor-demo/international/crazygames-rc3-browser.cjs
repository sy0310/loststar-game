/* HTTP browser coverage; fixture access exists only in a routed test response. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const [baseline,base,out,focus="matrix"]=process.argv.slice(2);
const sizes=[[821,462],[907,510],[1077,606],[1216,684],[1280,720],[1366,768],[1536,864],[1920,1080],
  [360,640],[360,800],[390,844],[430,932]];
const combine=(value,relative)=>new URL(relative,value).href;
const ready=page=>page.waitForFunction(()=>SurvivorDemo.ready());
const state=page=>page.evaluate(()=>SurvivorDemo.state());
const saved=page=>page.waitForFunction(()=>!SurvivorDemo.saving());
const mode=(page,wanted)=>page.waitForFunction(wanted=>SurvivorDemo.state()?.mode===wanted,wanted,{timeout:45000});
const open=async (page,address)=>{await page.goto(address); await ready(page);};
const click=async (page,id)=>{await page.locator(id).click();};
const capture=(page,name)=>page.screenshot({path:path.join(out,name+".png")});
async function consistentSeed(context) {
  await context.addInitScript(()=>{
    const draw=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=items=>{
      if(items instanceof Uint32Array && items.length===1) {items[0]=413;return items;}
      return draw(items);
    };
  });
}
async function newContext(browser,viewport,mobile,film){
  const capture=film && process.env.RC3_VIDEO ? {recordVideo:{dir:path.join(out,"recordings"),size:viewport}} : {};
  const context=await browser.newContext({viewport,hasTouch:mobile,deviceScaleFactor:1,...capture});
  await consistentSeed(context);
  return context;
}
async function normal(browser,width,height,take) {
  const mobile=width<800;
  const context=await newContext(browser,{width,height},mobile,take==="desktop" || take==="mobile");
  const page=await context.newPage();
  const errors=[],failed=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",r=>{if(r.status()>=400) failed.push([r.status(),r.url()]);});
  try {
    await open(page,combine(base,"?lang="+(take==="zh"?"zh-CN":"en")));
    const identity=await page.evaluate(()=>SurvivorBuild);
    const paint=await page.evaluate(async()=>({load:performance.now(),font:(await document.fonts.load('24px "Fusion Display"','装备 Voyage 1→2')).length}));
    assert.equal(paint.font,1);
    if(take) await capture(page,take+"-home");
    await click(page,"#rc3HomeArchive");
    assert.equal(await page.locator("#r3ArchiveCount").innerText(),"0 / 12");
    assert.equal(await page.locator("#r3Archive video").count(),0);
    assert.equal(await page.locator("#r3Archive [src*='-64.png']").count(),9+8+3);
    await page.locator('[data-pane="r3Fusions"]').click();
    assert.equal(await page.locator("#r3Fusions .rc3-unknown").count(),4);
    if(take) await capture(page,take+"-archive");
    await click(page,"#r3ArchiveClose");
    await click(page,"#dockBtn");
    if(take) await capture(page,take+"-dock");
    await click(page,"#chooseLaunchBtn");
    assert.equal(await page.locator("#launchCards button").count(),6);
    assert.equal(await page.locator("#launchRoute .rc3-unknown").count(),1);
    if(take) await capture(page,take+"-launch");
    await click(page,"#closeLaunchBtn");
    await click(page,"#closeDockBtn");
    await click(page,"#startBtn");
    await mode(page,"play"); await saved(page);
    if(take) await capture(page,take+"-hud");
    if(mobile) await page.locator("#pauseBtn").tap();
    else await page.keyboard.press("p");
    await mode(page,"pause"); await saved(page);
    const paused=await state(page);
    const layout=await page.locator(".rc3-pause-grid").evaluate(node=>getComputedStyle(node).gridTemplateColumns);
    assert.equal(layout.split(" ").length,mobile?1:2);
    assert.equal(await page.locator("#rc3PauseStats dd").count(),8);
    assert(await page.locator("#rc3PauseActive button").first().isVisible());
    const music=page.locator("#musicVolume");
    await music.evaluate(input=>{input.value="40";input.dispatchEvent(new Event("input",{bubbles:true}));});
    assert.equal(await page.locator("#musicVolumeValue").textContent(),"40%");
    if(take) await capture(page,take+"-pause");
    if(take==="desktop") {
      await page.locator("#rc3Motion").check();
      assert.equal(await page.locator("body").evaluate(body=>body.classList.contains("rc3-still")),true);
      await page.locator("#rc3Motion").uncheck();
    }
    await page.waitForTimeout(210);
    assert.equal((await state(page)).time,paused.time);
    assert.equal((await state(page)).p.x,paused.p.x);
    await click(page,"#resumeBtn");
    await page.waitForFunction(()=>["play","upgrade"].includes(SurvivorDemo.state()?.mode));
    await mode(page,"upgrade"); await saved(page);
    const first=await state(page);
    assert.equal(first.rules.rc3Draft,1);
    assert.equal(await page.locator("[data-growth-route]").count(),0);
    assert.equal(await page.locator("#upgradeList .r2-card-recommendation").count(),0);
    assert.equal(await page.locator("#upgradeList [data-pick]").count(),first.presented.length);
    assert(await page.locator("#upgradeList [data-state=unknown]").count());
    const cardSize=await page.locator("#upgradeList [data-pick]").first().boundingBox();
    assert(cardSize && cardSize.width>=Math.min(160,width) && cardSize.x>=0 && cardSize.x+cardSize.width<=width+1);
    if(take) {
      await page.waitForTimeout(180);
      await capture(page,take+"-cards");
    }
    const reroll=page.locator("#rerollBtn");
    if(await reroll.isEnabled()) {
      await reroll.click(); await saved(page);
      assert.equal((await state(page)).rerollsRemaining,first.rerollsRemaining-1);
    }
    if(mobile) await page.locator("#upgradeList [data-pick]").first().tap();
    else {
      const selected=take?page.locator("#upgradeList [data-pick]").first():null;
      if(selected) await selected.hover();
      await page.evaluate(()=>dispatchEvent(new KeyboardEvent("keydown",{key:"1",repeat:true,bubbles:true})));
      assert.equal((await state(page)).mode,"upgrade");
      await page.keyboard.press("1");
    }
    await mode(page,"play"); await saved(page);
    assert.equal((await state(page)).level,first.level);
    assert.equal((await state(page)).presented.length,0);
    const audio=await page.evaluate(()=>SurvivorAudio.inspect().contextState);
    assert.equal(audio,"running");
    assert.deepEqual(errors,[]);
    assert.deepEqual(failed,[]);
    return {width,height,mobile,version:identity.version,desktopPauseColumns:layout,firstCard:first.time,
      cardWidth:cardSize.width,startMs:paint.load,font:paint.font,audio,status:"PASS"};
  } finally {
    const movie=page.video();
    await context.close();
    if(movie) await movie.saveAs(path.join(out,take+".webm"));
  }
}
async function inject(page) {
  await page.route("**/src/game.js",async request=>{
    const response=await request.fetch();
    const text=(await response.text()).replace("  if (QA)\n    window.SurvivorQA", "  if (true)\n    window.SurvivorQA")
      .replace("      start: reset,",`      start: reset,
      rc3Fixture(ids) {
        g.mode="play";
        g.upgradeSource=null;
        g.presented=ids.map(id=>availableUpgrades().find(card=>card.id===id));
        if(g.presented.some(card=>!card)) throw Error("requested fixture option not legal");
        setMode("upgrade");
        renderUpgrades(true);
      },
      rc3AllDiscoveries() {
        return Object.fromEntries([...EVO,...FUSION].map((entry,i)=>[entry[2],{runId:"test-only",time:i}]));
      },`);
    await request.fulfill({response,body:text});
  });
}
async function fixture(browser) {
  const context=await newContext(browser,{width:907,height:510},false,true);
  const page=await context.newPage();
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  try {
    await inject(page);
    await open(page,base); await click(page,"#startBtn"); await mode(page,"play"); await saved(page);
    await page.evaluate(()=>{
      const q=SurvivorQA, g=q.state();
      g.active={cannon:1,arc:2};g.passive={};
      q.rc3Fixture(["arc","capacitor","cannon"]);
    });
    assert.equal(await page.locator("#upgradeList [data-state=unknown]").count(),3);
    assert(!(/Supercapacitor/.test(await page.locator("#upgradeList [data-pick='0']").innerText())));
    assert.equal(await page.locator("#upgradeList [data-pick='0'] img[src*='capacitor']").count(),0);
    await capture(page,"fixture-d0");
    await click(page,"#upgradeList [data-pick='1']");
    await saved(page);
    await page.evaluate(()=>SurvivorQA.rc3Fixture(["arc","capacitor","cannon"]));
    assert.equal(await page.locator("#upgradeList [data-state=resonance]").count(),2);
    assert.equal(await page.locator("#upgradeList img[src*='chainstorm']").count(),0);
    assert.equal(await page.evaluate(()=>Object.keys(SurvivorDemo.profile().discoveries?.items || {}).length),0);
    await capture(page,"fixture-d1");
    await page.evaluate(()=>{
      const q=SurvivorQA, g=q.state();
      g.active.arc=5;g.passive.capacitor=5;g.mode="play";
      document.getElementById("pauseBtn").click();
    });
    await saved(page);
    await page.locator('#rc3PauseActive button[aria-label*="Arc"]').hover();
    assert.equal(await page.locator("#rc3PauseDetail [data-state=ready]").count(),1);
    assert.equal(await page.locator("#rc3PauseDetail img[src*='chainstorm']").count(),0);
    await capture(page,"fixture-d2-pause");
    const offer=async id=>{
      await page.evaluate(()=>SurvivorQA.reward(true));
      await saved(page);
      const options=(await state(page)).presented;
      const hit=options.findIndex(card=>card.id===id);
      assert(hit>=0,JSON.stringify(options));
      return hit;
    };
    await click(page,"#resumeBtn");
    const evo=await offer("chainstorm");
    assert.equal(await page.locator("#upgradeList [data-state=offer]").count(),1);
    await capture(page,"fixture-d3-evo");
    assert.equal(await page.evaluate(()=>Object.keys(SurvivorDemo.profile().discoveries?.items || {}).length),0);
    const other=(await state(page)).presented.findIndex((_,index)=>index!==evo);
    assert(other>=0);
    await click(page,`#upgradeList [data-pick="${other}"]`); await saved(page);
    assert.equal(await page.evaluate(()=>Object.keys(SurvivorDemo.profile().discoveries?.items || {}).length),0);
    const second=await offer("chainstorm");
    await click(page,`#upgradeList [data-pick="${second}"]`); await saved(page);
    assert.equal(await page.evaluate(()=>Object.keys(SurvivorDemo.profile().discoveries.items).length),1);
    await page.locator("#rc3Discovery").waitFor({state:"visible"});
    await capture(page,"fixture-d4-evo");
    const original=await page.evaluate(()=>SurvivorDemo.store().active.id);
    await page.reload();await ready(page);await click(page,"#continueBtn");await saved(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.store().active.id),original);
    assert.equal(await page.locator("#rc3Discovery").isVisible(),false);
    await page.evaluate(()=>{const g=SurvivorQA.state();g.active.drone=5;g.passive.lock=5;});
    const hunter=await offer("hunterswarm");
    await click(page,`#upgradeList [data-pick="${hunter}"]`); await saved(page);
    const fusion=await offer("thunderhive");
    await capture(page,"fixture-d3-fusion");
    assert.equal(await page.evaluate(()=>Object.keys(SurvivorDemo.profile().discoveries.items).length),2);
    await click(page,`#upgradeList [data-pick="${fusion}"]`); await saved(page);
    assert.equal(await page.evaluate(()=>Object.keys(SurvivorDemo.profile().discoveries.items).length),3);
    await capture(page,"fixture-d4-fusion");
    await page.evaluate(()=>{const q=SurvivorQA,g=q.state();g.time=899.99;q.step(.04);});
    await mode(page,"r5Gate");await saved(page);await capture(page,"fixture-gate");
    await click(page,"#r5Continue");await mode(page,"play");await saved(page);
    await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();
      g.time=1080;g.level=30;
      q.rc3Fixture(["r5Power","r5Drive","r5Tune-thunderhive"]);
    });
    await capture(page,"fixture-endless-options");
    await click(page,'#upgradeList [data-pick="1"]');await saved(page);
    assert.equal((await state(page)).r5.upgrades.r5Drive,1);
    await page.keyboard.press("p");await mode(page,"pause");await saved(page);
    await page.locator("#leaveBtn").evaluate(button=>{button.click();button.click();});await mode(page,"results");await saved(page);
    await capture(page,"fixture-result");
    assert.equal(await page.evaluate(()=>SurvivorDemo.store().lastResult.id),original);
    await click(page,"#r3ResultArchive");
    assert.equal(await page.locator("#r3ArchiveCount").innerText(),"3 / 12");
    assert.equal(await page.locator("#r3Evolutions .rc3-unknown").count(),6);
    assert.equal(await page.locator("#r3Fusions .rc3-unknown").count(),3);
    assert.equal(await page.locator(".rc3-unknown img, .rc3-unknown [title]").count(),0);
    await capture(page,"fixture-partial-archive");
    await click(page,"#r3ArchiveClose");await click(page,"#r5ResultRecords");
    await page.locator("#r5BoardMode").selectOption("endless");
    assert.equal(await page.locator("#r5Scores tr").count(),1);
    assert.equal(await page.locator("#r5BoardRoute option").count(),3);
    await capture(page,"fixture-board");
    await page.evaluate(()=>{
      const q=SurvivorQA, discoveries=q.profile().discoveries;
      const g=q.startModel(413,{discoveries});
      g.active.arc=2;
      g.passive.capacitor=1;
      q.rc3Fixture(["arc","capacitor","cannon"]);
    });
    const known=page.locator("#upgradeList [data-pick='0'] [data-state=known] .rc3-slot small");
    assert.deepEqual(await known.allTextContents(),["2","1"]);
    await capture(page,"fixture-known-ranks");
    await page.evaluate(()=>{
      const q=SurvivorQA;
      q.profile().discoveries={version:1,items:q.rc3AllDiscoveries()};
      document.getElementById("rc3HomeArchive").click();
    });
    assert.equal(await page.locator("#r3ArchiveCount").innerText(),"12 / 12");
    assert.equal(await page.locator("#r3Archive .rc3-unknown").count(),0);
    await capture(page,"fixture-full-archive");
    assert.deepEqual(errors,[]);
    return {status:"PASS",scope:"isolated fixture and real choice/storage transactions",archive:3,
      cases:["D0","D1","D2","D3 skip","D4 evolution","immediate refresh","D4 fusion","gate","endless gear","return once","conditional archive and board","known ranks","all 12 discovered"]};
  } finally {
    const movie=page.video();
    await context.close();
    if(movie) await movie.saveAs(path.join(out,"fixture.webm"));
  }
}
async function legacy(browser) {
  const context=await newContext(browser,{width:907,height:510},false);
  const page=await context.newPage();
  try {
    await open(page,baseline);await click(page,"#startBtn");await mode(page,"upgrade");await saved(page);
    const before=await page.evaluate(()=>({id:SurvivorDemo.store().active.id,snapshot:SurvivorDemo.store().active.snapshot}));
    assert(before.snapshot.game.presented.length);
    await page.route(baseline+"**",async route=>{
      const url=new URL(route.request().url());
      const boundary=/^\/(?:src\/rc3-|assets\/rc3\/)/;
      const replaced=["/","/index.html","/src/game.js","/round5-manifest.json"];
      if(!replaced.includes(url.pathname) && !boundary.test(url.pathname)) {
        await route.continue();
        return;
      }
      const response=await route.fetch({url:combine(base,url.pathname+url.search),maxRetries:2});
      await route.fulfill({response});
    });
    await page.reload();await ready(page);await click(page,"#continueBtn");await mode(page,"upgrade");await saved(page);
    const after=await state(page);
    assert.equal(after.rules.rc3Draft,undefined);
    assert.deepEqual(after.presented,before.snapshot.game.presented);
    assert.equal(await page.evaluate(()=>SurvivorDemo.store().active.id),before.id);
    assert.equal(await page.locator("[data-growth-route]").count(),0);
    return {status:"PASS",rule:after.r5.conditions.rule,presented:after.presented.map(card=>card.id),sameRunId:true};
  } finally {await context.close();}
}
async function main(){
  await fs.mkdir(out,{recursive:true});
  const edge=process.env.RC3_EDGE;
  const browser=focus==="webkit" ? await webkit.launch() : await chromium.launch(edge?{executablePath:edge}:{channel:"chrome"});
  try {
    const report={browser:browser.version(),scope:focus,version:"0.7.0-rc3"};
    if (focus==="fixture") report.fixture=await fixture(browser);
    else if(focus==="legacy") report.legacy=await legacy(browser);
    else {
      report.sizes=[];
      for(const [w,h] of (focus==="matrix"?sizes:[[907,510]])) {
        report.sizes.push(await normal(browser,w,h,w===907?"desktop":w===390?"mobile":w===1920?"zh":w===821?"small":null));
        console.log(focus,w,h,"PASS");
      }
    }
    report.status="PASS";
    await fs.writeFile(path.join(out,"browser-"+focus+".json"),JSON.stringify(report,null,2)+"\n");
    console.log(report);
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
