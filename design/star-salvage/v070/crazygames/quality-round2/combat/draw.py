#!/usr/bin/env python3
"""Original pixel layers for the V03 ship, regular enemies and battle effects."""
import argparse
import hashlib
import json
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

HERE = Path(__file__).resolve().parent
PREVIOUS = HERE.parents[1] / "art-direction/production/additional"
INK = "#0d1126"
DARK = "#26223e"
STEEL = "#514962"
PLATE = "#95839d"
LIGHT = "#e5d7cb"
GOLD = "#ffc389"
RED = "#f37762"
CYAN = "#5af8ff"
ICE = "#ddfbff"
BLUE = "#167cad"
VIOLET = "#6e4cc2"
PURPLE = "#b979ee"
PINK = "#f5a6df"

ENEMIES = {
    "skimmer": ("#8e64a1", "#ed7767", ((.24,.48,.36,.48),(.63,.48,.76,.48),(.38,.63,.48,.73))),
    "wisp": ("#a079d8", "#ff9772", ((.47,.24,.41,.51),(.48,.46,.62,.60),(.54,.58,.46,.73))),
    "ranger": ("#9a81af", "#fa9965", ((.26,.37,.32,.62),(.67,.37,.72,.61),(.44,.67,.56,.67))),
    "tank": ("#9888a4", "#ee915b", ((.20,.56,.32,.56),(.69,.56,.80,.56),(.36,.71,.63,.71))),
    "lancer": ("#aa78a6", "#f29a72", ((.22,.58,.44,.56),(.55,.56,.77,.58),(.46,.30,.53,.47))),
    "sentinel": ("#aaa0b6", "#f27961", ((.17,.49,.35,.49),(.65,.49,.82,.49),(.34,.65,.65,.65))),
    "minelayer": ("#a38ba7", "#ffc483", ((.21,.45,.35,.60),(.67,.58,.81,.43),(.42,.70,.57,.70))),
    "courier": ("#809cb0", "#7edac1", ((.23,.39,.35,.49),(.62,.51,.76,.40),(.45,.60,.55,.60))),
    "watcher": ("#8963ad", "#f796bc", ((.50,.28,.70,.38),(.50,.70,.32,.66),(.31,.43,.36,.53))),
}


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


class Export:
    def __init__(self, root):
        self.root = root
        self.entries = {}
        for dir in ("native", "runtime", "layers"):
            (root / dir).mkdir(parents=True, exist_ok=True)

    def save(self, key, images, *, anchor=None, layers=None, replaces=None, timings=None):
        width, height = images[0].size
        strip = Image.new("RGBA", (width * len(images), height))
        frames = []
        for index, im in enumerate(images):
            assert im.size == (width, height)
            strip.alpha_composite(im, (width * index, 0))
            frame = {"x": width * index, "y": 0, "width": width, "height": height,
                     "anchor": anchor or [width / 2, height / 2], "bounds": im.getbbox()}
            if timings:
                frame["durationMs"] = timings[index]
            frames.append(frame)
        native = self.root / "native" / (key + ".png")
        runtime = self.root / "runtime" / (key + "@2x.png")
        strip.save(native, optimize=True)
        strip.resize((strip.width * 2, strip.height * 2), Image.Resampling.NEAREST).save(runtime, optimize=True)
        entry = {"nativeSize": list(strip.size), "kind": "atlas" if len(images) > 1 else "sprite",
                 "frames": frames, "sha256": digest(runtime), "nativeSha256": digest(native)}
        if timings:
            entry["durationMs"] = sum(timings)
        if replaces:
            entry["replaces"] = replaces
        if layers:
            entry["layers"] = {}
            for name, layer in layers.items():
                dest = self.root / "layers" / f"{key}-{name}.png"
                layer.save(dest, optimize=True)
                entry["layers"][name] = digest(dest)
        self.entries[key] = entry


def layer(width, height=None):
    return Image.new("RGBA", (width, height or width))


def turret(export):
    steel, emissive = layer(24), layer(24)
    d = ImageDraw.Draw(steel)
    d.polygon([(7,18),(5,14),(5,10),(8,7),(9,3),(14,3),(15,7),(18,11),(18,15),
               (15,18),(13,20),(9,20)], fill=INK)
    d.polygon([(7,11),(9,8),(15,8),(17,11),(16,15),(14,17),(10,18),(7,15)], fill=STEEL)
    d.polygon([(9,6),(10,3),(13,3),(14,6),(14,13),(12,14),(9,12)], fill=LIGHT)
    d.line([(10,5),(10,10),(11,11)],fill=PLATE)
    d.line([(6,11),(8,11),(8,14)],fill=PLATE)
    d.line([(15,10),(16,11),(16,14)],fill="#ba9db5")
    d.rectangle((9,2,14,4),fill=DARK)
    d.line([(8,16),(10,18),(13,17)],fill=GOLD)
    d = ImageDraw.Draw(emissive)
    d.line([(10,3),(13,3)],fill=CYAN)
    d.point((12,3),fill=ICE)
    d.line([(9,14),(11,15),(13,14)],fill=BLUE)
    d.point((11,15),fill=CYAN)
    export.save("r2_rail_turret",[Image.alpha_composite(steel,emissive)],layers={"plates":steel,"energy":emissive})


