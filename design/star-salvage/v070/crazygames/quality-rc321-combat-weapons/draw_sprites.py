"""Layered, independently authored top-view pixel art. Coordinates are native pixels."""
from hashlib import sha256
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
NATIVE = ROOT / "art/native"
SHEETS = ROOT / "art/sheets"
PALETTE = {
    "ink":"#17152d","shadow":"#302748","depth":"#4c3a70","violet":"#695693",
    "steel":"#8d87ad","silver":"#b9b4ce","white":"#e8ddec","edge":"#fff0df",
    "copperDark":"#693b49","copper":"#b97053","bronze":"#e5a373","gold":"#ffd4a4",
    "well":"#193955","teal":"#237aa0","blue":"#3cbae2","cyan":"#7de6fa","ion":"#e0fcff",
    "insulator":"#9251c2","lilac":"#c782ef","violetGlow":"#b7a4ff",
}


def sprite(size):
    image=Image.new("RGBA",size)
    draw=ImageDraw.Draw(image)
    def poly(color,*points): draw.polygon(points,fill=PALETTE[color])
    def runs(color,*boxes):
        for box in boxes: draw.rectangle(box,fill=PALETTE[color])
    return image,poly,runs


def cannon(phase):
    image,p,r=sprite((28,34))
    # Low-profile bearing, armoured breech, and two rails with an actual open gap.
    p("ink",(3,4),(9,2),(12,5),(12,11),(15,11),(15,5),(19,2),(24,4),(26,8),(26,23),(22,28),(21,31),(18,33),(9,33),(6,31),(5,28),(1,24),(1,8))
    p("shadow",(5,9),(22,9),(24,17),(25,23),(20,28),(19,31),(8,31),(6,27),(3,23),(3,16))
    p("violet",(3,7),(8,4),(10,5),(10,14),(8,17),(8,24),(5,25),(3,22))
    p("depth",(17,5),(19,4),(24,7),(24,22),(21,25),(18,23),(18,16),(17,14))
    p("steel",(4,7),(8,4),(9,6),(9,12),(7,14),(4,14))
    p("steel",(18,6),(19,4),(23,7),(23,14),(20,14),(18,11))
    p("silver",(4,7),(7,5),(8,5),(8,9),(6,11),(4,11))
    p("white",(4,7),(8,4),(8,6),(5,8))
    p("silver",(18,6),(19,5),(22,7),(22,10),(20,9),(18,9))
    r("white",(20,6,21,6),(19,7,20,7))
    r("shadow",(4,13,6,13),(21,13,23,13),(5,18,7,18),(20,18,22,18))
    r("violet",(4,15,6,17),(21,15,23,17),(4,20,7,22),(20,20,23,22))
    r("steel",(4,15,4,16),(22,15,23,15),(5,20,5,21),(22,20,22,21))
    p("well",(9,15),(12,12),(15,12),(18,15),(18,23),(16,26),(11,26),(9,23))
    p("teal",(10,16),(12,14),(15,14),(17,16),(17,22),(15,24),(12,24),(10,22))
    r(("blue","cyan","ion")[phase],(11,17,16,18),(11,20,16,21))
    r(("teal","blue","cyan")[phase],(11,19,16,19),(12,22,15,22))
    r("steel",(10,15,10,17),(17,15,17,17),(10,22,10,24),(17,22,17,24))
    p("copperDark",(4,23),(8,23),(10,26),(10,29),(8,29),(7,26),(4,26))
    p("copperDark",(23,23),(19,23),(17,26),(17,29),(19,29),(20,26),(23,26))
    r("copper",(6,24,8,24),(7,25,8,26),(19,24,21,24),(19,25,20,26))
    r("bronze",(6,24,6,24),(21,24,21,24),(8,26,8,27),(19,26,19,27))
    p("depth",(11,25),(16,25),(18,28),(16,31),(11,31),(9,28))
    r("steel",(11,27,16,27),(12,30,15,30))
    r("silver",(12,27,14,27))
    r(("teal","blue","cyan")[phase],(10,8,10,13),(17,8,17,13),(12,26,15,26))
    if phase==2:
        r("ion",(10,5,10,8),(17,5,17,8))
        r("cyan",(11,9,11,10),(16,10,16,12))
    return image


def drone(phase):
    image,p,r=sprite((30,28))
    # Twin crescent vanes are separate from the centre, with transparent recesses.
    for mirror in (False,True):
        def mp(color,*pts): p(color,*[(29-x if mirror else x,y) for x,y in pts])
        def mr(color,a,b,c,d): r(color,(*( (29-c,b,29-a,d) if mirror else (a,b,c,d) ),))
        mp("ink",(11,3),(9,2),(5,5),(2,9),(1,14),(1,19),(4,23),(8,24),(10,22),(10,19),(7,18),(5,15),(6,11),(9,7),(11,6))
        mp("depth",(9,3),(5,6),(3,10),(2,15),(2,19),(5,22),(8,23),(9,21),(8,20),(6,19),(4,15),(5,11),(8,7),(10,6))
        mp("violet",(9,3),(5,7),(3,12),(3,17),(4,19),(7,20),(6,17),(5,14),(6,10),(10,5))
        mp("silver",(9,3),(7,4),(5,6),(4,9),(5,9),(7,6),(10,4))
        mp("white",(9,3),(7,4),(5,6),(6,6),(10,4))
        mr("steel",3,11,4,12)
        mr("shadow",3,14,4,14)
        mr("gold",3,15,4,16)
        mr("copper",4,16,5,17)
        mr("well",5,19,7,21)
        mr(("blue","cyan","ion")[phase],6,20,7,21)
    p("ink",(12,3),(17,3),(19,6),(19,10),(23,13),(22,17),(20,19),(19,24),(16,26),(13,26),(10,24),(9,19),(7,17),(6,13),(10,10),(10,6))
    p("shadow",(13,4),(16,4),(18,6),(18,11),(21,13),(20,16),(18,18),(18,23),(16,25),(13,25),(11,23),(11,18),(9,16),(8,13),(11,11),(11,7))
    p("steel",(13,5),(16,5),(17,7),(17,10),(19,13),(17,16),(12,16),(10,13),(12,10),(12,7))
    p("white",(13,6),(15,5),(16,6),(16,8),(13,9),(12,10),(12,8))
    r("well",(13,10,16,11),(13,18,16,20))
    r("blue",(13,10,16,10))
    r("ink",(13,15,16,15))
    r("silver",(12,13,13,14),(16,13,17,14),(12,21,16,22))
    r("copper",(10,14,11,15),(18,14,19,15))
    r("teal",(13,18,16,18))
    r(("blue","cyan","ion")[phase],(12,6,12,6),(17,6,17,6),(14,20,15,20))
    return image


