"""Lock fresh paired seed IDs after the known screen selects a package."""
from hashlib import sha256
from pathlib import Path
import gzip
import json
import sys

HERE=Path(__file__).resolve().parent


def history():
    result=set()
    for directory in HERE.parent.glob('quality-*'):
        for file in directory.glob('evidence/*.manifest.json'):
            result.update(r['seed'] for r in json.loads(file.read_text()).get('jobs',[])
                          if isinstance(r,dict) and 'seed' in r)
        for file in directory.glob('experiments/*.json'):
            rows=json.loads(file.read_text())
            if isinstance(rows,list):
                result.update(r['seed'] for r in rows if isinstance(r,dict) and 'seed' in r)
    archive=HERE.parent/'quality-round5/evidence/g4-endless.ndjson.gz'
    with gzip.open(archive,'rt') as stream:
        result.update(json.loads(line)['seed'] for line in stream)
    return result


def main(root,selected):
    known=history()
    seeds=[int.from_bytes(sha256(f'lostship/rc2/holdout/2026-12-04/{i}'.encode()).digest()[:4],'big')
           for i in range(30)]
    assert len(set(seeds))==30 and set(seeds).isdisjoint(known)
    seed_template=json.loads((HERE/'experiments/screen.json').read_text())[0]
    colors=('thunderhive','blastwheel','eventhorizon','ionbastion')
    jobs=[]
    for index,seed in enumerate(seeds):
        pilot='V1' if index%5<3 else 'V2'
        choices=[('V1',[]),('V2',[])] if selected=='RC1' else [(pilot,[]),(pilot,selected.split('+'))]
        jobs.extend(dict(seed_template,seed=seed,route=route,pilot=pilot,arms=arms,cap=3600)
                    for route in colors for pilot,arms in choices)
    (root/'holdout-plan.json').write_text(json.dumps(jobs,indent=2)+'\n')
    (root/'holdout-seed-audit.json').write_text(json.dumps(dict(selected=selected,knownUnique=len(known),
        newSeeds=seeds,seedDisjoint=True,cases=len(jobs),
        controlDesign='V1 and V2 on every seed' if selected=='RC1' else
                      '18 V1 seeds, 12 V2 seeds, static assignment, same pilot per pair'),indent=2)+'\n')


if __name__=='__main__':
    main(Path(sys.argv[1]),sys.argv[2])
