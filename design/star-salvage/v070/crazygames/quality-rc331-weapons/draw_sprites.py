"""Original native-pixel W07 effect cels and W09 chassis over the existing arm animation."""
from hashlib import sha256
import json
from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
POD = ROOT.parent / "quality-rc328-rework/art/raw"
INK, SHADOW, STEEL, LIGHT = "#171923", "#2c3540", "#657481", "#d1d6cd"
COPPER, BRONZE = "#c08e63", "#694e44"
GLASS, DAWN, LILAC, ULTRAVIOLET = "#fff1d7", "#ffb5d9", "#b693f2", "#4c387b"


def crystal(frame):
    image = Image.new("RGBA", (21, 29))
    d = ImageDraw.Draw(image)
    d.polygon([(10, 1),(15, 5),(18, 11),(15, 19),(11, 27),(6, 25),(2, 15),(4, 8)], fill="#2d204d")
    d.polygon([(10, 2),(14, 6),(16, 10),(12, 19),(10, 25),(6, 22),(4, 15),(5, 9)], fill=ULTRAVIOLET)
    d.polygon([(10, 2),(11, 13),(5, 20),(4, 13),(7, 6)], fill=LILAC)
    d.polygon([(10, 2),(14, 6),(16, 10),(11, 13)], fill=DAWN)
    d.polygon([(10, 3),(11, 12),(8, 17),(6, 13)], fill=GLASS)
    d.line([(14, 7),(15, 11),(11, 18),(11, 22)], fill="#da9ffc")
    d.line([(5, 14),(5, 18),(8, 23)], fill="#7b65c9")
    d.line([(8, 9),(9, 5),(10, 4)], fill="#fff")
    d.polygon([(11, 13),(13, 12),(11, 19),(9, 21)], fill=("#fbc7df", "#e7b0f4")[frame])
    return image


