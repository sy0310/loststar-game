"""Compose an art-first comparison from transparent originals and actual gameplay."""
import argparse
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc321-combat-weapons"))
from make_boards import Board

FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
WEAPONS = {
    "missile": ("W04", "震荡导弹", ("A  单喷口 · 楔形弹头", "B  双喷口 · 重甲弹头"),
                ("missile-0.png", "rack-1.png"), ("发射待机", "实际出弹", "实际命中与爆炸"),
                (575, 279, 871, 461)),
    "blade": ("W05", "旋刃护卫", ("A  三刃 · 圆形轮毂", "B  双刃 · 菱形轮毂"),
              ("blade-0.png", "blade-1.png"), ("环绕待机", "实际接触", "实际接触 · 全屏"),
              (510, 245, 799, 455)),
    "shield": ("W06", "离子护盾", ("A  六段护盾边界", "B  四弧 · X 型发生器"),
               ("shield-0.png", "shield-2.png"), ("护盾可用", "实际格挡", "实际恢复"),
               (563, 307, 717, 435)),
}
VARIANTS = {"old": "RC3.2.3 原版", "a": "RC3.2.4 造型 A", "b": "RC3.2.4 造型 B"}


def weapon_board(key, details, shots, target, font):
    number, name, forms, frames, phases, crop = details
    board = Board(1073, font)
    board.header("LOSTSHIP  /  RC3.2.4  /  " + number, name,
                 "原生像素与实战对照 · 造型 A/B 供主创选择")
    for column, (tag, form) in enumerate(zip(("a", "b"), forms)):
        x = 26 + column * 688
        board.asset(ROOT / "review/art" / key / tag / "128.png", x, 135, 190, 148, 1)
        for index, frame in enumerate(frames):
            board.asset(ROOT / "art/native" / tag / frame, x + 202 + index * 146, 135, 135, 148, 4)
        for grid_index, grid in enumerate((16, 24, 32)):
            board.asset(ROOT / "review/art" / key / tag / f"{grid}.png", x + 497 + grid_index * 58,
                        209, 56, 74, 1)
        board.text(x, 291, form, 19, "ice")
        board.text(x + 202, 291, "原生战斗精灵 4×", 16, "muted")
        board.text(x + 497, 291, "16 / 24 / 32px", 16, "muted")
    for number, (tag, variant) in enumerate(VARIANTS.items()):
        for column, phase in enumerate(("idle", "action", "result")):
            full_blade = key == "blade" and phase == "result"
            fname = f"{tag}-{key}-{'action' if full_blade else phase}.png"
            board.shot(shots / fname, 26 + column * 458, 325 + number * 239, 444, 191,
                       f"{variant} · {phases[column]}", None if full_blade else
                       (354, 289, 517, 432) if key == "blade" and phase == "action" else
                       (738, 171, 895, 306) if key == "blade" else crop)
    board.text(27, 1044, "画面来自相同场景的真实运行包 · 停帧截图和透明 PNG 原图可在审核页打开", 17, "muted")
    board.image.save(target / f"{key}.png", optimize=True)


def combined_board(shots, target, font):
    board = Board(762, font)
    board.header("LOSTSHIP  /  RC3.2.4  /  SIX WEAPONS", "六武器同屏",
                 "W01–W03 已签收 · W04–W06 分别加载 A/B · 使用现有六槽上限")
    for column, (tag, label) in enumerate(VARIANTS.items()):
        x = 26 + 458 * column
        board.shot(shots / f"{tag}-six-action.png", x, 138, 444, 249, label + " · 同时攻击")
        board.shot(shots / f"{tag}-six-dense.png", x, 440, 444, 249, label + " · 密集敌潮")
    board.text(27, 736, "1280 × 720 运行画面 · 同条件隔离 QA 场景", 17, "muted")
    board.image.save(target / "six-weapons.png", optimize=True)


def headers(output, font):
    for key, (number, name, *_) in WEAPONS.items():
        board = Board(64, font)
        board.text(23, 4, f"{number}  {name}   ·   实战录像", 21, "ice")
        for index, label in enumerate(VARIANTS.values()):
            board.text(23 + 420 * index, 34, label, 19)
        board.image.crop((0, 0, 1260, 64)).save(output / f"{key}-header.png")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("screens", type=Path)
    parser.add_argument("--font", default=FONT)
    parser.add_argument("--headers", action="store_true")
    args = parser.parse_args()
    if args.headers:
        headers(args.screens, args.font)
        return
    target = ROOT / "review/boards"
    target.mkdir(parents=True, exist_ok=True)
    for key, details in WEAPONS.items():
        weapon_board(key, details, args.screens, target, args.font)
    combined_board(args.screens, target, args.font)


if __name__ == "__main__":
    main()
