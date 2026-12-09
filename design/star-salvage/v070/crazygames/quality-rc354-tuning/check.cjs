/* Verify normal saves and the opening-only brakes and choices in the fixed browser package. */
const {chromium,webkit}=require("@playwright/test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const [url,destination,engine="chrome"]=process.argv.slice(2);

const fixtures=`
      rc354AuditTime(time,plus) {
        SurvivorQA.startModel(18251);
        if(!plus)delete g.rules.rc354Tune;
        g.time=time;g.spawnTime=2000;
        g.milestoneSeen=B.showcase.milestones.map(m=>m.type+":"+m.at);
        const formationBefore=stepBudget(stepStandard(),time);
        g.level=30;g.evolved={cannon:"piercebeam"};
        const formationAfter=stepBudget(stepStandard(),time);
        g.level=10;g.evolved={};g.active={shield:1};g.p.shield=0;g.p.shieldCooldown=60;
        const id=SurvivorQA.enemy("skimmer",23,0,1000);
        const enemy=g.enemy.find(e=>e.id===id);
        enemy.speed=0;
        SurvivorQA.step(1/60);
        return {hp:g.p.hp,inv:g.p.inv,x:g.p.x,enemyX:enemy.x,recovery:enemy.recovery || 0,
          formationBefore,formationAfter};
      },
      rc354AuditCards(mode) {
        SurvivorQA.startModel(704);
        if(mode==="prior")delete g.rules.rc354Tune;
        g.persisted=false;g.time=118;g.p.hp=61;
        g.level=11;g.active={cannon:3};g.passive={lens:1};
        g.upgradeSource={kind:"boss",id:100,advancedRoll:false,
          loot:[{id:"cannon",kind:"active",from:3,level:4}]};
        if(mode==="layout") {
          g.upgradeSource=null;
          g.p.hp=70;
        }
        if(mode==="later")g.time=190;
        setMode("upgrade");
        renderUpgrades();
        if(!g.presented.every(isLegalUpgrade))throw Error("Unselectable card");
        return g.presented.map(card=>card.id);
      },
      rc354AuditFusion(plus) {
        const result={};
        for(const [a,b,id] of FUSION){
          SurvivorQA.startModel(317);
          if(!plus)delete g.rules.rc354Tune;
          g.time=600;g.active[a]=5;g.active[b]=5;
          for(const weapon of [a,b]) {
            const [ ,support,evo]=EVO.find(row=>row[0]===weapon);
            g.passive[support]=5;g.evolved[weapon]=evo;
          }
          SurvivorQA.reward(true);
          result[id]=g.presented.some(card=>card.id===id&&isLegalUpgrade(card))&&SurvivorQA.pick(id);
        }
        return result;
      },
`;

function instrument(raw){
  const anchor="      state: () => g,";
  assert.equal(raw.split(anchor).length,2);
  return raw.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
    .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play"&&!window.rc354Hold) update(dt);')
    .replace(anchor,anchor+fixtures);
}

async function browserPage(browser,width,height){
  const page=await browser.newPage({viewport:{width,height}});
  await page.addInitScript(()=>window.rc354Hold=true);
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
      const page=await browserPage(browser,width,height);
      const errors=[];page.on("pageerror",e=>errors.push(e.message));
      const go=()=>page.goto(url+"?lang=en");
      const ready=()=>page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
      await go();await ready();
      await page.locator("#startBtn").click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      assert.equal(await page.evaluate(()=>SurvivorQA.state().rules.rc354Tune),1);
      await page.reload();await ready();
      await page.locator("#continueBtn").click();
      await page.waitForFunction(()=>SurvivorQA.state()?.persisted&&!SurvivorDemo.saving());
      assert.match(await page.evaluate(()=>SurvivorQA.state().r5.conditions.rule),/^r5\.3\.4-b-plus/);

      const audits=await page.evaluate(()=>[75,170,180,320,655,850].map(time=>({time,
        plus:SurvivorQA.rc354AuditTime(time,true),b:SurvivorQA.rc354AuditTime(time,false)})));
      for(const a of audits){
        assert.equal(a.plus.formationBefore,a.plus.formationAfter);
        assert.equal(a.plus.formationBefore,a.b.formationBefore);
        if(a.time>=180)assert.deepEqual(a.plus,a.b);
        else{
          assert(a.plus.hp>a.b.hp&&a.plus.enemyX>a.b.enemyX);
          assert.equal(a.plus.x,a.b.x);assert.equal(a.plus.inv,a.b.inv);
        }
      }
      const fusion=await page.evaluate(()=>[SurvivorQA.rc354AuditFusion(true),SurvivorQA.rc354AuditFusion(false)]);
      assert.deepEqual(fusion[0],fusion[1]);
      assert.equal(Object.values(fusion[0]).filter(Boolean).length,4);

      const menu=mode=>page.evaluate(mode=>SurvivorQA.rc354AuditCards(mode),mode);
      const old=await menu("prior");
      assert.deepEqual(old,["eliteCache"]);
      if(width===821)await page.screenshot({path:path.join(destination,"elite-b.png")});
      const early=await menu("early");
      assert.deepEqual(early,["eliteCache","repair"]);
      const tip=page.locator(".rc354-tip").getByText("Trade this upgrade for repairs");
      assert(await tip.isVisible());
      await tip.scrollIntoViewIfNeeded();
      assert(await tip.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight &&
          el.closest("button").contains(document.elementFromPoint(r.left+2,r.top+2));
      }));
      if(width===821)await page.screenshot({path:path.join(destination,"elite-plus.png")});
      await page.locator('[data-pick="1"]').click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
      const applied=await page.evaluate(()=>({hp:SurvivorQA.state().p.hp,cannon:SurvivorQA.state().active.cannon}));
      assert(applied.hp>61&&applied.cannon===3);
      const late=await menu("later");
      assert.deepEqual(late,["eliteCache","repair"]);
      assert.equal(await page.locator(".rc354-tip").count(),0);
      const ordinary=await menu("layout");
      const hidden=await page.locator("#upgradeList").evaluate(el=>({
        masked:el.querySelectorAll(".rc3-unknown").length,ids:[...el.querySelectorAll("[data-rc32-id]")].map(i=>i.dataset.rc32Id)}));
      assert(hidden.masked>0);
      assert(!hidden.ids.some(id=>["piercebeam","ionbastion","thunderhive","eventhorizon","kaleidoscope"].includes(id)));
      if(width===821)await page.screenshot({path:path.join(destination,"early-plus.png")});
      assert.deepEqual(errors,[]);
      tests.push({width,height,audits,fusion:fusion[0],old,early,late,applied,ordinary,hidden});
      await page.close();
    }
    const existing=await browserPage(browser,907,510);
    const landing=new URL(url);
    const nav=address=>address.origin===landing.origin&&address.pathname===landing.pathname;
    await existing.route(nav,async route=>{
      const response=await route.fetch();
      const body=await response.text();
      assert(body.includes(',"rc354Tune":1'));
      await route.fulfill({response,body:body.replace(',"rc354Tune":1',"")});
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
    assert.equal(await existing.evaluate(()=>SurvivorQA.state().rules.rc354Tune),undefined);
    assert.match(await existing.evaluate(()=>SurvivorQA.state().r5.conditions.rule),/^r5\.3-steps-b/);
    await fs.writeFile(path.join(destination,"checks.json"),JSON.stringify({engine,version:browser.version(),
      existingBResumed:true,candidateResumed:true,fixtures:true,tests},null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
