"""Paint native pixel cels and the three compact renditions of the B armillary."""
from copy import deepcopy
from hashlib import sha256
from pathlib import Path
import json
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).parent
ART = ROOT / "art"
P = dict(ink="#211522", wine="#45233c", shadow="#713a60", purple="#986389",
         plum="#b66e96", pink="#d88eb1", light="#ecb8cf", ice="#fff2de",
         pale="#c9d6ea", copper="#b97353", edge="#ecb58a", iron="#6f5765",
         dark="#3b2a36")


def crystal(canvas, flash=False):
    draw = ImageDraw.Draw(canvas)
    sections = [
        ("ink", [(11,1),(15,4),(17,10),(20,15),(19,23),(16,27),(13,30),(9,32),(5,27),(2,21),(3,14),(6,9)]),
        ("wine", [(11,3),(14,5),(17,13),(18,22),(15,27),(9,30),(4,24),(4,16),(7,10)]),
        ("ice", [(11,3),(14,6),(15,10),(11,7),(8,12),(6,16),(7,11)]),
        ("light", [(11,7),(15,10),(16,15),(12,13),(8,16),(6,21),(6,16)]),
        ("pink", [(12,13),(16,15),(15,22),(11,26),(6,24),(6,21),(8,16)]),
        ("shadow", [(15,10),(18,15),(18,22),(15,27),(11,28),(15,22),(16,15)]),
        ("purple", [(6,21),(11,26),(15,24),(12,28),(9,29),(6,26)]),
        ("plum", [(12,14),(15,17),(13,22),(9,24),(8,21),(9,17)]),
        ("light", [(12,15),(13,18),(11,20),(10,23),(9,21),(10,17)]),
        ("ice" if flash else "pale", [(12,16),(12,18),(10,20),(10,18)]),
        ("pink", [(16,17),(17,15),(17,21),(15,24),(15,22)]),
        ("pale", [(7,13),(8,11),(8,14),(6,18),(5,19),(6,15)]),
        ("pink", [(16,24),(15,26),(13,27),(13,26)]),
        ("dark", [(10,29),(11,28),(13,28),(10,31),(8,30)]),
    ]
    for hue, points in sections:
        draw.polygon(points, P[hue])
    for x,y,hue in [(14,9,"pale"),(7,22,"pale"),(6,24,"light"),
                    (16,18,"light"),(8,25,"plum"),(5,22,"plum"),(11,14,"ice")]:
        draw.point((x,y), P[hue])
    return canvas


def node(original, flash):
    # Keep the signed copper housing and replace the inset it carries.
    cel = original.copy()
    paint = ImageDraw.Draw(cel)
    paint.polygon([(19,2),(28,11),(27,23),(25,29),(19,34),(13,29),(11,22),(10,12)],
                  fill=(0,0,0,0))
    gem = crystal(Image.new("RGBA",(21,35)), flash)
    cel.alpha_composite(gem, (8,2))
    paint = ImageDraw.Draw(cel)
    for mirror in (False, True):
        def side(points):
            return [(38-x if mirror else x,y) for x,y in points]
        paint.polygon(side([(7,21),(11,20),(12,24),(15,27),(14,30),(10,30),(7,27)]), P["dark"])
        paint.polygon(side([(8,22),(10,21),(11,24),(14,27),(13,28),(10,28),(8,26)]), P["copper"])
        paint.line(side([(8,22),(9,22),(11,25),(13,26)]), P["edge"])
        paint.line(side([(9,26),(10,27),(12,27)]), P["iron"])
    return cel


