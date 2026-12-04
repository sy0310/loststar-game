"""Independently drawn top-view frames for the second batch. All coordinates are pixels."""
from hashlib import sha256
import importlib.util
import json
from pathlib import Path

from PIL import Image

ROOT=Path(__file__).resolve().parent
baseline=ROOT.parent/"quality-rc321-combat-weapons/draw_sprites.py"
spec=importlib.util.spec_from_file_location("palette",baseline)
base=importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)


def missile(variant):
    image,p,r=base.sprite((26,30))
    if variant=="a":
        p("ink",(10,1),(15,1),(19,8),(19,17),(23,22),(22,25),(18,25),(18,28),(7,28),(7,25),(3,25),(2,22),(6,17),(6,8))
        p("depth",(7,8),(11,2),(15,2),(18,8),(18,18),(21,22),(20,24),(17,24),(17,27),(8,27),(8,24),(4,24),(4,22),(7,18))
        p("silver",(7,8),(10,3),(11,2),(14,2),(16,5),(16,8),(14,10),(10,10))
        p("edge",(9,6),(11,2),(14,2),(15,4),(12,4),(11,6))
        p("violet",(8,10),(11,11),(15,10),(17,10),(17,19),(15,22),(10,22),(8,20))
        p("steel",(4,21),(7,17),(8,17),(8,23),(4,23))
        p("steel",(18,17),(21,21),(22,23),(17,23),(17,19))
        r("shadow",(9,11,15,12),(9,17,16,18),(8,23,17,24))
        r("copperDark",(10,12,15,16),(9,19,16,21))
        r("copper",(10,13,15,14),(11,16,14,16),(11,20,15,21),(9,25,16,26))
        r("gold",(11,13,13,13),(11,16,12,16),(11,20,13,20),(10,25,15,25))
        r("cyan",(12,26,13,27))
        r("steel",(8,11,8,14),(16,12,16,16))
    else:
        p("ink",(6,3),(8,1),(17,1),(19,4),(20,10),(24,16),(25,23),(22,24),(20,29),(14,29),(13,26),(12,26),(11,29),(5,29),(3,24),(0,24),(1,17),(5,10))
        p("depth",(7,4),(9,2),(17,2),(18,5),(18,13),(23,17),(24,22),(20,23),(19,27),(15,27),(13,23),(12,23),(10,27),(6,27),(5,23),(2,22),(2,17),(6,12))
        p("steel",(7,4),(9,2),(16,2),(18,4),(17,8),(15,9),(10,9),(7,8))
        p("white",(8,4),(9,2),(15,2),(16,4),(13,5),(8,5))
        p("violet",(5,12),(9,10),(10,10),(10,19),(7,23),(3,22),(3,18))
        p("violet",(15,10),(17,10),(21,13),(23,18),(23,22),(19,23),(15,19))
        p("silver",(4,17),(6,13),(8,12),(9,14),(8,17),(6,19),(3,19))
        p("steel",(16,12),(18,13),(21,17),(22,19),(19,19),(17,17))
        r("shadow",(11,11,14,22),(7,21,10,22),(16,21,19,22))
        r("silver",(11,11,11,15),(14,11,14,15))
        r("cyan",(12,10,13,15),(12,17,13,18))
        r("copper",(5,19,6,20),(20,19,21,20),(6,24,10,26),(15,24,19,26))
        r("gold",(7,25,9,26),(16,25,18,26))
        r("cyan",(8,26,8,27),(17,26,17,27))
    return image


def exhaust(variant,phase):
    image,p,r=base.sprite((9,15))
    tip=(9,13,10)[phase]
    p("copperDark",(1,1),(7,1),(8,4),(6,7),(4,tip),(2,8),(0,4))
    p("copper",(2,1),(7,1),(7,5),(5,8),(4,tip-1),(2,7),(1,4))
    p("bronze",(3,1),(6,1),(6,5),(4,tip-3),(2,5),(2,3))
    p("gold",(3,1),(5,1),(6,3),(4,8),(2,4))
    r("cyan",(3,1,5,2))
    r("ion",(4,1,4,3))
    return image


