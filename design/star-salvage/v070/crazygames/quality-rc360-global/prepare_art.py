"""Extract the original signed-off-direction sheets into keyed, pixel-aligned runtime textures."""
import argparse
import hashlib
import json
import random
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT=Path(__file__).resolve().parent
OUT=ROOT/"art"
N=Image.Resampling.NEAREST
ZIP=Image.Resampling.BOX
ACTORS="skimmer tank ranger wisp lancer minelayer sentinel watcher courier elite elite_raider elite_warden elite_reaver elite_hive".split()
SCENES=("deep","salvage","station","gravity","storm")
PODS=("rail","spool","bay","gun")


def load(name):
    return Image.open(OUT/"source"/(name+".png")).convert("RGBA")


def cell(sheet,index,cols,rows):
    x,y=index%cols,index//cols
    w,h=sheet.size
    return sheet.crop((round(w*x/cols),round(h*y/rows),round(w*(x+1)/cols),round(h*(y+1)/rows)))


def remove_key(image):
    pixels=list(image.getdata())
    key_mask=Image.new("L",image.size)
    key_mask.putdata([255 if r>126 and b>130 and min(r,b)-g>92 and .73<r/b<1.3 else 0
                      for r,g,b,_ in pixels])
    edge=key_mask.filter(ImageFilter.MaxFilter(11))
    keyed=[]
    for (r,g,b,_),background,near in zip(pixels,key_mask.getdata(),edge.getdata()):
        if background or (near and r>68 and b>70 and r>b*.78 and min(r,b)-g>33):
            keyed.append((0,0,0,0))
        else:
            keyed.append((r,g,b,255))
    image.putdata(keyed)
    bbox=image.getbbox()
    assert bbox and (bbox[2]-bbox[0])>=12
    return image.crop(bbox)


