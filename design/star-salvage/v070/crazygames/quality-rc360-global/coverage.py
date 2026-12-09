"""Link the registered catalog rows to the actual game-image calls and UI checks."""
import argparse
from collections import defaultdict
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("natural_draws",type=Path)
parser.add_argument("browser",type=Path)
args=parser.parse_args()
def read(path):
    return json.loads(path.read_text())
registry=read(ROOT/"asset-registry.json")
audit=read(args.browser)["scenes"]
natural=read(args.natural_draws)
upgrade_icons={row[0].removeprefix("./"):row[1:] for row in audit["after"]["assets"]["iconPaths"]}
art_mapped=defaultdict(list)
for name,item in audit["after"]["scenes"].items():
    for id in item["calls"]:
        art_mapped[id].append(name)
inventory={}
for id,row in (registry["catalog"]|registry["remapped"]).items():
    path=row.get("activePath",row.get("newPath"))
    inventory[id]={
        "path":path,"browserScene":art_mapped[id],"normalRunDraws":natural.get("/"+path,0),
        "evidence":[f"after-{scene}.png" for scene in art_mapped[id]],
        "status":"redrawn" if id in registry["remapped"] else "parent bytes",
    }
proof={"canvasAssetIDs":inventory,"uiDecodedThroughIconFunction":upgrade_icons,
       "normalGameCanvasPaths":natural,"visibleUiByScreen":audit["after"]["dom"],"mappedObserved":sum(bool(art_mapped[i]) for i in registry["remapped"]),
       "allMapped":len(registry["remapped"]),"note":"Unobserved paths are retained catalog entries or conditional routes. UI decoding alone is not an art sign-off."}
assert proof["mappedObserved"]==proof["allMapped"]
print(json.dumps(proof,indent=2,ensure_ascii=False))
