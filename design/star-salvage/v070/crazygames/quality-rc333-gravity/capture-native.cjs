/* Capture real full-viewport combat at 1x device scale with a paired legal loadout. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("@playwright/test");

const loadout={cannon:2,drone:2,arc:2,shield:1,gravity:1,repairpod:1};
const anchorFrame=16;
const frameName=frame=>String(frame).padStart(4,"0")+".png";

async function capture(browser,url,tag,output,{size,motion,film}){
  const [width,height]=size;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:motion});
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  const folder=path.join(output,tag+"-native");
  if(film) await fs.mkdir(folder,{recursive:true});
  try {
    await page.addInitScript(()=>{
      const fill=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=array=>{
        if(array instanceof Uint32Array&&array.length===1){array[0]=601;return array;}
        return fill(array);
      };
    });
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch();
      const source=await response.text();
      const body=source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.nativeHold) update(dt);')
        .replace("      start: reset,",`      start: reset,
      prepareEnhancement(active) {
        g.time=94;g.active=active;g.passive={};g.evolved={};g.fused={};
        g.enemy=[];g.shots=[];g.arcs=[];g.bursts=[];g.wells=[];g.rings=[];g.enemyShots=[];g.particles=[];
        g.spawnTime=1000;g.p.shield=0;g.p.shieldCooldown=0;g.p.inv=0;g.p.hp=g.p.maxhp;g.launchWeapon="cannon";
        g.attackClock={gravity:.2,arc:.25,cannon:.09,drone:.32};
        const sites=[[139,-24]];
        for(let i=0;i<27;i++) {
          const x=152+i%5*16, y=-112+Math.floor(i/5)*37+(i%2?6:0);
          sites.push([x,y]);
        }
        for(let i=0;i<10;i++) sites.push([-154-i%3*34,-124+i*26]);
        for(let i=0;i<sites.length;i++){
          const enemy=spawnEnemy("skimmer");
          if(enemy) Object.assign(enemy,{x:g.p.x+sites[i][0],y:g.p.y+sites[i][1],
            hp:1500,maxhp:1500,speed:0,fire:999});
        }
        $("toast").classList.remove("visible");
      },
      enhancementState() {
        return {time:g.time,active:g.active,shield:g.p.shield,hp:g.p.hp,
          fired:{...g.metrics.shots},damage:{...g.metrics.damage},
          arcs:g.arcs.filter(arc=>window.SurvivorRC321.hasArc(arc)).length,
          hidden:g.arcs.filter(arc=>window.SurvivorRC329.isReleaseArc(arc)).length,
          wells:g.wells.map(({x,y,radius,t,clock})=>[x,y,radius,t,clock]),
          enemies:g.enemy.map(({x,y,hp})=>[x,y,hp])};
      },
      paintEnhancement() { updateHud(true);render(); },`);
      assert(body.includes("prepareEnhancement")&&body.includes("nativeHold"));
      await route.fulfill({response,body});
    });
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    await page.evaluate(()=>window.nativeHold=true);
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    await page.exposeFunction("writeNative",async frame=>{
      if(film) await page.screenshot({path:path.join(folder,frameName(frame))});
      else await page.screenshot({path:path.join(output,`${tag}-${width}-${motion}.png`)});
    });
    const data=await page.evaluate(async ({loadout,film,anchorFrame})=>{
      const qa=SurvivorQA, engine=SurvivorRC328, art=SurvivorArt;
      const field=engine.baseGravityFields, sprite=art.draw;
      const states=[], drawings=[];
      let current;
      art.draw=function(ctx,id,x,y,opts){
        if(current&&id==="rc328_gravity") current.anchor.push([x,y,opts]);
        return sprite.call(this,ctx,id,x,y,opts);
      };
      engine.baseGravityFields=(ctx,game,toScreen)=>{
        if(!current) return field(ctx,game,toScreen);
        const methods=["arc","lineTo","fillRect"];
        for(const method of methods){
          const native=ctx[method];
          ctx[method]=function(...args){current[method].push(args);return native.apply(this,args);};
        }
        try {return field(ctx,game,toScreen);}
        finally {for(const method of methods) delete ctx[method];}
      };
      try {
        qa.prepareEnhancement(loadout);
        const count=film?192:28;
        for(let frame=0;frame<count;frame++){
          qa.step(1/24);
          const state=qa.enhancementState();
          states.push(state);
          if(frame<28) current={anchor:[],arc:[],lineTo:[],fillRect:[]};
          qa.paintEnhancement();
          if(current) drawings.push(current);
          current=null;
          if(film||frame===anchorFrame) await writeNative(frame);
        }
      } finally {
        engine.baseGravityFields=field;
        art.draw=sprite;
      }
      return {states,drawings};
    },{loadout,film,anchorFrame});
    assert.deepEqual(errors,[]);
    assert.deepEqual(data.states[0].active,loadout);
    assert.equal(data.states[0].enemies.length,38);
    assert(data.states.some(state=>state.wells.length&&state.shield&&state.arcs));
    assert(data.states.at(-1).damage.gravity>0);
    return data;
  } finally {await page.close();}
}

function verify(base,candidate,tag,motion) {
  assert.deepEqual(candidate.states,base.states);
  assert.deepEqual(candidate.drawings.map(frame=>frame.anchor),base.drawings.map(frame=>frame.anchor));
  const first=candidate.states.findIndex(state=>state.wells.length);
  const track=candidate.drawings.slice(first,first+14).flatMap((draw,i)=>{
    const state=candidate.states[first+i];
    if(!state.wells.length) return [];
    const radius=state.wells[0][2];
    assert.equal(draw.arc[0][2],radius); // clip exactly to the pull radius
    assert(draw.arc.slice(1,9).every(arc=>arc[2]===radius-1));
    return [{clock:state.wells[0][4],radius,
      detailedArcCount:draw.arc.length-9,spiralSegments:draw.lineTo.length-8,
      moteCount:draw.fillRect.length/2,front:tag==="a"?draw.arc[17][2]:undefined}];
  });
  assert(track.length>=8);
  if(tag==="a"){
    assert(track.every(row=>row.detailedArcCount===19&&row.spiralSegments===0&&row.moteCount===0));
    const fronts=track.map(row=>row.front);
    if(motion==="reduce") assert(fronts.every(front=>front===fronts[0]));
    else assert(Math.max(...fronts)-Math.min(...fronts)>35);
  } else {
    assert(track.every(row=>row.detailedArcCount===3&&row.spiralSegments===45&&row.moteCount===12));
    const motes=candidate.drawings.slice(first,first+7).map(row=>JSON.stringify(row.fillRect));
    if(motion==="reduce") assert(motes.every(value=>value===motes[0]));
    else assert(new Set(motes).size>4);
  }
  return {matchingGameFrames:candidate.states.length,matchingAnchorFrames:candidate.drawings.length,track};
}

async function main(){
  const [old,a,b,output,mode="full"]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  const scenarios=mode==="full"?[
    {size:[1280,720],motion:"no-preference",film:true},
    {size:[821,462],motion:"no-preference",film:false},
    {size:[821,462],motion:"reduce",film:false},
  ]:[{size:[821,462],motion:"reduce",film:false}];
  try {
    const summary=[];
    for(const opts of scenarios){
      const original=await capture(browser,old,"old",output,opts);
      const candidates={};
      for(const [tag,url] of [["a",a],["b",b]]) {
        candidates[tag]=verify(original,await capture(browser,url,tag,output,opts),tag,opts.motion);
      }
      const concurrent=original.states.findIndex(state=>state.wells.length&&state.shield&&state.arcs&&state.hidden);
      assert(concurrent>=0);
      summary.push({options:opts,candidates,initialEnemyCount:original.states[0].enemies.length,
        cofireFrame:concurrent,screenshotFrame:anchorFrame,loadout,firstWell:original.states.find(state=>state.wells.length).wells[0],
        finalDamage:original.states.at(-1).damage});
    }
    await fs.writeFile(path.join(output,`native-${mode}.json`),JSON.stringify(summary,null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
