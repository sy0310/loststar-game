"""Native transparent gravity-anchor and repair-pod animation cels."""
from hashlib import sha256
import json
from math import cos, sin, radians
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
INK, SHADOW, COAL = "#151222", "#272039", "#39304b"
STEEL, EDGE, LILAC = "#897ab4", "#d4c2ee", "#a990df"
COPPER, RUST, GOLD = "#ad6349", "#683e3b", "#f0a474"
DEEP, MINT, GREEN = "#183d3d", "#b1f5d1", "#3caa88"


def gravity(frame):
    image = Image.new("RGBA", (59, 59))
    draw = ImageDraw.Draw(image)
    center = 29

    def polar(radius, angle):
        a = radians(angle)
        return round(center+sin(a)*radius), round(center-cos(a)*radius)

    def shell(radius_a, radius_b, start, end, color):
        path = [polar(radius_a, a) for a in range(start, end+1, 3)]
        path.extend(polar(radius_b, a) for a in range(end, start-1, -3))
        draw.polygon(path, fill=color)

    # Real see-through recesses divide the three rim sections.
    for yaw in (0, 120, 240):
        shell(26, 16, yaw+9, yaw+114, INK)
        shell(24, 17, yaw+12, yaw+111, COAL)
        shell(23, 21, yaw+18, yaw+105, STEEL)
        shell(22, 21, yaw+24, yaw+69, EDGE)
        shell(19, 17, yaw+15, yaw+108, "#5b477f")
        for offset in (37, 65, 92):
            slot = yaw+offset
            shell(24, 17, slot, slot+3, SHADOW)
            a, b = polar(21, slot+6), polar(19, slot+6)
            draw.line((a,b), fill=LILAC)
        for offset in (30, 82):
            x,y = polar(22,yaw+offset)
            draw.rectangle((x-1,y-1,x+1,y+1),fill=INK)
            draw.point((x,y),fill=GOLD)
        shell(16, 14, yaw+18, yaw+102, INK)
        shell(15, 14, yaw+24, yaw+96, ("#594784","#7659b7","#b799f6","#876dca")[frame])
        for offset in (43, 74):
            draw.point(polar(17, yaw+offset), fill=EDGE)

    # Three radial articulated jaws share the old anchor's radial silhouette.
    reach = (0,1,2,1)[frame]
    for yaw in (0, 120, 240):
        angle = radians(yaw)
        def arm(color, points):
            draw.polygon([(round(center+x*cos(angle)-y*sin(angle)),
                           round(center+x*sin(angle)+y*cos(angle))) for x,y in points],fill=color)

        arm(INK,[(-8,-27),(4,-28),(8,-24),(8,-15),(3,-11+reach),(-4,-11+reach),(-8,-15)])
        arm(RUST,[(-7,-25),(3,-26),(6,-22),(6,-16),(1,-12+reach),(-4,-13+reach),(-7,-16)])
        arm(COPPER,[(-6,-24),(2,-25),(5,-22),(3,-20),(-2,-20),(-6,-18)])
        arm(GOLD,[(-6,-24),(1,-25),(3,-24),(-3,-23),(-5,-21)])
        arm(INK,[(-4,-19),(4,-20),(5,-17),(1,-15),(-3,-16)])
        arm(STEEL,[(-2,-19),(3,-19),(3,-17),(0,-16),(-2,-17)])
        arm(COPPER,[(-5,-16),(0,-16),(0,-13+reach),(-4,-14+reach)])
        arm(LILAC,[(1,-14+reach),(4,-16),(2,-12+reach),(0,-11+reach)])

    draw.ellipse((19,19,39,39),fill=INK)
    draw.arc((20,20,38,38),194,316,fill="#534178",width=1)
    draw.arc((22,22,36,36),202,283,fill=("#4e3d68","#7559a8","#b6a3f3","#74599e")[frame],width=1)
    draw.line([(25,31),(27,29),(31,29),(33,27)],fill=("#574070","#795db5","#d6c3f7","#9274c9")[frame])
    draw.point((29,30),fill=LILAC)
    return image


