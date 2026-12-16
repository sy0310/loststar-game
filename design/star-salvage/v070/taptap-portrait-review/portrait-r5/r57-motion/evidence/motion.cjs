/* Deterministic isolated fights. Every actual damage event and renderer is from the archived runtime. */
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { spawn } = require("node:child_process");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium, webkit } = require("@playwright/test");

const [base, output] = process.argv.slice(2);
const targets = (process.env.VFX_PACKS || "signed346,candidate348,candidate349,rc361,rc362,r52-cn,r52-en,vfx-cn,vfx-en").split(",");
const selection = process.env.VFX_ONLY?.split(",");
const sizes = JSON.parse(process.env.VFX_SIZES || "[[390,844,1]]");
const quiet = process.env.VFX_MOTION || "normal";
const paint = process.env.VFX_PAINT || "violet";
const engine = process.env.VFX_ENGINE || "chromium";
const fps = 24, frames = 6 * fps;
const signed = process.env.VFX_SIGNED ? require(path.resolve(process.env.VFX_SIGNED)) : null;
const withSound = process.env.VFX_SOUND === "1";
const skipMedia = process.env.VFX_NO_MEDIA === "1";
const recordIcons = process.env.VFX_ICONS === "1";
const inheritedFixture = process.env.VFX_MATCH_RULES === "1";
const signedRows = new Map((signed || []).map(row => [row.id,row]));
const nativeWeapons = ["cannon","drone","arc","missile","blade","shield","prism","gravity","repairpod"];
const evolutions = ["piercebeam","hunterswarm","chainstorm","meteorbarrage","spiralsaw","reactiveaegis","kaleidoscope","collapse"];
const fusions = ["thunderhive","blastwheel","eventhorizon","ionbastion"];
const all = [...nativeWeapons, ...evolutions, ...fusions, "mix-rings", "mix-escort"];
const spec = { "mix-rings": ["blastwheel","eventhorizon"], "mix-escort": ["thunderhive","ionbastion"] };
const hash = data => createHash("sha256").update(JSON.stringify(data)).digest("hex");

