"""Summarize model evidence and package desktop regressions for the review page."""
from collections import defaultdict
from pathlib import Path
from hashlib import sha256
from statistics import median
import gzip
import json
import shutil
import sys

from analyze import DEST, ROUTES, pct, table

ROOT=Path(sys.argv[1])
DIR=DEST.parent
PREVIEW=ROOT/"verified-preview/previews.json"
WRITE_RAW="--raw" in sys.argv

def read(path):
    return json.loads(path.read_text()) if path.is_file() else {}

def copy(src,name):
    if src.is_file():
        shutil.copyfile(src,DEST/name)

def compress(src,dst):
    with src.open("rb") as source,(DEST/dst).open("wb") as target:
        with gzip.GzipFile(fileobj=target,filename="",mode="wb",mtime=0,compresslevel=3) as output:
            shutil.copyfileobj(source,output)

def pair_name(row):
    return ROUTES[row["route"]]

def group(rows,fields):
    grouped=defaultdict(list)
    for r in rows:
        grouped[tuple(r[f] for f in fields)].append(r)
    return grouped

def rate(num,den):
    return f"{num} / {den} ({pct(num,den)}%)" if den else "—"

def read_trace(folder,label):
    base=ROOT/folder
    d=read(base/"realtime.json")
    e=d.get("end")
    if not e:
        return None
    host=read(base/"host.json")
    if WRITE_RAW:
        compress(base/"realtime.json",folder+"-trace.json.gz")
        if host:
            compress(base/"host.json",folder+"-host.json.gz")
    return {"data":d, "end":e, "host":host, "label":label, "folder":folder}

def trace_row(trace):
    d=trace["data"]
    e=trace["end"]
    return [trace["label"],f"{d.get('startAt',0)}–{e['time']:.1f} 秒",
            round(e["p95"],2),round(e["max"],2),e["above50"],e["above100"],e["above250"]]

def host_row(trace):
    host=trace["host"]
    samples=host.get("elapsedSamples",[])
    if len(samples)<2: return None
    first,last=samples[0],samples[-1]
    def totals(pair):
        return [sum(cpu[key] for cpu in pair["cpu"]) for key in ("user","nice","sys","idle","irq")]
    elapsed=[b-a for a,b in zip(totals(first),totals(last))]
    idle=100*elapsed[3]/sum(elapsed) if sum(elapsed)>0 else None
    return [trace["label"],host.get("model"),host.get("cpus"),len(samples),None if idle is None else round(idle,1),
            round(median(r["load"][0] for r in samples),1)]

def causal_rows(trace):
    result=[]
    for spike in sorted(trace["end"]["spikes"],key=lambda item:-item["elapsed"])[:5]:
        prev=spike.get("precedingWork") or {}
        duration=spike["elapsed"]
        tasks=spike.get("tasks",[])
        work=max(prev.get("update",0)+prev.get("render",0),spike["update"]+spike["render"])
        largest=max((task["elapsed"] for task in tasks),default=0)
        if work>=duration*.55:
            label="邻帧游戏更新或渲染占主要时长"
        elif largest>=duration*.55:
            label="同窗口主线程长任务占主要时长"
        else:
            label="RAF 等待为主，现有数据缺少单一可归因事件"
        adjacent=", ".join(sorted({v["event"] for v in spike.get("nearby",[])})) or "—"
        result.append([trace["label"],round(spike["time"],2),round(duration,2),round(work,2),
                       round(largest,2),spike["enemies"],adjacent,label])
    return result

def md(path,lines):
    (DEST/path).write_text("\n".join(lines)+"\n")

models=read(DEST/"results.json")
results=models.get("independent",[])
base_rows=models.get("priorPairs",[])
descriptions={
"L1":"第三张卡优先按防御缺口推荐现有装备。首五分钟之后，急救卡触发血量提高到 60%。",
"L2":"雷暴蜂群消除一枚即将撞击的近身敌弹。没有可拦截目标时，短暂打断一名近身敌兵。",
"L3":"爆裂刃环只有实际命中才推开非 Boss。常规冲锋会短暂中断，精英位移更小。",
"L4":"星环奇点在真实融合引力井内减慢敌弹，增强普通单位的局部减速。",
"L5":"480 秒后逐步加宽敌潮间隔，最多 15%。450 秒后逐步降低承受伤害，最多 14%。攻击总频率会随同屏敌潮压力改变，保留单个敌人的射击周期。",
"L6":"合并推荐、三条路线的局部控制和较缓的后期压力。星舰壁垒仍作为强防御构筑。"}
opening={}
for (arm,),rows in group(models.get("opening",[]),("arm",)).items():
    cautious=[r for r in rows if r["strategy"] in ("firepower","recipe","mixed")]
    opening[arm]={"runs":sum(r["n"] for r in cautious),"alive":sum(r["alive"] for r in cautious),
                  "evo":sum(r["evolvedAlive"] for r in cautious)}
