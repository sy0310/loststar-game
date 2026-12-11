"""Freeze the three playable packages and verify inherited asset bytes."""

from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import json
import subprocess
import sys

HEAD = Path(__file__).resolve().parent
DEST = HEAD / 'packages'
LAYOUT = {'frozen-cinematic': 'lostship-v070-rc1.zip', 'frozen-hangar': 'lostship-v070-rc1-hangar.zip',
          'backup': 'lostship-v070-rc1-backup-eg2.zip'}


def digest(data):
    return sha256(data).hexdigest()


def pack(branch, output):
    if not output.is_file():
        pending=output.with_suffix('.building')
        with ZipFile(pending,'x',ZIP_DEFLATED,compresslevel=9) as archive:
            for file in sorted(p for p in branch.rglob('*') if p.is_file()):
                header=ZipInfo(file.relative_to(branch).as_posix(),(2026,12,3,0,0,0))
                header.create_system=3
                header.external_attr=0o100644 << 16
                archive.writestr(header,file.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)
        pending.rename(output)
    return inspect(output, branch)


def inspect(output, branch=None):
    with ZipFile(output) as archive:
        report=json.loads(archive.read('round5-manifest.json'))
    if branch:
        assert (branch/'round5-manifest.json').read_bytes() == json.dumps(report, indent=2).encode() + b'\n'
    assert not report['dirty']
    subprocess.run(['git', 'merge-base', '--is-ancestor', report['commit'], 'HEAD'], cwd=HEAD, check=True)
    rule_source = 'prototypes/salvage-survivor-demo/international/crazygames-rc.cjs'
    pinned_rules = subprocess.check_output(['git', 'show', f"{report['commit']}:{rule_source}"], cwd=HEAD)
    assert digest(pinned_rules) == report['ruleSource']
    parent=HEAD.parent/'quality-round5/packages'/('lostship-v070-round5-candidate-'+report['home']+'.zip')
    assert digest(parent.read_bytes())==report['parentSha256']
    with ZipFile(output) as archive, ZipFile(parent) as old:
        assert archive.testzip() is None
        assert sorted(archive.namelist())==sorted(x for x in old.namelist() if not x.endswith('/'))
        assert b'const QA = false;' in archive.read('src/game.js')
        for name in archive.namelist():
            content=archive.read(name)
            if branch:
                assert content == (branch/name).read_bytes()
            if name in report['files']:
                assert digest(content) == report['files'][name], name
            if name not in ('index.html','src/game.js','src/round5.css','round5-manifest.json'):
                assert content==old.read(name),name
        uncompressed=sum(x.file_size for x in archive.infolist())
        assert len(archive.namelist()) <= 1500 and uncompressed<=20_000_000
    return dict(file=output.name,sha256=digest(output.read_bytes()),bytes=output.stat().st_size,
                fileCount=len(archive.namelist()),uncompressedBytes=uncompressed,build=report)


def main(argument):
    verify = argument == '--verify'
    DEST.mkdir(exist_ok=True)
    items = [inspect(DEST/name) if verify else pack(Path(argument)/folder, DEST/name)
             for folder, name in LAYOUT.items()]
    for name in ('src/game.js', 'src/persistence.js', 'src/balance.js', 'src/art-catalog.js'):
        assert items[0]['build']['files'][name] == items[1]['build']['files'][name], name
    assert [(x['build']['home'], x['build']['growth']) for x in items] == [
        ('cinematic', 'EG2R'), ('hangar', 'EG2R'), ('cinematic', 'EG2')]
    checksums = ''.join(f"{entry['sha256']}  {entry['file']}\n" for entry in items)
    if verify:
        assert items == json.loads((DEST/'index.json').read_text())
        assert checksums == (DEST/'SHA256SUMS').read_text()
    else:
        (DEST/'index.json').write_text(json.dumps(items, indent=2)+'\n')
        (DEST/'SHA256SUMS').write_text(checksums)
    for entry in items:
        print(entry['file'], entry['sha256'], entry['fileCount'], entry['uncompressedBytes'])


if __name__ == '__main__':
    main(sys.argv[1])
