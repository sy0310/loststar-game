// Node stub test for the RC3.6.3 tiered loader. Usage: node art_test.cjs <unpacked package dir>
const vm = require("node:vm"), fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const dir = process.argv[2];
const failOnce = new Set(["./assets/rc361/r2_scene_storm_far@2x.webp"]);
const seen = new Map(); const order = []; let canvases = 0, lifts = 0;
function run(sizeOf) {
  const env = { window: {}, console, setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 5)), Promise, Error, Object, Map, RegExp };
  env.window = env;
  class Img { set src(v) { this._s = v; } get src() { return this._s; }
    async decode() {
      const s = this._s; order.push(s); seen.set(s, (seen.get(s) || 0) + 1);
      await new Promise(r => setTimeout(r, 1));
      if (failOnce.has(s) && seen.get(s) === 1) throw Error("503");
      const e = Object.values(env.SurvivorArtCatalog).find(x => x.src === s);
      this.naturalWidth = this.width = e.nativeSize[0] * 2; this.naturalHeight = this.height = e.nativeSize[1] * 2;
    } }
  env.Image = Img;
  env.document = { createElement: () => { canvases++; return { getContext: () => ({ drawImage() {}, fillRect() {}, set globalCompositeOperation(v) { if (v === "screen") lifts++; }, set globalAlpha(v) {}, set fillStyle(v) {} }) }; } };
  vm.createContext(env);
  vm.runInContext(fs.readFileSync(path.join(dir, "src/art-catalog.js"), "utf8"), env);
  vm.runInContext(fs.readFileSync(path.join(dir, "src/art.js"), "utf8"), env);
  return env;
}
(async () => {
  const env = run();
  const total = Object.keys(env.SurvivorArtCatalog).length;
  await env.SurvivorArt.load();
  const atStart = env.SurvivorArt.loaded();
  const pendingAtStart = env.SurvivorArt.pending();
  assert.ok(atStart < total, "opening should not wait for everything");
  assert.ok(env.SurvivorArt.catalog.player && !pendingAtStart.includes("player"));
  assert.ok(!pendingAtStart.includes("r2_scene_deep_far"), "first zone is part of the opening");
  assert.ok(pendingAtStart.includes("r2_boss_guardian_a_hull"));
  await env.SurvivorArt.loadAll();
  assert.equal(env.SurvivorArt.loaded(), total, "everything decodes in the background");
  assert.equal(seen.get("./assets/rc361/r2_scene_storm_far@2x.webp"), 2, "failed image is retried");
  const later = order.slice(atStart);
  assert.match(later[0], /guardian_a|r6_boss_rail/, "first boss loads first: " + later[0]);
  assert.equal(lifts, 5, "five far star fields are lifted");
  console.log(JSON.stringify({ total, openingImages: atStart, backgroundImages: total - atStart, firstBackground: later[0] }));
})().catch(e => { console.error(e); process.exit(1); });
