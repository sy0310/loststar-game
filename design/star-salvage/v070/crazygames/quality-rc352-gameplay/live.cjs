/* Record a normal Chrome launch, legal DOM picks and actual game frames. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {once}=require("node:events");
const {spawn}=require("node:child_process");
const {chromium}=require("@playwright/test");
const {hooks,profiles}=require("../quality-rc35-playability/model.cjs");
const {researchPick,followTriage}=require("./policy.cjs");
const {routes}=require("../../../../../prototypes/salvage-survivor-demo/international/crazygames-round2-growth-probe.cjs");

const [url,folder,seedArg,picker="pressure",routeId="",capture="full",untilArg="900.02"]=process.argv.slice(2);
const seed=Number(seedArg), cap=Number(untilArg);
const route=routes.find(item=>item.id===routeId);
const profile=route ? "veteran" : "casual";
const short=capture==="clip"||capture==="trialclip";
const fps=short?16:20/3;
const span=1/fps;
const out=path.resolve(folder);
const milestones=[30,60,180,300,450,600,750,900];
const round=n=>Math.round(n*1000)/1000;

async function main(){
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({channel:"chrome"});
  let encoder, closed, frames=0;
  function begin(){
    if(encoder)return;
    encoder=spawn("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","image2pipe","-framerate",String(fps),
      "-i","-","-an","-vf","pad=ceil(iw/2)*2:ceil(ih/2)*2","-c:v","libx264","-threads","2","-preset","veryfast",
      "-crf","28","-maxrate",short?"1350k":"405k","-bufsize","800k","-pix_fmt","yuv420p",
      "-movflags","+faststart",path.join(out,"actual.mp4")],{stdio:["pipe","ignore","inherit"]});
    closed=once(encoder,"close");
  }
  async function end(){
    if(!encoder)return;
    encoder.stdin.end();
    const [code]=await closed;
    encoder=null;
    assert.equal(code,0);
  }
  try{
    const page=await browser.newPage({viewport:{width:907,height:510},deviceScaleFactor:1});
    const cdp=await page.context().newCDPSession(page);
    const issues=[];
    page.on("pageerror",e=>issues.push(e.message));
    await page.addInitScript(value=>{
      window.rc352Hold=true;
      window.rc352HitTimes=[];
      const old=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=buf=>{
        if(buf instanceof Uint32Array&&buf.length===1){buf[0]=value;return buf;}
        return old(buf);
      };
    },seed);
    await page.route("**/src/game.js",async intercept=>{
      const response=await intercept.fetch();
      let body=await response.text();
      for(const [from,to] of [
        ['if (g && g.mode === "play") update(dt);','if (g && g.mode === "play"&&!window.rc352Hold) update(dt);'],
        ["  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA"],
        ["    g.p.hp = Math.max(0, g.p.hp - damage);","    g.p.hp = Math.max(0, g.p.hp - damage); window.rc352HitTimes.push(g.time);"],
      ]){
        assert.equal(body.split(from).length,2,from);
        body=body.replace(from,to);
      }
      await intercept.fulfill({response,body});
    });
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>SurvivorDemo?.ready());
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    const get=()=>page.evaluate(()=>{
      const g=SurvivorQA.state();
      // Keep only the real fields the controllers and measurements consume.
      return {time:g.time,mode:g.mode,p:g.p,camera:g.camera,pickups:g.pickups,wells:g.wells,
        enemy:g.enemy,enemyShots:g.enemyShots,hazards:g.hazards,
        active:g.active,passive:g.passive,evolved:g.evolved,fused:g.fused,level:g.level,
        kills:g.kills,credits:g.credits,r5:g.r5,rules:g.rules,metrics:g.metrics,linkTimes:g.linkTimes,
        presented:g.presented,upgradeSource:g.upgradeSource,hitTimes:window.rc352HitTimes};
    });
    const first=await get();
    assert.deepEqual(first.active,{cannon:1});
    const pilot=hooks(profiles[profile]);
    const decisions=[], checkpoint=[];
    let randomSeed=(seed^0xB17E6E39)>>>0;
    const rng=()=> (randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0)/4294967296;
    let previous=-1, steerAt=0, keys={}, startClip=null, nextMark=0;
    const image=async name=>{
      await page.evaluate(()=>SurvivorQA.runRender());
      await page.screenshot({path:path.join(out,name+".png")});
    };
    async function frame(){
      if(!encoder)return;
      await page.evaluate(()=>SurvivorQA.runRender());
      const {data}=await cdp.send("Page.captureScreenshot",{format:"jpeg",quality:78});
      if(!encoder.stdin.write(Buffer.from(data,"base64")))await once(encoder.stdin,"drain");
      if(++frames%600===0)console.log("frames",frames);
    }
    const state=g=>({time:round(g.time),mode:g.mode,phase:g.r5?.phase,hp:g.p.hp,kills:g.kills,credits:g.credits,
      level:g.level,active:g.active,passive:g.passive,evolved:g.evolved,fused:g.fused,
      bosses:g.metrics.killed.boss||0,damage:g.metrics.damage});
    if(capture==="full"){begin();await frame();}
    await image("start");
    for(let attempt=0;attempt<40000;attempt++){
      const g=await get();
      while(nextMark<milestones.length&&g.time>=milestones[nextMark]-.001){
        const t=milestones[nextMark++];
        checkpoint.push(state(g));
        await image("time-"+t);
      }
      if(capture==="clip"&&startClip===null&&g.fused[routeId]){
        startClip=g.time;
        begin();await image("fusion");await frame();
      }
      if(g.mode==="results" || g.time>=cap-1e-7 || (startClip!==null&&g.time>=startClip+13))break;
      if(g.mode==="settling"||g.mode==="pause"){
        await page.waitForTimeout(20);continue;
      }
      if(g.mode==="r5Gate"){
        await frame();
        await page.waitForFunction(()=>!SurvivorDemo.saving());
        await page.locator("#r5Continue").click();
        await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
        continue;
      }
      if(g.mode==="upgrade"){
        const pressure={density:g.enemy.filter(e=>e.hp>0&&Math.hypot(e.x-g.p.x,e.y-g.p.y)<135).length,
          hits:g.hitTimes.filter(time=>time>=g.time-14).length};
        const support=picker==="triage"?followTriage(g):-1;
        const index=support>=0?support:researchPick(picker==="triage"?"pressure":picker,g,rng,route,pressure);
        const pick=g.presented[index];
        assert(pick);
        if(pick.kind==="fusion"&&g.presented[index].id===routeId)await image("fusion-offer");
        if(g.presented.some(o=>o.rc352Triage||o.rc352Partner) &&
          !decisions.some(d=>d.trial))await image("first-trial-offer");
        if(capture==="trialclip"&&startClip===null&&g.presented.some(o=>o.rc352Triage||o.rc352Partner)){
          startClip=g.time;
          begin();
          for(let hold=0;hold<14;hold++)await frame();
        }
        await frame();await frame();
        decisions.push({time:round(g.time),id:pick.id,kind:pick.kind,options:g.presented.map(o=>o.id),
          trial:g.presented.find(o=>o.rc352Triage||o.rc352Partner)?.id??null});
        await page.waitForFunction(()=>!SurvivorDemo.saving());
        await page.locator('#upgradeList [data-pick="'+index+'"]').evaluate(node=>node.click());
        continue;
      }
      if(g.time>=steerAt){
        const next=pilot.input(g,previous,{width:907,height:510,hudTop:105});
        await page.evaluate(([old,now])=>{
          for(const key of Object.keys(old).filter(k=>!now[k]))window.dispatchEvent(new KeyboardEvent("keyup",{key}));
          for(const key of Object.keys(now).filter(k=>!old[k]))window.dispatchEvent(new KeyboardEvent("keydown",{key}));
        },[keys,next.keys]);
        steerAt=g.time+next.interval;keys=next.keys;previous=next.direction;
      }
      const length=Math.min(short&&encoder?span:.45,cap-g.time);
      if(!encoder)await page.evaluate(dt=>SurvivorQA.step(dt),length);
      else{
        let remain=length;
        while(remain>1e-8){
          const dt=Math.min(span,remain);
          const mode=await page.evaluate(step=>{SurvivorQA.step(step);return SurvivorQA.state().mode;},dt);
          await frame(); remain-=dt;
          if(mode!=="play")break;
        }
      }
    }
    const last=await get();
    await image("last");
    await frame();
    await end();
    assert.deepEqual(issues,[]);
    await fs.writeFile(path.join(out,"session.json"),JSON.stringify({seed,picker,route:routeId,
      version:await page.evaluate(()=>SurvivorBuild.version),capture,fps,frames,startClip,last:state(last),checkpoint,decisions},null,2)+"\n");
    if(capture==="clip"&&startClip===null)throw Error("Route was not legally obtained. Preserved failed session.");
  }finally{await end();await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
