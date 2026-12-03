/* Composited 1080p Chrome frames with the game mixer from the same real session. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");

const [url,out,secondsText="18"] = process.argv.slice(2);
assert(url && out);
const seconds = Number(secondsText);
const size = {width:1920,height:1080};

async function main() {
  fs.mkdirSync(out);
  const frames = [];
  const browser = await chromium.launch({channel:"chrome",args:["--disable-renderer-backgrounding"]});
  try {
    const context = await browser.newContext({viewport:size,deviceScaleFactor:1});
    const page = await context.newPage();
    await page.goto(url,{waitUntil:"domcontentloaded",timeout:120000});
    await page.waitForFunction(()=>SurvivorDemo?.ready(),null,{timeout:120000});
    const cdp = await context.newCDPSession(page);
    cdp.on("Page.screencastFrame",({data,metadata,sessionId})=>{
      void cdp.send("Page.screencastFrameAck",{sessionId}).catch(()=>{});
      const file = "frame-" + String(frames.length).padStart(5,"0") + ".jpg";
      fs.writeFileSync(path.join(out,file),Buffer.from(data,"base64"));
      frames.push({file,seconds:metadata.timestamp});
    });
    await cdp.send("Page.startScreencast",{format:"jpeg",quality:72,maxWidth:1920,maxHeight:1080,everyNthFrame:4});
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorAudio.inspect().contextState==="running");
    const audioStart = await page.evaluate(()=>{
      const stream = SurvivorAudio.recordingStream();
      if (!stream?.getAudioTracks().length) throw Error("Missing mixer audio");
      const recorder = new MediaRecorder(stream,{mimeType:"audio/webm;codecs=opus"});
      const chunks = [];
      recorder.ondataavailable = event=>chunks.push(event.data);
      window.round3Audio = new Promise(resolve=>{
        recorder.onstop = async ()=>{
          const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
          let data = "";
          for (let i=0;i<bytes.length;i+=8192) data += String.fromCharCode(...bytes.subarray(i,i+8192));
          resolve(btoa(data));
        };
      });
      recorder.start(500);
      setTimeout(()=>recorder.stop(),20150);
      window.round3StopAudio = ()=>{if (recorder.state!=="inactive") recorder.stop();};
      const control = setInterval(()=>{
        const g = SurvivorDemo.state();
        if (g?.mode==="upgrade") document.querySelector("[data-pick]")?.click();
        if (g?.mode==="pause") document.getElementById("resumeBtn").click();
        if (g?.mode==="results") clearInterval(control);
      },150);
      return Date.now()/1000;
    });
    await page.keyboard.down("d");
    await page.waitForTimeout(Math.min(seconds,5)*1000);
    await page.keyboard.up("d");
    await page.keyboard.down("s");
    await page.waitForTimeout(Math.max(1,seconds-5)*1000);
    await page.keyboard.up("s");
    await cdp.send("Page.stopScreencast");
    const encoded = await page.evaluate(()=>{window.round3StopAudio(); return window.round3Audio;});
    const audio = Buffer.from(encoded,"base64");
    assert(audio.length > 3000 && frames.length>=12);
    fs.writeFileSync(path.join(out,"sound.webm"),audio);
    const concat = ["ffconcat version 1.0"];
    for (const [i,item] of frames.entries()) {
      concat.push("file '" + item.file + "'", "option framerate 1000");
      if (i + 1 < frames.length) concat.push("duration " + Math.max(.001,frames[i+1].seconds-item.seconds).toFixed(6));
    }
    fs.writeFileSync(path.join(out,"frames.ffconcat"),concat.join("\n") + "\n");
    const proof = await page.evaluate(()=>({
      build:SurvivorBuild,qa:Boolean(window.SurvivorQA), time:SurvivorDemo.state()?.time,
      sound:SurvivorAudio.inspect(), playerViewport:[innerWidth,innerHeight],
    }));
    fs.writeFileSync(path.join(out,"take.json"),JSON.stringify({status:"PASS",...proof,audioStart,
      frames:frames.length,first:frames[0].seconds,last:frames.at(-1).seconds},null,2)+"\n");
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
