/* Run from the fixed ZIPs over HTTP. Runtime fixture access exists only in this browser. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const [original,main,alternative,out,channel="chrome"]=process.argv.slice(2);
const weapons=["cannon","drone","arc"];
const sizes=[16,24,32,64,96,128];
const dimensions=[[821,462],[907,510],[1280,720],[1920,1080],[390,844]];
const addresses={rc31:original,a:main,b:alternative};
const ready=page=>page.waitForFunction(()=>SurvivorDemo?.ready() && !SurvivorDemo.saving());
const mode=(page,want)=>page.waitForFunction(want=>SurvivorDemo.state()?.mode===want,want);
const click=(page,selector)=>page.locator(selector).click();

async function open(browser, viewport, address, fixture) {
  const touch=viewport.width<800;
  const context=await browser.newContext({viewport,isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
  await context.addInitScript(()=>{
    const random=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=typed=>{
      if (typed instanceof Uint32Array && typed.length===1) {typed[0]=479;return typed;}
      return random(typed);
    };
  });
  const page=await context.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if (response.status()>=400 && new URL(response.url()).origin===new URL(address).origin)
      errors.push(response.status()+" "+response.url());
  });
  if (fixture) {
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch();
      const raw=await response.text();
      const body=raw.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.iconFixtureHold) update(dt);')
        .replace("      start: reset,",`      start: reset,
        iconHud() {updateHud(true);},
        iconCards(ids) {
          g.mode="play";g.upgradeSource=null;
          g.presented=ids.map(id=>availableUpgrades().find(card=>card.id===id));
          if(g.presented.some(card=>!card)) throw Error("Illegal icon fixture");
          setMode("upgrade");renderUpgrades(true);
        },`);
      assert.notEqual(raw,body);
      await route.fulfill({response,body});
    });
  }
  await page.goto(address+"?lang=en");
  await ready(page);
  if (fixture) await page.evaluate(()=>window.iconFixtureHold=true);
  return {page,context,errors};
}

async function decode(page,scope="body") {
  await page.evaluate(async scope=>{
    await document.fonts.ready;
    const visible=[...document.querySelectorAll(scope+" img")].filter(img=>img.getClientRects().length);
    await Promise.all(visible.map(image=>image.decode()));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  },scope);
}
async function image(page,scope,weapon,tag,grid) {
  const prefix=tag==="rc31"?"./assets/rc3/":"./assets/rc32/";
  const img=page.locator(scope+" img[src^='"+prefix+weapon+"-']:visible").first();
  await img.waitFor();
  const value=await img.evaluate(async node=>{
    await node.decode();
    const box=node.getBoundingClientRect();
    return {url:new URL(node.currentSrc).pathname,width:node.naturalWidth,height:node.naturalHeight,
      box:{x:box.x,y:box.y,width:box.width,height:box.height},rendering:getComputedStyle(node).imageRendering};
  });
  assert.equal(value.width,value.height);
  if (tag!=="rc31") {
    assert.equal(value.url,"/assets/rc32/"+weapon+"-"+grid+".png",scope);
    assert.equal(value.width,grid);
  } else assert.equal(value.width<=64,true);
  assert(value.box.width>0 && value.box.height>0,scope);
  assert.equal(value.rendering,"pixelated",scope);
  return value;
}
async function buttons(page,selectors) {
  const boxes={};
  for (const selector of selectors) {
    const button=page.locator(selector);
    assert(await button.isVisible(),selector);
    const box=await button.evaluate(node=>{
      const box=node.getBoundingClientRect();
      const {x,y,width,height}=box;
      const hit=document.elementFromPoint(x+width/2,y+height/2);
      return {x,y,width,height,hit:!!hit&&node.contains(hit),inView:x>=-1 && y>=-1 &&
        x+width<=innerWidth+1 && y+height<=innerHeight+1};
    });
    assert(box.inView && box.hit,selector+" "+JSON.stringify(box));
    boxes[selector]=box;
  }
  return boxes;
}
async function everyAsset(page,tag) {
  return page.evaluate(async ({tag,weapons,sizes})=>{
    const entries=[];
    for (const weapon of weapons) for (const size of sizes) {
      if (tag==="rc31" && ![32,64].includes(size)) continue;
      const file="./assets/"+(tag==="rc31"?"rc3/":"rc32/")+weapon+"-"+size+".png";
      const image=new Image();
      image.src=file;
      await image.decode();
      if (image.naturalWidth!==size || image.naturalHeight!==size) throw Error(file);
      const canvas=document.createElement("canvas");canvas.width=size;canvas.height=size;
      const ctx=canvas.getContext("2d");ctx.drawImage(image,0,0);
      const alpha=ctx.getImageData(0,0,size,size).data;
      const edge=[];
      let solid=0, transparent=0;
      for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
        const a=alpha[(y*size+x)*4+3];
        if (a===255) solid++;
        if (!a) transparent++;
        if (x===0 || y===0 || x===size-1 || y===size-1) edge.push(a);
      }
      if (tag!=="rc31" && (edge.some(a=>a) || !transparent || solid+transparent!==size*size || !solid))
        throw Error(file+" invalid alpha");
      entries.push({weapon,size,solid,transparent});
    }
    return entries;
  },{tag,weapons,sizes});
}
async function measure(browser, viewport, tag, shots) {
  const {page,context,errors}=await open(browser,viewport,addresses[tag],true);
  const wide=viewport.width;
  const record={tag,viewport,version:await page.evaluate(()=>SurvivorBuild.version),images:{},buttons:{}};
  const snap=async (id,all=false)=>{
    if (!shots || (!all && wide!==821 && wide!==907)) return;
    await decode(page);
    await page.screenshot({path:path.join(out,`${tag}-${wide}-${id}.png`)});
  };
  try {
    if (wide===821) record.decoded=await everyAsset(page,tag);
    await click(page,"#dockBtn");
    await click(page,"#chooseLaunchBtn");
    record.images.starter=[
      await image(page,"#rc3LaunchDefault","cannon",tag,96),
      await image(page,'#launchCards [data-launch-weapon="drone"]',"drone",tag,96),
      await image(page,'#launchCards [data-launch-weapon="arc"]',"arc",tag,96)
    ];
    // Show the starter actually selected in the live picker.
    const arcReserve=page.locator('#launchCards [data-launch-weapon="arc"]');
    await arcReserve.click();
    await image(page,"#launchPortrait","arc",tag,96);
    if (wide<800) await page.locator("#launchCards").scrollIntoViewIfNeeded();
    await snap("starter");
    await click(page,"#closeLaunchBtn");
    await click(page,"#closeDockBtn");
    await click(page,"#startBtn");await mode(page,"play");await ready(page);
    await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();
      g.active={cannon:2,drone:2,arc:2};
      g.passive={};
      g.time=58;
      const {x,y}=g.p;
      for (let i=0;i<10;i++) q.enemy("skimmer",x+Math.cos(i*Math.PI/5)*150,y+Math.sin(i*Math.PI/5)*150,40);
      q.iconHud();
    });
    record.images.hud=await Promise.all(weapons.map(id=>image(page,"#loadout",id,tag,16)));
    record.buttons.hud=await buttons(page,["#pauseBtn"]);
    await snap("hud",true);
    await page.evaluate(ids=>SurvivorQA.iconCards(ids),weapons);
    await mode(page,"upgrade");await ready(page);
    assert.equal(await page.locator('#upgradeList [data-state="unknown"]').count(),3);
    assert.equal(await page.locator('#upgradeList .rc3-unknown img, #upgradeList .rc3-unknown [title]').count(),0);
    const display=wide>=1920?128:wide>=1280?96:64;
    record.images.cards=await Promise.all(weapons.map(id=>image(page,"#upgradeList .ico",id,tag,display)));
    await snap("cards",true);
    for (let i=0;i<3;i++) {
      const selector=`#upgradeList [data-pick="${i}"]`;
      await page.locator(selector).scrollIntoViewIfNeeded();
      record.buttons["card"+i]=await buttons(page,[selector]);
    }
    await click(page,'#upgradeList [data-pick="0"]');await mode(page,"play");await ready(page);
    await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();
      g.passive={lens:2,lock:2,capacitor:2};
      q.iconHud();
    });
    if (wide<800) await page.locator("#pauseBtn").tap();
    else await click(page,"#pauseBtn");
    await mode(page,"pause");await ready(page);
    record.images.pause=await Promise.all(weapons.map(id=>image(page,"#rc3PauseActive",id,tag,32)));
    record.buttons.pause=await buttons(page,["#resumeBtn","#leaveBtn"]);
    await snap("pause");
    record.images.recipe=[];
    for (const id of weapons) {
      await page.locator("#rc3PauseActive button").filter({has:page.locator('img[src*="/'+id+'-"]')}).click();
      record.images.recipe.push(await image(page,'#rc3PauseDetail [data-state="resonance"]',id,tag,24));
      await page.locator("#rc3PauseDetail").scrollIntoViewIfNeeded();
      await snap("recipe-"+id);
    }
    const time=await page.evaluate(()=>SurvivorDemo.state().time);
    await click(page,"#leaveBtn");await mode(page,"results");await ready(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.store().lastResult.time),time);
    record.images.results=await Promise.all(weapons.map(id=>image(page,"#resultBuild",id,tag,24)));
    record.buttons.results=await buttons(page,["#retryBtn","#menuBtn","#r3ResultArchive"]);
    await snap("results");
    await click(page,"#r3ResultArchive");
    assert.equal(await page.locator("#r3ArchiveCount").textContent(),"0 / 12");
    assert.equal(await page.locator("#r3Evolutions .rc3-unknown").count(),8);
    assert.equal(await page.locator("#r3Fusions .rc3-unknown").count(),4);
    assert.equal(await page.locator("#r3Archive .rc3-unknown img, #r3Archive .rc3-unknown [title]").count(),0);
    await click(page,'[data-pane="rc3ArchiveArms"]');
    record.images.collection=await Promise.all(weapons.map(id=>image(page,"#rc3ArchiveArms",id,tag,32)));
    record.buttons.archive=await buttons(page,["#r3ArchiveClose"]);
    await snap("collection",true);
    record.images.details=[];
    for (const id of weapons) {
      await page.locator("#rc3ArchiveArms button").filter({has:page.locator('img[src*="/'+id+'-"]')}).click();
      record.images.details.push(await image(page,"#rc31ArchiveDetail",id,tag,96));
      await page.locator("#rc31ArchiveDetail").scrollIntoViewIfNeeded();
      await snap("detail-"+id);
    }
    await click(page,"#r3ArchiveClose");
    await click(page,"#r5ResultRecords");
    assert.equal(await page.locator("#r5Scores tr").count(),1);
    await click(page,"#r5BoardBack");
    await click(page,"#menuBtn");
    assert(await page.locator("#start").isVisible());
    assert.deepEqual(errors,[]);
    return record;
  } finally {await context.close();}
}

async function ordinary(browser,tag,migrate) {
  const address=addresses[tag];
  const {page,context,errors}=await open(browser,{width:907,height:510},address,false);
  try {
    await click(page,"#startBtn");await mode(page,"play");await ready(page);
    await mode(page,"upgrade");await ready(page);
    const first=await page.evaluate(()=>SurvivorDemo.state());
    const id=await page.evaluate(()=>SurvivorDemo.store().active.id);
    if (migrate) {
      await page.route("**/*",async route=>{
        const url=new URL(route.request().url());
        if (url.origin!==new URL(address).origin) return route.continue();
        await route.fulfill({response:await route.fetch({url:new URL(url.pathname+url.search,main).href})});
      });
    }
    await page.reload();await ready(page);
    await click(page,"#continueBtn");await mode(page,"upgrade");await ready(page);
    assert.deepEqual(await page.evaluate(()=>SurvivorDemo.state().presented),first.presented);
    assert.equal(await page.evaluate(()=>SurvivorDemo.store().active.id),id);
    await click(page,"#rerollBtn");await ready(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.state().rerollsRemaining),first.rerollsRemaining-1);
    await page.keyboard.press("1");await mode(page,"play");await ready(page);
    await click(page,"#pauseBtn");await mode(page,"pause");await ready(page);
    await click(page,"#resumeBtn");await mode(page,"play");await ready(page);
    await click(page,"#pauseBtn");await mode(page,"pause");await ready(page);
    await click(page,"#leaveBtn");await mode(page,"results");await ready(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.store().lastResult.id),id);
    await click(page,"#retryBtn");await mode(page,"play");await ready(page);
    assert.notEqual(await page.evaluate(()=>SurvivorDemo.store().active.id),id);
    assert.deepEqual(errors,[]);
    return {tag,migrate,first: first.presented,time:first.time,saveId:id};
  }finally{await context.close();}
}

