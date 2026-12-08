"""Collect independent gameplay and visual evidence with stable indices and reproducible counts."""
import gzip
import json
from pathlib import Path
import shutil
from statistics import mean
import sys

ROOT=Path(__file__).parent
OUT=ROOT/"review/tests"
MEDIA=ROOT/"review/media"
FIXTURES={"candidate":["gold","orbit","boss"],
          "crystal":["blastPreview","prism","crown","singularity"],
          "groups":["starterA","starterB"],"groups-final":["evolvedA","evolvedB","mixedBuild"]}


def read(path):
    return json.loads(path.read_text())


def write(name,value):
    (OUT/(name+".json")).write_text(json.dumps(value,ensure_ascii=False,indent=2)+"\n")


def parity(work):
    report=[]
    archive=OUT/"traces"
    archive.mkdir(exist_ok=True)
    parent=read(work/"parent-check/mixed-check-chrome.json")
    for folder,scenes in FIXTURES.items():
        for scene in scenes:
            reference=work/"parent-check"/(scene+"-check-trace.json")
            candidate=work/folder/(scene+"-film-trace.json")
            # Each file includes all ticks and both gameplay and decoration RNG snapshots.
            baseline=read(reference)
            sample=read(candidate)
            assert sample==baseline and len(sample["frames"])==264,scene
            assert baseline["frames"][0]["visualSeed"] is not None
            assert baseline["frames"][0]["seed"] is not None
            (archive/(scene+".json.gz")).write_bytes(gzip.compress(candidate.read_bytes(),compresslevel=9,mtime=0))
            data=parent["groups"][scene]
            report.append({"scene":scene,"seed":data["seed"],"legalReceipts":data["receipts"],
                           "loadout":data["load"],"sixSlots":data["rules"]["activeCap"],
                           "sixSupports":data["rules"]["passiveCap"],"illegalFourth":data["limit"],
                           "framesPerViewport":264,"identicalParentAndCandidate":True,"viewports":[[1280,720],[821,462]],
                           "summary":data["summary"],"commonTrace":"traces/"+scene+".json.gz"})
    write("parity",{"fixtureCount":len(report),"tickComparisons":len(report)*264*2,"scenarios":report})


def growth(work):
    paths=["fresh-thunderhive","fresh-blastwheel","fresh-blastwheel-extra","fresh-eventhorizon",
           "bastion-fresh","fresh-ionbastion-extra"]
    routes={}
    ordinary=OUT/"ordinary"
    ordinary.mkdir(exist_ok=True)
    for name in paths:
        file=work/(name+".json")
        shutil.copyfile(file,ordinary/file.name)
        source=read(file)
        route=source["route"]
        for row in source["runs"]:
            final=row["final"]
            state=final["state"]
            targets=[item for item in final["milestones"] if item["kind"] in ("evo","fusion")]
            changes=[{"time":d["time"],"chosen":d["chosen"],"reward":d["reward"],
                      "from":d["active"].get("shield",0),"to":d["after"]["active"].get("shield",0)}
                     for d in final["decisions"] if d.get("after") and
                     d["after"]["active"].get("shield",0)!=d["active"].get("shield",0)]
            routes.setdefault(route,[]).append({
                "seed":row["seed"],"endTime":state["time"],"endReason":final.get("receipt"),
                "rightCensored":row["status"]=="limit","mode":state["phase"],"endless":state["endless"],
                "finalActive":state["active"],"finalFusions":state["fused"],"events":targets,"shieldRanks":changes,
                "raw":"ordinary/"+file.name,
            })
    write("growth",{"method":"Fresh stores and real card clicks under route-aware keyboard input; accelerated native update only.",
      "routes":routes,
      "rankReconstruction":read(work/"shield/shieldGrowth-growth-chrome.json"),
      "endlessTuneQA":read(work/"tune/boss-tune-chrome.json")["groups"]["boss"]["summary"]})


def performance(work):
    data={}
    for key in ["parent","new","aba"]:
        report=read(work/f"perf-{key}/boss-perf-chrome.json")
        for row in report["groups"]["boss"]:
            samples=row["samples"]
            durations=[s[0] for s in samples]
            row["avgFrameMs"]=mean(durations)
            row["fps"]=1000/row["avgFrameMs"]
            row["summaryTails"]={str(n):sum(d>n for d in durations) for n in (50,100,250)}
            row["peakEntities"]=max(s[2] for s in samples)
            row["maxFrameMs"]=max(durations)
        data[key]=report
    write("performance",{"method":"Sequential parent/candidate/parent, fixed initial Boss fixture, native rAF timings, 5.5-second window after 0.9s warmup.",**data})


if __name__=="__main__":
    work=Path(sys.argv[1])
    sections=sys.argv[2:] or ["parity","growth","performance"]
    for section in sections:
        {"parity":parity,"growth":growth,"performance":performance}[section](work)