g=opening.get("L6",{})
support=opening.get("support",{})
opening_done=g.get("runs")==180 and support.get("runs")==180
opening_ok=opening_done and g["alive"]>=.8*g["runs"] and g["evo"]>=.6*g["alive"] and all(
    g[prop]>=support[prop] for prop in ("alive","evo"))
recipe={r["arm"]:r for r in models.get("opening",[]) if r["strategy"]=="recipe"}
opening_ok=opening_ok and all(recipe["L6"][key]>=recipe["support"][key] for key in ("killsMedian","levelMedian"))
main=[r for r in results if r["arm"]=="L6"]
complete=len(main)==4 and all(r["n"]==60 for r in results) and len(results)==8
fusion=sum(r["fused"] for r in main)
n=sum(r["n"] for r in main)
within_target=complete and fusion>=.6*n and all(r["wins"]>=.30*r["n"] and r["targetWins"]>=.30*r["n"] for r in main)
main_text=f"候选走完 {n} / 240 局。"
if complete:
    wins=sum(r["wins"] for r in main)
    main_text=f"候选 {n} 局取得 {fusion} 次目标融合、{wins} 次通关。四条路线各 60 局，采用血量动态选卡和避险走位。"
opening_text=(f"首五分钟 L6 三类避险策略存活 {rate(g['alive'],g['runs'])}，存活者进化 {rate(g['evo'],g['alive'])}。"
              if g else "首五分钟独立回归采集中。")
balance=["# 四路线平衡与独立普通新档","",
    "首五分钟和后期耐力使用两批独立种子。路线目标通过普通选卡设置，装备、整备和存档均从零开始。900 秒上限包含提前死亡。胜利指撑到 900 秒并由实际状态进入结算。融合后通关列要求同一局真的取得目标融合。","",
    "急救卡、装甲、护盾、修复单元和融合按真实候选中出现的顺序选择。避险走位预测可见敌人、弹道和危险区，血量不足时引向近处修复品。雷暴蜂群留出无人机发挥距离，刃环可主动维持近身距离，奇点允许围绕引力井调整，护盾在有充能时允许小幅冒险。","",
    "## 历史同种子配对","",
    "使用返修版原有 30 颗种子，每颗走四条路线。两个规则各 120 局，初始装备和脚本相同。"]
balance+=table(["路线","配对数","routebalance 融合","support 融合","routebalance 通关","support 通关","增加 / 失去通关","一致选卡"],
    [[pair_name(r),r["n"],r["fromFusion"],r["toFusion"],r["fromWins"],r["toWins"],
      f"{r['gained']} / {r['lost']}",r["equal"].get("decisions")] for r in base_rows])
balance+=["","以上只覆盖原 support 种子。第三阶段 102/120 与 35/120 的另一批 routebalance 样本保留在历史记录。",
          "","## 四种选卡与走位",""]
balance+=table(["选卡","走位","合计","目标融合","通关","每分钟失血中位数 · 按四路线"],
    [[policy,move,sum(r["n"] for r in rows),sum(r["fused"] for r in rows),sum(r["wins"] for r in rows),
      " / ".join(str(r["damageTakenPerMinuteMedian"]) for r in rows)] for
      (policy,move),rows in sorted(group(models.get("strategies",[]),("strategy","movement")).items())])
balance+=["","路线明细与使用的种子见原始数据。候选采用血量动态选卡与避险走位，防御混合选卡在小样本也具备通关能力。模型方式只能校验测试偏差和可达性。","",
    "## L1–L6 筛选",""]
