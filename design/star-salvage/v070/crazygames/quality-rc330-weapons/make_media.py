"""Compare W09 candidates using synchronized captures from the running game."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc321-combat-weapons"))
from make_boards import Board

FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
TAGS = (("old", "RC3.2.9 基线"), ("a", "A · 机械臂维修"), ("b", "B · 修复能量脉冲"))
CROP = (44, 36, 176, 124)


def assert_same_pixels(files, crop):
    images = [Image.open(path).convert("RGB").crop(crop) for path in files]
    assert all(ImageChops.difference(images[0], other).getbbox() is None for other in images[1:]), files


def build(shots, font):
    trace = json.loads((shots / "capture-chrome.json").read_text())["samples"]
    for scene in ("prism", "gravity", "repairpod", "mix1", "mix2", "dense", "approved"):
        assert trace["old-" + scene] == trace["a-" + scene] == trace["b-" + scene], scene

    locked = ["prism-idle", "prism-action", "gravity-action", "repairpod-idle", "approved-action"]
    if (shots / "locked-chrome.json").exists():
        locked.extend(f"{weapon}-{phase}" for weapon in ("cannon", "drone", "arc", "missile", "blade", "shield")
                      for phase in ("idle", "action"))
    bounds = (275, 150, 1000, 605)
    for scene in locked:
        assert_same_pixels([shots / f"{tag}-{scene}.png" for tag, _ in TAGS], bounds)

    draws = json.loads((shots / "repair-draw.json").read_text())["ordinary"]
    mechanical, pulse = draws["mechanical"], draws["pulse"]
    assert mechanical["actualRestored"] == pulse["actualRestored"]
    idle = mechanical["firstRecoveringFrame"] - 2
    full = mechanical["fullHullFrame"] + 16
    welding = {row["frame"] for row in mechanical["samples"] if any(draw[0] == "rc330_spark" for draw in row["items"])}
    contacting = {row["frame"] for row in pulse["samples"] if any(draw[0] == "rc330_patch" for draw in row["items"])}
    active = min(frame for frame in welding & contacting if frame > idle + 21)
    phases = ((idle, "满血待机"), (active, "实际回血中"), (full, "满血收回后"))
    for frame in (idle, full):
        assert_same_pixels([shots / f"{tag}-repairpod/{frame:04d}.png" for tag, _ in TAGS], CROP)

    info = {"lockedScenes": locked, "bounds": bounds, "differingPixels": 0,
            "idleAndFullFramesIdentical": [idle, full], "activeFrame": active,
            "actualRestored": mechanical["actualRestored"]}
    (ROOT / "review/tests/paired-pixels.json").write_text(json.dumps(info, indent=2) + "\n")

    board = Board(1054, font)
    board.header("LOSTSHIP / RC3.2.10 / W09", "自动维修舱 · 修复动态",
                 "同一实际受伤事件 · 同一模拟时点 · 所有版本恢复 1.3676 船体值")
    assets = (
        (ROOT.parent / "quality-rc327-weapons/review/art/repairpod/a/128.png", 1, "已签收 A 版 UI 原图"),
        (ROOT.parent / "quality-rc328-rework/art/raw/repairpod-0.png", 2, "原战斗待机像素（2×）"),
        (ROOT / "art/raw/clamp-1.png", 6, "A · 金属夹头（6×）"),
        (ROOT / "art/raw/dose-0.png", 6, "B · 修复能量（6×）"),
    )
    for i, (source, scale, label) in enumerate(assets):
        x = 26 + i * 237
        board.asset(source, x, 128, 218, 130, scale)
        board.text(x + 4, 262, label, 17, "ice")
    board.text(990, 159, "98.63 → 100 船体值", 25, "ice")
    board.text(990, 197, "修复结束后回到原待机帧", 20, "muted")
    for row, (tag, label) in enumerate(TAGS):
        for col, (frame, phase) in enumerate(phases):
            board.shot(shots / f"{tag}-repairpod/{frame:04d}.png",
                       26 + 458 * col, 296 + row * 239, 444, 194, f"{label} · {phase}", CROP)
    board.text(26, 1026, "实际游戏 Canvas · 局部近邻放大 · 固定条件 QA", 16, "muted")
    board.image.save(ROOT / "review/media/repairpod.png", optimize=True)

    header = Board(54, font)
    for i, (_, label) in enumerate(TAGS):
        header.text(18 + i * 330, 13, label, 21, "ice")
    header.image.crop((0, 0, 990, 54)).save(shots / "repair-header.png")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("shots", type=Path)
    parser.add_argument("--font", default=FONT)
    args = parser.parse_args()
    build(args.shots, args.font)
