/* Same-footprint inspection of weapon hardware and the remaining conditional draw paths. */
const {chromium}=require("@playwright/test");
const fs=require("node:fs/promises");
const path=require("node:path");
const assert=require("node:assert/strict");
const [before,after,out]=process.argv.slice(2);

function instrument(source){
  const key="      state: () => g,";
  assert.equal(source.split(key).length,2);
  return source.replace("const QA = false;","const QA = true;")
    .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.rc361Hold) update(dt);')
    .replace(key,key+`
      rc361Weapons(sample){
        SurvivorQA.startModel(194045);
        g.time=sample.time;g.level=24;g.spawnTime=999;g.xpNext=1e9;
        g.milestoneSeen=B.showcase.milestones.map(m=>m.type+":"+m.at);
        g.active={};
        for(const id of sample.ids){
          const evo=EVO.find(row=>id===row[2]);
          const fusion=FUSION.find(row=>id===row[2]);
          if(fusion){
            for(const base of fusion.slice(0,2)){
              const [ ,part,advanced]=EVO.find(row=>row[0]===base);
              g.active[base]=5;g.passive[part]=5;g.evolved[base]=advanced;
            }
            g.fused[id]=true;
          }else if(evo){
            g.active[evo[0]]=5;g.passive[evo[1]]=5;g.evolved[evo[0]]=evo[2];
          }else g.active[id]=3;
        }
        g.p.hp=80;
        if(g.active.shield)g.p.shield=1;
        g.engineering={...g.engineering,salvage:1,plating:3,thrusters:1};
        for(let i=0;i<12;i++){
          const a=i*2.39;const r=75+(i%5)*25;
          SurvivorQA.enemy(["skimmer","ranger","tank"][i%3],Math.cos(a)*r,Math.sin(a)*r,1000);
        }
        setMode("play");updateHud(true);
        return {active:g.active,evolved:g.evolved,fused:g.fused,time:g.time};
      },`);
}
const matrix=[
  {key:"basic-ordnance",ids:["cannon","drone","missile"],time:62},
  {key:"basic-control",ids:["arc","prism","gravity"],time:208},
  {key:"basic-sustain",ids:["blade","shield","repairpod"],time:384},
  {key:"evo-ordnance",ids:["piercebeam","hunterswarm","meteorbarrage","chainstorm"],time:446},
  {key:"evo-control",ids:["spiralsaw","reactiveaegis","kaleidoscope","collapse"],time:609},
  {key:"swarm",ids:["thunderhive"],time:291},{key:"blades",ids:["blastwheel"],time:473},
  {key:"singularity",ids:["eventhorizon"],time:594},{key:"bastion",ids:["ionbastion"],time:786}
];
async function main(){
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const result={};
    for(const [arm,url] of Object.entries({before,after})){
      const page=await browser.newPage({viewport:{width:1280,height:720}});
      const errors=[];page.on("pageerror",error=>errors.push(error.message));
      await page.addInitScript(()=>window.rc361Hold=true);
      await page.route("**/src/game.js",async route=>{
        const response=await route.fetch();
        await route.fulfill({response,body:instrument(await response.text())});
      });
      await page.goto(url+"?lang=en");await page.waitForFunction(()=>SurvivorDemo?.ready());
      await page.evaluate(()=>{
        const art=SurvivorArt;
        const original=art.draw;
        window.rc361Draws={};window.rc361Misses=[];
        art.draw=function(ctx,id,...args){
          if(!Object.hasOwn(art.catalog,id))window.rc361Misses.push(id);
          else window.rc361Draws[id]=art.catalog[id].src;
          return original.call(this,ctx,id,...args);
        };
      });
      result[arm]={};
      for(const row of matrix){
        const evidence=await page.evaluate(row=>{
          window.rc361Draws={};
          const loadout=SurvivorQA.rc361Weapons(row);
          for(let i=0;i<24;i++){SurvivorQA.step(1/20);SurvivorQA.runRender();}
          const g=SurvivorQA.state();
          return {loadout,mode:g.mode,shots:structuredClone(g.metrics.shots),damage:structuredClone(g.metrics.damage),
            paths:structuredClone(window.rc361Draws),unknown:window.rc361Misses.slice()};
        },row);
        assert.deepEqual(evidence.unknown,[]);
        assert.equal(evidence.mode,"play");
        await page.evaluate(()=>Promise.all([...document.images]
          .filter(image=>image.getClientRects().length&&image.getAttribute("src"))
          .map(image=>image.decode())));
        result[arm][row.key]=evidence;
        await page.screenshot({path:path.join(out,arm+"-"+row.key+".png")});
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
    for(const row of matrix){
      const a=result.before[row.key],b=result.after[row.key];
      assert.deepEqual(a.loadout,b.loadout);assert.deepEqual(a.shots,b.shots);assert.deepEqual(a.damage,b.damage);
      for(const key of new Set([...Object.keys(a.paths),...Object.keys(b.paths)])){
        if(!key.startsWith("r2_scene_"))assert.equal(a.paths[key],b.paths[key]);
      }
    }
    await fs.writeFile(path.join(out,"weapons.json"),JSON.stringify({matrix,result},null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
