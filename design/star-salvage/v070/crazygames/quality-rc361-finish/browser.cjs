/* Reuse the RC3.6.0 paired browser checks with calibrated art and versioned receipts. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createRequire}=require("node:module");
const old=path.resolve(__dirname,"../quality-rc360-global/browser.cjs");
let source=fs.readFileSync(old,"utf8");
function swap(a,b){assert.equal(source.split(a).length,2,a);source=source.replace(a,b);}

swap('chromium.launch({channel:"chrome"})',
  'chromium.launch(engine==="edge"?{executablePath:process.env.RC361_EDGE}:{channel:"chrome"})');
swap('          hostileShot({x:42,y:-70},.8,98,{kind:"bolt",t:2,color:"#ffd28c"});',
  '          hostileShot({x:42,y:-70},.8,98,{kind:"bolt",t:2,color:"#ffd28c"});\n'+
  '          hostileShot({x:115,y:-113},.8,98,{kind:"siege",t:2,destinationX:191,destinationY:-85});');
swap('          rows:profile.voyages?.entries||[],discoveries:',
  '          receipt:storeView?.lastResult,rows:profile.voyages?.entries||[],discoveries:');
swap('      rc360Settle(amount) {','      rc361Repeat(amount) {return storage.settle(runId,runRevision,{credits:amount,kills:999});},\n      rc360Settle(amount) {');
swap('    assert.equal(ended.credits,choice==="easy"?0:120);',
  '    const credit={standard:120,easy:72,hard:144}[choice];\n'+
  '    assert.equal(ended.credits,credit);assert.equal(ended.receipt.credits,120);assert.equal(ended.receipt.rewardCredits,credit);\n'+
  '    const duplicate=await page.evaluate(()=>SurvivorQA.rc361Repeat(120));\n'+
  '    assert(duplicate.alreadySettled);assert.equal(duplicate.receipt.rewardCredits,credit);\n'+
  '    assert.equal(duplicate.record.profile.credits,credit);');
swap('"r6.0-v1-"+choice','"r6.0-v2-"+choice');
swap('includes("this voyage only")','includes("this voyage’s reward rate")');
swap('readFile(path.join(__dirname,"asset-registry.json"),"utf8")',
  'readFile(path.join(__dirname,"../quality-rc360-global/asset-registry.json"),"utf8")');
swap('  const allMapped=[...Object.entries(registry.remapped)].map',
  '  const grading=JSON.parse(await fs.readFile(path.join(__dirname,"art-map.json"),"utf8"));\n'+
  '  for(const [id,item] of Object.entries(grading))registry.remapped[id]={...registry.remapped[id],newPath:"assets/rc361/"+item.file};\n'+
  '  const allMapped=[...Object.entries(registry.remapped)].map');
swap('  assert(after.condition.rule.startsWith("r5.3.5-c-plus/"));assert.deepEqual(errors,[]);',
  '  assert(after.condition.rule.startsWith("r6.0-v1-easy/"));assert.deepEqual(errors,[]);\n'+
  '  await page.evaluate(()=>SurvivorQA.rc360Settle(120));\n'+
  '  await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="results"&&!SurvivorDemo.saving());\n'+
  '  const ended=await page.evaluate(()=>SurvivorQA.rc360Data());\n'+
  '  assert.equal(ended.credits,0);assert.equal(ended.receipt.rewardCredits,0);assert.equal(ended.receipt.rewardPercent,0);');
swap('  await page.route("**/src/game.js",hook);\n  await page.reload();',
  '  const nav=address=>address.origin===new URL(modern).origin&&address.pathname===new URL(modern).pathname;\n'+
  '  const priorIndex=await (await page.request.get(original)).text();\n'+
  '  const oldConfig=priorIndex.match(/window\\.SurvivorBuild = (\\{[^\\n]+\\});/)[0];\n'+
  '  const versionHook=async route=>{const res=await route.fetch();const body=await res.text();\n'+
  '    await route.fulfill({response:res,body:body.replace(/window\\.SurvivorBuild = \\{[^\\n]+\\};/,oldConfig)});};\n'+
  '  await page.route(nav,versionHook);\n  await page.route("**/src/game.js",hook);\n  await page.reload();');
swap('  const prior=await page.evaluate(()=>SurvivorQA.rc360Data());\n  await page.unroute',
  '  const prior=await page.evaluate(()=>SurvivorQA.rc360Data());\n  await page.unroute(nav,versionHook);\n  await page.unroute');
swap('  await page.locator("#startBtn").click();\n  await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());\n  const prior=',
  '  await page.locator("#rc360Difficulty").selectOption("easy");\n  await page.locator("#startBtn").click();\n'+
  '  await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());\n  const prior=');
swap('      sceneLog[name]=data;','      sceneLog[name]=data;\n'+
  '      await page.evaluate(()=>Promise.all([...document.images]\n'+
  '        .filter(image=>image.getClientRects().length&&image.getAttribute("src")).map(image=>image.decode())));');
new Function("require","__dirname",source)(createRequire(old),__dirname);
