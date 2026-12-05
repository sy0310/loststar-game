"""Native mechanical links, welding stamps, and repair pulses for W09."""
from hashlib import sha256
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parent
INK="#20192d"
SHADE="#4c425d"
STEEL="#ada8c4"
EDGE="#e2d9e7"
COPPER="#bd7753"
MINT="#aefcce"
GREEN="#61d596"
TEAL="#268067"
WHITE="#eaffe7"


def link(frame):
    image=Image.new("RGBA",(22,11))
    d=ImageDraw.Draw(image)
    d.polygon([(1,3),(4,1),(17,1),(21,4),(20,7),(17,9),(4,9),(1,7)],fill=INK)
    d.polygon([(3,3),(6,2),(17,2),(19,4),(18,7),(6,8),(3,7)],fill=SHADE)
    d.line((5,3,17,3),fill=EDGE,width=2)
    d.line((6,6,16,6),fill=STEEL,width=1)
    d.rectangle((3,4,5,6),fill=COPPER)
    d.rectangle((17,4,19,6),fill=COPPER)
    d.line((7,5,9,5),fill=MINT if frame else TEAL)
    return image


def clamp(frame):
    image=Image.new("RGBA",(17,17))
    d=ImageDraw.Draw(image)
    d.polygon([(3,3),(8,2),(15,4),(16,8),(15,13),(8,14),(3,13),(1,8)],fill=INK)
    d.polygon([(3,5),(8,3),(11,5),(11,11),(8,13),(3,11),(2,8)],fill=SHADE)
    d.line([(6,5),(12,4),(14,6)],fill=STEEL,width=2)
    d.line([(6,11),(12,12),(14,10)],fill=EDGE,width=2)
    d.ellipse((4,6,8,10),fill=COPPER)
    d.point((6,7),fill=EDGE)
    d.line((10,8,13,8),fill=MINT if frame else TEAL,width=1)
    return image


def spark(frame):
    image=Image.new("RGBA",(23,23))
    d=ImageDraw.Draw(image)
    d.polygon([(10,6),(12,6),(12,9),(16,9),(16,11),(12,11),(12,15),(10,15),(10,11),(6,11),(6,9),(10,9)],
        fill=(WHITE,MINT,GREEN,TEAL)[frame])
    spread=(0,2,3,5)[frame]
    for x,y in ((-4,-3),(4,-3),(-4,3),(4,3)):
        xx=11+x+(spread if x>0 else -spread)
        yy=10+y+(spread//2 if y>0 else -spread//2)
        d.rectangle((xx,yy,xx+1,yy+1),fill=(GREEN,MINT,GREEN,TEAL)[frame])
    return image


def dose(frame):
    image=Image.new("RGBA",(19,11))
    d=ImageDraw.Draw(image)
    d.polygon([(0,5),(3,2),(13,2),(18,5),(14,8),(4,8)],fill=TEAL)
    d.polygon([(3,5),(5,3),(12,3),(16,5),(12,7),(5,7)],fill=GREEN)
    d.line((6,4,12+(frame%2),4),fill=MINT,width=2)
    d.point((10,5),fill=WHITE)
    return image


def patch(frame):
    image=Image.new("RGBA",(23,23))
    d=ImageDraw.Draw(image)
    d.polygon([(9,3),(13,3),(13,8),(18,8),(18,12),(13,12),(13,18),(9,18),(9,12),(4,12),(4,8),(9,8)],
        fill=(TEAL,TEAL,GREEN,TEAL)[frame])
    d.polygon([(10,4),(12,4),(12,9),(17,9),(17,11),(12,11),(12,17),(10,17),(10,11),(5,11),(5,9),(10,9)],
        fill=(WHITE,MINT,GREEN,MINT)[frame])
    d.line((6,6,7,6),fill=MINT)
    d.line((16,15,17,15),fill=GREEN)
    return image


def main():
    index={}
    for kind,builder,anchor,scale,count in (
        ("link",link,(11,5),.7,2),("clamp",clamp,(10,8),.69,2),
        ("spark",spark,(11,10),.86,4),("dose",dose,(9,5),.7,2),("patch",patch,(11,10),.88,4),
    ):
        frames=[builder(i) for i in range(count)]
        w,h=frames[0].size
        atlas=Image.new("RGBA",(w*count,h))
        entries=[]
        for i,frame in enumerate(frames):
            frame.save(ROOT/f"art/raw/{kind}-{i}.png",optimize=True)
            atlas.paste(frame,(i*w,0))
            entries.append({"x":i*w,"y":0,"width":w,"height":h,"anchor":anchor,
                "bounds":frame.getbbox(),"durationMs":60})
        path=ROOT/f"art/sheets/{kind}@2x.png"
        atlas.resize((w*count*2,h*2),Image.Resampling.NEAREST).save(path,optimize=True)
        index["rc330_"+kind]={"src":f"./assets/rc330/{path.name}","nativeSize":atlas.size,
            "kind":"effect","drawScale":scale,"frames":entries,"anchors":{},"sha256":sha256(path.read_bytes()).hexdigest()}
    (ROOT/"art/sheets/catalog.json").write_text(json.dumps(index,indent=2)+"\n")


if __name__=="__main__":
    main()
