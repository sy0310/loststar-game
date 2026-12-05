"""Independent pixel masters for the third batch seen from the live top-down camera."""
from hashlib import sha256
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
INK = "#1c1430"
ARMOR = "#4d3e71"
ALLOY = "#8b7eae"
STEEL = "#c2bdd7"
WHITE = "#f8e9ef"
GOLD = "#df9e65"
PINKS = ("#66216d", "#9b348a", "#e466ba", "#ffa6e3", "#fff0fa")
VIOLETS = ("#26183f", "#473269", "#8166bb", "#a79ee5", "#ddcfff")
GREENS = ("#125351", "#248777", "#47cda1", "#a0f4c9", "#e6ffe6")


def prism(tag, phase):
    img = Image.new("RGBA", (33,33))
    p = ImageDraw.Draw(img).polygon
    if tag == "a":
        for side in (-1,1):
            def jaw(color, pts):
                p([(16+side*x,y) for x,y in pts], fill=color)

            jaw(INK,[(6,2),(11,4),(15,9),(15,23),(11,29),(5,31),(6,25),(9,20),(9,13)])
            jaw(ARMOR,[(7,4),(12,6),(14,10),(14,22),(10,28),(6,30),(8,23),(10,18),(10,12)])
            jaw(STEEL,[(6,4),(10,5),(13,9),(13,13),(11,12),(8,7)])
            jaw(ALLOY,[(10,23),(13,20),(13,23),(10,27),(7,29),(8,26)])
            jaw(GOLD,[(10,16),(12,15),(12,18),(10,19)])
            jaw("#7bceda",[(11,10),(12,11),(12,13),(11,12)])
            jaw(INK,[(10,22),(12,21),(12,22),(10,24)])
        p([(16,2),(24,12),(23,22),(16,30),(9,22),(8,13)],fill=INK)
        p([(16,4),(22,13),(21,21),(16,28),(11,21),(10,13)],fill=PINKS[1])
        p([(16,4),(19,14),(16,20),(10,13)],fill=PINKS[3])
        p([(19,14),(22,13),(21,21),(16,28),(16,20)],fill=PINKS[2])
        p([(16,6),(18,14),(16,18),(13,13)],fill=PINKS[4 if phase else 2])
    else:
        p([(16,1),(26,5),(32,25),(27,31),(5,31),(1,25),(7,7)],fill=INK)
        p([(16,3),(24,6),(30,24),(25,29),(7,29),(3,24),(9,8)],fill=ARMOR)
        p([(16,3),(23,6),(24,9),(17,7),(11,10),(8,14),(8,9)],fill=STEEL)
        p([(4,23),(8,22),(10,26),(22,26),(26,22),(29,24),(25,29),(7,29)],fill=ALLOY)
        for x,y in [(16,10),(9,22),(23,22)]:
            p([(x,y-5),(x+5,y),(x+3,y+5),(x-3,y+5),(x-5,y)],fill=INK)
            p([(x,y-4),(x+4,y),(x,y+4),(x-4,y)],fill=PINKS[2])
            p([(x,y-4),(x+2,y),(x,y+2),(x-3,y)],fill=PINKS[4 if phase else 3])
        p([(14,17),(18,17),(19,20),(16,23),(13,20)],fill=GOLD)
    return img


def crystal(tag, phase):
    im = Image.new("RGBA",(19,25))
    p = ImageDraw.Draw(im).polygon
    p([(9,1),(16,8),(16,17),(9,23),(3,17),(2,9)], fill=PINKS[0])
    p([(9,2),(14,9),(14,15),(9,21),(5,16),(4,9)], fill=PINKS[2])
    p([(9,2),(11,9),(9,18),(5,15),(8,8)], fill=PINKS[4])
    if tag=="b":
        p([(5,9),(8,7),(8,12),(5,15)], fill="#ffd49d")
        p([(14,13),(16,11),(15,19),(11,23)], fill=PINKS[3])
    if phase:
        p([(8,3),(10,3),(10,8),(8,8)],fill=PINKS[4])
    return im


def anchor(tag, phase):
    img = Image.new("RGBA",(47,47))
    d = ImageDraw.Draw(img)
    p = d.polygon
    if tag=="a":
        outline=[(23,2),(29,7),(38,8),(42,16),(41,24),(44,30),(38,39),(29,38),(23,45),(17,42),(9,39),(4,33),(5,24),(3,17),(9,8),(18,8)]
        p(outline, fill=INK)
        d.ellipse((5,5,41,41),fill=ARMOR)
        d.ellipse((7,7,39,39),outline=ALLOY,width=3)
        d.arc((7,7,39,39),207,312,fill=STEEL,width=2)
        d.ellipse((12,12,34,34),fill=VIOLETS[2],outline=INK,width=2)
        for points in [((19,4),(26,4),(28,10),(25,13),(19,11)),((37,26),(43,30),(37,38),(33,38),(33,33)),((8,26),(11,29),(12,36),(8,38),(4,32))]:
            p(points,fill=GOLD)
    else:
        p([(20,2),(27,2),(34,9),(42,13),(44,21),(44,26),(40,34),(32,39),(26,45),(19,45),
           (13,39),(6,34),(2,26),(2,20),(8,12),(14,9)],fill=INK)
        p([(22,5),(28,7),(40,19),(41,26),(28,40),(21,42),(6,27),(5,21)],fill=ARMOR)
        p([(23,7),(30,11),(38,21),(37,26),(28,37),(22,39),(10,27),(8,21),(14,13)],fill=ALLOY)
        for i in range(4):
            def jaw(color, vertices):
                for _ in range(i):
                    vertices=[(46-y,x) for x,y in vertices]
                p(vertices,fill=color)

            jaw(INK,[(6,7),(12,4),(18,6),(21,13),(17,18),(11,20),(5,15)])
            jaw("#765051",[(7,8),(12,6),(17,7),(19,12),(16,16),(10,18),(7,14)])
            jaw(GOLD,[(7,8),(12,6),(16,8),(14,9),(11,8),(8,11)])
            jaw(ARMOR,[(14,10),(17,10),(18,13),(16,16),(12,17),(11,15)])
            jaw(VIOLETS[2],[(14,12),(16,11),(16,13),(14,15),(12,15)])
            jaw(STEEL,[(8,11),(9,10),(10,12),(9,13)])
    p([(17,14),(29,14),(34,20),(34,27),(29,33),(17,33),(12,27),(12,20)],fill=INK)
    p([(18,16),(28,16),(31,20),(31,27),(27,31),(19,31),(15,27),(15,20)],fill=VIOLETS[phase+1])
    p([(19,18),(27,18),(29,21),(28,27),(25,29),(20,28),(17,25),(17,21)],fill="#100f25")
    if tag=="b":
        p([(23,17),(30,23),(23,30),(16,23)],fill=VIOLETS[phase+1])
        p([(23,19),(28,23),(23,28),(18,23)],fill="#100f25")
    d.line([(18,24),(21,21),(25,21),(28,23)],fill=VIOLETS[phase+2],width=1)
    d.point((24,24),fill=VIOLETS[phase+2])
    return img


