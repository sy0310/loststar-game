/* Live browser evidence from the exported packages. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium, webkit, devices } = require("@playwright/test");

const [base, out, mode = "all"] = process.argv.slice(2);
const official = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
const catalogReady = () => window.SurvivorDemo?.ready() &&
  SurvivorArt.loaded() === Object.keys(SurvivorArt.catalog).length;

async function inspectMark(page) {
  return page.evaluate(() => {
    const entries = [performance.getEntriesByType("navigation")[0], ...performance.getEntriesByType("resource")];
    return {
      ms: Math.round(performance.now()),
      transferredBytes: entries.reduce((total, entry) => total + entry.transferSize, 0),
      sameOriginTransferredBytes: entries.filter(entry => new URL(entry.name).origin === location.origin)
        .reduce((total, entry) => total + entry.transferSize, 0),
      completed: entries.length,
      cacheHits: entries.filter(entry => entry.transferSize === 0 && entry.decodedBodySize > 0).length,
      pendingWeaponPreviews: entries.filter(entry => entry.name.endsWith(".mp4")).length,
      catalog: SurvivorArt.loaded(),
      mode: SurvivorDemo.state()?.mode ?? "title",
      time: SurvivorDemo.state()?.time ?? 0,
    };
  });
}

async function launch(page) {
  await page.locator("#startBtn").click({ timeout: 75000 });
  await page.waitForFunction(() => {
    const game = SurvivorDemo.state();
    return game?.mode === "play" && game.time > 0 && !SurvivorDemo.saving();
  });
}

async function measure(browser, folder, limited) {
  const context = await browser.newContext({ viewport: {width:907, height:510} });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const httpErrors = [], failed = [], errors = [], requests = [];
    await cdp.send("Network.enable");
    cdp.on("Network.requestWillBeSent", event => requests.push(event.request.url));
    if (limited) await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 90000,
    });
    page.on("pageerror", error => errors.push(String(error)));
    page.on("response", response => { if (response.status() >= 400) httpErrors.push(response.url()); });
    page.on("requestfailed", request => {
      // Browsers cancel/reseek MP3 range requests during playback warm-up.
      if (!request.url().endsWith(".mp3")) failed.push(request.url());
    });
    const result = {};
    for (const cache of limited ? ["cold"] : ["cold", "warm"]) {
      await page.goto(base + "/" + folder + "/?lang=en", { waitUntil:"domcontentloaded", timeout:90000 });
      await page.waitForFunction(catalogReady, null, {timeout:90000});
      const title = await inspectMark(page);
      assert.equal(title.catalog,263);
      assert.equal(title.pendingWeaponPreviews,0);
      assert(await page.locator("#startBtn").isEnabled());
      if (folder === "final" && !limited && cache === "cold") {
        await page.evaluate(()=>document.fonts.ready);
        await page.screenshot({path:path.join(out,"title.png")});
      }
      await launch(page);
      const firstPlayable = await inspectMark(page);
      assert.equal(firstPlayable.pendingWeaponPreviews,0);
      assert(firstPlayable.time > 0);
      result[cache] = {title, firstPlayable};
      await page.locator("#pauseBtn").click();
    }
    assert.deepEqual({httpErrors,failed,errors},{httpErrors:[],failed:[],errors:[]});
    assert(!requests.some(url => url.startsWith(official)));
    if (result.warm) {
      assert(result.warm.title.cacheHits > 200);
      assert(result.warm.title.transferredBytes < result.cold.title.transferredBytes);
    }
    return result;
  } finally { await context.close(); }
}

function instrument(source) {
  const key = "      state: () => g,";
  assert.equal(source.split(key).length,2);
  return source.replace("const QA = false;","const QA = true;").replace(key,key+`
      rc362LateEvo() {
        g.time=391;
        g.active.cannon=5;
        g.passive.lens=5;
        SurvivorQA.reward(true);
        return g.presented.findIndex(o=>o.id==="piercebeam"&&isLegalUpgrade(o));
      },`);
}

async function recover(browser) {
  const context = await browser.newContext({viewport:{width:907,height:510}});
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(String(error)));
    const deniedBg = "**/r2_scene_storm_far@2x.webp";
    const deny = route => route.fulfill({status:503, body:"Test connection loss"});
    await page.route(deniedBg,deny);
    await page.route("**/src/game.js", async route => {
      const response = await route.fetch();
      await route.fulfill({response, body:instrument(await response.text())});
    });
    await page.goto(base+"/final/?lang=en");
    await page.waitForFunction(() => {
      const retry=document.querySelector("#retrySaveBtn");
      return !!window.SurvivorDemo && !SurvivorDemo.ready() && !retry.disabled && retry.getClientRects().length>0;
    });
    assert(await page.locator("#startBtn").isDisabled());
    assert(await page.evaluate(()=>SurvivorDemo.state()===null || SurvivorDemo.state()==null));
    await page.unroute(deniedBg,deny);

    await page.locator("#retrySaveBtn").click();
    await page.waitForFunction(catalogReady);
    await launch(page);

    const deniedVideo = "**/piercebeam.mp4";
    await page.route(deniedVideo,deny);
    const index = await page.evaluate(()=>SurvivorQA.rc362LateEvo());
    assert(index>=0,"Legal late evolution card not offered");
    const details = page.locator("#r3CardPreviews details",{hasText:"Piercing Rail"});
    const summary = await details.count() ? details.locator("summary") : page.locator("#r3CardPreviews summary").first();
    const failedResponse = page.waitForResponse(response => response.url().endsWith("/piercebeam.mp4") && response.status()===503);
    await summary.click();
    await failedResponse;
    const retry = page.locator("#r3CardPreviews [data-preview-retry] button");
    await retry.waitFor();
    const isInCardViewport = await retry.evaluate(button => {
      const region = button.closest(".rc31-scroll");
      const controls = button.getBoundingClientRect();
      const box = region?.getBoundingClientRect();
      return box && controls.height > 0 && controls.bottom <= Math.min(box.bottom,innerHeight);
    });
    assert(isInCardViewport,"Retry needs to be visible without scrolling past the failed player");
    assert(await page.locator('#upgradeList [data-pick="'+index+'"]').isEnabled());
    await page.screenshot({path:path.join(out,"preview-retry.png")});
    await page.unroute(deniedVideo,deny);
    await retry.click();
    await page.waitForFunction(() => {
      const media=document.querySelector('#r3CardPreviews video[src$="piercebeam.mp4"]');
      return media?.currentTime > .1 && !media.error && !document.querySelector("#r3CardPreviews [data-preview-retry]");
    });
    const video = await page.locator("#r3CardPreviews video").first().evaluate(media=>({
      width:media.videoWidth, height:media.videoHeight, currentTime:media.currentTime,
    }));
    assert.equal(video.width,640);
    assert.equal(video.height,360);
    await page.locator('#upgradeList [data-pick="'+index+'"]').click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&SurvivorQA.state().evolved.cannon==="piercebeam");
    assert.deepEqual(errors,[]);
    return {criticalFailureRejectedLaunch:true, retryRestoredAll263:true, lateAt:391,
      lateVideo503:true, retryPlayed:video, legalEvolutionApplied:true};
  } finally { await context.close(); }
}

