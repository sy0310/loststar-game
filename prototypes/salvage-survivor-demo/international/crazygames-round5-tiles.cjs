/* Compare actual Canvas pixels at a tile joint, without touching the combat state. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("@playwright/test");
const [before,after,out]=process.argv.slice(2);
assert(before && after && out);
const hook=`
  window.R5SceneProbe=()=>{
    g.time=368;
    g.camera.x=0; g.camera.y=1100;
    background();
    const width=canvas.width,height=canvas.height;
    const pixels=ctx.getImageData(0,0,width,height).data;
    const scores=[];
    // At this camera the far tile joint falls at row 473 or 477 for the two quantization steps.
    for(let row=468;row<=482;row++){
      let contrast=0;
      for(let x=width*.35|0;x<(width*.78|0);x++){
        for(let c=0;c<3;c++){
          const index=(row*width+x)*4+c;
          contrast+=Math.abs(pixels[index]-(pixels[index-width*4]+pixels[index+width*4])/2);
        }
      }
      scores.push([row,contrast/(3*((width*.78|0)-(width*.35|0)))]);
    }
    return {width,height,peak:scores.reduce((best,row)=>row[1]>best[1]?row:best),scores,image:canvas.toDataURL()};
  };
`;

async function main(){
  await fs.mkdir(out);
  const browser=await chromium.launch({channel:"chrome"});
  const result={browser:browser.version(),scope:"Actual scene renderer in a native browser. Isolated scene fixture uses a fixed camera and game time.",cases:[]};
  try {
    for(const [label,url] of [["before",before],["after",after]]){
      const context=await browser.newContext({viewport:{width:907,height:510},deviceScaleFactor:1});
      const page=await context.newPage();
      await page.route("**/src/game.js",async request=>{
        const response=await request.fetch(), body=await response.text();
        const marker="  function background() {";
        assert(body.includes(marker));
        await request.fulfill({response,body:body.replace(marker,hook+marker)});
      });
      await page.goto(url,{waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>SurvivorDemo.ready(),null,{timeout:60000});
      await page.locator("#startBtn").click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
      const {image,...probe}=await page.evaluate(()=>R5SceneProbe());
      await fs.writeFile(path.join(out,label+".png"),Buffer.from(image.split(",")[1],"base64"));
      result.cases.push({label,build:await page.evaluate(()=>SurvivorBuild),...probe});
      await context.close();
    }
    assert(result.cases[0].peak[1] > result.cases[1].peak[1]*1.5,
      JSON.stringify(result.cases.map(x=>x.peak)));
    result.status="PASS";
  } catch(error){result.error=String(error);result.status="FAIL";throw error;}
  finally{
    await browser.close();
    await fs.writeFile(path.join(out,"tiles.json"),JSON.stringify(result,null,2)+"\n");
  }
}

main().catch(error=>{console.error(error);process.exitCode=1;});
