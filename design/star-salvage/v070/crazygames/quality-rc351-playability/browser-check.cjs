/* Production boot checks and a C2 real-card disclosure fixture. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium,webkit}=require("@playwright/test");
const [url,out,engine="chrome"]=process.argv.slice(2);
const play=engine==="webkit"?webkit:chromium;
const options=engine==="webkit"?{}:{channel:"chrome"};
const picks='[data-pick]';
const ids=["piercebeam","hunterswarm","chainstorm","meteorbarrage","spiralsaw","reactiveaegis","kaleidoscope","collapse",
  "thunderhive","blastwheel","eventhorizon","ionbastion"];
function fixture(source){
  const anchor="      state: () => g,";
  assert.equal(source.split(anchor).length,2);
  return source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
    .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.rc351Hold) update(dt);')
    .replace(anchor,`      state: () => g,
      rc351Cards(known,kind) {
        profile.discoveries={items:known?{piercebeam:{time:151}}:{}};
        g.active={cannon:4};
        g.passive=kind==="survive"?{}:{lens:3};
        g.p.hp=kind==="survive"?38:86;
        g.upgradeSource=null;
        const available=availableUpgrades();
        const selections=kind==="survive"?["lens","shield","armor"]:["cannon","lens","drone"];
        g.presented=selections.map(id=>available.find(option=>option.id===id));
        if (!g.presented.every(isLegalUpgrade))throw Error("Nonlegal presentation");
        setMode("upgrade");renderUpgrades(true);
      },`);
}
(async()=>{
  const browser=await play.launch(options);
  try{
    const pages=[];
    for(const [width,height] of [[1280,720],[821,462],[390,844]]){
      const errors=[];
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:width<500?2:1,hasTouch:width<500,isMobile:width<500});
      page.on("pageerror",e=>errors.push(e.message));
      page.on("response",r=>{if(r.status()>=400&&new URL(r.url()).origin===new URL(url).origin)errors.push(r.url());});
      await page.route("**/src/game.js",async route=>{
        const response=await route.fetch();
        await route.fulfill({response,body:fixture(await response.text())});
      });
      await page.goto(url+"?lang=en");
      await page.waitForFunction(()=>SurvivorDemo?.ready());
      await page.evaluate(()=>window.rc351Hold=true);
      await page.locator("#startBtn").click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      async function view(known,kind){
        await page.evaluate(([known,kind])=>SurvivorQA.rc351Cards(known,kind),[known,kind]);
        const cards=await page.locator("#upgradeList "+picks).evaluateAll(nodes=>nodes.map(el=>{
          const tip=el.querySelector(".rc351-tip");
          const bounds=tip?.getBoundingClientRect();
          const visible=Boolean(bounds?.height && bounds.bottom<=window.innerHeight &&
            bounds.right<=window.innerWidth &&
            el.contains(document.elementFromPoint(bounds.left+2,bounds.top+2)));
          return {id:el.querySelector(".ico [data-rc32-id]")?.dataset.rc32Id,
            hint:tip?.innerText,visible,img:[...el.querySelectorAll('[data-rc32-id]')].map(img=>img.dataset.rc32Id),
            unknown:el.querySelectorAll(".rc3-unknown").length,width:el.getBoundingClientRect().width,
            placement:bounds&&[bounds.left,bounds.top,bounds.right,bounds.bottom]};
        }));
        assert(cards.length===3&&cards.every(v=>v.width>0&&v.width<=width));
        const contents=JSON.stringify(cards);
        for(const id of ids)if(!known||id!=="piercebeam")assert(!contents.includes(id),id);
        return cards;
      }
      const unknown=await view(false,"recipe");
      if(!unknown.some(x=>x.visible))await page.screenshot({path:out+"-geometry.png"});
      assert(unknown.some(x=>x.unknown)&&unknown.some(x=>x.visible&&x.hint?.includes("firepower")),
        JSON.stringify({width,height,unknown}));
      const known=await view(true,"recipe");
      assert(known.some(x=>x.visible&&x.hint?.includes("4/5 · 3/5")&&x.img.includes("piercebeam")));
      if(width===821)await page.screenshot({path:out+"-known.png"});
      const defense=await view(false,"survive");
      assert(defense.filter(x=>x.hint?.includes("defence")).length===2);
      assert(defense.some(x=>x.visible&&x.hint?.includes("defence")));
      if(width===821)await page.screenshot({path:out+"-defense.png"});
      const old=await page.evaluate(()=>SurvivorDemo.state().active);
      await page.locator('#upgradeList [data-pick="1"]').click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      assert.equal(await page.evaluate(()=>SurvivorDemo.state().active.shield),1);
      assert.deepEqual(errors,[]);
      pages.push({width,height,unknown,known,defense,old,picked:"shield"});
      await page.close();
    }
    await fs.writeFile(out+".json",JSON.stringify({engine,version:browser.version(),pages},null,2)+"\n");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
