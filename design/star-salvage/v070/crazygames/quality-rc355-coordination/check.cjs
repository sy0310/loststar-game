/* Verify the installed build through normal browser entry and isolated combat fixtures. */
const {chromium,webkit}=require("@playwright/test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const [url,destination,engine="chrome"]=process.argv.slice(2);

const fixtures=`
      coordinationAudit(time, candidate, endless=false) {
        SurvivorQA.startModel(18251);
        if(!candidate)delete g.rules.rc355Tune;
        if(endless)g.r5.phase="endless";
        g.time=time;
        const budget=stepBudget(stepStandard(), time);
        const interval=waveIntervalScale(time);
        const clearance=stepStandard() ? contactClearance(stepStandard(),time) : 0;
        g.level=42;g.evolved={cannon:"piercebeam"};g.fused={thunderhive:1};
        const budgetUpgraded=stepBudget(stepStandard(),time);
        return {time,budget,interval,clearance,budgetUpgraded};
      },
      coordinationContact(time,candidate,shield=false) {
        SurvivorQA.startModel(18251);
        if(!candidate)delete g.rules.rc355Tune;
        g.time=time;g.spawnTime=2000;
        g.milestoneSeen=B.showcase.milestones.map(m=>m.type+":"+m.at);
        if(shield){g.active.shield=1;g.p.shield=1;}
        const id=SurvivorQA.enemy("skimmer",23,0,1000);
        const enemy=g.enemy.find(e=>e.id===id);
        enemy.speed=0;
        SurvivorQA.step(1/60);
        return {hp:g.p.hp,inv:g.p.inv,x:g.p.x,enemyX:enemy.x,recovery:enemy.recovery||0,
          blocks:g.metrics.shieldsBlocked};
      },
      coordinationCards(candidate, mode) {
        SurvivorQA.startModel(704);
        if(!candidate)delete g.rules.rc355Tune;
        g.persisted=false;
        g.time=109;g.p.hp=61;g.level=11;g.active={cannon:3};g.passive={lens:1};
        if(mode==="cache")g.upgradeSource={kind:"boss",id:100,advancedRoll:false,
          loot:[{id:"cannon",kind:"active",from:3,level:4}]};
        setMode("upgrade");
        renderUpgrades();
        if(!g.presented.every(isLegalUpgrade))throw Error("Unselectable card");
        return g.presented.map(card=>card.id);
      },
      coordinationSupply() {
        SurvivorQA.startModel(704);
        g.time=194;g.active={cannon:4,drone:5};g.evolved={drone:"hunterswarm"};
        g.passive={lens:3,cooler:5};
        const ordinary=availableUpgrades().filter(o=>["active","passive"].includes(o.kind));
        const picks=["cannon","armor","blade"].map(id=>ordinary.find(o=>o.id===id));
        stepSupply(ordinary,picks,[],stepStandard());
        return {id:picks[2].id, level:picks[2].level, legal:picks.every(isLegalUpgrade)};
      },
      coordinationFusions(candidate) {
        const result={};
        for(const [a,b,id] of FUSION){
          SurvivorQA.startModel(317);
          if(!candidate)delete g.rules.rc355Tune;
          g.time=600;g.active[a]=5;g.active[b]=5;
          for(const weapon of [a,b]){
            const [,support,evo]=EVO.find(row=>row[0]===weapon);
            g.passive[support]=5;g.evolved[weapon]=evo;
          }
          SurvivorQA.reward(true);
          result[id]=g.presented.some(card=>card.id===id&&isLegalUpgrade(card))&&SurvivorQA.pick(id);
        }
        return result;
      },
`;

function instrument(raw) {
  const anchor="      state: () => g,";
  assert.equal(raw.split(anchor).length,2);
  return raw.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
    .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.rc355Hold) update(dt);')
    .replace(anchor,anchor+fixtures);
}

async function pageFor(browser,width,height){
  const page=await browser.newPage({viewport:{width,height}});
  await page.addInitScript(()=>window.rc355Hold=true);
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:instrument(await response.text())});
  });
  return page;
}

