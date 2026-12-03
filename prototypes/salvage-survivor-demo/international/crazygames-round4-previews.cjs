/* Actual card previews on the stage-four game runtime, with an explicitly curated test arena. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const {createHash}=require("node:crypto");
const {chromium}=require("@playwright/test");
const {routes,loadout,enableQa}=require("./crazygames-full-art-test.cjs");

const [url,output]=process.argv.slice(2);
assert(url && output);
const digest=value=>createHash("sha256").update(value).digest("hex");

async function take(context,page,route,kind) {
  const id=route[6], folder=path.join(output,id+"-"+kind);
  const weapons=kind==="fusion" ? [id] : [route[2],route[5]];
  // Drone bullets retain their original combat metric when the launcher evolves.
  const metrics=weapons.map(weapon=>[weapon,weapon==="hunterswarm"?"drone":weapon]);
  fs.mkdirSync(folder);
  const options=await loadout(page,route,kind==="fusion"?"card":"evolved");
  await page.evaluate(()=>{
    const run=SurvivorQA.state();
    run.time=620;
    run.milestoneSeen=SurvivorBalance.showcase.milestones.map(item=>item.type+":"+item.at);
    run.p.inv=0;
    run.enemy.forEach((enemy,i)=>{
      if(i%4===0) {
        enemy.speed=85;
        enemy.fire=0;
      }
    });
  });
  const frames=[];
  const cdp=await context.newCDPSession(page);
  cdp.on("Page.screencastFrame",({data,metadata,sessionId})=>{
    cdp.send("Page.screencastFrameAck",{sessionId}).catch(()=>{});
    const file=String(frames.length).padStart(4,"0")+".jpg";
    fs.writeFileSync(path.join(folder,file),Buffer.from(data,"base64"));
    frames.push({file,time:metadata.timestamp});
  });
  await cdp.send("Page.startScreencast",{format:"jpeg",quality:83,maxWidth:960,maxHeight:540,everyNthFrame:3});
  if(kind==="fusion") {
    const index=options.indexOf(id);
    assert(index>=0,id+" must be offered");
    await page.locator("#upgradeList [data-pick]").nth(index).click();
  }
  if(id==="ionbastion") await page.evaluate(()=>{
    const g=SurvivorQA.state();
    g.p.inv=0;
    g.p.shield=1;
    SurvivorQA.forceDamage(10);
  });
  await page.waitForFunction(keys=>{
    const g=SurvivorQA.state();
    return keys.every(([,metric])=>g.metrics.damage[metric]>0);
  },metrics,{polling:100,timeout:15000});
  await page.waitForTimeout(3250);
  await cdp.send("Page.stopScreencast");
  await cdp.detach();
  assert(frames.length>=12);
  const seq=["ffconcat version 1.0"];
  for(const [i,frame] of frames.entries()){
    seq.push("file '"+frame.file+"'","option framerate 1000");
    if(i+1<frames.length) seq.push("duration "+Math.max(.001,frames[i+1].time-frame.time).toFixed(6));
  }
  const list=path.join(folder,"capture.ffconcat");
  fs.writeFileSync(list,seq.join("\n")+"\n");
  const file=id+"-"+kind+".mp4";
  execFileSync("ffmpeg",["-v","error","-f","concat","-safe","0","-i",list,
    "-vf","scale=640:-2,fps=24,format=yuv420p","-c:v","libx264","-preset","fast","-crf","23","-threads","2",
    "-movflags","+faststart",path.join(output,file)]);
  const measured=await page.evaluate(keys=>{
    const g=SurvivorQA.state();
    return {damage:Object.fromEntries(keys.map(([id,metric])=>[id,g.metrics.damage[metric]])),
      effects:[g.metrics.hiveIntercepts||0,g.metrics.bladePushes||0,g.metrics.gravityShotSeconds||0],
      gameSecond:g.time};
  },metrics);
  return {id,kind,file,frames:frames.length,measured,sha256:digest(fs.readFileSync(path.join(output,file)))};
}

async function main(){
  fs.mkdirSync(output);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1});
    const page=await context.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const game=await context.request.get(new URL("src/game.js",url).href);
    assert(game.ok());
    const report={source:digest(await game.body()),scope:"Actual combat in a test arena starting at game second 620.",clips:[]};
    await enableQa(page);
    await page.goto(url,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>SurvivorDemo?.ready());
    await page.locator("#startBtn").click();
    report.build=await page.evaluate(()=>SurvivorBuild);
    for (const route of routes) for (const kind of ["evo","fusion"]) {
      report.clips.push(await take(context,page,route,kind));
      fs.writeFileSync(path.join(output,"previews.json"),JSON.stringify(report,null,2)+"\n");
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(output,"previews.json"),JSON.stringify({...report,status:"PASS"},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