def hull_armor(export):
    mask = Image.open(PREVIOUS.parent / "native/v03-hull.png").getchannel("A")
    plates = layer(48)
    seams = layer(48)
    d = ImageDraw.Draw(plates)
    e = ImageDraw.Draw(seams)
    for side in (-1, 1):
        def mirror(points):
            return [(24 + side * x, y) for x, y in points]

        d.polygon(mirror([(7,17),(9,21),(15,27),(18,32),(15,33),(11,31),(9,27),(6,24)]), fill="#736284")
        d.polygon(mirror([(7,18),(9,21),(13,25),(12,26),(8,23),(6,23)]), fill="#a18ba3")
        d.polygon(mirror([(15,27),(19,32),(19,35),(15,34),(13,31)]), fill="#594a69")
        e.line(mirror([(6,24),(8,25),(10,29),(13,32),(18,34)]), fill="#2a243b")
        e.line(mirror([(8,20),(10,22),(12,24)]), fill="#c8b0b2")
        e.line(mirror([(14,28),(16,30),(18,32)]), fill="#978197")
        e.line(mirror([(13,34),(15,36),(19,37)]), fill="#47384f")
        e.point(mirror([(11,25),(15,30),(18,34)]), fill="#e4bf9d")
        e.line(mirror([(5,39),(6,41),(7,41)]), fill="#b3c0d6")
        e.point(mirror([(7,43)]), fill=CYAN)
    for im in (plates, seams):
        im.putalpha(ImageChops.multiply(mask, im.getchannel("A")))
    export.save("r2_hull_armor", [Image.alpha_composite(plates, seams)], layers={"plates": plates, "seams": seams})

def mounts(export):
    for key, color in [("missile_rack",GOLD),("drone_uplink",CYAN),("prism_socket",PURPLE),("edge_drive",RED)]:
        frame, glow = layer(18), layer(18)
        d = ImageDraw.Draw(frame)
        d.polygon([(5,3),(11,3),(13,6),(13,13),(11,15),(6,15),(4,13),(4,7)],fill=INK)
        d.polygon([(6,4),(10,4),(12,6),(12,12),(10,14),(6,13),(5,10),(5,7)],fill=STEEL)
        d.line([(6,6),(7,5),(10,5),(11,7)],fill=PLATE)
        d.line([(6,11),(6,13),(10,13)],fill=LIGHT)
        d.line([(8,6),(8,12)],fill=DARK)
        e = ImageDraw.Draw(glow)
        if key=="missile_rack":
            for x in (7,10):
                e.line([(x,5),(x,9)],fill=color)
                e.point((x,5),fill=LIGHT)
        elif key=="drone_uplink":
            e.line([(6,8),(8,6),(9,6),(11,8)],fill=color)
            e.point((9,9),fill=ICE)
        elif key=="prism_socket":
            e.polygon([(9,5),(11,8),(9,12),(7,8)],fill=color)
            e.line([(9,6),(8,8),(9,10)],fill=ICE)
        else:
            e.line([(6,7),(10,11)],fill=color,width=2)
            e.point((6,7),fill=GOLD)
        export.save("r2_" + key,[Image.alpha_composite(frame,glow)],layers={"plates":frame,"energy":glow})


def exhaust(export):
    frames=[]
    for phase in range(8):
        im=layer(24,32)
        d=ImageDraw.Draw(im)
        length=[17,21,25,20,23,27,22,19][phase]
        shift=[0,1,-1,0,1,-1,1,0][phase]
        d.polygon([(8,3),(16,3),(18,9),(15,17),(12+shift,length+3),(10,19),(6,10)],fill=(37,65,167,138))
        d.polygon([(9,3),(15,3),(16,8),(14,17),(12+shift,length),(10,15),(8,7)],fill=BLUE)
        d.polygon([(10,3),(14,3),(15,7),(13,13),(12+shift,length-3),(10,12),(9,6)],fill=CYAN)
        d.polygon([(11,3),(13,3),(14,6),(12,13),(11,9),(10,6)],fill=ICE)
        d.point((14+shift,length-1),fill=CYAN)
        d.point((11+shift,length+2),fill=(86,164,255,160))
        frames.append(im)
    export.save("r2_exhaust",frames,anchor=[12,3],timings=[44,44,48,42,46,42,48,42])


