"""Freeze and verify the T1 candidate without changing either RC1 control archive."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import json
import subprocess
import sys

HERE=Path(__file__).resolve().parent
OUT=HERE/'packages'
HOME={'cinematic':('lostship-v070-rc1.zip','lostship-v070-rc2.zip'),
      'hangar':('lostship-v070-rc1-hangar.zip','lostship-v070-rc2-hangar.zip')}
EDITABLE={'index.html','src/game.js','src/persistence.js','round5-manifest.json'}


def digest(content):
    return sha256(content).hexdigest()


def pack(directory,target):
    if target.exists():
        raise FileExistsError(target)
    pending=target.with_suffix('.pending')
    with ZipFile(pending,'x',ZIP_DEFLATED,compresslevel=9) as result:
        for file in sorted(path for path in directory.rglob('*') if path.is_file()):
            info=ZipInfo(file.relative_to(directory).as_posix(),(2026,12,4,0,0,0))
            info.create_system=3
            info.external_attr=0o100644 << 16
            result.writestr(info,file.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)
    pending.rename(target)


def inspect(home,old_name,filename):
    original=HERE.parent/'quality-rc/packages'/old_name
    path=OUT/filename
    with ZipFile(original) as baseline,ZipFile(path) as candidate:
        assert candidate.testzip() is None
        assert sorted(candidate.namelist())==sorted(baseline.namelist())
        manifest=json.loads(candidate.read('round5-manifest.json'))
        assert manifest['home']==home and manifest['version']=='0.7.0-rc2' and manifest['contact']=='T1'
        assert manifest['growth']=='EG2R' and not manifest['dirty'] and manifest['parentSha256']==digest(original.read_bytes())
        subprocess.run(['git','merge-base','--is-ancestor',manifest['commit'],'HEAD'],cwd=HERE,check=True)
        before=b'const QA = false;'
        text=candidate.read('src/game.js')
        assert before in text and b'rc2-pilot' not in text and b'rc2Contacts' not in text
        for name in candidate.namelist():
            contents=candidate.read(name)
            if name not in EDITABLE:
                assert contents==baseline.read(name),name
            if name in manifest['files']:
                assert manifest['files'][name]==digest(contents),name
        sizes=candidate.infolist()
        assert len(sizes)<=1500 and sum(x.file_size for x in sizes)<=50_000_000
    return dict(file=filename,sha256=digest(path.read_bytes()),bytes=path.stat().st_size,files=len(sizes),
                uncompressedBytes=sum(i.file_size for i in sizes),build=manifest)


def main(argument):
    OUT.mkdir(exist_ok=True)
    verify=argument=='--verify'
    if not verify:
        for home,(_,filename) in HOME.items():
            pack(Path(argument)/home,OUT/filename)
    data=[inspect(home,old,new) for home,(old,new) in HOME.items()]
    assert data[0]['build']['files']['src/game.js']==data[1]['build']['files']['src/game.js']
    checks=''.join(f"{x['sha256']}  {x['file']}\n" for x in data)
    if verify:
        assert data==json.loads((OUT/'index.json').read_text())
        assert checks==(OUT/'SHA256SUMS').read_text()
    else:
        (OUT/'index.json').write_text(json.dumps(data,indent=2)+'\n')
        (OUT/'SHA256SUMS').write_text(checks)
    print(checks,end='')


if __name__=='__main__':
    main(sys.argv[1])