ICONS = {
    16: [
        "................",".......i........","......uqi.......",".....uqphu......",
        "....tuhpsut.....","...teuppsemt....","..tequqpsxect...","..tcqupqsxect...",
        ".tccmuqsxmcect..",".temmssxxmmeat..","..tcexsxmmqct...","...tccttmect...",
        "....ttcectt.....","......tct.......","................","................",
    ],
    24: [
        "........................","...........i............","..........uii...........",
        ".........uuqii..........","........uuhqphi.........","......ttuuqpphutt.......",
        ".....teemuhpphuttt......","....tecemuqphhutect.....","...teectmuqppshutcct....",
        "...teccmuqqppssxmcct....","..teccmuuqppqsxmccect...","..tccmmuqppqssxmceect...",
        ".tccemmuuqpssxxmeectt...",".teemmmmuhpssxmmqpctt...",".tcemmmmuussxxmpqect....",
        "..tcemmmsxsxxmpqqct.....","...tcemmxxxtmpeectt.....","....tccemmmmpeectt......",
        ".....tccceeeectt........",".......ttcectt..........",".........tct............",
        "..........t.............","........................","........................",
    ],
    32: [
        "................................","...............i................","..............uii...............",
        ".............uuqii..............","............uuqqphi.............","............uuhpphii............",
        "........tttuuqhppqhuttt.........",".......teeemuuqpphhutttt........","......teeccmuuqpphhutectt.......",
        ".....teeeccmtuqpphshutecct......","....teeccctmmuqpppshuteccct.....","....teccctmuuqhpppssxmccect.....",
        "...teccctmmuuqpphpssxmcceect....","...teccctmmuqqpppssxxmceecct....","..teccctmmuuqppqpssxxmcceectt...",
        "..tccctmmmuqqppqsssxxmcceeett...",".tccctmmumuuqhppssxxmmceeeatt...",
        ".teeemmmmmuqqhpssxxxmmqpeectt...",".teecmmmmmmuuhpssxxmmuqpeect....",
        ".tcecmmmmmmuuusssxxmuqpqeect....","..tcecmmmmmusxsxxxmuqpeeeet.....",
        "...tcecmmmmmssxxxmmqpceeect.....","....tcecmmmmxxxtmmpeeccectt.....",".....tccectmxxxtmpeeccectt......",
        "......tccectmmmmpeeccectt.......",".......tccceeecceccecttt........","........ttcceeeeectttt..........",
        "..........ttccecttt.............","............tcect...............",".............tct................",
        "................................","................................",
    ],
}


def insignia(size):
    colors = dict(t="ink", m="dark", e="edge", c="copper", p="pink", a="iron",
                  q="light", h="plum", u="wine", x="shadow", s="purple", i="ice")
    image = Image.new("RGBA",(size,size))
    for y,row in enumerate(ICONS[size]):
        assert max((x for x, char in enumerate(row) if char != "."), default=0) < size, (y,row)
        for x,symbol in enumerate(row):
            if symbol in colors:
                ImageDraw.Draw(image).point((x,y), P[colors[symbol]])
    return image


def main(base):
    for size in ICONS:
        insignia(size).save(ART / f"eventhorizon-{size}.png")
    catalog = json.loads((ART/"parent-crystal.json").read_text())
    result = {}
    for name in ("fu03_node","fu03_bolt"):
        entry = deepcopy(catalog[name])
        old = Image.open(base / entry["src"]).convert("RGBA")
        atlas = Image.new("RGBA",tuple(entry["nativeSize"]))
        for frame_id, frame in enumerate(entry["frames"]):
            x, y, w, h = [frame[k] for k in ("x","y","width","height")]
            original = old.crop((x*2,y*2,(x+w)*2,(y+h)*2)).resize((w,h),Image.Resampling.NEAREST)
            cel = node(original, frame_id == 1) if name == "fu03_node" else crystal(Image.new("RGBA",(w,h)))
            atlas.alpha_composite(cel,(x,y))
            frame["bounds"] = list(cel.getbbox())
        output = ART / Path(entry["src"]).name
        atlas.resize(old.size,Image.Resampling.NEAREST).save(output)
        entry["sha256"] = sha256(output.read_bytes()).hexdigest()
        result[name] = entry
    (ART/"catalog.json").write_text(json.dumps(result,indent=2)+"\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
