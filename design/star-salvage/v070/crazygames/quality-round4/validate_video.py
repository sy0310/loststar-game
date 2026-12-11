"""Validate the actual audiovisual packet coverage for the full battle."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

VIDEO=Path(sys.argv[1])
TRACE=Path(sys.argv[2])
OUTPUT=Path(sys.argv[3])
NATIVE=Path(sys.argv[4])

def ffprobe(file,*args):
    return subprocess.check_output(["ffprobe","-v","error",*args,str(file)],text=True)

def track(file,selector):
    data=ffprobe(file,"-select_streams",selector,"-show_entries","packet=pts_time,duration_time","-of","json")
    packets=json.loads(data)["packets"]
    pts=sorted((float(p["pts_time"]),float(p.get("duration_time",0))) for p in packets if "pts_time" in p)
    assert pts,selector
    first=pts[0][0]
    end=max(time+duration for time,duration in pts)
    return dict(packets=len(pts),start=first,end=end,span=round(end-first,3),
                largestGap=round(max(b[0]-a[0] for a,b in zip(pts,pts[1:])),3))

def main():
    trace=json.loads(TRACE.read_text())
    assert trace.get("status")=="PASS",trace.get("error")
    end=trace["end"]
    assert end["time"]==900 and end["mode"]=="results"
    streams=json.loads(ffprobe(VIDEO,"-show_entries","stream=codec_type,codec_name,width,height","-of","json"))["streams"]
    video=next(s for s in streams if s["codec_type"]=="video")
    audio=next(s for s in streams if s["codec_type"]=="audio")
    assert [video["width"],video["height"]]==[1920,1080],video
    assert audio["codec_name"]=="aac",audio
    native_streams=json.loads(ffprobe(NATIVE,"-show_entries","stream=codec_type,codec_name,width,height","-of","json"))["streams"]
    native_video=next(s for s in native_streams if s["codec_type"]=="video")
    native_audio=next(s for s in native_streams if s["codec_type"]=="audio")
    assert native_audio["codec_name"]=="opus"
    video_timing=track(VIDEO,"v:0")
    audio_timing=track(VIDEO,"a:0")
    native_video_timing=track(NATIVE,"v:0")
    native_audio_timing=track(NATIVE,"a:0")
    assert min(video_timing["span"],audio_timing["span"])>=900,(video_timing,audio_timing)
    assert min(native_video_timing["span"],native_audio_timing["span"])>=900
    assert video_timing["packets"]==native_video_timing["packets"],(video_timing,native_video_timing)
    assert abs(video_timing["end"]-audio_timing["end"])<3,(video_timing,audio_timing)
    assert video_timing["largestGap"]<5,video_timing
    volume=subprocess.run(["ffmpeg","-hide_banner","-i",str(VIDEO),"-vn","-af","volumedetect","-f","null","-"],
                          capture_output=True,text=True,check=True).stderr
    values={}
    for line in volume.splitlines():
        if "mean_volume: " in line or "max_volume: " in line:
            label,val=line.rsplit("] ",1)[-1].split(": ",1)
            values[label]=float(val.split()[0])
    assert values["mean_volume"]>-60,values
    h=hashlib.sha256()
    with VIDEO.open("rb") as raw:
        for chunk in iter(lambda:raw.read(1024*1024),b""):
            h.update(chunk)
    output=dict(file=VIDEO.name,sha256=h.hexdigest(),sizeBytes=VIDEO.stat().st_size,
        resolution=[video["width"],video["height"]],gameSeconds=end["time"],wallSeconds=end["wall"],
        video=video_timing,audio=audio_timing,
        native={"resolution":[native_video["width"],native_video["height"]],
                "video":native_video_timing,"audio":native_audio_timing,"audioCodec":"opus"},
        canvasScaling="nearest-neighbor to 1080p output; source cadence retained",
        sourceSha256=trace["unchangedGameSha256"],**values)
    OUTPUT.write_text(json.dumps(output,indent=2)+"\n")
    print(json.dumps(output))

if __name__=="__main__":
    main()
