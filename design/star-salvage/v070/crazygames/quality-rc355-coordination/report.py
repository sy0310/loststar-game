"""Summarize paired voyages, pressure handoffs, and the signed C compatibility check."""
import argparse
import gzip
import importlib.util
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
PRIOR = HERE.parent / "quality-rc353-power-steps"
spec = importlib.util.spec_from_file_location("steps", PRIOR/"report.py")
steps = importlib.util.module_from_spec(spec)
spec.loader.exec_module(steps)
ARMS = ("c", "cplus", "plus")
TARGETS = ("novice", "casual")
DEFENCE = ("shield", "armor", "repairpod", "repair")
CLOCKS = (30, 60, 120, 180, 200, 240, 300, 420, 540, 560, 600, 660, 720, 780, 900)
METRICS = ("dps", "killsPerMinute", "damageTakenPerMinute", "repairPerMinute",
           "spawnsPerMinute", "near150", "backlog")


def read(source, name, count, archive=True):
    rows = sorted((json.loads(line) for line in (source/f"{name}.ndjson").read_text().splitlines()), key=steps.key)
    assert len(rows) == len({steps.key(r) for r in rows}) == count, name
    if archive:
        with (HERE/"evidence"/f"{name}.ndjson.gz").open("wb") as out:
            with gzip.GzipFile(fileobj=out, mode="wb", mtime=0) as compressed:
                for row in rows:
                    compressed.write((json.dumps(row, ensure_ascii=False, separators=(",",":"))+"\n").encode())
    return rows


def save(name, data):
    (HERE/"evidence"/f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2)+"\n")


def phases(rows):
    stages = ("rank3", "evo", "secondEvo", "fusion")
    breakpoints = {name:{str(w):steps.window_summary(rows,name,w) for w in (20,40,60)} for name in stages}
    fixed = {}
    for t in (180,200,240,296,420,560,606,660,718,825):
        pairs = [(a,b) for row in rows if (a:=steps.span(row,t-16,t)) and (b:=steps.span(row,t,t+16))]
        fixed[str(t)] = {
            "paired":len(pairs),
            "delta":{key:steps.med(b[key]-a[key] for a,b in pairs) for key in METRICS},
        }
    return {"breakthroughs":breakpoints, "fixedHandoffs":fixed}


def chosen(row, stamp, field):
    return sum(d["pick"]==field and d["time"]<=stamp for d in row["decisions"])


def offered(row, stamp, field):
    return sum(d["time"]<=stamp and any(card[0]==field for card in d["options"]) for d in row["decisions"])


def progress(rows, stamp):
    samples = [s for r in rows if (s:=steps.sample(r,stamp)) is not None]
    stage_names = ("starterTier","rank3","rank5","combo","evo","secondEvo","fusion","r5Growth")
    return {"n":len(samples),"kills":steps.med(v[1] for v in samples),
        "hullPercent":steps.med(100*v[4]/v[5] for v in samples),
        "damageTaken":steps.med(v[6] for v in samples),"repair":steps.med(v[7] for v in samples),
        "output":steps.med(v[8] for v in samples),"level":steps.med(v[10] for v in samples),
        "near150":steps.med(v[3] for v in samples),"spawned":steps.med(v[11] for v in samples),
        "growth":{name:sum((t:=steps.event(row,name)) is not None and t<=stamp for row in rows)
                  for name in stage_names},
        "defence":{field:{"offered":sum(offered(r,stamp,field) for r in rows),
                          "chosen":sum(chosen(r,stamp,field) for r in rows),
                          "formedInRuns":sum(chosen(r,stamp,field)>0 for r in rows)}
                  for field in DEFENCE},
        "victories":sum(r["completed"] and stamp>=900 for r in rows)}


