/* 1080p real-browser endurance and RAF diagnostics. No fast-forward. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { chromium } = require("@playwright/test");
const { routes } = require("./crazygames-full-art-test.cjs");
const { steer, inputDirections } = require("../tests/capture-v065.cjs");
const { swap } = require("./crazygames-round3-rules.cjs");

const [url, out, seedText = "28177", setting = "chrome", capture = "no", secondsText = "900"] = process.argv.slice(2);
assert(url && out, "Usage: <URL> <new report directory> <seed> [chrome|cpu4|edge] [video|composite|no] [seconds]");
const size = {width:1920,height:1080};
const seconds = Number(secondsText);
const seed = Number(seedText);
const startAt = Number(process.env.R3_TRACE_START_AT || 0);
const captureRate = Number(process.env.R3_CAPTURE_RATE || 30);
const videoRate = Number(process.env.R3_VIDEO_RATE || 1000000);
assert(startAt >= 0 && startAt < seconds && seconds <= 900,"Invalid trace time window");
const pathModule = file => path.join(out,file);
const sha = body => createHash("sha256").update(body).digest("hex");

async function mediaDeadline(operation, label) {
  let timer;
  try {
    return await Promise.race([operation,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error(label+" did not finish within 45 seconds")),45000);
    })]);
  } finally { clearTimeout(timer); }
}

function instrument(source) {
  let js = swap(source, "const QA = false;", "const QA = true;");
  js = swap(js, "    if (g && g.mode === \"play\") update(dt);",
    `    const beforeUpdate = performance.now();
    if (g && g.mode === "play") update(dt);
    const beforeRender = performance.now();`);
  js = swap(js, "    render();\n    raf = requestAnimationFrame(loop);",
    `    render();
    const afterRender = performance.now();
    window.r3Trace?.frame(timestamp, g, beforeUpdate, beforeRender, afterRender);
    raf = requestAnimationFrame(loop);`);
  if (js.includes('    return { schema: 1, seed, game };')) {
    js = swap(js, '  function captureSnapshot() {', '  function captureSnapshot() {\n    const before = performance.now();');
    js = swap(js, '    return { schema: 1, seed, game };',
      '    window.r3Trace?.span("checkpoint-clone", before, performance.now());\n    return { schema: 1, seed, game };');
  }
  return js;
}

async function main() {
  fs.mkdirSync(out);
  const report = {seed, setting, size, startAt, requested:seconds, rows:[], errors:[],
    scope:"Physical RAF and WebAudio, legal prebuilt three fusions and refits in a QA browser overlay, standard damage and enemy schedule."};
  const save = () => fs.writeFileSync(pathModule("realtime.json"),JSON.stringify(report,null,2) + "\n");
  const edge = setting === "edge" && process.env.R3_EDGE;
  assert(setting !== "edge" || edge, "Set R3_EDGE to the official Edge executable");
  const browser = await chromium.launch({
    ignoreDefaultArgs:["--mute-audio"],
    ...(edge ? {executablePath:edge} : {channel:"chrome"}),
    args:[
      "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding",
      "--disable-background-timer-throttling", "--disable-features=CalculateNativeWinOcclusion",
    ],
  });
  try {
    report.browser = browser.version();
    const composite = capture === "composite";
    const context = await browser.newContext({viewport:size,deviceScaleFactor:1,
      ...(composite && {recordVideo:{dir:out,size}})});
    const page = await context.newPage();
    page.on("pageerror", error => report.errors.push(error.message));
    await page.route("**/src/game.js", async route => {
      const response = await route.fetch();
      const body = await response.text();
      report.unchangedGameSha256 = sha(body);
      await route.fulfill({response,body:instrument(body)});
    });
    if (setting === "cpu4") {
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
    }
    let recording;
    if (capture !== "no") {
      recording = fs.createWriteStream(pathModule(composite ? "audio.webm" : "gameplay.webm"),{flags:"wx"});
      await page.exposeFunction("r3WriteVideo", encoded =>
        new Promise((resolve,reject) => recording.write(Buffer.from(encoded,"base64"), error => error ? reject(error) : resolve())));
    }
    await page.goto(url,{waitUntil:"domcontentloaded",timeout:120000});
    await page.waitForFunction(() => SurvivorDemo?.ready(),null,{timeout:120000});
    report.build = await page.evaluate(() => SurvivorBuild);
    await page.locator("#startBtn").click();
    await page.waitForFunction(() => SurvivorAudio.inspect().contextState === "running" && SurvivorAudio.inspect().unlocked);
    report.audioUnlockedByStart = true;
    await page.evaluate(({ steerSource, directions, recipes, seed, video, composite, startAt, captureRate, videoRate }) => {
      const q = SurvivorQA;
      const pilot = (0,eval)("(" + steerSource + ")");
      const g = q.startModel(seed,{hull:3,gun:3,engineering:{version:1,thrusters:6,salvage:6,plating:6}});
      g.active = {};
      g.qaLabel = "Realtime performance fixture";
      for (const [a, pa, ea, b, pb, eb, fusion] of recipes) {
        for (const [arm, support, evolution] of [[a,pa,ea],[b,pb,eb]]) {
          for (let i = 0; i < 5; i++) {
            if (!q.pick(arm) || !q.pick(support)) throw Error("Missing equipment");
          }
          if (!q.reward(true) || !q.pick(evolution)) throw Error("Missing evolution");
        }
        if (!q.reward(true) || !q.pick(fusion)) throw Error("Missing fusion");
      }
      if (startAt) {
        g.time=startAt;
        g.milestoneSeen=SurvivorBalance.showcase.milestones.filter(item=>item.at<startAt)
          .map(item=>item.type+":"+item.at);
      }
      const frames = [], spikes = [], events = [], cpuTasks = [];
      let frameBefore, workBefore, modeBefore, metricsCursor = g.metrics.events.length, direction = -1;
      const began = performance.now();
      let observer;
      if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
        observer = new PerformanceObserver(list => cpuTasks.push(...list.getEntries().map(task => ({
          start: task.startTime, elapsed: task.duration, attribution: task.attribution.map(a => a.containerType),
        }))));
        observer.observe({type:"longtask",buffered:false});
      }
      window.r3Trace = {
        span(event,start,end) { if (end - start >= 1) events.push({event,start,end,time:g.time}); },
        frame(stamp, current, updateStart, renderStart, end) {
          if (current !== g || modeBefore === "results") return;
          if (frameBefore !== undefined) {
            const elapsed = stamp - frameBefore;
            frames.push(elapsed);
            if (elapsed > 50) spikes.push({stamp,elapsed,time:g.time, mode:g.mode,
              update:renderStart-updateStart,render:end-renderStart, precedingWork:workBefore, enemies:g.enemy.length,
              bullets:g.shots.length, particles:g.particles.length, bosses:g.enemy.filter(enemy => enemy.t === "boss").length});
          }
          frameBefore = stamp;
          workBefore = {stamp, update:renderStart-updateStart, render:end-renderStart, end};
          if (modeBefore !== g.mode) events.push({event:"mode:" + g.mode,start:stamp,time:g.time});
          modeBefore = g.mode;
          while (metricsCursor < g.metrics.events.length) {
            const actual = g.metrics.events[metricsCursor++];
            if (["upgrade","boss","elite","bossDefeated","evo","fusion"].includes(actual.kind))
              events.push({event:actual.kind,id:actual.id,start:stamp,time:actual.time});
          }
        },
      };
      const timer = setInterval(() => {
        if (g.mode === "results") {
          clearInterval(timer);
          return;
        }
        if (g.mode === "upgrade") {
          const repair = g.presented.findIndex(item => item.id === "repair");
          if (!q.select(Math.max(0, repair))) throw Error("Could not pick a legal offer");
        }
        direction = pilot(g,direction,true,{width:1920,height:1080,hudTop:105});
        g.keys = Object.fromEntries(directions[direction].map(key => [key,true]));
      },90);
      window.r3Read = full => {
        const sound = SurvivorAudio.inspect();
        const now = performance.now();
        const result = {time:g.time, mode:g.mode, wall:(now-began)/1000,hp:g.p.hp,kills:g.kills,level:g.level,
          bossKilled:g.bossKilled, fusions:Object.keys(g.fused),
          enemies:g.enemy.length, memory:performance.memory?.usedJSHeapSize ?? null,
          audio:{unlocked:sound.unlocked,context:sound.contextState,muted:sound.settings?.muted,
            starts:sound.musicStarts,mediaStarts:sound.externalMusic?.mediaStarts,played:sound.played},
          frameCount:frames.length, above50:spikes.length, above100:spikes.filter(v=>v.elapsed>100).length,
          above250:spikes.filter(v=>v.elapsed>250).length};
        if (!full) return result;
        observer?.disconnect();
        const sorted = [...frames].sort((a,b)=>a-b);
        const p = ratio => sorted[Math.floor((sorted.length-1)*ratio)] ?? null;
        return {...result,p50:p(.5),p95:p(.95),p99:p(.99),max:sorted.at(-1),cpuTasks,events,
          spikes:spikes.map(spike => ({...spike,
            nearby:events.filter(event=>Math.abs(event.start-spike.stamp)<180),
            tasks:cpuTasks.filter(task=>task.start<spike.stamp+20&&task.start+task.elapsed>spike.stamp-spike.elapsed),
          })),
          audioFull:sound};
      };
      if (video) {
        const canvas = document.querySelector("canvas");
        const gameVideo = composite ? null : canvas.captureStream(captureRate).getVideoTracks()[0];
        const gameAudio = SurvivorAudio.recordingStream()?.getAudioTracks()[0];
        if ((!composite && !gameVideo) || !gameAudio) throw Error("Missing capture track");
        const recorder = new MediaRecorder(new MediaStream([gameVideo,gameAudio].filter(Boolean)),{
          mimeType:composite ? "audio/webm;codecs=opus" : "video/webm;codecs=vp8,opus",
          videoBitsPerSecond:videoRate,audioBitsPerSecond:92000,
        });
        let write = Promise.resolve();
        recorder.ondataavailable = ({data}) => {
          if (!data.size) return;
          write = write.then(async () => {
            const dataUrl = await new Promise((resolve,reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = reject;
              reader.readAsDataURL(data);
            });
            await window.r3WriteVideo(dataUrl.slice(dataUrl.indexOf(";base64,") + 8));
          });
        };
        window.r3StopVideo = () => new Promise((resolve,reject) => {
          recorder.onstop = () => write.then(resolve,reject);
          recorder.stop();
        });
        recorder.start(1200);
        window.r3VideoBegan = performance.now();
      }
    }, {steerSource:steer.toString(),directions:inputDirections,recipes:[routes[3],routes[0],routes[2]],seed,
        video:capture!=="no",composite,startAt,captureRate,videoRate});
    const milestones = [...new Set([10,30,60,120,180,300,450,600,750,seconds].filter(n=>n>startAt&&n<=seconds))];
    for (const target of milestones) {
      await page.waitForFunction(t => {
        const g = SurvivorDemo.state();
        return g.time >= t || g.mode === "results";
      },target,{polling:1000,timeout:600000});
      const row = await page.evaluate(() => r3Read(false));
      report.rows.push(row);
      save();
      console.log(setting,seed,target,row.mode,row.time.toFixed(1),row.kills);
      if (target === seconds || row.mode === "results") break;
      if ([30,300,600].includes(target) && process.env.R3_SCREENSHOTS === "1")
        await page.screenshot({path:pathModule("live-" + target + ".png"),timeout:8000}).catch(error => {
          (report.captureErrors ??= []).push(error.message);
        });
    }
    report.end = await page.evaluate(() => r3Read(true));
    // Preserve the completed timeline even if a native video finalizer stalls.
    if (composite) report.compositor = {initialAudioOffset:await page.evaluate(()=>r3VideoBegan/1000)};
    save();
    if (recording) {
      await mediaDeadline(page.evaluate(() => r3StopVideo()),"Audio recorder");
      await mediaDeadline(new Promise((resolve,reject) =>
        recording.end(error => error ? reject(error) : resolve())),"Audio file");
    }
    if (composite) {
      const video = page.video();
      await mediaDeadline(context.close(),"Browser context");
      await mediaDeadline(video.saveAs(pathModule("compositor.webm")),"Compositor file");
      await video.delete();
    }
    report.status = report.end.time >= seconds && report.end.audio.context === "running" &&
      report.end.audio.unlocked && !report.end.audio.muted &&
      (seconds < 900 || report.end.mode === "results" && report.end.hp > 0 && report.end.bossKilled) &&
      !report.errors.length ? "PASS" : "FAIL";
    save();
    assert.equal(report.status,"PASS");
  } catch (error) {
    report.status ??= "FAIL";
    report.error = String(error);
    save();
    throw error;
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
