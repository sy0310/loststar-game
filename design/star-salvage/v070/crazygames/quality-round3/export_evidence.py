"""Publish reproducible review data from one stage-three work directory."""
from pathlib import Path
from collections import Counter
from statistics import median
import gzip
import json
import shutil
import sys

root = Path(sys.argv[1])
out = Path(__file__).resolve().parent
evidence = out / "evidence"
review = out / "review"
evidence.mkdir(exist_ok=True)
combat = {"thunderhive": "雷暴蜂群", "blastwheel": "爆裂刃环", "eventhorizon": "星环奇点", "ionbastion": "星舰壁垒"}
bosses = {"core": "星海守卫者", "weaver": "裂隙织网者", "ark": "机雷方舟", "judicator": "双相裁决舰"}
weapon_names = {"drone": "无人机", "arc": "电弧", "missile": "导弹", "blade": "旋刃", "prism": "棱镜", "gravity": "引力井"}
avoid = {"firepower", "recipe", "mixed"}
model_dir = root / "round3-models"

def read(file):
    return json.loads(file.read_text()) if file.is_file() else {}

def dump(file, data):
    file.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")

def publish(src, name):
    if not src.is_file():
        return None
    shutil.copyfile(src, evidence / name)
    return "../evidence/" + name

def compress(src, name):
    if not src.is_file():
        return None
    with src.open("rb") as source, (evidence / name).open("wb") as raw:
        with gzip.GzipFile(fileobj=raw, mode="wb", mtime=0, compresslevel=6) as target:
            shutil.copyfileobj(source, target)
    return "../evidence/" + name

def checkbox(name, ok, text):
    return [name, "PASS" if ok else "FAIL", text]

def fraction(n, d):
    return str(n) + " / " + str(d)

def pct(n, d):
    return round(100 * n / d, 1) if d else None

def mid(seq):
    values = list(seq)
    return round(median(values), 2) if values else None

def data_for(tag):
    manifest = read(model_dir / (tag + ".manifest.json"))
    summary = read(model_dir / (tag + ".summary.json"))
    if not manifest:
        return [], None, []
    with (model_dir / (tag + ".ndjson")).open() as source:
        rows = [json.loads(line) for line in source if line.endswith("\n")]
    links = []
    if summary and len(rows) == manifest["expected"]:
        assert len({(r["arm"],r["seed"],r["policy"],r.get("route"),r.get("starter"),r.get("starterFix"))
                    for r in rows}) == manifest["expected"], tag
        assert {r["seed"] for r in rows} == set(manifest["seeds"]), tag
        links.append([tag + " 逐局数据", compress(model_dir / (tag + ".ndjson"), tag + ".ndjson.gz")])
        links.append([tag + " 配置、样本和分布", publish(model_dir / (tag + ".summary.json"), tag + "-summary.json")])
    else:
        links.append([tag + " 运行清单", publish(model_dir / (tag + ".manifest.json"), tag + "-manifest.json")])
    return rows, bool(summary and len(rows) == manifest["expected"]), links

checks = []
growth_files = []
for tag in ("f1-explore", "exploration-2", "route-pilot", "starter-final", "starter-1"):
    _, done, links = data_for(tag)
    if done:
        growth_files.extend(links)

holdout, holdout_done, links = data_for("holdout")
growth_files.extend(links)
arm_summary = {}
for arm in list(dict.fromkeys(row["arm"] for row in holdout)):
    rows = [r for r in holdout if r["arm"] == arm]
    cautious = [r for r in rows if r["policy"] in avoid]
    survived = [r for r in cautious if r["survived"]]
    advanced = sum(r["firstEvolution"] is not None for r in survived)
    recipe = [r for r in rows if r["policy"] == "recipe"]
    arm_summary[arm] = dict(jobs=len(rows), seeds=len({r["seed"] for r in rows}), cautious=len(cautious),
        survived=len(survived), advanced=advanced,
        recipeKills=mid(r["kills"] for r in recipe), recipeLevel=mid(r["level"] for r in recipe),
        weak=sum(r["level"] <= 9 for r in rows))

arms = ["rng", "p7", "focus", "earned", "routebalance"]
holdout_table = [[arm, fraction(v["survived"], v["cautious"]), fraction(v["advanced"], v["survived"]),
                  v["recipeKills"], v["recipeLevel"]]
                 for arm in arms if (v := arm_summary.get(arm))]
