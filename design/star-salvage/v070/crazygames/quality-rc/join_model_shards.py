"""Merge one hosted model cohort by its registered case identities and compiler hashes."""

from pathlib import Path
import json
import sys


def load(file):
    return json.loads(file.read_text())


def join(directory, plan_file, target):
    planned = load(plan_file)
    fields = {key for job in planned for key in job}
    identity = lambda case: json.dumps({k: case[k] for k in fields if k in case}, sort_keys=True)
    expected = {identity(job) for job in planned}
    cases, outputs = {}, {}
    basis = None
    for shard in sorted(directory.glob('rc-model-*')):
        part = load(shard / (plan_file.stem+'.manifest.json'))
        source = {k:v for k,v in part.items() if k not in ('jobs','outputs')}
        assert source == basis or basis is None
        basis = source
        for name,digest in part['outputs'].items():
            assert name not in outputs or outputs[name] == digest
            outputs[name] = digest
        shard_jobs = {identity(job) for job in part['jobs']}
        with (shard/(plan_file.stem+'.ndjson')).open() as stream:
            items = {identity(case):case for line in stream if (case:=json.loads(line))}
        assert shard_jobs == items.keys() and not cases.keys() & items.keys()
        cases.update(items)
    assert cases.keys() == expected and len(cases) == len(planned), (len(cases),len(planned))
    with target.with_suffix('.manifest.json').open('x') as stream:
        json.dump(dict(basis,jobs=planned,outputs=outputs,execution='GitHub Actions Ubuntu 24.04, Node 26.8.2'),
                  stream,indent=2)
        stream.write('\n')
    with target.with_suffix('.ndjson').open('x') as stream:
        for job in planned:
            stream.write(json.dumps(cases[identity(job)],separators=(',',':'))+'\n')
    print(len(cases),target)


if __name__=='__main__':
    join(*(Path(argv) for argv in sys.argv[1:]))
