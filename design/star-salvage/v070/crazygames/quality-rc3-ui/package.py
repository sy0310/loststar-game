"""Freeze four reproducible ZIPs over the same immutable CrazyGames RC2 archive."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import subprocess
import sys

HERE = Path(__file__).resolve().parent
OUT = HERE / 'packages'
VARIANTS = {'visual-a': 'visual-a', 'visual-b': 'visual-b', 'discovery': 'discovery', 'combined': ''}
BASELINE = HERE.parent / 'quality-rc2/packages/lostship-v070-rc2.zip'
CHANGED = {'index.html', 'src/game.js', 'round5-manifest.json'}
PIN = 'e6fd97fbc69d449acf3b5e498b01e4635e1cb54ea587631f0bae6a307f7c13de'

def digest(data):
    return sha256(data).hexdigest()

def name(variant):
    suffix = VARIANTS[variant]
    return 'lostship-v070-rc3'+('-'+suffix if suffix else '')+'.zip'

def package(directory, target):
    with ZipFile(target, 'x', ZIP_DEFLATED, compresslevel=9) as bundle:
        for file in sorted(directory.rglob('*')):
            if file.is_file():
                entry = ZipInfo(file.relative_to(directory).as_posix(), (2026,12,4,0,0,0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                bundle.writestr(entry, file.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)

def inspect(variant, baseline):
    file = OUT / name(variant)
    with ZipFile(file) as bundle:
        assert bundle.testzip() is None
        names = bundle.namelist()
        assert len(names) == len(set(names))
        assert all(not n.startswith('/') and '..' not in n.split('/') for n in names)
        assert len(names) < 1500
        assert sum(info.file_size for info in bundle.infolist()) < 20_000_000
        assert all(bundle.read(name) == baseline.read(name) for name in baseline.namelist() if name not in CHANGED)
        meta = json.loads(bundle.read('round5-manifest.json'))
        assert meta['rc3Discovery'] == (variant in ('discovery','combined'))
        assert meta['version'] == '0.7.0-rc3'+('-'+VARIANTS[variant] if VARIANTS[variant] else '')
        assert meta['home'] == 'cinematic' and meta['review'] == 'RC3' and meta['parentSha256'] == PIN
        assert meta['contact'] == 'T1' and meta['arm'] == 'L7C2' and meta['curve'] == 'E3' and meta['growth'] == 'EG2R'
        assert not meta['dirty'], meta
        repo = subprocess.check_output(['git','rev-parse','--show-toplevel'],cwd=HERE,text=True).strip()
        subprocess.run(['git','merge-base','--is-ancestor',meta['commit'],'HEAD'],cwd=repo,check=True)
        for asset, expected in meta['files'].items():
            assert digest(bundle.read(asset)) == expected, asset
        runtime = bundle.read('src/game.js')
        assert b'const QA = false;' in runtime and b'rc3Fixture' not in runtime and b'const QA = true;' not in runtime
        manifest = json.loads(bundle.read('assets/rc3/index.json'))
        for icon in manifest['icons']:
            for size, info in icon['files'].items():
                data = bundle.read('assets/rc3/'+info['path'])
                assert data[:8] == b'\x89PNG\r\n\x1a\n'
                width, height = (int.from_bytes(data[i:i+4],'big') for i in (16,20))
                assert width == height == int(size) and digest(data) == info['sha256']
        for art, expected in manifest['parts'].items():
            assert digest(bundle.read('assets/rc3/'+art)) == expected
        for suffix in ('cannon','drone','arc','missile','blade','prism','gravity'):
            assert bundle.read('assets/rc3/preview/starter-'+suffix+'.mp4')[4:8] == b'ftyp'
    return {'variant':variant,'file':file.name,'sha256':digest(file.read_bytes()),'bytes':file.stat().st_size,'build':meta}

def main(argument):
    assert digest(BASELINE.read_bytes()) == PIN
    verify = argument == '--verify'
    if not verify:
        OUT.mkdir(exist_ok=True)
        for variant in VARIANTS:
            package(Path(argument)/variant,OUT/name(variant))
    with ZipFile(BASELINE) as baseline:
        index = [inspect(variant,baseline) for variant in VARIANTS]
    assert index[0]['build']['files']['src/game.js'] == index[1]['build']['files']['src/game.js']
    assert index[2]['build']['files']['src/game.js'] == index[3]['build']['files']['src/game.js']
    index_file, sums_file = OUT/'index.json', OUT/'SHA256SUMS'
    sums = ''.join(f"{row['sha256']}  {row['file']}\n" for row in index)
    if verify:
        assert index == json.loads(index_file.read_text())
        assert sums == sums_file.read_text()
    else:
        index_file.write_text(json.dumps(index,indent=2)+'\n')
        sums_file.write_text(sums)
    print(sums,end='')

if __name__ == '__main__':
    main(sys.argv[1])
