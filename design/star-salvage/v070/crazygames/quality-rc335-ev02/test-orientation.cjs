/* Capture original engine updates with deterministic QA inputs and the real renderer. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const {chromium} = require("@playwright/test");

const frames = 264;
const timestep = 1/24;
const up = Math.PI/2;
const fixtures = `      evAuthorize() {
        g.time=94;
        g.active={drone:activeMaximum()};g.passive={lock:passiveMaximum()};
        const boss=spawnEnemy("boss");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        return boss.hp<=0 && openBossReward() && availableUpgrades().some(row=>row.id==="hunterswarm");
      },
      evClear() {
        g.time=96;g.enemy=[];g.shots=[];g.beams=[];g.arcs=[];g.particles=[];g.rings=[];g.texts=[];
        g.bursts=[];g.enemyShots=[];g.hazards=[];g.pickups=[];g.spawnTime=1000;g.upgradeGrace=25;
        g.celebration=null;g.p.inv=0;g.attackClock={drone:.34};g.metrics.shots={};g.metrics.damage={};
        $("toast").classList.remove("visible");updateHud(true);
      },
      evApproach(count, offset) {
        for(let index=0;index<count;index++){
          const theta=index*Math.PI*2/count+offset, radius=176+(index%4)*27;
          const foe=spawnEnemy("skimmer");
          if(!foe) break;
          Object.assign(foe,{x:g.p.x+Math.cos(theta)*radius,y:g.p.y+Math.sin(theta)*radius,
            hp:9800,maxhp:9800,speed:17+(index%4)*4,fire:999});
        }
      },
      evRemoveTargets() {
        const wanted=new Set(g.shots.filter(shot=>shot.kind==="drone").map(shot=>shot.targetId));
        for(const enemy of g.enemy) if(wanted.has(enemy.id)) hurtEnemy(enemy,enemy.hp*40,false,"hazard");
      },
      evSample() {
        return {time:g.time,seed,visualSeed:g.visualSeed,attack:g.attackClock.drone,
          player:[g.p.x,g.p.y,g.facing,g.p.hp],
          nodes:droneNodes().map(node=>[node.x,node.y,toScreen(node.x,node.y)]),
          metrics:{fired:g.metrics.shots.drone||0,damage:g.metrics.damage.drone||0},
          shots:g.shots.map(shot=>[shot.x,shot.y,shot.vx,shot.vy,shot.targetId,shot.t]),
          enemies:g.enemy.map(enemy=>[enemy.id,enemy.x,enemy.y,enemy.hp])};
      },
`;

async function capture(browser, url, label, output, still) {
  const page = await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,
    reducedMotion: still ? "reduce" : "no-preference"});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    if(response.status()>=400 && new URL(response.url()).origin===new URL(url).origin) errors.push(response.url());
  });
  try {
    await page.addInitScript(()=>{
      const fill=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=array=>{
        if(array instanceof Uint32Array && array.length===1) {array[0]=601;return array;}
        return fill(array);
      };
      window.evHold=true;
    });
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch();
      const source=await response.text();
      const body=source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.evHold) update(dt);')
        .replace("      start: reset,","      start: reset,\n"+fixtures);
      assert(body.includes("evClear") && body.includes("!window.evHold"));
      await route.fulfill({response,body});
    });
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    await page.locator("#startBtn").click();
    assert.equal(await page.evaluate(()=>SurvivorQA.evAuthorize()),true);
    const index = await page.evaluate(()=>SurvivorDemo.state().presented.findIndex(item=>item.id==="hunterswarm"));
    assert(index>=0);
    await page.locator(`#upgradeList [data-pick="${index}"]`).click();
    await page.waitForFunction(()=>SurvivorDemo.state().mode==="play"&&!SurvivorDemo.saving());
    if(!still) {
      const dir=path.join(output,label);
      await fs.mkdir(dir,{recursive:true});
      await page.exposeFunction("evShot",frame=>page.screenshot({
        path:path.join(dir,String(frame).padStart(4,"0")+".png"),
      }).then(()=>{}));
    }
    const sample=await page.evaluate(async ({frames,timestep,still})=>{
      const qa=SurvivorQA, art=SurvivorArt, ev=SurvivorEV02;
      const draw=art.draw, launch=ev.launch;
      const rows=[];
      let drawing=null, launched=[], removedAt=null, newest=-1;
      art.draw=function(ctx,id,x,y,options){
        if(drawing && id.startsWith("ev02_")) drawing.push([id,x,y,options?.angle??0,options?.frame??0]);
        return draw.call(this,ctx,id,x,y,options);
      };
      ev.launch=function(game,shot,target,nodes){
        launched.push({time:game.time,x:shot.x,y:shot.y,direction:Math.atan2(shot.vy,shot.vx),targetId:target.id});
        return launch.call(this,game,shot,target,nodes);
      };
      try {
        qa.evClear();
        const game=qa.state();
        for(let frame=0;frame<frames;frame++){
          const horizontal=frame>=43&&frame<63?"arrowright":frame>=166&&frame<188?"arrowleft":"";
          const vertical=frame>=125&&frame<140?"arrowdown":frame>=211&&frame<226?"arrowup":"";
          game.keys=Object.fromEntries([horizontal,vertical].filter(Boolean).map(key=>[key,true]));
          if(frame===44) qa.evApproach(16,0);
          if(frame===151) qa.evApproach(24,.21);
          if(frame>94&&removedAt===null&&newest===frame-1) {
            qa.evRemoveTargets();
            removedAt=frame;
          }
          launched=[];
          qa.step(timestep);
          if(launched.length) newest=frame;
          drawing=[];
          qa.runRender();
          rows.push({state:qa.evSample(),draws:drawing,launched});
          drawing=null;
          if(!still) await evShot(frame);
        }
        return {removedAt,rows};
      } finally {art.draw=draw;ev.launch=launch;}
    },{frames,timestep,still});
    assert.deepEqual(errors,[]);
    return sample;
  } finally {await page.close();}
}

const wrap = angle => Math.atan2(Math.sin(angle),Math.cos(angle));
const bodies = row => row.draws.filter(draw=>draw[0]==="ev02_hunter");
function analyze(label,data,still) {
  const noTargets=data.rows.slice(0,43);
  const launches=data.rows.flatMap(row=>row.launched);
  assert(data.removedAt>=95 && launches.length>=48);
  assert(Math.abs(data.rows.at(-1).state.time-(96+data.rows.length*timestep))<1e-6);
  assert(noTargets.every(row=>row.state.enemies.length===0 && row.launched.length===0));
  const speed = Array.from({length:4}, (_,index)=>Math.max(...data.rows.slice(1).map((row,i)=>
    Math.abs(wrap(bodies(row)[index][3]-bodies(data.rows[i])[index][3])) / timestep)));
  const idle = Array.from({length:4}, (_,index)=>Math.max(...noTargets.map(row=>
    Math.abs(wrap(bodies(row)[index][3]-bodies(noTargets[0])[index][3])))));
  let aimChecked=0;
  for (const row of data.rows) {
    const drones=bodies(row);
    assert.equal(drones.length,4);
    assert(drones.every((draw,index)=>Math.hypot(draw[1]-row.state.nodes[index][2].x,draw[2]-row.state.nodes[index][2].y)<1e-6));
    if(label==="old") continue;
    const mounts=row.draws.filter(draw=>draw[0]==="ev02_mount");
    assert.equal(mounts.length,4);
    if(still) assert(!row.draws.some(draw=>draw[0]==="ev02_lock"));
    if(label==="a") assert(drones.every(draw=>Math.abs(wrap(draw[3]-drones[0][3]))<1e-6));
    for (const event of row.launched) {
      const nearest=row.state.nodes.map(([x,y])=>Math.hypot(event.x-x,event.y-y));
      const index=nearest.indexOf(Math.min(...nearest));
      const muzzle=row.draws.find(draw=>draw[0]==="ev02_flash"&&draw[1]===drones[index][1]&&draw[2]===drones[index][2]);
      assert(muzzle,"Missing flash at actual launch node");
      assert(Math.abs(wrap(mounts[index][3]-event.direction-up))<1e-6);
      assert(Math.abs(wrap(muzzle[3]-event.direction-up))<1e-6);
      aimChecked++;
    }
  }
  if(label!=="old"){
    assert(idle.every(angle=>angle<1e-6));
    const limit=still?0:label==="a"?Math.PI/3:2.25;
    assert(speed.every(rate=>rate<=limit+1e-6),JSON.stringify({label,speed,limit}));
  }
  return {label,still,frames:data.rows.length,noTargetFrames:noTargets.length,removedAt:data.removedAt,
    maxTurnRadiansPerSecond:speed,idleSweepRadians:idle,muzzlesOnRealAxis:aimChecked,
    shots:launches.length,enemyMax:Math.max(...data.rows.map(row=>row.state.enemies.length)),
    damage:data.rows.at(-1).state.metrics.damage,playerTravel:data.rows.slice(1).reduce((sum,row,index)=>
      sum+Math.hypot(...row.state.player.slice(0,2).map((v,i)=>v-data.rows[index].state.player[i])),0)};
}

async function main(){
  const [old,a,b,output,job="film"] = process.argv.slice(2);
  const still=job==="reduced";
  const browser=await chromium.launch({channel:"chrome"});
  try {
    await fs.mkdir(output,{recursive:true});
    const report=[];
    let baseline;
    const sources=[[old,"old"],[a,"a"],[b,"b"]];
    const captures=await Promise.allSettled(sources.map(([url,label])=>capture(browser,url,label,output,still)));
    for (const [index,entry] of captures.entries()) {
      if(entry.status==="rejected") throw entry.reason;
      const label=sources[index][1],result=entry.value;
      const logic=result.rows.map(({state,launched})=>({state,launched}));
      if(baseline) assert.deepEqual(logic,baseline);
      baseline=logic;
      report.push(analyze(label,result,still));
      await fs.writeFile(path.join(output,`angles-${label}.json`),JSON.stringify({
        removedAt:result.removedAt,frames:result.rows.map(({state,draws,launched})=>({
          time:state.time, player:state.player, nodes:state.nodes,
          angles:draws.filter(draw=>["ev02_hunter","ev02_mount","ev02_flash"].includes(draw[0])), launched,
        })),
      })+"\n");
    }
    await fs.writeFile(path.join(output,`orientation-${job}.json`),JSON.stringify({browser:browser.version(),report},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
