"""Grade RC3.6's existing parallax layers and crop the mine-carrier missile sprite."""
import argparse
import json
from pathlib import Path
from PIL import Image
import importlib.util

HERE=Path(__file__).resolve().parent
prep_path=HERE.parent/"quality-rc360-global/prepare_art.py"
spec=importlib.util.spec_from_file_location("retained_art",prep_path)
prep=importlib.util.module_from_spec(spec)
spec.loader.exec_module(prep)

def grade(src,layer):
    channels=list(src.convert("RGBA").split())
    if layer=="far":
        rgb=[int(min(255,max(0,(v-5)*1.30+9))) for v in range(256)]
        channels=[c.point(rgb) for c in channels[:3]]+[channels[3]]
    else:
        scale,shift,opacity=(1.40,4,1.31) if layer=="mid" else (1.25,3,1.12)
        rgb=[int(min(142,v*scale+shift)) for v in range(256)]
        channels=[c.point(rgb) for c in channels[:3]]+[channels[3].point(lambda a:min(255,int(a*opacity)))]
    return Image.merge("RGBA",tuple(channels))

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("baseline_root",type=Path)
    args=cli.parse_args()
    rows={}
    def out(id,src,parent,native=None):
        name=f"{id}@2x.png"
        src.save(HERE/"art"/name,optimize=True)
        rows[id]={"file":name,"parent":parent,"native":native}
    for scene in prep.SCENES:
        for layer in ("far","mid","decor"):
            id=f"r2_scene_{scene}_{layer}"
            parent=f"assets/rc360/{id}@2x.png"
            with Image.open(args.baseline_root/parent) as image:
                out(id,grade(image,layer),parent)
    # The scarlet spindle has more body and a broader shroud than a needle projectile.
    hardware=prep.load("hardware")
    body=prep.remove_key(prep.cell(hardware,13,4,4))
    out("r61_siege_torpedo",prep.fit(body,(64,64),(23,42)),"assets/a01/missile_body@2x.png",[32,32])
    (HERE/"art-map.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n")

if __name__=="__main__":
    main()
