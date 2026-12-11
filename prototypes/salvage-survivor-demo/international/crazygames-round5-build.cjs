/* Both homes intentionally use the same combat and storage bytes. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const {createHash}=require("node:crypto");
const {standard}=require("./crazygames-round5-balance.cjs");
const {persistence}=require("./crazygames-round5-board.cjs");
const {voyage}=require("./crazygames-round5-runtime.cjs");
const {markup}=require("./crazygames-round5-ui.cjs");

const [out,arm="L7C",curve="E1",growth="EG0",home="cinematic"]=process.argv.slice(2);
assert(out&&["cinematic","hangar"].includes(home));
const digest=value=>createHash("sha256").update(value).digest("hex");
const repo=path.resolve(__dirname,"../../..");
const source=path.resolve(repo,"design/star-salvage/v070/crazygames/quality-round4/packages/lostship-v070-round4-l6-cinematic.zip");
const sha=digest(fs.readFileSync(source));
assert.equal(sha,"a842eae61b70cb3692b29f48a4e9cc9790242549f14633e941d74518585fa624");
fs.mkdirSync(out);
execFileSync("unzip",["-q",source,"-d",out]);
const read=name=>fs.readFileSync(path.join(out,name),"utf8");
const write=(name,text)=>fs.writeFileSync(path.join(out,name),text);
const git=args=>execFileSync("git",["-C",repo,...args],{encoding:"utf8"}).trim();
const game=voyage(standard(read("src/game.js"),arm),curve,growth);
assert.equal(game.split("const QA = false;").length,2);
write("src/game.js",game);
write("src/persistence.js",persistence(read("src/persistence.js")));
write("src/round5.css",fs.readFileSync(path.join(__dirname,"crazygames-round5.css"),"utf8"));
const revision=growth.endsWith("B") ? ".growth-preview1" : ".r3";
const identity={version:"0.7.0-round5."+curve.toLowerCase()+revision,review:"R5",arm,curve,growth,home,
  baseline:"b43f507",commit:git(["rev-parse","HEAD"]),dirty:Boolean(git(["status","--short","--","prototypes/salvage-survivor-demo"])),
  artCount:169,parentSha256:sha};
let html=markup(read("index.html"));
if(home==="hangar") html=html.replace("r2-cinematic","r2-hangar");
html=html.replace(/window\.SurvivorBuild = \{[^\n]*\};/,"window.SurvivorBuild = "+JSON.stringify(identity)+";");
write("index.html",html);
const outcomes=["src/game.js","src/persistence.js","src/balance.js","src/art-catalog.js","index.html","src/round5.css"];
write("round5-manifest.json",JSON.stringify({...identity,files:Object.fromEntries(outcomes.map(name=>[name,digest(read(name))]))},null,2)+"\n");
