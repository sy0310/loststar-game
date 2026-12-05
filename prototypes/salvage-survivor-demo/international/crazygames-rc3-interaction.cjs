/* Normal restart, UI timing, and lifecycle checks on the exported game. */
const fs=require("node:fs/promises");
const assert=require("node:assert/strict");
const {chromium}=require("@playwright/test");
const [url,out]=process.argv.slice(2);
const ready=page=>page.waitForFunction(()=>SurvivorDemo?.ready());
const mode=(page,expected)=>page.waitForFunction(m=>SurvivorDemo.state()?.mode===m,expected);
const idle=page=>page.waitForFunction(()=>!SurvivorDemo.saving());
const click=(page,sel)=>page.locator(sel).click();
const clock=()=>process.hrtime.bigint();
const elapsed=start=>Number(clock()-start)/1_000_000;
async function main(){
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const context=await browser.newContext({viewport:{width:907,height:510}});
    const page=await context.newPage();
    const errors=[],external=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("request",r=>{if (!r.url().startsWith(url) && !r.url().startsWith("blob:")) external.push(r.url());});
    const entries=[];
    const start=clock();
    await page.goto(url,{waitUntil:"domcontentloaded"});
    await ready(page);
    const readyMs=elapsed(start);
    const resources=await page.evaluate(async ()=>{
      const begin=performance.now();
      const fonts=await Promise.all([document.fonts.load('24px "Fusion Display"','装备 Voyage'),
        document.fonts.load('12px "Fusion Console"','00:03 → +34%')]);
      const fontMs=performance.now()-begin;
      const stage=performance.now();
      const {icons}=await fetch("./assets/rc3/index.json").then(r=>r.json());
      const images=icons.flatMap(icon=>Object.values(icon.files).map(entry=>{
        const img=new Image();img.src="./assets/rc3/"+entry.path;return img.decode();
      }));
      await Promise.all(images);
      return {fontMs,faces:fonts.map(group=>group.length),decoded:images.length,iconBatchMs:performance.now()-stage};
    });
    assert.equal(resources.decoded,84);
    assert.deepEqual(resources.faces,[1,1]);
    const archiveStart=clock();
    await click(page,"#rc3HomeArchive");
    await page.locator("#r3Archive").waitFor({state:"visible"});
    const archiveOpenMs=elapsed(archiveStart);
    await click(page,"#r3ArchiveClose");
    for(let i=0;i<3;i++){
      await click(page,i===0?"#startBtn":"#retryBtn");
      await mode(page,"play");await idle(page);
      const id=await page.evaluate(()=>SurvivorDemo.store().active.id);
      const opened=clock();
      await page.keyboard.press("p");await mode(page,"pause");
      const pauseMs=elapsed(opened);
      await idle(page);
      const resume=clock();
      await click(page,"#resumeBtn");await mode(page,"play");
      const resumeMs=elapsed(resume);
      await mode(page,"upgrade");await idle(page);
      const card=clock();
      await page.locator('#upgradeList [data-pick="0"]').click();await mode(page,"play");
      const cardCommitMs=elapsed(card);
      await idle(page);
      await page.keyboard.press("p");await mode(page,"pause");await idle(page);
      await page.locator("#leaveBtn").evaluate(button=>{button.click();button.click();});
      await mode(page,"results");await idle(page);
      const result=await page.evaluate(()=>({memory:performance.memory?.usedJSHeapSize,
        receipt:SurvivorDemo.store().lastResult,profile:SurvivorDemo.profile(),
        count:SurvivorDemo.store().receipts.length}));
      assert.equal(result.receipt.id,id);
      assert.equal(result.count,i+1);
      assert.equal(result.profile.credits,entries.reduce((sum,row)=>sum+row.scrap,result.receipt.credits));
      entries.push({id,scrap:result.receipt.credits,memory:result.memory,pauseMs,resumeMs,cardCommitMs});
    }
    assert.equal(new Set(entries.map(row=>row.id)).size,3);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    await fs.writeFile(out,JSON.stringify({status:"PASS",browser:browser.version(),viewport:[907,510],readyMs,
      resources,archiveOpenMs,entries,errors,external,timing:"browser actions on one local host; includes Playwright delivery and wait latency"},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
