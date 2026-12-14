// Extract moveKey and keyIndex from game.js and check common layouts. Usage: node keys_test.cjs <game.js>
const fs = require("node:fs"), assert = require("node:assert/strict");
const src = fs.readFileSync(process.argv[2], "utf8");
const start = src.indexOf("  const MOVE_CODES"), end = src.indexOf("  function routeProgress");
const { moveKey, keyIndex } = new Function(src.slice(start, end) + "return {moveKey,keyIndex};")();
const ev = (code, key, extra = {}) => ({ code, key, repeat: false, ...extra });
// AZERTY: the physical W/A/S/D positions print Z/Q/S/D.
assert.equal(moveKey(ev("KeyW", "z")), "w"); assert.equal(moveKey(ev("KeyA", "q")), "a");
assert.equal(moveKey(ev("KeyS", "s")), "s"); assert.equal(moveKey(ev("KeyD", "d")), "d");
// QWERTY and arrows unchanged.
assert.equal(moveKey(ev("KeyW", "w")), "w"); assert.equal(moveKey(ev("ArrowUp", "ArrowUp")), "arrowup");
assert.equal(moveKey(ev("Space", " ")), " "); assert.equal(moveKey(ev("KeyP", "p")), "p");
// AZERTY digits without Shift print & é ".
assert.equal(keyIndex("upgrade", ev("Digit1", "&")), 0); assert.equal(keyIndex("upgrade", ev("Digit2", "é")), 1);
assert.equal(keyIndex("upgrade", ev("Numpad3", "3")), 2); assert.equal(keyIndex("play", ev("Digit1", "1")), -1);
assert.equal(keyIndex("upgrade", ev("Digit1", "1", { ctrlKey: true })), -1);
console.log("keys ok");
