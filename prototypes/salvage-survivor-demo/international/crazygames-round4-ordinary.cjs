/* Real browser run through production controls and IndexedDB, at the native RAF rate. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {chromium}=require("@playwright/test");
const {steer,inputDirections}=require("../tests/capture-v065.cjs");
const {choose,pressure,routeScore,routes}=require("./crazygames-round2-growth-probe.cjs");
const {aware,defense,select}=require("./crazygames-round4-strategies.cjs");

const [url,out,id="blastwheel",seedText="413"]=process.argv.slice(2);
const route=routes.find(item=>item.id===id);
assert(url && out && route);
const archiveOnly=process.env.R4_VERIFY_ARCHIVE==="1";
const seed=Number(seedText);
const viewport={width:1280,height:720};
const weapons=["cannon","drone","arc","missile","blade","prism","gravity"];
const affinity=Object.fromEntries(routes.flatMap(({actives,passives})=>actives.map((a,i)=>[passives[i],a])));
const pilotSource=[choose,pressure,routeScore,steer,aware,defense,select].map(fn=>fn.toString()).join("\n");
const sha=data=>createHash("sha256").update(data).digest("hex");

function attach({pilotSource,route,viewport,inputDirections,weapons,affinity}){
  const policy=new Function("weapons","affinity",pilotSource+"\nreturn {move:aware,card:select}")(weapons,affinity);
  let aim=-1, nextAt=0, pressed=[];
  window.r4Decisions=[];
  window.r4Pilot=setInterval(()=>{
    const g=SurvivorDemo.state();
    if(g.mode==="results"){
      clearInterval(window.r4Pilot);
      return;
    }
    if(g.mode==="upgrade") {
      if(g.level>=3 && !g.round2Focus) {
        const focus=document.querySelector("[data-growth-route]");
        if(focus && [...focus.options].some(item=>item.value===route.actives[0])){
          focus.value=route.actives[0];
          focus.dispatchEvent(new Event("change",{bubbles:true}));
          return;
        }
      }
      const i=policy.card("dynamic",g,"mixed",()=>0,route);
      const chosen=g.presented[i];
      const card=document.querySelector('[data-pick="'+i+'"]');
      if(card && !card.disabled) {
        r4Decisions.push({time:g.time,hull:g.p.hp,kind:chosen.kind,id:chosen.id});
        card.click();
      }
    }else if(g.mode==="play" && g.time>=nextAt){
      aim=policy.move(g,aim,true,{...viewport,hudTop:105});
      const next=inputDirections[aim]||[];
      for(const key of pressed.filter(key=>!next.includes(key))) {
        window.dispatchEvent(new KeyboardEvent("keyup",{key,bubbles:true}));
      }
      for(const key of next) window.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true}));
      pressed=next;
      nextAt=g.time+.35;
    }
  },125);
}

async function main(){
  fs.mkdirSync(out);
  const browser=await chromium.launch({channel:"chrome",ignoreDefaultArgs:["--mute-audio"],
    args:["--disable-renderer-backgrounding","--disable-background-timer-throttling"]});
  const report={seed,route:id,viewport,archiveOnly,scope:"No QA, saved profile, pre-equipped gear or accelerated clock. Buttons and key events control normal gameplay.",
    browser:browser.version(),rows:[],errors:[]};
  const save=()=>fs.writeFileSync(path.join(out,"ordinary.json"),JSON.stringify(report,null,2)+"\n");
  try {
    const context=await browser.newContext({viewport,deviceScaleFactor:1});
    const page=await context.newPage();
    page.on("pageerror",error=>report.errors.push(error.message));
    await page.addInitScript(value=>{
      const builtin=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=array=>{
        if(array instanceof Uint32Array && array.length===1){array[0]=value;return array;}
        return builtin(array);
      };
    },seed);
    const source=await context.request.get(new URL("src/game.js",url).href);
    assert(source.ok());
    report.gameSha256=sha(await source.body());
    await page.goto(url,{waitUntil:"domcontentloaded",timeout:120000});
    await page.waitForFunction(()=>window.SurvivorDemo?.ready(),null,{timeout:120000});
    report.build=await page.evaluate(()=>SurvivorBuild);
    report.before=await page.evaluate(()=>({profile:SurvivorDemo.profile(),qa:!!window.SurvivorQA}));
    assert.deepEqual([report.before.qa,report.before.profile.runs,report.before.profile.credits],[false,0,0]);
    await page.locator("#startBtn").click();
    const observation=()=>{
      const g=SurvivorDemo.state(), a=SurvivorAudio.inspect();
      return {mode:g.mode, time:g.time, hp:g.p.hp, maxhp:g.p.maxhp, kills:g.kills, level:g.level,
        build:{active:g.active,passive:g.passive,evolved:g.evolved,fused:g.fused},
        audio:{context:a.contextState,unlocked:a.unlocked,muted:a.settings.muted,played:a.played}};
    };
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play" && !SurvivorDemo.saving());
    report.start=await page.evaluate(observation);
    assert.deepEqual(report.start.build,{active:{cannon:1},passive:{},evolved:{},fused:{}});
    const start=Date.now();
    await page.evaluate(attach,{pilotSource,weapons,affinity,route,viewport,inputDirections});
    for(const t of [10,60,180,300,450,600,750,900]){
      await page.waitForFunction(({second,discovery})=>{
        const g=SurvivorDemo.state();
        return g.time>=second || g.mode==="results" || discovery && g.fused[discovery];
      },{second:t,discovery:archiveOnly?id:null},{polling:1000,timeout:300000});
      const row=await page.evaluate(observation);
      report.rows.push({...row,wall:(Date.now()-start)/1000});
      save();
      console.log(id,row.time,row.hp,row.mode,Object.keys(row.build.fused));
      if([300,600,900].includes(t)||row.mode==="results"){
        await page.screenshot({path:path.join(out,"ordinary-"+Math.floor(row.time)+".png"),timeout:12000});
      }
      if(archiveOnly && row.build.fused[id] && row.mode!=="results"){
        await page.evaluate(()=>clearInterval(window.r4Pilot));
        if(row.mode==="upgrade") await page.locator("#upgradeList [data-pick]").first().click();
        if(!await page.locator("#leaveBtn").isVisible()) await page.keyboard.press("p");
        await page.locator("#leaveBtn").evaluate(button=>{button.click();button.click();});
        break;
      }
      if(row.mode==="results") break;
    }
    await page.waitForFunction(()=>SurvivorDemo.state().mode==="results" && !SurvivorDemo.saving(),
      null,{timeout:15000});
    report.finish=await page.evaluate(()=>({receipt:SurvivorDemo.store().lastResult,
      discoveries:SurvivorDemo.profile().discoveries,decisions:r4Decisions,
      milestones:SurvivorDemo.state().metrics.events.filter(e=>["evo","fusion","bossDefeated"].includes(e.kind))}));
    const last=await page.evaluate(observation);
    if(archiveOnly) {
      assert(report.finish.discoveries?.items?.[id],"Normal fusion did not reach the discovery archive");
      await page.reload({waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>window.SurvivorDemo?.ready());
      report.reload=await page.evaluate(()=>({discoveries:SurvivorDemo.profile().discoveries,
        result:SurvivorDemo.store().lastResult?.id}));
      assert.deepEqual(report.reload.discoveries,report.finish.discoveries);
      assert.equal(report.reload.result,report.finish.receipt.id);
    }
    report.status=(archiveOnly?!!report.reload:last.time===900) && last.hp>0 && last.mode==="results" && last.audio.context==="running"
      && last.audio.unlocked && !last.audio.muted && !report.errors.length?"PASS":"FAIL";
    save();
    assert.equal(report.status,"PASS");
  }catch(error){report.status="FAIL";report.error=String(error);save();throw error;}
  finally{await browser.close();}
}

main().catch(error=>{console.error(error);process.exitCode=1;});
