"""Cut six independent ImageGen drawings from each source sheet onto UI pixel grids."""
from hashlib import sha256
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
GRIDS = (64, 96, 128, 16, 24, 32)
PALETTES = {16: 18, 24: 25, 32: 34, 64: 46, 96: 58, 128: 74}


def alpha_crop(tile):
    alpha = tile.getchannel("A").point(lambda value: 255 if value >= 192 else 0)
    # The reference files use straight alpha. Exclude the translucent matte and RGB below it.
    box = alpha.getbbox()
    if not box or box[0] < 2 or box[1] < 2 or box[2] > tile.width - 2 or box[3] > tile.height - 2:
        raise ValueError(f"Empty or cut-off drawing: {box}")
    tile.putalpha(alpha)
    return tile.crop(box), box


def rasterize(tile, size):
    extent = size - max(2, round(size * 0.115))
    scale = extent / max(tile.size)
    width, height = (max(1, round(side * scale)) for side in tile.size)
    scaled = tile.resize((width, height), Image.Resampling.NEAREST)
    rgba = list(scaled.getdata())
    solid = Image.new("RGB", (sum(bool(a) for _, _, _, a in rgba), 1))
    solid.putdata([(r, g, b) for r, g, b, a in rgba if a])
    palette = iter(solid.quantize(PALETTES[size], dither=Image.Dither.NONE).convert("RGB").getdata())
    scaled.putdata([(*next(palette), 255) if a else (0, 0, 0, 0) for _, _, _, a in rgba])
    out = Image.new("RGBA", (size, size))
    out.paste(scaled, ((size - width) // 2, (size - height) // 2))
    return out


def make():
    manifest = {}
    for source in sorted((ROOT / "sources").glob("*.png")):
        weapon, version = source.stem.split("-")
        image = Image.open(source)
        if image.mode != "RGBA" or image.width % 3 or image.height % 2:
            raise ValueError(f"Need source alpha and a complete 3×2 sheet: {source}")
        target = ROOT / "review/art" / weapon / version
        target.mkdir(parents=True, exist_ok=True)
        for index, size in enumerate(GRIDS):
            dx, dy = image.width // 3, image.height // 2
            x, y = index % 3 * dx, index // 3 * dy
            cell = (x, y, x + dx, y + dy)
            tile, box = alpha_crop(image.crop(cell))
            icon = rasterize(tile, size)
            out = target / f"{size}.png"
            icon.save(out, optimize=True)
            manifest[f"{weapon}/{version}/{size}"] = {
                "source": str(source.relative_to(ROOT)),
                "sourceCell": cell,
                "sourceAlphaBounds": box,
                "contentBounds": icon.getbbox(),
                "colors": len(icon.getcolors()),
                "sha256": sha256(out.read_bytes()).hexdigest(),
            }
    (ROOT / "art-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    make()
