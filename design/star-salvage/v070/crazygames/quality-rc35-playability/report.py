"""Summarize run-level results without dropping weak, incomplete, or censored samples."""
import gzip
import json
from collections import Counter
from pathlib import Path
from statistics import median
import sys

ROOT=Path(__file__).parent
OUT=ROOT/'evidence'
CLOCKS=(30,60,180,300,600,900,1200,1500,1800)


def med(values):
    values=list(values)
    return round(median(values),3) if values else None


def read(path):
    return [json.loads(line) for line in path.read_text().splitlines() if line]


def overview(rows):
    targets=["thunderhive","blastwheel","eventhorizon","ionbastion"]
    by_time={}
    for t in CLOCKS:
        seen=[(row['milestones'][str(t)],row['builds'][str(t)]) for row in rows if str(t) in row['milestones']]
        by_time[str(t)]={"arrived":len(seen),"levelMedian":med(x["level"] for x,_ in seen),
          "killsMedian":med(x["kills"] for x,_ in seen),"hullMedian":med(x["hp"] for x,_ in seen),
          "partsMedian":med(x["credits"] for x,_ in seen),"xpCollectedMedian":med(x["collectedXp"] for x,_ in seen),
          "armamentCountMedian":med(x["attackCount"] for x,_ in seen),
          "uniqueEquippedSets":len({tuple(sorted([*build["active"],*build["fused"]])) for _,build in seen})}
    phases=Counter("right-censored" if r["classification"]=="right-censored" else
                 "0-180" if r["end"]<180 else "180-300" if r["end"]<300 else
                 "300-600" if r["end"]<600 else "600-900" if r["end"]<900 else "900+" for r in rows)
    return {"starts":len(rows),"survivalSecondsMedian":med(r["end"] for r in rows),
          "firstFireMedian":med(r["firstFire"] for r in rows if r["firstFire"] is not None),
          "firstCards":sum(r["firstUpgrade"] is not None for r in rows),
          "firstCardMedian":med(r["firstUpgrade"] for r in rows if r["firstUpgrade"] is not None),
          "evolved":sum(r["firstEvolution"] is not None for r in rows),
          "evolutionMedianIfObtained":med(r["firstEvolution"] for r in rows if r["firstEvolution"] is not None),
          "fused":sum(r["firstFusion"] is not None for r in rows),
          "fusionMedianIfObtained":med(r["firstFusion"] for r in rows if r["firstFusion"] is not None),
          "routes":{f:{"obtained":sum(r["progress"][f]["fused"] is not None for r in rows),
                        "offered":sum(r["progress"][f]["firstOffer"] is not None for r in rows),
                        "fuseTimeMedianIfObtained":med(r["progress"][f]["fused"] for r in rows if r["progress"][f]["fused"] is not None)}
                    for f in targets},
          "earnedEndless":sum(r["finalPhase"]=="endless" for r in rows),
          "bossKillsMedian":med(r["bossKills"] for r in rows),
          "endedWithActiveBoss":sum(bool(r.get("last") and r["last"]["boss"]) and bool(r["cause"]) for r in rows),
          "partsMedianAtEnd":med(r["credits"] for r in rows),
          "partsPerMinuteMedianAtEnd":med(r["credits"]*60/r["end"] for r in rows if r["end"]>0),
          "deathCause":dict(Counter(r["cause"] for r in rows if r["cause"])),
          "endPhases":dict(phases),"timepoints":by_time}


def by_equipment(rows):
    result={}
    for id_ in sorted({key for row in rows for key in (*row["finalBuild"]["active"],*row["finalBuild"]["evolved"].values(),*row["finalBuild"]["fused"])}):
        runs=[r for r in rows if id_ in r["finalBuild"]["active"] or id_ in r["finalBuild"]["evolved"].values() or id_ in r["finalBuild"]["fused"]]
        result[id_]={"appearsAtEnd":len(runs),"reached900":sum(r["finalPhase"]=="endless" for r in runs),
                     "endMedian":med(r["end"] for r in runs),
                     "attributedSourceDamageMedian":med(r["damage"][id_] for r in runs if id_ in r["damage"]),
                     "wholeBuildDamagePerSecondMedian":med(sum(r["damage"].values())/r["end"] for r in runs)}
    return result


def evidence(root):
    baseline=read(root/'baseline4.ndjson')
    base={ (row['seed'],row['profile']):row for row in baseline}
    assert len(base)==84
    versions={}
    for tag in ("contact-gap","approach-space"):
        new=read(root/(tag+'.ndjson'))
        assert len(new)==40
        paired=[(base[(r['seed'],r['profile'])],r) for r in new]
        differences=[{"seed":b["seed"],"profile":b["profile"],"baseTime":min(600,a["end"]),"time":b["end"],
                      "baseDeath":a["cause"] if a["end"]<600 else None,"death":b["cause"],
                      "baseHull180":a["milestones"].get("180",{}).get("hp"),
                      "hull180":b["milestones"].get("180",{}).get("hp")}
                     for a,b in paired]
        assert all(a["milestones"].get("30")==b["milestones"].get("30") for a,b in paired)
        def stats(rows):
            return {str(t):sum(row["end"]>=t-.001 for row in rows) for t in [180,300,600]}
        versions[tag]={"baseline":stats([a for a,_ in paired]),"candidate":stats(new),
          "groups":{s:{"baseline":stats([a for a,b in paired if a["profile"]==s]),"candidate":stats([b for a,b in paired if b["profile"]==s])}
                     for s in sorted({r["profile"] for r in new})},
          "pairs":differences}
        print(tag,versions[tag]["baseline"],versions[tag]["candidate"])
    answer={"runs":84,"modelSeedCount":12,"stopsAt":1800,"metrics":overview(baseline),
            "profiles":{s:overview([r for r in baseline if r["profile"]==s]) for s in sorted({r["profile"] for r in baseline})},
            "byFinalEquipment":by_equipment(baseline),"experiments":versions}
    OUT.mkdir(exist_ok=True)
    (OUT/'summary.json').write_text(json.dumps(answer,ensure_ascii=False,indent=2)+'\n')
    for name in ("baseline4","contact-gap","approach-space"):
        path=root/(name+'.ndjson')
        console=OUT/(("baseline" if name=="baseline4" else name)+'.ndjson.gz')
        # Sort by declared pairing key so worker completion order cannot affect the saved file.
        payload=''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n'
                        for r in sorted(read(path),key=lambda row:(row['seed'],row['profile'])))
        console.write_bytes(gzip.compress(payload.encode('utf-8'),mtime=0))


if __name__=='__main__':
    evidence(Path(sys.argv[1]))
