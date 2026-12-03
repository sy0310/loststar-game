/* Standalone CrazyGames candidate derived from the pinned stage-three review. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const {createHash} = require("node:crypto");
const {swap} = require("./crazygames-round3-rules.cjs");
const {reviseSupport} = require("./crazygames-round3-support.cjs");
const archive = require("./crazygames-round3-archive.cjs");
const art = require("./crazygames-round3-art.cjs");
const formations = require("./crazygames-round2-formations.cjs");
const {tune,flags} = require("./crazygames-round4-rules.cjs");

const [directory, arm="L6", home="cinematic", previews] = process.argv.slice(2);
assert(directory && Object.hasOwn(flags,arm) && ["cinematic","hangar"].includes(home),
  "Usage: <new output dir> [late arm] [cinematic|hangar] [final previews]");
const repo=path.resolve(__dirname,"../../..");
const design=path.join(repo,"design/star-salvage/v070/crazygames");
const git = args => execFileSync("git",["-C",repo,...args],{encoding:"utf8"}).trim();
const sha = file => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const [basePath,expected]= home==="cinematic" ?
  ["quality-round3/packages/lostship-v070-round3-support.zip","49b5cee226481cbba8ff4f2314490c732e1d7035a3925d57732704c1ba1b2b0a"] :
  ["quality-round2/packages/lostship-v070-round2-c3b.zip","4e290cf2298251120df09c92f9487bda36eca20e4ca6bc14972e6e7c7e6be5b9"];
const zip=path.join(design,basePath);
assert.equal(sha(zip),expected,"Frozen input archive");
fs.mkdirSync(directory);
execFileSync("unzip",["-q",zip,"-d",directory]);
const read = file => fs.readFileSync(path.join(directory,file),"utf8");
const write = (file, contents) => fs.writeFileSync(path.join(directory,file),contents);
let game=read("src/game.js");
let html=read("index.html");
if(home==="hangar"){
  game=art.reviseGame(archive.reviseGame(reviseSupport(formations.reviseGame(game),{leanSave:true})));
  html=art.reviseMarkup(archive.reviseMarkup(html));
  write("src/persistence.js",archive.reviseStore(read("src/persistence.js")));
  write("src/locale.css",read("src/locale.css")+"\n"+fs.readFileSync(path.join(__dirname,"crazygames-round3.css"),"utf8"));
  fs.mkdirSync(path.join(directory,"assets/r3-preview"),{recursive:true});
  for(const name of art.previewFiles) fs.copyFileSync(path.join(design,"quality-round3/previews",name),path.join(directory,"assets/r3-preview",name));
}
game=tune(game,arm);
if (flags[arm].includes("recommend")) {
  game=swap(game,
    '(option.firepowerRecommended ? \' <span class="cg-fire-pick">即时火力</span>\' : "") +',
    '(option.firepowerRecommended ? \' <span class="cg-fire-pick">即时火力</span>\' : "") +\n'+
    '          (option.defenseRecommended ? \' <span class="cg-fire-pick">\' + round2Label("生存推荐", "Survival pick") + \'</span>\' : "") +');
}
write("src/game.js",game);
const previous=html.match(/window\.SurvivorBuild = (\{[^\n]*\});/);
assert(previous,"Missing build identity");
const identity={version:"0.7.0-round4."+arm.toLowerCase(),review:"R4",arm,home,
  commit:git(["rev-parse","HEAD"]),dirty:Boolean(git(["status","--porcelain","--","prototypes/salvage-survivor-demo"])),
  baselineRuntime:"5365079",baselineEvidence:"9096008",waves:"F1",
  artCount:JSON.parse(previous[1]).artCount,previewSource:previews?"stage-four same rules capture":"stage-three reference"};
write("index.html",html.replace(previous[0],"window.SurvivorBuild = "+JSON.stringify(identity)+";"));
if(previews) {
  for (const name of art.previewFiles) fs.copyFileSync(path.join(previews,name),path.join(directory,"assets/r3-preview",name));
}
const fileList=["index.html","src/game.js","src/balance.js","src/persistence.js","src/locale.css","src/art-catalog.js",
  ...art.previewFiles.map(name=>"assets/r3-preview/"+name)];
write("round4-manifest.json",JSON.stringify({...identity,basePath,baseSha256:expected,
  files:Object.fromEntries(fileList.map(name=>[name,sha(path.join(directory,name))]))},null,2)+"\n");
