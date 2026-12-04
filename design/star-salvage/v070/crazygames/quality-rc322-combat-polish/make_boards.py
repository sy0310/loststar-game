"""Build three annotated comparison boards from fixed-package gameplay captures."""
import argparse
import importlib.util
import json
from pathlib import Path

from PIL import Image, ImageChops

ROOT=Path(__file__).resolve().parent
PREVIOUS=ROOT.parent/"quality-rc321-combat-weapons"
spec=importlib.util.spec_from_file_location("boards",PREVIOUS/"make_boards.py")
boards=importlib.util.module_from_spec(spec)
spec.loader.exec_module(boards)
Board=boards.Board
ICON=ROOT.parent/"quality-rc32-weapons/review/art/arc/a/128.png"


def coil(screens,out,font):
    b=Board(1076,font)
    b.header("LOSTSHIP  /  RC3.2.2  /  W03","电弧线圈 · 舰侧挂载精修",
             "定稿 A 图标 · 双叉电极、横置铜绕组与紫色绝缘件在顶视实战中对应")
    for x,file,label,scale in (
        (26,ICON,"签收原图 A · 128px",1),
        (236,PREVIOUS/"art/native/rc321_arc-0.png","RC3.2.1 · 原生线圈 4×",4),
        (446,ROOT/"art/native/rc321_arc-0.png","RC3.2.2 · 原生线圈 4×",4),
        (656,ROOT/"art/native/rc322_arc_saddle-0.png","舰体固定底座 6×",6),
    ):
        b.asset(file,x,142,193,157,scale)
        b.text(x+4,305,label,19,"muted")
    b.panel(869,142,513,157)
    b.text(889,161,"收窄线圈，露出电极开口",25,"ice")
    b.text(889,207,"底座随舰体固定，上方线圈沿原姿态转动。",20)
    b.text(889,240,"同一攻击事件沿原链路放电。",20)
    for i,(version,label) in enumerate((("rc32","RC3.2.1 · 旧挂载"),("rc321","RC3.2.2 · 新挂载"))):
        b.shot(screens/f"{version}-arc-idle.png",26+686*i,354,663,296,label,(568,316,742,417))
    for i,(version,label) in enumerate((("rc32","RC3.2.1 · 原放电"),("rc321","RC3.2.2 · 复核放电"))):
        b.shot(screens/f"{version}-arc-many.png",26+686*i,705,663,300,label,(552,211,1078,552))
    b.text(26,1050,"同一 1280 × 720 隔离 QA 布置实机 · 局部以最近邻方式放大",17,"muted")
    b.image.save(out/"01-w03-coil.png",optimize=True)


def mixed(screens,out,font):
    b=Board(1002,font)
    b.header("LOSTSHIP  /  RC3.2.2  /  COMBAT","三武器综合协调",
             "收敛 W03 舰侧轮廓，画面中保留主炮、护航机和电弧各自的识别空间")
    for i,(version,label) in enumerate((("rc32","RC3.2.1 · 原三武器组合"),("rc321","RC3.2.2 · 新三武器组合"))):
        b.shot(screens/f"{version}-mixed-fire.png",26+686*i,141,663,318,label,(427,214,997,503))
    b.shot(screens/"rc321-mixed-many.png",26,526,663,365,"新版 · 38 敌机同屏")
    b.shot(screens/"rc321-normal-combined.png",712,526,663,365,"普通新档 · 正常选卡获得三武器")
    b.text(26,955,"同条件场景用于比较外观，右下保留正常游玩记录。",19,"muted")
    b.image.save(out/"02-combined.png",optimize=True)


def interface(screens,archive,out,font):
    b=Board(962,font)
    b.header("LOSTSHIP  /  RC3.2.2  /  UI","图标与实战对应",
             "B / B / A 保持原定稿 · 装备档案可查看三件基础武器的真实战斗外观")
    b.shot(screens/"rc321-mixed-cards.png",26,142,663,375,"普通选卡")
    b.shot(archive/"archive-arc-1280.png",712,142,663,375,"W03 图鉴 · 开启实战外观与攻击")
    b.panel(26,566,1349,350)
    b.shot(screens/"rc321-mixed-many.png",45,590,390,98,"实际 HUD",(8,86,304,155))
    b.asset(ICON,484,592,180,142,1)
    b.text(493,743,"签收图标 A",19,"ice")
    b.shot(screens/"rc321-arc-fire.png",709,586,645,278,"电极与铜绕组 · 新版实机",(575,286,850,440))
    b.text(45,787,"两级识别",25)
    b.text(45,837,"HUD 快速辨认，图鉴并排核对对应的实战模型。",20,"muted")
    b.image.save(out/"03-ui-parity.png",optimize=True)



def verify_locked_pixels(screens,out):
    crop=(350,150,1060,575)
    scenes=("cannon-idle","cannon-charge","cannon-fire","drone-idle","drone-fire","drone-many")
    differences={}
    for scene in scenes:
        old,new=(Image.open(screens/f"{version}-{scene}.png").convert("RGB").crop(crop)
                 for version in ("rc32","rc321"))
        box=ImageChops.difference(old,new).getbbox()
        assert box is None, (scene,box)
        differences[scene]=box
    (out.parent/"locked-pixels.json").write_text(json.dumps({
        "baseline":"RC3.2.1","candidate":"RC3.2.2","crop":crop,"differences":differences
    },indent=2)+"\n")


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("screens",type=Path)
    parser.add_argument("archive",type=Path)
    parser.add_argument("--output",type=Path,default=ROOT/"review/boards")
    parser.add_argument("--font",default="/System/Library/Fonts/Supplemental/Arial Unicode.ttf")
    args=parser.parse_args()
    args.output.mkdir(exist_ok=True,parents=True)
    verify_locked_pixels(args.screens,args.output)
    coil(args.screens,args.output,args.font)
    mixed(args.screens,args.output,args.font)
    interface(args.screens,args.archive,args.output,args.font)


if __name__=="__main__":
    main()