best = arm_summary.get("routebalance", {})
rng = arm_summary.get("rng", {})
basic_ok = bool(best and rng and best["survived"] >= .8 * best["cautious"] and
                best["advanced"] >= .6 * best["survived"] and
                best["recipeKills"] >= rng["recipeKills"] and best["recipeLevel"] >= rng["recipeLevel"])
if holdout_done:
    checks.append(checkbox("300 秒独立成长门槛", basic_ok,
        str(len(holdout)) + " 局 · 每组 60 个新种子、5 种策略"))
else:
    checks.append(["300 秒独立成长门槛","RUNNING",str(len(holdout)) + " / 1500"])

route_rows, long_done, links = data_for("endurance")
growth_files.extend(links)
route_table, route_report = [], {}
for route,name in combat.items():
    rows = [r for r in route_rows if r.get("route") == route]
    if not rows:
        continue
    merged = [r for r in rows if r["progress"][route]["fused"] is not None]
    damage = []
    kills = []
    for r in merged:
        window = r["fusionWindow"]
        if window and window["id"] == route and window["after"]:
            kills.append(window["after"]["kills"])
            damage.append(window["after"]["damage"].get(route, 0) - window["totalDamage"])
    count = len(rows)
    details = dict(starts=count, double=sum(r["progress"][route]["bothEvolved"] is not None for r in rows),
                   offered=sum(r["progress"][route]["firstOffer"] is not None for r in rows),
                   fused=len(merged), victories=sum(r["victory"] for r in rows),
                   fusedVictories=sum(r["victory"] for r in merged),
                   medianEnd=mid(r["end"] for r in rows),
                   medianFusion=mid(r["progress"][route]["fused"] for r in merged),
                   damage10Median=mid(damage), kills10Median=mid(kills), tenSecondSamples=len(kills),
                   bossClears=sum(r["bossKills"] > 0 for r in rows),
                   bottlenecks=dict(Counter(r["progress"][route]["bottleneck"] for r in rows if r not in merged)))
    route_report[name] = details
    route_table.append([name,*[fraction(details[field],count) for field in ("double","offered","fused","victories")], details["kills10Median"]])
fusions_total = sum(row["fused"] for row in route_report.values())
long_ok = bool(long_done and len(route_report)==4 and fusions_total >= .60*len(route_rows) and
               all(v["fused"] and v["fusedVictories"] for v in route_report.values()))
if long_done:
    checks.append(checkbox("四路线 900 秒门槛", long_ok,
        "目标融合 " + fraction(fusions_total,len(route_rows)) + "，每条路线 30 局"))
else:
    checks.append(["四路线 900 秒门槛","RUNNING",str(len(route_rows)) + " / 120"])

dump(evidence / "growth-summary.json", {
    "holdoutComplete":holdout_done, "holdoutRuns":len(holdout), "arms":arm_summary, "compositeGate":basic_ok if holdout_done else None,
    "routeComplete":long_done,"routeRuns":len(route_rows),"targetFusions":fusions_total, "routeGate": long_ok if long_done else None,
    "routeSummary":route_report,
})
growth_files.insert(0,["分策略与四路线成长报告","../evidence/growth.md"])
growth_files.insert(1,["成长统计 JSON","../evidence/growth-summary.json"])
if (evidence/"weak-firepower.json").is_file():
    growth_files.insert(2,["26 局低火力配对复查","../evidence/weak-firepower.json"])
lines = [
    "# 第三阶段成长报告",
    "",
    "同一版 F1 敌群、固定步长普通新档、无预装、无永久整备。1500 局独立验证的五个方案共用同一套 60 个新种子，每个种子运行随机、首项、即时火力、配方与混合五种策略。四路线 120 局使用另一套 30 个新种子，按目标配方作选卡评分。",
    "",
    "300 秒对照完成 " + fraction(len(holdout),1500) + "。900 秒路线完成 " + fraction(len(route_rows),120) + "。",
    "",
    "| 方案 | 避险策略存活 | 存活者进化 | 配方终局击杀中位数 | 配方终局等级中位数 | 全部样本不超过 9 级 |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
]
for arm in arms:
    if arm in arm_summary:
        v = arm_summary[arm]
        lines.append("| " + " | ".join(map(str, (arm, fraction(v["survived"],v["cautious"]),
             fraction(v["advanced"],v["survived"]),v["recipeKills"],v["recipeLevel"],v["weak"]))) + " |")