def pressure_receipt(row):
    stop = row["end"]
    hit_times = [t for t in row["hits"] if stop-30<=t<=stop]
    first = row["hits"][0] if row["hits"] else None
    build = row["finalBuild"]
    return {"seed":row["seed"], "profile":row["profile"], "end":stop,
        "cause":row["cause"], "completed":row["completed"], "firstHit":first,
        "firstUpgrade":row["firstUpgrade"], "firstEvolution":row["firstEvolution"],
        "firstFusion":row["firstFusion"], "last30HullHits":hit_times,
        "last30NearCooldownPairs":sum(.80<=b-a<=1.12 for a,b in zip(hit_times,hit_times[1:])),
        "last30":steps.span(row,max(0,stop-30),stop), "last10":steps.span(row,max(0,stop-10),stop),
        "last5":steps.span(row,max(0,stop-5),stop),
        "approach":{str(t):steps.sample(row,t) for t in (156,180,200,220,240,300,540,560,600,660,720,780)},
        "defencePicks":[{"time":d["time"],"id":d["pick"]} for d in row["decisions"] if d["pick"] in DEFENCE],
        "defenceOffers":{field:offered(row,stop,field) for field in DEFENCE},
        "hullAndBuild":{"hull":row["finalHull"],"active":build["active"],"passive":build["passive"],
                        "evolved":build["evolved"],"fused":build["fused"]}}


def panel(source, name):
    batches = {arm:read(source,f"{name}-{arm}",64,archive=name!="diagnosis" or arm=="cplus") for arm in ARMS}
    root = batches["c"]
    outputs = {}
    for arm, runs in batches.items():
        groups = {p:[r for r in runs if r["profile"]==p] for p in steps.PROFILES}
        outputs[arm] = {"all":steps.summary(runs),
            "profiles":{p:steps.summary(rows) for p,rows in groups.items()},
            "checkpoints":{p:{str(t):progress(rows,t) for t in CLOCKS} for p,rows in groups.items()},
            "deltaVsC":steps.pair(root,runs), "deltaVsBPlus":steps.pair(batches["plus"],runs),
            "routeFusions":{route:sum(r["progress"][route]["fused"] is not None for r in runs) for route in steps.ROUTES},
            "allPhaseWindows":phases(runs),
            "profileWindows":{p:phases(groups[p]) for p in (*TARGETS,"adaptive","strategy")},
            "failed":[{"seed":r["seed"],"profile":r["profile"],"end":r["end"],"cause":r["cause"]}
                      for r in runs if not r["completed"]]}
        if name=="diagnosis":
            outputs[arm]["targetedReceipts"] = [pressure_receipt(r) for r in runs if r["profile"] in TARGETS]
    save(name,{"traceFields":steps.TRACE,"results":outputs})


def routes(source):
    outputs = {}
    for arm in ("c","cplus"):
        data = read(source,f"routes-{arm}",12)
        outputs[arm] = {}
        for route in steps.ROUTES:
            rows = [r for r in data if r.get("route")==route]
            outputs[arm][route] = {
                "targetBy900":sum((x:=r["progress"][route]["fused"]) is not None and x<=900 for r in rows),
                "completed":sum(r["completed"] for r in rows),
                "endlessUpgradeBy1140":sum(bool(r["upgradeRanks"]) for r in rows),
                "at1140":sum(r["end"]>=1140-.002 for r in rows),
                "rightCensoredAt":1140,
                "runs":[{"seed":r["seed"],"end":r["end"],"cause":r["cause"],"target":r["progress"][route],
                         "breakpoints":r["breakpoints"],"ranks":r["upgradeRanks"]} for r in rows],
            }
    save("routes",outputs)


def legacy(source):
    reference = read(source,"legacy-c",4)
    resumed = read(source,"legacy-cplus",4)
    for a,b in zip(reference,resumed):
        assert a==b,(steps.key(a),[name for name in a if a[name]!=b[name]])
    save("legacy", {"exactPairs":len(reference),"cap":360,"rule":"r5.3-steps-c/L7C2/E3/EG2R"})


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source", type=Path)
    cli.add_argument("stage", choices=("diagnosis","independent","routes","legacy"), nargs="+")
    args=cli.parse_args()
    for stage in args.stage:
        if stage in ("diagnosis","independent"):
            panel(args.source,stage)
        elif stage=="routes":
            routes(args.source)
        else:
            legacy(args.source)


if __name__=="__main__":
    main()