async function parity(browser,tag) {
  const {page,context}=await open(browser,{width:907,height:510},addresses[tag],true);
  try {
    return await page.evaluate(()=>{
      const q=SurvivorQA;
      return [413,701,1079].map(seed=>{
        const game=q.startModel(seed);
        while (game.time<52 && ["play","upgrade"].includes(game.mode)) {
          if (game.mode==="upgrade") q.select(0);
          else q.step(.25);
        }
        const snapshot=q.snapshot();
        delete snapshot.game.r5.conditions.date;
        return snapshot;
      });
    });
  } finally {await context.close();}
}
async function discovered(browser,tag) {
  const {page,context,errors}=await open(browser,{width:907,height:510},addresses[tag],true);
  try {
    await click(page,"#startBtn");await mode(page,"play");await ready(page);
    for (const [id,part,evolution] of [["cannon","lens","piercebeam"],["drone","lock","hunterswarm"],["arc","capacitor","chainstorm"]]) {
      const pick=await page.evaluate(([id,part,evolution])=>{
        const q=SurvivorQA,g=q.state();g.active[id]=5;g.passive[part]=5;
        q.reward(true);
        return g.presented.findIndex(card=>card.id===evolution);
      },[id,part,evolution]);
      assert(pick>=0,evolution);
      await click(page,`#upgradeList [data-pick="${pick}"]`);
      await mode(page,"play");await ready(page);
      assert(await page.evaluate(id=>Boolean(SurvivorDemo.profile().discoveries.items[id]),evolution));
    }
    await click(page,"#pauseBtn");await mode(page,"pause");await ready(page);
    await click(page,"#leaveBtn");await mode(page,"results");await ready(page);
    await page.reload();await ready(page);
    await click(page,"#r3ResultArchive");
    assert.equal(await page.locator("#r3ArchiveCount").textContent(),"3 / 12");
    const ids=["piercebeam","hunterswarm","chainstorm"];
    for (const [index,id] of ids.entries()) {
      await page.locator("#r3Evolutions button").filter({has:page.locator('img[src*="/'+id+'-"]')}).click();
      await image(page,'#rc31ArchiveDetail [data-state="known"]',weapons[index],tag,24);
      assert.equal(await page.locator('#rc31ArchiveDetail img[src*="/thunderhive-"]').count(),0);
      if (channel==="chrome") {
        await decode(page);
        await page.screenshot({path:path.join(out,`${tag}-907-known-${weapons[index]}.png`)});
      }
    }
    const expectedLegacy=ids.map(id=>"404 "+new URL("/src/assets/a01/"+id+"@2x.png",original).href).sort();
    assert.deepEqual([...errors].sort(),tag==="rc31"?expectedLegacy:[]);
    return {ids,legacyAssetErrors:errors};
  } finally {await context.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await (channel==="webkit"?webkit:chromium).launch(channel==="chrome"?{channel:"chrome"}:
    channel==="edge"?{executablePath:process.env.RC32_EDGE}:{});
  try {
    const report={channel,engine:browser.version(),screens:[],ordinary:[],discoveries:{},parity:false};
    if (process.env.RC32_QUICK) {
      const [width,height]=(process.env.RC32_QUICK==="1"?"821x462":process.env.RC32_QUICK).split("x").map(Number);
      report.screens.push(await measure(browser,{width,height},"a",true));
    } else {
      for (const tag of channel==="chrome"?["rc31","a","b"]:["a"]) {
        for (const [width,height] of channel==="chrome"?dimensions:[dimensions[0]]) {
          console.log(channel,tag,width,height);
          const row=await measure(browser,{width,height},tag,channel==="chrome");
          report.screens.push(row);
          if (tag!=="rc31" && channel==="chrome") {
            const parent=report.screens.find(record=>record.tag==="rc31" && record.viewport.width===width);
            for (const zone of ["hud","pause","results","archive","card0","card1","card2"]) {
              for (const [id,box] of Object.entries(row.buttons[zone])) {
                const original=parent.buttons[zone][id];
                assert(["x","y","width","height"].every(edge=>Math.abs(original[edge]-box[edge])<=1),
                  zone+" layout moved "+JSON.stringify({original,box}));
              }
            }
          }
        }
        report.discoveries[tag]=await discovered(browser,tag);
      }
      report.ordinary.push(await ordinary(browser,"a",false));
      if (channel==="chrome") {
        report.ordinary.push(await ordinary(browser,"rc31",true));
        assert.deepEqual(report.ordinary[0].first,report.ordinary[1].first);
        const base=await parity(browser,"rc31");
        for (const tag of ["a","b"]) assert.deepEqual(await parity(browser,tag),base);
        report.parity=base.map(({game})=>({time:game.time,kills:game.kills,hull:game.p.hp}));
      }
    }
    await fs.writeFile(path.join(out,"browser-"+channel+".json"),JSON.stringify(report,null,2)+"\n");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