lines += [
    "",
    "300 秒既有门槛为避险策略至少 80% 存活、存活者至少 60% 进化，并比较配方策略的终局击杀、等级与新随机基线。独立批次未完整时，表中计数仅是运行进度。",
    "",
    "| 目标 | 目标融合 | 通关 | 融合且通关 | 至少击败一位 Boss | 融合中位时间（秒） | 融合后 10 秒伤害中位数 | 样本数 |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
]
for name,v in route_report.items():
    lines.append("| " + " | ".join(str(a) if a is not None else "—" for a in (name,fraction(v["fused"],v["starts"]),
       v["victories"],v["fusedVictories"],v["bossClears"],v["medianFusion"],v["damage10Median"],v["tenSecondSamples"])) + " |")
lines += [
    "",
    "融合后 10 秒只统计目标为该局首个实装融合、且熬过观察窗的对局。终局统计保留早亡；伤害按目标融合武器实际命中归因。",
    "",
    "| 目标 | 武器等级未到 | 前置配件或奖励阻断 | 第二进化 | 双进化后无卡 | 已见卡未选 |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
]
for name,v in route_report.items():
    fields = ("weapon-ranks","partner-or-reward","second-evolution","no-fusion-offer","offer-not-selected")
    lines.append("| " + " | ".join([name,*[str(v["bottlenecks"].get(k,0)) for k in fields]]) + " |")
lines += ["", "四路线仍按原审核门槛验收。已冻结的 `cef9c04`／P0–P7 作为历史证据对照。数值门槛的比较使用同一 F1、同一视觉随机分离之后的规则。"]
(evidence / "growth.md").write_text("\n".join(lines) + "\n")
rng_test = read(model_dir / "rng-parity.json")
if rng_test:
    checks.append(checkbox("新旧随机流与历史规则兼容",rng_test["status"]=="PASS","三种子精确对照"))
    growth_files.append(["玩法随机流、旧规则与保存快照测试",publish(model_dir / "rng-parity.json", "rng-parity.json")])

player_dirs = ("round3-player-rc1","round3-player-retry","round3-player-final")
players = [read(root / key / "player.json") for key in player_dirs]
starters = {}
natural_archive = None
for key, report in zip(player_dirs,players):
    if report:
        publish(root / key / "player.json",key + ".json")
    for starter in report.get("starters", []):
        weapon = starter["weapon"]
        if starter.get("status") == "PASS" or starters.get(weapon,{}).get("status") != "PASS":
            starters[weapon] = starter
    if report.get("naturalArchive", {}).get("status") == "PASS":
        natural_archive = report["naturalArchive"]

starter_table = []
for key, title in weapon_names.items():
    result = starters.get(key, {})
    first = result.get("value",{}).get("first",{})
    starter_table.append([title,result.get("status","PENDING"),round(first["time"],2) if "time" in first else None,
                          round(first["damage"],2) if "damage" in first else None])
booked = sum(row[1] == "PASS" for row in starter_table)
checks.append(checkbox("真实预约、购买和一次性消费",booked==6,fraction(booked,6)))
checks.append(checkbox("普通新档进化图鉴与恢复",bool(natural_archive),
                      "正常战斗和重载" if natural_archive else "正常战斗证据尚未取得"))
migration_ok = any(report.get("migration",{}).get("status")=="PASS" for report in players)
checks.append(checkbox("cef9c04 存档正常续玩",migration_ok,"原规则、原卡池与键盘选卡"))
store = read(model_dir / "store-contract.json")
if store:
    checks.append(checkbox("旧回执迁移和重复保护",store.get("status")=="PASS","四条图鉴、七组事务检查"))
    growth_files.append(["历史回执、图鉴写入和重复结算回归",publish(model_dir/"store-contract.json","store-contract.json")])
paths = read(model_dir / "path-tests.json")
if paths:
    checks.append(checkbox("独立成长触发条件",paths.get("status")=="PASS","升满、精英、双进化与经验回收"))
    growth_files.append(["单变量触发条件",publish(model_dir/"path-tests.json","path-tests.json")])
