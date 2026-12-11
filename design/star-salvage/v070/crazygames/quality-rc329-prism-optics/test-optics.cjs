/* Inspect the real draw branches during a simultaneous W03 and two-node W07 volley. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("@playwright/test");

async function capture(browser, url, tag, output){
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1});
  const page=await context.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  try {
    await context.addInitScript(()=>{
      const fill=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=array=>{
        if(array instanceof Uint32Array && array.length===1) {
          array[0]=601;
          return array;
        }
        return fill(array);
      };
    });
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch(),original=await response.text();
      let body=original.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.opticHold) update(dt);')
        .replace("      start: reset,",`      start: reset,
        preparePrisms(){
          g.time=94;g.active={arc:3,prism:2};g.passive={};g.fused={};g.evolved={};
          g.enemy=[];g.shots=[];g.arcs=[];g.enemyShots=[];g.beams=[];g.bursts=[];g.rings=[];
          g.spawnTime=1000;g.launchWeapon="cannon";
          g.attackClock={prism:.005,arc:.014};
          for(const [dx,dy] of [[155,-38],[110,68],[179,-83],[189,47]]) {
            const target=spawnEnemy("skimmer");
            if(target) Object.assign(target,{x:g.p.x+dx,y:g.p.y+dy,hp:1000,maxhp:1000,speed:0,fire:999});
          }
          $("toast").classList.remove("visible");
        },
        inspectPrisms(){ return {
          fired:g.metrics.shots.prism,
          contacts:g.metrics.damage.arc||0,
          existingArcObjects:g.arcs.length,
          coilArcs:g.arcs.filter(arc=>window.SurvivorRC321.hasArc(arc)).length,
          crystalReleaseObjects:g.arcs.filter(arc=>arc.core==="#f5dff7"&&arc.color==="#b9a1e8").length,
        };},
        paintPrisms(){updateHud(true);render();},`);
      const chain=/        if \(nodes.length > 1 && energized(?: && !window.SurvivorRC327.basePrism\(g\))?\) \{/;
      assert(chain.test(body));
      body=body.replace(chain,match=>match+"\n          if (window.opticsProbe) window.opticsProbe.nodeLinks++;");
      body=body.replace('      const start = toScreen(arc.x1, arc.y1);',
        '      if(window.opticsProbe && arc.core === "#f5dff7" && arc.color === "#b9a1e8") window.opticsProbe.releaseStrokes++;\n'
        +'      const start = toScreen(arc.x1, arc.y1);');
      assert(body.includes("inspectPrisms")&&body.includes("opticHold")&&body.includes("releaseStrokes"));
      await route.fulfill({response,body});
    });
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    await page.evaluate(()=>window.opticHold=true);
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    const record=await page.evaluate(()=>{
      const qa=SurvivorQA;
      qa.preparePrisms();
      qa.step(.038);
      window.opticsProbe={nodeLinks:0,releaseStrokes:0};
      qa.paintPrisms();
      const result={...qa.inspectPrisms(),...window.opticsProbe};
      window.opticsProbe=null;
      return result;
    });
    await page.screenshot({path:path.join(output,tag+"-cofire.png")});
    assert.deepEqual(errors,[]);
    assert.equal(record.fired,2);
    assert(record.contacts>0 && record.coilArcs>0);
    assert.equal(record.crystalReleaseObjects,2);
    return record;
  } finally {await context.close();}
}

async function main(){
  const [original,a,b,output]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const baseline=await capture(browser,original,"old",output);
    const testA=await capture(browser,a,"a",output);
    const testB=await capture(browser,b,"b",output);
    assert(baseline.nodeLinks>0);
    assert.equal(baseline.releaseStrokes,2);
    for(const cand of [testA,testB]){
      assert.equal(cand.nodeLinks,0);
      assert.equal(cand.releaseStrokes,0);
      assert.deepEqual({...cand,nodeLinks:baseline.nodeLinks,releaseStrokes:baseline.releaseStrokes},baseline);
    }
    await fs.writeFile(path.join(output,"optics-chrome.json"),
      JSON.stringify({baseline,testA,testB},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
