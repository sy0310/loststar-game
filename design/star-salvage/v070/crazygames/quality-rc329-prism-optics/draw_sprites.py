"""Original optical animation cels for W07; pixel work authored at runtime scale."""
from hashlib import sha256
import json
from math import cos, sin, tau
from pathlib import Path
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parent
PINK="#f9a5e4"
RUBY="#cd619b"
LILAC="#b492d9"
PEARL="#fff0f5"
ROSE="#f187b8"
DARK="#74417d"


def wedge(draw, center, angle, corners, color):
    x,y=center
    draw.polygon([(round(x+u*cos(angle)-v*sin(angle)),round(y+u*sin(angle)+v*cos(angle)))
                  for u,v in corners], fill=color)


def launch(variant,stage):
    image=Image.new("RGBA",(29,29))
    d=ImageDraw.Draw(image)
    c=(14,14)
    if variant=="a":
        shift=(2,3,5,7)[stage]
        shade=(PEARL,PINK,ROSE,LILAC)[stage]
        for turn in (0,tau/3,2*tau/3):
            wedge(d,c,turn,[(shift,-1),(shift+4,-2),(shift+6,0),(shift+3,2)],RUBY)
            wedge(d,c,turn,[(shift+1,-1),(shift+5,-1),(shift+3,1)],shade)
        if stage<2:
            d.polygon([(14,11),(17,14),(14,17),(11,14)],fill=PEARL)
    else:
        spacing=(4,6,7,9)[stage]
        for side in (-1,1):
            x=14+side*spacing
            d.polygon([(x,6),(x+side*3,10),(x+side*2,17),(x,21),(x-side*2,17),(x-side,10)],
                      fill=(LILAC,PINK,ROSE,DARK)[stage])
            d.line((x,8,x+side,11,x,17),fill=PEARL if stage<2 else PINK)
        if stage<2:
            d.polygon([(14,8),(16,14),(14,19),(12,14)],fill=PEARL)
    return image


def shard(variant,stage):
    image=Image.new("RGBA",(13,13))
    d=ImageDraw.Draw(image)
    if variant=="a":
        if stage%2:
            d.polygon([(5,2),(8,4),(8,8),(4,10),(3,7)],fill=RUBY)
            d.polygon([(5,3),(7,5),(5,7),(4,7)],fill=PINK)
        else:
            d.polygon([(6,2),(10,6),(6,10),(3,6)],fill=DARK)
            d.polygon([(6,3),(9,6),(6,8),(4,6)],fill=LILAC)
            d.line((6,4,7,6,6,7),fill=PEARL)
    else:
        d.polygon([(5,3),(8,4),(7,9),(4,8)],fill=ROSE)
        d.point((6,5),fill=PEARL)
    return image


def impact(variant,stage):
    image=Image.new("RGBA",(37,37))
    d=ImageDraw.Draw(image)
    c=(18,18)
    reach=(5,8,11,13)[stage]
    if variant=="a":
        for index in range(5):
            turn=index*tau/5+.18
            wedge(d,c,turn,[(reach,-2),(reach+4,-1),(reach+3,2),(reach-1,2)],
                (PINK,ROSE,LILAC,DARK)[stage])
            if stage<3:
                wedge(d,c,turn,[(reach+1,-1),(reach+3,-1),(reach+2,1)],PEARL)
        if stage<2:
            d.polygon([(18,14),(21,18),(18,22),(15,18)],fill=(PEARL,PINK)[stage])
    else:
        for index in range(4):
            turn=index*tau/4+tau/8
            wedge(d,c,turn,[(reach,-4),(reach+3,-3),(reach+5,0),(reach+2,2),(reach,4),(reach+1,0)],
                (PEARL,PINK,ROSE,DARK)[stage])
            if stage<2:
                wedge(d,c,turn,[(reach+2,-2),(reach+4,0),(reach+2,1)],PEARL)
        if stage==0:
            d.polygon([(18,13),(22,18),(18,23),(14,18)],fill=PEARL)
    return image


def main():
    for variant in ("a","b"):
        native=ROOT/"art/raw"/variant
        sheets=ROOT/"art/sheets"/variant
        native.mkdir(parents=True,exist_ok=True)
        sheets.mkdir(parents=True,exist_ok=True)
        catalog={}
        for kind,builder,anchor,scale in (("launch",launch,(14,14),.84),("shard",shard,(6,6),.65),
                                         ("impact",impact,(18,18),.89)):
            frames=[builder(variant,num) for num in range(4)]
            w,h=frames[0].size
            atlas=Image.new("RGBA",(w*4,h))
            index=[]
            for i,frame in enumerate(frames):
                frame.save(native/f"{kind}-{i}.png",optimize=True)
                atlas.paste(frame,(i*w,0))
                index.append({"x":i*w,"y":0,"width":w,"height":h,
                    "anchor":anchor,"bounds":frame.getbbox(),"durationMs":48})
            path=sheets/f"{kind}@2x.png"
            atlas.resize((atlas.width*2,atlas.height*2),Image.Resampling.NEAREST).save(path,optimize=True)
            catalog["rc329_"+kind]={"src":f"./assets/rc329/{path.name}","nativeSize":atlas.size,
                "kind":"effect","drawScale":scale,"frames":index,"anchors":{},"sha256":sha256(path.read_bytes()).hexdigest()}
        (sheets/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