def repair(frame):
    image = Image.new("RGBA", (55,39))
    d = ImageDraw.Draw(image)
    p = lambda color, pts: d.polygon(pts,fill=color)
    p(INK,[(2,9),(8,3),(35,4),(41,10),(42,28),(35,35),(7,34),(1,27)])
    p(COAL,[(3,10),(9,5),(33,6),(39,11),(40,27),(34,33),(8,32),(3,26)])
    p(STEEL,[(4,10),(9,6),(32,7),(37,10),(34,14),(8,14),(4,16)])
    p(EDGE,[(5,10),(10,6),(31,7),(34,9),(11,9),(7,13),(5,13)])
    p("#5f567d",[(4,17),(8,15),(13,17),(13,28),(8,30),(4,26)])
    p("#656082",[(14,26),(34,24),(38,26),(34,32),(16,32)])
    d.line([(8,30),(14,32),(30,32)],fill="#a198bc")
    for x in (13,18,29,34):
        d.line((x,9,x-2,12),fill="#514660")
        d.point((x,8),fill=EDGE)
    for y in (18,21,24):
        d.line((6,y,10,y-1),fill=INK)
        d.point((6,y-1),fill=STEEL)
    p(INK,[(14,12),(29,12),(34,16),(33,24),(28,28),(13,27),(11,23),(11,16)])
    p(DEEP,[(15,13),(27,13),(32,17),(31,23),(27,26),(14,25),(12,21),(13,16)])
    p(("#297461","#3eac83","#67db9d","#43b991")[frame],
      [(16,14),(26,14),(30,17),(29,22),(26,25),(15,24),(14,21),(14,17)])
    p((GREEN,MINT,"#e0ffdf","#a9f8ca")[frame],[(16,15),(25,15),(27,17),(25,19),(15,18)])
    d.line((15,22,26,23),fill=DEEP)
    for x in (16,21,26):
        d.line((x,15,x+1,17),fill="#e0ffe4" if frame==2 else "#72c5a3")
    d.line([(17,28),(24,29),(28,28)],fill=RUST)
    d.point((19,29),fill=GOLD)
    d.point((26,29),fill=GOLD)

    # Each hinged arm has two links and a fork, with articulated silhouettes at every phase.
    for side in (-1,1):
        hinge=(36,19+side*9)
        elbow=(42+(frame in (1,2)),19+side*(11 if frame==0 else 8))
        tip=(49+(frame==2),19+side*(9 if frame==0 else 5))
        d.line((hinge,elbow,tip),fill=INK,width=8)
        d.line((hinge,elbow,tip),fill=STEEL,width=4)
        d.line((hinge,elbow,tip),fill=EDGE,width=1)
        x,y=elbow
        d.rectangle((x-2,y-2,x+2,y+2),fill=RUST)
        d.rectangle((x-1,y-1,x+1,y+1),fill=COPPER)
        d.point((x,y-1),fill=GOLD)
        tx,ty=tip
        p(INK,[(tx-1,ty-3),(tx+3,ty-4),(tx+5,ty-2),(tx+3,ty),(tx+5,ty+2),(tx+3,ty+4),(tx-1,ty+3)])
        d.line((tx,ty-2,tx+3,ty-2),fill=STEEL)
        d.line((tx,ty+2,tx+3,ty+2),fill=EDGE)
        d.point((tx+1,ty),fill=MINT if frame else GREEN)
    return image


def main():
    frameset = {"gravity": (gravity,(29,29),.77), "repairpod": (repair,(24,19),.59)}
    catalog = {}
    for name,(make,anchor,scale) in frameset.items():
        frames = [make(i) for i in range(4)]
        width,height=frames[0].size
        atlas=Image.new("RGBA",(width*len(frames),height))
        indexed=[]
        for number,frame in enumerate(frames):
            atlas.paste(frame,(number*width,0))
            frame.save(ROOT/f"art/raw/{name}-{number}.png",optimize=True)
            indexed.append({"x":number*width,"y":0,"width":width,"height":height,
                "anchor":anchor,"bounds":frame.getbbox(),"durationMs":60})
        path=ROOT/f"art/sheets/{name}@2x.png"
        atlas.resize((atlas.width*2,atlas.height*2),Image.Resampling.NEAREST).save(path,optimize=True)
        catalog[f"rc328_{name}"]={"src":f"./assets/rc328/{path.name}","nativeSize":atlas.size,
            "kind":"effect","drawScale":scale,"frames":indexed,"anchors":{},"sha256":sha256(path.read_bytes()).hexdigest()}
    (ROOT/"art/sheets/catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
