"""Render two validated storefront previews from documented native gameplay exposures."""
from pathlib import Path
from hashlib import sha256
import json
import re
import subprocess
import sys

HERE=Path(__file__).resolve().parent
RATIO={'landscape':(1920,1080),'portrait':(1080,1620)}
CUTS=[
    ('ordinary-blastwheel/combat.webm',24,3.2,'普通新档主炮实战','ordinary-blastwheel/live.json'),
    ('evo-final/chainstorm.webm',3.0,3.8,'实际星链雷网进化攻击，隔离预装','evo-final/previews.json'),
    ('ordinary-blastwheel/combat.webm',1751,4.9,'普通新档无尽爆裂刃环实际命中','ordinary-blastwheel/live.json'),
    ('weapon-previews/eventhorizon.webm',6.7,4.9,'实际星环奇点融合攻击，隔离预装','weapon-previews/previews.json'),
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


def render(root, ratio):
    width,height=RATIO[ratio]
    cover=HERE/f'battle-cover-{ratio}.png'
    output=HERE/f'battle-preview-{ratio}.mp4'
    geometry=f'scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}'
    common='setsar=1,format=yuv420p,fps=30,setpts=PTS-STARTPTS'
    args=['ffmpeg','-v','error','-y','-loop','1','-framerate','30','-t',str(INTRO),'-i',str(cover)]
    filters=[f'[0:v]{geometry},{common}[v0]']
    for index,(filename,offset,duration,_,_) in enumerate(CUTS,1):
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


def main(root):
    shots=[]
    for name,offset,duration,scene,proof in CUTS:
        evidence=json.loads((root/proof).read_text())
        assert evidence['status']=='PASS'
        shots.append(dict(original=name,scene=scene,start=offset,seconds=duration,sourceSha256=digest(root/name),
                          runtime=evidence['source']))
    assert len({shot['runtime'] for shot in shots})==1
    info=dict(coverSeconds=INTRO,playbackSpeed=1,sources=shots,outputs=[render(root,ratio) for ratio in RATIO])
    (HERE/'previews.json').write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    main(Path(sys.argv[1]))
