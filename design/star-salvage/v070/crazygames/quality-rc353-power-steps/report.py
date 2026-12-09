"""Summarize paired combat traces without treating censored or dead runs as growth successes."""
import argparse
from pathlib import Path
from collections import Counter
from statistics import median
import gzip
import json

OUT=Path(__file__).parent / "evidence"
ARMS=("base","a","b","c")
PROFILES=("novice","casual","veteran","strategy","preference","random","mismatched","adaptive")
ROUTES=("thunderhive","blastwheel","eventhorizon","ionbastion")
MARKS=(30,60,180,300,420,600,900)
WIDTHS=(20,40,60)
TRACE=("time","kills","enemies","near150","hp","maxHP","damageTaken","repaired",
       "damageDealt","friendlyShots","level","spawned","blocks","hostileShots","liveBosses","xp","bossDamage")


def med(values):
    values=[v for v in values if v is not None]
    return round(median(values),3) if values else None


def key(row):
    return row["seed"],row["profile"],row.get("route","")


def read(root,name,n):
    rows=sorted((json.loads(line) for line in (root / f"{name}.ndjson").read_text().splitlines()),key=key)
    assert len(rows)==len({key(r) for r in rows})==n,(name,len(rows),n)
    body="".join(json.dumps(r,ensure_ascii=False,separators=(",",":"))+"\n" for r in rows)
    (OUT / f"{name}.ndjson.gz").write_bytes(gzip.compress(body.encode(),compresslevel=9,mtime=0))
    return rows


def write(name,data):
    (OUT / f"{name}.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")


def sample(row,stamp):
    if not 0<=stamp<=row["end"]+.002:return None
    return min(row["measurement"],key=lambda s:abs(s[0]-stamp))


def span(row,left,right):
    start,end=sample(row,left),sample(row,right)
    if start is None or end is None or end[0]<=start[0]:return None
    seconds=end[0]-start[0]
    inside=[s for s in row["measurement"] if start[0]<=s[0]<=end[0]]
    dif=lambda i:end[i]-start[i]
    return {"dps":dif(8)/seconds,"killsPerMinute":dif(1)*60/seconds,
      "shotsPerMinute":dif(9)*60/seconds,"damageTakenPerMinute":dif(6)*60/seconds,
      "repairPerMinute":dif(7)*60/seconds,"spawnsPerMinute":dif(11)*60/seconds,
      "near150":sum(s[3] for s in inside)/len(inside),"backlog":sum(s[2] for s in inside)/len(inside)}


def event(row,stage):
    breaks=row["breakpoints"]
    if stage=="secondEvo":
        values=[x["time"] for x in breaks if x["stage"]=="evo"]
        return values[1] if len(values)>1 else None
    if stage=="starterTier":
        return next((x["time"] for x in breaks if x["stage"]=="rank2" and x["id"]==row["initial"]),None)
    return next((x["time"] for x in breaks if x["stage"]==stage),None)


def window_summary(rows,stage,width):
    events=[x for r in rows if (x:=event(r,stage)) is not None]
    gaps=[]
    labels=("dps","killsPerMinute","shotsPerMinute","damageTakenPerMinute","repairPerMinute",
            "spawnsPerMinute","near150","backlog")
    for row in rows:
        change=event(row,stage)
        if change is None:continue
        before=span(row,change-width,change)
        after=span(row,change,change+width)
        if before is None or after is None:continue
        next_span=span(row,change+width,change+2*width)
        gaps.append((before,after,next_span))
    return {"obtained":len(events),"comparable":len(gaps),
      "before":{l:med(a[l] for a,b,c in gaps) for l in labels},
      "after":{l:med(b[l] for a,b,c in gaps) for l in labels},
      "pairedDelta":{l:med(b[l]-a[l] for a,b,c in gaps) for l in labels},
      "reboundComparable":sum(c is not None for a,b,c in gaps),
      "reboundDelta":{l:med(c[l]-b[l] for a,b,c in gaps if c is not None) for l in labels}}


def release_summary(rows):
    bands=json.loads((Path(__file__).parent/"design.json").read_text())["bands"]
    grouped={}
    for left,right,release,_,_ in bands:
        windows=[v for row in rows if (v:=span(row,left,right)) is not None]
        grouped[f"{left}–{right}"]={"release":release,"n":len(windows),
            "stats":{k:med(v[k] for v in windows) for k in windows[0]} if windows else {}}
        if release:
            paired=[]
            for row in rows:
                later=span(row,right,right+20)
                last=span(row,right-20,right)
                if later is not None and last is not None:paired.append((last,later))
            grouped[f"{left}–{right}"]["rebound20"]={"n":len(paired),
                "pairedDelta":{k:med(b[k]-a[k] for a,b in paired) for k in
                              ("spawnsPerMinute","near150","backlog","damageTakenPerMinute")}}
    return grouped


