"""Render two validated storefront previews from documented native gameplay exposures."""
from argparse import ArgumentParser
from pathlib import Path
from hashlib import sha256
import json
import re
import subprocess

HERE=Path(__file__).resolve().parent
RATIO={'landscape':(1920,1080),'portrait':(1080,1620)}
CUTS=[
    ('ordinary-blastwheel/combat.webm',24,3.2,'普通新档主炮实战','ordinary-blastwheel/live.json'),
    ('evo-final/chainstorm.webm',3.0,3.8,'实际星链雷网进化攻击，隔离预装','evo-final/previews.json'),
    ('ordinary-blastwheel/combat.webm',1751,4.9,'普通新档无尽爆裂刃环实际命中','ordinary-blastwheel/live.json'),
    ('weapon-previews/eventhorizon.webm',6.7,4.9,'实际星环奇点融合攻击，隔离预装','weapon-previews/previews.json'),
]
T1_CUTS=[
    ('t1-ordinary-long/combat.webm',24,3.2,'RC2 普通新档主炮实战','t1-ordinary-long/live.json'),
    ('t1-evo/chainstorm.webm',3.0,3.8,'RC2 实际星链雷网攻击，隔离预装','t1-evo/previews.json'),
    ('t1-ordinary-long/combat.webm',1751,4.9,'RC2 普通无尽爆裂刃环有效实战','t1-ordinary-long/live.json'),
    ('t1-weapons/eventhorizon.webm',6.7,4.9,'RC2 实际星环奇点融合，隔离预装','t1-weapons/previews.json'),
]
INTRO=.8


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def command(*args):
    return subprocess.check_output(args,text=True)


def verify_intro(cover, output, geometry):
    filters=f'[0:v]format=yuv420p[a];[1:v]{geometry},setsar=1,format=yuv420p[b];[a][b]ssim'
    scan=subprocess.run(['ffmpeg','-hide_banner','-i',str(output),'-i',str(cover),
                         '-lavfi',filters,'-frames:v','1','-f','null','-'],capture_output=True,text=True,check=True)
    similarity=float(re.search(r'All:([0-9.]+)',scan.stderr).group(1))
    assert similarity>.965, similarity
    return similarity


def render(root, ratio, cuts, cover, output):
    width,height=RATIO[ratio]
    geometry=f'scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}'
    common='setsar=1,format=yuv420p,fps=30,setpts=PTS-STARTPTS'
    args=['ffmpeg','-v','error','-y','-loop','1','-framerate','30','-t',str(INTRO),'-i',str(cover)]
    filters=[f'[0:v]{geometry},{common}[v0]']
    for index,(filename,offset,duration,_,_) in enumerate(cuts,1):
        args+=['-ss',str(offset),'-t',str(duration),'-i',str(root/filename)]
        filters.append(f'[{index}:v]{geometry},{common}[v{index}]')
    labels=''.join(f'[v{i}]' for i in range(len(filters)))
    filters.append(f'{labels}concat=n={len(filters)}:v=1:a=0[out]')
    subprocess.run(args+['-filter_complex_threads','3','-filter_complex',';'.join(filters),
        '-map','[out]','-an','-c:v','libx264','-threads','4','-preset','fast','-crf','19',
        '-movflags','+faststart',str(output)],check=True)
    result=json.loads(command('ffprobe','-v','error','-show_entries','stream=codec_type,width,height:format=duration',
                              '-of','json',str(output)))
    assert result['streams']==[{'codec_type':'video','width':width,'height':height}]
    assert 15<=float(result['format']['duration'])<=20 and output.stat().st_size<=50_000_000
    return dict(file=output.name,sha256=digest(output),size=output.stat().st_size,cover=cover.name,
                coverSha256=digest(cover),firstFrameSSIM=verify_intro(cover,output,geometry),**result)


def main(root,t1=False,primary_dir=None):
    cuts=list(T1_CUTS if t1 else CUTS)
    prefix='t1-' if t1 else ''
    if t1:
        ordinary=json.loads((root/'t1-ordinary-long/live.json').read_text())
        assert ordinary['end']['time']>30 and not ordinary['prepared']
        if ordinary['end']['wall']<1757:
            cuts[2]=('t1-weapons/blastwheel.webm',5,4.9,'RC2 实际爆裂刃环命中，隔离预装','t1-weapons/previews.json')
    shots=[]
    for name,offset,duration,scene,proof in cuts:
        evidence=json.loads((root/proof).read_text())
        receipt=(evidence.get('after',{}).get('result') or {}).get('voyage') or {}
        assert evidence['status']=='PASS' or t1 and (receipt.get('endless') or {}).get('reason')=='lost'
        shots.append(dict(original=name,scene=scene,start=offset,seconds=duration,sourceSha256=digest(root/name),
                          runtime=evidence['source']))
    assert len({shot['runtime'] for shot in shots})==1
    if t1:
        package=json.loads((HERE.parent/'packages/index.json').read_text())[0]
        build={key:value for key,value in package['build'].items() if key!='files'}
        assert build['home']=='cinematic' and ordinary['build']==build
        assert package['build']['files']['src/game.js']==shots[0]['runtime']
    if primary_dir:
        assert t1
        output_dir=primary_dir
        outputs=[render(root,ratio,cuts,output_dir/f'cover-{ratio}.png',
                        output_dir/f'preview-{ratio}.mp4') for ratio in RATIO]
        assert all(item['firstFrameSSIM']>.996 for item in outputs)
        manifest='previews.json'
    else:
        output_dir=HERE
        outputs=[render(root,ratio,cuts,HERE/f'battle-cover-{ratio}.png',
                        HERE/f'{prefix}battle-preview-{ratio}.mp4') for ratio in RATIO]
        manifest=prefix+'previews.json'
    info=dict(coverSeconds=INTRO,playbackSpeed=1,sources=shots,outputs=outputs)
    if primary_dir:
        info.update(build=package['build']['version'],gamePackageSha256=package['sha256'])
    (output_dir/manifest).write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('recordings',type=Path)
    parser.add_argument('--t1',action='store_true')
    parser.add_argument('--primary-dir',type=Path,help='Directory holding the original cover set')
    args=parser.parse_args()
    if args.primary_dir and not args.t1:
        parser.error('--primary-dir requires --t1')
    main(args.recordings,args.t1,args.primary_dir)
