/* Reuse the published fresh-save pilot with the shield fusion route. */
const assert=require("node:assert/strict");
const {spawnSync}=require("node:child_process");
const {mkdtempSync,readFileSync,writeFileSync,rmSync}=require("node:fs");
const {tmpdir}=require("node:os");
const {join,resolve}=require("node:path");
const source=join(__dirname,"../quality-rc3311-ev05/test-route.cjs");
const repository=resolve(__dirname,"../../../../..");
const core=join(repository,"prototypes/salvage-survivor-demo");
let code=readFileSync(source,"utf8");
assert(code.includes('const core = "../../../../../prototypes/salvage-survivor-demo";'));
code=code.replace('const core = "../../../../../prototypes/salvage-survivor-demo";',`const core=${JSON.stringify(core)};`)
  .replaceAll("blastwheel","ionbastion").replaceAll("spiralsaw","reactiveaegis")
  .replaceAll('"blade"','"shield"').replaceAll('"magnet"','"armor"')
  .replaceAll("bladeFirst","shieldFirst").replaceAll("bladeCard","shieldCard")
  .replaceAll("g.evolved.blade","g.evolved.shield").replaceAll("g.active.blade","g.active.shield")
  .replaceAll("EV05","EV06").replaceAll("BLADE_FIRST","SHIELD_FIRST")
  .replace("EV06 and Blast Wheel","EV06 and Starship Bastion")
  .replace('"413,601,1173,2927"','"413,601"');
const folder=mkdtempSync(join(tmpdir(),"ev06-route-"));
try {
  const temporary=join(folder,"pilot.cjs");
  writeFileSync(temporary,code);
  const run=spawnSync(process.execPath,[temporary,...process.argv.slice(2)],{stdio:"inherit"});
  if(run.error)throw run.error;
  process.exitCode=run.status??1;
} finally{
  rmSync(folder,{recursive:true,force:true});
}
