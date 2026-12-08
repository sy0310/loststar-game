/* Reuse the project's browser interaction and genuine previous-save migration checks. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {createRequire}=require("node:module");
const path=require("node:path");
const harness=path.resolve(__dirname,"../quality-rc327-weapons/browser.cjs");
const req=createRequire(harness);
const original=fs.readFileSync(harness,"utf8");
const body=original.replace('record.entries.hud=await Promise.all(ids.map(id=>icon(page,"#loadout",id,16)));',
  'record.entries.hud=await Promise.all(ids.map(id=>icon(page,"#loadout",id,24)));');
assert.notEqual(original,body);
new Function("require",body)(req);