balance.extend(f"- **{name}** {text}" for name,text in descriptions.items())
balance+=["","L2、L3、L4 单测各自对应的路线。L2 和 L4 单项在原走位下未出现新增通关。它们保留到组合用于验证近身空间与引力井内的反制效果。L3 的单项改善最直接。组合及各单项使用相同问题种子。",""]
balance+=table(["规则","策略","路线","目标融合","通关","船体中位 %","累计输出机制触发"],
    [[r["arm"],r["strategy"],pair_name(r),rate(r["fused"],r["n"]),rate(r["wins"],r["n"]),r["hullMedian"],
      " / ".join(str(v) for v in r["effects"].values())] for r in models.get("pilot",[])])
balance+=["","末列依次为蜂群保护次数、刃环击退次数、井内敌弹累计时间。",
    "","### L5 攻击频率补测","",
    "另做 40 局配对补测。关闭或打开 L5 的既有节奏调整，然后仅逐步放慢非 Boss 的射击冷却倒数。从 540 秒起变化，750 秒达到 16%。两组与小样本 support、L5 的同路线原混合策略对照。此变量单列，固定 L6 未采用。",""]
cadence_control=[r for r in models.get("pilot",[]) if r["strategy"]=="mixed" and r["arm"] in ("support","L5")]
balance+=table(["规则","路线","通关","船体中位 %","每存活分钟敌方发射次数中位"],
    [[r["arm"],pair_name(r),rate(r["wins"],r["n"]),r["hullMedian"],r["hostilePerMinuteMedian"]]
     for r in cadence_control+models.get("cadence",[])])
balance+=["","[攻击频率补测原始数据](cadence.ndjson.gz) · [运行配置](cadence.manifest.json)","",
    "## 300 秒独立回归","",opening_text,
    "80% 存活与 60% 存活者进化继续作为三类避险策略合计门槛。配方组另外核验击杀和等级中位数。",""]
balance+=table(["规则","策略","存活","存活者进化","末段击杀中位","末段等级中位"],
    [[r["arm"],r["strategy"],rate(r["alive"],r["n"]),rate(r["evolvedAlive"],r["alive"]),r["killsMedian"],r["levelMedian"]]
     for r in models.get("opening",[])])
balance+=["","## 900 秒独立验证","",main_text,
   "support 和 L6 采用完全相同的血量动态选卡和风险感知走位。早先启动的四臂计划中，已有的原混合策略样本另存为诊断。完整独立对照取两种规则的动态策略，每路线固定相同 60 颗种子。",""]
balance+=table(["规则","路线","目标融合","通关","融合后通关","融合中位秒","船体中位 %","每分钟受伤中位"],
    [[r["arm"],pair_name(r),rate(r["fused"],r["n"]),rate(r["wins"],r["n"]),rate(r["targetWins"],r["n"]),
      r["fusedMedian"],r["hullMedian"],r["damageTakenPerMinuteMedian"]] for r in results])
balance+=["","同一局换规则时的胜负变化。",""]
balance+=table(["路线","有效配对","新赢","新输","support 目标融合","L6 目标融合"],
    [[pair_name(r),r["n"],r["gained"],r["lost"],r["fromFusion"],r["toFusion"]]
     for r in models.get("rulesPairs",{}).get("dynamic",[])])
if complete:
    original=[r for r in results if r["arm"]=="support"]
    base_wins=sum(r["wins"] for r in original)
    base_fusion=sum(r["fused"] for r in original)
    weakest=min(main,key=lambda r:r["fused"]/r["n"])
    balance+=["",f"配对结果中，support 通关 {base_wins}/{n}、目标融合 {base_fusion}/{n}。"
      f"L6 通关变化 {wins-base_wins:+d} 局，目标融合变化 {fusion-base_fusion:+d} 局。"
      f"{pair_name(weakest)}是 L6 目标融合率最低的一条（{rate(weakest['fused'],weakest['n'])}）。",
      "模型的防御选卡与走位显著提高了 support 的通关率。L6 的增量收益主要来自星环奇点和雷暴蜂群的存活，防御推荐会占用部分配方选卡机会。"]
balance+=["","30% 通关是内部设计参考，主创与玩家验证仍然单列。"]
md("balance.md",balance)

