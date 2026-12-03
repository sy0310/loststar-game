"""Derive source-attributed late balance evidence from real fixed-step replays."""
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median
import gzip
import json
import sys

DATA=Path(sys.argv[1])
DEST=Path(__file__).resolve().parent / "evidence"
ROUTES={"thunderhive":"雷暴蜂群","blastwheel":"爆裂刃环","eventhorizon":"星环奇点","ionbastion":"星舰壁垒"}
WINDOWS=[(300,450),(450,600),(600,750),(750,900)]
DEFENSE={"armor","shield","repairpod","reserveShield","reactiveaegis"}
SOURCES={"collision":"接触碰撞","ordinaryProjectile":"普通敌弹","elite":"精英攻击","boss":"Boss 攻击","mine":"地雷","otherHazard":"其他危险区"}

def read(name):
    p=DATA/(name+".ndjson")
    return [json.loads(l) for l in p.open() if l.endswith("\n")] if p.is_file() else []

def med(values):
    return round(median(values),2) if values else None

def pct(a,b):
    return round(100*a/b,1) if b else None

def data(row):
    audit=row["late"]
    events=audit["events"]
    fusion=row["progress"][row["route"]]["fused"] if row.get("route") else None
    defense=[]
    for d in row["decisions"]:
        for item in d.get("loot") or []:
            if d["kind"]=="cache" and item["id"] in DEFENSE:
                defense.append({"time":d["time"],"id":item["id"],"from":item["from"],"level":item["level"]})
        if d["pick"] in DEFENSE:
            rank=d["active"].get(d["pick"]) or d["passive"].get(d["pick"]) or 0
            defense.append({"time":d["time"],"id":d["pick"],"level":rank+1 if d["kind"] in ("active","passive") else None})
    minute=[]
    for number in range(int(row["end"]//60)+1):
        a,b=number*60,(number+1)*60
        active=max(0,min(row["end"],b)-a)
        if active==0: continue
        damage=[e for e in events if a<=e["time"]<b and e["kind"]=="hit"]
        hull_end=round(100*row["hp"]/audit["hullMax"],2) if row["end"]<=b else next(
            (round(100*t[1],2) for t in reversed(audit["timeline"]) if a<=t[0]<b),None)
        minute.append({"minute":number,"seconds":round(active,4),
            "lostHull":round(sum(e["lost"] for e in damage),3),
            "mitigatedDamage":round(sum(e["damage"] for e in damage),3),
            "healed":round(audit["regeneration"].get(str(number),0)+sum(e["amount"] for e in events if a<=e["time"]<b and e["kind"]=="heal"),3),
            "blocked":sum(a<=e["time"]<b and e["kind"]=="block" for e in events),
            "hullEnd":hull_end})
    windows=[]
    for a,b in WINDOWS:
        group=[e for e in events if a<=e["time"]<b]
        active=max(0,min(row["end"],b)-a)
        if active==0: continue
        hits=[e for e in group if e["kind"]=="hit"]
        windows.append({"start":a,"end":b,"exposure":active,
           "injuries":len(hits),"sources":dict(Counter(e["source"] for e in hits)),
           "lost":sum(e["lost"] for e in hits),"blocks":sum(e["kind"]=="block" for e in group)})
    around={}
    if fusion is not None:
        for label,start,end in (("before",max(0,fusion-45),fusion),("after",fusion,min(row["end"],fusion+45))):
            ts=[m for m in audit["timeline"] if start<=m[0]<end]
            if len(ts)>1:
                duration=ts[-1][0]-ts[0][0]
                around[label]={"measuredSeconds":round(duration,1),"damagePerSecond":round((ts[-1][9]-ts[0][9])/duration,1),
                   "nearEnemiesMedian":med([m[3] for m in ts]),"nearControlledMedian":med([m[4] for m in ts]),
                   "receivedPerSecond":round((ts[-1][10]-ts[0][10])/duration,2),
                   "hullStart":round(ts[0][1]*100,2),"hullEnd":round(ts[-1][1]*100,2)}
    last=[e for e in events if e["time"]>=row["end"]-30]
    fatal=next((e for e in reversed(last) if e.get("fatal")),None)
    return dict(seed=row["seed"],route=row.get("route"),arm=row["arm"],end=row["end"],victory=row["victory"],
        fused=fusion,finalHull=round(row["hp"]/audit["hullMax"]*100,2),killed=row["kills"],
        minute=minute,windows=windows,fusionWindow=around,defense=defense,death=fatal,last30=last,
        damagePerMinute=round(sum(e["lost"] for e in events if e["kind"]=="hit")/(row["end"]/60),2),
        healed=round(sum(m["healed"] for m in minute),2),blocks=sum(m["blocked"] for m in minute))

def outcomes(rows):
    d=defaultdict(list)
    for r in rows:
        d[(r["arm"],r.get("strategy") or r["policy"],r.get("pilot") or "legacy",r.get("route") or "opening")].append(r)
    return [
      {"arm":arm,"strategy":strat,"movement":move,"route":route,"n":len(group),
       "wins":sum(x["victory"] for x in group),
       "targetWins":sum(x["victory"] and bool(x.get("route") and x["progress"][x["route"]]["fused"] is not None) for x in group),
       "alive":sum(x["survived"] for x in group),
       "evolvedAlive":sum(x["survived"] and x["firstEvolution"] is not None for x in group),
       "fused":sum(bool(x.get("route") and x["progress"][x["route"]]["fused"] is not None) for x in group),
       "fusedMedian":med([x["progress"][route]["fused"] for x in group
                          if x.get("route") and x["progress"][route]["fused"] is not None]),
       "durationMedian":med([x["end"] for x in group]),
       "hullMedian":med([100*x["hp"]/x["late"]["hullMax"] for x in group]),
       "killsMedian":med([x["kills"] for x in group]),
       "levelMedian":med([x["level"] for x in group]),
       "damageTakenPerMinuteMedian":med([x["late"]["timeline"][-1][10]/(x["end"]/60) for x in group if x["late"]["timeline"]]),
       "effects":{k:round(sum((x["late"].get("effects") or {}).get(k,0) for x in group),2) for k in ("hiveIntercepts","bladePushes","gravityShotSeconds")}}
      for (arm,strat,move,route),group in sorted(d.items())]

def paired(rows, key, variants, fields=()):
    from_arm, to_arm=variants
    d=defaultdict(dict)
    for row in rows:
        d[row["seed"],row.get("route") or "opening"][key(row)]=row
    result=[]
    for route in ROUTES:
        cases=[(g[from_arm],g[to_arm]) for (_,k),g in d.items() if k==route and from_arm in g and to_arm in g]
        if not cases: continue
        from_wins=sum(a["victory"] for a,_ in cases)
        to_wins=sum(b["victory"] for _,b in cases)
        result.append(dict(route=route,n=len(cases),fromWins=from_wins,toWins=to_wins,
            gained=sum(not a["victory"] and b["victory"] for a,b in cases),
            lost=sum(a["victory"] and not b["victory"] for a,b in cases),
            fromFusion=sum(a["progress"][route]["fused"] is not None for a,_ in cases),
            toFusion=sum(b["progress"][route]["fused"] is not None for _,b in cases),
            equal={name:sum(a[name]==b[name] for a,b in cases) for name in fields}))
    return result

def table(head,rows):
    return ["| "+" | ".join(map(str,head))+" |","| "+" | ".join("---" for _ in head)+" |",
            *("| "+" | ".join(str(v) if v is not None else "—" for v in row)+" |" for row in rows)]

def write_json(path, rows):
    path.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n")

if __name__=="__main__":
    baseline=read("baseline-complete")
    if not baseline: baseline=read("baseline")
    original=[json.loads(l) for l in gzip.open(DEST.parents[1]/"quality-round3/evidence/support-endurance.ndjson.gz","rt")]
    histories={(r["seed"],r["route"]):r for r in original}
    support=[r for r in baseline if r["arm"]=="support"]
    for r in support:
        old=histories[r["seed"],r["route"]]
        for f in ("end","victory","kills","hp","finalBuild","decisions"):
            assert old[f]==r[f], (r["seed"],r["route"],f)
    analysis=[data(row) for row in support]
    markdown=["# 后期死亡与受伤专项","",f"原有 120 局逐局复跑完成 {len(support)} 局。每次复跑的终局、构筑及选卡轨迹与历史相同。","",
      "命中表按伤害发生瞬间分组。分母为该阶段实际存活的游戏分钟总和。装甲提高的容量与实际修复分别记录。控制抽样统计近身处于电击停顿、减速标记或冲锋恢复的敌人。",""]
    groups=[]
    for start,end in WINDOWS:
        for key,name in ROUTES.items():
            g=[row for row in analysis if row["route"]==key]
            entering=[row for row in g if row["end"]>=start]
            deaths=[row for row in entering if row["end"]<end and not row["victory"]]
            w=[w for row in g for w in row["windows"] if w["start"]==start]
            kinds=Counter()
            for v in w:kinds.update(v["sources"])
            damage=sum(v["lost"] for v in w)
            exposure=sum(v["exposure"] for v in w)
            groups.append([f"{start}–{end}",name,len(entering),len(deaths),
                round(damage/(exposure/60),2) if exposure else None,sum(v["blocks"] for v in w),
                *[kinds[k] for k in SOURCES]])
    markdown+=table(["秒段","路线","进入","死亡","每分钟实际失血","护盾抵挡",*SOURCES.values()],groups)
    footer=[]
    for key,name in ROUTES.items():
        g=[row for row in analysis if row["route"]==key]
        fatal=Counter(row["death"]["source"] for row in g if row["death"])
        footer.append([name,med([r["healed"] for r in g]),med([r["blocks"] for r in g]),
             med([r["finalHull"] for r in g if r["victory"]]),", ".join(SOURCES.get(k,k)+" "+str(v) for k,v in fatal.most_common())])
    markdown+=["","## 终局与实际修复",""]+table(["路线","实修中位数","护盾挡次中位数","通关剩余船体 % 中位数","末击归因"],footer)
    periods=[]
    for key,name in ROUTES.items():
        each=[(r["fusionWindow"]["before"],r["fusionWindow"]["after"]) for r in analysis
              if r["route"]==key and all(w in r["fusionWindow"] for w in ("before","after"))]
        series=lambda metric: " → ".join(str(med([pair[i][metric] for pair in each])) for i in (0,1)) if each else "—"
        periods.append([name,len(each),*(series(key) for key in ("damagePerSecond","nearEnemiesMedian",
                       "nearControlledMedian","receivedPerSecond","hullEnd"))])
    markdown+=["","## 目标融合前后","",
      "同局比较融合前后各至多 45 秒。表格给出每局窗口统计的组内中位数。控制列表示当时近身停顿、减速标记或冲锋恢复的敌人数量。采样发生于仿真步后，重置于帧内的减速可能漏计。",""]
    markdown+=table(["路线","配对数","输出 / 秒","近敌","受控近敌","受伤 / 秒","窗末船体 %"],periods)
    fatal=Counter(row["death"]["source"] for row in analysis if row["death"])
    markdown+=["",f"共 {sum(fatal.values())} 次死亡。接触碰撞造成 {fatal['collision']} 次，占 {pct(fatal['collision'],sum(fatal.values()))}%。",
      "星舰壁垒每局挡次中位数显著高于其余三条路线。爆裂刃环 600–750 秒的高失血与敌群贴身重叠，优先验证近身脱困。星环奇点的减速控制单独测量，按实际接近和命中情况评估。"]
    markdown+=["","逐局数据包含每分钟修复、挡次、船体，防御装备取得时间，目标融合前后各 45 秒，以及最后 30 秒实际受伤事件。"]
    (DEST/"deaths.md").write_text("\n".join(markdown)+"\n")
    with (DEST/"death-replays.json.gz").open("wb") as stream:
        with gzip.GzipFile(fileobj=stream,mode="wb",mtime=0) as compressed:
            compressed.write((json.dumps(analysis,ensure_ascii=False)+"\n").encode())
    independent=read("independent")
    experiments={n:outcomes(read(n)) for n in ("baseline-complete","strategies","pilot","opening")}
    experiments["independent"]=outcomes(independent)
    experiments["priorPairs"]=paired(baseline,lambda r:r["arm"],("routebalance","support"),
        ("end","victory","kills","hp","finalBuild","decisions"))
    experiments["rulesPairs"]={s:paired([r for r in independent if (r.get("strategy") or "mixed")==s],
        lambda r:r["arm"],("support","L6")) for s in ("mixed","dynamic")}
    experiments["policyPairs"]={arm:paired([r for r in independent if r["arm"]==arm],
        lambda r:r.get("strategy") or "mixed",("mixed","dynamic")) for arm in ("support","L6")}
    write_json(DEST/"results.json",experiments)
