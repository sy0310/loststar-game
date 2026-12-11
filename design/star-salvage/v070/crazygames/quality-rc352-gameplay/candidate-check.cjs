/* Inspect legal production cards in an isolated browser fixture. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const [dir,triage,pair,bridge,engine="chrome"]=process.argv.slice(2);
const testCases=[[triage,"d2-triage","repair"],[pair,"d3-pair","lens"],[bridge,"d3-bridge","gravity"]];

function instrument(source){
  const at="      state: () => g,";
  assert.equal(source.split(at).length,2);
  return source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
    .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play"&&!window.rc352Fixture) update(dt);')
    .replace(at,`      state: () => g,
      fixture(which, mode) {
        const original=window.SurvivorBuild.rc352Trial;
        if(mode==="legacy")delete g.rules.rc352Trial;
        else g.rules.rc352Trial=original;
        g.persisted=false;
        g.p.hp=which==="d2-triage"&&mode!=="safe"?52:100;
        g.time=mode==="early"?120:330;
        g.level=15;
        g.active=which==="d3-bridge"?{cannon:4,prism:5,drone:2}:{cannon:3,drone:2};
        g.passive=which==="d3-bridge"?{refraction:5}:{};
        g.evolved=which==="d3-bridge"?{prism:"kaleidoscope"}:{};
        if(which==="d3-bridge"&&mode==="full")
          Object.assign(g.active,{missile:1,repairpod:1,shield:1});
        g.upgradeSource=which==="d2-triage"?{kind:"boss",id:3000,advancedRoll:false,
          loot:[{id:"cannon",kind:"active",from:g.active.cannon,level:g.active.cannon+1}]}:null;
        g.presented=[];
        if(mode==="show") {
          for(let i=0;i<32;i++){
            g.presented=chooseOptions();
            if(g.presented.some(o=>o.rc352Triage||o.rc352Partner))break;
          }
        } else g.presented=chooseOptions();
        if (!g.presented.every(isLegalUpgrade))throw Error("Unselectable option");
        setMode("upgrade");renderUpgrades(true);
        return g.presented.map(o=>({id:o.id,trial:!!(o.rc352Triage||o.rc352Partner)}));
      },`);
}

async function main(){
  const browser=await (engine==="webkit"?webkit.launch():chromium.launch({channel:"chrome"}));
  const logs=[];
  try{
    await fs.mkdir(dir,{recursive:true});
    for(const [url,name,expected] of testCases){
      const errors=[];
      const page=await browser.newPage({viewport:{width:821,height:462}});
      page.on("pageerror",err=>errors.push(err.message));
      await page.addInitScript(()=>window.rc352Fixture=true);
      await page.route("**/src/game.js",async request=>{
        const response=await request.fetch();
        await request.fulfill({response,body:instrument(await response.text())});
      });
      await page.goto(url+"?lang=en");
      await page.waitForFunction(()=>SurvivorDemo?.ready());
      await page.locator("#startBtn").click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      const trigger=mode=>page.evaluate(([name,mode])=>SurvivorQA.fixture(name,mode),[name,mode]);
      const legacy=await trigger("legacy");
      assert(!legacy.some(o=>o.trial));
      if(name==="d2-triage")assert(!legacy.some(o=>o.id==="repair"));
      await page.screenshot({path:path.join(dir,name+"-legacy.png")});
      const restricted=await trigger(name==="d2-triage"?"safe":name==="d3-bridge"?"full":"early");
      assert(!restricted.some(o=>o.trial));
      const valid=await trigger("show");
      const index=valid.findIndex(o=>o.trial&&o.id===expected);
      assert(index>=0,JSON.stringify({name,expected,valid}));
      if(name!=="d2-triage"){
        const visible=await page.locator("#upgradeList").evaluate(el=>({
          unknown:el.querySelectorAll(".rc3-unknown").length,
          discovered:[...el.querySelectorAll("[data-rc32-id]")].map(x=>x.dataset.rc32Id)}));
        assert(visible.unknown>=1&&visible.discovered.every(id=>!["eventhorizon","collapse","piercebeam"].includes(id)));
      }
      const before=await page.evaluate(()=>SurvivorQA.state().p.hp);
      const button=page.locator('#upgradeList [data-pick="'+index+'"]');
      const box=await button.boundingBox();
      assert(box&&box.x>=0&&box.y>=0&&box.y+box.height<=462&&box.x+box.width<=821);
      await page.screenshot({path:path.join(dir,name+"-candidate.png")});
      await button.click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
      const after=await page.evaluate(expected=>{
        const g=SurvivorQA.state();
        return {hp:g.p.hp,rank:g.active[expected]??g.passive[expected]??null};
      },expected);
      if(expected==="repair")assert(after.hp>before&&after.hp<=100);
      else assert.equal(after.rank,1);
      assert.deepEqual(errors,[]);
      logs.push({name,legacy,restricted,valid,before,after});
      await page.close();
    }
    await fs.writeFile(path.join(dir,"checks.json"),JSON.stringify({engine,version:browser.version(),fixture:true,logs},null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
