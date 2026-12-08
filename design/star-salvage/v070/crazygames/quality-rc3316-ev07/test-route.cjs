/* Reuse the published fresh-save pilot with the prism fusion route. */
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
  .replaceAll("blastwheel","eventhorizon").replaceAll("spiralsaw","kaleidoscope")
  .replaceAll('"blade"','"prism"')
  .replace('"missile","prism","prism","gravity"','"missile","blade","prism","gravity"').replaceAll('"magnet"','"refraction"')
  .replaceAll("bladeFirst","prismFirst").replaceAll("bladeCard","prismCard")
  .replaceAll("g.evolved.blade","g.evolved.prism").replaceAll("g.active.blade","g.active.prism")
  .replaceAll("EV05","EV07").replaceAll("BLADE_FIRST","PRISM_FIRST")
  .replace("EV07 and Blast Wheel","EV07 and Event Horizon")
  .replace('"413,601,1173,2927"','"413,601"');
const folder=mkdtempSync(join(tmpdir(),"ev07-route-"));
try {
  const temporary=join(folder,"pilot.cjs");
  writeFileSync(temporary,code);
  const run=spawnSync(process.execPath,[temporary,...process.argv.slice(2)],{stdio:"inherit"});
  if(run.error)throw run.error;
  process.exitCode=run.status??1;
} finally{
  rmSync(folder,{recursive:true,force:true});
}
