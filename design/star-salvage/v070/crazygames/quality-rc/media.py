"""Archive complete native AV without changing time, and keep the exact originals locally."""

from hashlib import sha256
from pathlib import Path
import json
import re
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
FILES = {
    'ordinary-blastwheel': ('ordinary-full','280k','64k',1860),
    'ordinary-loss': ('ordinary-loss','220k','56k',0),
    'rc-prepared-60': ('prepared-full','125k','48k',3600),
}


def digest(file):
    with file.open('rb') as stream:
        return stream_hash(stream)


def stream_hash(stream):
    result = sha256()
    for part in iter(lambda: stream.read(1024*1024), b''):
        result.update(part)
    return result.hexdigest()


def inspect(file):
    output = subprocess.check_output(['ffprobe','-v','error','-show_entries',
                                      'stream=codec_type,codec_name,width,height:format=duration,size','-of','json',str(file)],
                                     text=True)
    report = json.loads(output)
    check = subprocess.run(['ffmpeg','-hide_banner','-nostats','-ss','8','-t','8','-i',str(file),'-vn',
                            '-af','volumedetect','-f','null','-'],capture_output=True,text=True,check=True)
    peak = float(re.search(r'max_volume: (-?[0-9.]+) dB',check.stderr).group(1))
    assert peak > -50
    assert {stream['codec_type'] for stream in report['streams']} == {'video','audio'}
    return {'file':file.name,'sha256':digest(file),'samplePeakDb':peak,**report}


def archive(root, name):
    leaf, rate, audio, min_seconds = FILES[name]
    run = root/name
    log = json.loads((run/'live.json').read_text())
    completed = log['end']
    assert completed['time'] >= min_seconds and completed['sound']['context'] == 'running'
    assert not log['build']['dirty'] and log['build']['version'] == '0.7.0-rc1'
    raw = run/'combat.webm'
    output = HERE/'media'/f'{leaf}.mp4'
    scratch = output.with_suffix('.pending.mp4')
    if not output.exists():
        subprocess.run(['ffmpeg','-v','error','-xerror','-n','-threads','4','-i',str(raw),'-map','0:v:0','-map','0:a:0',
                        '-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2:0:0','-c:v','h264_videotoolbox',
                        '-constant_bit_rate','true','-b:v',rate,'-pix_fmt','yuv420p','-c:a','aac','-b:a',audio,
                        '-movflags','+faststart',str(scratch)],
                       check=True)
        scratch.rename(output)
    if name=='rc-prepared-60':
        hi = HERE/'media'/'prepared-minute60.mp4'
        if not hi.exists():
            subprocess.run(['ffmpeg','-v','error','-xerror','-n','-threads','3','-ss',str(completed['wall']-38),'-t','37','-i',str(raw),
                            '-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2:0:0','-c:v','libx264','-crf','20',
                            '-preset','fast','-pix_fmt','yuv420p','-threads','3',
                            '-c:a','aac','-b:a','96k','-movflags','+faststart',str(hi)],check=True)
        hi.with_suffix('.json').write_text(json.dumps(inspect(hi),indent=2)+'\n')
    for frame in ('actual-1800.png','actual-3600.png','restored-3600.png'):
        if (run/frame).exists():
            shutil.copy2(run/frame,HERE/'media'/f'{leaf}-{frame}')
    result = inspect(output)
    assert float(result['format']['duration']) >= completed['wall']-3
    assert int(result['format']['size']) < 100_000_000
    result.update(runtimeSha256=log['source'],originalCapture=f'{name}/{raw.name}',originalBytes=raw.stat().st_size,
                  originalSha256=digest(raw),gameSeconds=completed['time'],recordedWallSeconds=completed['wall'],
                  prepared=log['prepared'],renderViewport=log['viewport'],capture='Game canvas and same-run WebAudio')
    output.with_suffix('.json').write_text(json.dumps(result,indent=2)+'\n')


if __name__ == '__main__':
    archive(Path(sys.argv[1]),sys.argv[2])