def fleck(d, center, heading, length, core):
    size = max(2, length // 2)
    def pos(dx, dy):
        return (round(center[0]+dx*cos(heading)-dy*sin(heading)),
                round(center[1]+dx*sin(heading)+dy*cos(heading)))
    d.polygon([pos(-size, -1),pos(0, -size),pos(size, -1),pos(1, size),pos(-2, size-1)], fill=ULTRAVIOLET)
    d.polygon([pos(-size, -1),pos(0, -size),pos(size, -1),pos(-1, 1)], fill=core)
    d.line((pos(0,-size),pos(-1,1),pos(-2,size-1)), fill=GLASS if length>4 else LILAC)


def shard(frame):
    image = Image.new("RGBA", (13, 13))
    fleck(ImageDraw.Draw(image), (6,6), (-.36,.48)[frame], 5, (LILAC, DAWN)[frame])
    return image


def flash(frame, impact):
    radius = 26 if impact else 15
    image = Image.new("RGBA", (radius*2+1, radius*2+1))
    d = ImageDraw.Draw(image)
    vectors = ((-.3,9), (1.09,7), (2.55,8), (3.9,7), (5.02,9)) if impact else (
        (-.84,5),(2.63,7),(4.58,6))
    for i, (heading, length) in enumerate(vectors):
        distance = (7+frame*4+i%3) if impact else (3+frame*2)
        x = radius+round(cos(heading)*distance)
        y = radius+round(sin(heading)*distance)
        fleck(d, (x,y), heading+pi/2, max(3,length-frame//2), (DAWN,LILAC,GLASS)[i%3])
        if impact and frame in (1,2):
            d.point((x+round(cos(heading)*4),y+round(sin(heading)*4)),fill=DAWN)
    if frame==0:
        d.polygon([(radius,radius-3),(radius+2,radius),(radius,radius+3),(radius-2,radius)],fill=GLASS)
    return image


def repairpod(frame):
    old = Image.open(POD / f"repairpod-{frame}.png").convert("RGBA")
    image = Image.new("RGBA", (55,39))
    d = ImageDraw.Draw(image)
    # Recessed structural tongue towards the port hardpoint.
    d.polygon([(30,12),(42,12),(48,14),(54,14),(54,20),(48,20),(42,25),(29,24)], fill=INK)
    d.polygon([(31,14),(41,13),(47,16),(53,15),(53,18),(46,19),(41,23),(31,23)], fill=SHADOW)
    d.line([(36,14),(41,14),(47,17),(52,16)], fill=LIGHT)
    d.line([(34,22),(41,21),(46,18),(51,18)], fill=BRONZE, width=2)
    image.alpha_composite(old.crop((37,0,55,39)), (37,0))
    # Machined cowl with inset pack, exhaust vents, and the two original arm roots.
    d.polygon([(1,13),(6,7),(15,4),(32,5),(40,10),(41,26),(35,34),(13,36),(7,33),(2,28)], fill=INK)
    d.polygon([(3,14),(8,8),(16,6),(31,7),(38,11),(39,24),(34,32),(13,34),(8,31),(4,26)], fill=SHADOW)
    d.polygon([(5,13),(9,9),(16,7),(29,8),(34,10),(30,13),(13,13),(8,17),(5,18)], fill=STEEL)
    d.line([(6,13),(11,9),(16,8),(27,9)],fill=LIGHT)
    d.line([(14,11),(28,11),(32,10)],fill=COPPER)
    d.polygon([(5,18),(8,16),(13,18),(13,29),(10,31),(7,28),(5,25)],fill="#424c54")
    for y in (19,22,25):
        d.line((6,y,10,y-1),fill=INK)
        d.point((7,y+1),fill=STEEL)
    d.polygon([(13,14),(18,12),(29,13),(34,17),(33,24),(29,28),(15,28),(12,24)],fill=INK)
    d.polygon([(15,16),(19,14),(27,15),(31,17),(31,22),(27,25),(17,25),(14,22)],fill="#1a5149")
    d.polygon([(17,17),(20,15),(27,16),(29,18),(28,21),(25,23),(17,22)],fill=("#469f7d","#4eb28a","#70d2a2","#55be91")[frame])
    d.line((19,17,26,17),fill=("#96d7ac","#bdeecb","#e0f5d8","#b5eec2")[frame])
    d.line((17,22,27,23),fill="#308565")
    for x in (18,24,28):
        d.line((x,16,x-1,22),fill="#456f61")
    d.polygon([(10,30),(14,28),(19,29),(27,28),(33,26),(35,28),(31,32),(14,33)],fill=STEEL)
    d.line([(13,31),(17,32),(25,31),(30,29)],fill=LIGHT)
    d.line((18,30,24,30),fill=BRONZE)
    for x,y in ((11,13),(10,28),(30,27)):
        d.point((x,y),fill=COPPER)
    for side in (-1,1):
        y=19+side*9
        d.polygon([(34,y-3),(38,y-3),(40,y),(38,y+3),(34,y+3),(32,y)],fill=INK)
        d.polygon([(34,y-2),(38,y-2),(39,y),(37,y+2),(34,y+2),(33,y)],fill=BRONZE)
        d.line((34,y-1,37,y-1),fill=COPPER)
        d.point((36,y),fill=STEEL)
    return image


def main():
    definitions = (
        ("rc327_crystal", "crystal", crystal, 2, (10,14), .72, 62),
        ("rc329_shard", "shard", shard, 2, (6,6), .65, 48),
        ("rc329_launch", "launch", lambda frame: flash(frame,False), 4, (15,15), .84, 48),
        ("rc329_impact", "impact", lambda frame: flash(frame,True), 4, (26,26), .89, 48),
        ("rc328_repairpod", "repairpod", repairpod, 4, (24,19), .59, 60),
    )
    catalog = {}
    for asset_id,name,draw,count,anchor,scale,duration in definitions:
        frames = [draw(i) for i in range(count)]
        width,height = frames[0].size
        atlas = Image.new("RGBA",(width*count,height))
        rows = []
        for i,frame in enumerate(frames):
            assert frame.getpixel((0,0))[3] == 0
            atlas.paste(frame,(i*width,0))
            frame.save(ROOT/f"art/raw/{name}-{i}.png",optimize=True)
            rows.append({"x":i*width,"y":0,"width":width,"height":height,
                         "anchor":anchor,"bounds":frame.getbbox(),"durationMs":duration})
        target = ROOT/f"art/sheets/{name}@2x.png"
        atlas.resize((atlas.width*2,atlas.height*2),Image.Resampling.NEAREST).save(target,optimize=True)
        catalog[asset_id] = {"src":f"./assets/rc331/{target.name}","nativeSize":atlas.size,"kind":"effect",
            "drawScale":scale,"frames":rows,"anchors":{},"sha256":sha256(target.read_bytes()).hexdigest()}
    (ROOT/"art/sheets/catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__ == "__main__":
    main()