function instrumentation(source) {
  function inject(needle, replacement) {
    assert.equal(source.split(needle).length, 2, needle);
    source = source.replace(needle, replacement);
  }
  // QA keeps its isolated fixture in memory, with the production flag and storage code unchanged.
  inject("  if (QA)\n    window.SurvivorQA", "  if (true)\n    window.SurvivorQA");
  inject('if (g && g.mode === "play") update(dt);',
    'if (g && g.mode === "play" && !window.fidelityHold) update(dt);');
  inject("      start: reset,", `
      start: reset,
      fidelityReset(seed, rules){
        resetWorld(seed);
        if(rules) g.rules = rules;
        g.persisted=false;
        g.active={};
        g.time=94;
        setMode("play");
      },
      fidelityRecipe(id){
        const evolution=EVO.find(row=>row[2]===id);
        const fusion=FUSION.find(row=>row[2]===id);
        return evolution?{evolution}:fusion?{fusion}:null;
      },
      fidelityRank(id,kind){
        const choices=[];
        const cap=kind==="active"?activeMaximum():passiveMaximum();
        for(let i=0; i<cap && (g[kind][id]||0)<cap; i++){
          const option=availableUpgrades().find(card=>card.kind===kind&&card.id===id);
          if(!option||!isLegalUpgrade(option))throw Error("Invalid prerequisite "+id);
          choices.push(option.level);
          applyEquipmentUpgrade(option);
        }
        return choices;
      },
      fidelityOffer(id,kind){
        g.enemy=[];
        const missingIngredients = kind==="fusion" ? FUSION.find(row=>row[2]===id).slice(0,2)
          .map(key=>{
            const evolved={...g.evolved}; delete evolved[key];
            return !availableUpgrades({...g,evolved}).some(card=>card.id===id);
          }) : [];
        const boss=spawnEnemy("boss");
        if(!boss) throw Error("no reward target");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        if(!openBossReward()) throw Error("no boss award");
        let index=g.presented.findIndex(card=>card.kind===kind&&card.id===id&&isLegalUpgrade(card));
        const forcedRoll=index<0;
        if(forcedRoll){
          // Select an advanced roll in this isolated fixture. The existing deck and legality gates still apply.
          g.upgradeSource.advancedRoll=true;
          renderUpgrades();
          index=g.presented.findIndex(card=>card.kind===kind&&card.id===id&&isLegalUpgrade(card));
        }
        return {index,forcedRoll,missingIngredients,offer:g.presented.map(card=>card.id),reward:g.upgradeSource.id};
      },
      fidelityStage(dense,ids){
        g.time=436;
        Object.assign(g,{enemy:[],shots:[],enemyShots:[],salvos:[],beams:[],arcs:[],rings:[],
          wells:[],bursts:[],particles:[],texts:[],hazards:[],pickups:[],celebration:null,
          spawnTime:1000,upgradeGrace:25,anomalySeen:true,xp:0});
        g.encounters.seen=g.encounters.schedule.filter(row=>row.at<=g.time+22).map(row=>row.kind);
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=g.time+22).map(row=>row.type+":"+row.at);
        Object.assign(g.p,{hp:ids.includes("repairpod")?Math.round(g.p.maxhp*.51):g.p.maxhp,
          inv:0,shield:0,shieldCooldown:0,vx:0,vy:0});
        Object.assign(g.camera,{x:g.p.x,y:g.p.y,lookX:0,lookY:0});
        g.attackClock={cannon:.03,drone:.15,prism:.14,gravity:.62};
        Object.assign(g.metrics,{damage:{},shots:{},shieldsBlocked:0,shipDamage:0,refractions:0,repaired:0});
        window.fixtureEvents=[];
        window.fixturePull=new WeakSet();
        const close=ids.some(id=>["blade","spiralsaw","blastwheel"].includes(id));
        const positions=[[86,2],[120,6],[147,8],[175,10],[130,-29],[127,38],
          [110,62],[-96,40],[-115,-35],[-148,32]];
        const count=dense?24:6;
        const bladeCount=g.fused.blastwheel?8:g.evolved.blade?5:6;
        for(let i=0;i<count;i++){
          const angle=close?g.time*2.7+Math.floor(i/3)*Math.PI*2/bladeCount+(i%3-1)*.07:i*2.399963;
          const radius=close?bladeRadius()+(i%3-1)*4:64+(i%6)*15;
          const [x,y]=(!close&&positions[i])||[Math.cos(angle)*radius,Math.sin(angle)*radius];
          const enemy=spawnEnemy(i%11===10?"ranger":i%8===7?"tank":"skimmer");
          if(!enemy)throw Error("Enemy capacity reached "+i);
          Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,hp:14000,maxhp:14000,speed:4,fire:9+(i%4)});
        }
        updateHud(true);
      },
      fidelityNeedle(angle){
        return hostileShot({x:g.p.x+Math.cos(angle)*42,y:g.p.y+Math.sin(angle)*42},
          angle+Math.PI,310,{damage:7});
      },
      fidelitySample(){
        return {
          time:g.time,mode:g.mode,seed,visualSeed:g.visualSeed,
          armed:{...g.active},evolved:{...g.evolved},fused:{...g.fused},passive:{...g.passive},
          body:[g.p.x,g.p.y,g.p.hp,g.p.maxhp,g.p.shield,g.p.shieldCooldown],
          damage:g.metrics.damage,shots:g.metrics.shots,blocks:g.metrics.shieldsBlocked,
          refractions:g.metrics.refractions,repaired:g.metrics.repaired,
          cooldowns:g.attackClock,enemy:g.enemy.filter(e=>e.hp>0).map(e=>[e.id,e.x,e.y,e.hp,e.disabled]),
          wells:g.wells.map(w=>[w.x,w.y,w.t,w.radius,w.fused]),
          projectiles:g.shots.map(s=>[s.x,s.y,s.vx,s.vy,s.kind,s.source,s.bounces]),
        };
      },
      fidelityPaint(){updateHud(true);render();},
      fidelityRules(){return runRules();},
      fidelityFrame(index){window.fixtureFrame=index;},
  `);
  inject("    g.metrics.damage[source] = (g.metrics.damage[source] || 0) + actual;", `
    if(window.fixtureEvents) fixtureEvents.push({
      kind:"damage",time:g.time,source,x:enemy.x,y:enemy.y,target:enemy.id,amount:actual
    });
    g.metrics.damage[source] = (g.metrics.damage[source] || 0) + actual;
  `);
  inject("      g.metrics.shieldsBlocked++;", `
      if(window.fixtureEvents) fixtureEvents.push({kind:"block",time:g.time,x:g.p.x,y:g.p.y});
      g.metrics.shieldsBlocked++;
  `);
  inject("            g.metrics.refractions = (g.metrics.refractions || 0) + 1;", `
            if(window.fixtureEvents) fixtureEvents.push({kind:"refract",time:g.time,x:shot.x,y:shot.y,source:shot.source});
            g.metrics.refractions = (g.metrics.refractions || 0) + 1;
  `);
  inject("      excluded.add(target);", `
      if(window.fixtureEvents&&["arc","chainstorm","thunderhive"].includes(sourceKind))
        fixtureEvents.push({kind:"chain",time:g.time,source:sourceKind,index,
          from:[origin.x,origin.y],to:[target.x,target.y],target:target.id,hit:first?.id});
      excluded.add(target);
  `);
  const bulletHit='        if (enemy.hp < preHitHull && window.SurvivorFU01.isShot(shot)) window.SurvivorFU01.contact(g,shot,enemy);';
  if(source.includes(bulletHit)) inject(bulletHit,`
    if(window.fixtureEvents&&enemy.hp<preHitHull&&shot.kind==="hive")
      fixtureEvents.push({kind:"hive-hit",time:g.time,target:enemy.id,x:enemy.x,y:enemy.y});
`+bulletHit);
  const rail='    if (source === "ionbastion") window.SurvivorFU04.fired(g,g.beams.at(-1),heading,counter);';
  if(source.includes(rail)) inject(rail,`
    if(window.fixtureEvents&&source==="ionbastion")
      fixtureEvents.push({kind:"rail",time:g.time,x:g.p.x,y:g.p.y,to:[x,y],target:target.id,counter});
`+rail);
  const recharge="        window.SurvivorFU04.recharged(g);";
  if(source.includes(recharge)) inject(recharge,`
        if(window.fixtureEvents&&g.fused.ionbastion)
          fixtureEvents.push({kind:"recharge",time:g.time,shield:g.p.shield});
`+recharge);
  const pull="          enemy.x += ((well.x - enemy.x) / distance) * pull;";
  if(source.includes(pull)) inject(pull,`
          if(window.fixturePull&&pull>0&&!fixturePull.has(well)){
            fixturePull.add(well);
            fixtureEvents.push({kind:"pull",time:g.time,x:well.x,y:well.y,radius:well.radius,
              from:[enemy.x,enemy.y],distance,pull,fused:well.fused});
          }
`+pull);
  const blast = '  function blast(x, y, radius, damage, color = "#f4c57a", source = "missile", presentation) {';
  if (signed && source.includes(blast)) inject(blast, blast + `
    if(window.fixtureEvents&&["eventhorizon","blastwheel"].includes(source))
      fixtureEvents.push({kind:"blast",time:g.time,source,x,y,radius,presentation});
`);
  const collapse = '    if (source === "eventhorizon")\n      window.SurvivorFU03.blast(g,g.rings.at(-1),g.bursts.at(-1),presentation);';
  if (!signed && source.includes(collapse)) inject(collapse, `
    if(window.fixtureEvents&&["eventhorizon","blastwheel"].includes(source))
      fixtureEvents.push({kind:"blast",time:g.time,source,x,y,radius,presentation});
` + collapse);
  if (withSound) {
    const delegate = "const playSound = (id, options) => window.SurvivorAudio?.play(id, options);";
    inject(delegate, `const playSound = (id, options) => {
      if(Number.isInteger(window.fixtureFrame)) window.fixtureSounds.push([window.fixtureFrame,id,options||{}]);
      return window.SurvivorAudio?.play(id, options);
    };`);
  }
  return source;
}