def arc(phase):
    image,p,r=sprite((26,25))
    p("ink",(2,2),(8,1),(11,4),(11,8),(14,8),(14,4),(16,1),(22,2),(24,5),(24,15),(22,22),(19,24),(6,24),(2,21),(1,15),(1,5))
    p("depth",(3,4),(8,2),(10,4),(10,10),(15,10),(15,4),(17,2),(21,3),(23,6),(23,15),(21,22),(5,22),(3,19))
    p("steel",(3,4),(7,2),(9,4),(9,8),(7,10),(4,9),(3,7))
    p("steel",(16,4),(18,2),(21,3),(22,5),(22,8),(19,10),(16,8))
    p("white",(3,4),(7,2),(8,3),(6,5),(4,6))
    p("silver",(17,3),(19,2),(22,4),(22,6),(19,4))
    r("shadow",(4,8,6,10),(19,8,21,10),(3,13,4,18),(21,13,22,18))
    r("insulator",(5,10,7,11),(18,10,20,11),(6,13,7,17),(18,13,19,17))
    r("lilac",(5,10,6,10),(19,10,20,10),(6,13,6,15),(19,14,19,16))
    p("well",(8,12),(18,12),(19,15),(17,19),(8,19),(7,16))
    r("copperDark",(8,13,17,17))
    for x in (8,10,12,14,16):
        r("copper",(x,13,x,17))
        r("bronze",(x,13,x,14))
    r("gold",(10,13,10,13),(14,13,14,13))
    r("depth",(5,19,20,21))
    r("silver",(6,19,8,19),(17,19,19,19))
    r("teal",(10,20,15,20))
    r(("teal","blue","ion")[phase],(8,6,9,6),(16,6,17,6),(11,20,14,20))
    if phase==2:
        r("violetGlow",(10,6,11,6),(13,5,15,5))
        r("ion",(11,5,12,5),(13,6,14,6))
    return image


def nozzle(phase):
    image,p,r=sprite((7,11))
    length=(7,9,6)[phase]
    p("depth",(1,1),(5,1),(5,4),(3,length),(1,4))
    p("teal",(2,1),(4,1),(4,4),(3,length-1),(2,4))
    r("blue",(3,0,3,length-3))
    r("cyan",(2,1,4,2))
    r("ion",(3,1,3,3))
    return image


def spark(phase):
    image,p,r=sprite((15,17))
    tail=(3,1,2)[phase]
    p("teal",(7,tail),(8,5),(11,7),(13,6),(12,9),(9,10),(8,14),(6,15),(5,11),(1,10),(4,8),(2,5),(5,6))
    p("blue",(7,tail+2),(8,6),(11,7),(10,9),(8,10),(7,13),(6,10),(3,9),(6,8))
    p("cyan",(7,4),(8,7),(10,8),(8,9),(7,12),(6,9),(4,9),(6,7))
    r("ion",(7,6,7,10),(6,8,8,8))
    return image


ASSETS={
    "rc321_cannon": (cannon,(14,24),.75,{"muzzle":[14,4]}),
    "rc321_drone": (drone,(15,5),1.06,{"muzzle":[15,5],"nozzles":[[6,21],[23,21]]}),
    "rc321_arc": (arc,(13,15),.85,{"electrode":[13,5]}),
    "rc321_nozzle": (nozzle,(3,1),.92,{}),
    "rc321_spark": (spark,(7,8),1,{}),
}


def main():
    NATIVE.mkdir(parents=True,exist_ok=True)
    SHEETS.mkdir(parents=True,exist_ok=True)
    catalog={}
    for key,(paint,anchor,scale,anchors) in ASSETS.items():
        poses=[paint(frame) for frame in range(3)]
        width,height=poses[0].size
        atlas=Image.new("RGBA",(width*3,height))
        frames=[]
        for frame,pose in enumerate(poses):
            pose.save(NATIVE/f"{key}-{frame}.png")
            atlas.paste(pose,(width*frame,0))
            frames.append({"x":width*frame,"y":0,"width":width,"height":height,
                           "anchor":anchor,"durationMs":45,"bounds":pose.getbbox()})
        sheet=SHEETS/f"{key}@2x.png"
        atlas.resize((width*6,height*2),Image.Resampling.NEAREST).save(sheet,optimize=True)
        catalog[key]={"nativeSize":[width*3,height],"src":f"./assets/rc321/{sheet.name}","kind":"effect",
                      "drawScale":scale,"forward":[0,-1],"frames":frames,"anchors":anchors,
                      "sha256":sha256(sheet.read_bytes()).hexdigest()}
    (ROOT/"art/catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
