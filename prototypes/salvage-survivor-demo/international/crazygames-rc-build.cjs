const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { baseGameSha, gameRules } = require("./crazygames-rc.cjs");
const { swap } = require("./crazygames-round3-rules.cjs");

const [out, growth="EG2R", home="cinematic"] = process.argv.slice(2);
const pinned = {
  cinematic:["f4f24d2992913688990ce8921ff8e95e43fc73809e2b9625dab260828b9e8a5d","cinematic"],
  hangar:["4b4e40b23b9bf094219d7cca664d44a733546f53ead41df923e29b2a95ec916d","hangar"],
};
assert(out && Object.hasOwn(pinned,home));
const repo=path.resolve(__dirname,"../../..");
const [parentSha256,theme]=pinned[home];
const archive=path.join(repo,`design/star-salvage/v070/crazygames/quality-round5/packages/lostship-v070-round5-candidate-${theme}.zip`);
const sha=data=>createHash("sha256").update(data).digest("hex");
assert.equal(sha(fs.readFileSync(archive)),parentSha256);
fs.mkdirSync(out);
execFileSync("unzip",["-q",archive,"-d",out]);
const read=file=>fs.readFileSync(path.join(out,file),"utf8");
const write=(file,data)=>fs.writeFileSync(path.join(out,file),data);
assert.equal(sha(read("src/game.js")),baseGameSha);
const base=JSON.parse(read("round5-manifest.json"));
const version=growth==="EG2R" ? "0.7.0-rc1" : "0.7.0-rc1-backup";
const git=(...args)=>execFileSync("git",["-C",repo,...args],{encoding:"utf8"}).trim();
const {files:ignored,...previous}=base;
const info={...previous,version,review:"RC",growth,baseline:"896f659",parentSha256,commit:git("rev-parse","HEAD"),
  dirty:!!git("status","--porcelain","--",__filename,path.join(__dirname,"crazygames-rc.cjs")),
  ruleSource:sha(fs.readFileSync(path.join(__dirname,"crazygames-rc.cjs")))};
write("src/game.js",gameRules(read("src/game.js"),growth,{presentation:true}));
let html=read("index.html");
html=swap(html,'        <div class="r5-score-wrap"><table>',`        <p id="rcScoreHint" class="small"><span data-i18n-skip><span class="r2-zh" lang="zh-CN">横向滚动查看武装与结果 →</span><span class="r2-en" lang="en">Scroll sideways for loadout and result →</span></span></p>
        <div class="r5-score-wrap" tabindex="0" aria-describedby="rcScoreHint"><table>`);
html=html.replace(/window\.SurvivorBuild = \{[^\n]*\};/,"window.SurvivorBuild = "+JSON.stringify(info)+";");
write("index.html",html);
write("src/round5.css",read("src/round5.css")+`
#rcScoreHint { display:none }
#r5Gate::before { content:""; position:absolute; inset:0 0 auto; height:3px; background:linear-gradient(90deg,transparent,#f5ca75 18%,#fff1ba 50%,#7be1d5 82%,transparent); pointer-events:none }
#r5GateBuild { color:#e8f2ff; line-height:1.4 }
#r5Threat { z-index:1; max-width:min(620px,calc(100% - 18px)); }
@media (max-width: 600px) { #rcScoreHint { display:block; color:#b9d8e1; text-align:start } .r5-score-wrap { scrollbar-width:auto } }
@media (prefers-reduced-motion:no-preference) { #r5Gate:not([hidden])::before { animation:rcGatePulse .7s ease-out both } }
@keyframes rcGatePulse { from { opacity:.35; transform:scaleX(.65) } to { opacity:1; transform:scaleX(1) } }
`);
const files=Object.keys(base.files);
write("round5-manifest.json",JSON.stringify({...info,files:Object.fromEntries(files.map(file=>[file,sha(read(file))]))},null,2)+"\n");
