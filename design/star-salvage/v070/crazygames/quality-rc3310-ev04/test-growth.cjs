/* Stage only the loadouts and targets. The production engine fires, hits and grants rewards. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("@playwright/test");

const [url, output, evidence] = process.argv.slice(2);
const cases = [
  ...[1,2,3,4,5].map(rank=>({id:"lv"+rank,rank,cooler:0})),
  {id:"cooler3",rank:5,cooler:3},{id:"cooler5",rank:5,cooler:5},
  {id:"ev04",award:"meteorbarrage"},
  {id:"fusion",award:"blastwheel"},
  {id:"endless-control",award:"meteorbarrage",endless:true},
  {id:"endless",award:"meteorbarrage",endless:true,power:true},
];
const filming = new Set(["lv1","lv3","lv5","ev04","fusion","endless"]);
const seed = 601;
async function open(browser) {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  await page.addInitScript(seed => {
    const fill=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = array => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0]=seed;
        return array;
      }
      return fill(array);
    };
  }, seed);
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch(),source=await response.text();
    const body=source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
      .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.evHold) update(dt);')
      .replace("      start: reset,",`      start: reset,
      growthAward(id) {
        g.time=94;
        g.active={missile:activeMaximum()};g.passive={cooler:passiveMaximum()};
        if(id==="blastwheel") {
          g.active.blade=activeMaximum();g.passive.magnet=passiveMaximum();
          g.evolved={missile:"meteorbarrage",blade:"spiralsaw"};
        }
        const ordinary=availableUpgrades().some(row=>row.id===id);
        const boss=spawnEnemy("boss");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        const actualKill=boss.hp<=0&&g.bossRewards.pending.some(row=>row.id===boss.id);
        const opened=openBossReward();
        return {ordinary,actualKill,opened,kind:g.upgradeSource.kind,
          rank:{...g.active},support:{...g.passive},rewardId:g.upgradeSource.id};
      },
      growthGate() {
        g.time=900;
        return r5ReachGate();
      },
      growthPower() {
        g.level=23;
        g.active.cannon=activeMaximum();
        const options=availableUpgrades().filter(row=>row.kind==="r5Growth");
        const power=options.find(row=>row.id==="r5Power");
        if(!power||!isLegalUpgrade(power)) throw Error("Not legal");
        setMode("upgrade");
        g.presented=[power];
        renderUpgrades(true);
        return options;
      },
      growthStage({rank,cooler,award,endless}) {
        g.time=endless?1200:96;
        if(endless) {
          g.r5.nextSpecial=g.time+30;
          const past=showcaseCombat()?B.showcase.milestones:assaultCombat()?B.assault.milestones:B.progression.milestones;
          g.milestoneSeen=past.filter(row=>row.at<=g.time).map(row=>row.type+":"+row.at);
        }
        if(!award) {g.active={missile:rank};g.passive=cooler?{cooler}:{};}
        g.enemy=[];g.beams=[];g.shots=[];g.arcs=[];g.particles=[];g.rings=[];g.texts=[];g.bursts=[];
        g.enemyShots=[];g.hazards=[];g.pickups=[];g.spawnTime=1000;g.upgradeGrace=25;
        g.celebration=null;g.p.inv=0;g.p.vx=0;g.p.vy=0;
        g.attackClock={missile:.26,blade:.14,cannon:100};g.salvos=[];g.metrics.damage={};
        const orbit=bladeRadius();
        const formation=award==="blastwheel"?[[orbit,0],[0,orbit],[-orbit,0],[0,-orbit]]:
          [[181,-39],[222,2],[246,-81],[257,56],[-190,140],[312,119],[288,-151]];
        for(const [x,y] of formation){
          const target=spawnEnemy("skimmer");
          if(target) Object.assign(target,{x:g.p.x+x,y:g.p.y+y,hp:50000,maxhp:50000,speed:0,fire:999});
        }
        $("toast").classList.remove("visible");
        window.growthEvents={volleys:[],launches:[],blasts:[],hits:[]};
        updateHud(true);
        render();
        return {time:g.time,rule:g.rules,rank:{...g.active},support:{...g.passive},
          evolved:{...g.evolved},fused:{...g.fused},phase:g.r5.phase,upgrade:{...g.r5.upgrades}};
      },`)
      .replace("const count = evolved ? 4 : Math.max(1, Math.ceil(level - 1));",
        `const count = evolved ? 4 : Math.max(1, Math.ceil(level - 1));
          window.growthEvents?.volleys.push({time:g.time,count});`)
      .replace("    g.shots.push(shot);", `    g.shots.push(shot);
        if(kind==="missile") window.growthEvents?.launches.push({
          time:g.time,x,y,vx:shot.vx,vy:shot.vy,homing:!!shot.homing
        });`)
      .replace("    ring(x, y, radius, color, 0.32);", `    window.growthEvents?.blasts.push({time:g.time,x,y,radius,damage,source});
        ring(x, y, radius, color, 0.32);`)
      .replace("    enemy.hp -= damage;", `    if(["missile","meteorbarrage","blastwheel"].includes(source))
        window.growthEvents?.hits.push({time:g.time,actual,source,enemy:enemy.id});
        enemy.hp -= damage;`);
    assert(body!==source && body.includes("growthStage") && body.includes("growthEvents?.hits"));
    await route.fulfill({response,body});
  });
  await page.goto(url,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>SurvivorDemo.ready());
  await page.evaluate(()=>{window.evHold=true;});
  await page.locator("#startBtn").click();
  await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
  return page;
}
const rounded = n => Number(n.toFixed(4));
const distinct = array => [...new Set(array)];
const average = rows => rows.length?rounded(rows.reduce((sum,value)=>sum+value,0)/rows.length):null;
function summarize(events) {
  const {volleys,launches,blasts,hits}=events;
  const groups=volleys.map(({time},i)=>launches.filter(row=>row.time>=time && row.time<(volleys[i+1]?.time??Infinity)));
  const full=groups.slice(0,-1);
  assert(full.every((group,i)=>group.length===volleys[i].count));
  assert(blasts.length && hits.length);
  return {
    perVolley:distinct(volleys.map(x=>x.count))[0]??0,
    innerIntervals:distinct(full.flatMap(group=>group.slice(1).map((row,i)=>rounded(row.time-group[i].time)))),
    meanVolleyInterval:average(volleys.slice(1).map((row,i)=>row.time-volleys[i].time)),
    fired10s:launches.length, earliestLaunch:launches[0]?.time??null,
    blastRadii:distinct(blasts.map(row=>row.radius)), blastCount:blasts.length,
    homing:launches.length?distinct(launches.map(row=>row.homing))[0]:null,
    rawBlastDamage:distinct(blasts.map(row=>row.damage)),
    observedHitDamage:distinct(hits.map(row=>rounded(row.actual))).sort((a,b)=>a-b),
    accumulatedDamageInFixture:rounded(hits.reduce((total,row)=>total+row.actual,0)),
    sources:distinct(hits.map(row=>row.source)),
  };
}
async function run(browser, fixture) {
  const page = await open(browser);
  const errors = [];
  page.on("pageerror",error=>errors.push(error.message));
  try {
    let receipt=null, options=null;
    if(fixture.award){
      receipt=await page.evaluate(id=>SurvivorQA.growthAward(id),fixture.award);
      assert(receipt.actualKill && receipt.opened && !receipt.ordinary && receipt.kind==="boss");
      const index=await page.evaluate(id=>SurvivorDemo.state().presented.findIndex(row=>row.id===id),fixture.award);
      assert(index>=0,fixture.award);
      await page.locator(`#upgradeList [data-pick="${index}"]`).click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      assert(await page.evaluate(id=>SurvivorDemo.state().metrics.events.some(row=>row.id===id),fixture.award));
    }
    if(fixture.endless) {
      await page.evaluate(()=>SurvivorQA.growthGate());
      await page.locator("#r5Continue").click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      if(fixture.power){
        options=await page.evaluate(()=>SurvivorQA.growthPower());
        await page.locator("#upgradeList [data-pick='0']").click();
        await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      }
    }
    const context=await page.evaluate(fixture=>SurvivorQA.growthStage(fixture),fixture);
    if(fixture.endless) assert.equal(context.upgrade.r5Power||0,fixture.power?1:0);
    const film=filming.has(fixture.id);
    if(film){
      const dir=path.join(output,fixture.id);
      await fs.mkdir(dir,{recursive:true});
      await page.exposeFunction("growthFrame",(frame,data)=>fs.writeFile(
        path.join(dir,String(frame).padStart(4,"0")+".png"),Buffer.from(data,"base64")));
      await page.exposeFunction("growthViewport",()=>page.screenshot({path:path.join(output,fixture.id+"-viewport.png")}));
    }
    const events=await page.evaluate(async film=>{
      const canvas=document.querySelector("#game");
      for(let i=0;i<240;i++){
        SurvivorQA.step(1/24);
        if(film && i%2===0){
          SurvivorQA.runRender();
          await growthFrame(i/2,canvas.toDataURL("image/png").split(",")[1]);
        }
        if(film && i===46) await growthViewport();
      }
      return {...window.growthEvents, end:SurvivorDemo.state().time, mode:SurvivorDemo.state().mode};
    },film);
    assert.deepEqual(errors,[]);
    assert(Math.abs(events.end-context.time-10)<1e-6, JSON.stringify({context,mode:events.mode,time:events.end}));
    const results=summarize(events);
    if (fixture.id==="fusion") assert.deepEqual(results.sources,["blastwheel"]);
    else assert.deepEqual(results.blastRadii,[fixture.award?68:46]);
    return {id:fixture.id,seed,context,receipt,options,results,events};
  } finally {
    await page.close();
  }
}
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  const report={browser:browser.version(),observationSeconds:10,staged:true,
    method:"Production movement, launch, collision, reward selection and damage. Staged prerequisites, positions and stationary targets. Endless power samples a card from the legal pool through the UI and does not claim an unassisted RNG offer.", rows:[]};
  try {
    const pending = process.env.EV_GROWTH_ENDLESS_ONLY==="1" ? cases.filter(row=>row.endless) : cases;
    if(pending.length!==cases.length) report.rows=JSON.parse(await fs.readFile(evidence,"utf8")).rows.filter(row=>!row.id.startsWith("endless"));
    for(const fixture of pending){
      const row=await run(browser,fixture);
      console.log(fixture.id,row.results);
      report.rows.push(row);
      await fs.writeFile(evidence,JSON.stringify(report,null,2)+"\n");
    }
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
