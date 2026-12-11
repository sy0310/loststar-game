/* Reuse the real RAF recorder and record the host conditions with fixed worker duty. */
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const assert=require("node:assert/strict");
const { spawn }=require("node:child_process");
const { Worker }=require("node:worker_threads");

const [url,out,setting="idle",seconds="900",browser="chrome",capture="no"]=process.argv.slice(2);
assert(url && out && ["idle","controlled","low"].includes(setting) && ["no","video","composite"].includes(capture));
const workers=setting==="controlled"?2:0;
const machines=Array.from({length:workers},()=>new Worker(`
  let value=9;
  function cycle(){
    const until=performance.now()+160;
    while(performance.now()<until) for(let i=0;i<9000;i++) value=Math.imul(value ^ i,1664525)+1013904223;
    setTimeout(cycle,140);
  }
  cycle();`,{eval:true}));
const snapshots=[];
function sampleHost(){
  snapshots.push({elapsedSeconds:os.uptime(),load:os.loadavg(),freeBytes:os.freemem(),
    cpu:os.cpus().map(cpu=>cpu.times)});
}
sampleHost();
const timer=setInterval(sampleHost,10000);
const test=spawn(process.execPath,[path.join(__dirname,"crazygames-round3-realtime.cjs"),url,out,"92",
  setting==="low"?"cpu4":browser,capture,seconds],{stdio:"inherit"});
function stop(){test.kill("SIGTERM");}
process.once("SIGINT",stop);
process.once("SIGTERM",stop);
test.once("exit",async(code,signal)=>{
  clearInterval(timer);
  sampleHost();
  await Promise.all(machines.map(worker=>worker.terminate()));
  if(fs.existsSync(out)) fs.writeFileSync(path.join(out,"host.json"),JSON.stringify({
    setting,workers,capture,workerDuty:workers?"160 ms work + 140 ms nominal pause":null,
    cpus:os.cpus().length,platform:os.platform(),model:os.cpus()[0].model,memory:os.totalmem(),
    elapsedSamples:snapshots, exit:code,signal
  },null,2)+"\n");
  process.exitCode=code??1;
});