function watchCanvas() {
  const ctx=document.querySelector("#game").getContext("2d");
  const art=window.SurvivorArt;
  const draw=art.draw, image=ctx.drawImage, arc=ctx.arc, stroke=ctx.stroke, fillText=ctx.fillText;
  let current=null, frame=null;
  art.draw=function(context,id,x,y,options={}){
    current=context===ctx&&frame?[id,x,y,options.frame??0,options.angle??0,options.scale??null,options.alpha??1]:null;
    try {return draw.call(this,context,id,x,y,options);}
    finally {current=null;}
  };
  ctx.drawImage=function(bitmap,...args){
    if(frame&&current&&bitmap.currentSrc) {
      const matrix=ctx.getTransform();
      frame.sprites.push([current,new URL(bitmap.currentSrc).pathname.split("/assets/")[1],
        args,ctx.globalAlpha,ctx.globalCompositeOperation,[matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f]]);
    }
    return image.call(this,bitmap,...args);
  };
  ctx.arc=function(...args) {
    if(frame) frame.arcs.push([args,ctx.globalAlpha,ctx.strokeStyle,ctx.lineWidth,ctx.globalCompositeOperation]);
    return arc.apply(this,args);
  };
  ctx.stroke=function(...args){
    if(frame) frame.strokes++;
    return stroke.apply(this,args);
  };
  ctx.fillText=function(...args){
    if(frame && window.fidelitySigned) frame.labels.push([args,ctx.globalAlpha,ctx.font,ctx.fillStyle]);
    return fillText.apply(this,args);
  };
  window.fidelityObserve=()=>{
    frame={sprites:[],arcs:[],strokes:0};
    if(window.fidelitySigned) frame.labels=[];
  };
  window.fidelityEnd=()=>{const seen=frame;frame=null;return seen;};
}

