"""Publish complete or explicitly in-progress fifth-stage evidence."""
from collections import defaultdict, Counter
import gzip
import json
from pathlib import Path
import shutil
from statistics import median
import sys

ROOT=Path(sys.argv[1])
DEST=Path(__file__).resolve().parent
E=DEST/"evidence"
ROUTES={"thunderhive":"雷暴蜂群","blastwheel":"爆裂刃环","eventhorizon":"星环奇点","ionbastion":"星舰壁垒"}
MATRICES={"g0":480,"g1-live":540,"hive":15,"g3":80,"g4-standard":480,"g4-cross":120,
          "g4-opening":360,"g4-endless":120,"forensic":8,"opening-repair-screen":216,"opening-repair-holdout":360,
          "opening-focused-screen":72,"growth-access":24,"cross-same-input":60}
CHECKS=[900,1200,1500,1800,2400,3600]
LIVE_NAMES=("g2-ordinary-live","e3-ordinary-live","ordinary-30","ordinary-30-retry","ordinary-r2","ordinary-blastwheel","fast-standard-fail","fusion-thunderhive",
            "fusion-blastwheel","fusion-eventhorizon","fusion-ionbastion","final-pressure","isolated-fps","isolated-throttled",
            "cold-no-video","cold-video","voice-burst")

def read(path):
    return json.loads(path.read_text()) if path.is_file() else {}

def md_table(headers,rows):
    return "\n".join(["| "+" | ".join(headers)+" |","| "+" | ".join("---" for _ in headers)+" |",
                       *["| "+" | ".join(str(v) if v is not None else "—" for v in row)+" |" for row in rows]])

def rows_of(path):
    if path.is_file():
        with path.open() as stream:
            for line in stream:
                if line.endswith("\n"):
                    yield json.loads(line)

def group(rows,*keys):
    records=defaultdict(list)
    for row in rows:
        records[tuple(row.get(k) for k in keys)].append(row)
    return records

def mid(values):
    return round(median(values),2) if values else None

def fused(row):
    return (row.get("progress",{}).get(row["route"]) or {}).get("fused")

