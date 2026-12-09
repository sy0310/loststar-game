/* Replay the established eight strategy models against fixed packages. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createRequire}=require("node:module");
const parent=path.resolve(__dirname,"../quality-rc353-power-steps/model.cjs");
let source=fs.readFileSync(parent,"utf8");

function replace(before,after){
  assert.equal(source.split(before).length,2,before);
  source=source.replace(before,after);
}

replace("holdout:3090727,routes:3221093","holdout:3090727,diagnosis:3714203,independent:4047131,routes:4187213,legacy:4330241");
replace('    return Object.entries({...profiles,adaptive:{...profiles.casual}}).map(([profile,config])=>({',
  '    return Object.entries({...profiles,adaptive:{...profiles.casual}})\n'+
  '      .filter(([profile])=>set!=="legacy"||profile==="casual"||profile==="novice").map(([profile,config])=>({');
replace('      if(legacy){',
  '      if(process.env.RC355_C_PARENT==="1"){\n'+
  '        delete g.rules.rc355Tune;\n'+
  '        g.r5.conditions.rule="r5.3-steps-c/L7C2/E3/EG2R";\n'+
  '      }\n      if(legacy){');
replace('      const card=g.presented[index];', '      if(g.r5?.phase==="endless"){\n'+
  '        const upgrade=g.presented.findIndex(option=>option.kind==="r5Growth");\n'+
  '        if(upgrade>=0)index=upgrade;\n'+
  '      }\n      const card=g.presented[index];');

new Function("require","__filename","module",source)(createRequire(parent),__filename,module);
