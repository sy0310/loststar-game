"""Package RC3.4.9 from the exact RC3.4.8 candidate and guard every unaffected member."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import argparse
import json
import re

ROOT=Path(__file__).parent
BASE=ROOT.parent/'quality-rc348-global'
PARENT=BASE/'packages/lostship-v070-rc3.4.8.zip'
SHA='8319ce6af3c368cbbe383f4ffd63c1226b3863bc91502be82fde172bfac345c4'
VERSION='0.7.0-rc3.4.9'
BASELINE='093c89172ce4d27e38bb9ac4f5c339926b57c0de'
ICONS={f'assets/rc32/{id_}-{size}.png' for id_ in ('thunderhive','blastwheel','ionbastion','spiralsaw') for size in (16,24,32)}
REPLACE={'index.html','round5-manifest.json','src/game.js','src/rc348.css','src/rc3-ui.js',*ICONS}
HOOKS=[
 (r'''data-pick="'+index+'"><span class="ico">'+pixelIcon(option.id,64)+''',
  r'''data-pick="'+index+'"><span class="ico">'+pixelIcon(option.id.startsWith("r5Tune-") ? option.id.slice(7) : option.id,64)+'''),
 ('    const flash = enemy.flash > 0;\n    const radius = worldBossArt.boss === visual ? 39 : 50;',
  '    const flash = enemy.flash > 0;\n'
  '    const pulse = flash && !reduced ? .14 * clamp((enemy.flash - .033) / .057, 0, 1) : 0;\n'
  '    const radius = worldBossArt.boss === visual ? 39 : 50;'),
 ('        angle: heading, scale, flash, flashAlpha: .26,',
  '        angle: heading, scale, flash: layer === "_armor" && pulse > 0, flashAlpha: pulse,'),
 ('        flash: enemy.flash > 0,\n        flashAlpha:\n          assaultCombat() && ["elite", "boss"].includes(enemy.t) ? 0.28 : 0.36,',
  '        flash: enemy.flash > 0 && (enemy.t !== "boss" || !worldMotion.matches),\n'
  '        flashAlpha: enemy.t === "boss" ? .14 * clamp((enemy.flash - .033) / .057, 0, 1)\n'
  '          : assaultCombat() && enemy.t === "elite" ? .28 : .36,'),
]

OLD_BG = 'card.style.setProperty(\'--armament-art\',\'url("../assets/a01/\'+id+\'@2x.png")\');'
NEW_BG = 'card.style.setProperty(\'--armament-art\',\'url("\'+new URL(rc32File(id,128),document.baseURI).href+\'")\');'

def digest(data):
    return sha256(data).hexdigest()


def content(path):
    with ZipFile(path) as pack:
        names=pack.namelist()
        assert len(names)==len(set(names)) and all(not name.startswith('/') and '..' not in Path(name).parts for name in names)
        return {name:pack.read(name) for name in names}


def swap(text,before,after):
    assert text.count(before)==1,before
    return text.replace(before,after,1)


def parent():
    assert digest(PARENT.read_bytes())==SHA
    files=content(PARENT)
    assert json.loads(files['round5-manifest.json'])['version']=='0.7.0-rc3.4.8'
    return files


def assemble(files):
    game=files['src/game.js'].decode()
    original=game
    for before,after in HOOKS:
        game=swap(game,before,after)
    verify=game
    for before,after in reversed(HOOKS):
        verify=swap(verify,after,before)
    assert verify==original
    patch={'src/game.js':game.encode(),'src/rc348.css':files['src/rc348.css']+b'\n'+(ROOT/'narrow.css').read_bytes()}
    patch['src/rc3-ui.js']=swap(files['src/rc3-ui.js'].decode(),
        OLD_BG,NEW_BG).encode()
    for key in ICONS:
        patch[key]=(ROOT/'art'/Path(key).name).read_bytes()
    manifest=json.loads(files['round5-manifest.json'])
    manifest.update(version=VERSION,review='RC3.4.9 art finish',baseline=BASELINE,parentSha256=SHA)
    identity={key:val for key,val in manifest.items() if key!='files'}
    index,count=re.subn(r'window\.SurvivorBuild = \{[^\n]+\};',lambda _: 'window.SurvivorBuild = '+json.dumps(identity,separators=(',',':'))+';',files['index.html'].decode())
    assert count==1
    patch['index.html']=index.encode()
    manifest['files'].update({name:digest(data) for name,data in patch.items()})
    patch['round5-manifest.json']=(json.dumps(manifest,indent=2)+'\n').encode()
    assert set(patch)==REPLACE
    output={**files,**patch}
    assert {k for k,v in output.items() if v!=files[k]}==REPLACE
    return output


def registry(files,build):
    prior=json.loads((BASE/'asset-registry.json').read_text())
    weapons=prior['weapons']
    prior['immediateBase']={'version':'0.7.0-rc3.4.8','sha256':SHA,'commit':BASELINE,
                            'files':{k:digest(v) for k,v in sorted(files.items())}}
    prior['rc349Candidate']={'version':VERSION,'allowlist':sorted(REPLACE),
                             'changes':{k:{'before':digest(files[k]),'after':digest(build[k])} for k in sorted(REPLACE)}}
    for weapon in weapons:
        for i in weapon['icons']:
            k=i['path']
            i['rc348SHA256']=digest(files[k])
            i['rc349SHA256']=digest(build[k])
    return prior


def write_zip(path,files):
    with ZipFile(path,'w') as zip_:
        for name,payload in sorted(files.items()):
            info=ZipInfo(name,date_time=(2026,12,8,0,0,0))
            info.external_attr=0o100644<<16
            zip_.writestr(info,payload,compress_type=ZIP_DEFLATED,compresslevel=6)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('target',type=Path)
    cli.add_argument('--check',action='store_true')
    cli.add_argument('--stage',action='store_true')
    cli.add_argument('--record',action='store_true')
    args=cli.parse_args()
    files=parent()
    expected=assemble(files)
    record=registry(files,expected)
    index=ROOT/'asset-registry.json'
    if args.record:
        index.write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
    assert json.loads(index.read_text())==record
    if args.stage:
        for path,data in expected.items():
            dest=args.target/path
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(data)
    else:
        if not args.check:
            write_zip(args.target,expected)
        assert content(args.target)==expected
        print(digest(args.target.read_bytes()),args.target.name)
