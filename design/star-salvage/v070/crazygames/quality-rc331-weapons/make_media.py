"""Assemble paired captures; all battle pixels come from the actual packages."""
import argparse
import json
from pathlib import Path
import sys
from PIL import Image, ImageChops

ROOT=Path(__file__).resolve().parent
PRIOR=ROOT.parent/"quality-rc327-weapons"
sys.path.insert(0,str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
ITEMS={
    "prism":("W07","折跃棱镜","已签收 A 版图标与主体 · 复审攻击动态"),
    "gravity":("W08","引力锚","锁定三爪锚体 · 实际边界与向心收束"),
    "repairpod":("W09","自动维修舱","金属外壳、嵌入电池与挂载座 · 保留已签收修复脉冲"),
}
TAGS=(("old","RC3.2.10 B"),("a","RC3.2.11"))


def compared(trace):
    prism=trace["old-prism"]["sequence"]
    launch=prism[0]["frame"]
    hit=next(row["frame"] for row in prism if row["damage"]>0)
    well=trace["old-gravity"]["sequence"][0]["frame"]
    fail=trace["old-repairpod"]["sequence"][0]["frame"]
    restored=next(row["frame"] for row in trace["old-repairpod"]["sequence"] if row["hp"]==100)
    return {
        "prism": [(launch,"晶弹出射"), (min(launch+3,hit-1),"实际飞行"), (hit+2,"真实命中")],
        "gravity": [(well+1,"首次脉冲"), (well+8,"场内收束"), (well+16,"下一次脉冲")],
        "repairpod": [(fail-2,"满血待机"), (fail+16,"实际回充"), (restored+8,"满血复位")],
    }


def build(shots,font):
    trace=json.loads((shots/"capture-chrome.json").read_text())["samples"]
    for key in (*ITEMS,"mix1","mix2","dense","approved"):
        assert trace["old-"+key]==trace["a-"+key],key
    assert trace["old-gravity"]["pull"]["closest"]<trace["old-gravity"]["pull"]["start"]
    protected=["approved-action","prism-idle"]
    if (shots/"locked-chrome.json").exists():
        protected.extend(f"{weapon}-{state}" for weapon in ("cannon","drone","arc","missile","blade","shield","approved")
                         for state in ("idle","action") if f"{weapon}-{state}" not in protected)
    for frozen in protected:
        old,new=[Image.open(shots/f"{tag}-{frozen}.png").convert("RGB").crop((275,150,1000,605)) for tag,_ in TAGS]
        assert ImageChops.difference(old,new).getbbox() is None,frozen
    (ROOT/"review/tests/locked-pixels.json").write_text(json.dumps({
        "cases":protected,"crop":[275,150,1000,605],"differingPixels":0,
        "pairedEventScenes":list(ITEMS),"pairedOtherScenes":["mix1","mix2","dense","approved"],
        "basicPull":trace["a-gravity"]["pull"],
    },indent=2)+"\n")

    media=ROOT/"review/media"
    phases=compared(trace)
    for key,(number,name,subtitle) in ITEMS.items():
        board=Board(950,font)
        board.header("LOSTSHIP / RC3.2.11 / "+number,name,subtitle)
        signed=PRIOR/f"review/art/{key}/a/128.png"
        archive=ROOT.parent/"quality-rc328-rework/art/raw"
        if key=="prism":
            old=PRIOR/"art/native/a/crystal-0.png"
            new=ROOT/"art/raw/crystal-0.png"
        else:
            old=archive/f"{key}-0.png"
            new=old if key=="gravity" else ROOT/"art/raw/repairpod-0.png"
        subject="晶弹" if key=="prism" else "俯视原画"
        for index,(src,label,multiplier) in enumerate(((signed,"已签收 A 版 UI 原图（128px）",1),
            (old,f"基线{subject}（3×）",3),(new,f"候选{subject}（3×）",3))):
            x=26+458*index
            board.asset(src,x,132,444,186,multiplier)
            board.text(x+12,326,label,18,"ice")
        for r,(tag,label) in enumerate(TAGS):
            for c,(frame,phase) in enumerate(phases[key]):
                crop=None
                if key=="prism":
                    crop=((30,0,150,156),(56,0,210,150),(154,161,240,243))[c]
                elif key=="repairpod":
                    crop=(46,38,166,117)
                x=26+c*458
                board.shot(shots/f"{tag}-{key}/{frame:04d}.png",x,374+r*270,444,220,
                    f"{label} · {phase}",crop)
        board.text(26,919,"实际运行包 Canvas · 同种子、同模拟时点 · 隔离 QA 夹具",16,"muted")
        board.image.save(media/f"{key}.png",optimize=True)
        panel=330 if key=="repairpod" else 420
        header=Image.new("RGB",(panel*2,54),"#101725")
        for i,(_,label) in enumerate(TAGS):
            bar=Board(54,font)
            bar.text(14,14,label,22,"ice")
            header.paste(bar.image.crop((0,0,panel,54)),(i*panel,0))
        header.save(shots/f"{key}-header.png")

    board=Board(830,font)
    board.header("LOSTSHIP / RC3.2.11 / MIXED","合法六槽混装",
        "两组各六件武器，合计涵盖九件 · 同一真实运行时点")
    for row,(key,description) in enumerate((("mix1","主炮 / 无人机 / 电弧 + 棱镜 / 引力锚 / 维修舱"),
        ("mix2","导弹 / 旋刃 / 护盾 + 棱镜 / 引力锚 / 维修舱"))):
        board.text(27,138+343*row,description,19,"ice")
        for col,(tag,label) in enumerate(TAGS):
            board.shot(shots/f"{tag}-{key}-action.png",26+688*col,169+343*row,667,284,label)
    board.image.save(media/"mixed.png",optimize=True)

    if (shots/"cofire-chrome.json").exists():
        board=Board(573,font)
        board.header("LOSTSHIP / RC3.2.11","电弧、棱镜与引力锚同场","同种子 · 同一实际出手时点")
        for col,(tag,label) in enumerate(TAGS):
            board.shot(shots/f"{tag}-cofire.png",26+688*col,142,667,347,label,(520,134,1015,448))
        board.image.save(media/"cofire.png",optimize=True)


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("shots",type=Path)
    cli.add_argument("--font",default=FONT)
    args=cli.parse_args()
    build(args.shots,args.font)
