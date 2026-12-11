"""Analyze paired run-level outputs and keep missing events and failures in the denominator."""
from collections import Counter
from pathlib import Path
from statistics import median
import argparse
import gzip
import json
import math

ROOT=Path(__file__).parent
OUT=ROOT/"evidence"
ROUTES=("thunderhive","blastwheel","ionbastion","eventhorizon")
PROFILES=("novice","casual","veteran","strategy","preference","random","mismatched")
ARMS=("base","c1","c2","c3","c4","c5")


def read(file):
    rows=[json.loads(line) for line in file.read_text().splitlines()]
    assert len({key(row) for row in rows})==len(rows),file
    return sorted(rows,key=key)


def key(row):
    return row["seed"],row["profile"]


def med(values):
    clean=[v for v in values if v is not None]
    return round(median(clean),3) if clean else None


def dump(name,data):
    (OUT/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")


def archive(name,rows):
    payload="".join(json.dumps(row,ensure_ascii=False,separators=(",",":"))+"\n" for row in sorted(rows,key=key))
    (OUT/name).write_bytes(gzip.compress(payload.encode(),compresslevel=9,mtime=0))


def total(rows):
    return {"n":len(rows),
      "reach":{str(t):sum(r["end"]>=t-.002 for r in rows) for t in (30,60,180,300,600,900)},
      "death":sum(r["death"] for r in rows),"endless":sum(r["phase"]=="endless" for r in rows),
      "rightCensored":sum(r["rightCensored"] for r in rows),
      "firstCard":med(r["firstUpgrade"] for r in rows),
      "firstEvolution":med(r["firstEvolution"] for r in rows),
      "anyEvolution":sum(r["firstEvolution"] is not None for r in rows),
      "firstFusion":med(r["firstFusion"] for r in rows),
      "anyFusion":sum(r["firstFusion"] is not None for r in rows),
      "stageCoverage":{f:{"firstOrSecondEvolved":sum(any(t is not None for t in r["progress"][f]["evolved"]) for r in rows),
        "bothEvolved":sum(f in r["readiness"] or r["progress"][f]["bothEvolved"] is not None for r in rows),
        "offered":sum(r["progress"][f]["firstOffer"] is not None for r in rows),
        "taken":sum(r["progress"][f]["fused"] is not None for r in rows),
        "medianIfTaken":med(r["progress"][f]["fused"] for r in rows)} for f in ROUTES}}


def count_mask(mask):
    return bin(mask).count("1")


def ratio(x,y):
    return round(x/y,4) if y else None


def death_stats(rows):
    dead=[r for r in rows if r["death"]]
    hits=[r for r in dead if r["firstHit"] is not None]
    cuts={}
    for seconds in (30,10,5):
        windows=[r["phaseWindows"][str(seconds)] for r in dead]
        states=[v["at"] for v in windows]
        touching=[bit for r in dead for bit in r["deathTimeline"] if bit["time"]>=r["end"]-seconds]
        closes=[]
        facing=[]
        for at in touching:
            clear=at["spacing"]["clear"]
            if at["bearing"] is not None:
                angle=at["bearing"] % (math.pi*2)
                direction=math.floor(angle/(math.pi/4))
                facing.append(not (clear & (1<<direction)))
            closes.append(count_mask(clear)<=2)
        cuts[str(seconds)]={"hullLossMedian":med(v["loss"] for v in windows),
          "hullAtStartMedian":med(v["hp"] for v in states),
          "damagePerSecondMedian":med(v["damage"]/seconds for v in windows),
          "killsPerSecondMedian":med(v["kills"]/seconds for v in windows),
          "experiencePerSecondMedian":med(v["xp"]/seconds for v in windows),
          "actualRepairMedian":med(v["repairs"] for v in windows),
          "shieldBlocks":sum(e[2]=="shield" for v in windows for e in v["hits"]),
          "armorAtStartMedian":med(v["passive"].get("armor",0) for v in states),
          "shieldAtStartMedian":med(v["active"].get("shield",0) for v in states),
          "shieldCooldownAtStartMedian":med(v["shieldCooldown"] for v in states),
          "bodiesWithin94Median":med(v["spacing"]["inside94"] for v in states),
          "occupiedCompassSectorsMedian":med(count_mask(v["spacing"]["bearings"]) for v in states),
          "staticClearSectorsMedian":med(count_mask(v["spacing"]["clear"]) for v in states),
          "fractionSamplesWithAtMost2Clear":ratio(sum(closes),len(closes)),
          "fractionMovingSamplesTowardStaticObstruction":ratio(sum(facing),len(facing)),
          "speedAtStartMedian":med(v["realizedSpeed"] for v in states),
          "xpOnFloorAtStartMedian":med(v["pickups"]["xp"][1] for v in states),
          "nearbyXpDropsMedian":med(v["pickups"]["xp"][2] for v in states),
          "healDropsWithin125Median":med(v["pickups"]["heal"][2] for v in states)}
    return {"deaths":len(dead),"cause":dict(Counter(r["cause"] for r in dead)),
      "firstHullHitMedian":med(r["firstHit"] for r in hits),
      "final2HitIntervalMedian":med(r["hitIntervals"][-1] for r in dead if r["hitIntervals"]),
      "lastTwoWithin2Seconds":sum(r["hitIntervals"][-1]<=2 for r in dead if r["hitIntervals"]),
      "windows":cuts}


def pair(base,arm):
    b={key(r):r for r in base}
    a={key(r):r for r in arm}
    assert b.keys()==a.keys()
    thresholds=(180,300,600,900)
    deltas={str(t):{"gain":sum(b[k]["end"]<t-.002 and a[k]["end"]>=t-.002 for k in b),
                     "loss":sum(b[k]["end"]>=t-.002 and a[k]["end"]<t-.002 for k in b)}
                      for t in thresholds}
    clocks=[]
    for k in b:
        old,new=b[k],a[k]
        clocks.append({"seed":k[0],"profile":k[1],"baselineSeconds":old["end"],"variantSeconds":new["end"],
                       "baselineCause":old["cause"],"variantCause":new["cause"],
                       "baselineEvo":old["firstEvolution"],"variantEvo":new["firstEvolution"],
                       "baselineFusion":old["firstFusion"],"variantFusion":new["firstFusion"]})
    return {"baseline":total(base),"variant":total(arm),"directional":deltas,
      "pairedMedianSeconds":med(a[k]["end"]-b[k]["end"] for k in b),
      "perProfile":{p:{"base":total([r for r in base if r["profile"]==p]),"variant":total([r for r in arm if r["profile"]==p])} for p in PROFILES},
      "pairs":clocks}


def growth(rows):
    series={}
    for second in (30,60,180,300,600,900):
        snapshots=[r["progressAt"][str(second)] for r in rows if str(second) in r["progressAt"]]
        series[str(second)]={"n":len(snapshots),"levelMedian":med(r["level"] for r in snapshots),
          "killsMedian":med(r["kills"] for r in snapshots),
          "hullPercentMedian":med(100*r["hp"]/r["maxHp"] for r in snapshots),
          "xpCollectedMedian":med(r["collectedXp"] for r in snapshots),
          "creditsMedian":med(r["credits"] for r in snapshots),
          "evolved":sum(bool(r["evolved"]) for r in snapshots),
          "fused":sum(bool(r["fused"]) for r in snapshots)}
        earlier={60:30,180:60,300:180,600:300,900:600}.get(second)
        if earlier:
            paired=[r["progressAt"] for r in rows if str(earlier) in r["progressAt"] and str(second) in r["progressAt"]]
            series[str(second)]["previousIntervalDamagePerSecondMedian"]=med(
              (b[str(second)]["damage"]-b[str(earlier)]["damage"])/(second-earlier) for b in paired)
    return {"milestones":series,
      "firstEvolutionBy15m":sum(r["firstEvolution"] is not None and r["firstEvolution"]<=900 for r in rows),
      "firstFusionBy15m":sum(r["firstFusion"] is not None and r["firstFusion"]<=900 for r in rows)}


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("data",type=Path)
    cli.add_argument("stage",choices=("archive","panel","holdout","neutral"),nargs="+")
    args=cli.parse_args()
    if "archive" in args.stage:
        rows=read(args.data/"archive.ndjson")
        assert len(rows)==84
        old=list(map(json.loads,gzip.open(ROOT.parent/"quality-rc35-playability/evidence/baseline.ndjson.gz","rt")))
        archived={key(r):r for r in old}
        for r in rows:
            original=archived[key(r)]
            for field in ("end","cause","damage","decisions","events","progress"):
                assert r[field]==original[field],(key(r),field)
        archive("archive-death-timelines.ndjson.gz",rows)
        dump("archive.json",{"samePriorRuns":len(rows),"all":total(rows),"growth":growth(rows),
             "profiles":{p:{"progress":total(group),"death":death_stats(group),"growth":growth(group)}
             for p in PROFILES for group in [[r for r in rows if r["profile"]==p]]},
             "causes":death_stats(rows)})
    if "neutral" in args.stage:
        rows=read(args.data/"neutral-c2.ndjson")
        assert len(rows)==len({key(r) for r in rows})==28
        base={key(r):r for r in read(args.data/"archive.ndjson")}
        fields=("end","cause","damage","decisions","events","progress","hitLog","finalBuild")
        for row in rows:
            assert all(row[field]==base[key(row)][field] for field in fields), key(row)
        archive("neutral-c2.ndjson.gz",rows)
        dump("neutral-c2.json",{"matched":len(rows),"fields":fields})
    if "panel" in args.stage:
        base=read(args.data/"panel-base.ndjson")
        assert len(base)==126
        result={"fixedSeedCount":18,"base":total(base),"results":{}}
        for arm in ARMS:
            values=base if arm=="base" else read(args.data/f"panel-{arm}.ndjson")
            archive("panel-"+arm+".ndjson.gz",values)
            if arm!="base":
                result["results"][arm]=pair(base,values)
        dump("panel.json",result)
    if "holdout" in args.stage:
        base=read(args.data/"holdout-base.ndjson")
        assert len(base)==126
        archive("holdout-base.ndjson.gz",base)
        report={}
        for candidate in sorted(args.data.glob("holdout-*.ndjson")):
            arm=candidate.stem.removeprefix("holdout-")
            if arm=="base":continue
            sample=read(candidate)
            archive("holdout-"+arm+".ndjson.gz",sample)
            report[arm]=pair(base,sample)
        dump("holdout.json",report)


if __name__=="__main__":
    main()
