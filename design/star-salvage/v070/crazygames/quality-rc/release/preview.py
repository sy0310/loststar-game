"""Edit the two official preview ratios from ordinary RC capture at native speed."""

from hashlib import sha256
from pathlib import Path
import json
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROUTES = ('thunderhive', 'eventhorizon', 'blastwheel', 'ionbastion')
LENGTH = 4.2
INTRO = .8


def run(*args):
    return subprocess.check_output(args, text=True)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def source_details(root, route):
    capture = root / route / 'combat.webm'
    run_log = json.loads((root / route / 'live.json').read_text())
    assert run_log['status'] == 'PASS' and run_log['fusionAttack']['damage'] > 0
    assert run_log['build']['version'] == '0.7.0-rc1' and not run_log['build']['dirty']
    packets = run('ffprobe','-v','error','-select_streams','v','-show_entries','packet=pts_time',
                  '-of','csv=p=0',str(capture)).splitlines()
    end = float(packets[-1])
    return capture, {'route': route, 'wallFrom': round(end-LENGTH-.25, 3),
                     'gameEnd': run_log['end']['time'],'duration': LENGTH,'sourceSha256':digest(capture),
                     'runtimeSha256': run_log['source']}


def preview(ratio, sources):
    width,height = (1920,1080) if ratio == 'landscape' else (1080,1620)
    cover = HERE / f'cover-{ratio}.png'
    result = HERE / f'preview-{ratio}.mp4'
    blend = f'scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}'
    core = 'setsar=1,fps=30,format=yuv420p,setpts=PTS-STARTPTS'
    args = ['ffmpeg','-v','error','-y','-loop','1','-framerate','30','-t',str(INTRO),'-i',str(cover)]
    filters = [f'[0:v]{blend},{core}[v0]']
    for index,(path,info) in enumerate(sources,1):
        args += ['-ss',str(info['wallFrom']),'-t',str(info['duration']),'-i',str(path)]
        filters.append(f'[{index}:v]{blend},{core}[v{index}]')
    labels = ''.join(f'[v{i}]' for i in range(len(filters)))
    filters.append(f'{labels}concat=n={len(filters)}:v=1:a=0[out]')
    subprocess.run(args+['-filter_complex_threads','3','-filter_complex',';'.join(filters),
                         '-map','[out]','-an','-c:v','libx264','-threads','3','-preset','fast','-crf','19',
                         '-movflags','+faststart',str(result)], check=True)
    output = json.loads(run('ffprobe','-v','error','-show_entries','stream=codec_type,width,height:format=duration',
                            '-of','json',str(result)))
    assert output['streams'] == [{'codec_type':'video','width':width,'height':height}]
    assert 15 <= float(output['format']['duration']) <= 20 and result.stat().st_size <= 50_000_000
    return {'file':result.name,'sha256':digest(result),'bytes':result.stat().st_size,'coverSha256':digest(cover),**output}


if __name__ == '__main__':
    files = [source_details(Path(sys.argv[1]), route) for route in ROUTES]
    report = {'introSeconds':INTRO,'realTime':True,'sources':[info for _,info in files],
              'outputs':[preview(ratio,files) for ratio in ('landscape','portrait')]}
    (HERE/'previews.json').write_text(json.dumps(report,indent=2)+'\n')
