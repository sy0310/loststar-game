/* Native Safari via its WebDriver, with the same production package as the Chrome runs. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {setTimeout:delay}=require("node:timers/promises");
const [driver,origin,out]=process.argv.slice(2);
assert(driver && origin && out,"Usage: <Safari WebDriver URL> <game URL> <evidence directory>");
assert.equal(new URL(driver).hostname,"127.0.0.1","Use a local Safari WebDriver");
const result={scope:"Native Safari, production HTTP, normal new save, WebDriver UI input",cases:[]};
let session;

async function request(command,method="GET",body) {
  const response=await fetch(driver+command,{method,headers:{"content-type":"application/json"},
    body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
  const {value}=await response.json();
  if (!response.ok || value?.error) throw Error(JSON.stringify(value));
  return value;
}
const call=(endpoint,method,body)=>request(`/session/${session}${endpoint}`,method,body);
const run=(script,...args)=>call("/execute/sync","POST",{script,args});

async function wait(script,timeout=25000) {
  const end=Date.now()+timeout;
  do {
    const state=await run(script);
    if (state) return state;
    await delay(170);
  } while (Date.now()<end);
  throw Error(`Timed out: ${script}`);
}

async function click(value) {
  const element=await call("/element","POST",{using:"css selector",value});
  await call(`/element/${Object.values(element)[0]}/click`,"POST",{});
}
const sound=`const a=window.SurvivorAudio?.inspect();return a && {context:a.contextState,unlocked:a.unlocked,played:a.played,muted:a.settings.muted};`;

async function main(){
  await fs.mkdir(out);
  try {
    const created=await request("/session","POST",{capabilities:{alwaysMatch:{browserName:"safari"}}});
    session=created.sessionId;
    result.browser=created.capabilities.browserName;
    result.version=created.capabilities.browserVersion;
    await call("/window/rect","POST",{width:1280,height:720});
    await call("/url","POST",{url:origin});
    await wait("return window.SurvivorDemo?.ready()");
    result.build=await run("return window.SurvivorBuild");
    assert.equal(await run("return typeof window.SurvivorQA"),"undefined");
    await click("#r5Records");
    assert(await wait('return document.querySelector("#r5NoRecord")?.getClientRects().length !== 0'));
    await click("#r5BoardBack");
    await click("#startBtn");
    const card=await wait(`const g=SurvivorDemo.state();if(g?.mode==="upgrade") return {time:g.time,kills:g.kills};`);
    const first=await run(`return SurvivorDemo.state().presented[0]`);
    const id=await run(`return SurvivorDemo.store().active.id`);
    assert(card.time<60 && card.kills>0);
    await click("#upgradeList [data-pick]");
    await wait('return SurvivorDemo.state()?.mode==="play" && !SurvivorDemo.saving()');
    await click("#pauseBtn");
    await wait('return SurvivorDemo.state()?.mode==="pause" && !SurvivorDemo.saving()');
    const audio=await run(sound);
    assert.equal(audio.context,"running");
    assert(audio.unlocked && !audio.muted);
    const paused=await run("return SurvivorDemo.state().time");
    await delay(400);
    assert.equal(await run("return SurvivorDemo.state().time"),paused);
    await call("/refresh","POST",{});
    await wait("return window.SurvivorDemo?.ready()");
    await click("#continueBtn");
    await wait('return SurvivorDemo.state()?.mode==="play" && !SurvivorDemo.saving()');
    const restored=await run(`const g=SurvivorDemo.state();return {time:g.time,id:SurvivorDemo.store().active.id,phase:g.r5.phase,active:g.active,passive:g.passive}`);
    assert.equal(restored.id,id);
    assert.equal(restored.phase,"standard");
    assert(restored.time>=paused && restored.time<paused+4);
    await fs.writeFile(path.join(out,"safari-resume.png"),Buffer.from(await call("/screenshot"),"base64"));
    result.cases.push({card,first,paused,restored,audio});
    result.status="PASS";
  } catch(error){result.status="FAIL";result.error=String(error);throw error;}
  finally{
    if(session) await call("","DELETE").catch(()=>{});
    await fs.writeFile(path.join(out,"browser.json"),JSON.stringify(result,null,2)+"\n");
  }
}

main().catch(error=>{console.error(error);process.exitCode=1;});
