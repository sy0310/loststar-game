/* Build a T1 candidate from the frozen RC1 packages. Flight controllers stay in the lab. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { contactRules } = require("./crazygames-rc2-combat.cjs");
const { swap } = require("./crazygames-round3-rules.cjs");

const pinned={
  cinematic:"fa5384446ef3c4cb543598bab1f59c2c95e88117b84e122c8b76052f466620cc",
  hangar:"a848d854a065303a5f645412f40b9d651bf434830efcc3c39ebdd5d19a6eb72a",
};
const sha=value=>createHash("sha256").update(value).digest("hex");

function keepStandardGroup(source) {
  return swap(source,'    return {id,mode,rule:meta.rule,bracket:meta.bracket,starter:meta.starter,',
    '    const rule=mode==="standard" && meta.rule.startsWith("r5.2/") ? "r5.1/"+meta.rule.slice(5) : meta.rule;\n'+
    '    return {id,mode,rule,bracket:meta.bracket,starter:meta.starter,');
}

function candidate(source) {
  source=contactRules(source,["T1"]);
  const replacements=[
    ['        r5Growth: "EG2R",','        r5Growth: "EG2R",\n        r5Contact: "T1",'],
    ['  function r5RuleKey(rules) {\n    return ["r5.1",rules.r5Balance,rules.r5Endless,rules.r5Growth].join("/");',
     '  function r5RuleKey(rules, phase) {\n    const version=phase==="endless" && rules.r5Contact==="T1" ? "r5.2" : "r5.1";\n'+
     '    return [version,rules.r5Balance,rules.r5Endless,rules.r5Growth].join("/");'],
    ['    const group=conditions.rule+":"+conditions.bracket;',
     '    const rule=g.r5.phase==="gate" ? r5RuleKey(g.rules,"endless") : conditions.rule;\n'+
     '    const group=rule+":"+conditions.bracket;'],
    ['r5Board.entries(profile,"endless",conditions.rule,conditions.bracket)',
     'r5Board.entries(profile,"endless",rule,conditions.bracket)'],
    ['(profile.voyages?.entries || []).map(row=>row.rule))].sort().reverse();',
     '(profile.voyages?.entries || []).filter(row=>row.mode===mode).map(row=>row.rule))].sort().reverse();'],
    ['        state.conditions?.rule!==r5RuleKey(rules) || state.conditions?.starter!==game.launchWeapon ||',
     '        state.conditions?.rule!==r5RuleKey(rules,state.phase) || state.conditions?.starter!==game.launchWeapon ||'],
    ['      world.r5.phase="endless";','      world.r5.phase="endless";\n      world.r5.conditions.rule=r5RuleKey(world.rules,"endless");'],
    ['        world.r5.phase="gate";','        world.r5.phase="gate";\n        world.r5.conditions.rule=r5RuleKey(world.rules,"gate");'],
    ['              ((r5Open() && enemy.t !== "elite"',
     '              ((r5Open() && g.rules.r5Contact==="T1" && enemy.t !== "elite"'],
    ['      (rules.r5Balance !== undefined && (!Object.hasOwn(r5StandardArms,rules.r5Balance) || rules.lateBalance !== "L6")) ||',
     '      (rules.r5Balance !== undefined && (!Object.hasOwn(r5StandardArms,rules.r5Balance) || rules.lateBalance !== "L6")) ||\n'+
     '      (rules.r5Contact !== undefined && (rules.r5Contact !== "T1" || rules.r5Balance !== "L7C2" ||\n'+
     '        rules.r5Endless !== "E3" || rules.r5Growth !== "EG2R")) ||'],
  ];
  for (const [before,after] of replacements) source=swap(source,before,after);
  return keepStandardGroup(source);
}

function build(out,home){
  assert(out && Object.hasOwn(pinned,home));
  const repo=path.resolve(__dirname,"../../..");
  const relative="design/star-salvage/v070/crazygames/quality-rc/packages/";
  const archive=path.join(repo,relative+(home==="hangar"?"lostship-v070-rc1-hangar.zip":"lostship-v070-rc1.zip"));
  assert.equal(sha(fs.readFileSync(archive)),pinned[home]);
  fs.mkdirSync(out);
  execFileSync("unzip",["-q",archive,"-d",out]);
  const read=file=>fs.readFileSync(path.join(out,file));
  const write=(file,data)=>fs.writeFileSync(path.join(out,file),data);
  const previous=JSON.parse(read("round5-manifest.json"));
  const {files,...old}=previous;
  const git=(...args)=>execFileSync("git",["-C",repo,...args],{encoding:"utf8"}).trim();
  const info={...old,version:"0.7.0-rc2",review:"RC2",contact:"T1",baseline:"c543088",
    parentSha256:pinned[home],commit:git("rev-parse","HEAD"),
    dirty:!!git("status","--porcelain","--",__filename,require.resolve("./crazygames-rc2-combat.cjs"))};
  write("src/game.js",candidate(read("src/game.js").toString()));
  write("src/persistence.js",keepStandardGroup(read("src/persistence.js").toString()));
  write("index.html",read("index.html").toString().replace(/window\.SurvivorBuild = \{[^\n]*\};/,
    "window.SurvivorBuild = "+JSON.stringify(info)+";"));
  write("round5-manifest.json",JSON.stringify({...info,
    files:Object.fromEntries(Object.keys(files).map(file=>[file,sha(read(file))]))},null,2)+"\n");
}

if (require.main===module) build(process.argv[2],process.argv[3]||"cinematic");
module.exports={candidate,keepStandardGroup};
