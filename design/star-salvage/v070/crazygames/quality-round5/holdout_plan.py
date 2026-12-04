"""Materialize predeclared independent matrices after the candidate rules freeze."""
import gzip
import itertools
import json
import sys
from pathlib import Path

out=Path(sys.argv[1])
arm,curve,growth=sys.argv[2:]
routes=("thunderhive","blastwheel","eventhorizon","ionbastion")
moves=("weak","basic","high")
cards=("random","ordinary","firepower","target","mixed")
known=set()
prior=Path(__file__).resolve().parents[1]
for stage in ("quality-round3","quality-round4"):
    for file in (prior/stage/"evidence").glob("*.ndjson.gz"):
        with gzip.open(file,"rt") as lines:
            for line in lines:
                row=json.loads(line)
                if isinstance(row.get("seed"),int):
                    known.add(row["seed"])
for file in out.glob("*-plan.json"):
    known.update(row["seed"] for row in json.loads(file.read_text()))

def seeds(start,count):
    generated=[start+104729*i for i in range(count)]
    assert known.isdisjoint(generated)
    known.update(generated)
    return generated

standard=seeds(0x79e50000,60)
cross=seeds(0x58a20000,60)
opening=seeds(0x3e660000,60)
endless=seeds(0x46c30000,30)
paired=("L6",arm)
jobs={
  "g4-standard":[dict(seed=s,route=r,arm=a,policy="mixed",card="mixed",move="high",cap=900,allowTarget=True)
                 for s,r,a in itertools.product(standard,routes,paired)],
  "g4-cross":[dict(seed=cross[i*4+j],route=routes[(i+j)%4],arm=a,policy="mixed",card=card,move=move,
                   cap=900,allowTarget=card in ("target","mixed","ordinary"))
              for i,(card,move) in enumerate(itertools.product(cards,moves)) for j in range(4) for a in paired],
  "g4-opening":[dict(seed=s,route=None,arm=a,policy=p,cap=300,opening=True,allowTarget=True)
                for s,a,p in itertools.product(opening,paired,("firepower","recipe","mixed"))],
  "g4-endless":[dict(seed=s,route=r,arm=arm,curve=curve,growth=growth,policy="mixed",card="mixed",move="high",
                    cap=3600,allowTarget=True) for s,r in itertools.product(endless,routes)],
}
for stage,data in jobs.items():
    with (out/(stage+"-plan.json")).open("x") as file:
        json.dump(data,file,indent=2)
print({key:len(data) for key,data in jobs.items()})
