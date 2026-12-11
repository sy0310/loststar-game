"""Pair the same real-render frames from the locked baseline and both alternatives."""
import argparse
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board
from PIL import Image

FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
LABELS = (("old","RC3.2.5 签收基线"),("a","A · 姿态与轨迹"),("b","B · 连续切光"))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("replay", type=Path)
    parser.add_argument("--font", default=FONT)
    args = parser.parse_args()
    source = args.replay
    with (source/"blade-replay.json").open() as file:
        trace = json.load(file)["old"]
    px,py = trace["center"]
    near = next(hit for hit in trace["contactLog"] if hit["time"] > 95 and hit["x"]>px+150 and abs(hit["y"]-py)<30)
    hit_frame = round((near["time"]-94+.065)*30)
    board = Board(941,args.font)
    board.header("LOSTSHIP  /  RC3.2.6  /  W05","旋刃护卫 · 攻击动态",
                 "同一真实运行画面时点 · 原版与候选 A/B · 已签收轮廓沿用")
    for column,(tag,label) in enumerate(LABELS):
        x = 26+column*458
        report = source/tag
        board.shot(report/"0020.png",x,139,442,412,label+" · 实际环绕")
        board.shot(report/f"{hit_frame:04d}.png",x,609,442,268,label+" · 真实接触后", (308,153,430,278))
    board.text(26,917,"局部放大采用近邻取样 · 攻击事件以实际碰撞命中日志核对",16,"muted")
    media = ROOT/"review/media"
    media.mkdir(parents=True,exist_ok=True)
    board.image.save(media/"blade.png",optimize=True)
    for width,name in ((432,"orbit"),(372,"contact")):
        header = Image.new("RGB",(width*3,52),"#101725")
        for col,(_,label) in enumerate(LABELS):
            block = Board(52,args.font)
            block.text(15,13,label,20,"ice")
            header.paste(block.image.crop((0,0,width,52)),(width*col,0))
        header.save(source/(name+"-header.png"))


if __name__=="__main__":
    main()