def rack(variant,phase):
    image,p,r=base.sprite((16,19))
    p("ink",(3,1),(12,1),(14,4),(14,15),(12,17),(3,17),(1,15),(1,4))
    p("depth",(3,2),(12,2),(13,4),(13,14),(11,16),(4,16),(2,14),(2,4))
    p("steel",(3,3),(12,3),(12,6),(8,7),(3,6))
    r("silver",(4,3,10,3))
    r("shadow",(3,7,12,14))
    r("bronze",(5,7,5,12),(10,8,10,12))
    if variant=="a":
        r("well",(6,7,9,13))
        r(("teal","blue","gold")[phase],(7,7,8,12))
    else:
        r(("teal","blue","gold")[phase],(4,8,5,10),(10,8,11,10))
        r("steel",(7,8,8,13))
    r("copper",(4,14,10,14))
    return image


def blade(variant,phase):
    image,p,r=base.sprite((27,27))
    if variant=="a":
        p("ink",(10,1),(16,1),(22,4),(25,9),(23,12),(20,15),(21,18),(19,24),(13,26),
          (9,25),(4,22),(1,16),(3,11),(4,7),(7,3))
        # Alternating transparent wedges separate the curved teeth from the hub.
        edge=base.ImageDraw.Draw(image)
        edge.polygon(((0,6),(8,4),(11,7),(10,11),(6,12),(2,11),(0,11)),fill=(0,0,0,0))
        edge.polygon(((26,11),(19,10),(17,13),(18,16),(22,19),(26,18)),fill=(0,0,0,0))
        edge.polygon(((4,27),(5,19),(9,18),(12,20),(12,24),(11,27)),fill=(0,0,0,0))
        p("violet",(9,3),(15,2),(20,4),(23,8),(20,9),(16,7),(13,8),(11,7))
        p("violet",(4,12),(9,12),(10,15),(8,18),(5,18),(5,22),(2,17))
        p("violet",(15,17),(18,15),(19,19),(18,23),(14,25),(11,24),(13,21))
        p("white",(9,3),(14,2),(19,3),(22,6),(23,8),(21,7),(19,6),(15,4),(10,5))
        p("silver",(3,13),(5,12),(4,16),(4,18),(5,21),(4,21),(2,17))
        p("white",(19,17),(19,21),(17,24),(14,25),(12,24),(16,23),(18,21))
    else:
        p("ink",(11,8),(9,6),(5,4),(1,5),(3,2),(7,0),(13,0),(19,3),(22,8),(20,12),
          (18,14),(17,17),(17,20),(21,22),(25,21),(23,24),(19,26),(13,26),(7,23),(4,18),(5,14),(8,11))
        p("violet",(2,4),(6,1),(13,1),(18,4),(20,8),(18,11),(15,10),(14,7),(10,5),(6,3))
        p("violet",(6,16),(9,14),(12,15),(13,19),(17,21),(21,23),(24,22),(21,24),(17,25),(12,24),(8,22))
        p("white",(3,3),(7,1),(13,1),(18,4),(20,7),(18,7),(15,4),(11,3),(7,3))
        p("white",(7,18),(10,21),(14,23),(19,24),(23,23),(19,25),(14,25),(9,23),(6,20))
    p("ink",(9,9),(15,8),(18,12),(17,17),(12,19),(8,16),(8,12))
    p("steel",(10,10),(14,9),(16,12),(16,16),(12,17),(9,15),(9,12))
    r("silver",(10,11,13,11))
    r("well",(11,12,14,15))
    r(("blue","ion")[phase],(12,12,13,14))
    r("copper",(10,15,10,15),(15,12,15,12))
    return image


def shard(variant):
    image,p,r=base.sprite((11,15))
    p("ink",(3,2),(6,1),(8,4),(9,8),(6,12),(2,13),(4,9),(3,6))
    p("violet",(4,3),(6,2),(8,5),(8,8),(5,11),(4,11),(5,8),(4,6))
    p("white",(4,3),(6,2),(8,5),(8,8),(6,10),(7,7),(6,5),(4,5))
    r("cyan",(5,7,5,9))
    return image


