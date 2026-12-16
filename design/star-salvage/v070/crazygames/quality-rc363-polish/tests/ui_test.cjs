// node tests/ui_test.cjs <extracted package dir>: runs the RC3.6.3 UI snippets from the built game.js.
const fs = require("fs"), vm = require("vm"), assert = require("assert");
const game = fs.readFileSync(process.argv[2] + "/src/game.js", "utf8");
const cut = (start, end) => {
  const a = game.indexOf(start), b = game.indexOf(end, a);
  assert(a >= 0 && b > a, start);
  return game.slice(a, b + end.length);
};

// Loadout: same markup twice sets innerHTML once; new markup or a cleared node rebuilds.
const loadoutCode = cut('    const loadout = $("loadout");', "      loadout.rc363Html = loadoutHtml;\n    }");
const el = { sets: 0, firstChild: null, set innerHTML(v) { this.sets++; this.firstChild = v ? {} : null; } };
const ctx = { $: () => el, row: (label, ids) => label + ids.join(","), runRules: () => ({}), active: ["a"], passive: [] };
const run = new vm.Script("{" + loadoutCode + "}");
run.runInNewContext(ctx); run.runInNewContext(ctx);
assert.strictEqual(el.sets, 1, "unchanged loadout must not rebuild");
ctx.active = ["a", "b"]; run.runInNewContext(ctx);
assert.strictEqual(el.sets, 2, "changed loadout must rebuild");
el.firstChild = null; run.runInNewContext(ctx);
assert.strictEqual(el.sets, 3, "cleared loadout must rebuild");

// Records: plain names, picker hidden when only one rule set exists.
const rulesCode = cut("    let olderRules=0;", 'rulesLabel.style.display=rules.length<2 ? "none" : "";');
const label = { style: {} };
const options = { closest: () => label, replaceChildren(...o) { this.items = o; } };
const doc = { createElement: () => ({}) };
const show = (rules, lang) => {
  vm.runInNewContext("{" + rulesCode + "}", { options, rules, prefix: "r6.0-v", difficulty: { version: 2 }, document: doc,
    r5Text: (zh, en) => lang === "en" ? en : zh });
  return options.items.map(o => o.textContent);
};
assert.deepStrictEqual(show(["r6.0-v2-standard/L7C2/E3/EG2R"], "en"), ["Current version"]);
assert.strictEqual(label.style.display, "none");
assert.deepStrictEqual(show(["r6.0-v2-hard/L7C2/E3/EG2R", "r6.0-v1-hard/L7C2/E3/EG2R", "r5.1/x"], "zh"),
  ["当前版本", "旧版规则 1", "旧版规则 2"]);
assert.strictEqual(label.style.display, "");
assert.ok(options.items.every(o => o.value.includes("/")), "values keep the rule keys");

// Archive count says what it counts.
assert.ok(game.includes('r5Text("进化与融合 ","Evolved ") + Object.keys(archive).length'));
console.log("ui_test PASS");
