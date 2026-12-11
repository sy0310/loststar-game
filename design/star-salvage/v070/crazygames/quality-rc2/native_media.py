"""Archive the audible, unaccelerated browser run and enough receipts to replay its evidence."""
from pathlib import Path
from hashlib import sha256
import json
import shutil
import subprocess
import sys

HERE=Path(__file__).resolve().parent
MEDIA=HERE/'review'/'media'


def sha(file):
    h=sha256()
    with file.open('rb') as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b''):
            h.update(chunk)
    return h.hexdigest()


def inspect(path):
    return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries',
        'stream=codec_type,width,height:format=duration,size','-of','json',str(path)],text=True))


def archive(root,name,brief=False):
    parent=root/name
    log=json.loads((parent/'live.json').read_text())
    done=log['end']
    assert not log['prepared'] and not log['build']['dirty'] and log['build']['version']=='0.7.0-rc2'
    assert done['sound']['context']=='running' and not done['sound']['muted']
    source=parent/'combat.webm'
    MEDIA.mkdir(exist_ok=True)
    output=MEDIA/(name+'.mp4')
    if not output.exists():
        args=['ffmpeg','-v','error','-xerror','-n','-threads','4']
        if brief:
            args+=['-ss',str(max(0,done['wall']-65)),'-t','64']
        scratch=output.with_suffix('.pending.mp4')
        subprocess.run(args+['-i',str(source),'-map','0:v:0','-map','0:a:0',
            '-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2:0:0','-c:v','h264_videotoolbox','-constant_bit_rate','true',
            '-b:v','235k','-pix_fmt','yuv420p','-c:a','aac','-b:a','64k','-movflags','+faststart',str(scratch)],check=True)
        scratch.rename(output)
    data=inspect(output)
    assert {x['codec_type'] for x in data['streams']}=={'audio','video'}
    assert int(data['format']['size'])<100_000_000
    minimum_duration=min(58,done['wall']-3) if brief else done['wall']-3
    assert float(data['format']['duration'])>=minimum_duration
    voyage=(log.get('after',{}).get('result') or {}).get('voyage') or {}
    data.update(file=output.name,sha256=sha(output),nativeSourceSha256=sha(source),gameSeconds=done['time'],
                sourceRuntime=log['source'],browser=log['browser'],viewport=log['viewport'],fullCapture=not brief,
                endReason=(voyage.get('endless') or {}).get('reason'))
    output.with_suffix('.json').write_text(json.dumps(data,indent=2)+'\n')
    for image in ('stage-900.png','entered-endless.png','actual-1800.png'):
        if (parent/image).is_file():
            label=f"ended-{int(done['time'])}.png" if image=='actual-1800.png' and done['time']<1800 else image
            shutil.copy2(parent/image,MEDIA/f'{name}-{label}')


if __name__=='__main__':
    archive(Path(sys.argv[1]),sys.argv[2],'--brief' in sys.argv[3:])