async function loadout(page, ids) {
  const receipts = [];
  const rank = async (id,kind) => page.evaluate(([id,kind])=>SurvivorQA.fidelityRank(id,kind),[id,kind]);
  async function claim(id,kind) {
    const offer=await page.evaluate(([id,kind])=>SurvivorQA.fidelityOffer(id,kind),[id,kind]);
    assert(offer.index>=0 && offer.missingIngredients.every(Boolean),JSON.stringify({id,kind,offer}));
    const card=page.locator('#upgradeList [data-pick="'+offer.index+'"]');
    await card.click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
    const award=await page.evaluate(([id,kind])=>SurvivorDemo.state().metrics.events.find(event=>event.id===id&&event.kind===kind),[id,kind]);
    assert(award && award.rewardId===offer.reward,JSON.stringify({id,kind,offer,award}));
    receipts.push({id,kind,...offer});
  }
  async function evolve(id,recipe) {
    const [weapon,part]=recipe||await page.evaluate(id=>SurvivorQA.fidelityRecipe(id).evolution,id);
    await rank(weapon,"active");
    await rank(part,"passive");
    await claim(id,"evo");
  }
  for(const id of ids){
    if(id==="gravity") await page.evaluate(()=>{SurvivorQA.state().active.gravity=1;}); else if(nativeWeapons.includes(id)) await rank(id,"active");
    else {
      const recipe=await page.evaluate(id=>SurvivorQA.fidelityRecipe(id),id);
      if(recipe.evolution) await evolve(id,recipe.evolution);
      else {
        for(const weapon of recipe.fusion.slice(0,2)) await evolve(evolutions[nativeWeapons.indexOf(weapon)]);
        await claim(id,"fusion");
      }
    }
  }
  const inventory=await page.evaluate(()=>{
    const g=SurvivorQA.state();
    return {active:{...g.active},evolved:{...g.evolved},fused:{...g.fused},passive:{...g.passive}};
  });
  assert(Object.keys(inventory.active).length+Object.keys(inventory.fused).length<=6);
  assert(Object.keys(inventory.passive).length<=6);
  return {receipts,inventory};
}

