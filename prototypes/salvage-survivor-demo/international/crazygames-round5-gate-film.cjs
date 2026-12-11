/* Capture the complete page around the native 15-minute transition, including its DOM panels. */
const fs=require("node:fs");
const path=require("node:path");
const wait=(milliseconds)=>new Promise(resolve=>setTimeout(resolve,milliseconds));

async function captureGate(page,out) {
  const read=()=>page.evaluate(()=>({state:r5LiveRead(false),clock:performance.timeOrigin+performance.now()}));
  await page.waitForFunction(()=>SurvivorDemo.state()?.time>=870 || SurvivorDemo.state()?.mode==="results",
    null,{timeout:1800000,polling:400});
  const start=await read();
  if (start.state.mode==="results") return {status:"RUN_ENDED_BEFORE_GATE",start};
  fs.mkdirSync(out);
  const connection=await page.context().newCDPSession(page);
  const images=[];
  const frames=[];
  connection.on("Page.screencastFrame",({data,metadata,sessionId})=>{
    images.push(data);
    frames.push({timestamp:metadata.timestamp,wall:Date.now()});
    connection.send("Page.screencastFrameAck",{sessionId}).catch(()=>{});
  });
  await connection.send("Page.startScreencast",{format:"jpeg",quality:78,maxWidth:1280,maxHeight:720,everyNthFrame:3});
  let stop;
  try {
    await page.waitForFunction(()=>SurvivorDemo.state()?.time>=927 || SurvivorDemo.state()?.mode==="results",
      null,{timeout:180000,polling:400});
    stop=await read();
    await wait(100);
  } finally {
    await connection.send("Page.stopScreencast").catch(()=>{});
    await connection.detach().catch(()=>{});
    for(const [index,image] of images.entries())
      fs.writeFileSync(path.join(out,`frame-${String(index).padStart(5,"0")}.jpg`),Buffer.from(image,"base64"));
    fs.writeFileSync(path.join(out,"timeline.json"),JSON.stringify({start,stop,frames},null,2)+"\n");
  }
  return {status:stop.state.phase==="endless" ? "PASS" : "ENDED",frames:frames.length,start:start.state.time,stop:stop.state.time};
}

module.exports={captureGate};