def fit(image,canvas,safe):
    width,height=canvas
    factor=min(safe[0]/image.width,safe[1]/image.height)
    small=image.resize((round(image.width*factor),round(image.height*factor)),N)
    out=Image.new("RGBA",(width,height))
    out.alpha_composite(small,((width-small.width)//2,(height-small.height)//2))
    return out


def background(scene,i,nebula,objects):
    # Render static asset layers once. The game pans each cached texture at independent depths.
    size=(640,360)
    src=cell(nebula,i,3,2).convert("RGB")
    origin=(src.width//2,src.height//2)
    use_height=round(src.width*9/16)
    src=src.crop((0,origin[1]-use_height//2,src.width,origin[1]+use_height//2))
    far=ImageEnhance.Brightness(src.resize(size,ZIP)).enhance(.77)
    floor=Image.new("RGB",size,(7,10,20))
    far=Image.blend(far,floor,.22).convert("RGBA")
    draw=ImageDraw.Draw(far)
    rng=random.Random(76103+i*353)
    for _ in range(128):
        x,y=rng.randrange(3,637),rng.randrange(3,357)
        p=rng.randrange(30,85)
        draw.point((x,y),fill=(p,p+8,p+18,255))
    mid,decor=Image.new("RGBA",size),Image.new("RGBA",size)
    layouts=[
        [(4,105,108,42,-30),(7,511,287,56,24),(1,533,85,24,-20)],
        [(5,103,247,98,-22),(6,476,113,53,12),(4,389,304,36,-37),(14,534,269,24,18)],
        [(15,495,145,155,29),(5,107,289,56,17),(6,247,61,36,12)],
        [(7,483,116,91,35),(6,155,250,61,-23),(4,379,275,45,-5)],
        [(5,440,108,83,7),(4,150,241,52,-32),(15,556,299,54,20)],
    ]
    for idx,x,y,fit_width,angle in layouts[i]:
        piece=objects[idx].copy()
        piece.thumbnail((fit_width,fit_width),N)
        piece=piece.rotate(angle,N,expand=True)
        rgb=ImageEnhance.Brightness(piece.convert("RGB")).enhance(.41)
        rgb.putalpha(piece.getchannel("A").point(lambda a: a*55//100))
        mid.alpha_composite(rgb,(x-rgb.width//2,y-rgb.height//2))
    rd=ImageDraw.Draw(decor)
    for _ in range(31):
        x,y=rng.randrange(5,635),rng.randrange(5,355)
        p=rng.randrange(23,49)
        rd.point((x,y),fill=(p+11,p+15,p+20,182))
    for j,(idx,x,y) in enumerate([(14,91,86),(4,321,288),(7,568,202),(5,292,36)]):
        piece=objects[idx].copy()
        piece.thumbnail((13+(j%3)*5,13+(j%3)*5),N)
        dim=ImageEnhance.Brightness(piece.convert("RGB")).enhance(.38)
        dim.putalpha(piece.getchannel("A").point(lambda a: a*52//100))
        decor.alpha_composite(dim,(x,y))
    return far,mid,decor


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exploded_c_plus",type=Path)
    args=parser.parse_args()
    parent=args.exploded_c_plus
    catalog=json.loads(subprocess.check_output(["node","-e", "global.window=global;require(process.argv[1]);console.log(JSON.stringify(SurvivorArtCatalog))",str((parent/"src/art-catalog.js").resolve())]))
    source={n:load(n) for n in ("actors","nebula","hardware")}
    bosses=OUT/"source/bosses.png"
    if bosses.is_file():
        source["bosses"]=load("bosses")
    equip=OUT/"source/equipment.png"
    if equip.is_file():
        source["equipment"]=load("equipment")
    objects=[remove_key(cell(source["hardware"],i,4,4)) for i in range(16)]
    avatars=[remove_key(cell(source["actors"],i,4,4)) for i in range(16)]
    registry={"source":{name:hashlib.sha256((OUT/"source"/f"{name}.png").read_bytes()).hexdigest()
        for name in source},"remapped":{},"ui":{},"catalog":{}}
    def write(id,image,native,origin,call):
        name=f"{id}@2x.png"
        out=OUT/name
        assert image.size==(native[0]*2,native[1]*2)
        image.save(out,optimize=True)
        item=catalog.get(id)
        old=item["src"].removeprefix("./") if item else None
        registry["remapped"][id]={"nativeSize":native,"newPath":"assets/rc360/"+name,
            "previousPath":old,"runtime":call,"source":origin,"sha256":hashlib.sha256(out.read_bytes()).hexdigest()}
    for i,id in enumerate(ACTORS):
        item=catalog[id]
        asset=Image.open(parent/item["src"].removeprefix("./")).convert("RGBA")
        bounds=asset.getchannel("A").point(lambda a:255 if a>=100 else 0).getbbox()
        dims=(min(asset.width-4,bounds[2]-bounds[0]+1),min(asset.height-4,bounds[3]-bounds[1]+1))
        write(id,fit(avatars[i],asset.size,dims),item["nativeSize"],f"actors:{i}",
              "render → actorId → SurvivorArt.draw (facing, existing charge atlas and exhaust anchors)")
    for i,scene in enumerate(SCENES):
        for layer,image in zip(("far","mid","decor"),background(scene,i,source["nebula"],objects)):
            write(f"r2_scene_{scene}_{layer}",image.resize((1280,720),N),[640,360],f"nebula:{i} + hardware",
                  f"background → drawWorldTile (independent {layer} scroll)")
    if "bosses" in source:
        for i,name in enumerate(("guardian_a","weaver","ark","judicator")):
            base="r2_boss_"+name
            item=catalog[base+"_hull"]
            size=tuple(axis*2 for axis in item["nativeSize"])
            composite=Image.new("RGBA",size)
            for layer in ("hull","armor","modules"):
                component=Image.open(parent/catalog[base+"_"+layer]["src"].removeprefix("./")).convert("RGBA")
                composite.alpha_composite(component)
            bounds=composite.getbbox()
            region=(bounds[2]-bounds[0],bounds[3]-bounds[1])
            sprite=remove_key(cell(source["bosses"],i,2,2)).resize(region, N)
            hull=Image.new("RGBA",size)
            hull.alpha_composite(sprite,bounds[:2])
            # Integrate silhouette detail while keeping original gameplay footprint and gaps.
            clipped=Image.new("RGBA",size)
            clipped.putdata([(r,g,b,min(a,mask)) for (r,g,b,a),mask in
                             zip(hull.getdata(),composite.getchannel("A").getdata())])
            composite.alpha_composite(clipped)
            write(base+"_hull",composite,item["nativeSize"],f"bosses:{i} + signed silhouette",
                  "drawWorldBoss hull with inherited reactor, real muzzle, and separate charge pods")
    for i,pod in enumerate(PODS):
        size=[36,36]
        shape=fit(objects[i],(72,72),(45 if pod!="bay" else 59,66))
        write("r6_boss_"+pod,shape,size,f"hardware:{i}","r3BossMechanics recoil and r3BossFragments wreck")
        br=ImageEnhance.Brightness(shape.convert("RGB")).enhance(1.42)
        br.putalpha(shape.getchannel("A"))
        write("r6_boss_"+pod+"_lit",br,size,f"hardware:{i}","r3BossMechanics charge or fire")
    for id,i,n,d,caller in (
        ("r6_wreck_fragment",14,36,64,"r3BossFragments"),
        ("r6_refit_plate",5,24,31,"drawShip (purchased plating)"),
        ("r6_refit_salvage",6,24,38,"drawShip (salvage refit)"),
        ("xp_crystal",8,24,26,"render (xp)"),
        ("scrap",9,24,28,"render (scrap)"),
        ("heal_pickup",10,24,34,"render (heal)"),
        ("mine_marker",11,24,31,"drawHazards (actual mine latch and radius)"),
        ("r2_hostile_bolt",12,24,27,"render (actual hostile bolt)"),
        ("r2_hostile_lance",13,24,32,"render (actual needle/curl)"),
    ):
        write(id,fit(objects[i],(n*2,n*2),(d,d)),[n,n],f"hardware:{i}",caller)
    ids="lens lock capacitor cooler magnet armor refraction singularity repair eliteCache reserveShield salvage".split()
    if "equipment" in source:
        for i,id in enumerate(ids):
            sprite=remove_key(cell(source["equipment"],i,4,3))
            options={}
            for size in (32,64):
                name=f"ui-{id}-{size}.png"
                output=OUT/name
                fit(sprite,(size,size),(size-4,size-4)).save(output,optimize=True)
                options[str(size)]={"path":"assets/rc360/"+name,
                    "sha256":hashlib.sha256(output.read_bytes()).hexdigest(),
                    "previousPath":f"assets/rc3/{id}-{size}.png"}
            registry["ui"][id]={"source":f"equipment:{i}","runtime":"SurvivorRC3.icon (card, archive, pause)",
                "sizes":options}
    for id,item in catalog.items():
        path=item["src"].removeprefix("./")
        registry["catalog"][id]={"previousPath":path,"kind":item["kind"],
            "activePath":registry["remapped"].get(id,{}).get("newPath",path),
            "parentSHA256":hashlib.sha256((parent/path).read_bytes()).hexdigest()}
    (ROOT/"asset-registry.json").write_text(json.dumps(registry,ensure_ascii=False,indent=2)+"\n")
    print(len(registry["remapped"]),len(registry["ui"]),len(registry["catalog"]))


if __name__=="__main__":
    main()
