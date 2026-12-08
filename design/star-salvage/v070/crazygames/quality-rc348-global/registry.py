"""Maintain and validate signed per-weapon paths and their engine catalog registrations."""
import argparse
from hashlib import sha256
import json
import subprocess
from pathlib import Path
from package import CHANGED, NEW, PARENT_SHA, ROOT, SIGNED, members, protected_parent

WEAPONS = (
    ("cannon","脉冲主炮","3.2.13 A","af0cc2b","B","rc321-visuals","rc321_cannon r2_coil_bolt"),
    ("drone","护航无人机","3.2.13 A","af0cc2b","B","rc321-visuals","rc321_drone r2_drone_bolt"),
    ("arc","电弧线圈","3.2.13 A","af0cc2b","A","rc321-visuals","rc321_arc rc322_arc_saddle"),
    ("missile","震荡导弹","3.2.13 A","af0cc2b","A","rc324-visuals","rc324_missile rc324_exhaust rc324_rack r2_detonation"),
    ("blade","旋刃护卫","3.2.13 A","af0cc2b","B","rc324-visuals rc325-visuals rc326-blade-motion","rc325_blade rc325_shard rc325_shear"),
    ("shield","离子护盾","3.2.13 A","af0cc2b","B","rc324-visuals rc325-visuals","rc325_shield rc325_field rc324_impact"),
    ("prism","折跃棱镜","3.2.11 A","329d9d9","A","rc327-visuals rc329-optics","rc327_prism rc327_crystal rc329_launch rc329_shard rc329_impact"),
    ("gravity","引力锚","3.2.13 A","2627a0a","A","rc327-visuals rc328-visuals","rc328_gravity"),
    ("repairpod","自动维修舱","3.2.13 A","af0cc2b","A 图标 / B 修复脉冲","rc327-visuals rc328-visuals rc330-repair","rc328_repairpod rc330_link rc330_clamp rc330_spark rc330_dose rc330_patch"),
    ("piercebeam","贯星轨炮","3.3.2 A","db0047e","A","ev01-visuals","ev01_"),
    ("hunterswarm","猎手蜂群","3.3.6 A","871f35a","B 图标 / A 稳定编队","ev02-visuals","ev02_"),
    ("chainstorm","星链雷网","3.3.8 B","5073e7b","B","ev03-visuals","ev03_"),
    ("meteorbarrage","彗星弹幕","3.3.10 B","57f90a0","B","ev04-visuals","ev04_"),
    ("spiralsaw","磁旋收割阵","3.3.14 A","871f35a","B 图标 / A 双翼斩镰","ev05-visuals","ev05_"),
    ("reactiveaegis","反应壁垒","3.3.15 B","f65f8ed","B","ev06-visuals","ev06_"),
    ("kaleidoscope","万花星阵","3.3.16 B","871f35a","B","ev07-visuals","ev07_"),
    ("collapse","坍缩星核","3.3.18 A","871f35a","A","ev08-visuals","ev08_"),
    ("thunderhive","雷暴蜂群","3.4.2 B","83a9afe","B 聚雷猎机 / 金链签收","fu01-visuals","fu01_"),
    ("blastwheel","爆裂刃环","3.4.4 B","ba1fc00","B 裂甲重爆刃精修","fu02-visuals","fu02_"),
    ("eventhorizon","星环奇点","3.4.5 B","ba1fc00","B 暮影浑仪","fu03-visuals","fu03_"),
    ("ionbastion","星舰壁垒","3.4.6 B","543e900","B 圣盾堡垒炮","fu04-visuals","fu04_"),
)

def sha(data):
    return sha256(data).hexdigest()


def art_catalog(files):
    raw=subprocess.check_output(["node","-e",
        'const vm=require("node:vm"), fs=require("node:fs"); const scope={window:{}}; '
        'vm.runInNewContext(fs.readFileSync(0,"utf8"),scope);console.log(JSON.stringify(scope.window.SurvivorArtCatalog));'],
        input=files["src/art-catalog.js"])
    return json.loads(raw)


def entries(files, paths):
    return [{"path":p,"sha256":sha(files[p])} for p in paths]


