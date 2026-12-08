/* Extend the previous deterministic real-browser recording harness. No hook ships in the game. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createRequire}=require("node:module");
const upstream=path.resolve(__dirname,"../quality-rc347-fusion-mixed/capture-mixed.cjs");
const requireUpstream=createRequire(upstream);
const sets={
  ...requireUpstream("./scenes.json"),
  blastPreview:{label:"爆裂刃环单武器预览",fusions:["blastwheel"],count:26,time:436,seed:1173},
  prism:{label:"折跃棱镜",bases:["prism"],count:18,time:436,seed:1173,fusions:[]},
  crown:{label:"万花星阵",evolutions:["prism"],count:18,time:436,seed:1173,fusions:[]},
  singularity:{label:"星环奇点",fusions:["eventhorizon"],count:18,time:436,seed:1173},
  starterA:{label:"九件基础武器 · 直射、导弹、护盾、维修",bases:["drone","arc","missile","shield","repairpod"],fusions:[],count:18,time:200,seed:619},
  starterB:{label:"九件基础武器 · 旋刃、折射、引力",bases:["blade","prism","gravity"],fusions:[],count:18,time:200,seed:619},
  evolvedA:{label:"八件进化武器 · 火力组",evolutions:["cannon","drone","arc","missile"],fusions:[],count:23,time:396,seed:979},
  evolvedB:{label:"八件进化武器 · 防护与控制组",evolutions:["blade","shield","prism","gravity"],fusions:[],count:23,time:396,seed:979},
  mixedBuild:{label:"六槽跨阶段混装",fusions:["thunderhive"],evolutions:["prism"],bases:["missile","shield","blade"],count:26,time:514,seed:1997},
};
let js=fs.readFileSync(upstream,"utf8");
function replace(before,after) {
  assert.equal(js.split(before).length,2,before);
  js=js.replace(before,after);
}
replace('const scenes=require("./scenes.json");', 'const scenes=config.scenes;');
replace('const BUILD="0.7.0-rc3.4.6-b";','const BUILD=process.env.RC348_PARENT?"0.7.0-rc3.4.6-b":"0.7.0-rc3.4.8";');
replace('const SIZES=[[1280,720],[821,462]];',
  'const SIZES=process.env.RC348_SIZES?JSON.parse(process.env.RC348_SIZES):[[1280,720],[821,462]];');
replace('if(scene.extra){', `await page.evaluate(()=>window.mixUseEarned=true);
  for (const base of scene.bases||[]) {
    const levels=await page.evaluate(id=>SurvivorQA.mixPrepare("active",id),base);
    prerequisites.push({kind:"active",id:base,levels});
  }
  for (const base of scene.evolutions||[]) {
    const passive=await page.evaluate(id=>SurvivorQA.mixEvoSupport(id),base);
    for (const [kind,id] of [["active",base],["passive",passive]]) {
      const levels=await page.evaluate(([kind,id])=>SurvivorQA.mixPrepare(kind,id),[kind,id]);
      prerequisites.push({kind,id,levels});
    }
    await claim(evolutions[base],"evo");
  }
  if(scene.extra){`);
replace('        const boss=spawnEnemy("boss");\n        if(!boss)',`        if(kind==="evo"&&g.bossRewards.ids.length&&window.mixUseEarned){
          g.upgradeGrace=0;
          awardXP(g.xpNext-g.xp);
          const position=g.presented.findIndex(c=>c.kind===kind&&c.id===id&&isLegalUpgrade(c));
          if(position>=0)return {index:position,source:"level",reward:null,offered:g.presented.map(c=>c.id),missing:[]};
          // Fusion setup should continue to use boss-earned rewards.
          throw Error("Expected earned evolution "+id+" / "+g.presented.map(c=>c.id));
        }
        const boss=spawnEnemy("boss");
        if(!boss)`);
replace('reward.source==="boss"&&reward.missing.every(Boolean)',
  '["boss","level"].includes(reward.source)&&reward.missing.every(Boolean)');
replace('      mixSlotLimit(id){','      mixEvoSupport(id){return EVO.find(row=>row[0]===id)[1];},\n      mixSlotLimit(id){');
replace('const ids=[...Object.keys(load.load.active),...scene.fusions].sort();',
  'const ids=[...Object.keys(load.load.active).filter(id=>!load.load.evolved[id]),...Object.values(load.load.evolved),...scene.fusions].sort();');
replace('    const hud=await icons(page,"#loadout",ids);',`    const hud=await icons(page,"#loadout",ids);
    const viewport=await page.evaluate(()=>{
      const rect=id=>{const b=document.getElementById(id).getBoundingClientRect();return [b.x,b.y,b.width,b.height];};
      const canvas=document.querySelector("canvas");
      const bounding=canvas.getBoundingClientRect();
      const ids=["pauseBtn","bossBar","encounterNotice","r5Threat","hpLabel","loadout"];
      return {assets:[SurvivorArt.loaded(),Object.keys(SurvivorArt.catalog).length],
        canvas:[canvas.width,canvas.height,bounding.width,bounding.height,devicePixelRatio],
        panels:Object.fromEntries(ids.map(id=>[id,rect(id)]))};
    });
    assert.equal(viewport.assets[0],viewport.assets[1]);
    assert(hud.every(icon=>icon.box[0]>=0 && icon.box[1]>=0 && icon.box[2]<=width && icon.box[3]<=height));
    if(!process.env.RC348_PARENT)assert(hud.every(icon=>icon.pixels===24&&Math.abs(icon.display[0]-icon.display[1])<.5));
    assert.deepEqual(await page.evaluate(async()=>{
      const ids=SurvivorBuild.iconScope;
      const failures=[];
      await Promise.all(ids.flatMap(id=>[16,24,32,64,96,128].map(async size=>{
        const image=new Image();
        image.src="./assets/rc32/"+id+"-"+size+".png";
        try {await image.decode(); if(image.naturalWidth!==size||image.naturalHeight!==size)failures.push(image.src);}
        catch {failures.push(image.src);}
      })));
      return failures;
    }),[]);`);
replace('\n    if(job==="perf"){',`
    if(job==="surface"){
      await fs.mkdir(out,{recursive:true});
      await page.screenshot({path:path.join(out,key+"-"+width+"-"+height+"-"+engine+".png")});
      const toggle=page.locator("#pauseBtn");
      assert(await toggle.isEnabled());
      return {size,viewport,hud,pause};
    }
    if(job==="perf"){`);
replace('      const samples=await page.evaluate(()=>window.mixTiming);',
  '      const {samples,heap}=await page.evaluate(()=>({samples:window.mixTiming,heap:performance.memory?.usedJSHeapSize??null}));');
replace('return {size,samples,frameP95:', 'return {size,viewport,heap,samples,frameP95:');
replace('review:"RC3.4.7"','review:"RC3.4.8"');
replace('      if(job==="perf"){','      if(job==="perf"||job==="surface"){');
replace('const [full,compact]=results;', 'const [full,compact=full]=results;');
replace('deviceScaleFactor:1});','deviceScaleFactor:width<500?2:1, hasTouch:width<500, isMobile:width<500, reducedMotion:process.env.RC348_QUIET?"reduce":"no-preference"});');
replace('const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});',
  'const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:engine==="edge"?"msedge":"chrome"});');
replace('    assert.equal(first.enemies.length,scene.count);',
  '    assert.equal(first.enemies.length,scene.count,JSON.stringify({key,seed:scene.seed,first}));');
replace("      mixSetup(){",`      mixShieldCard(){
        const card=availableUpgrades().find(c=>c.kind==="active"&&c.id==="shield");
        if(!card||!isLegalUpgrade(card))throw Error("Missing legal shield card");
        g.presented=[card];setMode("upgrade");renderUpgrades(true);
        return card.level;
      },
      mixSetup(){`);
replace('    const load=await equip(page,scene);',`    if(job==="growth"){
      const folder=path.join(out,"shield-"+width);
      await fs.mkdir(folder,{recursive:true});
      await page.evaluate(()=>SurvivorQA.mixSetup());
      const stages=[];
      for(let rank=1;rank<=6;rank++){
        let award;
        if(rank<=5){
          award=await page.evaluate(()=>SurvivorQA.mixShieldCard());
          assert.equal(award,rank);
          await page.locator('#upgradeList [data-pick="0"]').click();
        }else{
          await page.evaluate(()=>SurvivorQA.mixPrepare("passive","armor"));
          const offer=await page.evaluate(()=>SurvivorQA.mixReward("reactiveaegis","evo"));
          assert.equal(offer.source,"boss");
          assert(offer.index>=0);
          award="reactiveaegis";
          await page.locator('#upgradeList [data-pick="'+offer.index+'"]').click();
        }
        await waitMode(page,"play");
        const {active,evolved}=await page.evaluate(()=>SurvivorQA.mixState());
        const load={active,evolved};
        assert.equal(load.active.shield,Math.min(rank,5));
        if(rank===6)assert.equal(load.evolved.shield,award);
        await page.evaluate(([fixture,stage])=>SurvivorQA.mixStage({...fixture,time:98+stage*2},"shield"),[scene,rank]);
        await page.screenshot({path:path.join(folder,"stage-"+rank+".png")});
        await page.evaluate(()=>SurvivorQA.mixNeedle(0));
        for(let frame=0;frame<44;frame++){
          await page.evaluate(()=>{SurvivorQA.step(1/24);SurvivorQA.mixPaint();});
          await page.screenshot({path:path.join(folder,String((rank-1)*44+frame).padStart(4,"0")+".png")});
        }
        const outcome=await page.evaluate(()=>SurvivorQA.mixState());
        assert(outcome.blocks>0);
        stages.push({award,load,blocks:outcome.blocks,damage:outcome.damage,cooldown:outcome.player[5]});
      }
      return {size,stages,complete:true};
    }
    const load=await equip(page,scene);`);
replace('      if(job==="perf"||job==="surface"){','      if(job==="perf"||job==="surface"||job==="growth"){');
sets.shieldGrowth={label:"反应壁垒全等级隔离验证",fusions:[],count:10,time:98,seed:601,boss:false};
replace('    const folder=path.join(out,`${key}-${width}`);',`    if(job==="audit"){
      return {size,viewport,hud,draw:await page.evaluate(()=>{
        const ctx=document.querySelector("canvas").getContext("2d");
        const original={image:ctx.drawImage,text:ctx.fillText};
        const atlas={},frames=[];
        let labels;
        const tracked=new Set(["rc327_prism","rc327_crystal","ev07_node","ev07_crystal","fu03_node","fu03_bolt","fu03_ring","fu03_iris"]);
        const byPath=Object.fromEntries(Object.entries(SurvivorArt.catalog).filter(([id])=>tracked.has(id)).map(
          ([id,entry])=>[new URL(entry.src,location.href).pathname,id]));
        ctx.drawImage=function(img,...coords){
          const path=img.src?new URL(img.src).pathname:null;
          const id=byPath[path];
          if(id&&coords.length===8){
            const point={source:path,native:[img.width,img.height],sprite:[coords[2],coords[3]],
              canvas:[coords[6],coords[7]],alpha:this.globalAlpha,smoothing:this.imageSmoothingEnabled,
              rotated:Math.abs(this.getTransform().b)>.001,pixels:SurvivorArt.catalog[id].sha256};
            const row=atlas[id]??={calls:0,sample:point,minAlpha:1,maxAlpha:0,rotated:0};
            row.calls++;row.minAlpha=Math.min(row.minAlpha,point.alpha);row.maxAlpha=Math.max(row.maxAlpha,point.alpha);
            row.rotated+=Number(point.rotated);
          }
          return original.image.call(this,img,...coords);
        };
        ctx.fillText=function(text,x,y,...args){
          if(/^\\d+(?: ·\\d+)?$/.test(String(text))&&this.font.includes("monospace")&&this.fillStyle!=="#11101e"&&this.fillStyle!=="#17172b")
            labels.push([String(text),x,y]);
          return original.text.call(this,text,x,y,...args);
        };
        try {
          for(let i=0;i<132;i++){
            SurvivorQA.step(1/24);labels=[];SurvivorQA.mixPaint();frames.push(labels);
          }
        }finally{ctx.drawImage=original.image;ctx.fillText=original.text;}
        return {atlas,labels:{counts:frames.map(a=>a.length),peak:Math.max(...frames.map(a=>a.length)),
                             at117:frames[28],combined:frames.flat().filter(a=>a[0].includes(" ·")).length}};
      })};
    }
    const folder=path.join(out,\`\${key}-\${width}\`);`);
replace('      if(job==="perf"||job==="surface"||job==="growth"){',
  '      if(job==="perf"||job==="surface"||job==="growth"||job==="audit"){');
const selection=process.env.RC348_SCENES?.split(",");
for(const [key,scene] of Object.entries(sets)){
  scene.boss=Boolean(scene.boss);
  if(selection&&!selection.includes(key))delete sets[key];
}
new Function("require","config",js)(requireUpstream,{scenes:sets});
