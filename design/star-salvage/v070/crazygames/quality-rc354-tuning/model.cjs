/* Run the exact RC3.5.3 driver and combat observation code on either seed panel. */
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

replace("holdout:3090727,routes:3221093","holdout:3090727,fresh:3714203,routes:3221093,advice:3922111");
replace('    return Object.entries({...profiles,adaptive:{...profiles.casual}}).map(([profile,config])=>({',
  '    return Object.entries({...profiles,adaptive:{...profiles.casual}})\n'+
  '      .filter(([profile])=>set!=="advice"||profile==="casual"||profile==="novice").map(([profile,config])=>({');
replace('      if(legacy){',
  '      if(process.env.RC354_B_PARENT==="1"){\n'+
  '        delete g.rules.rc354Tune;\n'+
  '        g.r5.conditions.rule="r5.3-steps-b/L7C2/E3/EG2R";\n'+
  '      }\n      if(legacy){');
replace('      const card=g.presented[index];', `      if(process.env.RC354_ADVICE==="1" && g.time>=41 && g.time<180 &&
          !g.upgradeSource && g.p.hp/g.p.maxhp < .64 && !g.active.shield && !g.active.repairpod) {
        const safe=g.presented.findIndex(o=>["repair","shield","repairpod","armor"].includes(o.id));
        if(safe>=0 && !["evo","fusion"].includes(g.presented[index].kind))index=safe;
      }
      const card=g.presented[index];`);

new Function("require","__filename","module",source)(createRequire(parent),__filename,module);
