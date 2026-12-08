/* Drive fresh defaults with real keyboard input and actual offers. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createRequire}=require("node:module");
const [url,output,route,record]=process.argv.slice(2);
const upstream=path.resolve(__dirname,"../quality-rc3311-ev05/test-route.cjs");
const localRequire=createRequire(upstream);
const root=path.resolve(__dirname,"../../../../../prototypes/salvage-survivor-demo");
const {routes}=localRequire(root+"/international/crazygames-round2-growth-probe.cjs");
const selection=routes.find(item=>item.id===route);
assert(selection);
const focus=selection.actives[Number(route==="blastwheel"||route==="ionbastion")];
const focusPassive=selection.passives[selection.actives.indexOf(focus)];
let script=fs.readFileSync(upstream,"utf8");
function change(before,after) {
  assert.equal(script.split(before).length,2,before);
  script=script.replace(before,after);
}
change('const core = "../../../../../prototypes/salvage-survivor-demo";','const core=config.root;');
change('row.id === "blastwheel"','row.id === config.selection.id');
change('const bladeFirst = process.env.EV05_BLADE_FIRST==="1";','const bladeFirst=true;');
change('await page.evaluate(({route,weapons,affinity,pilot,inputDirections,bladeFirst}) => {',
 'await page.evaluate(({route,weapons,affinity,pilot,inputDirections,bladeFirst,focus,focusPassive}) => {');
change('},{route,weapons,affinity,pilot,inputDirections,bladeFirst});','},{route,weapons,affinity,pilot,inputDirections,bladeFirst,focus:config.focus,focusPassive:config.focusPassive});');
change('row.value==="blade"','row.value===focus');
change('focus.value = "blade";','focusElement.value = focus;');
change('const focus = document.querySelector("[data-growth-route]");','const focusElement = document.querySelector("[data-growth-route]");');
change('&& focus && [...focus.options]', '&& focusElement && [...focusElement.options]');
change('focus.dispatchEvent','focusElement.dispatchEvent');
change('row.id==="spiralsaw" || row.id==="blastwheel"','route.evolutions.includes(row.id) || row.id===route.id');
change('!g.evolved.blade && !g.fused.blastwheel','!g.evolved[focus] && !g.fused[route.id]');
change('row.id==="blade" || (row.id==="magnet" && g.active.blade)','row.id===focus || (row.id===focusPassive && g.active[focus])');
change('grant.id==="blade" || grant.id==="magnet"','grant.id===focus || grant.id===focusPassive');
change('EV05 and Blast Wheel are taken when legally offered.','An offered route evolution or fusion is preferred; rates cannot generalize from these seeds.');
change('const report={url,bladeFirst','const report={url,route:config.selection.id,bladeFirst');
if(record) {
  fs.mkdirSync(record,{recursive:true});
  change('    const observations = [];',`    const media=config.record;
    const shot=file=>page.screenshot({path:path.join(media,file)});
    await page.evaluate(()=>SurvivorQA.runRender());await shot("start.png");
    let captured=false;
    const observations=[];`);
  change('      let pending;','      let pending;\n      const seen=new Set();');
  change('      function advance() {','      function advance(seconds=.35,film=false) {');
  change('          pending = {...view(),',`          const option=g.presented[index];
          const marker=option.kind==="active"&&option.id===focus ? "rank-"+option.level :
            route.evolutions.includes(option.id)||option.id===route.id ? option.id : "";
          if(marker&&!seen.has(marker)&&!film){seen.add(marker);return "offer-"+marker;}
          pending = {...view(),`);
  change('        SurvivorQA.step(.35);','        SurvivorQA.step(seconds);');
  change('      if (status==="results" || status==="limit") break;',`      if(status.startsWith("offer-"))await shot(status+".png");
      if(status==="gate")await shot("continue.png");
      if(row.fused[config.selection.id]&&!captured){
        captured=true;
        await page.waitForFunction(()=>!SurvivorDemo.saving());
        const before=await page.evaluate(()=>routeProbe.view().time);
        for(let frame=0;frame<264;frame++){
          const target=before+(frame+1)/24;
          await page.evaluate(async target=>{
            let attempts=0;
            while(routeProbe.view().time<target-1e-8&&attempts++<80) {
              const status=routeProbe.advance(Math.min(1/24,target-routeProbe.view().time),true);
              if(status==="wait")await new Promise(resolve=>setTimeout(resolve,12));
              else if(status==="results")throw Error("Ordinary capture ended before 11s");
            }
            if(routeProbe.view().time<target-1e-8)throw Error("Ordinary frame failed to advance");
            SurvivorQA.runRender();
          },target);
          await shot(String(frame).padStart(4,"0")+".png");
        }
      }
      if(status==="results"||status==="limit"){
        await page.waitForFunction(()=>!SurvivorDemo.saving());
        await page.evaluate(()=>SurvivorQA.runRender());await shot("finish.png");break;
      }`);
}
new Function("require","config",script)(localRequire,{root,record,selection,focus,focusPassive});