def references(index):
    if index<9:
        return [f"quality-rc333-mixed-review/review/media/group-{1 if index<=5 else 2}-1280.png"]
    if index<17:
        view="line" if index<13 else "guard"
        return [f"quality-rc3319-evolution-mixed/review/media/{view}-stills.png",
                "quality-rc3319-evolution-mixed/review/media/boss-stills.png"]
    prefix={"thunderhive":"gold","blastwheel":"orbit","eventhorizon":"orbit","ionbastion":"boss"}[WEAPONS[index][0]]
    return [f"quality-rc347-fusion-mixed/review/media/{prefix}-stills.png"]


def make(files):
    catalog=art_catalog(files)
    report=[]
    for i,(id_,name,version,ref,direction,modules,ids) in enumerate(WEAPONS):
        keys=[]
        for key in ids.split():
            keys.extend(k for k in catalog if k.startswith(key)) if key.endswith("_") else keys.append(key)
        sprites=[]
        for key in keys:
            record=catalog[key]
            path=record["src"][2:]
            hexdigest=sha(files[path])
            if record["sha256"]!=hexdigest:
                raise ValueError("Parent catalog asset mismatch "+key)
            sprites.append({"catalogId":key,"path":path,"sha256":hexdigest,
                            "drawScale":record.get("drawScale",2),"frames":record["frames"]})
        preview=f'assets/rc3/preview/{"starter-" if i<9 else ""}{id_}.mp4' if i<17 else f"assets/r3-preview/{id_}-fusion.mp4"
        report.append({
            "id":id_,"weaponNumber":("W%02d"%(i+1) if i<9 else "EV%02d"%(i-8) if i<17 else "FU%02d"%(i-16)),
            "name":name,"runVersion":version,"signoffCommit":subprocess.check_output(["git","rev-parse",ref],text=True).strip(),
            "signedDirection":direction,"creatorResult":"已签收","finalInheritedSignoff":SIGNED,
            "creatorGrade":("A · 综合归档" if i<17 else "见独立签收；综合 B（RC3.4.7）"),
            "finalReviewGrade":"A / A / A" if id_=="ionbastion" else None,
            "icons":entries(files,[f"assets/rc32/{id_}-{px}.png" for px in (16,24,32,64,96,128)]),
            "battleArt":sprites,"visualModules":entries(files,["src/"+x+".js" for x in modules.split()]),
            "battleReference":references(i),"preview":entries(files,[preview])[0],
            "candidateReview":"待主创复审" if id_ in ("eventhorizon","blastwheel") else "保护既有资产",
        })
    return {
        "parentSHA256":PARENT_SHA, "signedBuild":"0.7.0-rc3.4.6-b","signedCommit":SIGNED,
        "gradeNote":"签收方向按历史记录登记。A/B 候选字母与逐栏评分分别记录于相应审核文档。",
        "parentFiles":{k:sha(v) for k,v in sorted(files.items())},
        "allowlist":{"replaced":sorted(CHANGED),"added":sorted(NEW)},"weapons":report,
    }


def check(parent, archive):
    registry=json.loads((ROOT/"asset-registry.json").read_text())
    if registry!=make(parent):
        raise ValueError("Weapon registry drift")
    if not archive:
        return
    actual=members(archive)
    old=art_catalog(parent)
    catalog=art_catalog(actual)
    if old.keys()!=catalog.keys():
        raise ValueError("Catalog ID set changed")
    for key,entry in catalog.items():
        if (key not in {"fu03_node","fu03_bolt"} and entry!=old[key]) or entry["src"]!=old[key]["src"]:
            raise ValueError("Protected catalog entry changed "+key)
        if sha(actual[entry["src"][2:]])!=entry["sha256"]:
            raise ValueError("Missing or mislabeled catalog image "+key)
    identity=json.loads(actual["round5-manifest.json"])
    if identity["iconScope"]!=[w["id"] for w in registry["weapons"]]:
        raise ValueError("Incorrect weapon mapping")
    for row in registry["weapons"]:
        for icon in row["icons"]:
            if actual[icon["path"]][:8]!=b"\x89PNG\r\n\x1a\n":
                raise ValueError("Missing weapon PNG "+icon["path"])


if __name__=="__main__":
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument("--archive",type=Path)
    args.add_argument("--record",action="store_true")
    options=args.parse_args()
    parent=protected_parent(bootstrap=options.record)
    if options.record:
        (ROOT/"asset-registry.json").write_text(json.dumps(make(parent),indent=2,ensure_ascii=False)+"\n")
    check(parent,options.archive)
