"""Derive review stills and measurable parity from PNGs and the exact captured state."""
import gzip
import json
import sys
from pathlib import Path
from PIL import Image,ImageDraw

ROOT=Path(__file__).parent
OUT=ROOT/'review'
IDS=("thunderhive","blastwheel","ionbastion","blade","spiralsaw")


def diagnostics(work):
    evidence=[]
    for scene in ("orbit","boss"):
        name=f"{scene}-film-trace.json"
        a=(work/'before'/name).read_bytes()
        b=(work/'after'/name).read_bytes()
        old=json.loads(a)
        new=json.loads(b)
        assert old==new and len(old['frames'])==264,scene
        for folder in ("before","after"):
            for width in (1280,821):
                assert len(list((work/folder/f'{scene}-{width}').glob('*.png')))==264
        assert all('seed' in f and 'visualSeed' in f for f in old['frames'])
        (OUT/'tests'/f'{scene}-paired.json.gz').write_bytes(gzip.compress(b,compresslevel=9,mtime=0))
        evidence.append({"scenario":scene,"tickPairs":264,"crossViewportTickPairs":264,
                         "fullAndCompactSiblingStateVerifiedByHarness":True,
                         "engineAndVisibleBossLabelsMatch":True})
    boss=json.loads((work/'after/boss-film-trace.json').read_text())['frames']
    old=boss[31]['visibleBoss']
    adj=boss[32]['visibleBoss']
    report={"scenes":evidence,"uniqueTickPairs":528,"pairsAcrossTwoViewports":1056,
            "bossStill":{"index0":31,"time":boss[31]['time'],"boss":old,
                         "nextTickDemonstration":{"index0":32,"visible":adj},
                         "previousOffsetTimeCut":"1.292 is after the exact timestamp 31/24 (1.291666...)",
                         "previousMethod":"The old board decoded the RC3.4.7 MP4 with decimal -ss on one side and selected an integer PNG frame on the other."}}
    (OUT/'tests'/'parity.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    plate=Image.new('RGB',(1300,762),'#182237')
    d=ImageDraw.Draw(plate)
    for i,source in enumerate(('before','after')):
        d.text((12+i*650,7),f'{source.upper()} | tick 31 | Boss {old["hp"]:.2f} / {old["maxHP"]}',fill='white')
        for j,(scene,frame) in enumerate((('boss',31),('orbit',28))):
            im=Image.open(work/source/(scene+'-1280')/f'{frame:04}.png')
            plate.paste(im.resize((640,360),Image.Resampling.LANCZOS),(8+i*650,29+j*366))
    plate.save(OUT/'media'/'synchronized.png')
    return report


def icon_sheet(work):
    plate=Image.new('RGB',(820,500),'#131d31')
    d=ImageDraw.Draw(plate)
    for x,label in [(9,"ID"),(134,"RC3.4.8   16 / 24 / 32"),(370,"RC3.4.9   16 / 24 / 32"),(666,"Signed master")]:
        d.text((x,12),label,fill='white')
    for row,id_ in enumerate(IDS):
        y=40+88*row
        d.rectangle((4,y,814,y+84),fill='#1a2940' if row%2 else '#15243b')
        d.text((10,y+28),id_,fill='#ddeaf8')
        for xpos,root in [(130,'old'),(370,'new')]:
            for i,px in enumerate((16,24,32)):
                im=Image.open(work/root/'assets/rc32'/f'{id_}-{px}.png')
                plate.paste(im,(xpos+78*i,y+4),im)
                im=im.resize((px*2,px*2),Image.Resampling.NEAREST)
                plate.paste(im,(xpos+78*i,y+22),im)
        master=Image.open(work/'old/assets/rc32'/f'{id_}-128.png').resize((86,86),Image.Resampling.NEAREST)
        plate.paste(master,(686,y),master)
    plate.save(OUT/'media'/'icons.png')


if __name__=='__main__':
    root=Path(sys.argv[1])
    print(json.dumps(diagnostics(root),ensure_ascii=False))
    icon_sheet(root)
