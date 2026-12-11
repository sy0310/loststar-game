/* Builds a fresh review directory, keeping every pinned historical ZIP intact. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const rules = require("./crazygames-round3-rules.cjs");
const { reviseSupport } = require("./crazygames-round3-support.cjs");
const archive = require("./crazygames-round3-archive.cjs");
const art = require("./crazygames-round3-art.cjs");
const formations = require("./crazygames-round2-formations.cjs");

const repo = path.resolve(__dirname, "../../..");
const design = path.join(repo, "design/star-salvage/v070/crazygames");
const parent = path.join(design, "quality-round2");
const root = path.join(design, "quality-round3");
const bases = {
  cinematic: ["formations/lostship-v070-round2-f1.zip", "bfd920d940fac34243f0fa01353541a3a8c8db476d010b40b23bb7655ece6a9c"],
  hangar: ["packages/lostship-v070-round2-c3b.zip", "4e290cf2298251120df09c92f9487bda36eca20e4ca6bc14972e6e7c7e6be5b9"],
};
const routes = ["thunderhive", "blastwheel", "eventhorizon", "ionbastion"];
const sha = file => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const git = args => execFileSync("git", ["-C",repo,...args], {encoding:"utf8"}).trim();
const run = (bin, args) => execFileSync(bin, args, {stdio:"inherit"});

function clips(output) {
  fs.mkdirSync(output, {recursive:true});
  for (const route of routes) {
    const input = path.join(parent, "review/video", route + ".webm");
    const duration = Number(execFileSync("ffprobe", ["-v","error","-show_entries","format=duration","-of","csv=p=0",input],
      {encoding:"utf8"}));
    assert(duration > 12);
    for (const [type, start] of [["evo",7.0], ["fusion",duration - 2.35]]) {
      const name = route + "-" + type + ".mp4";
      run("ffmpeg", ["-v","error","-nostdin","-ss",String(start),"-i",input,"-t", "2.2", "-an",
        "-vf", "scale=480:-2,fps=24", "-c:v", "libx264", "-crf","24", "-pix_fmt","yuv420p",
        "-movflags","+faststart", path.join(output,name)]);
    }
  }
}

function build() {
  const [directory, arm = "combined", home = "cinematic", preview = path.join(root,"previews")] = process.argv.slice(2);
  if (directory === "--extract-previews") {
    assert(process.argv[3], "Pass a fresh output directory for MP4 previews");
    clips(process.argv[3]);
    return;
  }
  assert(directory && Object.hasOwn(bases,home) && (Object.hasOwn(rules.arms,arm) || arm === "support"),
    "Usage: <new folder> [arm] [cinematic|hangar] [preview folder]");
  const [relative, hash] = bases[home];
  const zip = path.join(parent, relative);
  assert.equal(sha(zip),hash);
  assert.doesNotThrow(() => fs.mkdirSync(directory), "Use a fresh output directory");
  run("unzip", ["-q",zip,"-d",directory]);
  const read = name => fs.readFileSync(path.join(directory,name),"utf8");
  const write = (name,value) => fs.writeFileSync(path.join(directory,name),value);
  const baseGame = read("src/game.js");
  const waveGame = home === "hangar" ? formations.reviseGame(baseGame) : baseGame;
  const transform = arm === "support" ? reviseSupport : rules.reviseGame;
  write("src/game.js",art.reviseGame(archive.reviseGame(transform(waveGame,{arm,leanSave:true}))));
  write("src/persistence.js",archive.reviseStore(read("src/persistence.js")));
  write("src/locale.css",read("src/locale.css") + "\n" + fs.readFileSync(path.join(__dirname,"crazygames-round3.css"),"utf8"));
  const identity = {
    version:"0.7.0-round3." + arm, review:"R3", stage2:"cef9c04", waves:"F1", home, arm,
    commit:git(["rev-parse","HEAD"]), dirty:Boolean(git(["status","--porcelain","--", "prototypes/salvage-survivor-demo"])),
    growth:arm, guardian:home === "hangar" ? "B" : "A",
  };
  let html = art.reviseMarkup(archive.reviseMarkup(read("index.html")));
  const buildLine = html.match(/window\.SurvivorBuild = (\{[^\n]*\});/);
  assert(buildLine);
  identity.artCount = JSON.parse(buildLine[1]).artCount;
  html = html.replace(buildLine[0], "window.SurvivorBuild = " + JSON.stringify(identity) + ";");
  write("index.html",html);
  fs.mkdirSync(path.join(directory,"assets/r3-preview"));
  for (const name of art.previewFiles) fs.copyFileSync(path.join(preview,name),path.join(directory,"assets/r3-preview",name));
  const files = ["index.html","src/game.js","src/balance.js","src/persistence.js",
    "src/locale.css","src/art-catalog.js",...art.previewFiles.map(name => "assets/r3-preview/" + name)];
  write("round3-manifest.json", JSON.stringify({...identity,
    baseZip:relative,baseZipSha256:hash,
    previewSource:"Trimmed C1A combat captured in the stage-two weapon tests. Each evolution clip shows both evolved weapons on its route.",
    files:Object.fromEntries(files.map(name => [name,sha(path.join(directory,name))]))},null,2) + "\n");
}

build();