async function trial(page, id, dense, video) {
  const ids=spec[id]||[id];
  const fixtureRules = inheritedFixture ? require(path.resolve(process.env.VFX_RULE_FIXTURE))[id] : null;
  await page.evaluate(rules=>SurvivorQA.fidelityReset(1173,rules),fixtureRules);
  const prepared=await loadout(page,ids);
  await page.evaluate(([dense,ids])=>SurvivorQA.fidelityStage(dense,ids),[dense,ids]);
  const trace=await page.evaluate(({frames,fps,video})=>{
    const records=[], pictures=[], render=[], canvas=document.querySelector("#game");
    window.fixtureSounds=[];
    for(let i=0;i<frames;i++){
      if(window.fidelitySound) SurvivorQA.fidelityFrame(i);
      if([12,39,89,136,183,230].includes(i))SurvivorQA.fidelityNeedle(0);
      SurvivorQA.step(1/fps);
      const state=SurvivorQA.fidelitySample();
      if(state.mode!=="play")throw Error("Unexpected mode "+state.mode+" at "+i);
      const serialized=JSON.stringify(state);
      records.push(serialized);
      // Render every frame, because some presentation modules read previous draw positions.
      const sampled=i%4===0;
      if(sampled) window.fidelityObserve();
      SurvivorQA.fidelityPaint();
      const visual=sampled?window.fidelityEnd():null;
      if(sampled) render.push(visual);
      if(video)pictures.push(canvas.toDataURL("image/jpeg",.94).split(",")[1]);
    }
    window.fixtureFrame=null;
    return {records,render,pictures,sounds:window.fixtureSounds,events:window.fixtureEvents,logicalSize:[canvas.width,canvas.height]};
  },{frames,fps,video});
  const state = JSON.parse(trace.records.at(-1));
  const weaponArts=new Map();
  for(const [frame,record] of trace.render.entries()) {
    for (const sprite of record.sprites) {
      const id=sprite[0][0];
      if(!weaponArts.has(id)) weaponArts.set(id,{calls:0,firstFrame:frame*4,sample:sprite});
      weaponArts.get(id).calls++;
    }
  }
  const {pictures}=trace;
  return {prepared,pictures,logicalSize:trace.logicalSize,
    stateHash:hash(trace.records),eventHash:hash(trace.events),renderHash:hash(trace.render),
    geometrySamples:trace.render.map(r=>[r.arcs.length,r.strokes]),
    inputs:{frames,hz:fps},state,events:trace.events,atlasDraws:Object.fromEntries(weaponArts),
    ...(signed ? {rules:await page.evaluate(()=>SurvivorQA.fidelityRules()), sounds:trace.sounds,
      soundHash:hash(trace.sounds), foundLabels:trace.render.filter(r=>r.labels.length).length,
      labelSamples:trace.render.filter(r=>r.labels.length).slice(0,4).map(r=>r.labels.slice(0,8))
    } : {})};
}

async function encode(file, frames) {
  await fs.mkdir(path.dirname(file),{recursive:true});
  const ffmpeg=spawn("ffmpeg",["-nostdin","-v","error","-y","-f","image2pipe","-framerate","24","-c:v","mjpeg","-i","pipe:0","-an","-vf","pad=ceil(iw/2)*2:ceil(ih/2)*2",
    "-c:v","libx264","-threads","2","-crf","17","-pix_fmt","yuv420p","-movflags","+faststart",file]);
  const done=new Promise((resolve,reject)=>{
    ffmpeg.on("error",reject);
    ffmpeg.stdin.on("error",reject);
    ffmpeg.on("exit",code=>code===0?resolve():reject(Error("ffmpeg "+code)));
  });
  ffmpeg.stderr.pipe(process.stderr);
  ffmpeg.stdin.end(Buffer.concat(frames.map(f=>Buffer.from(f,"base64"))));
  await done;
}