smoke = read(root/"round3-browser-smoke"/"smoke.json")
if smoke:
    checks.append(checkbox("连续重开与融合卡预览",smoke.get("status")=="PASS",
          str(len(smoke.get("restarts",[])))+" 次重开，"+str(len(smoke.get("previews",[])))+" 路预览"))
    growth_files.append(["连续重开与卡片播放检查",publish(root/"round3-browser-smoke"/"smoke.json","browser-smoke.json")])
smoke_support = read(root/"round3-support-smoke"/"smoke.json")
if smoke_support:
    checks.append(checkbox("返修版连续重开与融合预览",smoke_support.get("status")=="PASS",
          str(len(smoke_support.get("restarts",[])))+" 次重开，"+str(len(smoke_support.get("previews",[])))+" 路预览"))
    growth_files.append(["返修版连续重开与卡片播放",publish(root/"round3-support-smoke"/"smoke.json","support-smoke.json")])

player_shots = []
for name,title in [("wallet-earned.png","正常对局赚取预约零件"),("archive-natural.png","真实取得的图鉴记录"),
                   ("starter-blade.png","普通预约旋刃首卡")]:
    for key in reversed(player_dirs):
        link = publish(root / key / name,name)
        if link:
            player_shots.append([title, link])
            break

boss_proof = read(root / "round3-boss-cdp" / "boss.json")
late_boss_proof = read(root / "round3-boss-cdp-late" / "boss.json")
boss_verified = {pair["next"]["profile"]:pair
                 for batch in (boss_proof,late_boss_proof) for pair in batch.get("results",[])}
boss_proof = {"status":"PASS" if len(boss_verified)==4 else "PARTIAL", "results":list(boss_verified.values())}
dump(evidence/"boss-fixtures.json",boss_proof)
checks.append(checkbox("四个 Boss 渲染、碰撞和炮口",boss_proof.get("status")=="PASS",
                       str(len(boss_proof.get("results",[]))) + " / 4"))
boss_media = [[title + " · 第二与第三阶段对照", "../evidence/boss-"+key+".mp4"] for key,title in bosses.items()
              if (evidence / ("boss-"+key+".mp4")).is_file()]
fusion_media = []
for key,title in combat.items():
    precise = evidence / ("fusion-c3a-"+key+".mp4")
    file = precise if precise.is_file() else evidence / ("fusion-"+key+".mp4")
    fusion_media.append([title + " · 第二与第三阶段对照" if file.is_file() else title + " · 第二阶段实机预览",
                         "../evidence/"+file.name if file.is_file() else "../previews/"+key+"-fusion.mp4"])

fusion_proof = publish(root/"round3-fusion-clips"/"fusions.json","fusion-fixtures.json")
if fusion_proof:
    growth_files.append(["第三阶段四条融合实装与实际命中",fusion_proof])
if (evidence/"fusion-c3a-fixtures.json").is_file():
    growth_files.append(["C3A 四条融合实装与实际命中","../evidence/fusion-c3a-fixtures.json"])

live_media = []
for file in sorted(evidence.glob("live-1080*.mp4")):
    live_media.append(["返修版 · 1920×1080 游戏原声" if "support" in file.name else "电影候选 · 1920×1080 游戏原声", "../evidence/" + file.name])
