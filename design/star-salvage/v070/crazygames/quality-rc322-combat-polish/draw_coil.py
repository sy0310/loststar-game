"""Author the slim W03 yoke and fixed port-side saddle in native pixels."""
import json
import importlib.util
from hashlib import sha256
from pathlib import Path

from PIL import Image

ROOT=Path(__file__).resolve().parent
BASELINE=ROOT.parent/"quality-rc321-combat-weapons"
spec=importlib.util.spec_from_file_location("sprites",BASELINE/"draw_sprites.py")
base=importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)


def coil(phase):
    image,p,r=base.sprite((26,25))
    # Twin open tips flank (13,5). The black negative space is kept open.
    p("ink",(4,2),(7,1),(10,2),(11,5),(10,8),(11,9),(15,9),(16,8),(15,5),(16,2),(19,1),(22,2),
      (23,7),(21,10),(21,19),(19,23),(16,24),(9,24),(6,23),(4,19),(4,10),(3,7))
    p("depth",(4,5),(7,2),(10,4),(9,7),(9,10),(11,11),(15,11),(17,10),(17,7),(16,4),
      (19,2),(22,4),(22,7),(20,10),(20,19),(18,22),(15,23),(10,23),(7,22),(5,19),(5,10))
    p("steel",(5,3),(8,2),(10,4),(9,5),(6,6),(4,7),(4,5))
    p("steel",(16,4),(18,2),(21,2),(22,5),(22,7),(19,6),(17,5))
    p("white",(5,3),(8,2),(9,3),(7,4),(4,6))
    p("silver",(17,3),(19,2),(21,3),(21,4),(19,3))
    r("shadow",(5,8,8,9),(17,8,20,9),(6,17,8,18),(17,17,19,18))
    r("violet",(5,10,8,11),(17,10,20,11),(6,18,8,19),(17,18,19,19))
    r("insulator",(7,9,8,11),(17,9,18,11),(7,17,8,19),(17,17,18,19))
    r("lilac",(7,10,7,10),(18,10,18,10))
    p("well",(10,9),(15,9),(17,12),(17,18),(15,21),(10,21),(8,18),(8,12))
    r("copperDark",(9,12,16,17))
    for y in (12,14,16):
        r("copper",(9,y,16,y))
        r("bronze",(9,y,13,y))
        r("gold",(10,y,10,y))
    r("bronze",(9,13,9,17))
    r("steel",(10,10,15,10),(10,18,15,18),(8,21,17,21))
    r("silver",(10,10,12,10),(10,18,12,18),(11,21,14,21))
    r("depth",(10,22,15,22))
    r(("teal","blue","ion")[phase],(9,5,9,6),(16,5,16,6),(12,20,13,20))
    if phase==2:
        r("violetGlow",(10,6,11,6),(13,5,15,5))
        r("ion",(11,5,12,5),(13,6,14,6))
    return image


def saddle():
    image,p,r=base.sprite((14,12))
    # Steel side rail follows the hull. The exposed feed ends below the rotating yoke.
    p("ink",(1,3),(3,1),(10,1),(13,3),(13,8),(11,10),(3,10),(1,8))
    p("depth",(1,4),(3,2),(10,2),(12,4),(12,7),(10,9),(3,9),(1,7))
    p("steel",(3,2),(10,2),(11,4),(8,5),(3,4))
    r("silver",(5,2,9,2))
    r("shadow",(3,6,10,7))
    r("copperDark",(3,7,8,8))
    r("copper",(3,7,7,7))
    r("bronze",(4,7,5,7))
    r("teal",(9,4,11,4),(9,8,10,8))
    r("blue",(10,4,10,4))
    return image


def main():
    out=ROOT/"art/runtime"
    native=ROOT/"art/native"
    out.mkdir(parents=True,exist_ok=True)
    native.mkdir(parents=True,exist_ok=True)
    catalog={}
    for name,images,anchor,scale,anchors,src in (
        ("rc321_arc",[coil(i) for i in range(3)],(13,15),.85,{"electrode":[13,5]},
         "./assets/rc321/rc321_arc@2x.png"),
        ("rc322_arc_saddle",[saddle()],(7,6),.82,{},"./assets/rc322/rc322_arc_saddle@2x.png"),
    ):
        w,h=images[0].size
        atlas=Image.new("RGBA",(w*len(images),h))
        frames=[]
        for i,image in enumerate(images):
            image.save(native/f"{name}-{i}.png")
            atlas.paste(image,(w*i,0))
            frames.append({"x":w*i,"y":0,"width":w,"height":h,"anchor":anchor,
                           "durationMs":45,"bounds":image.getbbox()})
        target=out/Path(src).name
        atlas.resize((atlas.width*2,atlas.height*2),Image.Resampling.NEAREST).save(target,optimize=True)
        catalog[name]={"nativeSize":list(atlas.size),"src":src,"kind":"effect","drawScale":scale,
                       "forward":[0,-1],"frames":frames,"anchors":anchors,
                       "sha256":sha256(target.read_bytes()).hexdigest()}
    (ROOT/"art/catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
