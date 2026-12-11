/* Isolate EV02 renderer events; the browser probe separately verifies real gameplay. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = process.argv[2] || path.join(__dirname, "ev02-visuals.js");
let still = false;
const painted = [], boltPixels = [];
const context = vm.createContext({
  SurvivorArt: {
    draw(_ctx, id, x, y, options) {
      painted.push([id, x, y, options.frame, options.alpha ?? 1]);
    },
  },
  SurvivorRC321: { reducedMotion: () => still },
});
vm.runInContext(fs.readFileSync(source, "utf8"), context);
const visual = context.SurvivorEV02;
const ctx = { save() {}, restore() {}, translate() {}, rotate() {}, fillRect(...row) { boltPixels.push(row); } };
const game = {time: 4, facing: 0, evolved: {drone: "hunterswarm"}, fused: {}};
const nodes = Array.from({length: 4}, (_, index) => ({x: 40 * index, y: -20 * index, heading: 0}));
const targets = [
  {x: 230, y: 0, hp: 10}, {x: 0, y: -180, hp: 10},
  {x: 0, y: -180, hp: 10}, {x: -160, y: 80, hp: 10},
];
targets[2] = targets[1];

function paint(time) {
  game.time = time;
  painted.length = 0;
  for (const [index, node] of nodes.entries()) visual.escort(ctx, game, node, node, index, still);
  visual.hits(ctx, game, (x, y) => ({x, y}));
  return {
    ships: painted.filter(([id]) => id === "ev02_hunter"),
    flashes: painted.filter(([id]) => id === "ev02_flash"),
    locks: painted.filter(([id]) => id === "ev02_lock"),
    hits: painted.filter(([id]) => id === "ev02_impact"),
    guns: painted.filter(([id]) => id === "ev02_mount"),
  };
}

const waiting = paint(4);
assert.deepEqual(waiting.ships.map(row => row.slice(1, 4)), nodes.map(({x,y}) => [x,y,0]));
assert.deepEqual([waiting.locks.length, waiting.hits.length, waiting.flashes.length], [0,0,0]);

assert.equal(visual.equipped(game), true);
assert.equal(visual.equipped({...game, fused: {thunderhive: true}}), false);
assert.equal(visual.isShot({kind: "drone"}), false);
assert.equal(visual.isShot({kind: "hive", evolvedAtLaunch: true}), false);
assert.equal(visual.isShot({kind: "drone", evolvedAtLaunch: true}), true);
const shots = nodes.map(({x,y}) => ({kind: "drone", x, y, vx: 3, vy: 2, t: 3.19}));
for (const [index, shot] of shots.entries()) {
  visual.launch(game, shot, targets[index], nodes);
  assert.equal(visual.isShot(shot), true);
}

const launch = paint(4.001);
assert.deepEqual(launch.flashes.map(row => row.slice(1, 4)), nodes.map(({x,y}) => [x,y,0]));
assert.deepEqual(launch.locks.map(row => row.slice(1, 4)), [
  [230,0,0], [0,-180,0], [-160,80,0],
]);
assert.equal(launch.hits.length, 0);
assert(launch.guns.every(row=>row[3]===1));
const tightened = paint(4.06);
assert(tightened.locks.every(row => row[3] === 1));
assert(tightened.flashes.every(row => row[3] === 1));
assert(tightened.guns.every(row=>row[3]===2));
const recovery = paint(4.139);
assert(recovery.locks.every(row => row[3] === 2));
assert.equal(recovery.flashes.length, 0);

game.time = 4.15;
visual.contact(game, shots[0], targets[0]);
targets[0].hp = 0;
const contact = paint(4.151);
assert.deepEqual(contact.hits.map(row => row.slice(1, 4)), [[230,0,0]]);
assert.deepEqual(contact.locks.map(row => row.slice(1, 3)), [[0,-180],[-160,80]]);
const faded = paint(4.33);
assert.equal(faded.locks.length + faded.hits.length, 0);

boltPixels.length = 0;
visual.bolt(ctx, nodes[0], 0, shots[0]);
assert(Math.min(...boltPixels.map(row => row[0])) >= -19);
still = true;
const muted = paint(4.039);
assert.equal(muted.locks.length, 0);
assert(muted.ships.every(row => row[3] === 0));
assert(muted.flashes.every(row => row[3] === 1 && row[4] === .55));

console.log(JSON.stringify({
  simultaneousMuzzles: launch.flashes.length,
  recoilAndReturnCels: true,
  deduplicatedActualTargets: launch.locks.length,
  impactOnlyAfterContact: true,
  fadesWithinBoundedWindow: true,
  reducedMotionNoLock: true,
  baseAndFusionExcluded: true,
}, null, 2));