async function run(browser,target,size) {
  const [width,height,dpr]=size;
  const context=await browser.newContext({
    viewport:{width,height},deviceScaleFactor:dpr,isMobile:width<500,hasTouch:width<500,
    reducedMotion:quiet==="system"?"reduce":"no-preference",
  });
  const page=await context.newPage(), errors=[];
  const url=new URL(target+"/",base);
  const report={target,size,engine,quiet,paint,scope:"Isolated deterministic QA; game rules and draw calls from the named archive.",trials:{},errors};
  const name=[target,...size,engine,quiet,paint].join("-");
  const reportPath=path.join(output,name+".json");
  if (withSound) await page.route("**/src/audio-engine.js",async route=>{
    const response=await route.fetch(), source=await response.text();
    report.originalAudioSha256=createHash("sha256").update(source).digest("hex");
    const marker="  root.SurvivorAudio = Object.freeze({";
    assert(source.includes(marker));
    const capture = `  root.fidelitySoundtrack = async function(sequence,hz,seconds) {
      const rate=44100;
      const offline=new OfflineContextType(2,seconds*rate,rate);
      const bank=createMixer(offline,{master:0.8,music:0,sfx:0.55},true);
      for(const [frame,id,options] of sequence) bank.play(id,options,frame/hz);
      const buffer=await offline.startRendering();
      const left=buffer.getChannelData(0), right=buffer.getChannelData(1);
      const samples=new Int16Array(left.length);
      let peak=0;
      for(let i=0;i<samples.length;i++){
        const level=Math.max(-1,Math.min(1,(left[i]+right[i])/2));
        peak=Math.max(peak,Math.abs(level));
        samples[i]=Math.round(level*32767);
      }
      const raw=new Uint8Array(samples.buffer);
      let bytes="";
      for(let i=0;i<raw.length;i+=8192) bytes+=String.fromCharCode(...raw.subarray(i,i+8192));
      return {bytes:btoa(bytes),peak,stats:bank.inspect()};
    };
`;
    await route.fulfill({response,body:source.replace(marker,capture+marker)});
  });
  try {
    page.on("pageerror",error=>errors.push(error.message));
    page.on("response",r=>{if(r.status()>=400)errors.push(r.status()+" "+r.url());});
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch();
      const bytes=await response.body();
      report.originalGameSha256=createHash("sha256").update(bytes).digest("hex");
      await route.fulfill({response,headers:{...response.headers(),"cache-control":"no-store"},
        body:instrumentation(bytes.toString())});
    });
    await context.addInitScript(({motion,signed,sound})=>{
      window.fidelityHold=true;
      window.fidelitySigned=signed;
      window.fidelitySound=sound;
      if(motion==="local")localStorage.setItem("lostship.rc3.motion","reduce");
    },{motion:quiet,signed:!!signed,sound:withSound});
    await page.goto(url.href);
    await page.waitForFunction(()=>window.SurvivorDemo?.ready(),null,{timeout:45000});
    await page.evaluate(()=>SurvivorArt.loadAll());
    report.runtime=await page.evaluate(()=>({build:SurvivorBuild.version,locale:document.documentElement.lang,
      decoded:SurvivorArt.loaded(),catalog:Object.keys(SurvivorArt.catalog).length,
      system:matchMedia("(prefers-reduced-motion: reduce)").matches,quiet:SurvivorRC321.reducedMotion()}));
    assert.equal(report.runtime.decoded,report.runtime.catalog);
    assert.equal(report.runtime.quiet,quiet!=="normal");
    if(paint!=="violet") {
      await page.locator("#r5PaintBtn").click();
      await page.locator('[data-paint="'+paint+'"]').click();
      await page.locator("#r5PaintBack").click();
    }
    await page.evaluate(watchCanvas);
    const ids = all.filter(id=>(!selection||selection.includes(id)) &&
      (!signed || !target.startsWith("rc") || signedRows.get(id)?.site === target));
    report.catalog = signed ? await page.evaluate(()=>SurvivorArt.catalog) : undefined;
    if(recordIcons) {
      report.icons=await page.evaluate(async ids=>{
        const icons={};
        for(const id of ids) {
          icons[id]={};
          for(const size of [18,24,32,44,72]){
            const template=document.createElement("template");
            template.innerHTML=SurvivorRC3.icon(id,size);
            const img=template.content.firstElementChild;
            if(!img) throw Error("Missing runtime icon: "+id);
            document.body.append(img);
            await img.decode();
            const filename=new URL(img.currentSrc).pathname.split("/assets/")[1];
            icons[id][size]={filename,width:img.naturalWidth,height:img.naturalHeight};
            img.remove();
          }
        }
        return icons;
      },ids.filter(id=>!spec[id]));
    }
    for(const id of ids){
      for(const dense of [false]){
        const key=id+(dense?"-dense":"-ordinary");
        try {
          const video=!skipMedia && (signed || (process.env.VFX_VIDEO||"").split(",").includes(target));
          const {pictures,...result}=await trial(page,id,dense,video);
          if(video) {
            const film=path.join(output,"films",name,key+".mp4");
            await encode(film,pictures);
            if(withSound) {
              const {bytes,...sound}=await page.evaluate(({sounds,fps})=>
                window.fidelitySoundtrack(sounds,fps,11),{sounds:result.sounds,fps});
              const raw=Buffer.from(bytes,"base64");
              sound.pcmSha256=createHash("sha256").update(raw).digest("hex");
              await fs.writeFile(film.replace(/\.mp4$/,".pcm"),raw);
              result.sound=sound;
            }
          }
          report.trials[key]=result;
        } catch(error) { report.trials[key]={failure:String(error)}; }
      }
      await fs.writeFile(reportPath,JSON.stringify(report)+"\n");
      console.log(name,id,["ordinary","dense"].map(density=>report.trials[id+"-"+density]?.failure??"OK").join(" "));
    }
  } finally {
    await fs.writeFile(reportPath,JSON.stringify(report)+"\n");
    await context.close();
  }
  if(errors.length||Object.values(report.trials).some(t=>t.failure)) process.exitCode=1;
}

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await (engine==="webkit"?webkit.launch():chromium.launch({channel:"chrome"}));
  try{
    for(const size of sizes) for(const target of targets) await run(browser,target,size);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
