const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const [address,output,engine="chrome"]=process.argv.slice(2);
const weaponNames=["cannon","drone","arc"];

(async()=>{
  const browser=await (engine==="webkit"?webkit:chromium).launch(engine==="chrome"?{channel:"chrome"}:
    engine==="edge"?{executablePath:process.env.RC322_EDGE}:{});
  const result=[];
  const viewports=engine==="chrome"?[{width:1280,height:720},{width:390,height:844}]:[{width:821,height:462}];
  try {
    for (const viewport of viewports) {
      const context=await browser.newContext({viewport,isMobile:viewport.width===390,hasTouch:viewport.width===390});
      const page=await context.newPage();
      const failures=[];
      page.on("pageerror",error=>failures.push(error.message));
      page.on("response",response=>{
        if (response.status()>=400 && new URL(response.url()).origin===new URL(address).origin)
          failures.push(response.status()+" "+response.url());
      });
      await page.goto(address+"?lang=en");
      await page.waitForFunction(()=>window.SurvivorDemo?.ready());
      assert.equal(await page.evaluate(()=>SurvivorDemo.artCount()),175);
      const openArchive=page.locator("#rc3HomeArchive");
      await openArchive.click();
      await page.locator('[data-pane="rc3ArchiveArms"]').click();
      const samples=[];
      for (const weapon of weaponNames) {
        await page.locator("#rc3ArchiveArms button").filter({has:page.locator(`img[src*="/${weapon}-"]`)}).click();
        const detail=page.locator("#rc31ArchiveDetail");
        const image=detail.locator(`img[src*="/rc32/${weapon}-96.png"]`);
        await image.evaluate(node=>node.decode());
        await detail.locator("summary").click();
        const video=detail.locator("video");
        await video.evaluate(node=>node.play());
        await page.waitForFunction(()=>document.querySelector("#rc31ArchiveDetail video")?.currentTime>.25);
        const sample=await video.evaluate(node=>({file:node.currentSrc.split("/").pop(),width:node.videoWidth,
          height:node.videoHeight,duration:node.duration}));
        assert.equal(sample.file,`starter-${weapon}.mp4`);
        assert(sample.width>0 && sample.duration>2);
        if (engine==="chrome" && weapon==="arc") {
          await page.waitForFunction(()=>document.querySelector("#rc31ArchiveDetail video")?.currentTime>2.3);
          await video.evaluate(node=>node.pause());
          await page.screenshot({path:path.join(output,`archive-arc-${viewport.width}.png`)});
        }
        samples.push(sample);
      }
      await page.locator('[data-pane="r3Fusions"]').click();
      assert.equal(await page.locator("#r3Fusions .rc3-unknown").count(),4);
      assert.equal(await page.locator("#r3Fusions .rc3-unknown img,#rc31ArchiveDetail video").count(),0);
      await page.locator("#r3ArchiveClose").click();
      await page.locator("#dockBtn").click();
      await page.locator("#chooseLaunchBtn").click();
      await page.locator('[data-launch-weapon="arc"]').click();
      const startVideo=page.locator('#launchPicker video[src$="starter-arc.mp4"]');
      await startVideo.locator("xpath=../summary").click();
      await startVideo.evaluate(node=>node.play());
      await page.waitForFunction(()=>document.querySelector('#launchPicker video[src$="starter-arc.mp4"]')?.currentTime>.25);
      assert.deepEqual(failures,[]);
      result.push({viewport,samples,arcLaunchPlayback:true,unknownFusions:4});
      await context.close();
    }
    await fs.writeFile(path.join(output,`archive-${engine}.json`),JSON.stringify({
      engine,version:browser.version(),viewports:result
    },null,2)+"\n");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
