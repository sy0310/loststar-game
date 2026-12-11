/* Run the preserved RC3.3.11 fixtures against the baseline and both redesigns. */
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

const [job,out,baseline,candidateA,candidateB,engine="chrome"] = process.argv.slice(2);
assert(job && out && baseline && candidateA && candidateB);
const original=join(__dirname,"../quality-rc3311-ev05/test-ev05.cjs");
let code=readFileSync(original,"utf8");
function replaceOnce(from,to) {
  assert.equal(code.split(from).length,2,from);
  code=code.replace(from,to);
}

replaceOnce('Boolean(match[1])!==(tag!=="old") || (tag!=="old"&&!grids.includes(Number(match[2])))',
            '!match[1] || !grids.includes(Number(match[2]))');
replaceOnce('if(tag==="old"||fixture.award!=="spiralsaw")','if(fixture.award!=="spiralsaw")');
replaceOnce('if(width===821 && tag!=="old")','if(width===821)');
replaceOnce('{...normal,dense:false}', '{...normal,dense:process.env.EV05_DENSE==="1"}');
replaceOnce('const cases=job==="film"?','const cases=job==="growth-parity"?configs.map(fixture=>[fixture,false]):job==="film"?');
replaceOnce('count:job==="film"?264:96','count:job==="film"?264:job==="growth-parity"?240:96');

if (job==="film") {
  // Retain every 24 Hz sample so the one-tick contact flash appears in playback.
  replaceOnce('if(i%2===0 || !film) {','{');
  replaceOnce('evSaveFrame(i/2,','evSaveFrame(i,');
}

const scratch=mkdtempSync(join(tmpdir(),"ev05-refine-test-"));
try {
  const file=join(scratch,"test.cjs");
  writeFileSync(file,code);
  const launched=spawnSync(process.execPath,[file,job,out,baseline,candidateA,candidateB,engine],{stdio:"inherit"});
  if(launched.error) throw launched.error;
  process.exitCode=launched.status??1;
} finally {
  rmSync(scratch,{recursive:true,force:true});
}