def summary(rows):
    stages=("starterTier","rank3","rank5","combo","evo","secondEvo","fusion","r5Growth")
    events={stage:[event(r,stage) for r in rows] for stage in stages}
    reached={}
    for t in MARKS:
        values=[v for row in rows if (v:=sample(row,t)) is not None]
        reached[str(t)]={"n":len(values),"kills":med(v[1] for v in values),"aliens":med(v[2] for v in values),
          "localAliens":med(v[3] for v in values),"hullPercent":med(v[4]*100/v[5] for v in values),
          "damageTaken":med(v[6] for v in values),"repair":med(v[7] for v in values),"output":med(v[8] for v in values),
          "shots":med(v[9] for v in values),"level":med(v[10] for v in values),
          "growth":{stage:sum(x is not None and x<=t for x in clocks) for stage,clocks in events.items()}}
    intervals=[med(b["time"]-a["time"] for a,b in zip(r["decisions"],r["decisions"][1:]) if b["time"]<=180)
        for r in rows]
    return {"n":len(rows),"completed":sum(r["completed"] for r in rows),"milestones":reached,
      "medianEnd":med(r["end"] for r in rows),"firstCardMedian":med(r["firstUpgrade"] for r in rows),
      "earlyCardIntervalMedian":med(intervals),"repairedPerRunMedian":med(sum(r["sources"].values()) for r in rows),
      "bossKillsMedian":med(r["bossKills"] for r in rows),"damageToBossMedian":med(sum(r["bossDamage"].values()) for r in rows),
      "deaths":dict(sorted(Counter(r["cause"] for r in rows if r["cause"]).items())),
      "medianWhenObtained":{field:med(v) for field,v in events.items()}}


def pair(base,arm):
    b={key(r):r for r in base}
    a={key(r):r for r in arm}
    assert b.keys()==a.keys()
    def reached(row,t):
        return row["completed"] if t==900 else row["end"]>=t-.002
    return {str(t):{"gained":[{"seed":b[k]["seed"],"profile":b[k]["profile"]} for k in b
        if reached(a[k],t) and not reached(b[k],t)],
      "lost":[{"seed":b[k]["seed"],"profile":b[k]["profile"]} for k in b if reached(b[k],t) and not reached(a[k],t)]}
      for t in (180,300,600,900)}


def round_main(root,stage,arms,n):
    sample_rows={arm:read(root,f"{stage}-{arm}",n) for arm in arms}
    overall={}
    for arm,rows in sample_rows.items():
        base=sample_rows["base"]
        overall[arm]={"all":summary(rows),
            "profiles":{profile:summary([r for r in rows if r["profile"]==profile]) for profile in PROFILES},
            "pairedAgainstFixed":pair(base,rows),
            "breakthroughWindows":{stage:{str(w):window_summary(rows,stage,w) for w in WIDTHS}
                for stage in ("starterTier","rank3","evo","secondEvo","fusion")},
            "earlyRank2Windows":{str(w):window_summary(rows,"starterTier",w) for w in (3,6,12)},
            "ordinaryWindows":{name:{stage:{str(w):window_summary(
                [r for r in rows if r["profile"]==name],stage,w) for w in WIDTHS}
                for stage in ("rank3","evo","fusion")} for name in ("casual","adaptive")},
            "waves":{profile:release_summary([r for r in rows if r["profile"]==profile])
                for profile in ("casual","adaptive","strategy")}}
    write(stage,{"traceFields":TRACE,"results":overall})


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source",type=Path)
    cli.add_argument("stage",choices=("screen","holdout","routes","legacy","cadence"),nargs="+")
    args=cli.parse_args()
    if "screen" in args.stage:round_main(args.source,"screen",ARMS,72)
    if "holdout" in args.stage:round_main(args.source,"holdout",ARMS,80)
    if "routes" in args.stage:
        data={}
        for arm in ("base","b"):
            rows=read(args.source,f"routes-{arm}",16)
            data[arm]={route:{"summary":summary([r for r in rows if r["route"]==route]),
                "targetFusionTaken":sum(r["progress"][route]["fused"] is not None for r in rows if r["route"]==route),
                "timelines":[{"seed":r["seed"],"target":r["progress"][route],"breakthrough":r["breakpoints"],
                    "endlessRanks":r["upgradeRanks"]} for r in rows if r["route"]==route]} for route in ROUTES}
        write("routes",data)
    if "legacy" in args.stage:
        base=read(args.source,"legacy-base",8)
        old=read(args.source,"legacy-b",8)
        fields=("end","rule","hits","decisions","events","progress","measurement","damage","upgradeRanks")
        for a,b in zip(base,old):
            assert key(a)==key(b)
            for field in fields:
                assert a[field]==b[field],(key(a),field)
        write("legacy",{"paired":len(base),"equal":list(fields)})
    if "cadence" in args.stage:
        reference=read(args.source,"screen-b",72)
        final=read(args.source,"standard-final-b",8)
        earlier={key(r):r for r in reference}
        for row in final:
            assert row==earlier[key(row)],key(row)
        write("final-cadence-standard-regression",{"exactPairs":len(final),"sameFields":list(final[0]),"cap":900.02})


if __name__=="__main__":
    main()