def dataize(row):
    series=row.pop("trends",[])
    row.pop("decisions",None)
    audit=row.pop("late",None)
    if audit:
        row["damageAudit"]={"fatal":next((event for event in reversed(audit["events"]) if event.get("fatal")),None),
                            "last30":[event for event in audit["events"] if event["time"]>=row["end"]-30]}
    row["reached"]=int(row["end"]//60)
    if row.get("endless"):
        row["clear900"]=bool(row["endless"].get("standard"))
    else:
        row["clear900"]=row["victory"]
    row["caps"]=row["end"]>=row.get("cap",900)-1e-6 and bool(row.get("endless")) and row["hp"]>0 and row["status"] in ("play","upgrade")
    if series:
        bounds=[("early",0,300),("middle",300,600),("late",600,900),
                ("deep",900,1200),("siege",1200,1800),("extreme",1800,2400),("beyond",2400,3600)]
        for kind,event in (("fusion",fused(row)),("evolution",row.get("firstEvolution"))):
            if event is not None:
                bounds.extend([(kind+"Before",max(0,event-45),event),(kind+"After",event,event+45)])
        for name,start,end in bounds:
            window=[line for line in series if start<=line[0]<=end]
            if len(window)<2:continue
            first,last=window[0],window[-1]
            interval=last[0]-first[0]
            if interval<=0:continue
            row[name]=[round((last[field]-first[field])/interval,3) for field in (5,3,6,7,8)]
            row[name]+=[mid([t[4] for t in window]),mid([t[9] for t in window]),round(last[1]*100/last[2],1),
                        mid([t[10] for t in window])]
        row["resources"]={str(at):(row.get("milestones",{}).get(str(at)) or {}).get("credits") for at in CHECKS}
        row["spells"]=sum((row.get("endless") or {}).get("upgrades",{}).values())
        row["defense"]=[row.get("finalBuild",{}).get("active",{}).get("repairpod",0),
                         row.get("finalBuild",{}).get("active",{}).get("shield",0),
                         row.get("finalBuild",{}).get("passive",{}).get("armor",0)]
        row["end"] = round(row["end"],4)
    return row

def sets():
    return {name:[dataize(row) for row in rows_of(ROOT/(name+".ndjson"))] for name in MATRICES}

def match_old(replays):
    old=DEST.parents[0]/"quality-round4/evidence/independent.ndjson.gz"
    assert old.is_file()
    by_id={(r["arm"],r["seed"],r["route"]):r for r in replays}
    equal=0
    errors=[]
    with gzip.open(old,"rt") as stream:
        for line in stream:
            r=json.loads(line)
            key=(r["arm"],r["seed"],r["route"])
            match=by_id.get(key)
            if not match:continue
            fields=[k for k in ("end","victory","kills","hp","finalBuild","progress") if match[k]!=r[k]]
            if fields:errors.append([*key,fields])
            else:equal+=1
    return {"equal":equal,"compared":equal+len(errors),"mismatches":errors}

def outcomes(records,*fields):
    rows=[]
    for key,items in sorted(group(records,*fields).items(),key=lambda x:tuple(str(v) for v in x[0])):
        fusions=[time for r in items if (time:=fused(r)) is not None]
        rows.append(dict(zip(fields,key),n=len(items),win=sum(x["clear900"] for x in items),
          fusions=len(fusions),fusionMedian=mid(fusions),hull=mid([x.get("finalHull") for x in items if "finalHull" in x]),
          times=[sum(x["end"]>=sec-1e-6 and (not x.get("endless") or x["clear900"]) for x in items) for sec in CHECKS],
          censored=sum(x["caps"] for x in items), deaths=sum(x["hp"]<=0 for x in items),
          evolved=sum(x["firstEvolution"] is not None for x in items),
          evolutionMedian=mid([x["firstEvolution"] for x in items if x["firstEvolution"] is not None]),
          fusionLived=mid([round(x["end"]-fused(x),2) for x in items if fused(x) is not None]),
          upgrades=mid([x.get("spells",0) for x in items]),
          adopted=sum(x.get("spells",0)>0 for x in items),
          lateMultifusion=sum(x["end"]>=2400 and len(x["finalBuild"]["fused"])>1 for x in items),
          failures=dict(Counter(x.get("progress",{}).get(x.get("route"),{}).get("bottleneck")
                                for x in items if x.get("route") and fused(x) is None))))
    return rows

def median_window(records, name):
    windows=[v[name] for v in records if name in v]
    return {"n":len(windows),"values":[mid(list(field)) for field in zip(*windows)]}

def compare_pairs(records):
    controls=group(records,"seed","route")
    both=[{r["arm"]:r for r in runs} for runs in controls.values() if {r["arm"] for r in runs}=={"L6","L7C2"}]
    data=[]
    for route in ROUTES:
        pairs=[p for p in both if p["L6"]["route"]==route]
        result={"route":route,"n":len(pairs)}
        for label,func in (("win",lambda r:r["clear900"]),("fused",lambda r:fused(r) is not None)):
            counts=Counter((func(p["L6"]),func(p["L7C2"])) for p in pairs)
            result[label]=[counts[(True,True)],counts[(True,False)],counts[(False,True)],counts[(False,False)]]
        data.append(result)
    return data

def opening_rows(records):
    result=[]
    by_policy=group(records,"arm","policy")
    groups=list(by_policy.items())+[((arm,"三策略合计"),data) for (arm,),data in group(records,"arm").items()]
    for (arm,policy),rows in groups:
        alive=[row for row in rows if row["survived"]]
        result.append({"arm":arm,"policy":policy,"n":len(rows),"alive":len(alive),
                       "evo":sum(row["firstEvolution"] is not None for row in alive)})
    return result

def public(name,partial=False):
    file=ROOT/(name+".ndjson")
    tag=name+(".partial" if partial else "")
    if file.is_file():
        with file.open("rb") as fin,(E/(tag+".ndjson.gz")).open("wb") as fout:
            with gzip.GzipFile(filename="",mode="wb",fileobj=fout,mtime=0,compresslevel=3) as compressed:
                for line in fin:
                    if line.endswith(b"\n"): compressed.write(line)
        shutil.copyfile(ROOT/(name+".manifest.json"),E/(name+".manifest.json"))
        if not partial: (E/(name+".partial.ndjson.gz")).unlink(missing_ok=True)

def main():
    data=sets()
    done={name:len(rows) for name,rows in data.items()}
    g0=match_old(data["g0"])
    baselines=outcomes(data["g0"],"arm")
    screen=outcomes(data["g1-live"],"arm")
    hive=outcomes([r for r in data["g1-live"] if r["route"]=="thunderhive"]+data["hive"],"arm")
    curves=outcomes(data["g3"],"curve","growth")
    paths=outcomes(data["g4-standard"],"arm","route")
    crossed=outcomes(data["g4-cross"],"arm","card","move")
    crossing_same=outcomes(data["cross-same-input"],"arm","card","move")
    limits=outcomes(data["g4-endless"],"arm","route")
    opening=opening_rows(data["g4-opening"])
    open_screen=opening_rows(data["opening-repair-screen"])
    open_holdout=opening_rows(data["opening-repair-holdout"])
    focused_screen=opening_rows(data["opening-focused-screen"])
    access=outcomes(data["growth-access"],"curve","growth")
    paired=compare_pairs(data["g4-standard"])
    windows=[]
    for (arm,route),rows in group(data["g4-standard"],"arm","route").items():
        row={"arm":arm,"route":route}
        for key in ("early","middle","late","fusionBefore","fusionAfter","evolutionBefore","evolutionAfter"):
            row[key]=median_window(rows,key)
        row["gaps"]=[mid([r[key] for r in rows]) for key in ("largestDamageGap","largestKillGap")]
        row["bosses"]=mid([r["bossKills"] for r in rows])
        windows.append(row)
    repair=[]
    for (arm,),rows in group(data["g1-live"],"arm").items():
        finished=[r for r in rows if r["clear900"]]
        for (tier,shield,armor),subset in sorted(group([dict(r,repair=r["defense"][0],shield=r["defense"][1],armor=r["defense"][2])
                                                       for r in finished if "defense" in r],"repair","shield","armor").items()):
            repair.append({"arm":arm,"repair":tier,"shield":shield,"armor":armor,"n":len(subset),
                           "late":median_window(subset,"late")})
    supplies=[]
    for (arm,route),rows in group(data["g4-endless"],"arm","route").items():
        for at in CHECKS:
            vals=[r["resources"][str(at)] for r in rows if r.get("resources",{}).get(str(at)) is not None]
            supplies.append({"arm":arm,"route":route,"seconds":at,"n":len(vals),"credits":mid(vals)})
    packed={name:read(E/(name+".json")) for name in ("g2-browser","core-checks")}
    live={}
    media=[]
    for name in LIVE_NAMES:
        file=ROOT/name/"live.json"
        row=read(file)
        if row:
            live[name]={k:row.get(k) for k in ("scope","requested","status","gate","rows","end","source","build","longSave",
                                              "fusionAttack","weak","preparedFrom","route","seed","browser","error")}
            if row.get("end"):
                end=row["end"]
                live[name]["end"]={k:v for k,v in end.items() if k not in ("events","gaps","tasks")}
            if "--raw" in sys.argv:
                shutil.copyfile(file,E/(name+".json"))
                for image in (ROOT/name).glob("*.png"):
                    shutil.copyfile(image,E/(name+"-"+image.name))
    for name,source in (("starter-regression","player.json"),("edge-regression","browser.json"),("edge-smoke","browser.json"),
                        ("safari-regression","browser.json"),("webkit-regression","browser.json"),
                        ("release-r3/edge","browser.json"),("release-r3/webkit","browser.json")):
        file=ROOT/name/source
        if file.is_file():
            row=read(file)
            label=name.replace("/","-")
            packed[label]={k:row.get(k) for k in ("browser","version","scope","status","error")}
            if name=="safari-regression" and "You must enable" in (row.get("error") or ""):
                packed[name]["status"]="BLOCKED"
            if name=="starter-regression":
                packed[name]["starters"]=[{k:v for k,v in item["value"].items() if k in ("weapon","first")}
                                           for item in row.get("starters",[]) if item.get("status")=="PASS"]
            if "--raw" in sys.argv: shutil.copyfile(file,E/(label+".json"))
    for path in sorted([*E.glob("*.webm"),*E.glob("*.mp4")]):
        title={"ordinary-gate.mp4":"最终候选普通零改装局 · 完整页面、阶段选择与原声",
               "ordinary-gate.webm":"最终规则较早构建 · 15 分钟前后 Canvas 原声实录",
               "ordinary-30.mp4":"最终固定包 · 爆裂刃环普通零改装 31 分钟原声完整记录",
               "ordinary-30.webm":"最终候选普通零改装局 · 完整原声实录",
               "preliminary-gate.webm":"E3 预筛版 · 15 分钟前后原声实录"}.get(path.name,path.stem)
        if path.stem.startswith("preview-"):
            title=ROUTES[path.stem.removeprefix("preview-")]+" · 25 分钟真实攻击，独立预装 QA 档"
        media.append({"title":title,"href":"../evidence/"+path.name})
    packages=read(DEST/"packages/index.json").get("packages",[])
    files=[dict(title=row["file"],href="../packages/"+row["file"],sha256=row["sha256"]) for row in packages]
    files.extend([dict(title="C0 第四阶段 L6 对照",href="../../quality-round4/packages/lostship-v070-round4-l6-cinematic.zip",
                       sha256="a842eae61b70cb3692b29f48a4e9cc9790242549f14633e941d74518585fa624"),
                  dict(title="SHA-256 校验清单",href="../packages/SHA256SUMS")])
    images=[]
    references={"cinematic-home.png":"最终候选 · 电影版首页", "hangar-home.png":"最终候选 · 机库版首页",
                "ordinary-30-stage-900.png":"最终候选 · 普通零改装局 15:00",
                "ordinary-30-entered-endless.png":"该普通局保留武装进入无尽",
                "ordinary-r2-stage-900.png":"背景对齐版 · 普通零改装局 15:00",
                "ordinary-blastwheel-stage-900.png":"最终固定包 · 爆裂刃环普通零改装局 15:00",
                "ordinary-blastwheel-entered-endless.png":"爆裂刃环普通局保留原武装进入无尽",
                "growth-access-actual.png":"已开放强化位的候选 · 实际选卡界面，预装 QA 档",
                "tile-before.png":"实际渲染固定镜头 · 瓦片边缘修正前",
                "tile-after.png":"实际渲染固定镜头 · 瓦片边缘修正后",
                "fast-standard-fail-actual-180.png":"最终候选 · 普通档船体失守",
                "final-pressure-restored-3600.png":"60 分钟后保存并恢复 · 预装压力档"}
    for label in CHECKS[1:]:
        references[f"final-pressure-actual-{label}.png"]=f"{label//60} 分钟 · 最终候选预装压力档"
    for route in ROUTES:
        references[f"fusion-{route}-earned-{route}.png"]=ROUTES[route]+" · 普通档实际取得"
    diagnostics=[]
    for row in data["forensic"]:
        audit=row.get("damageAudit",{})
        diagnostics.append(dict(seed=row["seed"],route=row["route"],end=row["end"],
                                fatal=audit.get("fatal"),last30=audit.get("last30",[])))
    for name,title in references.items():
        if (E/name).is_file(): images.append(dict(title=title,href="../evidence/"+name))
    def table(items,keys,cols):
        headers=[label for _,label in cols]
        def get(row,k):
            v=row.get(k)
            return ROUTES.get(v,v) if k=="route" else " / ".join(map(str,v)) if isinstance(v,list) else v
        return md_table(headers,[[get(r,k) for k,_ in cols] for r in items])
    maincols=[("arm","规则"),("n","局数"),("win","900 秒达成"),("fusions","目标融合"),("fusionMedian","融合中位秒"),("hull","结尾船体 % 中位")]
    lines=["# 第五阶段 · 模型与实机验收",
           "",
           f"G0 对 Support 与 L6 的 480 个冻结输入重放。结尾时间、是否达标、击杀、船体、武装及配方进度一致 {g0['equal']}/{g0['compared']}，差异 {len(g0['mismatches'])}。",
           "",table(baselines,None,maincols),
           "",md_table(["矩阵","已完成","应完成"],[(key,done[key],size) for key,size in MATRICES.items()]),
           "", "## 已知种子难度筛选", "",table(screen,None,maincols),"",
           "试验轮用同样种子配对，轮换基础及高水平走位。S3 和 L7A 使用相同推荐方向。","",
           "## 雷暴蜂群", "",table(hive,None,maincols),"",
           "较早的复盘发现，首次进化后缺第二件武器的配件。额外战利品试验把现有精英箱首两级优先指向合法配件，沿用奖励总预算。",
           "", "## 无尽曲线与成长筛选", "",
           table(curves,None,[("curve","曲线"),("growth","成长"),("n","局数"),("times","900 / 1200 / 1500 / 1800 / 2400 / 3600 到达"),("censored","到达上限")]),
           "", "G3 默认选卡在 1800 秒上限内基本看不到强化卡。补测在保留两个普通选择的前提下，每三次等级晋升最多把一个选位给实际成长卡，同时启用明确会采用合法强化的模型策略。", "",
           table(access,None,[("growth","成长选位实验"),("n","样本"),("adopted","取得强化"),("times","900 / 1200 / 1500 / 1800 / 2400 / 3600 到达"),("censored","到达上限")]),
           "", "## 独立验证", "",
           table(paths,None,[("route","路线"),*maincols]),"",
           table(paired,None,[("route","路线"),("n","完成配对"),("win","达成 900 秒"),("fused","取得目标融合")]),
           "配对顺序为 同时成功 / 仅 L6 / 仅 L7C2 / 同时失败。", "",
           "实际通关为 900 秒存活并完成标准里程碑。达到更长测试上限的存活样本按右截尾记录。","",
           table(opening,None,[("arm","规则"),("policy","避险选卡"),("n","样本"),("alive","300 秒存活"),("evo","存活者进化")]),"",
           "沿用第四阶段三个避险策略合计门槛，300 秒存活至少 80%，存活者进化至少 60%。三个单项也逐一公开。", "",
           "### 首五分钟返修补测", "",
           "L7O1 优先使用实际取得的随机精英箱等级为未定向新档推进已有武器配对。L7O2 额外在第三个普通选择槽推荐一项配方。沿用预算、等级上限和正常卡池。", "",
           table([r for r in open_screen if r["policy"]=="三策略合计"],None,
                 [("arm","已知种子规则"),("n","样本"),("alive","300 秒存活"),("evo","存活者进化")]), "",
           table(open_holdout,None,[("arm","全新种子规则"),("policy","策略"),("n","样本"),("alive","300 秒存活"),("evo","存活者进化")]), "",
           table(focused_screen,None,[("arm","定向精英箱已知种子"),("policy","策略"),("n","样本"),("alive","300 秒存活"),("evo","存活者进化")]), "",
           "两次独立开局验收分别使用 60 颗未参与调参的种子。固定 C1–C4 和综合候选继续保留 L7C2，开局返修单独验收。", "",
           table(crossed,None,[("move","走位"),("card","选卡"),*maincols]),"",
           "下表固定同一组四个开局输入，逐一运行全部五种选卡与三种走位。用于核对策略本身产生的差异。", "",
           table(crossing_same,None,[("move","同种子走位"),("card","同种子选卡"),*maincols]),"",
           table(limits,None,[("route","路线"),("n","样本"),("times","900 / 1200 / 1500 / 1800 / 2400 / 3600 到达"),("censored","到达上限"),("deaths","船体失守"),("upgrades","强化中位等级合计"),("lateMultifusion","40 分钟多融合")]),
           "", "## 无尽失守专项", "",
           md_table(["路线","种子","失守或上限秒数","致命来源","最后 30 秒受击事件数"],
                    [(ROUTES[x["route"]],x["seed"],x["end"],(x["fatal"] or {}).get("source"),len(x["last30"])) for x in diagnostics]),
           "诊断独立重放了 G3 已知种子。结果和最后 30 秒事件只用来解释失败。G4 的独立总局数保留原来的矩阵。",
           "", "## 实际运行及范围",""]
    for name,v in live.items():
        end=v.get("end") or ((v.get("rows") or [{}])[-1])
        lines.append("- "+name+" · "+str(v.get("scope"))+" · "+str(round(end.get("time",0),1))+" 游戏秒，"+str(v.get("status") or "运行中"))
    lines.extend(["","[真人试玩与独立评审](../PLAYTEST.md)。真实手机、低配置设备、听感、主创签收及十人盲测单列。"])
    lines.extend(["","阶段数据中的输出、受伤、修复和挡伤按存活期间每秒量化。比较配方前后各 45 秒时，取已采到的可战斗窗口。",
                  "`summary.json` 同时保留三个标准阶段和成长前后武器输出、击杀、受伤、修复、挡伤、敌人数量、控制、船体、护盾，另列防御等级组、各时点零件与延续时间。"])
    model_data=dict(done=done,expected=MATRICES,baseline=g0,baselines=baselines,screen=screen,hive=hive,curves=curves,paired=paired,
        paths=paths,cross=crossed,crossSame=crossing_same,opening=opening,openingRepairScreen=open_screen,openingRepairHoldout=open_holdout,
        openingFocusedScreen=focused_screen,growthAccess=access,
        limits=limits,live=live,checks=packed,windows=windows,repair=repair,
        supplies=supplies,media=media,files=files,images=images,diagnostics=diagnostics)
    (E/"comparison.md").write_text("\n".join(lines)+"\n")
    (E/"summary.json").write_text(json.dumps(model_data,ensure_ascii=False,indent=2)+"\n")
    (DEST/"review/data.js").write_text("window.round5Evidence="+json.dumps(model_data,ensure_ascii=False,separators=(",",":"))+";\n")
    if "--raw" in sys.argv:
        for name in MATRICES:
            if done[name]==MATRICES[name]: public(name)
            elif done[name] and "--partial" in sys.argv: public(name,partial=True)
    print(done)

if __name__=="__main__":
    main()
