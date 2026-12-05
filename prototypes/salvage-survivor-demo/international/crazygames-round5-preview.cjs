/* Genuine weapons against the same native late-wave scene. An isolated QA setup assembles each kit. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {chromium}=require("@playwright/test");
const {routes}=require("./crazygames-round2-growth-probe.cjs");
const [url,out]=process.argv.slice(2);
assert(url && out);
const duration=process.env.R5_PREVIEW_SECONDS ? Number(process.env.R5_PREVIEW_SECONDS) : 15;
assert(Number.isFinite(duration) && duration>=8 && duration<=30);
const evolutions=process.env.R5_PREVIEW_STAGE==="EVO";
const kits=evolutions ? routes.flatMap(route=>route.evolutions.map((id,i)=>({
  id,actives:[route.actives[i]],passives:[route.passives[i]],evolutions:[id],fusion:false,
}))) : routes.map(route=>({...route,fusion:true}));

async function equip(route) {
  const q=SurvivorQA, game=q.state();
  game.persisted=false;
  game.active={};
  for(const [i,id] of route.actives.entries()) {
    for(let rank=1;rank<=5;rank++) {
      if(!q.pick(id) || !q.pick(route.passives[i])) throw Error("Illegal preview rank");
    }
    if(!q.reward(true) || !q.pick(route.evolutions[i])) throw Error("Illegal preview evolution");
  }
  if(route.fusion && (!q.reward(true) || !q.pick(route.id))) throw Error("Illegal preview fusion");
  game.time=899.98;
  game.p.hp=game.p.maxhp=625;
  game.enemy=[];game.enemyShots=[];game.pickups=[];
  game.milestoneSeen=SurvivorBalance.showcase.milestones.map(m=>m.type+":"+m.at);
  q.step(.04);
}

async function film(duration) {
  const g=SurvivorQA.state();
  // Only encounter setup is accelerated; all visible combat uses normal browser frames and damage.
  g.time=1499.7;g.spawnTime=.03;
  const picture=document.querySelector("#game").captureStream(24).getVideoTracks()[0];
  const audio=SurvivorAudio.recordingStream().getAudioTracks()[0];
  const recorder=new MediaRecorder(new MediaStream([picture,audio]),{
    mimeType:"video/webm;codecs=vp8,opus",videoBitsPerSecond:1300000,audioBitsPerSecond:80000});
  const began=g.time,chunks=[];
  recorder.ondataavailable=e=>chunks.push(e.data);
  window.R5Clip=new Promise((resolve,reject)=>{
    recorder.onerror=reject;
    recorder.onstop=()=>{
      const reader=new FileReader();
      reader.onerror=reject;
      reader.onload=()=>resolve(reader.result.slice(reader.result.indexOf(";base64,")+8));
      reader.readAsDataURL(new Blob(chunks,{type:recorder.mimeType}));
    };
  });
  recorder.start();
  window.R5EndClip=()=>recorder.stop();
  return {began,duration};
}

async function main(){
  await fs.mkdir(out);
  const b=await chromium.launch({channel:"chrome",ignoreDefaultArgs:["--mute-audio"],
    args:["--disable-renderer-backgrounding","--disable-background-timer-throttling"]});
  const result={scope:"Actual 25 minute E3 wave and weapon damage. One isolated prepared QA loadout per clip. Native wall time and mixed in-game audio.",
    browser:b.version(),routes:[]};
  try {
    for (const route of kits) {
      const context=await b.newContext({viewport:{width:907,height:510}});
      try {
        await context.addInitScript(()=>{
          const native=crypto.getRandomValues.bind(crypto);
          crypto.getRandomValues=values=>{
            if(values instanceof Uint32Array && values.length===1) {values[0]=92;return values;}
            return native(values);
          };
        });
        const source=await context.request.get(new URL("src/game.js",url).href);
        assert(source.ok());
        result.source=createHash("sha256").update(await source.body()).digest("hex");
        const page=await context.newPage();
        await page.route("**/src/game.js",async request=>{
          const response=await request.fetch();
          await request.fulfill({response,body:(await response.text()).replace("const QA = false;","const QA = true;")});
        });
        await page.goto(url,{waitUntil:"domcontentloaded"});
        await page.waitForFunction(()=>SurvivorDemo.ready(),null,{timeout:60000});
        await page.locator("#startBtn").click();
        await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play" && !SurvivorDemo.saving());
        await page.evaluate(equip,route);
        await page.locator("#r5Continue").click();
        await page.waitForFunction(()=>SurvivorQA.state()?.r5.phase==="endless");
        const timing=await page.evaluate(film,duration);
        const stop=await page.waitForFunction(({began,duration})=>{
          const g=SurvivorDemo.state();
          if(g.mode==="upgrade") document.querySelector("#upgradeList [data-pick]")?.click();
          if(g.time>=began+duration) return {time:g.time,tier:g.r5.tier,damage:g.metrics.damage,
            active:g.active,evolved:g.evolved,fused:g.fused,blocks:g.metrics.shieldsBlocked,
            sound:SurvivorAudio.inspect().contextState};
        },timing,{timeout:60000});
        const proof=await stop.jsonValue();
        const sourceId=route.id==="hunterswarm" ? "drone" : route.id;
        assert(proof.damage[sourceId]>0,JSON.stringify({expected:sourceId,...proof}));
        if(!route.fusion) assert(Object.values(proof.evolved).includes(route.id));
        else assert(proof.fused[route.id]);
        assert.equal(proof.sound,"running");
        await page.screenshot({path:path.join(out,route.id+".png"),timeout:20000});
        const video=await page.evaluate(()=>{
          // Stop the current MediaRecorder directly, using a saved page-local callback.
          window.R5EndClip();
          return window.R5Clip;
        });
        await fs.writeFile(path.join(out,route.id+".webm"),Buffer.from(video,"base64"));
        result.routes.push({id:route.id,...proof});
      } finally {await context.close();}
    }
    result.status="PASS";
  } catch(error){result.status="FAIL";result.error=String(error);throw error;}
  finally{
    await b.close();
    await fs.writeFile(path.join(out,"previews.json"),JSON.stringify(result,null,2)+"\n");
  }
}

main().catch(error=>{console.error(error);process.exitCode=1;});