async function sdk(browser, real) {
  const context = await browser.newContext({viewport:{width:907,height:510},ignoreHTTPSErrors:true});
  try {
    const page = await context.newPage();
    const errors = [], sdkLogs = [];
    page.on("pageerror", error => errors.push(String(error)));
    page.on("console", message => {
      if (/gameplay (start|stop) \(local\)/i.test(message.text())) sdkLogs.push(message.text());
    });
    if (!real) await page.route(official, route=>route.fulfill({contentType:"application/javascript", body:`
      window.sdkEvents=[];
      window.CrazyGames={SDK:{
        environment:"local",
        init:async()=>{window.sdkEvents.push({event:"init"});},
        game:{
          settings:{muteAudio:false}, addSettingsChangeListener(fn){window.setSdkSettings=fn;},
          gameplayStop(){window.sdkEvents.push({event:"stop"});},
          gameplayStart(){window.sdkEvents.push({event:"start",time:SurvivorDemo.state().time,
            assets:SurvivorArt.loaded(),visible:!document.getElementById("game").hidden,
            mark:performance.now(),mode:SurvivorDemo.state().mode});},
        }
      }};`}));
    const cdn = page.waitForResponse(response=>response.url()===official,{timeout:20000});
    await page.goto(base+"/sdk/?lang=en",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(catalogReady);
    const loaded = await cdn;
    assert.equal(loaded.status(),200);
    if (!real) assert.deepEqual(await page.evaluate(()=>sdkEvents),[{event:"init"}]);
    if (real) await page.waitForFunction(
      ()=>window.CrazyGames?.SDK?.environment==="local",null,{timeout:15000});
    await launch(page);
    const firstPlayable = await inspectMark(page);
    const active = await page.evaluate(()=>({sdk:!!window.CrazyGames?.SDK,environment:window.CrazyGames?.SDK?.environment??null}));
    await page.locator("#pauseBtn").click();
    if (!real) await page.waitForFunction(()=>sdkEvents.length===3);
    // The official local client throttles duplicate events over one second.
    if (real) await page.waitForTimeout(1100);
    await page.locator("#resumeBtn").click();
    if (!real) await page.waitForFunction(()=>sdkEvents.length===4);
    else await page.waitForTimeout(200);
    const events = real ? null : await page.evaluate(()=>sdkEvents);
    if (events) {
      assert.deepEqual(events.map(row=>row.event),["init","start","stop","start"]);
      assert(events.filter(row=>row.event==="start").every(row=>row.time>0&&row.assets===263&&row.visible&&row.mode==="play"));
    }
    if (real) assert.deepEqual(sdkLogs.map(text=>/gameplay stop/i.test(text)?"stop":"start"),
      ["start","stop","start"],sdkLogs.join("\n"));
    assert.deepEqual(errors,[]);
    return {sdkSource:real ? "Official CDN" : "Local contract fixture", sdkLoaded:active.sdk,
      environment:active.environment, firstPlayable, events, sdkLogs};
  } finally {await context.close();}
}

async function audio(engine, engineName) {
  const context = await engine.newContext(engineName==="webkit-phone"
    ? {...devices["iPhone 13"], viewport:{width:844,height:390}}
    : {viewport:{width:907,height:510}});
  try {
    const page=await context.newPage();
    await page.addInitScript(()=>{
      window.rc362Trusted=[];
      document.addEventListener("click",event=>{
        if(["startBtn","resumeBtn"].includes(event.target.id))window.rc362Trusted.push(event.isTrusted);
      },true);
    });
    await page.goto(base+"/final/?lang=en");
    await page.waitForFunction(catalogReady);
    const get=()=>page.evaluate(()=>SurvivorAudio.inspect());
    assert.equal((await get()).contextState,"uncreated");
    await launch(page);
    await page.waitForFunction(()=>SurvivorAudio.inspect().externalMusic.activeMedia>0);
    const playing=await get();
    await page.locator("#pauseBtn").click();
    await page.waitForFunction(()=>SurvivorAudio.inspect().externalMusic.activeMedia===0);
    await page.locator("#resumeBtn").click();
    await page.waitForFunction(()=>SurvivorAudio.inspect().externalMusic.activeMedia===1);
    const resumed=await get();
    const gestures=await page.evaluate(()=>rc362Trusted);
    assert.deepEqual(gestures,[true,true]);
    await page.screenshot({path:path.join(out,engineName+".png")});
    return {engine:engine.version(), context:resumed.contextState,
      activeTrack:playing.externalMusic.activeTrack, resumedTrack:resumed.externalMusic.activeTrack,
      trustedGestures:gestures, visualViewport:await page.evaluate(()=>[innerWidth,innerHeight])};
  } finally { await context.close(); }
}

async function main() {
  await fs.mkdir(out,{recursive:true});
  const results={};
  if (mode==="all" || mode==="quick") {
    const browser=await chromium.launch({channel:"chrome",ignoreDefaultArgs:["--mute-audio"]});
    try {
      results.chrome=browser.version();
      results.parent=await measure(browser,"parent",false);
      results.final=await measure(browser,"final",false);
      if (mode==="all") {
        results.slow={profile:"1.6 Mbps down, 720 Kbps up, 150 ms emulated latency",
          ...await measure(browser,"final",true)};
      }
      results.recovery=await recover(browser);
      results.sdkContract=await sdk(browser,false);
      if (mode==="all") {
        try {results.sdkOfficial=await sdk(browser,true);}
        catch(error){results.sdkOfficial={status:"BLOCKED",reason:String(error)};}
      }
    } finally {await browser.close();}
  }
  if (mode==="official") {
    const browser=await chromium.launch({channel:"chrome"});
    try {results.sdkOfficial=await sdk(browser,true);}
    finally {await browser.close();}
  }
  if (mode==="platforms") {
    const engine=await webkit.launch();
    try {results.webkitSimulatedPhone=await audio(engine,"webkit-phone");}
    finally {await engine.close();}
    if (process.env.RC362_EDGE) {
      const edge=await chromium.launch({executablePath:process.env.RC362_EDGE,ignoreDefaultArgs:["--mute-audio"]});
      try {results.edge=await audio(edge,"edge");}
      finally {await edge.close();}
    }
  }
  await fs.writeFile(path.join(out,"loading-"+mode+".json"),JSON.stringify(results,null,2)+"\n");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
