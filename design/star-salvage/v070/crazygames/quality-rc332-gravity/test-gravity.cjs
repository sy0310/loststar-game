/* Probe actual W08 draw paths and gameplay from the served package. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("@playwright/test");

async function probe(browser, url, tag, motion, output) {
  const page = await browser.newPage({viewport:{width:1280,height:720},reducedMotion:motion});
  try {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(()=>{
      const fill=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=array=>{
        if(array instanceof Uint32Array&&array.length===1){array[0]=601;return array;}
        return fill(array);
      };
    });
    await page.route("**/src/game.js", async route => {
      const response = await route.fetch();
      const original = await response.text();
      const body = original
        .replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.gravityHold) update(dt);')
        .replace("      start: reset,",`      start: reset,
        prepareField() {
          g.time=94;g.active={gravity:1,arc:2,shield:1};g.passive={};g.evolved={};g.fused={};
          g.enemy=[];g.shots=[];g.arcs=[];g.wells=[];g.bursts=[];g.rings=[];g.enemyShots=[];
          g.spawnTime=1000;g.p.shield=0;g.p.shieldCooldown=0;g.launchWeapon="cannon";
          g.attackClock={gravity:.001,arc:.075};
          for (const [x,y] of [[123,13],[147,-34],[178,57],[210,13],[219,14],[175,87]]) {
            const enemy=spawnEnemy("skimmer");
            if(enemy) Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,hp:1000,maxhp:1000,speed:0,fire:999});
          }
          $("toast").classList.remove("visible");
        },
        fieldState() {
          return {
            wells:g.wells.map(({x,y,radius,clock,t})=>({x,y,radius,clock,t})),
            shield:g.p.shield,damage:{...g.metrics.damage},
            targets:g.enemy.map(enemy=>[enemy.x,enemy.y,enemy.hp]),
            coilArcs:g.arcs.filter(arc=>window.SurvivorRC321.hasArc(arc)).length,
            hiddenRelease:g.arcs.filter(arc=>window.SurvivorRC329.isReleaseArc(arc)).length,
          };
        },
        paintField() { updateHud(true);render(); },`);
      assert(body!==original&&body.includes("prepareField"));
      await route.fulfill({response,body});
    });
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    await page.evaluate(()=>window.gravityHold=true);
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
    if(motion==="no-preference") await page.exposeFunction("fieldCofireScreenshot",
      ()=>page.screenshot({path:path.join(output,tag+"-cofire.png")}).then(()=>{}));
    const result = await page.evaluate(async captureOverlap => {
      const qa=SurvivorQA, engine=SurvivorRC328, art=SurvivorArt;
      const paint=engine.baseGravityFields, sprite=art.draw;
      const frames=[];
      let inspected=null;
      art.draw=function(ctx,id,x,y,opts) {
        if(inspected&&id==="rc328_gravity") inspected.anchor.push([x,y,opts]);
        return sprite.call(this,ctx,id,x,y,opts);
      };
      engine.baseGravityFields=(ctx,game,project)=>{
        if(!inspected) return paint(ctx,game,project);
        const names=["arc","quadraticCurveTo"];
        for(const method of names) {
          const native=ctx[method];
          ctx[method]=function(...params) {
            inspected[method].push(params);
            return native.apply(this,params);
          };
        }
        try { return paint(ctx,game,project); }
        finally { for(const name of names) delete ctx[name]; }
      };
      qa.prepareField();
      for(let i=0;i<49;i++) {
        qa.step(1/120);
        inspected={arc:[],quadraticCurveTo:[],anchor:[]};
        qa.paintField();
        frames.push({state:qa.fieldState(),draw:inspected});
        inspected=null;
        if(captureOverlap&&i===17) await window.fieldCofireScreenshot();
      }
      engine.baseGravityFields=paint;
      art.draw=sprite;
      return frames;
    },motion==="no-preference");
    assert.deepEqual(errors,[]);
    return result;
  } finally {await page.close();}
}

async function main() {
  const [old,candidate,output]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const report={};
    for(const motion of ["no-preference","reduce"]) {
      const base=await probe(browser,old,"old",motion,output);
      const next=await probe(browser,candidate,"a",motion,output);
      assert.deepEqual(next.map(frame=>frame.state),base.map(frame=>frame.state));
      assert.deepEqual(next.map(frame=>frame.draw.anchor),base.map(frame=>frame.draw.anchor));
      const overlap=next[17].state;
      assert(overlap.shield>0&&overlap.coilArcs>0&&overlap.hiddenRelease>0);
      const samples=next.filter(({state})=>state.wells.length);
      assert(samples.length>30);
      const fronts=samples.map(({state,draw})=>{
        const {radius,clock}=state.wells[0];
        assert.equal(draw.arc.length,8);
        assert(draw.arc.every(params=>params[2]===radius-1));
        assert.equal(draw.quadraticCurveTo.length,12);
        return {clock,actualRadius:radius,boundary:draw.arc[0][2],
          pressureFront:draw.quadraticCurveTo[0][2]};
      });
      const contraction=fronts.findIndex(({clock},i)=>i>0&&clock>fronts[i-1].clock+.15);
      assert(contraction>20);
      const first=fronts[0].pressureFront, inner=fronts[contraction-1].pressureFront;
      if(motion==="reduce") assert(fronts.every(row=>row.pressureFront===first));
      else {
        assert(first-inner>40);
        assert(fronts.slice(1,contraction).every((row,i)=>row.pressureFront<=fronts[i].pressureFront));
      }
      report[motion]={identicalSimulationFrames:next.length,identicalAnchorDraws:true,
        simultaneousShieldAndCoil:{shield:overlap.shield,coilArcs:overlap.coilArcs},
        finalDamage:next.at(-1).state.damage,first,inner,fronts};
    }
    await fs.writeFile(path.join(output,"gravity-draw.json"),JSON.stringify(report,null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
