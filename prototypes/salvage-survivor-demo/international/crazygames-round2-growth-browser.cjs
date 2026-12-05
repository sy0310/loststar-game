#!/usr/bin/env node
/* Playwright check of production upgrade cards and IndexedDB with a controlled new-run seed. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const http = require("node:http");
const { chromium, webkit } = require("@playwright/test");
const { reviseGame, reviseLocale, css } = require("./crazygames-round2-growth.cjs");

const [p0, p1, output] = process.argv.slice(2);
assert(p0 && p1 && output,"Usage: <P0 V03 directory> <P1 V03 directory> <output.json>");
const mime={ ".html":"text/html", ".css":"text/css", ".js":"text/javascript", ".png":"image/png", ".ogg":"audio/ogg", ".mp3":"audio/mpeg", ".wav":"audio/wav", ".webp":"image/webp", ".json":"application/json" };
const read = (dir,file) => fs.readFile(path.join(dir,file));

async function startServer() {
  const overrides = {};
  for (const arm of ["P3","P4"]) {
    overrides[arm]={
      "src/game.js":reviseGame((await read(p0,"src/game.js")).toString(),{arm}),
      "src/international-i18n.js":reviseLocale((await read(p0,"src/international-i18n.js")).toString()),
      "src/locale.css":(await read(p0,"src/locale.css")).toString()+css,
    };
  }
  const server=http.createServer(async (request,response)=>{
    try {
      const [arm,...subpath]=new URL(request.url,"http://localhost").pathname.split("/").filter(Boolean);
      const name=subpath.join("/")||"index.html";
      if (!["P0","P1","P3","P4"].includes(arm)||name.split("/").includes("..")) {
        response.writeHead(404).end();return;
      }
      const body=overrides[arm]?.[name] ?? await read(arm==="P1"?p1:p0,name);
      response.writeHead(200,{"Content-Type":mime[path.extname(name)]||"application/octet-stream","Cache-Control":"no-store"}).end(body);
    } catch(error) {
      response.writeHead(error.code==="ENOENT"?404:500).end();
    }
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  return server;
}

const viewport={width:907,height:510};
async function browserChecks(browser,name,base) {
  const rows=[];
  for (const old of ["P0","P1",null]) {
    const context=await browser.newContext({viewport});
    const target=old ? "P3" : "P4";
    const row={engine:name,seed:413,from:old,to:target,status:"FAIL",errors:[]};
    rows.push(row);
    try {
      await context.addInitScript(()=>{
        const native=crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues=(values)=>{
          if (values instanceof Uint32Array && values.length===1) { values[0]=413;return values; }
          return native(values);
        };
      });
      const page=await context.newPage();
      page.on("pageerror",error=>row.errors.push(error.message));
      const ready=async arm=>{
        await page.goto(base+arm+"/");
        await page.waitForFunction(()=>window.SurvivorDemo?.ready());
        assert.equal(await page.evaluate(()=>!!window.SurvivorQA),false);
      };
      const card=async()=>{
        await page.waitForFunction(()=>window.SurvivorDemo.state()?.mode==="upgrade",{},{timeout:22000});
        await page.waitForFunction(()=>!window.SurvivorDemo.saving());
        return page.evaluate(()=>({rules:SurvivorDemo.state().rules,offers:SurvivorDemo.state().presented,focus:SurvivorDemo.state().round2Focus}));
      };
      await ready(old||target);
      await page.locator("#startBtn").click();
      const original=await card();
      if (!old) {
        assert.equal(original.rules.round2Growth,"P4");
        const select=page.locator("select[data-growth-route]");
        await select.selectOption("prism");
        await page.waitForFunction(()=>SurvivorDemo.state().round2Focus==="prism"&&!SurvivorDemo.saving());
      }
      await ready(target);
      await page.locator("#continueBtn").click();
      const continued=await card();
      assert.deepEqual(continued.offers,original.offers);
      assert.deepEqual(continued.rules,original.rules);
      assert.equal(continued.focus,old ? undefined : "prism");
      if (old) {
        assert.equal(continued.rules.round2Growth,undefined);
        assert.equal(continued.rules.recipeOffersVersion,old==="P1"?1:undefined);
        assert.equal(await page.locator(".cg-fire-pick").count(),0);
      } else {
        assert.equal(await page.locator("select[data-growth-route]").inputValue(),"prism");
      }
      await page.keyboard.press("1");
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
      assert.deepEqual(row.errors,[]);
      Object.assign(row,{status:"PASS",offersPreserved:true,rulePreserved:true,focus:continued.focus||null});
    } catch(error) {
      row.error=String(error);
    } finally {
      await context.close();
    }
  }
  return rows;
}

async function main() {
  const server=await startServer();
  const base=`http://127.0.0.1:${server.address().port}/`;
  const rows=[];
  try {
    const tests=await Promise.allSettled([[chromium,"chrome",{channel:"chrome"}],[webkit,"webkit",{}]].map(async ([engine,name,opts])=>{
      const browser=await engine.launch(opts);
      try { return await browserChecks(browser,name,base); } finally { await browser.close(); }
    }));
    for (const test of tests) rows.push(...(test.status==="fulfilled" ? test.value : [{status:"BLOCKED",error:String(test.reason)}]));
  } finally {
    server.close();
  }
  const pass=rows.length===6&&rows.every(row=>row.status==="PASS");
  await fs.writeFile(output,JSON.stringify({scope:"Production normal entry, 907×510, seeded first card, IndexedDB",pass,rows},null,2)+"\n");
  for (const row of rows) console.log(row.engine,row.from,row.to,row.status,row.error||"");
  if(!pass) process.exitCode=1;
}
main().catch(error=>{console.error(error);process.exitCode=1;});
