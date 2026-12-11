/* Normal fixed H5, real dynamics and legal offers, with a virtual browser clock and automated piloting. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const source = path.resolve(__dirname, "../../../../../../prototypes/salvage-survivor-demo");
const { steer, inputDirections } = require(path.join(source,"tests/capture-v065.cjs"));
const { choose, pressure, routeScore, routes } = require(path.join(source,"international/crazygames-round2-growth-probe.cjs"));
const { aware, defense, select } = require(path.join(source,"international/crazygames-round4-strategies.cjs"));

const [url, out, seedText="157932", difficulty="standard"] = process.argv.slice(2);
const seed = Number(seedText), viewport = {width:390,height:844};
const frameInterval = Number(process.env.VOYAGE_FRAME_INTERVAL || 0);
const weapons = ["cannon","drone","arc","missile","blade","prism","gravity"];
const affinity = Object.fromEntries(routes.flatMap(({actives,passives}) => actives.map((id,i) => [passives[i],id])));
const pilotSource = [choose,pressure,routeScore,steer,aware,defense,select].map(fn=>fn.toString()).join("\n");

function installPilot({source,route,weapons,affinity,directions}) {
  const pilot = new Function("weapons","affinity",source+"\nreturn {move:aware,card:select}")(weapons,affinity);
  const history = {shots:[],choices:[],events:[],bosses:[]};
  let aim = -1, nextAt = 0, keys = [], lastBosses = 0, lastMode, bossVisible = false;
  function drive(next) {
    for (const key of keys.filter(key=>!next.includes(key)))
      dispatchEvent(new KeyboardEvent("keyup",{key,bubbles:true}));
    for (const key of next)
      dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true}));
    keys=next;
  }
  const active=document.querySelector("#game");
  window.auditVoyage=setInterval(() => {
    const game=SurvivorDemo.state();
    if (!game) return;
    if (game.mode !== lastMode) {
      lastMode=game.mode;
      history.events.push([game.time,lastMode]);
    }
    const bosses=game.metrics.killed.boss || 0;
    if (bosses!==lastBosses) {
      history.bosses.push({time:game.time,killed:bosses});
      lastBosses=bosses;
    }
    if (!document.querySelector("#bossBar").hidden) bossVisible=true;
    if (game.mode==="upgrade") {
      drive([]);
      const focus=document.querySelector("[data-growth-route]");
      if (game.level>=3 && !game.round2Focus && focus && [...focus.options].some(option=>option.value===route.actives[0])) {
        focus.value=route.actives[0];
        focus.dispatchEvent(new Event("change",{bubbles:true}));
      } else {
        const index=pilot.card("dynamic",game,"mixed",()=>0,route);
        const card=document.querySelector('[data-pick="'+index+'"]');
        if(card&&!card.disabled) {
          history.choices.push([game.time,game.presented[index].id]);
          card.click();
        }
      }
    } else if(game.mode==="play" && game.time>=nextAt) {
      aim=pilot.move(game,aim,true,{width:active.width,height:active.height,hudTop:90});
      drive(directions[aim]||[]);
      nextAt=game.time+.31;
    } else if (game.mode!=="play") drive([]);
  },125);
  window.readVoyage=() => {
    const {time,mode,kills,level,p,r5,fused,evolved} = SurvivorDemo.state();
    return {time,mode,kills,level,hull:p.hp,maxHull:p.maxhp,phase:r5.phase,fused,evolved,bossVisible,
      history,receipt:SurvivorDemo.store()?.lastResult || null};
  };
}

async function main(){
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({channel:"chrome",headless:true});
  const report={method:"Fixed shipped H5, standard new save, browser virtual time, normal game rules and automated input",
    url,seed,difficulty,viewport,browser:browser.version(),frameInterval,milestones:[],errors:[]};
  try {
    const ctx=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:true,isMobile:true});
    await ctx.addInitScript(seed=>{
      const native=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=values=>{
        if (values instanceof Uint32Array && values.length===1) {values[0]=seed;return values;}
        return native(values);
      };
    },seed);
    const page=await ctx.newPage();
    page.on("pageerror",e=>report.errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400) report.errors.push(r.status()+" "+r.url());});
    await page.clock.install();
    if(frameInterval) {
      assert(frameInterval > 0 && frameInterval < 50);
      await page.addInitScript(ms=>{
        window.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),ms);
        window.cancelAnimationFrame=id=>clearTimeout(id);
      },frameInterval);
    }
    await page.goto(url);
    await page.waitForFunction(()=>window.SurvivorDemo?.ready());
    report.version=await page.evaluate(()=>SurvivorBuild.version);
    assert.equal(await page.evaluate(()=>typeof window.SurvivorQA),"undefined");
    await page.locator("#rc360Difficulty").selectOption(difficulty);
    await page.locator("#startBtn").tap();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    await page.evaluate(installPilot,{source:pilotSource,route:routes.find(r=>r.id==="ionbastion"),weapons,affinity,directions:inputDirections});
    await page.clock.pauseAt(Date.now()+900);
    const client=await ctx.newCDPSession(page);
    const image=async(name)=>{
      const result=await client.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
      await fs.writeFile(path.join(out,name+".png"),Buffer.from(result.data,"base64"));
    };
    let gate=false, boss=false, endless=false;
    for(let i=1;i<=155;i++){
      // Advance browser timers and RAF without changing the simulation step.
      await page.clock.runFor(8000);
      const row=await page.evaluate(()=>readVoyage());
      if(i%5===0 || row.mode==="r5Gate" || row.mode==="results") {
        report.milestones.push({time:row.time,mode:row.mode,hull:row.hull,level:row.level,kills:row.kills,fused:row.fused});
        console.log(row.time.toFixed(2),row.mode,row.kills);
      }
      if(!boss && await page.locator("#bossBar").isVisible()) {await image("16-boss-hud");boss=true;}
      if(row.mode==="r5Gate"){
        await image("17-blockade-gate");
        gate=true;
        await page.locator("#r5Continue").evaluate(btn=>btn.click());
      }
      if(gate && row.phase==="endless" && row.time>=912 && row.mode==="play"){
        await image("18-endless-hud");
        endless=true;
        await page.locator("#pauseBtn").evaluate(btn=>btn.click());
        await page.clock.runFor(160);
        await page.locator("#leaveBtn").evaluate(btn=>btn.click());
      }
      if(row.mode==="results"){
        await image(endless?"19-endless-results":"19-defeat-results");
        report.final=row;break;
      }
    }
    report.completedGate=gate;
    report.exercisedEndless=endless;
    assert(report.final?.receipt,"Missing real settlement receipt");
    assert.deepEqual(report.errors,[]);
  } finally {
    await browser.close();
    await fs.writeFile(path.join(out,"voyage.json"),JSON.stringify(report,null,2)+"\n");
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
