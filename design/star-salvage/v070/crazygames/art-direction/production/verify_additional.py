#!/usr/bin/env python3
"""Check the four-board raster exports, source layers and reproducibility."""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image
from draw_additional import ROOT, digest
from draw_assets import NEAREST


def verify():
    source=ROOT/"additional"
    manifest=json.loads((source/"manifest.json").read_text())["entries"]
    counts={}
    from_source=0
    with TemporaryDirectory() as folder:
        subprocess.run([sys.executable,str(ROOT/"draw_additional.py"),"--output",folder],check=True)
        for file in Path(folder).rglob("*"):
            if file.is_file():
                assert file.read_bytes()==(source/file.relative_to(folder)).read_bytes(),file
                from_source+=1
    for id, spec in manifest.items():
        native=source/"native"/f"{id}.png"
        runtime=source/"runtime"/f"{id}@2x.png"
        assert digest(native)==spec["nativeSha256"] and digest(runtime)==spec["sha256"],id
        image=Image.open(native)
        assert image.mode=="RGBA" and image.size==tuple(spec["nativeSize"]),id
        maximum=image.getchannel("A").getextrema()
        if spec["kind"]=="background" and not id.endswith("_debris"):
            assert maximum==(255,255),id
        else:
            assert maximum[0]==0 and maximum[1]>0,id
        doubled=image.resize((image.width*2,image.height*2),NEAREST)
        assert doubled.tobytes()==Image.open(runtime).tobytes(),id
        for frame in spec["frames"]:
            x,y=frame["x"],frame["y"]
            area=image.crop((x,y,x+frame["width"],y+frame["height"]))
            assert area.getbbox()==tuple(frame["bounds"]),id
            if spec["kind"]=="background":
                assert frame["anchor"]==[frame["width"]/2,frame["height"]/2],id
        layers=spec.get("layers")
        if layers:
            assembled=Image.new("RGBA",image.size)
            for key, wanted in layers.items():
                layer=source/"layers"/f"{id}-{key}.png"
                assert digest(layer)==wanted,layer
                assembled.alpha_composite(Image.open(layer))
            assert assembled.tobytes()==image.tobytes(),id
        counts[spec["kind"]]=counts.get(spec["kind"],0)+1
    return {"status":"PASS","spritesAndSheets":len(manifest),"recreatedFiles":from_source,"kindCounts":counts}


if __name__=="__main__":
    print(json.dumps(verify(),indent=2))
