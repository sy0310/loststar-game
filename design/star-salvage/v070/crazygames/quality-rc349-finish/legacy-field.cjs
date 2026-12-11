/* Real RC3.4.4 B and candidate play back the same authored field fixture. */
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const harness=path.resolve(__dirname,"../quality-rc345-fu03/test-fu03.cjs");
const raw=fs.readFileSync(harness,"utf8");
const before='await page.exposeFunction("storeHorizonFrame",(i,data)=>fs.writeFile(path.join(target,String(i).padStart(4,"0")+".png"),Buffer.from(data,"base64")));';
assert(raw.includes(before));
const source=raw.replace(before,'const cdp=await page.context().newCDPSession(page); await page.exposeFunction("storeHorizonFrame",async i=>{const {data}=await cdp.send("Page.captureScreenshot",{format:"png",optimizeForSpeed:true});await fs.writeFile(path.join(target,String(i).padStart(4,"0")+".png"),Buffer.from(data,"base64"));});')
  .replace('await storeHorizonFrame(i,document.querySelector("#game").toDataURL("image/png").split(",")[1]);','await storeHorizonFrame(i);');
new Function("require",source)(createRequire(harness));