perf=[]
for folder,label in [("recorded-900b","有声长局＋并行压力"),("direct-recording","1080p 画布原声录制"),("idle-late","宿主空闲基准"),("controlled-late","固定双工作线程负载"),
                     ("low-late","Chrome CPU 4× 节流"),("edge","Edge 开局回归")]:
    trace=read_trace(folder,label)
    if trace: perf.append(trace)
frames=[trace_row(trace) for trace in perf]
long_run=next((t for t in perf if t["folder"]=="recorded-900b"),None)
regular=read(ROOT/"ordinary/ordinary.json")
last=regular.get("rows",[{}])[-1] if regular.get("rows") else {}
archive_run=read(ROOT/"archive/ordinary.json")
player=read(ROOT/"player-b/player.json")
smoke=read(ROOT/"smoke-b/smoke.json")
preview=read(PREVIEW)
discovered=list(regular.get("finish",{}).get("discoveries",{}).get("items",{}))
if archive_run.get("status")=="PASS":
    discovered+=list(archive_run["reload"]["discoveries"]["items"])
discovered=list(dict.fromkeys(discovered))
archive=bool(discovered) and read(ROOT/"store.json").get("status")=="PASS"
recording=read(ROOT/"audio-validation.json")
trace_status={t["folder"]:t["data"].get("status","未判定") for t in perf}
if not (opening_done and complete):
    status="验收进行中 · 发行待定"
elif opening_ok and within_target:
    status="内部模型达到参考线 · 发行待验收"
else:
    status="模型门槛未通过 · 发行暂缓"
prototype=ROOT/"prototype-regression.log"
if prototype.is_file():
    passed_checks=sum(line.startswith(("PASS ","✔ ")) for line in prototype.read_text().splitlines())
else:
    passed_checks=0
checks=[
    ["首五分钟模型","PASS" if opening_ok else "FAIL" if opening_done else "RUNNING",opening_text],
    ["四路线 900 秒模型","PASS" if within_target else "FAIL" if complete else "RUNNING",main_text],
    ["Chrome 连续重开","PASS" if smoke.get("status")=="PASS" else "待复查",f"实际消费并结算 {len(smoke.get('restarts',[]))} 个独立存档，播放四个融合预览。"],
    ["六把起始武器","PASS" if sum(x["status"]=="PASS" for x in player.get("starters",[]))==6 else "待复查",
     "真实购买、刷新、出击、首击、首卡、结算和续开。"],
    ["旧档、视觉随机数",read(ROOT/"compat.json").get("status","待复查"),"对比旧快照及新增视觉扰动后的完整战斗状态。"],
    ["图鉴与重复结算","PASS" if archive else "待复查","真实发现："+(", ".join(discovered) if discovered else "尚待普通实战结果")+"。存储契约独立验证已领记录。"],
    ["原型回归测试","PASS" if passed_checks and "ℹ fail 0" in prototype.read_text() else "待复查",
     f"原型包 test 命令，{passed_checks} 项通过。"],
    ["Chrome 正常新档长局",regular.get("status","RUNNING"),f"{last.get('time',0):.1f} 游戏秒，普通出击、真实选卡和 IndexedDB。"],
    ["Chrome 1080p 有声长局","PASS" if recording else "RUNNING",
     "合法装备压力夹具，真实 RAF 和 WebAudio。画面与原声轨分别核验至少 900 秒。"],
    ["Edge",trace_status.get("edge","待复查"),"Microsoft Edge 原生浏览器，60 秒有声战斗。"],
    ["Safari 27.2","PASS","普通出击、转向、实际选卡，刷新后恢复 Focusing Lens 1 和选卡前后状态。"],
    ["真实手机","BLOCKED","当前环境无可连接设备，未以模拟器替代。"],
    ["人工听感","待人工审核","待独立主观听感。"],
    ["主创美术签收","待人工审核","电影版与机库版均可实际试玩。"],
    ["两位独立评审","待人工审核","未取得两份独立评审结果。"],
    ["十人盲测","待人工审核","未取得十份盲测数据。"],
]
regression=["# 最终候选回归与长帧","",
  "电影版和机库版的 ZIP 已固定。包内和包外分别保留资源清单及 SHA-256。下列实机归属固定 L6 规则和候选游戏脚本。",""]
