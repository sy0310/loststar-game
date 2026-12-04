"""Mux native page frames with the same run's captured WebAudio track."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

run = Path(sys.argv[1]).resolve()
output = Path(sys.argv[2]).resolve()
clip = run / "gate-film"
timeline = json.loads((clip / "timeline.json").read_text())
frames = timeline["frames"]
assert timeline["start"]["state"]["time"] < 890
assert timeline["stop"]["state"]["phase"] == "endless"
assert len(frames) > 200

first = frames[0].get("timestamp") or frames[0]["wall"] / 1000
last = frames[-1].get("timestamp") or frames[-1]["wall"] / 1000
assert 40 < last - first < 120, (first,last)
manifest = []
for index, (frame,next_frame) in enumerate(zip(frames,frames[1:])):
    begin = frame.get("timestamp") or frame["wall"] / 1000
    end = next_frame.get("timestamp") or next_frame["wall"] / 1000
    manifest.extend([f"file 'frame-{index:05}.jpg'",f"duration {max(.001,end-begin):.6f}"])
manifest.append(f"file 'frame-{len(frames)-1:05}.jpg'")
(clip / "frames.txt").write_text("\n".join(manifest)+"\n")

audio_start=timeline["start"]["state"]["wall"] + first-timeline["start"]["clock"]/1000
assert audio_start > 800
subprocess.run(["ffmpeg","-nostdin","-hide_banner","-loglevel","error",
                "-f","concat","-safe","0","-i",str(clip/"frames.txt"),
                "-ss",f"{audio_start:.3f}","-i",str(run/"combat.webm"),"-map","0:v:0","-map","1:a:0",
                "-c:v","libx264","-preset","fast","-crf","21","-pix_fmt","yuv420p","-threads","2",
                "-c:a","aac","-b:a","96k","-movflags","+faststart","-shortest","-n",str(output)],check=True)
raw=subprocess.check_output(["ffprobe","-v","error","-show_entries","stream=codec_name,codec_type,width,height,duration:format=duration",
                             "-of","json",str(output)],text=True)
result=json.loads(raw)
assert {x["codec_type"] for x in result["streams"]}=={"video","audio"}
assert float(result["format"]["duration"]) >= 40
result.update(sha256=sha256(output.read_bytes()).hexdigest(),picture="Page frames from native Chromium",
              sound="Same-run WebAudio recording",audioStart=audio_start,frames=len(frames),
              startTime=timeline["start"]["state"]["time"],endTime=timeline["stop"]["state"]["time"])
output.with_suffix(".json").write_text(json.dumps(result,indent=2)+"\n")
