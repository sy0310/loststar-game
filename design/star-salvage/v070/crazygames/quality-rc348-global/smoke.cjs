/* Production package startup, raster decoding, pause and media, with no test hooks. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium,webkit}=require("@playwright/test");
const [url,report,engine="chrome"]=process.argv.slice(2);
(async()=>{
  const browser=await (engine==="webkit"?webkit.launch():chromium.launch({channel:"chrome"}));
  const failures=[];
  const page=await browser.newPage({viewport:{width:821,height:462}});
  try{
    page.on("pageerror",e=>failures.push(e.message));
    page.on("response",r=>{if(r.status()>=400&&r.url().startsWith(url))failures.push(r.url());});
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>window.SurvivorDemo?.ready());
    const assets=await page.evaluate(async()=>{
      const scope=SurvivorBuild.iconScope;
      const specs=[16,24,32,64,96,128];
      const images=await Promise.all(scope.flatMap(id=>specs.map(async size=>{
        const image=new Image;
        image.src="./assets/rc32/"+id+"-"+size+".png";
        await image.decode();
        if(image.naturalWidth!==size||image.naturalHeight!==size)throw Error(image.src);
        return image.naturalWidth;
      })));
      return {build:SurvivorBuild.version,qaExposed:!!window.SurvivorQA,icons:images.length,
        atlas:[SurvivorArt.loaded(),Object.keys(SurvivorArt.catalog).length]};
    });
    assert.equal(assets.build,"0.7.0-rc3.4.8");
    assert(!assets.qaExposed);
    assert.equal(assets.icons,126);
    assert.equal(assets.atlas[0],assets.atlas[1]);
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    const image=page.locator('#loadout img[src$="cannon-24.png"]');
    await image.waitFor({state:"visible"});
    await image.evaluate(i=>i.decode());
    await page.locator("#pauseBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="pause"&&!SurvivorDemo.saving());
    assert(await page.locator("#resumeBtn").isVisible());
    await page.locator("#resumeBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    const previews=await page.evaluate(async()=>{
      return Promise.all(["blastwheel","eventhorizon"].map(async id=>{
        const video=document.createElement("video");
        video.muted=true;
        video.src="./assets/r3-preview/"+id+"-fusion.mp4";
        await video.play();
        if(video.requestVideoFrameCallback) await new Promise(resolve=>video.requestVideoFrameCallback(resolve));
        const result={id,width:video.videoWidth,height:video.videoHeight,duration:video.duration,decoded:!video.error};
        video.pause();
        return result;
      }));
    });
    assert(previews.every(p=>p.width===640&&p.height===360&&p.duration>=11&&p.decoded));
    assert.deepEqual(failures,[]);
    await fs.writeFile(report,JSON.stringify({engine,version:browser.version(),...assets,previews,prodPause:true},null,2)+"\n");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
