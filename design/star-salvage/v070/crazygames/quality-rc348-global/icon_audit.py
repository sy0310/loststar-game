"""Check all registered weapon PNGs and render a contact sheet at their native sizes."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).parent
SIZES = (16, 24, 32, 64, 96, 128)
IDS = ("cannon drone arc missile blade shield prism gravity repairpod piercebeam "
       "hunterswarm chainstorm meteorbarrage spiralsaw reactiveaegis kaleidoscope "
       "collapse thunderhive blastwheel eventhorizon ionbastion").split()


def audit(source, target):
    canvas = Image.new("RGB", (570, 21*136+44), "#131724")
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 12) if sys.platform == "darwin" else ImageFont.load_default()
    positions = (138, 167, 202, 246, 324, 433)
    for x,sz in zip(positions,SIZES):
        draw.text((x,11),f"{sz}px",fill="#bae5f2",font=font)
    stats = {}
    for i,id_ in enumerate(IDS):
        y = i*136+32
        draw.rectangle((4,y,565,y+133),fill="#1d2435" if i%2 else "#161e2d")
        draw.text((13,y+62),id_,fill="#ececf3",font=font)
        stats[id_] = {}
        for x,sz in zip(positions,SIZES):
            path = source/f"assets/rc32/{id_}-{sz}.png"
            with Image.open(path) as img:
                img.load()
                assert img.size==(sz,sz) and img.mode=="RGBA",path
                alpha = img.getchannel("A")
                lo, hi = alpha.getextrema()
                assert lo==0 and hi==255 and alpha.getbbox(),path
                assert all(alpha.getpixel(p)==0 for p in [(0,0),(sz-1,0),(0,sz-1),(sz-1,sz-1)]),path
                stats[id_][sz] = {"inkBounds":alpha.getbbox(),"occupied":sum(alpha.histogram()[1:])}
                canvas.paste(img,(x,y+(132-sz)//2),img)
    canvas.save(target)
    return stats


if __name__ == "__main__":
    print(json.dumps(audit(Path(sys.argv[1]),Path(sys.argv[2])),indent=2))
