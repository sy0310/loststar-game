/* Browser-only fixtures capture actual reward, movement, contact and render events. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const {chromium, webkit} = require("@playwright/test");

const [job,out,oldURL,aURL,bURL,engine="chrome"] = process.argv.slice(2);
const builds = [["old",oldURL],["a",aURL],["b",bURL]].filter(([,url])=>url);
const sizes = [[821,462],[907,510],[1280,720],[1920,1080],[390,844]];
const seed = 601;
const ready = page => page.waitForFunction(()=>window.SurvivorDemo?.ready() && !SurvivorDemo.saving());
const mode = (page,name) => page.waitForFunction(value=>SurvivorDemo.state()?.mode===value,name);

function inject(source) {
  const setup = `
      start: reset,
      bwOffer(id) {
        g.time=94;g.enemy=[];
        if(id==="meteorbarrage"){g.active={};g.passive={};}
        const recipe=EVO.find(entry=>entry[2]===id);
        if(recipe){
          g.active[recipe[0]]=activeMaximum();g.passive[recipe[1]]=passiveMaximum();
        }
        const boss=spawnEnemy("boss");hurtEnemy(boss,boss.hp*40,false,"pulse");
        if(!openBossReward()) throw Error("Missing actual boss reward");
        const slot=g.presented.findIndex(card=>card.id===id&&isLegalUpgrade(card));
        const blocked=id==="blastwheel"?["missile","blade"].map(removed=>{
          const evolved={...g.evolved};delete evolved[removed];
          return !availableUpgrades({...g,evolved}).some(card=>card.id===id);
        }):[];
        return {slot,blocked,reward:g.upgradeSource};
      },
      bwTune() {
        g.time=1200;g.level=24;
        const card=availableUpgrades().find(row=>row.id==="r5Tune-blastwheel"&&row.kind==="r5Growth");
        if(!card) throw Error("Missing legal tuning card");
        g.presented=[card];setMode("upgrade");renderUpgrades(true);
      },
      bwStage(kind,dense,delay) {
        g.time=g.r5.phase==="endless"?1200:96;
        if(kind==="base"){g.active={missile:5,blade:5};g.passive={cooler:5,magnet:5};}
        g.p.vx=0;g.p.vy=0;g.p.inv=0;
        g.enemy=[];g.enemyShots=[];g.shots=[];g.beams=[];g.arcs=[];g.rings=[];g.bursts=[];g.salvos=[];
        g.particles=[];g.texts=[];g.hazards=[];g.pickups=[];g.wells=[];g.spawnTime=1000;
        g.celebration=null;g.anomalySeen=true;g.upgradeGrace=30;g.r5.nextSpecial=g.time+50;
        g.encounters.seen=g.encounters.schedule.filter(row=>row.at<=g.time+15).map(row=>row.kind);
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=g.time+15).map(row=>row.type+":"+row.at);
        g.attackClock={};g.metrics.damage={};g.metrics.shots={};
        window.bwTrace={blades:[], blasts:[], hurt:[]};window.bwVisualImpact=[];
        if(!delay)this.bwEnemies(dense);
        $("toast").classList.remove("visible");updateHud(true);render();
      },
      bwEnemies(dense) {
        const offsets=[[87,24],[140,39],[178,32],[190,98],[164,-94],[87,-50],[68,-109],
          [-77,-55],[-120,-107],[-160,28],[-110,64],[-151,112],[-72,85],
          [38,131],[-10,147],[114,122],[-210,-64],[214,-42]];
        if(dense)for(let i=0;i<20;i++){
          const heading=i*2.399963,radius=85+(i%5)*27;
          offsets.push([Math.cos(heading)*radius,Math.sin(heading)*radius]);
        }
        for(const [x,y] of offsets){
          const enemy=spawnEnemy("skimmer");
          if(!enemy)break;
          Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,speed:dense?9:11,fire:999,hp:12000,maxhp:12000});
        }
      },
      bwMove(i) {
        g.keys=i>=54&&i<67?{arrowright:true}:i>=103&&i<117?{arrowdown:true}:
          i>=149&&i<166?{arrowleft:true}:i>=205&&i<221?{arrowup:true}:{};
      },
      bwGate(){g.time=900;return r5ReachGate();},
      bwState(){
        const point=toScreen(g.p.x,g.p.y);
        const radius=bladeRadius();
        const nodes=Array.from({length:g.fused.blastwheel?8:0},(_,index)=>{
          const a=g.time*2.7+(index*T)/8;
          return [point.x+Math.cos(a)*radius,point.y+Math.sin(a)*radius,a];
        });
        return {time:g.time,mode:g.mode,seed:g.seed,visualSeed:g.visualSeed,player:[g.p.x,g.p.y,g.p.hp,g.p.shield],
          active:{...g.active},evolved:{...g.evolved},fused:{...g.fused},radius,nodes,damage:{...g.metrics.damage},
          shotCount:{...g.metrics.shots},upgrades:{...g.r5.upgrades},cooldowns:{...g.attackClock},
          enemies:g.enemy.map(row=>[row.id,row.x,row.y,row.hp,row.bladeAt,row.radius]),
          rings:g.rings.map(row=>[row.x,row.y,row.to,row.t]),shots:g.shots.map(row=>[row.kind,row.x,row.y,row.damage]),
          wells:g.wells.map(row=>[row.x,row.y,row.radius,row.t])};
      },
      bwProject:toScreen,`;
  function swap(before,after) {
    assert.equal(source.split(before).length,2,before);
    source=source.replace(before,after);
  }
  swap("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA");
  swap('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.bwHold) update(dt);');
  swap("      start: reset,",setup);
  swap('            enemy.bladeAt = g.time + (g.evolved.blade ? 0.2 : 0.26);', `
            if(window.bwTrace && g.fused.blastwheel)bwTrace.blades.push({
              time:g.time,enemy:enemy.id,prior:enemy.bladeAt,dist:Math.hypot(enemy.x-x,enemy.y-y),
              enemyRadius:enemy.radius,x,y,index,count,radius,heading
            });
            enemy.bladeAt = g.time + (g.evolved.blade ? 0.2 : 0.26);`);
  swap('    ring(x, y, radius, color, 0.32);',`
    if(window.bwTrace && source==="blastwheel")bwTrace.blasts.push({time:g.time,x,y,radius,damage});
    ring(x, y, radius, color, 0.32);`);
  swap('    enemy.hp -= damage;',`
    if(window.bwTrace && source==="blastwheel")bwTrace.hurt.push({time:g.time,id:enemy.id,amount:actual});
    enemy.hp -= damage;`);
  if(job==="perf")swap("    render();\n    raf = requestAnimationFrame(loop);",`
    const started=performance.now();
    render();
    if(window.bwTiming)bwTiming.push([elapsed*1000,performance.now()-started,g.enemy.length]);
    raf = requestAnimationFrame(loop);`);
  return source;
}

async function open(browser,url,size,reduce) {
  const [width,height]=size;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,
    hasTouch:width===390,isMobile:width===390,reducedMotion:reduce?"reduce":"no-preference"});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400 && new URL(response.url()).origin===new URL(url).origin)errors.push(response.url());
  });
  await page.addInitScript(seed=>{
    const original=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=array=>{
      if(array instanceof Uint32Array && array.length===1){array[0]=seed;return array;}
      return original(array);
    };
  },seed);
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:inject(await response.text())});
  });
  await page.goto(url);
  await ready(page);
  await page.evaluate(()=>window.bwHold=true);
  await page.locator("#startBtn").click();
  await mode(page,"play");
  await ready(page);
  return {page,errors};
}

async function icon(region,tag,sizes) {
  return region.locator('img[src*="blastwheel-"]').first().evaluate(async (node,{tag,sizes})=>{
    await node.decode();
    const src=node.currentSrc.split("/").slice(-2).join("/");
    const match=/^rc3(2?)\/blastwheel-(\d+)\.png$/.exec(src);
    if(!match || Boolean(match[1])!==(tag!=="old") || node.naturalWidth!==Number(match[2]) ||
       tag!=="old"&&!sizes.includes(node.naturalWidth)) throw Error("Unexpected icon "+src);
    return src;
  },{tag,sizes});
}

async function award(page,tag,id,shot) {
  const offer=await page.evaluate(id=>SurvivorQA.bwOffer(id),id);
  assert.equal(offer.reward.kind,"boss");
  assert(offer.slot>=0 && offer.blocked.every(Boolean),JSON.stringify(offer));
  const button=page.locator(`#upgradeList [data-pick="${offer.slot}"]`);
  if(id==="blastwheel")offer.icon=await icon(button,tag,[64,96,128]);
  if(shot)await page.screenshot({path:shot});
  await button.click();
  await mode(page,"play");
  await ready(page);
  const receipt=await page.evaluate(id=>SurvivorDemo.state().metrics.events.find(row=>row.id===id),id);
  assert.equal(receipt.rewardId,offer.reward.id);
  assert.equal(receipt.kind,id==="blastwheel"?"fusion":"evo");
  return receipt;
}

async function play(page,tag,test) {
  const {kind,dense=false,reduce=false,film=false,tuned=false}=test;
  await page.evaluate(([kind,dense,film])=>SurvivorQA.bwStage(kind,dense,film),[kind,dense,film]);
  if(film){
    const folder=path.join(out,tag);
    await fs.mkdir(folder,{recursive:true});
    await page.exposeFunction("bwFrame",(i,data)=>fs.writeFile(path.join(folder,String(i).padStart(4,"0")+".png"),Buffer.from(data,"base64")));
  }
  const data=await page.evaluate(async ({dense,film,kind,reduce})=>{
    const qa=SurvivorQA, original=SurvivorArt.draw, stage=window.SurvivorFU02, oldImpact=stage?.impact;
    const states=[],draws=[];
    let drawn=[];
    SurvivorArt.draw=function(ctx,id,x,y,options){
      if(id.startsWith("fu02_"))drawn.push({id,x,y,angle:options?.angle,frame:options?.frame});
      return original.call(this,ctx,id,x,y,options);
    };
    if(stage)stage.impact=(game,ring,burst,index,heading)=>{
      bwVisualImpact.push([game.time,ring.x,ring.y,ring.to,burst.x,burst.y,burst.kind,index,heading]);
      return oldImpact(game,ring,burst,index,heading);
    };
    try{
      for(let i=0;i<(film?264:106);i++){
        if(film&&i===24)qa.bwEnemies(dense);
        if(film)qa.bwMove(i);
        qa.step(1/24);drawn=[];qa.runRender();
        const state=qa.bwState();
        const blade=drawn.filter(row=>row.id==="fu02_blade");
        const effects=drawn.filter(row=>row.id!=="fu02_blade");
        const live=bwTrace.blasts.filter(row=>state.time-row.time<.203).map(row=>qa.bwProject(row.x,row.y));
        if(stage&&kind==="fusion"){
          if(blade.length!==8||!blade.every(({x,y,angle})=>state.nodes.some(node=>
            node[0]===x&&node[1]===y&&node[2]===angle)))throw Error("Wrong blade count or trajectory");
          if(reduce && blade.some(row=>row.frame!==0))throw Error("Reduced motion activation");
          if(effects.some(row=>!live.some(point=>row.x===point.x&&row.y===point.y)))throw Error("Unanchored impact");
          if(reduce&&effects.some(row=>row.id!=="fu02_ignition"))throw Error("Reduced motion flash");
        }else if(drawn.length)throw Error("FU02 effects leaked to another weapon");
        states.push(state);draws.push(drawn.map(row=>row.id));
        if(film)await bwFrame(i,document.querySelector("#game").toDataURL("image/png").split(",")[1]);
      }
    }finally{SurvivorArt.draw=original;if(stage)stage.impact=oldImpact;}
    return {states,trace:bwTrace,visual:bwVisualImpact,draws,
      still:film?null:document.querySelector("#game").toDataURL("image/png").split(",")[1]};
  },{dense,film,kind,reduce});
  const {states,trace,visual,draws,still}=data;
  assert(states.every(state=>state.mode==="play"));
  const types=[...new Set(draws.flat())].sort();
  if(kind==="fusion"){
    const last=new Map();
    assert(trace.blasts.length>2);
    assert.equal(trace.blades.length,trace.blasts.length);
    assert(states.every(row=>row.nodes.length===8&&!row.active.blade&&!row.active.missile&&
      !row.evolved.blade&&!row.evolved.missile&&!row.shotCount.missile));
    for(const [i,contact] of trace.blades.entries()){
      const blast=trace.blasts[i];
      assert.deepEqual([contact.time,contact.x,contact.y,59,24],[blast.time,blast.x,blast.y,blast.radius,blast.damage]);
      assert.equal(contact.count,8);
      assert(contact.dist<contact.enemyRadius+11);
      assert(contact.time+1e-8>=(last.get(contact.enemy)??0)+.26 || !last.has(contact.enemy));
      last.set(contact.enemy,contact.time);
      if(tag!=="old"){
        const actual=visual[i];
        assert.deepEqual(actual,[contact.time,contact.x,contact.y,59,contact.x,contact.y,"blastwheel_ignition",contact.index,contact.heading]);
      }
    }
    if(tag!=="old"){
      assert.equal(visual.length,trace.blasts.length);
      assert.deepEqual(types,reduce?["fu02_blade","fu02_ignition"]:["fu02_blade","fu02_cut","fu02_ignition"]);
      if(film)assert(draws.slice(0,24).every(ids=>ids.every(id=>id==="fu02_blade")));
    }
    assert(tuned?states[0].upgrades["r5Tune-blastwheel"]===1:!states[0].upgrades["r5Tune-blastwheel"]);
  }else assert.equal(types.length,0);
  if(still)await fs.writeFile(path.join(out,`${tag}-${kind}${reduce?"-reduce":tuned?"-tuned":""}.png`),Buffer.from(still,"base64"));
  return {states,trace,visuals:types,visualTriggers:visual.length};
}

async function ui(page,tag,size) {
  const hud=await icon(page.locator("#loadout"),tag,[16,24,32]);
  await page.locator("#pauseBtn").click();await mode(page,"pause");
  const pause=await icon(page.locator("#rc3PauseActive"),tag,[32]);
  await page.locator("#leaveBtn").click();await mode(page,"results");await ready(page);
  const result=await icon(page.locator("#resultBuild"),tag,[24,32]);
  await page.locator("#r3ResultArchive").click();
  await page.locator('[data-pane="r3Fusions"]').click();
  const archive=await icon(page.locator("#r3Fusions"),tag,[32,64]);
  assert.equal(await page.locator("#r3Fusions .rc3-unknown img").count(),0);
  await page.locator("#r3Fusions button").filter({has:page.locator('img[src*="blastwheel-"]')}).click();
  const detail=await icon(page.locator("#rc31ArchiveDetail"),tag,[64,96]);
  if(size[0]===821&&tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="blastwheel-fusion.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(video=>video.play());
    await page.waitForFunction(video=>video.currentTime>.1&&video.videoWidth===640,await video.elementHandle());
  }
  return {tag,size,hud,pause,result,archive,detail};
}

async function run(browser,tag,url,test,size) {
  const {page,errors}=await open(browser,url,size,test.reduce);
  try{
    const receipts=[];
    if(["evo","fusion"].includes(test.kind)){
      for(const id of ["meteorbarrage","spiralsaw"])receipts.push(await award(page,tag,id));
      if(test.kind==="fusion")receipts.push(await award(page,tag,"blastwheel",
        test.film?path.join(out,tag+"-card.png"):null));
    }
    if(test.dense && test.kind==="fusion")receipts.push(await award(page,tag,"collapse"));
    if(test.tuned){
      await page.evaluate(()=>SurvivorQA.bwGate());await mode(page,"r5Gate");
      await page.locator("#r5Continue").click();await mode(page,"play");await ready(page);
      await page.evaluate(()=>SurvivorQA.bwTune());
      await page.locator('#upgradeList [data-pick="0"]').click();await mode(page,"play");await ready(page);
    }
    let result;
    if(job==="ui")result=await ui(page,tag,size);
    else if(job==="perf"){
      await page.evaluate(()=>{
        SurvivorQA.bwStage("fusion",true,false);window.bwTrace=null;window.bwHold=false;
      });
      await page.waitForTimeout(850);
      await page.evaluate(()=>window.bwTiming=[]);
      await page.waitForTimeout(5500);
      const samples=await page.evaluate(()=>window.bwTiming);
      assert(samples.length>210);
      const p95=values=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)*.95)];
      result={tag,samples,frameP95:p95(samples.map(row=>row[0])),drawP95:p95(samples.map(row=>row[1])),
        long:[50,100,250].map(max=>samples.filter(row=>row[0]>max).length)};
    }else result={tag,...await play(page,tag,test),receipts};
    assert.deepEqual(errors,[]);
    return result;
  }finally{await page.close();}
}

async function main(){
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
  const report={job,engine,version:browser.version(),seed,rows:[]};
  await fs.mkdir(out,{recursive:true});
  try{
    if(job==="ui"){
      for(const [tag,url] of builds)for(const size of engine==="chrome"?sizes:[sizes[0]])
        report.rows.push(await run(browser,tag,url,{kind:"fusion"},size));
    }else if(job==="perf"){
      for(const [tag,url] of [...builds,builds[0]])
        report.rows.push(await run(browser,tag,url,{kind:"fusion",dense:true},sizes[2]));
    }else{
      const tests=job==="film"||job==="dense"?[{kind:"fusion",film:true,dense:job==="dense"}]:
        job==="source"?[{kind:"base"},{kind:"evo"}]:
        [{kind:"fusion",reduce:true},{kind:"fusion",tuned:true}];
      for(const test of tests){
        const rows=[];
        for(const [tag,url] of builds)rows.push(await run(browser,tag,url,test,sizes[1]));
        const first=rows[0];
        const end=first.states.at(-1);
        for(const row of rows.slice(1)){
          assert.deepEqual(row.states,first.states,"game state");
          assert.deepEqual(row.trace,first.trace,"combat events");
          assert.deepEqual(row.receipts,first.receipts,"actual reward receipts");
        }
        if(test.kind==="evo"){
          assert.equal(end.evolved.missile,"meteorbarrage");
          assert.equal(end.evolved.blade,"spiralsaw");
          assert(end.shotCount.missile>0);
        }
        report.rows.push({...test,frames:first.states.length,trace:first.trace,identicalBuilds:rows.length,
          summary:{orbit:end.radius,blades:end.nodes.length,blasts:first.trace.blasts.length,damage:end.damage,
            shots:end.shotCount,endless:end.upgrades,enemies:end.enemies.length,wells:end.wells.length},
          builds:rows.map(({tag,visuals,visualTriggers,receipts})=>({tag,visuals,visualTriggers,receipts}))});
      }
    }
    await fs.writeFile(path.join(out,`fu02-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