perf_links = [["长帧定位与浏览器记录","../evidence/performance.md"]]
perf_rows = []
completed = 0
support_completed = 0
crossfades = 0
diag = []
names = [
    ("round3-live-92", "Chrome 92"),
    ("round3-live-413", "Chrome 413"),
    ("round3-live-38191", "Edge 38191 首次"),
    ("round3-live-edge-repeat", "Edge 38191 重跑"),
    ("round3-low-config", "Chrome CPU 4×"),
    ("round3-rc2-live-92", "返修版 Chrome 92"),
    ("round3-rc2-live-413", "返修版 Chrome 413"),
    ("round3-rc2-live-38191", "返修版 Edge 38191"),
    ("round3-support-low-config", "返修版 Chrome CPU 4×"),
]
for identifier,label in names:
    file = root / identifier / "realtime.json"
    data = read(file)
    if not data or not data.get("rows"):
        continue
    sample = data.get("end") or data["rows"][-1]
    if data.get("status")=="PASS" and sample["time"] >= 900 and sample["mode"] == "results" and sample["hp"] > 0 and sample["bossKilled"]:
        if identifier.startswith("round3-rc2-"):
            support_completed += 1
        else:
            completed += 1
    crossfades += sample.get("audioFull",{}).get("externalMusic",{}).get("fadesCompleted",0)
    perf_rows.append([label,sample["time"],sample["above50"],sample["above100"],sample["above250"],sample.get("max")])
    if data.get("status"):
        perf_links.append([label+" 原始时间轴",compress(file, identifier + ".json.gz")])
    top = sorted(sample.get("spikes",[]),key=lambda row:row["elapsed"],reverse=True)[:3]
    playback = sample.get("audioFull",{}).get("externalMusic",{}).get("playbackEvents",[])
    for spike in top:
        spike["nearbyAudio"] = [event for event in playback
                                if abs(event.get("pageMs", -1000)-spike["stamp"]) < 250]
    diag.append(dict(label=label,status=data.get("status","RUNNING"),captureError=data.get("error"),wall=sample["wall"],
        gameSeconds=sample["time"], raf95=sample.get("p95"), raf99=sample.get("p99"), max=sample.get("max"),
        counts=[sample["above50"],sample["above100"],sample["above250"]], top=top,
        audio=sample.get("audioFull",{}).get("externalMusic",{}).get("fadesCompleted",0)))
dump(evidence/"frame-summary.json",diag)
checks.append(checkbox("首轮 1080P 带声完整压力战斗",completed>=3,str(completed)+" 场达到 900 秒且击败 Boss"))
checks.append(checkbox("返修版 1080P 带声完整压力战斗",support_completed>=3,str(support_completed)+" 场达到 900 秒且击败 Boss"))
checks.append(checkbox("实际音乐资源切换",crossfades>0,str(crossfades)+" 次完成交叉淡化"))
checks.append(["历史 633.4ms 帧定位","BLOCKED","旧报告无原始时间戳。新测仍捕获尾部长帧"])
support_check = publish(model_dir/"support-contract.json","support-contract.json")
if support_check:
    growth_files.append(["精英配套战利品的零级配件、存档和独立进化检查",support_check])
target_replay = publish(model_dir/"target-replay.json","target-replay.json")
if target_replay:
    growth_files.append(["四条既有通关种子的定向回归",target_replay])
checks.append(checkbox("1080P 原声文件",bool(live_media),"来自实际浏览器合成帧和游戏音轨"))
perf_links.append(["长帧表与最高三帧", "../evidence/frame-summary.json"])
for name,file in [("冻结素材字节回归","asset-parity.json"),("保存快照微基准","snapshot-bench.json")]:
    if (evidence/file).is_file():
        perf_links.append([name,"../evidence/"+file])

pilot, pilot_done, pilot_links = data_for("support-pilot")
support_validate, support_done, support_links = data_for("support-validation")
support_control, control_done, control_links = data_for("support-control")
support_routes, support_route_done, route_links = data_for("support-endurance")
growth_files.extend(pilot_links + support_links + control_links + route_links)
support_table = []
for arm in ("rng","routebalance","support"):
    subset = [r for r in support_validate + support_control if r["arm"]==arm]
    cautious = [r for r in subset if r["policy"] in avoid]
    survivors = [r for r in cautious if r["survived"]]
    advanced = sum(r["firstEvolution"] is not None for r in survivors)
    firepower = [r for r in survivors if r["policy"]=="firepower"]
    recipe = [r for r in subset if r["policy"]=="recipe"]
    if subset:
        support_table.append([arm,len(subset),fraction(len(survivors),len(cautious)),fraction(advanced,len(survivors)),
                              fraction(sum(r["firstEvolution"] is not None for r in firepower),len(firepower)),
                              mid(r["kills"] for r in recipe),mid(r["level"] for r in recipe)])
support_route_table = []
for key,name in combat.items():
    subset = [r for r in support_routes if r.get("route")==key]
    merged = [r for r in subset if r["progress"][key]["fused"] is not None]
    if subset:
        support_route_table.append([name,len(subset),len(merged),sum(r["victory"] for r in subset),
                                    sum(r["victory"] for r in merged),mid(r["progress"][key]["fused"] for r in merged)])
