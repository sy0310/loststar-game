/* Fixed-step cover for saved rules and the visual-only seed. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createModel } = require("../tests/model-harness.cjs");
const { reviseGame } = require("./crazygames-round3-rules.cjs");

const [base,waves,out] = process.argv.slice(2);
assert(base && waves && out,"Usage: <C3A> <F1> <new JSON>");
const read = (dir,name) => fs.readFileSync(path.join(dir,"src",name),"utf8");
const qa = source => source.replace("const QA = false;","const QA = true;");
const json = source => JSON.parse(JSON.stringify(source));

async function model(dir, transform = source => source) {
  const sources = Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(name=>[name,read(dir,name)]));
  sources["game.js"] = qa(transform(sources["game.js"]));
  return (await createModel(sources,{width:907,height:510})).SurvivorQA;
}

function advance(a,b,ga,gb,decorate) {
  for (let tick=0;tick<145;tick++) {
    if (decorate) {
      b.round3Particle(0,0,"#abc",24,70);
      b.round3Decoration(-6,6);
      gb.texts.length = 0;
    }
    assert.equal(ga.mode,gb.mode);
    if (ga.mode === "upgrade") {
      assert.equal(JSON.stringify(ga.presented),JSON.stringify(gb.presented));
      assert(a.select(0) && b.select(0));
    } else if (ga.mode !== "play") {
      break;
    }
    const keys = { [["w","a","s","d"][Math.floor(tick/4)%4]]:true };
    ga.keys = {...keys};
    gb.keys = {...keys};
    a.step(.45);
    b.step(.45);
  }
}

async function main() {
  const originals = await model(base);
  const compatible = await model(base, js => reviseGame(js,{arm:"legacy",starter:false,leanSave:true}));
  const vanilla = await model(waves, js => reviseGame(js,{arm:"rng",starter:false}));
  const decorated = await model(waves, js => reviseGame(js,{arm:"rng",starter:false,leanSave:true}));
  const results = [];
  for (const seed of [17348103,82412011,134905901]) {
    const old = originals.startModel(seed);
    const next = compatible.startModel(seed);
    const earlier = json(originals.snapshot());
    assert.doesNotThrow(()=>compatible.validate(earlier));
    delete next.rules.round3Growth; // emulate a saved C3A rules object
    advance(originals,compatible,old,next,false);
    assert.deepEqual(json(originals.snapshot()),json(compatible.snapshot()));
    const a = vanilla.startModel(seed);
    const b = decorated.startModel(seed);
    advance(vanilla,decorated,a,b,true);
    const spotA = json(vanilla.snapshot()), spotB = json(decorated.snapshot());
    assert.notEqual(spotA.game.visualSeed,spotB.game.visualSeed);
    const seeds = [spotA.game.visualSeed,spotB.game.visualSeed];
    delete spotA.game.visualSeed;
    delete spotB.game.visualSeed;
    assert.deepEqual(spotA,spotB);
    assert.doesNotThrow(()=>vanilla.validate(decorated.snapshot()));
    results.push({seed,legacySeconds:old.time,splitSeconds:a.time,combatSeed:spotA.seed,visualSeeds:seeds,
      kills:a.kills,events:a.metrics.events.length,mutations:"extra particles, arbitrary decorative draws, cleared damage number buffer"});
  }
  fs.writeFileSync(out,JSON.stringify({status:"PASS",results},null,2)+"\n",{flag:"wx"});
}

main().catch(error => { console.error(error); process.exitCode = 1; });
