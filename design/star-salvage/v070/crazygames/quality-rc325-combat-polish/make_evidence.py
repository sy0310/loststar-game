"""Lay out actual fixed-package frames and label the side-by-side clips."""
import argparse
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
WEAPONS = {
    "blade": ("W05", "旋刃护卫", "成对镰形刃 · 菱形轮毂 · 青色能量芯", (
        ("idle","环绕待机",(769,196,865,292)),
        ("action","真实接触命中",(380,313,478,420)),
    )),
    "shield": ("W06", "离子护盾", "X 型发生器 · 四道护弧 · 格挡与回充", (
        ("idle","护盾就绪",(575,300,706,428)),
        ("action","实际格挡",(575,300,706,428)),
        ("result","冷却结束、实际回充",(575,300,706,428)),
    )),
}
SIDES = (("old","RC3.2.4 B"),("a","RC3.2.5"))


def frames(shots, output, font):
    for weapon,(number,name,subtitle,columns) in WEAPONS.items():
        board = Board(620,font)
        board.header(f"LOSTSHIP  /  RC3.2.5  /  {number}",name,subtitle)
        width = 438 if len(columns)==3 else 668
        for row,(tag,label) in enumerate(SIDES):
            for column,(state,text,box) in enumerate(columns):
                board.shot(shots/f"{tag}-{weapon}-{state}.png",26+column*(width+18),138+232*row,
                    width,186,f"{label} · {text}",box)
        board.text(26,600,"1280×720 运行包 · 同一 QA 场景与时间点 · 局部近邻放大",16,"muted")
        board.image.save(output/f"{weapon}.png",optimize=True)
    board = Board(772,font)
    board.header("LOSTSHIP  /  RC3.2.5  /  SIX WEAPONS","六武器同屏",
                 "混合候选 B/B/A/A/B/B · 两种历史组合保留作为对照")
    for col,(tag,label) in enumerate((("b","RC3.2.4 A"),*SIDES)):
        for row,(phase,title) in enumerate((("action","同场攻击"),("dense","密集敌潮"))):
            board.shot(shots/f"{tag}-six-{phase}.png",26+458*col,138+304*row,442,248,f"{label} · {title}")
    board.text(26,744,"1280×720 运行包 · 合法六武器槽 · 38 敌初始化的隔离 QA",16,"muted")
    board.image.save(output/"six.png",optimize=True)


def headers(output, font):
    for weapon,(number,name,*_) in WEAPONS.items():
        board = Board(58,font)
        board.text(18,4,f"{number}  {name} · 实机动态",18,"ice")
        board.text(18,29,"RC3.2.4 B",18)
        board.text(18+480,29,"RC3.2.5",18)
        board.image.crop((0,0,960,58)).save(output/f"{weapon}-header.png")


if __name__=="__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("screens",type=Path)
    cli.add_argument("--headers",action="store_true")
    cli.add_argument("--font",default=FONT)
    opts = cli.parse_args()
    if opts.headers:
        headers(opts.screens,opts.font)
    else:
        frames(opts.screens,ROOT/"review/media",opts.font)
