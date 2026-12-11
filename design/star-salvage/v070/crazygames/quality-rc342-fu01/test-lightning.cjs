/* Audit the real rendering module without adding hooks to the game or fixed ZIP. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(require("node:path").join(__dirname, "fu01-visuals.js"), "utf8");
let reduced = false;
const env = {
  SurvivorBuild: {fu01Presentation: "capacitor-fork"},
  SurvivorRC321: {reducedMotion: () => reduced},
};
vm.runInNewContext(source, env);
const {drawArc, link} = env.SurvivorFU01;
let points = [];
let skipped = 0;
const strokes = [];
const flashes = [];
const ctx = {
  globalAlpha: .81,
  save() { skipped++; },
  restore() { skipped--; this.globalAlpha = .81; },
  beginPath() { points = []; },
  moveTo(x, y) { points.push([x, y]); },
  lineTo(x, y) { points.push([x, y]); },
  stroke() { strokes.push({color: this.strokeStyle, width: this.lineWidth, alpha: this.globalAlpha, points}); },
  fillRect(...rect) { flashes.push({rect, alpha: this.globalAlpha}); },
};
const contact = {x1: 80, y1: 37, x2: 117, y2: 122, t: .165};
const project = (x, y) => ({x: x + 315, y: y + 87});
assert.equal(drawArc(ctx, contact, project), false);
assert.deepEqual(strokes, []);
assert.deepEqual(flashes, []);
link(contact, 0);
for (const still of [false, true]) {
  reduced = still;
  strokes.length = 0;
  flashes.length = 0;
  assert.equal(drawArc(ctx, contact, project), true);
  assert.deepEqual(strokes.map(row => row.width), [3.4, 2, .95]);
  assert.deepEqual(strokes.map(row => row.color), ["#745022", "#e1a325", "#ffe597"]);
  assert(strokes.every(row => row.alpha <= (still ? .69 : 1)));
  assert(strokes.every(row => Math.abs(row.alpha - .75 * (still ? .69 : 1)) < 1e-12));
  for (const row of strokes) {
    assert.deepEqual(row.points[0], [395, 124]);
    assert.deepEqual(row.points.at(-1), [432, 209]);
  }
  assert.deepEqual(flashes.map(row => row.rect), [[429, 209, 7, 1], [432, 206, 1, 7], [431, 208, 3, 3]]);
  assert.equal(skipped, 0);
  assert.equal(ctx.globalAlpha, .81);
}
console.log("FU01 linked segment endpoints, gold palette, widths, flash and reduced motion: PASS");
