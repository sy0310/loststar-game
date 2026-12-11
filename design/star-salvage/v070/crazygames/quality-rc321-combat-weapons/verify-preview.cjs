const assert=require("node:assert/strict");
const {chromium,webkit}=require("@playwright/test");

(async()=>{
  const [gameAddress,reviewAddress]=process.argv.slice(2);
  for (const type of ["chrome","webkit","edge"]) {
    const browser=await (type==="webkit"?webkit:chromium).launch(type==="chrome"?{channel:"chrome"}:
      type==="edge"?{executablePath:process.env.RC321_EDGE}:{});
    try {
      const context=await browser.newContext({acceptDownloads:true,viewport:{width:1120,height:820}});
      const page=await context.newPage();
      const errors=[];
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto(gameAddress+"?lang=en");
      await page.waitForFunction(()=>SurvivorDemo?.ready());
      const stamp=await page.evaluate(()=>({
        iconSet:SurvivorBuild.iconSet,catalog:SurvivorDemo.artCount(),declared:SurvivorBuild.artCount}));
      assert.equal(stamp.iconSet,"B/B/A");
      assert.equal(stamp.catalog,stamp.declared);
      await page.locator("#dockBtn").click();
      await page.locator("#chooseLaunchBtn").click();
      const played=[];
      for (const weapon of ["cannon","drone","arc"]) {
        if (weapon!=="cannon") await page.locator(`[data-launch-weapon="${weapon}"]`).click();
        const selector=`#launchPicker video[src$="starter-${weapon}.mp4"]`;
        const video=page.locator(selector);
        await video.locator("xpath=../summary").click();
        await video.evaluate(element=>element.play());
        await page.waitForFunction(selector=>document.querySelector(selector).currentTime>.1,selector);
        const info=await video.evaluate(element=>({width:element.videoWidth,height:element.videoHeight,duration:element.duration}));
        assert.deepEqual([info.width,info.height],[640,360]);
        assert(info.duration>3);
        played.push({weapon,...info});
        await video.evaluate(element=>element.pause());
      }
      if (type==="chrome") {
        await page.goto(reviewAddress);
        const images=await page.locator("main img").evaluateAll(async nodes=>{
          await Promise.all(nodes.map(img=>img.decode()));
          return nodes.map(img=>img.naturalWidth);
        });
        assert.deepEqual(images,[1410,1410,1410,1410]);
        assert.equal(await page.locator("select").count(),8);
        await page.locator("select").first().selectOption("B 局部精修");
        await page.reload();
        assert.equal(await page.locator("select").first().inputValue(),"B 局部精修");
        const download=page.waitForEvent("download");
        await page.locator("#export").click();
        assert.equal((await download).suggestedFilename(),"lostship-rc321-combat-review.json");
      }
      assert.deepEqual(errors,[]);
      console.log(JSON.stringify({type,browser:browser.version(),stamp,played}));
    }finally{await browser.close();}
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
