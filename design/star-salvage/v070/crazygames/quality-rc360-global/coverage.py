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
actors=set("skimmer tank ranger wisp lancer minelayer sentinel watcher courier elite elite_raider elite_warden elite_reaver elite_hive".split())
def art_note(id, active):
    if id in actors:
        return "旧版部分轮廓与材质依赖少量像素块。替换机体贴图并保留锚点及攻击状态。"
    if id.startswith("r2_scene_"):
        return "旧背景的细节密度偏低。重制对应星域图层并按原引擎独立滚动。"
    if id.startswith(("r6_boss_","r6_wreck_","r2_boss_")) and id in registry["remapped"]:
        return "原装甲细节及活动矩形炮组不足。使用当前舰体、机械炮组或实体裂片。"
    if id.startswith("r6_refit_"):
        return "旧外挂由引擎直接绘制矩形。改为贴图，沿用原挂点。"
    if id in registry["remapped"]:
        return "换用独立硬件或拾取物像素轮廓，验证实际位置和调用。"
    return "保留父包源文件，采样期有真实绘制。" if active else "保留父包源文件及解码记录，本次场景未见此 ID。"
for id,row in (registry["catalog"]|registry["remapped"]).items():
    path=row.get("activePath",row.get("newPath"))
    drawn=natural.get("/"+path,0)
    inventory[id]={
        "path":path,"browserScene":art_mapped[id],"normalRunDraws":drawn,
        "evidence":[f"media/after-{scene}.png" for scene in art_mapped[id] if scene not in ("guardianIdle","weaverIdle")],
        "reviewNote":art_note(id,drawn or art_mapped[id]),
        "status":"redrawn" if id in registry["remapped"] else "parent bytes",
    }
proof={"canvasAssetIDs":inventory,"uiDecodedThroughIconFunction":upgrade_icons,
       "upgradedUi":registry["ui"],"normalGameCanvasPaths":natural,"visibleUiByScreen":audit["after"]["dom"],"mappedObserved":sum(bool(art_mapped[i]) for i in registry["remapped"]),
       "allMapped":len(registry["remapped"]),"note":"Unobserved paths are retained catalog entries or conditional routes. UI decoding alone is not an art sign-off."}
assert proof["mappedObserved"]==proof["allMapped"]
print(json.dumps(proof,indent=2,ensure_ascii=False))
