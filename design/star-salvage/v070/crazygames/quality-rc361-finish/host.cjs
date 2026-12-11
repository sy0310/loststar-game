/* Cross-origin sandbox iframe, autoplay and local controlled-load checks. */
const {chromium}=require("@playwright/test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const [url,destination]=process.argv.slice(2);
async function main(){
  const browser=await chromium.launch({channel:"chrome",ignoreDefaultArgs:["--mute-audio"]});
  try{
    const results=[];
    for(const [width,height] of [[1280,720],[821,462],[390,844]]){
      const page=await browser.newPage({viewport:{width,height},hasTouch:width<500,isMobile:width<500});
      const errors=[],requests=[];
      if(width===1280)await page.addInitScript(()=>{
        const NativeAudio=window.Audio;
        window.rc361Audio=[];
        window.Audio=class extends NativeAudio{
          constructor(...options){super(...options);window.rc361Audio.push(this);}
        };
      });
      page.on("pageerror",error=>errors.push(error.message));
      page.on("response",res=>{if(res.status()>=400)requests.push(res.url());});
      await page.goto(url+"frame");
      const frame=page.frames().find(f=>f.parentFrame());
      await frame.waitForFunction(()=>SurvivorDemo?.ready());
      await frame.locator("#startBtn").click();
      await frame.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      await frame.waitForFunction(()=>SurvivorAudio.inspect().externalMusic.activeMedia>0,null,{timeout:12000});
      const playing=await frame.evaluate(()=>SurvivorAudio.inspect());
      const initial=await frame.evaluate(()=>SurvivorDemo.state().time);
      if(width<500){
        const client=await page.context().newCDPSession(page);
        await client.send("Emulation.setCPUThrottlingRate",{rate:4});
        await frame.waitForFunction(start=>SurvivorDemo.state().time-start>1,initial);
        await client.send("Emulation.setCPUThrottlingRate",{rate:1});
      }
      let paused;
      await frame.locator("#pauseBtn").click();
      await frame.waitForFunction(()=>SurvivorDemo.state()?.mode==="pause"&&SurvivorAudio.inspect().externalMusic.activeMedia===0);
      paused=await frame.evaluate(()=>SurvivorAudio.inspect());
      await frame.locator("#resumeBtn").click();
      await frame.waitForFunction(()=>SurvivorAudio.inspect().externalMusic.activeMedia>0);
      const resumed=await frame.evaluate(()=>SurvivorAudio.inspect());
      assert(resumed.externalMusic.activeMedia===1);
      assert(playing.externalMusic.mediaFailures===0&&resumed.externalMusic.mediaFailures===0);
      let transition=null;
      if(width===1280){
        await frame.evaluate(()=>{
          const active=window.rc361Audio.find(el=>!el.paused&&Number.isFinite(el.duration));
          if(!active)throw Error("Active playlist audio unavailable");
          active.currentTime=active.duration-2.05;
        });
        await frame.waitForFunction(()=>SurvivorAudio.inspect().externalMusic.fadesCompleted>=1,null,{timeout:12000});
        const next=await frame.evaluate(()=>SurvivorAudio.inspect().externalMusic);
        assert.notEqual(next.activeTrack,playing.externalMusic.activeTrack);
        assert(next.activeMedia===1&&next.mediaFailures===0);
        transition={scope:"Seek active track near its end to exercise the real scheduled crossfade",
          from:playing.externalMusic.activeTrack,to:next.activeTrack,completed:next.fadesCompleted,
          maxSimultaneous:next.maxMediaPlaying};
      }
      assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
      results.push({width,height,throttleProbe:width<500?4:null,playing:{unlocked:playing.unlocked,
        activeMedia:playing.externalMusic.activeMedia,track:playing.externalMusic.activeTrack},
        paused:{activeMedia:paused.externalMusic.activeMedia},resumed:{activeMedia:resumed.externalMusic.activeMedia},transition});
      await page.close();
    }
    await fs.writeFile(destination,JSON.stringify({scope:"Local sandboxed cross-origin iframe",version:browser.version(),results},null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
