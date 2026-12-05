/* Record normal weapon reservations and their actual first hits from a previously earned wallet. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {chromium}=require("@playwright/test");
const [url,profilePath,out]=process.argv.slice(2);
const weapons=["cannon","drone","arc","missile","blade","prism","gravity"];
const digest=buffer=>createHash("sha256").update(buffer).digest("hex");
const quiet=page=>page.waitForFunction(()=>!SurvivorDemo.saving());
const ready=page=>page.waitForFunction(()=>SurvivorDemo?.ready());
async function capture(browser,weapon,index,earned) {
  const context=await browser.newContext({viewport:{width:907,height:510},storageState:weapon==="cannon"?undefined:earned.save});
  const seed=711601+7919*index;
  await context.addInitScript(seed=>{
    const next=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=array=>{
      if(array instanceof Uint32Array && array.length===1) {array[0]=seed;return array;}
      return next(array);
    };
  },seed);
  const page=await context.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try {
    await page.goto(url);
    await ready(page);
    assert(!await page.evaluate(()=>Boolean(window.SurvivorQA)));
    const before=await page.evaluate(()=>SurvivorDemo.profile());
    if (weapon!=="cannon") {
      assert.equal(before.credits,earned.profile.credits);
      const dock=(await page.locator("#resultDockBtn").isVisible())?"#resultDockBtn":"#dockBtn";
      await page.locator(dock).click();
      await page.locator("#chooseLaunchBtn").click();
      await page.locator('[data-launch-weapon="'+weapon+'"]').click();
      await page.locator("#bookLaunchBtn").click();
      await quiet(page);
      assert.equal(await page.evaluate(()=>SurvivorDemo.profile().launchPlan.weapon),weapon);
      await page.reload();await ready(page);
      assert.equal(await page.evaluate(()=>SurvivorDemo.profile().launchPlan.weapon),weapon);
      if(await page.locator("#menuBtn").isVisible()) await page.locator("#menuBtn").click();
    }
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play" && !SurvivorDemo.saving());
    const after=await page.evaluate(()=>({ship:SurvivorDemo.state(),profile:SurvivorDemo.profile()}));
    assert.equal(after.ship.launchWeapon,weapon);
    assert.equal(after.ship.active[weapon],1);
    assert.equal(after.profile.launchPlan,undefined);
    assert.equal(before.credits-after.profile.credits,weapon==="cannon"?0:200);
    await page.evaluate(weapon=>{
      const data=[];
      const recorder=new MediaRecorder(document.getElementById("game").captureStream(24),{videoBitsPerSecond:430000});
      recorder.ondataavailable=event=>data.push(event.data);recorder.start(500);
      const choose=setInterval(()=>{
        const state=SurvivorDemo.state();
        if(state.mode!=="upgrade" || SurvivorDemo.saving()) return;
        const rank=state.presented.findIndex(o=>o.id===weapon);
        document.querySelector('[data-pick="'+Math.max(rank,0)+'"]')?.click();
      },170);
      window.rc3StarterFilm=()=>new Promise(resolve=>{
        clearInterval(choose);
        recorder.onstop=()=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(String(reader.result).split(",")[1]);
          reader.readAsDataURL(new Blob(data,{type:recorder.mimeType}));
        };
        recorder.stop();
      });
    },weapon);
    const damageId=weapon==="cannon"?"pulse":weapon;
    await page.waitForFunction(id=>SurvivorDemo.state().metrics.damage[id]>0,damageId,{timeout:30000});
    await page.waitForTimeout(5500);
    const proof=await page.evaluate(id=>{
      const state=SurvivorDemo.state();
      return {seconds:state.time,damage:state.metrics.damage[id],combatSource:SurvivorBuild.commit,
        version:SurvivorBuild.version};
    },damageId);
    const media=Buffer.from(await page.evaluate(()=>rc3StarterFilm()),"base64");
    await fs.writeFile(path.join(out,weapon+".webm"),media);
    assert(!errors.length,errors.join("\n"));
    return {weapon,seed,spent:before.credits-after.profile.credits,bytes:media.length,sha256:digest(media),...proof};
  } finally {await context.close();}
}
(async()=>{
  assert(url && profilePath && out);
  await fs.mkdir(out,{recursive:false});
  const bytes=await fs.readFile(profilePath);
  const earned=JSON.parse(bytes);
  const origin=new URL(url).origin;
  const record=earned.save.origins.find(item=>item.indexedDB?.length);
  assert(record && earned.profile.credits>=200);
  earned.save.origins=[{...record,origin}];
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const records=[];
    for(let i=0;i<weapons.length;i+=2)
      records.push(...await Promise.all(weapons.slice(i,i+2).map((weapon,j)=>capture(browser,weapon,i+j,earned))));
    await fs.writeFile(path.join(out,"starters.json"),JSON.stringify({status:"PASS",walletSourceSha256:digest(bytes),
      scope:"Ordinary paid reservation, consumed once; previously earned local wallet",browser:browser.version(),records},null,2)+"\n");
    console.log(records);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
