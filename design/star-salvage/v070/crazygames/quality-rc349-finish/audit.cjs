/* The audit uses the production UI with isolated, legal inventory fixture states. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium,webkit}=require("@playwright/test");
const [url,out,engine="chrome"]=process.argv.slice(2);
function instrument(source){
  function swap(a,b){assert.equal(source.split(a).length,2,a);source=source.replace(a,b);}
  swap('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.auditHold) update(dt);');
  swap("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA");
  swap("      start: reset,",`
      start: reset,
      artAuditArchive(learned){
        if(learned){
          profile.discoveries={items:Object.fromEntries([...EVO,...FUSION].map(recipe=>[recipe[2],{time:120}]))};
        }
        showArchive("start");
      },
      artAuditCard(id){
        g.active={};g.passive={};g.evolved={};g.fused={};
        g.time=200;g.upgradeSource=null;
        const evo=EVO.find(r=>r[2]===id);
        const fusion=FUSION.find(r=>r[2]===id);
        if(evo || fusion){
          for(const base of fusion ? fusion.slice(0,2) : [evo[0]]) {
            const record=EVO.find(r=>r[0]===base);
            g.active[base]=activeMaximum();
            g.passive[record[1]]=passiveMaximum();
            if(fusion)g.evolved[base]=record[2];
          }
          g.upgradeSource={kind:"boss",id:1,advancedRoll:true,loot:[]};
        }
        const card=availableUpgrades().find(c=>c.id===id);
        if(!card || !isLegalUpgrade(card))throw Error("Invalid card "+id);
        g.presented=[card];setMode("upgrade");renderUpgrades(true);
        return card.kind;
      },
      artAuditLoad(ids){
        g.active={};g.passive={};g.evolved={};g.fused={};g.upgradeSource=null;
        for(const id of ids){
          const evo=EVO.find(r=>r[2]===id), fusion=FUSION.find(r=>r[2]===id);
          if(evo) {g.active[evo[0]]=5;g.evolved[evo[0]]=id;g.passive[evo[1]]=5;}
          else if(fusion)g.fused[id]=true;
          else g.active[id]=5;
        }
        setMode("play");updateHud(true);render();
      },
      artAuditTune(id){
        g.time=920;g.level=26;g.r5.phase="endless";
        g.fused={[id]:true};
        const card=availableUpgrades().find(c=>c.id==="r5Tune-"+id);
        if(!card||!isLegalUpgrade(card))throw Error("Invalid tune "+id);
        g.presented=[card];setMode("upgrade");renderUpgrades(true);
      },
      artAuditResults() {g.persisted=false;return finish(false,true);},`);
  return source;
}
async function icons(page,selector){
  return page.locator(selector).evaluateAll(async elements=>Promise.all(elements.map(async img=>{
    await img.decode();
    const [,id,size]=img.currentSrc.match(/\/rc32\/([a-z]+)-(\d+)\.png$/)||[];
    if(!id || img.naturalWidth!==Number(size))throw Error(img.currentSrc);
    return {id,size:Number(size)};
  })));
}
async function audit(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:width<500?2:1,hasTouch:width<500,isMobile:width<500});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400 && r.url().startsWith(url)) errors.push(r.url());});
  try{
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:instrument(await response.text())});
    });
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>SurvivorDemo?.ready());
    const ids=await page.evaluate(()=>{window.auditHold=true;return SurvivorBuild.iconScope;});
    const report={size:[width,height],archive:{},starters:{},cards:{},panels:[],tune:{}};
    await page.locator("#rc3HomeArchive").click();
    report.hidden=await page.locator("#r3Evolutions .rc3-unknown, #r3Fusions .rc3-unknown").count();
    assert.equal(report.hidden,12);
    assert.equal(await page.locator("#r3Evolutions img, #r3Fusions img").count(),0);
    await page.evaluate(()=>SurvivorQA.artAuditArchive(true));
    for(const [offset,group,hints,expected] of [[0,"rc3ArchiveArms","starter-",9],[9,"r3Evolutions","",8],[17,"r3Fusions","",4]]){
      const tab=page.locator('[data-pane="'+group+'"]');
      await tab.click();
      const records=await icons(page,"#"+group+" img");
      assert.equal(records.length,expected);
      for(const item of records){
        assert(ids.slice(offset,offset+expected).includes(item.id));
        await page.locator("#"+group+" button").filter({has:page.locator('img[data-rc32-id="'+item.id+'"]')}).click();
        assert.deepEqual(await icons(page,"#rc31ArchiveDetail .rc31-archive-entry > img"),[{id:item.id,size:96}]);
        const video=page.locator("#rc31ArchiveDetail video");
        const src=await video.getAttribute("src");
        assert(src.endsWith(hints+item.id+(offset===17?"-fusion":"")+".mp4"));
        assert((await page.request.head(new URL(src,url).href)).ok());
        report.archive[item.id]={grid:item.size,detail:96,preview:src};
      }
    }
    await page.locator("#r3ArchiveClose").click();
    await page.locator("#dockBtn").click();await page.locator("#chooseLaunchBtn").click();
    for(const button of await page.locator("[data-launch-weapon]").all()){
      const id=await button.getAttribute("data-launch-weapon");
      await button.click();
      const portrait=await icons(page,"#launchPortrait img[data-rc32-id]");
      const list=await icons(page,'[data-launch-weapon="'+id+'"] img[data-rc32-id]');
      assert.equal(portrait[0].id,id);
      assert.equal(list[0].id,id);
      report.starters[id]={portrait:portrait[0].size,list:list[0].size};
    }
    assert.equal(Object.keys(report.starters).length,6);
    report.defaultStarter=(await icons(page,"#rc3LaunchDefault img[data-rc32-id]"))[0];
    assert.deepEqual(report.defaultStarter,{id:"cannon",size:96});
    await page.locator("#closeLaunchBtn").click();await page.locator("#closeDockBtn").click();
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    for(const id of ids){
      const tier=await page.evaluate(id=>SurvivorQA.artAuditCard(id),id);
      const actual=await icons(page,"#upgradeList .ico img");
      assert.deepEqual(actual,[{id,size:width<800||height<=530?64:height>=800?128:96}]);
      let bg=null;
      if(tier!=="active"){
        bg=await page.locator("#upgradeList .skill").evaluate(el=>el.style.getPropertyValue("--armament-art"));
        assert(bg.endsWith(id+'-128.png")'));
        const reference=bg.slice(5,-2);
        assert((await page.request.head(new URL(reference,url).href)).ok());
      }
      report.cards[id]={tier,icon:actual[0].size,background:bg};
    }
    const groups=[ids.slice(0,6),ids.slice(6,12),ids.slice(12,17),ids.slice(17,20),ids.slice(20)];
    for(const group of groups){
      await page.evaluate(group=>SurvivorQA.artAuditLoad(group),group);
      const hud=await icons(page,"#loadout img[data-rc32-id]");
      assert.deepEqual(hud.map(i=>i.id).sort(),group.slice().sort());
      assert(hud.every(i=>i.size===24));
      const geometry=await page.locator("#loadout .slot").evaluateAll(nodes=>nodes.filter(x=>x.querySelector("img[data-rc32-id]")).map(x=>{
        const box=x.getBoundingClientRect(),i=x.querySelector("img"),b=x.querySelector("small");
        const photo=i.getBoundingClientRect(),rank=b.getBoundingClientRect();
        return {id:i.dataset.rc32Id,bounds:[box.x,box.y,box.right,box.bottom],edge:photo.bottom,rankY:rank.top,rankH:rank.height,
          rank:b.textContent,icon:[photo.width,photo.height],pixelated:getComputedStyle(i).imageRendering};
      }));
      assert(geometry.every(g=>g.bounds[0]>=0&&g.bounds[2]<=width&&g.icon[0]===g.icon[1]&&g.pixelated==="pixelated"));
      if(width<=940)assert(geometry.every(g=>g.edge<=g.rankY+.25&&g.rankH>=7));
      await page.locator("#pauseBtn").click();
      const pause=await icons(page,"#rc3PauseActive img[data-rc32-id]");
      assert.deepEqual(pause.map(i=>i.id).sort(),group.slice().sort());
      const recipes=[];
      for(const id of group){
        await page.locator("#rc3PauseActive button").filter({has:page.locator('img[data-rc32-id="'+id+'"]')}).click();
        recipes.push(...await icons(page,"#rc3PauseDetail .rc3-recipe img[data-rc32-id]"));
      }
      assert(recipes.every(data=>data.size===24));
      if(group===groups[0]&&width===821)await page.screenshot({path:out+"-pause.png"});
      await page.locator("#resumeBtn").click();
      await page.evaluate(()=>SurvivorQA.artAuditResults());
      const results=await icons(page,"#resultBuild img[data-rc32-id]");
      assert.deepEqual(results.map(i=>i.id).sort(),group.slice().sort());
      report.panels.push({group,hud,pause,recipes,results,geometry});
    }
    for(const id of ids.slice(17)){
      await page.evaluate(id=>SurvivorQA.artAuditTune(id),id);
      const actual=await icons(page,"#upgradeList .ico img");
      assert.deepEqual(actual,[{id,size:96}]);
      report.tune[id]=actual[0].size;
    }
    assert.deepEqual(errors,[]);
    return report;
  }finally{await page.close();}
}
(async()=>{
  const browser=await (engine==="webkit"?webkit.launch():chromium.launch({channel:"chrome"}));
  const layouts=[];
  try{
    for(const [width,height] of engine==="webkit"?[[821,462]]:[[821,462],[390,844],[1280,720]]){
      layouts.push(await audit(browser,width,height));
    }
    await fs.writeFile(out+".json",JSON.stringify({engine,version:browser.version(),layouts},null,2)+"\n");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
