/* Verify isolated rule changes in the real browser, without using fixtures as playthrough evidence. */
const {chromium,webkit}=require("@playwright/test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");

const [base,destination,engine="chrome"]=process.argv.slice(2);
const urls=base.split(",");
const weapons=["cannon","drone","arc","missile","blade","shield","prism","gravity","repairpod"];
const exposure=`
      stepAudit() {
        const legal={};
        for(const [weapon,support,id] of EVO) {
          SurvivorQA.startModel(4087);
          g.time=206;
          g.active[weapon]=5;g.passive[support]=5;
          SurvivorQA.reward(true);
          legal[id]=g.presented.some(o=>o.id===id&&isLegalUpgrade(o));
          if (!legal[id] || !SurvivorQA.pick(id) || g.evolved[weapon]!==id) throw Error(id);
        }
        for(const [a,b,id] of FUSION) {
          SurvivorQA.startModel(4087);
          g.time=481;g.active[a]=5;g.active[b]=5;
          const find=weapon=>EVO.find(e=>e[0]===weapon);
          for(const weapon of [a,b]) {
            const [base,support,evolved]=find(weapon);
            g.passive[support]=5;g.evolved[base]=evolved;
          }
          SurvivorQA.reward(true);
          legal[id]=g.presented.some(o=>o.id===id&&isLegalUpgrade(o));
          if(!legal[id] || !SurvivorQA.pick(id) || !g.fused[id])throw Error(id);
        }
        SurvivorQA.startModel(4087);
        g.time=1020;g.r5.phase="endless";g.r5.conditions.rule=r5RuleKey(g.rules,"endless");
        g.level=39;g.fused.ionbastion=true;
        const endless=r5GrowthOptions(g).map(o=>o.id);
        const normal={id:"cannon",kind:"active",level:2};
        const offered=rcGrowthOffer(availableUpgrades(),[normal,{id:"arc"}],[]);
        if(offered?.id!=="r5Tune-ionbastion")throw Error("Normal odd-level endless offer missing");
        g.time=950;
        if(rcGrowthOffer(availableUpgrades(),[normal,{id:"arc"}],[]))throw Error("Endless offer before its window");
        g.time=1020;
        if(!endless.includes("r5Tune-ionbastion") || !SurvivorQA.pick("r5Tune-ionbastion"))
          throw Error("Unreachable endless growth");
        if(rcGrowthOffer(availableUpgrades(),[normal,{id:"arc"}],[]))throw Error("Endless offer immediately repeated");
        const growth=[1,2,3].map(rank=>r5Amount(rank,.075));
        SurvivorQA.startModel(4087);
        const budget=Object.keys(RC353).includes(g.rules.rc353Trial) ? [22,49,54,88,101,150,160,192,260,296,345,355]
          .map(time=>{
            const before=stepBudget(stepStandard(),time);
            g.level=30;g.evolved.drone="hunterswarm";
            const after=stepBudget(stepStandard(),time);
            g.level=1;g.evolved={};
            if(before!==after)throw Error("Reactive enemy pressure");
            return [time,before];
          }) : [];
        return {legal,endless,growth,budget,trial:g.rules.rc353Trial,rule:g.r5.conditions.rule};
      },
      weaponAudit(id,rank) {
        SurvivorQA.startModel(4087);
        g.active={[id]:rank};g.time=76;g.spawnTime=999;
        if(id==="repairpod")g.p.hp=50;
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          const enemy=SurvivorQA.enemy("skimmer",Math.cos(a)*152,Math.sin(a)*152,1e6);
          g.enemy.find(e=>e.id===enemy).speed=0;
        }
        if(id==="shield") {
          SurvivorQA.step(.05);
          const shield=g.p.shield;
          SurvivorQA.forceDamage(40);
          return {shield,cooldown:g.p.shieldCooldown,blocks:g.metrics.shieldsBlocked};
        }
        const initial=g.p.hp;
        SurvivorQA.step(7);
        return {shots:Object.values(g.metrics.shots).reduce((a,b)=>a+b,0),
          dealt:Object.values(g.metrics.damage).reduce((a,b)=>a+b,0),repaired:g.p.hp-initial,
          radius:id==="blade" ? bladeRadius() : id==="gravity" ? g.wells[0]?.radius || null : null};
      },
`;

async function main(){
  const browser=await (engine==="webkit"?webkit.launch():chromium.launch({channel:"chrome"}));
  const results=[];
  try{
    await fs.mkdir(destination,{recursive:true});
    for (const [i,url] of urls.entries()){
      const arm="abc"[i];
      const page=await browser.newPage({viewport:{width:821,height:462}});
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      await page.addInitScript(()=>window.rc353Hold=true);
      await page.route("**/src/game.js",async route=>{
        const response=await route.fetch();
        const raw=await response.text();
        const anchor="      state: () => g,";
        assert.equal(raw.split(anchor).length,2);
        await route.fulfill({response,body:raw.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
          .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play"&&!window.rc353Hold) update(dt);')
          .replace(anchor,anchor+exposure)});
      });
      const target=url+"?lang=en";
      const wait=()=>page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
      await page.goto(target);await wait();
      await page.locator("#startBtn").click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      const original=await page.evaluate(()=>({trial:SurvivorQA.state().rules.rc353Trial,rule:SurvivorQA.state().r5.conditions.rule}));
      assert.equal(original.trial,arm);
      assert.match(original.rule,new RegExp("steps-"+arm));
      await page.reload();await wait();
      await page.locator("#continueBtn").click();
      await page.waitForFunction(()=>SurvivorQA.state()?.persisted&&!SurvivorDemo.saving());
      assert.equal(await page.evaluate(()=>SurvivorQA.state().r5.conditions.rule),original.rule);

      const capabilities={};
      for(const id of weapons){
        capabilities[id]={};
        for(const rank of [1,2,3,5]){
          capabilities[id][rank]=await page.evaluate(([id,rank])=>SurvivorQA.weaponAudit(id,rank),[id,rank]);
        }
        const values=capabilities[id];
        if(id==="shield")assert(values[5].cooldown<values[1].cooldown&&values[1].blocks===1);
        else if(id==="repairpod")assert(values[5].repaired>values[1].repaired);
        else assert(values[5].dealt>values[1].dealt,JSON.stringify({id,values}));
      }
      const stage=await page.evaluate(()=>SurvivorQA.stepAudit());
      assert.equal(Object.values(stage.legal).filter(Boolean).length,12);
      assert.equal(stage.trial,arm);
      assert(stage.growth[2]>stage.growth[1]&&stage.growth[1]>stage.growth[0]);
      assert.deepEqual(errors,[]);
      results.push({arm,original,capabilities,stage});
      await page.close();
    }
    await fs.writeFile(path.join(destination,"checks.json"),JSON.stringify({
      engine,version:browser.version(),normalStartReload:true,disclosure:"Weapon and legality probes are isolated QA fixtures.",
      results},null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
