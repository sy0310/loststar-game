"""Check paired C+ game receipts and archive the raw seeded observations."""
import argparse
import gzip
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parent
KINDS=("parent","standard","easy","hard")


def rows(path):
    if path.suffix==".gz":
        with gzip.open(path,"rt") as source:
            result=[json.loads(line) for line in source]
    else:
        result=[json.loads(line) for line in path.read_text().splitlines()]
    index={(item["seed"],item["profile"]):item for item in result}
    assert len(index)==len(result)==16,(path,len(index),len(result))
    return index


def verify(table):
    parent=table["parent"]
    for arm,group in table.items():
        assert parent.keys()==group.keys(),arm
        for key,row in group.items():
            prefix="r5.3.5-c-plus/" if arm=="parent" else "r6.0-v1-"+arm+"/"
            assert row["rule"].startswith(prefix),(key,row["rule"])
            if arm=="standard":
                expected=parent[key]
                difference=[field for field in row if row[field]!=expected[field]]
                assert difference==["rule"],(key,difference)
    return {
        "standardExactPairs":len(parent),"caps":1040.02,"allowedDifference":"rule (difficulty/revision ranking namespace)",
        "metrics":{arm:{"sample":len(group),"completed":sum(r["completed"] for r in group.values()),
            "reached":{str(t):sum(r["end"]>=t-.002 for r in group.values()) for t in (180,300,600,900,1040)},
            "dead":sum(r["cause"] is not None for r in group.values()),
            "evolutionByStandard":sum(r["firstEvolution"] is not None and r["firstEvolution"]<=900 for r in group.values()),
            "fusionByStandard":sum(r["firstFusion"] is not None and r["firstFusion"]<=900 for r in group.values())}
            for arm,group in table.items()},
        "drivers":sorted({r["profile"] for r in parent.values()}),
    }


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source",type=Path)
    args=parser.parse_args()
    out=ROOT/"evidence"
    sources={"parent":"parent","standard":"standard-verified","easy":"easy-final","hard":"hard-final"}
    table={}
    for arm in KINDS:
        current=out/f"model-{arm}.ndjson.gz"
        table[arm]=rows(args.source/(sources[arm]+".ndjson") if args.source else current)
        if args.source:
            values=(table[arm][key] for key in sorted(table[arm]))
            data="".join(json.dumps(r,separators=(",",":"),ensure_ascii=False)+"\n" for r in values)
            current.write_bytes(gzip.compress(data.encode(),mtime=0))
    report=verify(table)
    result=out/"model-regression.json"
    serialized=json.dumps(report,indent=2)+"\n"
    if args.source:
        result.write_text(serialized)
    else:
        assert result.read_text()==serialized
    print(serialized,end="")


if __name__=="__main__":
    main()
