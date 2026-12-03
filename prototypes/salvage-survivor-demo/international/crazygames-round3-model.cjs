/* Non-overlapping seed cohorts, ordinary fixed-step gameplay, no kit or credits. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { Worker, parentPort, workerData, isMainThread } = require("node:worker_threads");
const { createModel } = require("../tests/model-harness.cjs");
const { arms:baseArms, reviseGame } = require("./crazygames-round3-rules.cjs");
const { reviseSupport, supportFlags } = require("./crazygames-round3-support.cjs");
const arms = {...baseArms,support:[...baseArms.routebalance,...supportFlags]};
const transform = (source,options) => options.arm==="support" ? reviseSupport(source,options) : reviseGame(source,options);
const { run, summarize, policies, routes } = require("./crazygames-round2-growth-probe.cjs");

const seedBase = { explore: 0x59012000, waveExplore: 0x51410000, pilot: 0x42500000, supportPilot: 0x785A0000, supportValidation: 0x6FD10000, supportEndurance: 0x54130000, validation: 0x76410000, endurance: 0x96600000, starters: 0x26070000 };
const inputs = ["game.js", "balance.js", "art-catalog.js"];
const starters = ["cannon", "drone", "arc", "missile", "blade", "prism", "gravity"];
const read = (base, name) => fs.readFileSync(path.join(base, "src", name), "utf8");
const sha = source => createHash("sha256").update(source).digest("hex");

function seeds(cohort, count) {
  assert(seedBase[cohort]);
  return Array.from({length:count}, (_, index) => seedBase[cohort] + 7919 * index);
}

async function work() {
  const { base, cap, jobs, starterFix } = workerData;
  const sources = Object.fromEntries(inputs.map(name => [name, read(base, name)]));
  const models = new Map();
  for (const job of jobs) {
    const key = job.arm + (job.starterFix ? ":fixed" : "");
    if (!models.has(key)) {
      const original = transform(sources["game.js"], {arm:job.arm, starter:job.starterFix ?? starterFix});
      const files = { ...sources, "game.js": original.replace("const QA = false;", "const QA = true;") };
      models.set(key, (await createModel(files, {width:907,height:510})).SurvivorQA);
    }
    parentPort.postMessage(await run(models.get(key), job, cap));
  }
}

async function main() {
  const [base, output, cohort = "explore", plans = "rng,p7,focus,pair,second,fusion,recovery,combined"] = process.argv.slice(2);
  assert(base && output && seedBase[cohort], "Usage: <frozen C3A> <new prefix> <explore|waveExplore|pilot|validation|endurance|starters> [arm,...]");
  const count = Number(process.env.R3_SEEDS || {explore:6, waveExplore:6, pilot:6, supportPilot:12, supportValidation:60, supportEndurance:30, validation:60, endurance:30, starters:8}[cohort]);
  const chosen = plans.split(",");
  assert(count > 0 && chosen.every(arm => Object.hasOwn(arms, arm)));
  const routeCohort = ["pilot", "endurance", "supportEndurance"].includes(cohort);
  const cap = routeCohort ? 900 : cohort === "starters" ? 60 : 300;
  const cohortSeeds = seeds(cohort, count);
  const jobs = cohortSeeds.flatMap(seed => chosen.flatMap(arm => {
    const common = { seed, arm, allowTarget: arms[arm].includes("target") };
    if (routeCohort) return routes.map(({id}) => ({...common, route:id, policy:"mixed"}));
    if (cohort === "starters") {
      return starters.flatMap(starter => ["first","mixed"].flatMap(policy =>
        [false,true].map(starterFix => ({...common, starter, policy, starterFix}))));
    }
    return policies.map(policy => ({...common, policy}));
  }));
  const source = read(base, "game.js");
  const configuredBuilds = Object.fromEntries(chosen.map(arm => [arm, {
    legacyStarter: sha(transform(source, {arm, starter:false})),
    fixedStarter: sha(transform(source, {arm, starter:true})),
    flags: arms[arm],
  }]));
  const manifest = {cohort,cap,seedCount:count,seeds:cohortSeeds,plans:chosen,expected:jobs.length,
    base:Object.fromEntries(inputs.map(name => [name, sha(read(base, name))])),
    configuredBuilds, ruleSource: sha(fs.readFileSync(require.resolve("./crazygames-round3-rules.cjs"))),
    scope:"Normal fixed-step new game. Starter comparisons simulate an already purchased reservation only."};
  if (chosen.includes("support")) manifest.supportSource = sha(fs.readFileSync(require.resolve("./crazygames-round3-support.cjs")));
  const keyOf = row => [row.seed,row.arm,row.policy,row.route,row.starter,row.starterFix].join("/");
  const validKeys = new Set(jobs.map(keyOf));
  const completed = new Set();
  const rows = [];
  const resume = process.env.R3_RESUME_FROM;
  if (resume) {
    const earlier = JSON.parse(fs.readFileSync(resume + ".manifest.json","utf8"));
    for (const key of ["cohort","cap","seeds","plans","expected","base","configuredBuilds","ruleSource"])
      assert.deepEqual(earlier[key],manifest[key],"Resume source does not match " + key);
    const lines = fs.readFileSync(resume + ".ndjson","utf8").split("\n");
    lines.pop(); // Ignore any incomplete final write after interruption.
    for (const line of lines) {
      const row = JSON.parse(line);
      const key = keyOf(row);
      assert(validKeys.has(key) && !completed.has(key),"Unexpected or repeated saved job " + key);
      completed.add(key);
      rows.push(row);
    }
    manifest.resumedRows = rows.length;
    manifest.resumeFileSha256 = sha(fs.readFileSync(resume + ".ndjson"));
  }
  fs.writeFileSync(output + ".manifest.json",JSON.stringify(manifest,null,2) + "\n",{flag:"wx"});
  const raw = fs.createWriteStream(output + ".ndjson",{flags:"wx"});
  for (const row of rows) raw.write(JSON.stringify(row) + "\n");
  const workers = Number(process.env.R3_WORKERS || 6);
  const queues = Array.from({length:workers}, () => []);
  const pending = jobs.filter(job => !completed.has(keyOf(job)));
  for (const [i,job] of pending.entries()) queues[i % workers].push(job);
  await Promise.all(queues.filter(q => q.length).map(queue => new Promise((resolve,reject) => {
    const worker = new Worker(__filename, {workerData:{base,cap,jobs:queue,starterFix:true}});
    worker.on("message", row => {
      raw.write(JSON.stringify(row) + "\n");
      rows.push(row);
      if (rows.length % 30 === 0 || rows.length === jobs.length) console.log(cohort, rows.length, "/", jobs.length);
    });
    worker.once("error",reject);
    worker.once("exit", code => code ? reject(Error("Worker exit " + code)) : resolve());
  })));
  await new Promise((resolve,reject) => raw.end(error => error ? reject(error) : resolve()));
  assert.equal(rows.length,jobs.length);
  rows.sort((a,b) => a.arm.localeCompare(b.arm) || a.seed-b.seed || a.policy.localeCompare(b.policy));
  fs.writeFileSync(output + ".summary.json", JSON.stringify({...manifest,actual:rows.length, metrics:summarize(rows,cap)},null,2)+"\n",{flag:"wx"});
}

(isMainThread ? main() : work()).catch(error => { console.error(error); process.exitCode=1; });
