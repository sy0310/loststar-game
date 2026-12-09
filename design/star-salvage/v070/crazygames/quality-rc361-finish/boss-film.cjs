/* Drive the normal browser run and capture selected continuous windows at real game speed. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createRequire}=require("node:module");
const {performance}=require("node:perf_hooks");
const parent=path.resolve(__dirname,"../quality-rc35-playability/live.cjs");
let source=fs.readFileSync(parent,"utf8");
function swap(a,b){assert.equal(source.split(a).length,2,a);source=source.replace(a,b);}
swap('const route=policy.planned||policy.preferred?routes[0]:null;',
  'const route=policy.planned||policy.preferred?routes.find(r=>r.id==="thunderhive"):null;');
swap('chromium.launch({channel:"chrome"})','chromium.launch({channel:"chrome",ignoreDefaultArgs:["--mute-audio"],args:["--disable-background-timer-throttling","--disable-renderer-backgrounding"]})');
swap('    await page.goto(url+"?lang=en");','    await page.exposeFunction("rc361Write",review.write);\n    await page.goto(url+"?lang=en");');
swap('      await intercept.fulfill({response,body:js});','      await intercept.fulfill({response,body:review.instrument(js)});');
swap('    const read=()=>page.evaluate(()=>SurvivorQA.state());',
  '    await page.waitForFunction(()=>SurvivorAudio.inspect().unlocked);\n'+
  '    const read=()=>page.evaluate(()=>SurvivorQA.state());');
swap('      await page.evaluate(delta=>SurvivorQA.step(delta),seconds);',
  '      await review.advance(page,g.time,seconds);');
swap('      if(g.mode==="results"||g.time>=max)break;','      if(g.mode==="results"||g.time>=max-1e-8)break;');
swap('    assert.deepEqual(errors,[]);','    assert.deepEqual(errors,[]);\n    await review.end(page);\n'+
  '    await fs.writeFile(path.join(out,"film.json"),JSON.stringify(await review.report(page),null,2)+"\\n");');

const folder=path.resolve(process.argv[3]);
const windows=[
  ["opening",2,25],["guardian",296,316],["weaver",436,462],
  ["ark",646,664],["judicator",846,868],["endless",904,919]
];
const timings=[];
let active=null;
const review={
  write:nameData=>fs.appendFileSync(path.join(folder,nameData.name+".webm"),Buffer.from(nameData.data,"base64")),
  instrument(js){
    function around(a,b){assert.equal(js.split(a).length,2,a);js=js.replace(a,b);}
    around('  function worldBossSignal(enemy, signal) {\n    if (enemy.t !== "boss") return;',
      '  function worldBossSignal(enemy, signal) {\n    if (enemy.t !== "boss") return;\n'+
      '    (window.rc361BossEvents??=[]).push({time:g.time,type:signal,boss:enemy.bossProfile,hp:enemy.hp,max:enemy.maxhp});');
    around('  function worldBossWreck(enemy) {\n    if (enemy.t !== "boss") return;',
      '  function worldBossWreck(enemy) {\n    if (enemy.t !== "boss") return;\n'+
      '    (window.rc361BossEvents??=[]).push({time:g.time,type:"kill",boss:enemy.bossProfile,hp:enemy.hp});');
    around('      const decay=age/wreck.duration;',
      '      if (!(window.rc361Wrecks??=new WeakSet()).has(wreck) && point.x>0 && point.x<VW && point.y>0 && point.y<VH){\n'+
      '        window.rc361Wrecks.add(wreck);(window.rc361BossEvents??=[]).push({time:g.time,type:"wreck-visible",boss:wreck.id});\n'+
      '      }\n      const decay=age/wreck.duration;');
    return js;
  },
  async begin(page,name,time){
    await page.evaluate(name=>{
      const canvas=document.getElementById("game");
      const audio=SurvivorAudio.recordingStream().getAudioTracks()[0];
      if(!audio)throw Error("No real mixer recording track");
      const video=canvas.captureStream(30).getVideoTracks()[0];
      const movie=new MediaRecorder(new MediaStream([video,audio]),{
        mimeType:"video/webm;codecs=vp8,opus",videoBitsPerSecond:1350000,audioBitsPerSecond:112000
      });
      let pending=Promise.resolve();
      movie.ondataavailable=event=>{
        if(!event.data.size)return;
        pending=pending.then(async()=>{
          const reader=new FileReader();
          const data=await new Promise((resolve,reject)=>{
            reader.onload=()=>resolve(reader.result.slice(reader.result.indexOf(";base64,")+8));reader.onerror=reject;
            reader.readAsDataURL(event.data);
          });
          await window.rc361Write({name,data});
        });
      };
      window.rc361Stop=()=>new Promise((resolve,reject)=>{
        movie.onstop=()=>pending.then(resolve,reject);
        movie.stop();
        video.stop();
      });
      movie.start(900);
    },name);
    active={name,at:time,start:performance.now()};
  },
  async end(page,time){
    if(!active)return;
    await page.evaluate(()=>window.rc361Stop());
    timings.push({name:active.name,from:active.at,to:time ?? null,wallSeconds:(performance.now()-active.start)/1000});
    active=null;
  },
  async advance(page,time,seconds){
    const band=windows.find(([,start,end])=>time>=start&&time<end);
    if(active?.name!==band?.[0]){
      await this.end(page,time);
      if(band)await this.begin(page,band[0],time);
    }
    if(!active){await page.evaluate(dt=>SurvivorQA.step(dt),seconds);return;}
    await page.evaluate(async seconds=>{
      const start=performance.now();
      let remaining=seconds, clock=0;
      while(remaining>1e-9&&SurvivorQA.state()?.mode==="play"){
        const dt=Math.min(1/60,remaining);
        clock+=dt;
        const delay=clock*1000-(performance.now()-start);
        if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay));
        SurvivorQA.step(dt);remaining-=dt;
      }
    },seconds);
  },
  async report(page){
    return {clips:timings,game:await page.evaluate(()=>({events:window.rc361BossEvents,mix:SurvivorAudio.inspect(),
      version:SurvivorBuild.version}))};
  }
};
async function recordJudicator() {
  const {chromium}=require("playwright");
  fs.mkdirSync(folder,{recursive:true});
  const browser=await chromium.launch({channel:"chrome",ignoreDefaultArgs:["--mute-audio"]});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on("pageerror", error=>errors.push(String(error)));
    await page.exposeFunction("rc361Write",review.write);
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch();
      let js=review.instrument(await response.text());
      js=js.replace('if (g && g.mode === "play") update(dt);',
        'if (g && g.mode === "play" && !window.rc35ProbeHold) update(dt);')
        .replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace("      step: (seconds) => {",`      seekForJudicator() {
          g.time=848.5;
          g.milestoneSeen=B.showcase.milestones.filter(row=>row.at<848.5)
            .map(row=>row.type+":"+row.at);
          g.enemy.length=0;
          g.active={cannon:3,shield:3};
          g.passive={armor:3};
        },
        step: (seconds) => {`);
      assert(js.includes("seekForJudicator")&&js.includes("!window.rc35ProbeHold"));
      await route.fulfill({response,body:js});
    });
    await page.goto(process.argv[2]+"?lang=en");
    await page.evaluate(()=>{window.rc35ProbeHold=true;});
    await page.waitForFunction(()=>document.querySelector("#startBtn")?.offsetWidth);
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorAudio.inspect().unlocked&&SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    await page.evaluate(()=>SurvivorQA.seekForJudicator());
    windows.splice(0,windows.length,["judicator-attack",848,900]);
    for(let second=0;second<31;second++){
      const game=await page.evaluate(()=>SurvivorQA.state());
      if(game.mode==="results")break;
      if(game.mode==="upgrade")await page.evaluate(()=>SurvivorQA.select(0));
      await review.advance(page,game.time,1);
    }
    await review.end(page,(await page.evaluate(()=>SurvivorQA.state())).time);
    assert.deepEqual(errors,[]);
    const report=await review.report(page);
    fs.writeFileSync(path.join(folder,"attack.json"),JSON.stringify(report,null,2)+"\n");
    assert(report.game.events.some(row=>row.boss==="judicator"&&row.type==="fire"),"Real Judicator fire missing");
  } finally {await browser.close();}
}
if(process.argv[7]==="judicator-fixture")recordJudicator().catch(error=>{console.error(error);process.exitCode=1;});
else new Function("require","__dirname","review",source)(createRequire(parent),path.dirname(parent),review);
