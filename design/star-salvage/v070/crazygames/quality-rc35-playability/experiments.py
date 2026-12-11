"""Create separated RC3.5 gameplay hypotheses from the verified art candidate."""
import hashlib
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED

ROOT=Path(__file__).parent
SOURCE=ROOT.parent/'quality-rc349-finish/packages/lostship-v070-rc3.4.9.zip'
SOURCE_HASH=(SOURCE.parent/'SHA256SUMS.txt').read_text().split()[0]

# Each arm has one gameplay variable; the same context guard prevents old saves from changing.
COMMON=('        r5Balance: "L7C2",','        r5Balance: "L7C2",\n        rc35Trial: window.SurvivorBuild.playabilityTrial,')
ARMS={
 'contact-gap':(
    '        damageShip(\n          enemy.t === "boss"',
    '        const hullBeforeContact = g.p.hp;\n        damageShip(\n          enemy.t === "boss"',
    '''        enemy.x -= Math.cos(heading) * 14;
        enemy.y -= Math.sin(heading) * 14;''',
    '''        const openingContact = runRules().rc35Trial === "contact-gap" && g.time >= 45 && g.time < 300 &&
          !special && enemy.charge <= 0 && g.p.hp < hullBeforeContact;
        const recoveryDistance = openingContact ? 26 : 14;
        enemy.x -= Math.cos(heading) * recoveryDistance;
        enemy.y -= Math.sin(heading) * recoveryDistance;''',
 ),
 'approach-space':(
    '      enemy.x += Math.cos(heading) * speed * dt;',
    '''      if (runRules().rc35Trial === "approach-space" && g.time >= 45 && g.time < 300 &&
          !special && enemy.warn <= 0 && enemy.charge <= 0) {
        const ramp = Math.min(1, (g.time - 45) / 25, (300 - g.time) / 45);
        speed *= 1 - .08 * ramp;
      }
      enemy.x += Math.cos(heading) * speed * dt;''',
 ),
}

def swap(source,before,after):
    assert source.count(before)==1,before
    return source.replace(before,after,1)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def build(tag,destination,stage):
    assert sha(SOURCE.read_bytes())==SOURCE_HASH
    with ZipFile(SOURCE) as p:
        files={n:p.read(n) for n in p.namelist()}
    source=files['src/game.js'].decode()
    hooks=[COMMON,*zip(ARMS[tag][::2],ARMS[tag][1::2])]
    for before,after in hooks:
        source=swap(source,before,after)
    inverse=source
    for before,after in reversed(hooks):
        inverse=swap(inverse,after,before)
    assert inverse.encode()==files['src/game.js']
    files['src/game.js']=source.encode()
    manifest=json.loads(files['round5-manifest.json'])
    manifest.update(version=f"0.7.0-rc3.5-{tag}",review="RC3.5 test-only",playabilityTrial=tag,parentSha256=SOURCE_HASH)
    public={k:v for k,v in manifest.items() if k!='files'}
    index,n=re.subn(r'window\.SurvivorBuild = \{[^\n]+\};',lambda _: 'window.SurvivorBuild = '+json.dumps(public,separators=(',',':'))+';', files['index.html'].decode())
    assert n==1
    files['index.html']=index.encode()
    for name in ('index.html','src/game.js'):
        manifest['files'][name]=sha(files[name])
    files['round5-manifest.json']=(json.dumps(manifest,indent=2)+'\n').encode()
    if stage:
        for name,data in files.items():
            path=destination/name
            path.parent.mkdir(exist_ok=True,parents=True)
            path.write_bytes(data)
    else:
        destination.parent.mkdir(exist_ok=True,parents=True)
        with ZipFile(destination,'w') as target:
            for name,data in sorted(files.items()):
                info=ZipInfo(name,date_time=(2026,12,8,0,0,0))
                info.external_attr=0o100644<<16
                target.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=6)
        print(sha(destination.read_bytes()),destination.name)

if __name__=='__main__':
    build(sys.argv[1],Path(sys.argv[2]),'--stage' in sys.argv[3:])
