/* Run the real paired browser harness, saving the exact tick and visible hull label before each PNG. */
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const upstream=path.resolve(__dirname,"../quality-rc348-global/capture.cjs");
let code=fs.readFileSync(upstream,"utf8");
function edit(before,after){
  assert.equal(code.split(before).length,2,before);
  code=code.replace(before,after);
}
edit('process.env.RC348_PARENT?"0.7.0-rc3.4.6-b":"0.7.0-rc3.4.8"',
     'process.env.RC349_BEFORE?"0.7.0-rc3.4.8":"0.7.0-rc3.4.9"');
const at=code.indexOf("const selection=process.env.RC348_SCENES");
assert(at>0);
code=code.slice(0,at)+`
replace('        if(record){qa.mixPaint();await mixedFrame(i);}',\`        if(record){
          qa.mixPaint();
          const frozen=qa.mixState();
          if(JSON.stringify(state)!==JSON.stringify(frozen))throw Error("State changed while painting tick "+i);
          const boss=state.enemies.find(e=>e[1]==="boss");
          const label=document.getElementById("bossBar").textContent.replace(/\\\\s+/g," ").trim();
          if(boss && !label.includes(String(Math.ceil(boss[4]))))throw Error("Boss HUD did not match current tick: "+i+" "+label+" "+boss[4]);
          trace[i].visibleBoss=boss?{id:boss[0],hp:boss[4],maxHP:boss[5],label}:null;
          await mixedFrame(i);
          if(qa.mixState().time!==frozen.time)throw Error("Simulation tick changed during screenshot "+i);
        }\`);
`+code.slice(at);
new Function("require","__dirname",code)(createRequire(upstream),path.dirname(upstream));
