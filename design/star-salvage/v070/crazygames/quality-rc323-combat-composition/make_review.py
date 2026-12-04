"""Assemble matched gameplay crops and motion frames, with labels outside gameplay."""
import argparse
import importlib.util
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parent
PARENT=ROOT.parent/"quality-rc321-combat-weapons"
spec=importlib.util.spec_from_file_location("boards",PARENT/"make_boards.py")
tool=importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)
Board=tool.Board


def build_board(screens,out,font):
    b=Board(1090,font)
    b.header("LOSTSHIP  /  RC3.2.3  /  COMPOSITION","三武器同装 · 战斗构图复审",
             "线圈电弧从舰体后方通过，发射点仍留在前景。炮体、无人机和命中点构成清楚的前后关系。")
    for i,(version,label) in enumerate((("rc32","RC3.2.2 · 首段电弧在舰体上方"),
                                        ("rc321","RC3.2.3 · 舰体遮挡交叉电弧"))):
        b.shot(screens/f"{version}-mixed-fire.png",26+i*686,145,663,285,label,(564,309,746,434))
        b.shot(screens/f"{version}-mixed-many.png",26+i*686,485,663,260,
               ("基线" if i==0 else "新版")+" · 38 敌机 / 同种子同时间点",(315,162,965,546))
    b.shot(screens/"rc321-normal-combined.png",26,800,577,244,"普通新档 · 实际选卡取得三武器")
    b.panel(629,800,751,280)
    b.text(652,825,"本轮只复审三武器整体构图",28,"ice")
    b.text(652,883,"上排为同画面局部放大。中排为隔离 QA 密集战斗。",20)
    b.text(652,930,"左下为正常游玩，并已完成返航结算。",20)
    b.text(652,977,"同时间点动态对照使用固定步长的真实浏览器画面。",20,"muted")
    b.image.save(out/"composition.png",optimize=True)


def motion_frames(paired,frames,font):
    source=json.loads((paired/"paired-motion.json").read_text())
    frames.mkdir(parents=True,exist_ok=True)
    font=ImageFont.truetype(font,21)
    width,height=source["clip"]["width"],source["clip"]["height"]
    size=(width*2,height+52)
    count=0
    for scene in source["scenes"]:
        description="常规交火 · 7 敌机" if scene["label"]=="mixed" else "密集交火 · 38 敌机"
        for frame in scene["frames"]:
            canvas=Image.new("RGB",size,"#101725")
            pen=ImageDraw.Draw(canvas)
            for i,version in enumerate(("old","new")):
                filename=f"{scene['label']}-{version}-{frame['index']:03}.png"
                image=Image.open(paired/filename).convert("RGB")
                assert image.size==(width,height)
                canvas.paste(image,(i*width,52))
                title="RC3.2.2 基线" if i==0 else "RC3.2.3 候选"
                pen.text((i*width+11,10),f"{title}  |  {description}  |  {frame['time']-94:.2f}s",
                         font=font,fill="#d4f5ff")
            canvas.save(frames/f"{count:03}.png")
            count+=1


def verify_pixels(screens,out):
    area=(350,150,1060,575)
    result={}
    for scene in ("cannon-idle","cannon-charge","cannon-fire","drone-idle","drone-fire","drone-many",
                  "arc-idle","arc-fire","arc-many","mixed-fire","mixed-many"):
        old,new=(Image.open(screens/f"{version}-{scene}.png").convert("RGB").crop(area)
                 for version in ("rc32","rc321"))
        diff=ImageChops.difference(old,new).getbbox()
        assert (diff is not None)==scene.startswith("mixed"),(scene,diff)
        result[scene]=diff
    (out/"pixels.json").write_text(json.dumps({"crop":area,"differenceBounds":result},indent=2)+"\n")


def main():
    cli=argparse.ArgumentParser()
    cli.add_argument("screens",type=Path)
    cli.add_argument("paired",type=Path)
    cli.add_argument("frames",type=Path)
    cli.add_argument("--out",type=Path,default=ROOT/"review")
    cli.add_argument("--font",default="/System/Library/Fonts/Supplemental/Arial Unicode.ttf")
    args=cli.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    verify_pixels(args.screens,args.out)
    build_board(args.screens,args.out,args.font)
    motion_frames(args.paired,args.frames,args.font)


if __name__=="__main__":
    main()
