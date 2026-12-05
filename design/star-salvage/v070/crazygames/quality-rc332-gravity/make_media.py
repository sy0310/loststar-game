"""Compare the W08 field from synchronized actual game recordings."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

TAGS = (("old","RC3.2.11 基线"),("a","RC3.2.12 候选"))
FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"


def main(shots, font):
    report = json.loads((shots/"capture-chrome.json").read_text())["samples"]
    for scene in ("prism","gravity","repairpod","mix1","mix2","dense","approved"):
        assert report[f"old-{scene}"] == report[f"a-{scene}"], scene
    gravity = report["old-gravity"]
    first = gravity["sequence"][0]["frame"]
    assert gravity["pull"]["closest"] < gravity["pull"]["start"]
    cases = [f"{weapon}-{phase}" for weapon in ("prism","repairpod","approved","cannon","drone","arc","missile","blade","shield")
             for phase in ("idle","action")]
    assert (shots/"locked-chrome.json").exists()
    crop = (275,150,1000,605)
    for scene in cases:
        before, after = [Image.open(shots/f"{tag}-{scene}.png").convert("RGB").crop(crop) for tag,_ in TAGS]
        assert ImageChops.difference(before,after).getbbox() is None, scene
    media = ROOT/"review/media"
    (ROOT/"review/tests/paired-pixels.json").write_text(json.dumps({
        "protectedScenes":cases,"crop":crop,"differingPixels":0,
        "radius":gravity["events"]["firstWell"][2],"actualPull":gravity["pull"],
    },indent=2)+"\n")

    board = Board(898,font)
    board.header("LOSTSHIP / RC3.2.12 / W08","引力锚 · 技能动态","实际作用边界、压力弧收束与敌机拉近")
    ui = ROOT.parent/"quality-rc327-weapons/review/art/gravity/a/128.png"
    anchor = ROOT.parent/"quality-rc328-rework/art/raw/gravity-0.png"
    board.asset(ui,26,131,211,130,1)
    board.asset(anchor,258,131,211,130,2)
    board.text(31,267,"已签收 A 版 UI",18,"ice")
    board.text(262,267,"已签收 59px 锚体（2×）",18,"ice")
    board.text(520,157,"细刻线标记真实范围 · 橙铜与淡紫弧纹向锚心移动",25,"ice")
    board.text(520,207,"本次真实半径 92 · 同一敌机从约 75.69 被拉至中心",21,"muted")
    for row,(tag,version) in enumerate(TAGS):
        for col,(frame,phase) in enumerate(((first,"首次触发"),(first+3,"压力弧内收"),(first+6,"抵达锚心前"))):
            board.shot(shots/f"{tag}-gravity/{frame:04}.png",26+col*458,302+row*277,444,233,
                       f"{version} · {phase}",(60,61,327,279))
    board.text(26,871,"同种子、同模拟采样时点 · 运行包 Canvas · 固定条件 QA",16,"muted")
    board.image.save(media/"gravity.png",optimize=True)

    header = Board(54,font)
    for i,(_,label) in enumerate(TAGS):
        header.text(18 + i*420,13,label,21,"ice")
    header.image.crop((0,0,840,54)).save(shots/"gravity-header.png")

    if (shots/"gravity-draw.json").exists():
        board = Board(546,font)
        board.header("LOSTSHIP / RC3.2.12 / W08","引力场与电弧、护盾同场","实机同一时点 · 场内收束与舰体护盾分开呈现")
        for col,(tag,label) in enumerate(TAGS):
            board.shot(shots/f"{tag}-cofire.png",26+688*col,135,667,353,label,(476,226,1064,546))
        board.image.save(media/"cofire.png",optimize=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("shots",type=Path)
    parser.add_argument("--font",default=FONT)
    args=parser.parse_args()
    main(args.shots,args.font)
