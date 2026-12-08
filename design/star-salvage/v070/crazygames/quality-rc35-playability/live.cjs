/* Real browser game pilot. Tests use default new saves, ordinary cards and no tactical fixtures. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("@playwright/test");
const {profiles,hooks,checkpoints}=require("./model.cjs");
const core=path.resolve(__dirname,"../../../../../prototypes/salvage-survivor-demo");
const {routes}=require(core+"/international/crazygames-round2-growth-probe.cjs");
const [url,out,name="casual",seedText="150013",duration="300",recordAt=""]=process.argv.slice(2);
const seed=Number(seedText);
const policy=profiles[name];
const route=policy.planned||policy.preferred?routes[0]:null;
const max=Number(duration);
async function run(){
  const browser=await chromium.launch({channel:"chrome"});
  const page=await browser.newPage({viewport:{width:907,height:510},deviceScaleFactor:1});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await fs.mkdir(out,{recursive:true});
  const shots=async id=>page.screenshot({path:path.join(out,id+".png")});
  try{
    await page.addInitScript(value=>{
      const rand=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=buf=>{
        if(buf instanceof Uint32Array&&buf.length===1){buf[0]=value;return buf;}
        return rand(buf);
      };
    },seed);
    await page.route("**/src/game.js",async intercept=>{
      const response=await intercept.fetch();
      let js=await response.text();
      const before='if (g && g.mode === "play") update(dt);';
      assert.equal(js.split(before).length,2);
      js=js.replace(before,'if (g && g.mode === "play" && !window.rc35ProbeHold) update(dt);')
        .replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA");
      await intercept.fulfill({response,body:js});
    });
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>SurvivorDemo?.ready());
    const build=await page.evaluate(()=>{window.rc35ProbeHold=true;return SurvivorBuild.version;});
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    const read=()=>page.evaluate(()=>SurvivorQA.state());
    const first=await read();
    assert.deepEqual(first.active,{cannon:1});
    const play=hooks(policy);
    let lastDirection=-1, keys={}, nextInput=0, state=seed^0xB17E6E39, recorded=false;
    const random=()=>{
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return state/4294967296;
    };
    const timeline=[], decisions=[];
    const summary=g=>({time:g.time,mode:g.mode,hp:g.p.hp,maxHP:g.p.maxhp,xp:g.xp,kills:g.kills,credits:g.credits,
      level:g.level,bosses:g.metrics.killed.boss||0,
      phase:g.r5?.phase??null,damage:g.metrics.damage,shots:g.metrics.shots,blocks:g.metrics.shieldsBlocked,
      active:g.active,evolved:g.evolved,passive:g.passive,fused:g.fused,events:g.metrics.events});
    async function tick(g,seconds){
      if(g.mode==="upgrade"){
        await page.waitForFunction(()=>!SurvivorDemo.saving());
        const selected=play.choose(g,policy.policy,random,route);
        const choice=g.presented[selected];
        assert(choice);
        decisions.push({time:g.time,all:g.presented.map(c=>c.id),choice:choice.id,source:g.upgradeSource?.kind??"level"});
        await page.locator('#upgradeList [data-pick="'+selected+'"]').evaluate(node=>node.click());
        return;
      }
      if(g.mode==="r5Gate"){
        await page.waitForFunction(()=>!SurvivorDemo.saving());
        await page.locator("#r5Continue").click();
        return;
      }
      if(g.mode!=="play")return;
      if(g.time>=nextInput){
        const next=play.input(g,lastDirection,{width:907,height:510,hudTop:105});
        await page.evaluate(([old,now])=>{
          for(const key of Object.keys(old).filter(k=>!now[k]))window.dispatchEvent(new KeyboardEvent("keyup",{key}));
          for(const key of Object.keys(now).filter(k=>!old[k]))window.dispatchEvent(new KeyboardEvent("keydown",{key}));
        },[keys,next.keys]);
        nextInput=g.time+next.interval;
        lastDirection=next.direction;
        keys=next.keys;
      }
      await page.evaluate(delta=>SurvivorQA.step(delta),seconds);
    }
    await page.evaluate(()=>SurvivorQA.runRender());await shots("start");
    let cursor=0;
    for(let iteration=0;iteration<10000;iteration++){
      const g=await read();
      if(cursor<checkpoints.length&&g.time>=checkpoints[cursor]){
        while(cursor<checkpoints.length&&g.time>=checkpoints[cursor]){
          const checkpoint=checkpoints[cursor++];
          timeline.push({checkpoint,...summary(g)});
          await page.evaluate(()=>SurvivorQA.runRender());await shots("time-"+checkpoint);
        }
      }
      if(g.mode==="results"||g.time>=max)break;
      if(g.mode==="settling"){await page.waitForTimeout(15);continue;}
      if(recordAt&&g.time>=Number(recordAt)&&!recorded){
        recorded=true;
        const starts=g.time;
        for(let frame=0;frame<264;frame++){
          const time=starts+(frame+1)/24;
          for(let tries=0;tries<16;tries++){
            const latest=await read();
            assert.notEqual(latest.mode,"results","Run died in recorded clip");
            if(latest.time>=time-1e-8)break;
            await tick(latest,time-latest.time);
          }
          await page.evaluate(()=>SurvivorQA.runRender());
          await shots(String(frame).padStart(4,"0"));
        }
        continue;
      }
      await tick(g,Math.min(.45,max-g.time));
    }
    await page.waitForFunction(()=>!SurvivorDemo.saving());
    await page.evaluate(()=>SurvivorQA.runRender());await shots("last");
    const final=summary(await read());
    assert(final.time>=max-.001||final.mode==="results");
    assert.deepEqual(errors,[]);
    await fs.writeFile(path.join(out,"session.json"),JSON.stringify({build,name,seed,initial:summary(first),timeline,decisions,final,recorded},null,2)+"\n");
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
