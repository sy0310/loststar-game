/* Confirm signed runtime calls, real menus, difficulty persistence and comparable gallery scenes. */
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const assert=require("node:assert/strict");
const [modern,original,dest,engine="chrome"]=process.argv.slice(2);
const fixture=`
      rc360Data() {
        return {rules:g.rules,condition:g.r5.conditions,credits:profile.credits,best:profile.best,
          rows:profile.voyages?.entries||[],discoveries:profile.discoveries?.items||{},supported:Object.keys(window.SurvivorArt.catalog)};
      },
      rc360Gallery(scene) {
        SurvivorQA.startModel(196057);
        g.time=scene.time;
        g.metrics.events=[];
        g.spawnTime=scene.dense ? 0 : 800;
        g.milestoneSeen=B.showcase.milestones.map(m=>m.type+":"+m.at);
        if(scene.endless){g.r5.phase="endless";g.r5.conditions.rule=r5RuleKey(g.rules,"endless");}
        if(scene.dense){
          g.active={cannon:5,drone:5,blade:5,missile:5,shield:4,repairpod:3};
          g.fused={thunderhive:true};
          g.evolved={cannon:"piercebeam",blade:"spiralsaw",missile:"meteorbarrage"};
        }
        for(const [type,x,y,key] of scene.actors||[]){
          const e=spawnEnemy(type,scene.tier||1,type==="elite"?key:"hunter",type==="boss"?key:"core");
          if(!e)throw Error(type+" missing");
          e.x=x;e.y=y;e.facing=0;
          if(scene.warn){e.warn=.65;e.aim=Math.PI*.7;}
          if(scene.phaseTwo)e.hp=e.maxhp*.35;
          if(scene.fire)worldBossSignal(e,"fire");
          if(scene.wreck)worldBossWreck(e);
        }
        for(const [i,col] of [0,1,2].entries()){
          g.pickups.push({x:-32+col*32,y:67,t:11,type:["xp","scrap","heal"][i],value:1});
        }
        if(scene.hardware){
          g.engineering.plating=3;g.engineering.salvage=1;
          addHazard({kind:"mine",stage:"fuse",x:153,y:-158,radius:32,age:.3,duration:3});
          hostileShot({x:80,y:-112},.8,98,{kind:"needle",t:2,color:"#e4a070"});
          hostileShot({x:42,y:-70},.8,98,{kind:"bolt",t:2,color:"#ffd28c"});
        }
        if(scene.dense){
          for(let i=0;i<85;i++){
            const e=spawnEnemy(["skimmer","ranger","sentinel","wisp","tank"][i%5]);
            if(!e)break;
            const a=i * 2.399963;
            const r=80+(i%14)*17;
            e.x=Math.cos(a)*r;e.y=Math.sin(a)*r;
          }
        }
        setMode("play");updateHud(true);render();
        return {clock:g.time,phase:g.r5.phase,types:g.enemy.map(e=>[actorId(e),e.hp,e.maxhp])};
      },
      rc360Discover() {
        g.time=331;g.active.cannon=5;g.passive.lens=5;
        SurvivorQA.reward(true);
        return g.presented.findIndex(o=>o.id==="piercebeam"&&isLegalUpgrade(o));
      },
      rc360Settle(amount) {
        g.credits=amount;g.kills=17;return finish(false,true);
      },
      rc360Cards() {
        SurvivorQA.startModel(296);
        g.time=105;g.p.hp=43;g.active={cannon:2,gravity:3};
        setMode("upgrade");renderUpgrades();
        return g.presented.map(card=>card.id);
      },
`;

function instrument(raw){
    const anchor="      state: () => g,";
    assert.equal(raw.split(anchor).length,2);
    return raw.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
      .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.rc360Hold) update(dt);')
      .replace(anchor,anchor+fixture);
}

async function pageAt(browser,url,width,height,record){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  const errors=[],responses=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",res=>{if(res.status()>=400)responses.push([res.status(),res.url()]);});
  await page.addInitScript(()=>{window.rc360Hold=true;});
  await page.route("**/src/game.js",async route=>{
    const res=await route.fetch();
    const raw=await res.text();
    const body=instrument(raw);
    await route.fulfill({response:res,body});
  });
  await page.goto(url+"?lang=en");
  await page.waitForFunction(()=>window.SurvivorDemo?.ready());
  if(record)await page.evaluate(()=>{
    window.draws={};window.missing=[];window.icons={};
    const art=window.SurvivorArt;
    const draw=art.draw;
    art.draw=function(ctx,id,...args){
      if(!Object.hasOwn(art.catalog,id)){window.missing.push(id);return;}
      const item=window.draws[id] ||= {path:art.catalog[id].src,count:0};
      item.count++;
      return draw.call(this,ctx,id,...args);
    };
    const icon=window.SurvivorRC3.icon;
    window.SurvivorRC3.icon=function(id,...args){
      const markup=icon.call(this,id,...args);
      const ref=markup?.match(/src="([^"]+)"/)?.[1];
      if(ref) window.icons[id]=ref;
      return markup;
    };
  });
  return {page,errors,responses};
}

