"""Produce deterministic RC3.5.2 tables from the archived run matrices."""
from collections import Counter
from pathlib import Path
from statistics import median
import argparse
import gzip
import json

OUT=Path(__file__).parent/"evidence"
ARMS=("base","d2","d3","bridge")
DRIVERS=("slow","basic","aware")
PICKERS=("fire","balance","hull","pressure","recipe")
PROFILES=("novice","casual","veteran","strategy","preference","random","mismatched")
ROUTES=("thunderhive","blastwheel","eventhorizon","ionbastion")
TIMES=(300,600,900)


def key(row):
    return (row["seed"],row["profile"],row.get("driver",""),row["picker"],row.get("route",""))


def med(values):
    clean=[v for v in values if v is not None]
    return round(median(clean),3) if clean else None


def read(source,name,expected):
    rows=[json.loads(line) for line in (source/f"{name}.ndjson").read_text().splitlines()]
    assert len(rows)==expected,(name,len(rows),expected)
    rows.sort(key=lambda row:(key(row),row.get("refresh",False)))
    assert len({(key(row),row.get("refresh",False)) for row in rows})==expected,name
    payload="".join(json.dumps(r,ensure_ascii=False,separators=(",",":"))+"\n" for r in rows)
    (OUT/f"{name}.ndjson.gz").write_bytes(gzip.compress(payload.encode(),compresslevel=9,mtime=0))
    return rows


def write(name,data):
    (OUT/f"{name}.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")


def achieved(row,clock):
    return row["completed"] if clock==900 else str(clock) in row["checkpoints"]


def total(rows):
    picks=[pick for row in rows for pick in row["logic"]]
    repairs=[c for c in picks if c["source"]=="boss" and 180<=c["time"]<840 and c["hp"]<.65]
    stamps={str(t):[r["checkpoints"][str(t)] for r in rows if str(t) in r["checkpoints"]] for t in TIMES}
    return {"n":len(rows),"reached":{str(t):sum(achieved(r,t) for r in rows) for t in TIMES},
        "evolved":sum(r["firstEvolution"] is not None for r in rows),
        "fused":sum(r["firstFusion"] is not None for r in rows),
        "endMedian":med(r["end"] for r in rows),"firstEvolutionMedianIfObtained":med(r["firstEvolution"] for r in rows),
        "firstFusionMedianIfObtained":med(r["firstFusion"] for r in rows),
        "cause":dict(sorted(Counter(r["deathCause"] for r in rows if r["deathCause"]).items())),
        "defensePicks":{d:sum(c["picked"]==d for c in picks) for d in ("armor","shield","repairpod","repair","reserveShield")},
        "lowHullBossRewards":{"opportunities":len(repairs),"repairShown":sum("repair" in c["ids"] for c in repairs),
            "repairTaken":sum(c["picked"]=="repair" for c in repairs)},
        "trialCardOffers":sum(bool(c.get("trialCard")) for c in picks),
        "trialCardPicks":sum(c.get("trialCard")==c["picked"] for c in picks),
        "at":{t:{"sample":len(s),"hullPercentMedian":med(v["hp"]*100 for v in s),"blocksMedian":med(v["blocks"] for v in s),
            "repairedMedian":med(v["repair"] for v in s),"damageTakenMedian":med(v["damage"] for v in s),
            "levelMedian":med(v["level"] for v in s),"armorMedian":med(v["equipment"]["passive"].get("armor",0) for v in s),
            "shieldPresent":sum(bool(v["equipment"]["active"].get("shield")) for v in s),
            "podPresent":sum(bool(v["equipment"]["active"].get("repairpod")) for v in s)} for t,s in stamps.items()}}


def pair(base,arm):
    first={key(r):r for r in base}
    second={key(r):r for r in arm}
    assert len(first)==len(base) and len(second)==len(arm) and first.keys()==second.keys()
    pairs=[(first[k],second[k]) for k in sorted(first)]
    return {"base":total(base),"arm":total(arm),
        "crossings":{str(t):{"gain":[a["seed"] for a,b in pairs if not achieved(a,t) and achieved(b,t)],
            "loss":[a["seed"] for a,b in pairs if achieved(a,t) and not achieved(b,t)]} for t in TIMES},
        "matchedHullDifferenceAt300":med((b["checkpoints"]["300"]["hp"]-a["checkpoints"]["300"]["hp"])*100
            for a,b in pairs if "300" in a["checkpoints"] and "300" in b["checkpoints"]),
        "paired":[{"seed":a["seed"],"profile":a["profile"],"base":compact(a),"arm":compact(b)} for a,b in pairs]}