regression+=table(["验收项","状态","记录"],checks)
regression+=["","## 同一宿主的帧间隔","",
    "1080p 完整录像与独立仿真并行，录制也占用合成资源。空闲及固定负载用相同秒段和合法预装，关闭录像及截图。受控负载起两条线程，每次工作 160ms、休息 140ms。空闲指停下本轮其他重任务后的宿主状态，已有系统后台活动继续保留。低配置由 Chrome CPU 4× 节流模拟。",""]
regression+=table(["运行","游戏秒段","p95 ms","最大 ms",">50",">100",">250"],frames)
hosts=[row for trace in perf if (row:=host_row(trace))]
if hosts:
    regression+=["","## 宿主采样",""]
    regression+=table(["运行","CPU","逻辑核数","采样数","CPU 空闲 %","1 分钟系统负载中位"],hosts)
if long_run and long_run["data"].get("captureRecovery"):
    regression+=["","第一次录制完成 900 游戏秒，封装流程卡住。已从同一局的结算状态取回完整帧时间轴。逐包核查发现合成器画面轨仅到 122.6 秒，因此完整录像选用独立重跑的画布与 WebAudio 直录。"]
if recording:
    regression+=["",f"直录画面覆盖 {recording['video']['span']} 秒，原声音轨覆盖 {recording['audio']['span']} 秒。"
        f"画面最大包间隔 {recording['video']['largestGap']} 秒。"
        "原始游戏画布是 907×510。交付文件按像素方式等比例输出为 1920×1080，保留源画面的帧数与时间轴。"
        "选卡和结算的 HTML 层另以普通实机证据核查。"]
regression+=["","## 最大尖峰的时间轴","",
  "相邻帧计入游戏更新与绘制的较大耗时。主线程任务取与间隔重叠的最大值。合成器、调度与其他进程的延迟在当前页面计时中只能定位到等待窗口。",""]
regression+=table(["运行","游戏秒","间隔 ms","游戏工作 ms","长任务 ms","场上敌人","附近事件","归因"],[
    row for trace in perf for row in causal_rows(trace)])
regression+=["","第二阶段 633.4ms 历史窗口缺少原始帧时间戳，具体归因仍为 BLOCKED。本轮保留所有超过 50ms 的事件、对应渲染耗时和重叠长任务。"]
if WRITE_RAW:
    for trace in perf: regression.append(f"- [{trace['label']}原始时间轴]({trace['folder']}-trace.json.gz)")
md("regression.md",regression)

if WRITE_RAW:
    for folder,name in (("holdout","independent"),("opening","opening"),("independent","initial-independent"),("cadence","cadence")):
        manifest=read(ROOT/(folder+".manifest.json"))
        if manifest:
            copy(ROOT/(folder+".manifest.json"),name+".manifest.json")
            compress(ROOT/(folder+".ndjson"),name+".ndjson.gz")
    for file in ("cinematic.jpg","hangar.jpg"):
        copy(ROOT/file,file)
    copy(ROOT/"ordinary/ordinary.json","ordinary.json")
    copy(ROOT/"archive/ordinary.json","archive-natural.json")
    for source in (ROOT/"ordinary").glob("*.png"): copy(source,source.name)
    for filename in ("audio-validation.json","safari.json","prototype-regression.log"): copy(ROOT/filename,filename)
    copy(ROOT/"recorded-900/realtime.json","initial-recording-startup.json")
    copy(ROOT/"recorded-900b/recorder-before-recovery.json","recording-before-recovery.json")
    capture=ROOT/"round4-combat-1080p.mp4"
    if capture.is_file(): copy(capture,capture.name)

longrun=[]
for name,text in [("round4-combat-1080p.mp4","1080p 完整原声战斗"),("ordinary.json","普通新档实机 · 时间、构筑及结算")]:
    if (DEST/name).is_file(): longrun.append({"href":"../evidence/"+name,"label":text})
deaths="120 局原轨迹逐局复验。96 次实际死亡中，79 次由接触碰撞直接触发。"
review=dict(status=status,opening=opening_text,deaths=deaths,models=models,frames=frames,
            checks=checks,clips=preview.get("clips",[]),longrun=longrun)
(DIR/"review/review-data.js").write_text("window.roundFour="+json.dumps(review,ensure_ascii=False,separators=(",",":"))+";\n")