def shield(variant,phase):
    image,p,r=base.sprite((20,18))
    if variant=="a":
        p("ink",(5,1),(13,1),(18,5),(18,12),(14,16),(5,16),(1,12),(1,5))
        p("depth",(5,2),(13,2),(17,5),(17,12),(13,15),(5,15),(2,12),(2,5))
        p("silver",(5,2),(12,2),(14,4),(9,6),(4,6),(3,5))
        p("white",(5,2),(10,2),(8,4),(4,5),(3,5))
        p("steel",(10,11),(16,9),(17,12),(13,15),(8,14))
        r("bronze",(5,4,6,4),(12,13,13,13))
    else:
        p("ink",(2,2),(16,2),(18,4),(18,14),(16,16),(2,16),(1,14),(1,4))
        p("depth",(3,3),(15,3),(17,5),(17,13),(15,15),(3,15),(2,13),(2,5))
        p("silver",(3,4),(6,4),(10,7),(13,4),(16,4),(16,6),(12,9),(16,12),(16,14),
          (13,14),(10,11),(6,14),(3,14),(3,12),(7,9),(3,6))
        r("white",(4,4,6,4),(14,4,15,4))
        r("bronze",(9,4,10,5))
    r("well",(6,6,12,11))
    r("teal",(7,7,11,10))
    r(("teal","cyan","ion")[phase],(8,7,10,10))
    r("steel",(7,12,12,12))
    return image


def impact(variant,phase):
    image,p,r=base.sprite((41,41))
    center=20
    wide=(8,13,18)[phase]
    for d in range(8 if variant=="a" else 4):
        from math import cos,sin,pi
        angle=d*(pi/4 if variant=="a" else pi/2)+(0 if phase%2 else pi/12)
        x=round(center+cos(angle)*wide)
        y=round(center+sin(angle)*wide)
        r("bronze",(x-1,y-1,x+1,y+1))
        r("gold",(x,y,x,y))
    p("copperDark",(20,10),(24,16),(31,19),(25,24),(22,30),(18,25),(10,22),(15,18))
    p("copper",(20,12),(23,17),(28,19),(23,24),(21,28),(18,23),(13,21),(17,18))
    p("bronze",(20,15),(22,18),(25,20),(22,22),(21,25),(18,22),(16,20),(18,18))
    r("edge",(19,19,21,22),(18,20,22,21))
    return image


def make(variant):
    native=ROOT/"art/native"/variant
    sheets=ROOT/"art/sheets"/variant
    native.mkdir(parents=True,exist_ok=True)
    sheets.mkdir(parents=True,exist_ok=True)
    functions={
        "missile":([missile(variant)],(13,14),.86,{"nozzles":[[13,26]] if variant=="a" else [[8,26],[17,26]]}),
        "exhaust":([exhaust(variant,i) for i in range(3)],(4,2),.9,{}),
        "rack":([rack(variant,i) for i in range(3)],(8,9),.75,{}),
        "blade":([blade(variant,i) for i in range(2)],(13,13),.79,{}),
        "shard":([shard(variant)],(5,7),.8,{}),
        "shield":([shield(variant,i) for i in range(3)],(9,9),.68,{}),
        "impact":([impact(variant,i) for i in range(3)],(20,20),1,{}),
    }
    catalog={}
    for short,(frames,anchor,scale,extras) in functions.items():
        key="rc324_"+short
        width,height=frames[0].size
        atlas=Image.new("RGBA",(width*len(frames),height))
        entries=[]
        for index,frame in enumerate(frames):
            frame.save(native/f"{short}-{index}.png")
            atlas.paste(frame,(index*width,0))
            entries.append({"x":index*width,"y":0,"width":width,"height":height,"anchor":anchor,
                            "bounds":frame.getbbox(),"durationMs":48})
        target=sheets/f"{short}@2x.png"
        atlas.resize((atlas.width*2,atlas.height*2),Image.Resampling.NEAREST).save(target,optimize=True)
        catalog[key]={"nativeSize":atlas.size,"src":f"./assets/rc324/{target.name}","kind":"effect",
                      "drawScale":scale,"frames":entries,"anchors":extras,
                      "sha256":sha256(target.read_bytes()).hexdigest()}
    (sheets/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    for side in ("a","b"):
        make(side)