def compact(row):
    return {"end":round(row["end"],3),"completed":row["completed"],"cause":row["deathCause"],
        "evo":row["firstEvolution"],"fusion":row["firstFusion"],"usedRefreshes":len(row.get("rerollLog",[]))}


def span_table(rows):
    out={}
    before=0
    for t in (30,60,120,180,300,450,600,750,900):
        eligible=[r for r in rows if r["stages"][str(t)]["samples"]>0]
        s=[r["stages"][str(t)] for r in eligible]
        durations=[max(.45,min(t,r["end"])-before) for r in eligible]
        common=Counter()
        for observation in s:
            common.update(observation["enemyKinds"])
        out[f"{before}–{t}"]={"observed":len(s),"completers":sum(r["end"]>=t-.001 for r in eligible),
            "totalDpsMedian":med(sum(obs["damage"].values())/d for obs,d in zip(s,durations)),
            "effectiveDamageTakenPerMinute":med(obs["hullLost"]*60/d for obs,d in zip(s,durations)),
            "repairsPerMinute":med(sum(obs["repairs"].values())*60/d for obs,d in zip(s,durations)),
            "killsPerMinute":med(obs["kills"]*60/d for obs,d in zip(s,durations)),
            "cardsPerMinute":med(obs["cards"]*60/d for obs,d in zip(s,durations)),
            "bossDpsDuringWholeSegment":med(sum(obs["bossDamage"].values())/d for obs,d in zip(s,durations)),
            "meanWithin135Median":med(obs["near"]/obs["samples"] for obs in s),
            "meanLivingEnemiesMedian":med(obs["enemies"]/obs["samples"] for obs in s),
            "meanHostileShotsWithin135Median":med(obs["hostileClose"]/obs["samples"] for obs in s),
            "localEnemyKindObservations":dict(common.most_common()),
            "bossEvents":sum(e["kind"]=="boss" and before<e["time"]<=t+.03 for r in eligible for e in r["events"])}
        before=t
    return out


def chain(value):
    def both(a):
        return max(a) if all(t is not None for t in a) else None
    evolutions=[t for t in value["evolved"] if t is not None]
    evolved=min(evolutions) if evolutions else None
    return {"bothWeapons":both(value["weapon"]),"bothSupports":both(value["support"]),
        "weaponAndSupportMaxEither":min((t for t in value["ready"] if t is not None),default=None),
        "weaponAndSupportMaxBoth":both(value["ready"]),"firstEvolution":evolved,"secondEvolution":value["both"],
        "fusionOffered":value["fusionOffer"],"fusionTaken":value["fused"]}


def miss(value,time):
    stage=chain(value)
    def done(field):
        return stage[field] is not None and stage[field]<=time
    if done("fusionTaken"):return "fused"
    if done("fusionOffered"):return "fusion-offered-not-taken"
    if done("secondEvolution"):return "eligible-no-fusion-reward"
    if done("weaponAndSupportMaxBoth"):return "both-pairs-max-not-two-evolutions"
    if done("firstEvolution"):return "one-evolution-other-pair-not-max"
    if done("weaponAndSupportMaxEither"):return "at-least-one-pair-max-no-evolution"
    if not done("bothWeapons"):return "missing-weapon"
    if not done("bothSupports"):return "missing-support"
    return "components-held-ranks-incomplete"


