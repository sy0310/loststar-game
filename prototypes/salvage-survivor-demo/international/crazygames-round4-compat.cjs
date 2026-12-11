/* Verify the actual shipping rules across old and new snapshots and visual randomness. */
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {createModel}=require("../tests/model-harness.cjs");
const [old,candidate,out]=process.argv.slice(2);
assert(old && candidate && out);

async function game(root){
  const files=Object.fromEntries(["game.js","balance.js","art-catalog.js"]
    .map(file=>[file,fs.readFileSync(path.join(root,"src",file),"utf8")]));
  files["game.js"]=files["game.js"].replace("const QA = false;","const QA = true;");
  return (await createModel(files,{width:907,height:510,native:true})).SurvivorQA;
}
const plain=value=>JSON.parse(JSON.stringify(value));

function tick(q,g,n){
  if(g.mode==="upgrade") assert(q.select(0));
  if(g.mode!=="play") return;
  const key=["w","a","s","d"][Math.floor(n/5)%4];
  g.keys={[key]:true};
  q.step(.45);
}

async function main(){
  const [previous,counterpart,quiet,sparked]=await Promise.all([game(old),game(candidate),game(candidate),game(candidate)]);
  const cases=[];
  for(const seed of [17348103,82412011,134905901]){
    const go=previous.startModel(seed), gc=counterpart.startModel(seed);
    delete gc.rules.lateBalance; // A serialized stage-three save has no such field.
    const a=quiet.startModel(seed), b=sparked.startModel(seed);
    assert.equal(a.rules.lateBalance,"L6");
    assert.doesNotThrow(()=>counterpart.validate(previous.snapshot()));
    assert.doesNotThrow(()=>quiet.validate(quiet.snapshot()));
    const corrupted=plain(quiet.snapshot());
    corrupted.game.rules.lateBalance="unknown";
    assert.throws(()=>quiet.validate(corrupted));
    for(let i=0;i<145;i++){
      tick(previous,go,i); tick(counterpart,gc,i);
    }
    assert.deepEqual(plain(previous.snapshot()),plain(counterpart.snapshot()));
    for(const g of [a,b]) g.time=620;
    for(let i=0;i<145;i++){
      sparked.round3Particle(0,0,"#abe",24,70);
      sparked.round3Decoration(-6,6);
      b.texts.length=0;
      tick(quiet,a,i); tick(sparked,b,i);
    }
    const reference=plain(quiet.snapshot()),decorated=plain(sparked.snapshot());
    assert.notEqual(reference.game.visualSeed,decorated.game.visualSeed);
    const visuals=[reference.game.visualSeed,decorated.game.visualSeed];
    delete reference.game.visualSeed;
    delete decorated.game.visualSeed;
    assert.deepEqual(reference,decorated);
    cases.push({seed,legacySeconds:go.time,lateRulesSeconds:a.time,visualSeeds:visuals,combatSeed:reference.seed});
  }
  fs.writeFileSync(out,JSON.stringify({status:"PASS",cases},null,2)+"\n",{flag:"wx"});
}
main().catch(error=>{console.error(error);process.exitCode=1;});
