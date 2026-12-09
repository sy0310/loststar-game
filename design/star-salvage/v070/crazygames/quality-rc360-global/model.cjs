/* Exercise the current game loop with prior study controllers and legal cards. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createRequire}=require("node:module");
const anchor=path.resolve(__dirname,"../quality-rc353-power-steps/model.cjs");
let code=fs.readFileSync(anchor,"utf8");
function replace(a,b){assert.equal(code.split(a).length,2,a);code=code.replace(a,b);}
replace('    const q=model.SurvivorQA;',
  '    const q=model.SurvivorQA;\n    model.document.getElementById("rc360Difficulty").value=process.env.RC360_MODE||"standard";');
new Function("require","__filename","module",code)(createRequire(anchor),__filename,module);