def repair(tag, phase):
    img = Image.new("RGBA",(39,31))
    d = ImageDraw.Draw(img)
    p = d.polygon
    if tag=="a":
        p([(4,4),(28,4),(33,8),(34,24),(29,28),(5,28),(1,23),(1,8)],fill=INK)
        p([(5,6),(27,6),(31,9),(31,22),(27,26),(5,26),(3,22),(3,9)],fill=ARMOR)
        p([(5,6),(27,6),(29,9),(21,11),(5,11),(3,9)],fill=STEEL)
        p([(5,12),(10,12),(10,23),(6,24),(4,22)],fill=ALLOY)
        d.line([(12,8),(12,10)],fill=WHITE,width=1)
    else:
        d.ellipse((1,1,33,29),fill=INK)
        d.ellipse((3,3,31,27),fill=ARMOR)
        d.arc((4,4,31,27),172,315,fill=STEEL,width=4)
        d.arc((6,6,30,25),8,119,fill=ALLOY,width=3)
        d.arc((3,3,31,27),203,279,fill=WHITE,width=1)
        p([(27,9),(35,10),(35,20),(27,21),(25,17),(25,13)],fill=(0,0,0,0))
        d.line([(7,11),(9,9),(10,9)],fill=GOLD,width=1)
        d.line([(7,20),(9,22),(10,22)],fill=ALLOY,width=1)
    p([(13,9),(23,9),(28,14),(28,19),(23,24),(12,23),(9,19),(9,13)],fill=INK)
    p([(13,10),(22,10),(26,14),(26,19),(22,22),(13,21),(11,18),(11,13)],fill=GREENS[0])
    p([(14,11),(21,11),(25,14),(25,18),(22,21),(14,20),(12,17),(12,14)],fill=GREENS[phase+1])
    p([(14,12),(21,12),(22,14),(13,16),(12,15)],fill=GREENS[phase+2])
    for y in (8,22):
        d.line([(27,y),(31,y),(34,y+(2 if y<15 else -2)),(36,y+(2 if y<15 else -2))],fill=INK,width=5)
        d.line([(27,y),(31,y),(34,y+(2 if y<15 else -2)),(36,y+(2 if y<15 else -2))],fill=STEEL,width=2)
        d.rectangle((30,y-1,32,y+1),fill=GOLD)
        d.point((36,y+(2 if y<15 else -2)),fill=GREENS[phase+2])
    return img


def make(tag):
    native=ROOT/"art/native"/tag
    sheets=ROOT/"art/sheets"/tag
    native.mkdir(parents=True,exist_ok=True)
    sheets.mkdir(parents=True,exist_ok=True)
    parts = {
        "prism": ([prism(tag,n) for n in range(2)],(16,16),.76),
        "crystal": ([crystal(tag,n) for n in range(2)],(9,12),.72),
        "gravity": ([anchor(tag,n) for n in range(3)],(23,23),.85),
        "repairpod": ([repair(tag,n) for n in range(3)],(21,15),.64),
    }
    atlas={}
    for key,(frames,point,scale) in parts.items():
        width,height=frames[0].size
        strip=Image.new("RGBA",(width*len(frames),height))
        index=[]
        for number,frame in enumerate(frames):
            strip.paste(frame,(number*width,0))
            frame.save(native/f"{key}-{number}.png")
            index.append({"x":number*width,"y":0,"width":width,"height":height,
                          "anchor":point,"bounds":frame.getbbox(),"durationMs":62})
        path=sheets/f"{key}@2x.png"
        strip.resize((strip.width*2,strip.height*2),Image.Resampling.NEAREST).save(path,optimize=True)
        atlas["rc327_"+key]={"src":"./assets/rc327/"+path.name,"nativeSize":strip.size,
            "kind":"effect","drawScale":scale,"frames":index,"anchors":{},"sha256":sha256(path.read_bytes()).hexdigest()}
    (sheets/"catalog.json").write_text(json.dumps(atlas,indent=2)+"\n")


if __name__=="__main__":
    for tag in ("a","b"):
        make(tag)