def enemy_layer(export,key,config):
    tint, heat, lines=config
    base=Image.open(PREVIOUS/"native"/(key+".png")).convert("RGBA")
    w,h=base.size
    plating=layer(w,h)
    d=ImageDraw.Draw(plating)
    for x1,y1,x2,y2 in lines:
        start=(round(x1*(w-1)),round(y1*(h-1)))
        end=(round(x2*(w-1)),round(y2*(h-1)))
        d.line([start,end],fill=INK,width=2)
        d.line([(start[0],start[1]-1),(end[0],end[1]-1)],fill=tint)
        d.point((start[0]+1,start[1]-1),fill=LIGHT)
        d.point(end,fill=heat)
    if key=="wisp":
        d.line([(w//2-3,h//2+3),(w//2,h//2-5),(w//2+2,h//2)],fill=heat)
    elif key=="watcher":
        d.line([(w//2-3,h//2),(w//2+3,h//2)],fill=heat)
        d.point((w//2,h//2),fill=LIGHT)
    # Clip detail to the existing design silhouette. Transparent hit-box gaps remain transparent.
    mask=base.getchannel("A")
    alpha=plating.getchannel("A")
    plating.putalpha(ImageChops.multiply(mask,alpha))
    out=Image.alpha_composite(base,plating)
    assert out.getchannel("A").tobytes()==mask.tobytes()
    export.save("r2_actor_"+key,[out],replaces=key,layers={"previousHull":base,"platesAndLights":plating})


def charges(export):
    for key, palette in [
        ("impact",(GOLD,RED,"#7e4668")),("detonation",(ICE,GOLD,"#c25162")),
        ("shield_fracture",(ICE,CYAN,BLUE)),("evolution",(LIGHT,GOLD,"#b07151")),
        ("fusion",(ICE,PINK,VIOLET))]:
        frames=[]
        for index in range(8):
            im=layer(48)
            d=ImageDraw.Draw(im)
            tint, main, low=palette
            radius=4+index*2.1
            if index<4:
                for n in range(5):
                    angle=math.tau*n/5+.23
                    x=24+math.cos(angle)*radius*.55
                    y=24+math.sin(angle)*radius*.48
                    r=(5-index*.9)*(1+(n%2)*.2)
                    d.polygon([(round(x),round(y-r)),(round(x+r),round(y)),(round(x),round(y+r)),
                               (round(x-r),round(y))], fill=main)
                    d.line((round(x-1),round(y),round(x+1),round(y)),fill=tint)
            count=10 if key in ("detonation","fusion","evolution") else 7
            for n in range(count):
                angle=math.tau*n/count + (.25 if n%2 else 0)
                r=radius + (n%3)*1.2
                x,y=24+math.cos(angle)*r,24+math.sin(angle)*r
                ox,oy=24+math.cos(angle)*(r-3),24+math.sin(angle)*(r-3)
                d.line((round(ox),round(oy),round(x),round(y)),fill=main if index<5 else low)
                d.point((round(x),round(y)),fill=tint if index<4 else main)
            if key in ("shield_fracture","evolution","fusion") and index>=1:
                arms=6 if key=="shield_fracture" else 10
                for n in range(arms):
                    a,b=math.tau*n/arms+.07,math.tau*(n+.65)/arms
                    r=radius*.85
                    d.line((round(24+math.cos(a)*r),round(24+math.sin(a)*r),
                            round(24+math.cos(b)*r),round(24+math.sin(b)*r)),fill=main if index<4 else low)
            frames.append(im)
        export.save("r2_"+key,frames,timings=[32,33,38,42,50,56,58,60])


def projectiles(export):
    for key, colors in {
        "coil_bolt": (BLUE,CYAN,ICE),
        "drone_bolt": ("#563e92",PURPLE,LIGHT),
        "hive_bolt": (VIOLET,GOLD,ICE),
        "hostile_bolt": ("#91384d",RED,GOLD),
        "hostile_lance": ("#853649",GOLD,LIGHT),
    }.items():
        im=layer(24)
        d=ImageDraw.Draw(im)
        shadow, main, core=colors
        d.polygon([(12,3),(15,7),(15,15),(12,20),(9,15),(9,7)],fill=shadow)
        d.polygon([(12,4),(14,8),(14,14),(12,17),(10,14),(10,8)],fill=main)
        d.line([(12,6),(12,13)],fill=core)
        d.point((11,17),fill=main)
        d.point((12,21),fill=shadow)
        export.save("r2_"+key,[im])


def main():
    p=argparse.ArgumentParser()
    p.add_argument("--output",type=Path,default=HERE)
    a=p.parse_args()
    export=Export(a.output)
    turret(export)
    hull_armor(export)
    mounts(export)
    exhaust(export)
    charges(export)
    projectiles(export)
    for key,config in ENEMIES.items():
        enemy_layer(export,key,config)
    (a.output/"manifest.json").write_text(json.dumps({
        "source":"Original second-stage pixel layers. Refined enemy layers use previously authored hulls in art-direction as the silhouette.",
        "entries":export.entries
    },indent=2)+"\n")

if __name__ == "__main__":
    main()
