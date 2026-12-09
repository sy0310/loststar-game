"""Recompute the three-package acceptance tables from the frozen observations."""
import argparse
from collections import Counter
import importlib.util
import json
from pathlib import Path

ROOT=Path(__file__).parent
SOURCE=ROOT.parent/"quality-rc353-power-steps"
spec=importlib.util.spec_from_file_location("steps",SOURCE/"report.py")
steps=importlib.util.module_from_spec(spec)
spec.loader.exec_module(steps)
steps.OUT=ROOT/"evidence"
BANDS=json.loads((SOURCE/"design.json").read_text())["bands"]
ARMS=("b","c","plus")
STAGES=("rank3","evo","secondEvo","fusion")


def rows(root,name,count,archive=True):
    if archive:
        return steps.read(root,name,count)
    data=sorted((json.loads(line) for line in (root/f"{name}.ndjson").read_text().splitlines()),key=steps.key)
    assert len(data)==len({steps.key(r) for r in data})==count
    return data


def early(rows):
    metrics={}
    for t in (30,60,120,180):
        tkey=str(t)
        reached=[(r,v) for r in rows if (v:=steps.sample(r,t)) is not None]
        stats=[v for r,v in reached]
        before=[r for r in rows if r["end"]<t-.002]
        clocks=[r["hits"] for r,v in reached]
        clusters=[sum(0.8<=b-a<=1.1 and b<=t for a,b in zip(h,h[1:])) for h in clocks]
        metrics[tkey]={"n":len(stats),"deaths":dict(sorted(Counter(r["cause"] for r in before if r["cause"]).items())),
            "hullMedianPercent":steps.med(v[4]*100/v[5] for v in stats),
            "hullLostMedian":steps.med(v[6] for v in stats),"actualRepairMedian":steps.med(v[7] for v in stats),
            "hostileNearbyMedian":steps.med(v[3] for v in stats),"killsMedian":steps.med(v[1] for v in stats),
            "outputMedian":steps.med(v[8] for v in stats),"shotsMedian":steps.med(v[9] for v in stats),
            "levelMedian":steps.med(v[10] for v in stats),"hitClustersMedian":steps.med(clusters)}
    metrics["legalPicksBefore180"]={
        item:{"offered":sum(any(o[0]==item for o in d["options"]) for r in rows for d in r["decisions"] if d["time"]<180),
              "chosen":sum(d["pick"]==item for r in rows for d in r["decisions"] if d["time"]<180)}
        for item in ("repair","shield","armor","repairpod")}
    return metrics


def overlap(start,stop,band):
    return max(0,min(stop,band[1])-max(start,band[0]))


def alignment(rows,stage):
    times=[(r,x) for r in rows if (x:=steps.event(r,stage)) is not None and x<900]
    return {"events":len(times),"duringFixedRelease":sum(any(band[2] and band[0]<=t<band[1] for band in BANDS)
            for r,t in times),
        "timeMedian":steps.med(t for r,t in times),"widths":{
            str(w):{"completeBeforeAndAfter":sum(steps.span(r,t-w,t) is not None and steps.span(r,t,t+w) is not None
                    for r,t in times if t+w<=900),
                "observedReleaseSecondsMedian":steps.med(sum(overlap(t,t+w,band) for band in BANDS if band[2])
                    for r,t in times if t+w<=900 and steps.span(r,t,t+w) is not None),
                "observedRisingSecondsMedian":steps.med(sum(overlap(t,t+w,band) for band in BANDS if not band[2])
                    for r,t in times if t+w<=900 and steps.span(r,t,t+w) is not None)}
            for w in (20,40,60)}}


def delta(base,arm):
    b={steps.key(r):r for r in base}
    a={steps.key(r):r for r in arm}
    assert b.keys()==a.keys()
    out={}
    for t in (30,60,120,180,300,600):
        same=[(l,r) for k in b if (l:=steps.sample(b[k],t)) is not None and (r:=steps.sample(a[k],t)) is not None]
        out[str(t)]={"common":len(same),"killsMedianDelta":steps.med(r[1]-l[1] for l,r in same),
            "hullMedianPercentagePointDelta":steps.med(100*(r[4]/r[5]-l[4]/l[5]) for l,r in same),
            "damageTakenMedianDelta":steps.med(r[6]-l[6] for l,r in same)}
    return out


def panel(root,name,n):
    sets={arm:rows(root,f"{name}-{arm}",n,archive=name!="screen" or arm=="plus") for arm in ARMS}
    base=sets["b"]
    result={}
    for arm,data in sets.items():
        segment=lambda p:[r for r in data if r["profile"]==p]
        report={"all":steps.summary(data),
            "pairedAgainstB":steps.pair(base,data),"matchedSurvivors":delta(base,data),
            "profiles":{p:steps.summary(segment(p)) for p in steps.PROFILES},
            "earlyByProfile":{p:early(segment(p)) for p in steps.PROFILES},
            "routesBy15m":{route:sum((t:=r["progress"][route]["fused"]) is not None and t<=900 for r in data)
                           for route in steps.ROUTES},
            "windows":{stage:{str(w):steps.window_summary(data,stage,w) for w in (20,40,60)} for stage in STAGES},
            "openingRank2":{str(w):steps.window_summary(data,"starterTier",w) for w in (3,6,12)},
            "windowsOrdinary":{p:{stage:{str(w):steps.window_summary(segment(p),stage,w)
                for w in (20,40,60)} for stage in STAGES} for p in ("novice","casual","adaptive")},
            "scheduleAlignment":{stage:alignment(data,stage) for stage in STAGES},
            "fixedWaveRebound":{p:steps.release_summary(segment(p)) for p in ("novice","casual","adaptive","strategy")}}
        result[arm]=report
    steps.write(name,{"traceFields":steps.TRACE,"results":result})


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source",type=Path)
    cli.add_argument("stage",choices=("screen","fresh","advice","parent"),nargs="+")
    args=cli.parse_args()
    if "screen" in args.stage:panel(args.source,"screen",72)
    if "fresh" in args.stage:panel(args.source,"fresh",64)
    if "advice" in args.stage:
        native=rows(args.source,"advice-native",16)
        guided=rows(args.source,"advice-followed",16)
        groups={}
        for p in ("novice","casual"):
            a=[r for r in native if r["profile"]==p]
            b=[r for r in guided if r["profile"]==p]
            groups[p]={"native":steps.summary(a),"followed":steps.summary(b),"pair":steps.pair(a,b),"delta":delta(a,b),
                       "changedChoiceRuns":sum(r["decisions"]!=s["decisions"] for r,s in zip(a,b))}
        steps.write("advice",groups)
    if "parent" in args.stage:
        base=rows(args.source,"parent-b",8)
        resumed=rows(args.source,"parent-plus",8)
        for one,other in zip(base,resumed):
            assert one==other,(steps.key(one),[k for k in one if one[k]!=other[k]])
        steps.write("parent",{"exactPairs":8,"cap":220,"meaning":"Existing B rules replay identically in B+."})


if __name__=="__main__":
    main()
