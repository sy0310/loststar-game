"""Prepare real-runtime comparison boards with separately inspectable source assets."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

WEAPONS={
    "prism":("W07","折跃棱镜","A 双叉单晶 · B 三棱折射架", 16, 420),
    "gravity":("W08","引力锚","A 三爪约束环 · B 四角引力笼", 26, 420),
    "repairpod":("W09","自动维修舱","A 方舱双机械臂 · B 环舱双机械臂", 30, 330),
}
TAGS=(("old","RC3.2.6 已签收基线"),("a","RC3.2.7 A"),("b","RC3.2.7 B"))


def build(fixtures,font):
    media=ROOT/"review/media"
    for key,(number,name,subtitle,frame,panel) in WEAPONS.items():
        board=Board(733,font)
        board.header(f"LOSTSHIP  /  RC3.2.7  /  {number}",name,subtitle)
        for col,tag in enumerate(("a","b")):
            x=26+col*688
            board.asset(ROOT/f"review/art/{key}/{tag}/128.png",x,135,185,176,1)
            board.asset(ROOT/f"art/native/{tag}/{key}-0.png",x+197,135,158,176,3)
            for small,grid in enumerate((16,24,32)):
                board.asset(ROOT/f"review/art/{key}/{tag}/{grid}.png",x+366+small*79,219,66,92,1)
            board.text(x,318,tag.upper()+" · 128px 透明原图",18,"ice")
            board.text(x+198,318,"独立俯视精灵 3×",17,"muted")
            board.text(x+368,318,"HUD 16 / 24 / 32px",17,"muted")
        for col,(tag,label) in enumerate(TAGS):
            x=26+col*458
            crop=(45,40,160,106) if key=="repairpod" else None
            board.shot(fixtures/f"{tag}-{key}/{frame:04d}.png",x,362,445,305,label+" · 真实技能状态",crop)
        board.text(27,706,"静帧来自同种子、同一技能演算时点 · 运行包隔离 QA",16,"muted")
        board.image.save(media/f"{key}.png",optimize=True)
        header=Image.new("RGB",(panel*3,54),"#101725")
        for col,(_,label) in enumerate(TAGS):
            block=Board(54,font)
            block.text(17,14,label,20,"ice")
            header.paste(block.image.crop((0,0,panel,54)),(col*panel,0))
        header.save(fixtures/f"{key}-header.png")

    board=Board(800,font)
    board.header("LOSTSHIP  /  RC3.2.7  /  MIXED","合法六槽混装",
                 "两组各六件武器，合计覆盖九种基础武器")
    groups=(("mix1","主炮 / 无人机 / 电弧 + 棱镜 / 引力 / 维修"),
            ("mix2","导弹 / 旋刃 / 护盾 + 棱镜 / 引力 / 维修"))
    for row,(name,label) in enumerate(groups):
        board.text(27,138+321*row,label,19,"ice")
        for col,(tag,variant) in enumerate(TAGS):
            board.shot(fixtures/f"{tag}-{name}-action.png",26+col*458,166+321*row,445,250,variant)
    board.image.save(media/"mixed.png",optimize=True)
    originals=[Image.open(fixtures/f"{tag}-approved-action.png").convert("RGB") for tag,_ in TAGS]
    protected=(275,150,1000,605)
    for candidate in originals[1:]:
        assert ImageChops.difference(originals[0].crop(protected),candidate.crop(protected)).getbbox() is None
    (ROOT/"review/tests/approved-pixels.json").write_text(json.dumps({
        "approvedCombination": ["cannon","drone","arc","missile","blade","shield"],
        "crop":protected,"candidatesWithZeroDifferentPixels":2,
    },indent=2)+"\n")


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("fixtures",type=Path)
    cli.add_argument("--font",default="/System/Library/Fonts/Supplemental/Arial Unicode.ttf")
    args=cli.parse_args()
    build(args.fixtures,args.font)
