// Node stub test for the RC3.6.4 loader. Usage: node art_test.cjs <unpacked package dir>
const vm = require("node:vm"), fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const dir = process.argv[2];
const STORM = "./assets/rc361/r2_scene_storm_far@2x.webp";
const scene = name => ["far", "mid", "decor"].map(layer => "r2_scene_" + name + "_" + layer);

// Runs art.js in a stub browser. failures maps an image path to how many requests fail first.
function run(failures = {}) {
  const requests = new Map(), busy = new Map(), order = [];
  let overlap = 0, lifts = 0;
  const env = { console: { warn() {} }, Promise, Error, Object, Map, Set, RegExp,
    setTimeout: (callback, ms) => setTimeout(callback, Math.min(ms, 2)) };
  env.window = env;
  env.Image = class {
    set src(value) { this.path = value; }
    get src() { return this.path; }
    async decode() {
      const src = this.path, count = (requests.get(src) || 0) + 1;
      requests.set(src, count);
      order.push(src);
      busy.set(src, (busy.get(src) || 0) + 1);
      overlap = Math.max(overlap, busy.get(src));
      await new Promise(resolve => setTimeout(resolve, 1));
      busy.set(src, busy.get(src) - 1);
      if (count <= (failures[src] || 0)) throw Error("503");
      const entry = Object.values(env.SurvivorArtCatalog).find(item => item.src === src);
      this.naturalWidth = this.width = entry.nativeSize[0] * 2;
      this.naturalHeight = this.height = entry.nativeSize[1] * 2;
    }
  };
  env.document = { createElement: () => ({ getContext: () => ({ drawImage() {}, fillRect() {},
    set globalCompositeOperation(value) { if (value === "screen") lifts++; } }) }) };
  vm.createContext(env);
  vm.runInContext(fs.readFileSync(path.join(dir, "src/art-catalog.js"), "utf8"), env);
  vm.runInContext(fs.readFileSync(path.join(dir, "src/art.js"), "utf8"), env);
  return { art: env.SurvivorArt, requests, order, overlap: () => overlap, lifts: () => lifts };
}

(async () => {
  // 1. Opening and background order are as in RC3.6.3; an image that fails once is retried.
  const a = run({ [STORM]: 1 });
  const total = Object.keys(a.art.catalog).length;
  await a.art.load();
  const opening = a.art.loaded();
  assert.ok(opening < total, "opening should not wait for everything");
  assert.ok(a.art.has(["player", ...scene("deep")]), "ship and first zone are part of the opening");
  assert.ok(!a.art.has(["r2_boss_guardian_a_hull"]));
  await a.art.loadAll();
  assert.equal(a.art.loaded(), total, "everything decodes in the background");
  assert.equal(a.requests.get(STORM), 2, "failed image is retried");
  assert.match(a.order[opening], /guardian_a|r6_boss_rail/, "first boss loads first");
  assert.equal(a.lifts(), 5, "five far star fields are lifted");

  // 2. A storm image that keeps failing does not block a first-zone resume, need() on it gives up
  //    after a few tries, and the queue keeps going past RC3.6.3's 28 requests until it arrives.
  const b = run({ [STORM]: 40 });
  await b.art.load();
  const before = b.requests.get(STORM) || 0;
  await b.art.need(scene("deep"));
  assert.equal(b.requests.get(STORM) || 0, before, "a first-zone resume does not touch the storm");
  await assert.rejects(b.art.need(scene("storm")), /503/, "need() reports an image that will not load");
  assert.ok(!b.art.has(scene("storm")));
  await b.art.loadAll();
  assert.equal(b.requests.get(STORM), 41, "background kept retrying until the image came back");
  assert.ok(b.art.has(scene("storm")));
  await b.art.need(scene("storm"));
  assert.equal(b.requests.get(STORM), 41, "need() on a loaded image sends no request");
  assert.equal(b.overlap(), 1, "never two requests for the same image at once");

  // 3. need() and the background queue share requests; unknown ids are ignored.
  const c = run();
  await c.art.load();
  await c.art.need([...scene("salvage"), "r2_boss_weaver_hull", "no_such_image"]);
  assert.ok(c.art.has([...scene("salvage"), "r2_boss_weaver_hull", "no_such_image"]));
  await c.art.loadAll();
  assert.ok([...c.requests.values()].every(count => count === 1), "each image requested once");
  assert.equal(c.overlap(), 1);

  console.log(JSON.stringify({ total, openingImages: opening, backgroundImages: total - opening,
    stormRequestsUntilBack: b.requests.get(STORM) }));
})().catch(error => { console.error(error); process.exit(1); });
