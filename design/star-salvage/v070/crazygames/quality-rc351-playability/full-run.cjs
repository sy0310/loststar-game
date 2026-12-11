/* Record a whole normal browser run at game-clock speed. QA exposes fixed steps only. */
const assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
const {once}=require("node:events");
const fs=require("node:fs");
const path=require("node:path");
const {createRequire}=require("node:module");
const [url,out,name="strategy",seed="157932",duration="930",focus="thunderhive"]=process.argv.slice(2);
const upstream=path.resolve(__dirname,"../quality-rc35-playability/live.cjs");
let source=fs.readFileSync(upstream,"utf8");
function swap(before,after){
  assert.equal(source.split(before).length,2,before);
  source=source.replace(before,after);
}
swap("const route=policy.planned||policy.preferred?routes[0]:null;",
     "const route=policy.planned||policy.preferred?routes.find(r=>r.id===capture.focus):null;");
swap("    const read=()=>page.evaluate(()=>SurvivorQA.state());",
     "    const session=await page.context().newCDPSession(page);\n"+
     "    await capture.begin(out);\n"+
     "    const frame=()=>capture.frame(session,page);\n"+
     "    const read=()=>page.evaluate(()=>SurvivorQA.state());");
swap('      if(g.mode==="upgrade"){', '      if(g.mode==="upgrade"){\n        await frame();await frame();');
swap("        const selected=play.choose(g,policy.policy,random,route);",`        let selected=play.choose(g,policy.policy,random,route);
        if(capture.followHints && g.level%2===0){
          const hint=await page.locator("#upgradeList [data-pick]").evaluateAll(cards=>cards.findIndex(node=>{
            const line=node.querySelector(".rc351-tip")?.textContent||"";
            return line.includes("Supports current defence") || line.includes("Adds needed firepower");
          }));
          if(hint>=0)selected=hint;
        }`);
swap('      if(g.mode==="r5Gate"){', '      if(g.mode==="r5Gate"){\n        await frame();await frame();');
swap('      if(g.mode==="results"||g.time>=max)break;',
     '      if(g.mode==="results"||g.time>=max-1e-8)break;');
swap('      await page.evaluate(delta=>SurvivorQA.step(delta),seconds);',`      let remaining=seconds;
      while(remaining>1e-8){
        const delta=Math.min(.15,remaining);
        const status=await page.evaluate(dt=>{SurvivorQA.step(dt);SurvivorQA.runRender();return SurvivorQA.state().mode;},delta);
        await capture.frame(session,page,false);
        if(status!=="play")break;
        remaining-=delta;
      }`);
swap('    assert.deepEqual(errors,[]);','    assert.deepEqual(errors,[]);\n    await frame();\n    const recording=await capture.end();');
swap('final,recorded},null,2)','final,recorded,recording},null,2)');
swap('  }finally{await browser.close();}','  }finally{await capture.end();await browser.close();}');
const capture={
  focus,
  followHints:process.env.RC351_FOLLOW_HINTS==="1",
  traceOnly:process.env.RC351_TRACE_ONLY==="1",
  count:0,
  async begin(folder){
    if(this.traceOnly)return;
    this.file=path.join(folder,"full-run.mp4");
    this.encoder=spawn("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","image2pipe","-framerate","20/3","-i","-",
      "-an","-vf","pad=ceil(iw/2)*2:ceil(ih/2)*2","-c:v","libx264","-threads","2","-preset","veryfast","-crf","27",
      "-maxrate","535k","-bufsize","1100k","-pix_fmt","yuv420p","-movflags","+faststart",this.file],
      {stdio:["pipe","ignore","inherit"]});
    this.closed=once(this.encoder,"close");
  },
  async frame(cdp,page,paint=true){
    if(this.traceOnly)return;
    if(paint)await page.evaluate(()=>SurvivorQA.runRender());
    const {data}=await cdp.send("Page.captureScreenshot",{format:"jpeg",quality:75,optimizeForSpeed:true});
    if(!this.encoder.stdin.write(Buffer.from(data,"base64")))await once(this.encoder.stdin,"drain");
    this.count++;
    if(this.count%600===0)console.log("Captured frames",this.count);
  },
  async end(){
    if(this.traceOnly)return {continuous:false,note:"Event and input trace only."};
    if(!this.encoder)return undefined;
    this.encoder.stdin.end();
    const [result]=await this.closed;
    this.encoder=null;
    assert.equal(result,0);
    return {file:"full-run.mp4",frames:this.count,framesPerSecond:20/3,continuous:true,followHints:this.followHints,
      note:"Fixed-step Chrome gameplay at natural game-clock speed; card and endless gate shown briefly; capture is silent."};
  },
};
new Function("require","__dirname","capture",source)(createRequire(upstream),path.dirname(upstream),capture);