async function safeHit(page,selector){
  const hook=page.locator(selector);
  assert(await hook.isVisible(),selector);
  await hook.scrollIntoViewIfNeeded();
  const result=await hook.evaluate(el=>{
    const r=el.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
    return r.left>=0&&r.right<=innerWidth&&y>0&&y<innerHeight&&el.contains(document.elementFromPoint(x,y));
  });
  assert(result,selector+" is blocked");
}
const scenes={
  ordinary:{time:64,hardware:true,actors:[["skimmer",-275,-109],["tank",-148,-109],["ranger",0,-109],
    ["wisp",142,-109],["lancer",271,-109],["minelayer",-248,104],["sentinel",-91,104],["courier",90,104],["watcher",252,104]]},
  elites:{time:221,warn:true,actors:[["elite",-275,-108,"hunter"],["elite",-138,120,"raider"],
    ["elite",0,-121,"warden"],["elite",139,120,"reaver"],["elite",272,-108,"hive"]]},
  guardian:{time:302,fire:true,actors:[["boss",124,-42,"core"]]},
  guardianIdle:{time:307,actors:[["boss",124,-42,"core"]]},
  weaverIdle:{time:449,actors:[["boss",125,-34,"weaver"]]},
  weaver:{time:445,phaseTwo:true,warn:true,actors:[["boss",125,-34,"weaver"]]},
  ark:{time:610,phaseTwo:true,fire:true,actors:[["boss",142,10,"ark"]]},
  judicator:{time:790,warn:true,actors:[["boss",142,-12,"judicator"]]},
  wreck:{time:791,wreck:true,actors:[["boss",128,-24,"judicator"]]},
  dense:{time:577,dense:true,actors:[["elite",180,-112,"reaver"],["boss",120,75,"ark"]]},
  endless:{time:1215,endless:true,actors:[["elite",95,-60,"hive"],["lancer",-66,-111]]},
};
async function performance(page){
  await page.evaluate(()=>{window.rc360Hold=false;});
  const intervals=await page.evaluate(()=>new Promise(resolve=>{
    const dt=[];let start,last;
    function sample(now){
      start??=now;
      if(last!==undefined)dt.push(now-last);
      last=now;
      if(now-start>4200)resolve(dt);else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }));
  return {frames:intervals.length,p95:intervals.slice().sort((a,b)=>a-b)[Math.floor((intervals.length-1)*.95)],
    over50:intervals.filter(v=>v>50).length,over100:intervals.filter(v=>v>100).length,
    over250:intervals.filter(v=>v>250).length,max:Math.max(...intervals)};
}
async function visibleAssets(page){
  return page.evaluate(()=>{
    const images={},backgrounds={};
    const key=src=>new URL(src,location.href).pathname;
    for(const element of document.querySelectorAll("main,section,canvas,button,a,span,div,img,video")){
      if(!element.getClientRects().length || getComputedStyle(element).visibility==="hidden")continue;
      if(element instanceof HTMLImageElement && (element.currentSrc||element.src)){
        images[key(element.currentSrc||element.src)]={width:element.naturalWidth,height:element.naturalHeight};
      }
      for(const pseudo of [null,"::before","::after"]){
        const background=getComputedStyle(element,pseudo).backgroundImage;
        for(const match of background.matchAll(/url\(["']?([^)"']+)["']?\)/g)) backgrounds[key(match[1])]=true;
      }
    }
    return {images,backgrounds};
  });
}

async function gallery(browser){
  const report={};
  for(const [side,url] of Object.entries({before:original,after:modern})){
    const {page,errors,responses}=await pageAt(browser,url,1280,720,true);
    const dom={};
    await page.screenshot({path:path.join(dest,side+"-home.png")});
    dom.home=await visibleAssets(page);
    const sceneLog={};
    for(const [name,scene] of Object.entries(scenes)){
      const data=await page.evaluate(scene=>{
        window.draws={};
        const result=SurvivorQA.rc360Gallery(scene);
        return {result,calls:structuredClone(window.draws)};
      },scene);
      sceneLog[name]=data;
      await page.screenshot({path:path.join(dest,side+"-"+name+".png")});
      await page.waitForTimeout(30);
    }
    await page.evaluate(()=>SurvivorQA.rc360Cards());
    await page.screenshot({path:path.join(dest,side+"-cards.png")});
    dom.cards=await visibleAssets(page);
    // Query the actual UI icon function for all upgrade and archive IDs.
    assert.deepEqual(await page.evaluate(()=>window.missing),[]);
    // Exercise dock and pause through the rendered UI entry points.
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>SurvivorDemo.ready());
    await page.locator("#dockBtn").click();
    await page.screenshot({path:path.join(dest,side+"-dock.png")});
    dom.dock=await visibleAssets(page);
    await page.locator("#r3DockArchive").click();
    await page.screenshot({path:path.join(dest,side+"-archive.png")});
    dom.archive=await visibleAssets(page);
    await page.locator("#r3ArchiveClose").click();
    await page.locator("#closeDockBtn").click();
    const assets=await page.evaluate(async()=>{
      const items=[...SurvivorRC3Icons];
      const icons=items.flatMap(id=>[24,32,44,64].map(size=>SurvivorRC3.icon(id,size)));
      const urls=[...new Set(icons.flatMap(x=>x?.match(/src="([^"]+)"/)?.[1]||[]))];
      const decoded=await Promise.all(urls.map(async src=>{
        const load=new Image();load.src=src;await load.decode();
        return [src,load.naturalWidth,load.naturalHeight];
      }));
      return {iconPaths:decoded,
        catalogSize:Object.keys(SurvivorArt.catalog).length,loaded:SurvivorArt.loaded()};
    });
    assert.equal(assets.catalogSize,assets.loaded);
    assert.deepEqual(errors,[]);assert.deepEqual(responses,[]);
    await page.evaluate(scene=>SurvivorQA.rc360Gallery(scene),scenes.dense);
    const frames=await performance(page);
    assert.deepEqual(errors,[]);
    report[side]={scenes:sceneLog,assets,dom,frames};
    await page.close();
  }
  for(const name of Object.keys(scenes))
    assert.deepEqual(report.after.scenes[name].result,report.before.scenes[name].result);
  const calls=Object.assign({},...Object.values(report.after.scenes).map(scene=>scene.calls));
  const registry=JSON.parse(await fs.readFile(path.join(__dirname,"asset-registry.json"),"utf8"));
  const allMapped=[...Object.entries(registry.remapped)].map(([id,item])=>({id,path:item.newPath,
    observed:calls[id]?.path==="./"+item.newPath}));
  for(const [ids,scene] of [
    [["skimmer","tank","ranger","wisp","lancer","minelayer","sentinel","courier","watcher"],"ordinary"],
    [["elite","elite_raider","elite_warden","elite_reaver","elite_hive"],"elites"],
    [["r6_boss_rail_lit"],"guardian"],[["r6_boss_spool_lit"],"weaver"],
    [["r6_boss_bay_lit"],"ark"],[["r6_boss_gun_lit"],"judicator"],
    [["r6_wreck_fragment"],"wreck"]]){
    for (const id of ids)assert.equal(report.after.scenes[scene].calls[id]?.path,"./"+registry.remapped[id].newPath,scene+" "+id);
  }
  assert(allMapped.every(item=>item.observed),allMapped.filter(item=>!item.observed).map(item=>item.id).join(", "));
  for(const [id,entry] of Object.entries(registry.ui)){
    for(const variant of Object.values(entry.sizes)){
      assert(report.after.assets.iconPaths.some(row=>row[0]==="./"+variant.path),id+" missing");
    }
  }
  return {...report,allMapped};
}

async function modeCheck(browser){
  const cases=[];
  for(const [width,height,choice] of [[1280,720,"standard"],[821,462,"easy"],[390,844,"hard"]]){
    const {page,errors,responses}=await pageAt(browser,modern,width,height,false);
    const control=page.locator("#rc360Difficulty");
    assert.equal(await control.inputValue(),"standard");
    await safeHit(page,"#rc360Difficulty");await safeHit(page,"#startBtn");
    await control.selectOption(choice);
    assert(await page.locator("#rc360Description").textContent());
    if(choice==="standard"){
      await page.getByRole("button",{name:"Switch to Chinese"}).click();
      await page.waitForFunction(()=>document.getElementById("rc360Description").textContent.includes("推荐"));
      await page.getByRole("button",{name:"切换为英文"}).click();
      await page.waitForFunction(()=>document.getElementById("rc360Description").textContent.includes("Recommended"));
    }
    await page.screenshot({path:path.join(dest,"home-"+choice+".png")});
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    const history=await page.evaluate(()=>SurvivorQA.rc360Data());
    assert.equal(history.rules.rc360Difficulty,choice);
    await page.reload();await page.waitForFunction(()=>SurvivorDemo.ready()&&!SurvivorDemo.saving());
    assert.equal(await control.inputValue(),"standard");
    await page.locator("#continueBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    const resumed=await page.evaluate(()=>SurvivorQA.rc360Data());
    assert.deepEqual(resumed.rules,history.rules);assert.deepEqual(resumed.condition,history.condition);
    await page.locator("#pauseBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="pause");
    const label=choice[0].toUpperCase()+choice.slice(1);
    assert((await page.locator("#rc3PausePhase").textContent()).includes(label));
    if(choice==="standard")await page.screenshot({path:path.join(dest,"pause-standard.png")});
    await page.locator("#resumeBtn").click();
    if(choice==="easy"){
      const index=await page.evaluate(()=>SurvivorQA.rc360Discover());
      assert(index>=0);
      await page.locator('[data-pick="'+index+'"]').click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    }
    await page.evaluate(()=>SurvivorQA.rc360Settle(120));
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="results"&&!SurvivorDemo.saving());
    const ended=await page.evaluate(()=>SurvivorQA.rc360Data());
    assert.equal(ended.credits,choice==="easy"?0:120);
    assert.equal(ended.best,choice==="easy"?0:17);
    assert.equal(ended.rows.length,1);
    if(choice==="easy")assert(ended.discoveries.piercebeam);
    assert(ended.rows[0].rule.startsWith("r6.0-v1-"+choice));
    if(choice==="easy"){
      assert((await page.locator("#resultDesc").textContent()).includes("this voyage only"));
      await page.screenshot({path:path.join(dest,"easy-results.png")});
    }
    await page.locator("#r5ResultRecords").click();
    await page.locator("#rc360BoardDifficulty").selectOption(choice==="standard"?"hard":"standard");
    assert.equal(await page.locator("#r5Scores tr").count(),0);
    await page.locator("#rc360BoardDifficulty").selectOption(choice);
    assert.equal(await page.locator("#r5Scores tr").count(),1);
    assert.deepEqual(errors,[]);assert.deepEqual(responses,[]);
    cases.push({width,height,choice,resumed:true,earned:ended.credits,board:ended.rows[0].rule});
    await page.close();
  }
  return cases;
}
async function legacyCheck(browser){
  const {page,errors}=await pageAt(browser,modern,907,510,false);
  const response=await page.request.get(new URL("src/game.js",original).href);
  assert(response.ok());
  const old=instrument(await response.text());
  const hook=route=>route.fulfill({contentType:"application/javascript",body:old});
  await page.route("**/src/game.js",hook);
  await page.reload();
  await page.waitForFunction(()=>SurvivorDemo.ready()&&!SurvivorDemo.saving());
  await page.locator("#startBtn").click();
  await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
  const prior=await page.evaluate(()=>SurvivorQA.rc360Data());
  await page.unroute("**/src/game.js",hook);
  await page.reload();
  await page.waitForFunction(()=>SurvivorDemo.ready()&&!SurvivorDemo.saving());
  await page.locator("#continueBtn").click();
  await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
  const after=await page.evaluate(()=>SurvivorQA.rc360Data());
  assert.deepEqual(after.rules,prior.rules);assert.deepEqual(after.condition,prior.condition);
  assert(after.condition.rule.startsWith("r5.3.5-c-plus/"));assert.deepEqual(errors,[]);
  await page.close();
  return after.condition.rule;
}

async function main(){
  await fs.mkdir(dest,{recursive:true});
  const browser=await (engine==="webkit"?webkit.launch():chromium.launch({channel:"chrome"}));
  try{
    const cases=await modeCheck(browser);
    const legacy=original!=="-"?await legacyCheck(browser):null;
    const scenes=original!=="-"?await gallery(browser):null;
    await fs.writeFile(path.join(dest,"browser.json"),JSON.stringify({engine,version:browser.version(),cases,legacy,scenes},null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
