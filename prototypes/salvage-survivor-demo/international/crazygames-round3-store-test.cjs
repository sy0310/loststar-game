/* Transaction contract, legacy receipt migration, and replay protection. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const [before,after,out] = process.argv.slice(2);
assert(before && after && out,"Usage: <C3A> <R3> <new report>");
const records = new Map();
const storeAdapter = {
  open(name) {
    return {volatile:true,async transaction(change,validate,defaults) {
      const previous = records.get(name);
      const data = previous ? structuredClone(previous) : {
        schema:1,revision:0,profile:defaults(),active:null,receipts:[],lastResult:null,
      };
      validate(data);
      const result = change(data);
      if (result.write) {
        data.revision++;
        validate(data);
        records.set(name,structuredClone(data));
      }
      return {...result,record:structuredClone(data)};
    }};
  },
};

async function store(root,qa=false) {
  const env = vm.createContext({structuredClone,SurvivorNativeStorage:storeAdapter});
  env.window=env;
  for (const file of ["balance.js","persistence.js"])
    vm.runInContext(fs.readFileSync(path.join(root,"src",file),"utf8"),env,{filename:file});
  return env.SurvivorPersistence.create({qa});
}

const snapshot = events => ({schema:1,seed:711489,game:{metrics:{events}}});
const ordinary = (credits,evolved={},fused={}) => ({time:301,kills:287,credits,evolved,fused});
const plain = value => JSON.parse(JSON.stringify(value));

async function main() {
  const old = await store(before);
  let {runRevision:rev} = await old.begin("old-receipt",snapshot([]));
  await old.settle("old-receipt",rev,ordinary(17,{cannon:"piercebeam"},{eventhorizon:true}));
  const next = await store(after);
  const first = (await next.read()).record;
  assert.deepEqual(plain(first.profile.discoveries.items),{
    piercebeam:{runId:"old-receipt",time:null}, eventhorizon:{runId:"old-receipt",time:null},
  });
  assert.equal((await next.read()).record.revision,first.revision);
  assert.equal(first.profile.credits,17);
  ({runRevision:rev} = await next.begin("ordinary-run",snapshot([])));
  const events=[{kind:"evo",id:"chainstorm",time:142.84},{kind:"fusion",id:"thunderhive",time:254.5}];
  let {runRevision:secondRev} = await next.checkpoint("ordinary-run",rev,snapshot(events));
  await assert.rejects(next.checkpoint("ordinary-run",rev,snapshot([{kind:"evo",id:"hunterswarm",time:280}])));
  ({runRevision:secondRev} = await next.checkpoint("ordinary-run",secondRev,snapshot(events)));
  const paid = await next.settle("ordinary-run",secondRev,ordinary(12,{}, {thunderhive:true}));
  const replay = await next.settle("ordinary-run",secondRev,ordinary(12));
  assert(replay.alreadySettled);
  assert.equal(paid.record.revision,replay.record.revision);
  assert.equal(replay.record.profile.credits,29);
  assert.equal(replay.record.profile.runs,2);
  assert.deepEqual(plain(replay.record.profile.discoveries.items.chainstorm),{runId:"ordinary-run",time:142.84});
  assert.deepEqual(plain(replay.record.profile.discoveries.items.thunderhive),{runId:"ordinary-run",time:254.5});
  assert.equal(replay.record.profile.discoveries.items.hunterswarm,undefined);

  const qa = await store(after,true);
  let qaBegin = await qa.begin("test-run",snapshot([]));
  const qaCheck = await qa.checkpoint("test-run",qaBegin.runRevision,snapshot(events));
  const qaPaid = await qa.settle("test-run",qaCheck.runRevision,ordinary(50,{arc:"chainstorm"}));
  assert.equal(qaPaid.record.profile.discoveries,undefined);
  const persisted = (await next.read()).record;
  assert.equal(replay.record.revision,persisted.revision);
  assert.equal(persisted.profile.credits,29);
  fs.writeFileSync(out,JSON.stringify({status:"PASS",legacy:persisted.receipts[0].id,
    discoveries:persisted.profile.discoveries,credits:persisted.profile.credits,
    cases:["legacy historical receipt","idempotent read","duplicate checkpoint","stale checkpoint rejected",
      "duplicate settlement","QA exclusion","credits and milestones exactly once"]},null,2)+"\n",{flag:"wx"});
}

main().catch(error=>{console.error(error);process.exitCode=1;});
