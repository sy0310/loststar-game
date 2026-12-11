/* Record emitter yaw and actual engine hits in an isolated, playable browser run. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const {chromium} = require("@playwright/test");

const frameCount = 264;
const frameTime = 1 / 24;
const fixtures = `      evHoldAward() {
        g.time=94;g.active={arc:activeMaximum()};g.passive={capacitor:passiveMaximum()};
        const boss=spawnEnemy("boss");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        return boss.hp<=0&&openBossReward()&&availableUpgrades().some(card=>card.id==="chainstorm");
      },
      evHoldStage() {
        g.time=96;g.enemy=[];g.shots=[];g.beams=[];g.arcs=[];g.particles=[];g.rings=[];g.texts=[];
        g.bursts=[];g.enemyShots=[];g.hazards=[];g.pickups=[];g.spawnTime=1000;g.upgradeGrace=25;
        g.celebration=null;g.p.inv=0;g.attackClock={arc:.35};g.metrics.shots={};g.metrics.damage={};
        $("toast").classList.remove("visible");updateHud(true);
      },
      evHoldTargets(side) {
        g.enemy=[];
        if(!side) return;
        for(const [x,y] of [[132,31],[206,-20],[278,33],[342,-41],[404,40]]) {
          const enemy=spawnEnemy("skimmer");
          Object.assign(enemy,{x:g.p.x+x*side,y:g.p.y+y*side,hp:9800,maxhp:9800,speed:0,fire:999});
        }
      },
      evHoldSample() {
        return {time:g.time,seed,visualSeed:g.visualSeed,clock:g.attackClock.arc,damage:g.metrics.damage.chainstorm||0,
          player:[g.p.x,g.p.y,g.facing,g.p.hp],arcs:g.arcs.map(arc=>[arc.x1,arc.y1,arc.x2,arc.y2,arc.t]),
          targets:g.enemy.map(enemy=>[enemy.id,enemy.x,enemy.y,enemy.hp,enemy.disabled])};
      },
`;

async function capture(browser,url,tag,output,reduced,film) {
  const page=await browser.newPage({
    viewport:{width:1280,height:720},deviceScaleFactor:1,reducedMotion:reduced?"reduce":"no-preference",
  });
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400 && new URL(response.url()).origin===new URL(url).origin) errors.push(response.url());
  });
  try {
    await page.addInitScript(()=>{
      const fill=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=array=>{
        if(array instanceof Uint32Array&&array.length===1){array[0]=601;return array;}
        return fill(array);
      };
      window.evHold=true;
      window.evFirst=[];
    });
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch(),source=await response.text();
      const body=source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.evHold) update(dt);')
        .replace("      start: reset,","      start: reset,\n"+fixtures)
        .replace('      const stunScale =',`      if (sourceKind === "chainstorm" && index === 0)
        window.evFirst.push({time:g.time,id:target.id,x:origin.x,y:origin.y,toX:target.x,toY:target.y,facing:g.facing});
      const stunScale =`);
      assert(body.includes("window.evFirst.push") && body.includes("!window.evHold"));
      await route.fulfill({response,body});
    });
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    await page.locator("#startBtn").click();
    assert.equal(await page.evaluate(()=>SurvivorQA.evHoldAward()),true);
    const index=await page.evaluate(()=>SurvivorDemo.state().presented.findIndex(card=>card.id==="chainstorm"));
    assert(index>=0);
    await page.locator(`#upgradeList [data-pick="${index}"]`).click();
    await page.waitForFunction(()=>SurvivorDemo.state().mode==="play"&&!SurvivorDemo.saving());
    if(film) {
      const directory=path.join(output,tag);
      await fs.mkdir(directory,{recursive:true});
      await page.exposeFunction("evHoldImage",frame=>page.screenshot({
        path:path.join(directory,String(frame).padStart(4,"0")+".png"),
      }).then(()=>{}));
    }
    const rows=await page.evaluate(async ({frameCount,frameTime,film})=>{
      const qa=SurvivorQA, art=SurvivorArt, draw=art.draw;
      const rows=[];
      let frameDraws;
      art.draw=function(ctx,id,x,y,options){
        if(frameDraws && (id==="ev03_emitter"||id==="ev03_saddle")) frameDraws[id]=[x,y,options.angle,options.frame??0];
        return draw.call(this,ctx,id,x,y,options);
      };
      try {
        qa.evHoldStage();
        const game=qa.state();
        for(let frame=0;frame<frameCount;frame++){
          if(frame===0) qa.evHoldTargets(-1);
          if(frame===63) qa.evHoldTargets(0);
          if(frame===133) qa.evHoldTargets(1);
          const key=frame>=74 && frame<91?"arrowright":
            frame>=96&&frame<109?"arrowdown":
            frame>=211&&frame<227?"arrowleft":null;
          game.keys=key?{[key]:true}:{};
          window.evFirst=[];
          qa.step(frameTime);
          frameDraws={};
          qa.runRender();
          rows.push({state:qa.evHoldSample(),firing:window.evFirst,draw:frameDraws});
          frameDraws=null;
          if(film) await evHoldImage(frame);
        }
      } finally {art.draw=draw;}
      return rows;
    },{frameCount,frameTime,film});
    assert.deepEqual(errors,[]);
    return rows;
  } finally {await page.close();}
}

const wrap = angle => Math.atan2(Math.sin(angle),Math.cos(angle));
const bearing = row => row.draw.ev03_emitter[2]-Math.PI/2;
const distance = (a,b) => Math.abs(wrap(a-b));

function analyze(old,next,reduced) {
  const rules=rows=>rows.map(({state,firing})=>({state,firing}));
  assert.deepEqual(rules(next),rules(old));
  assert(Math.abs(next.at(-1).state.time-107)<1e-6,"Timeline must reach all 264 frames");
  const attacks=next.flatMap(({firing},frame)=>firing.map(event=>({...event,frame})));
  const prior=attacks.filter(event=>event.frame<63), later=attacks.filter(event=>event.frame>133);
  assert(prior.length>=3&&later.length>=3);
  assert(prior.every(event=>event.id===prior[0].id));
  assert(later.every(event=>event.id===later[0].id));
  assert.notEqual(prior[0].id,later[0].id);
  assert(next.slice(63,133).every(row=>!row.state.targets.length&&!row.firing.length));
  const sweep=(rows,start,end)=>Math.max(...rows.slice(start,end).map(row=>distance(bearing(row),bearing(rows[start]))));
  const idle=sweep(next,63,133);
  const oldIdle=sweep(old,63,133);
  const first=prior[0].frame, change=later[0].frame;
  assert(sweep(next,first+1,change)<1e-8);
  assert(sweep(next,change+6,next.length)<1e-8);
  assert(idle<1e-8&&oldIdle>.8);
  assert(distance(next[63].state.player[2],next[112].state.player[2])>.8);
  const from=bearing(next[change-1]), to=bearing(next[change+6]);
  const goal=wrap(to-from);
  const progression=next.slice(change-1,change+7).map(row=>wrap(bearing(row)-from)*Math.sign(goal));
  assert(progression.every((step,i)=>i===0||step>=progression[i-1]-1e-8));
  assert(progression.every(step=>step>=-1e-8&&step<=Math.abs(goal)+1e-8));
  const steps=progression.filter((step,i)=>i>0&&step>progression[i-1]+1e-8);
  assert(reduced?steps.length===1:steps.length>=3);
  const verified=next.slice(63,133).some((row,i)=>i>0&&
    (row.draw.ev03_saddle[0]!==next[63+i-1].draw.ev03_saddle[0]||
     row.draw.ev03_saddle[1]!==next[63+i-1].draw.ev03_saddle[1]));
  assert(verified,"Saddle has to stay attached during movement");
  const event=later[0];
  const cos=Math.cos(event.facing),sin=Math.sin(event.facing);
  const x=event.x-18.5*cos-4*sin,y=event.y-18.5*sin+4*cos;
  assert(distance(to,Math.atan2(event.toY-y,event.toX-x))<1e-8);
  assert(next[change].state.arcs.length===4,"Target change must fire in the original substep");
  return {reduced,frames:next.length,first,change,settlesBy:change+6,
    sameTargetVolleysBefore:prior.length,sameTargetVolleysAfter:later.length,
    oldIdleSweepDegrees:oldIdle*180/Math.PI,idleSweepDegrees:idle*180/Math.PI,
    transitionDegrees:Math.abs(goal)*180/Math.PI,transitionSteps:steps.length,
    damage:next.at(-1).state.damage,vanillaRulesMatch:true,firstShots:attacks};
}

async function main() {
  const [old,revision,output,job="film"]=process.argv.slice(2);
  const reduced=job==="reduced", film=job==="film";
  const browser=await chromium.launch({channel:"chrome"});
  try {
    await fs.mkdir(output,{recursive:true});
    const results=await Promise.allSettled([
      capture(browser,old,"old",output,reduced,film),capture(browser,revision,"revision",output,reduced,film),
    ]);
    for(const result of results) if(result.status==="rejected") throw result.reason;
    const [before,after]=results.map(result=>result.value);
    const summary=analyze(before,after,reduced);
    await fs.writeFile(path.join(output,"hold-"+job+".json"),JSON.stringify({browser:browser.version(),...summary},null,2)+"\n");
    if(film) {
      for(const [tag,rows] of [["old",before],["revision",after]]) {
        const states=rows.map(({state,firing,draw})=>({time:state.time,player:state.player,firing,draw}));
        await fs.writeFile(path.join(output,tag+"-angles.json"),JSON.stringify(states)+"\n");
      }
    }
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