def funnel(rows,route):
    raws=[r["growth"][route] for r in rows]
    stages=[chain(v) for v in raws]
    return {"n":len(rows),"milestones":{
        str(t):{"reached":{k:sum(s[k] is not None and s[k]<=t for s in stages) for k in stages[0]},
            "failuresAll":dict(sorted(Counter(miss(v,t) for v in raws).items())),
            "failuresSurviving":dict(sorted(Counter(miss(v,t) for r,v in zip(rows,raws) if achieved(r,t)).items())),
            "slotBlockedSeen":sum(any(x is not None and x<=t for x in v["slotBlocked"]) for v in raws),
            "selectedSomethingElseWhenComponentAvailable":sum(any(x[0]<=t for x in v["declined"]) for v in raws)}
        for t in TIMES},
        "medianSecondsAmongReached":{k:med(s[k] for s in stages) for k in stages[0]},
        "ingredientTimes":[{"seed":r["seed"],"profile":r["profile"],"driver":r.get("driver"),"picker":r["picker"],
            "weapon":v["weapon"],"support":v["support"],"weaponMax":v["weaponMax"],"supportMax":v["supportMax"],
            "evolutionOffered":v["evolutionOffer"],"evolved":v["evolved"],"both":v["both"],
            "fusionOffer":v["fusionOffer"],"fused":v["fused"],"slotBlocked":v["slotBlocked"],
            "nonRoutePicksWhenOffered":v["declined"]} for r,v in zip(rows,raws)]}


def groups(rows,field,values):
    return {value:[r for r in rows if r.get(field)==value] for value in values}


def d1(rows):
    out={}
    for driver,subset in groups(rows,"driver",DRIVERS).items():
        picks=groups(subset,"picker",PICKERS)
        out[driver]={picker:pair(
            [{**r,"picker":picker,"route":None} for r in picks["fire"]],
            [{**r,"route":None} for r in arm]) for picker,arm in picks.items()}
    abilities={}
    for picker,subset in groups(rows,"picker",PICKERS).items():
        arms=groups(subset,"driver",DRIVERS)
        abilities[picker]={d:pair([{**r,"driver":d} for r in arms["basic"]],arm) for d,arm in arms.items()}
    write("d1",{"sameDriver":out,"samePicker":abilities,
        "ordinaryPace":{picker:span_table(arm) for picker,arm in groups(
            [r for r in rows if r["driver"]=="basic"],"picker",PICKERS).items()}})


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source",type=Path)
    cli.add_argument("stages",nargs="+",choices=("d1","routes","routes-bridge","refresh","screen","uptake","holdout"))
    args=cli.parse_args()
    if "d1" in args.stages:
        d1(read(args.source,"d1",180))
    for run in ("routes","routes-bridge"):
        if run not in args.stages: continue
        rows=read(args.source,run,32)
        detail={}
        for route,subset in groups(rows,"route",ROUTES).items():
            detail[route]=funnel(subset,route)
            succeeded=[r for r in subset if r["growth"][route]["fused"] is not None]
            detail[route]["actualBuilds"]=[{"seed":r["seed"],"end":round(r["end"],3),"completed":r["completed"],
                "final":r["finalBuild"],"fusionSourceDamage":r["damage"].get(route,0),
                "fusionSourceBossDamage":sum(s["bossDamage"].get(route,0) for s in r["stages"].values()),
                "postFusion45":r["postFusion"]} for r in succeeded]
        write(run,detail)
    if "refresh" in args.stages:
        rows=read(args.source,"refresh",48)
        write("refresh",{p:pair([r for r in rows if r["profile"]==p and not r["refresh"]],
            [r for r in rows if r["profile"]==p and r["refresh"]]) for p in ("mismatched","random")})
    for name,size in (("screen",70),("holdout",70),("uptake",28)):
        if name not in args.stages: continue
        samples={arm:read(args.source,f"{name}-{arm}",size) for arm in ARMS if arm!="bridge" or name!="uptake"}
        field,groupset=("picker",("triage","supply")) if name=="uptake" else ("profile",PROFILES)
        summary={}
        for arm in samples:
            if arm=="base": continue
            summary[arm]={"all":pair(samples["base"],samples[arm]),"byStrategy":{
                value:pair([r for r in samples["base"] if r[field]==value],[r for r in samples[arm] if r[field]==value])
                for value in groupset}}
        write(name,summary)
        if name!="uptake":
            write(f"{name}-funnel",{arm:{route:funnel(rows,route) for route in ROUTES} for arm,rows in samples.items()})


if __name__=="__main__":
    main()
