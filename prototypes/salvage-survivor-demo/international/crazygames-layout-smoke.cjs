#!/usr/bin/env node
// Real-package smoke test. No QA hooks or injected game state.
// Usage: node crazygames-layout-smoke.cjs <layout-lab-dir> <new-evidence-dir> [--full] [--quality] [--portrait]
const { chromium, webkit } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");

const [labArg,evidenceArg,...flags] = process.argv.slice(2);
if(!labArg || !evidenceArg || flags.some(f=>!["--full","--quality","--portrait"].includes(f)) || new Set(flags).size!==flags.length) throw Error("Usage: <lab> <new-evidence> [--full] [--quality] [--portrait]");
const full=flags.includes("--full"), quality=flags.includes("--quality"), portrait=flags.includes("--portrait");
const lab = fs.realpathSync(labArg);
const evidence=path.resolve(evidenceArg);
if(fs.existsSync(evidence)||evidence===lab||evidence.startsWith(lab+path.sep)) throw Error("New evidence directory outside lab required");
const manifest=JSON.parse(fs.readFileSync(path.join(lab,"layout-lab-manifest.json"),"utf8"));
if(manifest.status!=="EXPERIMENT_ONLY_NOT_FOR_SUBMISSION") throw Error("Invalid manifest");
fs.mkdirSync(evidence,{recursive:true});
const sizes=portrait ? [[360,800],[390,844]] : full ? [[821,462],[907,510],[1077,606],[1216,684],[1280,720],[1366,768],[1536,864],[1920,1080]] : [[907,510],[1920,1080]];
const engines=full||portrait?{chromium,webkit}:{chromium};
const variants=quality?["A","B","C","BQ","CQ","BQ2","CQ2"]:["A","B","C"];
if(!variants.every(id=>manifest.variants.some(v=>v.id===id)))throw Error("Missing selected variants in manifest");
const rows=[];
const server=spawn(process.execPath,[path.resolve(__dirname,"../serve.cjs"),"--root",lab,"--port","0"],{stdio:["ignore","pipe","pipe"]});
function serverURL(){
  return new Promise((resolve,reject)=>{
    let stdout="";
    const timer=setTimeout(()=>reject(Error("Server startup timeout")),10000);
    server.stdout.on("data",data=>{
      stdout+=data.toString();
      const hit=stdout.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if(hit){clearTimeout(timer);resolve(hit[0]);}
    });
    server.on("error",error=>{clearTimeout(timer);reject(error);});
    server.on("exit",code=>{clearTimeout(timer);reject(Error("Server exited "+code));});
  });
}
function assert(test,msg){if(!test)throw Error(msg);}
function closeTo(x,y,eps=2){return Math.abs(x-y)<=eps;}
async function run(){
  try{
    const url=await serverURL();
    for(const [engine,type] of Object.entries(engines)){
      let browser;
      try{browser=await type.launch({headless:true});}
      catch(error){rows.push({engine,status:"BLOCKED",error:String(error)});continue;}
      try{
        for(const [width,height] of sizes){
          for(const id of variants){
            const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
            const page=await context.newPage();
            const tag=engine+"-"+width+"x"+height+"-"+id;
            const row={engine,width,height,id,status:"FAIL",errors:[],mediaCancellations:[],screens:[]};
            rows.push(row);
            page.on("pageerror",e=>row.errors.push(String(e)));
            page.on("requestfailed",r=>{
              const error=r.failure()?.errorText;
              // Audio elements can cancel speculative byte ranges and in-flight
              // media on reload. Verify MP3 delivery independently below.
              const canceledMusic = /\/assets\/audio\/nebula-(loop|groove)\.mp3$/.test(r.url())
                && ["net::ERR_ABORTED", "Cancelled", "cancelled", "Load request cancelled"].includes(error);
              (canceledMusic ? row.mediaCancellations : row.errors).push(r.url()+": "+error);
            });
            page.on("response",r=>{if(r.status()>=400)row.errors.push(r.status()+" "+r.url());});
            async function shot(stage){
              const file=tag+"-"+stage+".png";
              await page.screenshot({path:path.join(evidence,file)});
              row.screens.push(file);
            }
            try{
              const start=Date.now();
              await page.goto(url+id+"/index.html",{waitUntil:"domcontentloaded"});
              await page.waitForFunction(()=>window.SurvivorDemo?.ready(),{},{timeout:20000});
              await page.locator("#startBtn").waitFor({state:"visible"});
              assert(await page.locator("#startBtn").isEnabled(),"Start disabled");
              row.readyMs=Date.now()-start;
              row.geometry=await page.evaluate(()=>{
                const app=document.getElementById("app").getBoundingClientRect();
                const canvas=document.getElementById("game");
                return {appWidth:app.width,appHeight:app.height,logicalWidth:canvas.width,logicalHeight:canvas.height,
                  scrollOverflow:document.documentElement.scrollWidth>innerWidth,dpr:devicePixelRatio};
              });
              const {appWidth,appHeight,logicalWidth,logicalHeight,scrollOverflow,dpr}=row.geometry;
              const expected=id==="A"||portrait?Math.min(width,480):Math.min(width,height*(id.startsWith("B")?4/3:16/9));
              assert(closeTo(appWidth,expected),"Unexpected app width: "+appWidth+" expected "+expected);
              assert(!scrollOverflow&&dpr===1,"Viewport overflow or wrong DPR");
              if(id!=="A"&&!portrait)assert(closeTo(logicalHeight,510)&&closeTo(logicalWidth,510*appWidth/appHeight),"Wrong logical canvas aspect");
              if(id.includes("Q")&&!portrait){
                const tiles=page.locator(".cg-fusion-tile");
                assert(await tiles.count()===4,"Fusion showcase missing");
                for(let i=0;i<4;i++)assert(await tiles.nth(i).isVisible(),"Fusion tile hidden");
                const broken=await page.locator(".cg-fusion-tile img").evaluateAll(nodes=>nodes.filter(n=>!n.complete||n.naturalWidth===0).length);
                assert(broken===0,"Fusion icon did not load");
              }
              for (const track of ["loop", "groove"]) {
                const response=await context.request.get(url+id+"/assets/audio/nebula-"+track+".mp3", {headers:{Range:"bytes=0-511"}});
                assert(response.status()===206 && response.headers()["content-type"]==="audio/mpeg"
                  && (await response.body()).length===512,"MP3 range delivery failed: "+track);
              }
              await shot("home");
              await page.locator("#startBtn").click();
              await page.waitForFunction(()=>window.SurvivorDemo?.state()?.mode==="play",{},{timeout:15000});
              row.battleMs=Date.now()-start;
              await shot("battle");
              await page.waitForFunction(()=>window.SurvivorDemo?.state()?.mode==="upgrade",{},{timeout:25000});
              row.firstUpgradeSeconds=await page.evaluate(()=>SurvivorDemo.state().time);
              const cards=page.locator("#upgradeList [data-pick]");
              row.cards=await cards.count();
              assert(row.cards>0,"No visible cards");
              for(let i=0;i<row.cards;i++)assert(await cards.nth(i).isVisible(),"Upgrade card hidden "+i);
              await shot("upgrade");
              if(id.includes("Q")&&!portrait){
                assert(await cards.first().getAttribute("aria-keyshortcuts")==="1","Keyboard hint absent");
                await page.keyboard.press("Control+1");
                assert(await page.locator("#upgrade").isVisible(),"Modifier must not select");
                await page.keyboard.press("1");
              }else await cards.first().click();
              await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play",{},{timeout:10000});
              // Demonstrate genuine keyboard motion; no mutation of game state.
              const before=await page.evaluate(()=>SurvivorDemo.state().p);
              await page.keyboard.down("ArrowRight");
              await page.waitForTimeout(250);
              await page.keyboard.up("ArrowRight");
              const after=await page.evaluate(()=>SurvivorDemo.state().p);
              row.moved=Math.hypot(after.x-before.x,after.y-before.y);
              assert(row.moved>5,"No keyboard motion; check upgrade interruption in trace");
              // A short second upgrade can interrupt movement. Choose normally before pause.
              if(await page.locator("#upgrade").isVisible()){
                await cards.first().click();
                await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play",{},{timeout:10000});
              }
              await page.keyboard.press("p");
              await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="pause"&&!SurvivorDemo.saving(),{},{timeout:10000});
              const t=await page.evaluate(()=>SurvivorDemo.state().time);
              await shot("pause");
              await page.reload();
              await page.waitForFunction(()=>SurvivorDemo.ready(),{},{timeout:20000});
              await page.locator("#continueBtn").click();
              await page.waitForFunction((savedTime)=>SurvivorDemo.state()?.time>=savedTime-0.1,t,{timeout:10000});
              await shot("resume");
              assert(row.errors.length===0,"Runtime/network errors: "+row.errors.join("; "));
              row.status="PASS";
            }catch(e){row.error=String(e);try{await shot("failure")}catch{}}
            finally{await context.close();}
            console.log(tag,row.status,row.error||"");
          }
        }
      }finally{await browser.close();}
    }
  }finally{
    server.kill();
    const report={status:rows.length&&rows.every(r=>r.status==="PASS")?"PASS":"FAIL_OR_BLOCKED",scope:portrait?"portrait viewport with desktop input emulation":"desktop browser smoke",rows};
    fs.writeFileSync(path.join(evidence,"layout-smoke.json"),JSON.stringify(report,null,2)+"\n");
    if(report.status!=="PASS")process.exitCode=1;
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
