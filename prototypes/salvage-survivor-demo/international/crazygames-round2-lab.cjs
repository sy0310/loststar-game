/* Builds isolated second-stage review packages from the two frozen V03 archives. */
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const combat = require("./crazygames-round2-combat.cjs");

const repository = path.resolve(__dirname, "../../..");
const direction = path.join(repository, "design/star-salvage/v070/crazygames/art-direction");
const output = process.argv[2] && path.resolve(process.argv[2]);
const arm = process.argv[3] || "P3";
const combatOnly = process.argv.includes("--combat-only");
const formations = process.argv.includes("--formations");
assert(output && /^P[2-7]$/.test(arm),
  "Usage: node crazygames-round2-lab.cjs <new-output-dir> [P2|P3|P4|P5|P6|P7] [--combat-only|--formations]");
assert(!(combatOnly && formations), "Choose one isolated review mode.");
assert(!fs.existsSync(output), "Use a new output directory to preserve existing candidates and servers.");

function json(relative) {
  return JSON.parse(fs.readFileSync(path.join(direction, relative), "utf8"));
}

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

const priorArt = json("evidence/full-art-assets.json").packages.find((entry) => entry.id === "V03");
const priorGrowth = json("evidence/progression-package.json");
const baselines = {
  P0: { ...priorArt, runtime: json("evidence/full-art-runtime.json").commit, relative: "review/full/packages" },
  P1: { ...priorGrowth, relative: "review/progression" },
};
for (const baseline of Object.values(baselines)) {
  baseline.archive = path.join(direction, baseline.relative, baseline.file);
  assert.equal(sha256(fs.readFileSync(baseline.archive)), baseline.sha256, baseline.file);
}

function git(args) {
  return execFileSync("git", args, { cwd: repository, encoding: "utf8" }).trim();
}

function candidate(id, base, changes = {}) {
  return { id, base, ...changes };
}

const formationCandidate = candidate("F1", "P0", { art: true, growth: arm, home: "cinematic", guardian: "A", formations: 1 });
const candidates = formations ? [formationCandidate] : combatOnly ? [candidate("combat", "P1", { art: true })] : arm === "P7"
  ? [candidate("P7A", "P0", { art: true, growth: arm, home: "cinematic", guardian: "A" })] : [
  candidate("C0", "P1"),
  candidate("C1A", "P1", { art: true, home: "cinematic", guardian: "A" }),
  candidate("C1B", "P1", { art: true, home: "hangar", guardian: "B" }),
  candidate("C2", "P0", { growth: arm }),
  candidate("C3A", "P0", { art: true, growth: arm, home: "cinematic", guardian: "A" }),
  candidate("C3B", "P0", { art: true, growth: arm, home: "hangar", guardian: "B" }),
];
const modules = combatOnly ? {} : {
  growth: arm === "P7" ? require("./crazygames-round2-growth-pilot.cjs") : require("./crazygames-round2-growth.cjs"),
  ui: require("./crazygames-round2-ui.cjs"),
  world: require("./crazygames-round2-world.cjs"),
};
const sourceCommit = git(["rev-parse", "HEAD"]);
const sourceDirty = Boolean(git(["status", "--porcelain=v1", "--",
  "prototypes/salvage-survivor-demo/international", "design/star-salvage/v070/crazygames/quality-round2/art",
  "design/star-salvage/v070/crazygames/quality-round2/combat"]));

function filesUnder(root, directory = root) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const child = path.join(directory, entry.name);
    return entry.isDirectory() ? filesUnder(root, child) : [path.relative(root, child)];
  }).sort();
}

function build(options) {
  const baseline = baselines[options.base];
  const directory = path.join(output, options.id);
  fs.mkdirSync(directory);
  execFileSync("unzip", ["-q", baseline.archive, "-d", directory]);
  const resolved = (relative) => path.join(directory, relative);
  const read = (relative) => fs.readFileSync(resolved(relative), "utf8");
  const write = (relative, bytes) => fs.writeFileSync(resolved(relative), bytes);
  const sandbox = { window: {} };
  vm.runInNewContext(read("src/art-catalog.js"), sandbox);
  const catalog = JSON.parse(JSON.stringify(sandbox.window.SurvivorArtCatalog));
  let bundle = { game: read("src/game.js"), html: read("index.html"), css: read("src/locale.css") };
  let locale = read("src/international-i18n.js");
  let audio = read("src/audio-engine.js");

  if (options.growth) {
    bundle.game = modules.growth.reviseGame(bundle.game, { arm: options.growth });
    locale = modules.growth.reviseLocale(locale);
    bundle.css += "\n" + modules.growth.css;
  }
  if (options.formations) bundle.game = require("./crazygames-round2-formations.cjs").reviseGame(bundle.game);
  if (options.art) {
    if (!combatOnly) {
      modules.world.installWorldAssets(catalog, directory);
      bundle = modules.world.applyWorld(bundle, options);
    }
    combat.installCombatAssets(catalog, directory);
    bundle = combat.applyCombat(bundle);
    audio = combat.reviseAudio(audio);
    if (!combatOnly) bundle = modules.ui.applyUi(bundle, options);
  }
  if (options.art || options.growth) {
    const identity = {
      version: "0.7.0-round2." + options.id.toLowerCase(),
      commit: sourceCommit,
      dirty: sourceDirty,
      baselineCommit: baseline.runtime,
      artCount: Object.keys(catalog).length,
      review: options.id,
      growth: options.growth || options.base,
      guardian: options.guardian,
      home: options.home,
      waveFormations: options.formations,
    };
    const stamp = /window\.SurvivorBuild\s*=\s*\{[^;]+\};/g;
    assert.equal([...bundle.html.matchAll(stamp)].length, 1);
    bundle.html = bundle.html.replace(stamp, "window.SurvivorBuild = " + JSON.stringify(identity) + ";");
    for (const source of [bundle.game, audio, locale]) new vm.Script(source);
    assert.equal(bundle.game.split("const QA = false;").length, 2);
    write("index.html", bundle.html);
    write("src/game.js", bundle.game);
    write("src/locale.css", bundle.css);
    write("src/art-catalog.js", "window.SurvivorArtCatalog = " + JSON.stringify(catalog, null, 2) + ";\n");
    write("src/international-i18n.js", locale);
    write("src/audio-engine.js", audio);
  }
  const files = Object.fromEntries(filesUnder(directory).map((file) => {
    const bytes = fs.readFileSync(resolved(file));
    return [file, { bytes: bytes.length, sha256: sha256(bytes) }];
  }));
  return { ...options, baseline: baseline.runtime, baselineSha256: baseline.sha256,
    artCount: Object.keys(catalog).length, count: Object.keys(files).length,
    uncompressedBytes: Object.values(files).reduce((total, file) => total + file.bytes, 0), files };
}

fs.mkdirSync(output, { recursive: true });
const manifest = { sourceCommit, sourceDirty, candidates: candidates.map(build) };
fs.writeFileSync(path.join(output, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
for (const { id, count, artCount } of manifest.candidates) console.log(id, count + " files", artCount + " art entries");
