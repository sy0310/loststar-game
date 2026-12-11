/* Reuse the reviewed ordinary-run pilot, recording its real fusion offer and subsequent battle. */
const assert=require("node:assert/strict");
const {spawnSync}=require("node:child_process");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const [url,report,media]=process.argv.slice(2);
const core=path.resolve(__dirname,"../../../../../prototypes/salvage-survivor-demo");
const pilot=path.join(__dirname,"../quality-rc3311-ev05/test-route.cjs");
let code=fs.readFileSync(pilot,"utf8");
function edit(before,after){
  assert.equal(code.split(before).length,2,before);
  code=code.replace(before,after);
}
edit('const core = "../../../../../prototypes/salvage-survivor-demo";',`const core=${JSON.stringify(core)};`);
code=code.replaceAll("blastwheel","ionbastion").replaceAll("spiralsaw","reactiveaegis")
  .replaceAll('"blade"','"shield"').replaceAll('"magnet"','"armor"');
edit('    const observations = [];',`    const media=${JSON.stringify(path.resolve(media))};
    const shot=(file)=>page.screenshot({path:media+"/"+file});
    await page.evaluate(()=>SurvivorQA.runRender());
    await shot("start.png");
    let captured=false;
    const observations = [];`);
edit('      let pending;','      let pending;\n      let showedFusion=false;');
edit('      function advance() {','      function advance(seconds=.35) {');
edit('          pending = {...view(),',`          if(g.presented[index].id==="ionbastion"&&!showedFusion){
            showedFusion=true;
            return "filmOffer";
          }
          pending = {...view(),`);
edit('        SurvivorQA.step(.35);','        SurvivorQA.step(seconds);');
edit('      if (status==="results" || status==="limit") break;',`      if(status==="filmOffer")await shot("offer.png");
      if(row.fused.ionbastion&&!captured){
        captured=true;
        await page.waitForFunction(()=>!SurvivorDemo.saving());
        const before=await page.evaluate(()=>routeProbe.view().time);
        for(let i=0;i<132;i++){
          const target=before+(i+1)/24;
          const advanced=await page.evaluate(target=>{
            let count=0;
            while(routeProbe.view().time<target-1e-8 && count++<6){
              const result=routeProbe.advance(Math.min(1/24,target-routeProbe.view().time));
              if(result==="wait"||result==="results")return result;
            }
            SurvivorQA.runRender();
            return "captured";
          },target);
          if(advanced==="wait")await page.waitForFunction(()=>!SurvivorDemo.saving());
          if(advanced==="results")throw Error("Ordinary capture ended early");
          await shot(String(i).padStart(4,"0")+".png");
        }
      }
      if (status==="results" || status==="limit") break;`);
edit('    return {seed,initial,status,observations,final};','    return {seed,initial,status,observations,final,captured};');
edit('EV05 and Blast Wheel are taken when legally offered.','Starship Bastion and Reactive Aegis are taken when legally offered.');
fs.mkdirSync(media,{recursive:true});
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),"bastion-mixed-"));
try{
  const file=path.join(scratch,"pilot.cjs");
  fs.writeFileSync(file,code);
  const task=spawnSync(process.execPath,[file,url,report],{stdio:"inherit",
    env:{...process.env,EV05_SEEDS:process.env.MIX_FRESH_SEED||"601",EV05_BLADE_FIRST:"1"}});
  if(task.error)throw task.error;
  process.exitCode=task.status??1;
}finally{fs.rmSync(scratch,{recursive:true,force:true});}