async function main(){
  const browser=await (engine==="webkit"?webkit.launch():chromium.launch({channel:"chrome"}));
  await fs.mkdir(destination,{recursive:true});
  try{
    const tests=[];
    for(const [width,height] of [[1280,720],[821,462],[390,844]]){
      const page=await pageFor(browser,width,height);
      const errors=[];page.on("pageerror",error=>errors.push(error.message));
      await page.goto(url+"?lang=en");
      const ready=()=>page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
      await ready();
      await page.locator("#startBtn").click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      assert.equal(await page.evaluate(()=>SurvivorQA.state().rules.rc355Tune),1);
      await page.reload();await ready();
      await page.locator("#continueBtn").click();
      await page.waitForFunction(()=>SurvivorQA.state()?.persisted&&!SurvivorDemo.saving());
      assert.match(await page.evaluate(()=>SurvivorQA.state().r5.conditions.rule),/^r5\.3\.5-c-plus/);

      const menus=await page.evaluate(()=>[SurvivorQA.coordinationCards(false,"cache"),
        SurvivorQA.coordinationCards(true,"cache")]);
      assert.deepEqual(menus,[["eliteCache"],["eliteCache","repair"]]);
      const tip=page.locator(".rc355-tip").getByText("Trade this pick for hull repair");
      await tip.scrollIntoViewIfNeeded();
      assert(await tip.evaluate(node=>{
        const r=node.getBoundingClientRect();
        return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight &&
          node.closest("button").contains(document.elementFromPoint(r.left+2,r.top+2));
      }));
      if(width===821)await page.screenshot({path:path.join(destination,"elite-repair.png")});
      await page.locator('[data-pick="1"]').click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
      const applied=await page.evaluate(()=>({hp:SurvivorQA.state().p.hp,cannon:SurvivorQA.state().active.cannon}));
      assert(applied.hp>61&&applied.cannon===3);
      const ordinary=await page.evaluate(()=>SurvivorQA.coordinationCards(true,"ordinary"));
      const hidden=await page.locator("#upgradeList").evaluate(node=>({
        masked:node.querySelectorAll(".rc3-unknown").length,
        ids:[...node.querySelectorAll("[data-rc32-id]")].map(icon=>icon.dataset.rc32Id),
      }));
      assert(hidden.masked>0);
      assert(!hidden.ids.some(id=>["piercebeam","ionbastion","thunderhive","eventhorizon","kaleidoscope"].includes(id)));
      const supply=await page.evaluate(()=>SurvivorQA.coordinationSupply());
      assert.deepEqual(supply,{id:"lens",level:4,legal:true});
      const fusions=await page.evaluate(()=>[SurvivorQA.coordinationFusions(false),SurvivorQA.coordinationFusions(true)]);
      assert.deepEqual(fusions[0],fusions[1]);
      assert.equal(Object.values(fusions[1]).filter(Boolean).length,4);

      const phases=await page.evaluate(()=>[179.99,180,196,200,216,241,259,296,312,421,440,559,561,606,622,660,718,734,850,1050]
        .map(time=>({c:SurvivorQA.coordinationAudit(time,false,time>900),
          plus:SurvivorQA.coordinationAudit(time,true,time>900)})));
      const at=time=>phases.find(row=>row.c.time===time);
      for(const {plus,c} of phases){
        assert.equal(plus.budget,plus.budgetUpgraded);
        assert.equal(c.budget,c.budgetUpgraded);
      }
      assert.equal(at(179.99).c.interval,1.18);assert.equal(at(180).c.interval,1);
      assert(Math.abs(at(179.99).plus.interval-at(180).plus.interval)<.001);
      assert(at(241).plus.interval>at(241).c.interval&&at(421).plus.interval>at(421).c.interval);
      for(const t of [200,296,606,718])assert(at(t).plus.budget<at(t).c.budget);
      for(const t of [216,312,622,734,850,1050])assert.equal(at(t).plus.budget,at(t).c.budget);
      assert.deepEqual(at(1050).plus,at(1050).c);
      const contacts=await page.evaluate(()=>[70,180,559,561,620,661].map(time=>({time,
        c:SurvivorQA.coordinationContact(time,false),plus:SurvivorQA.coordinationContact(time,true)})));
      for(const {c,plus} of contacts){
        assert.equal(plus.hp,c.hp);assert.equal(plus.inv,c.inv);assert.equal(plus.x,c.x);
      }
      const hit=time=>contacts.find(row=>row.time===time);
      assert(hit(70).plus.enemyX>hit(70).c.enemyX&&hit(70).plus.recovery>0);
      assert.deepEqual(hit(180).plus,hit(180).c);
      assert(hit(561).plus.enemyX>hit(561).c.enemyX);
      assert(Math.abs(hit(559).plus.enemyX-hit(561).plus.enemyX)<1);
      assert.deepEqual(hit(661).plus,hit(661).c);
      const shield=await page.evaluate(()=>[SurvivorQA.coordinationContact(70,false,true),SurvivorQA.coordinationContact(70,true,true)]);
      assert.deepEqual(shield[0],shield[1]);assert.equal(shield[1].blocks,1);
      assert.deepEqual(errors,[]);
      tests.push({width,height,menus,applied,ordinary,hidden,supply,fusions:fusions[1],phases,contacts,shield:shield[1]});
      await page.close();
    }
    const existing=await pageFor(browser,907,510);
    const landing=new URL(url);
    const nav=address=>address.origin===landing.origin&&address.pathname===landing.pathname;
    await existing.route(nav,async route=>{
      const response=await route.fetch();
      const body=await response.text();
      assert(body.includes(',"rc355Tune":1'));
      await route.fulfill({response,body:body.replace(',"rc355Tune":1',"")});
    });
    await existing.goto(url+"?lang=en");
    await existing.waitForFunction(()=>SurvivorDemo?.ready());
    await existing.locator("#startBtn").click();
    await existing.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    await existing.unroute(nav);
    await existing.reload();
    await existing.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    await existing.locator("#continueBtn").click();
    await existing.waitForFunction(()=>SurvivorQA.state()?.persisted&&!SurvivorDemo.saving());
    assert.equal(await existing.evaluate(()=>SurvivorQA.state().rules.rc355Tune),undefined);
    assert.match(await existing.evaluate(()=>SurvivorQA.state().r5.conditions.rule),/^r5\.3-steps-c/);
    await fs.writeFile(path.join(destination,"checks.json"),
      JSON.stringify({engine,version:browser.version(),existingCResumed:true,candidateResumed:true,fixtures:true,tests},null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