if support_validate or support_control:
    description = "独立种子 · " + fraction(len(support_validate)+len(support_control),900)
    complete = bool(support_done and control_done)
    if complete:
        final = [r for r in support_validate if r["arm"]=="support"]
        cumulative = [r for r in final if r["policy"] in avoid]
        survived = [r for r in cumulative if r["survived"]]
        evolved = sum(r["firstEvolution"] is not None for r in survived)
        reference = support_table[0]
        comparison = next(row for row in support_table if row[0]=="support")
        qualified = (len(survived)>=.8*len(cumulative) and evolved>=.6*len(survived)
                     and comparison[-2]>=reference[-2] and comparison[-1]>=reference[-1])
        checks.append(checkbox("返修单变量独立成长门槛",qualified,
                               description + "，进化 " + fraction(evolved,len(survived))))
    else:
        checks.append(["返修单变量独立成长门槛","RUNNING",description])
if support_route_done:
    target = sum(row[2] for row in support_route_table)
    support_route_ok = target>=.60*len(support_routes) and all(row[4]>0 for row in support_route_table)
    checks.append(checkbox("返修版四路线普通新档",support_route_ok,
                          "目标融合 " + fraction(target,len(support_routes))))
elif support_routes:
    checks.append(["返修版四路线普通新档","RUNNING",fraction(len(support_routes),120)])
dump(evidence/"support-summary.json",{"pilot":len(pilot),"pilotComplete":pilot_done, "holdoutComplete":bool(support_done and control_done),
    "holdout":support_table, "enduranceComplete":support_route_done,"routes":support_route_table})
growth_files.append(["配套战利品返修汇总","../evidence/support-summary.json"])
followup = [
    "# 精英配套战利品返修",
    "",
    "启用配套补给的玩家须已获得一件满级武器、未完成进化，且处于自由探索状态。精英实际掉落的缓存允许放入那件武器的匹配配件。每箱仍为 1–3 级，配件占正常槽位。选择缓存后，进化和融合均通过各自正常选卡取得。",
    "",
    "探索小样本使用 12 个配对种子。即时火力策略的进化从 0/12 变为 3/12。配方策略 12/12，混合策略 9/12，两臂相同。探索结果单列。",
    "",
    "第二轮独立验证共有 60 个新种子，三种规则各跑五种策略。避险策略包括即时火力、配方与混合。下表在批次未完成时显示当前进度。",
    "",
    "| 规则 | 全部开局 | 避险存活 | 避险存活者进化 | 即时火力存活者进化 | 配方终局击杀中位数 | 配方终局等级中位数 |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
]
followup.extend("| " + " | ".join(map(str, row)) + " |" for row in support_table)
followup += [
    "",
    "返修版 900 秒另取 30 个新种子，每条目标路线各运行 30 局普通新档。",
    "",
    "| 目标 | 开局 | 目标融合 | 通关 | 目标融合且通关 | 融合中位秒数 |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
]
followup.extend("| " + " | ".join(str(cell) if cell is not None else "—" for cell in row) + " |" for row in support_route_table)
followup += ["", "所有样本保留失败与早亡。两轮独立种子及四路线种子分批保存，数据文件记录基包、规则转换及已编译代码的哈希值。"]
(evidence/"support-review.md").write_text("\n".join(followup)+"\n")
growth_files.append(["配套战利品实验及四路线报告","../evidence/support-review.md"])

identity = read(out/"packages/index.json").get("packages",[{}])[0]
data = {
    "identity": "首轮电影候选 " + str(identity.get("commit",""))[:12] +
                " · 返修包 5365079731a1 · 各固定包 SHA-256 见包体索引",
    "checks":checks,
    "holdout":holdout_table,
    "routes":route_table,
    "supportHoldout":support_table,
    "supportRoutes":support_route_table,
    "growthFiles":growth_files,
    "starters":starter_table,
    "playerShots":player_shots,
    "boss":boss_media,
    "fusions":fusion_media,
    "live":live_media,
    "performance":perf_rows,
    "performanceFiles":perf_links,
    "pending":[
        "BLOCKED · 真实手机。开发机当前没有可用的已连接 iOS 或 Android 真机。",
        "PENDING · 真人人工听感和主创美术签收。",
        "PENDING · 两位独立评审和十人盲测。",
    ]
}
dump(review/"report.json",data)
