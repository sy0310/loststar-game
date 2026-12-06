"""Finish the generated icon masters and author independent top-down pixel cels."""
from hashlib import sha256
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent / "art"
INK, DEEP, STEEL, LILAC = "#151628", "#282840", "#625d86", "#b1aacd"
EDGE, BRONZE, COPPER = "#e6cfdd", "#765371", "#d6a479"
CYAN, VIOLET = "#67dffc", "#b6a9ff"


def icons(master, destination, variant):
    alpha = master.getchannel("A")
    master = master.crop(alpha.point(lambda value: 255 if value >= 128 else 0).getbbox())
    for size in (16,24,32,64,96,128):
        padding = max(1, round(size*.065))
        factor = (size-2*padding)/max(master.size)
        raster = master.resize(tuple(round(axis*factor) for axis in master.size), Image.Resampling.LANCZOS)
        palette = 24 if size<=24 else 40 if size==32 else 96
        alpha = raster.getchannel("A").point(lambda value: 255 if value >= 117 else 0)
        raster = raster.convert("RGB").quantize(colors=palette, dither=Image.Dither.NONE).convert("RGBA")
        raster.putalpha(alpha)
        panel = Image.new("RGBA",(size,size))
        panel.alpha_composite(raster,((size-raster.width)//2,(size-raster.height)//2))
        if size<=32:
            draw=ImageDraw.Draw(panel)

            def point(x,y):
                return round(size*x),round(size*y)

            if variant=="a":
                draw.line([point(.52,.49),point(.76,.31),point(.84,.24)],fill="#21344e")
                draw.line([point(.52,.45),point(.69,.32)],fill="#a6f3ff")
                draw.point(point(.41,.59),fill=CYAN)
            else:
                for x,y,color in ((.37,.58,CYAN),(.52,.49,VIOLET),(.65,.38,"#decdff")):
                    draw.line([point(x,y),point(x+.034,y+.054)],fill=color)
        panel.save(destination/f"piercebeam-{size}.png",optimize=True)


def turret(variant, frame):
    long = variant=="a"
    w,h = (51,75) if long else (57,66)
    x = w//2
    displacement = (0,0,-2,2)[frame]
    palette=("#285779","#49a5c9","#cefcff","#95dfff") if long else (
        "#3b4c88","#7a79d7","#e1ddff","#b0bcff")
    image=Image.new("RGBA",(w,h))
    draw=ImageDraw.Draw(image)

    def poly(color, points):
        draw.polygon([(x+a,b+displacement) for a,b in points],fill=color)

    def mirrored(color, points):
        for sign in (-1,1):
            poly(color,[(a*sign,b) for a,b in points])

    bottom=h-4
    poly(INK,[(-17,bottom-4),(-22,bottom-16),(-18,37),(-11,28),(11,28),(18,37),(22,bottom-16),(17,bottom-4),(10,bottom),(-10,bottom)])
    poly(DEEP,[(-15,bottom-6),(-20,bottom-17),(-16,38),(-9,30),(9,30),(16,38),(20,bottom-17),(15,bottom-6),(8,bottom-2),(-8,bottom-2)])
    mirrored(STEEL,[(8,bottom-4),(15,bottom-9),(17,bottom-18),(13,42),(9,44)])
    mirrored(COPPER,[(12,bottom-13),(17,bottom-18),(17,bottom-24),(14,bottom-24),(14,bottom-19),(10,bottom-15)])
    if long:
        mirrored(INK,[(4,4),(14,4),(19,9),(18,27),(22,31),(22,41),(17,48),(5,47),(5,30),(4,27)])
        mirrored(STEEL,[(6,6),(13,6),(17,10),(16,30),(20,33),(20,39),(16,45),(7,45),(7,32),(6,28)])
        mirrored(EDGE,[(6,6),(13,6),(16,9),(7,10),(7,22),(6,23)])
        mirrored(DEEP,[(10,10),(16,10),(15,24),(12,26),(10,22)])
        mirrored(palette[frame],[(7,11),(9,10),(9,27),(8,34),(7,32)])
        for y in (15,31,42):
            mirrored(BRONZE,[(5,y),(18,y-1),(20,y+2),(17,y+5),(5,y+5)])
            mirrored(COPPER,[(6,y),(17,y-1),(18,y+1),(6,y+2)])
        poly(INK,[(-8,45),(-6,41),(6,41),(8,45),(8,61),(4,65),(-4,65),(-8,61)])
        poly("#25446f",[(-6,46),(-4,44),(4,44),(6,46),(6,60),(3,63),(-3,63),(-6,60)])
        for y in (48,53,58):
            poly(palette[frame],[(-5,y),(0,y-2),(5,y),(5,y+2),(0,y+1),(-5,y+2)])
        for side in (-1,1):
            for y in (18,34,44,61):
                draw.point((x+side*15,y+displacement),fill=EDGE)
    else:
        mirrored(INK,[(4,5),(14,5),(19,10),(19,20),(25,28),(25,45),(22,51),(12,48),(8,38),(4,34)])
        mirrored(STEEL,[(6,7),(13,7),(17,11),(17,21),(23,29),(23,44),(20,48),(14,45),(11,36),(6,33)])
        mirrored(LILAC,[(8,9),(13,8),(16,11),(15,22),(21,30),(21,34),(16,31),(12,22),(10,15)])
        mirrored(COPPER,[(5,8),(8,7),(8,19),(6,23),(5,22)])
        mirrored(DEEP,[(17,30),(22,33),(22,42),(19,43),(17,39)])
        for stage,y in enumerate((23,34,45)):
            lit=palette[frame] if stage>=2-frame else "#484a79"
            spread=8+stage*2
            poly(INK,[(-spread-1,y),(-spread+2,y-4),(spread-2,y-4),(spread+1,y),(spread+1,y+7),(-spread-1,y+7)])
            poly(lit,[(-spread+2,y),(-spread+4,y-2),(spread-4,y-2),(spread-2,y),(spread-2,y+4),(-spread+2,y+4)])
            poly(LILAC,[(-spread,y+1),(-spread+2,y-2),(-spread+3,y-1),(-spread+3,y+6),(-spread,y+6)])
            poly(COPPER,[(spread-3,y-2),(spread-1,y-1),(spread,y+1),(spread,y+6),(spread-3,y+6)])
            draw.line((x-4,y+displacement,x+4,y+displacement),fill=EDGE if frame>=2 else "#7b84a9")
        mirrored(EDGE,[(10,8),(13,8),(15,10),(13,11),(10,10)])
    for y in (bottom-11,bottom-7,bottom-4):
        mirrored("#9d91b5",[(6,y),(10,y),(10,y+1),(6,y+1)])
    return image


def contact(variant,frame):
    image=Image.new("RGBA",(39,31)); draw=ImageDraw.Draw(image)
    color=CYAN if variant=="a" else VIOLET
    for sign in (-1,1):
        for index in range(3):
            x=19+(index-1)*5+frame*2
            y=15+sign*(3+index+frame*2)
            draw.polygon([(x-3,y),(x+2,y-2),(x+5,y),(x,y+1)],fill=color if index else EDGE)
            if frame<2:
                draw.point((x+6,y+sign),fill="#eff8ff")
    if frame<2:
        draw.line((13+frame,15,25+frame*2,15),fill="#fbf4ec",width=1)
    return image


def sheet(path, asset_id, frames, anchor, scale, assets):
    w,h=frames[0].size
    atlas=Image.new("RGBA",(w*len(frames),h))
    rows=[]
    for i,frame in enumerate(frames):
        frame.save(path/f"{asset_id}-{i}.png",optimize=True)
        atlas.paste(frame,(i*w,0))
        rows.append({"x":i*w,"y":0,"width":w,"height":h,"anchor":anchor,"bounds":frame.getbbox(),"durationMs":50})
    output=path/f"{asset_id}@2x.png"
    atlas.resize((atlas.width*2,atlas.height*2),Image.Resampling.NEAREST).save(output,optimize=True)
    assets[asset_id]={"src":f"./assets/ev01/{output.name}","nativeSize":atlas.size,"kind":"effect","drawScale":scale,
                      "frames":rows,"anchors":{},"sha256":sha256(output.read_bytes()).hexdigest()}


def main():
    master=Image.open(ROOT/"source/EV01-icon-master.png").convert("RGBA")
    assert master.getchannel("A").getextrema()==(0,255)
    midpoint=master.width//2
    for variant,bounds in (("a",(0,0,midpoint,master.height)),("b",(midpoint,0,master.width,master.height))):
        folder=ROOT/variant
        icons(master.crop(bounds),folder,variant)
        assets={}
        sheet(folder,"ev01_turret",[turret(variant,i) for i in range(4)],
              (25,52) if variant=="a" else (28,47), .72,assets)
        sheet(folder,"ev01_contact",[contact(variant,i) for i in range(4)],(19,15),.78,assets)
        (folder/"catalog.json").write_text(json.dumps(assets,indent=2)+"\n")


if __name__=="__main__":
    main()
