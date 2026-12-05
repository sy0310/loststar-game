#!/usr/bin/env python3
"""Build the local review index from committed evidence and capture files."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def data(relative):
    path = HERE / relative
    return json.loads(path.read_text()) if path.is_file() else {}


def exists(relative):
    return (HERE / relative).is_file()


def entries(definitions):
    return [{"label": label, "src": source} for label, source in definitions if exists(source)]


def section(label, definitions):
    return {"label": label, "entries": entries(definitions)}


packages = data("../packages/index.json")
builds = [
    (45700, "原送审版", "恢复的 v0.6.11 CrazyGames 实包"),
    (45703, "初批 V03", "第一阶段的 V03 主舰"),
    (45733, "P0 全套 V03", "上轮完整美术，原成长"),
    (45830, "C0 当前对照", "上轮美术，P1 配方与经验"),
    (45831, "C1A 美术", "电影首页，守卫者 A，P1 成长"),
    (45832, "C1B 美术", "机库首页，守卫者 B，P1 成长"),
    (45833, "C2 成长", "上轮美术，本轮 P3 实验"),
    (45834, "C3A 综合", "电影首页，守卫者 A，P3 实验"),
    (45835, "C3B 综合", "机库首页，守卫者 B，P3 实验"),
    (45837, "P7A 低火力试验", "复用 C3A 美术，在低火力局限制纯配方推荐"),
    (45838, "F1 敌群编队", "四向围攻、包抄、扇面、纵队和突击编队"),
]
homes = [("original", "原送审版"), ("C0", "C0"), ("C3A", "电影首页"), ("C3B", "机库首页")]
arms = [("thunderhive", "雷暴蜂群"), ("blastwheel", "爆裂刃环"), ("eventhorizon", "星环奇点"), ("ionbastion", "星舰壁垒")]
ranks = [("basic", "基础"), ("maxed", "满级"), ("evolved", "进化"), ("fused", "融合")]
scenes = [
    ("deep", "深空星云"), ("salvage", "小行星回收区"), ("station", "破损环形空间站"),
    ("gravity", "引力异常区"), ("storm", "能量风暴区"),
]
bosses = [
    ("guardian_a", "星海守卫者 A"), ("guardian_b", "星海守卫者 B"),
    ("weaver", "裂隙织网者"), ("ark", "机雷方舟"), ("judicator", "双相裁决舰"),
]

capture_groups = [
    section("首页与尺寸", ((f"{name} · {size}", f"captures/home/{id}-{size}.png")
        for size in ["907x510", "1920x1080", "320x568", "390x844"] for id, name in homes)),
    section("战斗、选卡与结算", [
        ("F1 · 多编队开局 10 秒", "captures/f1-battle-10.png"),
        ("F1 · 突击编队入场 · QA", "../formations/f1-charge-formation.png"),
        ("F1 · 突刺机锁线预警 · QA", "../formations/f1-charge-warning.png"),
        ("F1 · 突刺机冲锋 · QA", "../formations/f1-charge-dash.png"),
        ("原版开局 10 秒", "../../art-direction/review/images/original-battle-10.png"),
        ("C1A 开局 10 秒", "captures/c1a-battle-10.png"),
        ("原版普通选卡", "../../art-direction/review/images/original-first-upgrade.png"),
        ("C1A 普通选卡", "captures/c1a-first-upgrade.png"),
        ("C0 普通选卡", "captures/c0-first-upgrade.png"),
        ("C3A HUD", "../interface/screenshots/battle-hud.png"),
        ("单张战利品 · QA", "../interface/screenshots/card-one.png"),
        ("双张精英奖励 · QA", "../interface/screenshots/card-two.png"),
        ("三张普通强化", "../interface/screenshots/card-normal.png"),
        ("雷暴蜂群融合卡 · QA", "../interface/screenshots/card-fusion.png"),
        ("飞船整备", "../interface/screenshots/refit.png"),
        ("主动返航", "../interface/screenshots/result-withdrawn.png"),
        ("失败结算 · QA", "../interface/screenshots/result-defeat.png"),
        ("胜利结算 · QA", "../interface/screenshots/result-victory.png"),
    ]),
    section("武器四阶段 · QA",
        ((f"{title} · {stage_label} · {version}", f"captures/weapon/{prefix}-{key}-{stage}.png")
         for key, title in arms for stage, stage_label in ranks for prefix, version in [("previous", "C0"), ("full", "C1A")])),
    section("18 单位与 Boss · QA", [
        ("C1A 九个普通及访客机", "captures/weapon/full-regular.png"),
        ("C1A 五种精英", "captures/weapon/full-elite.png"),
        ("C1A 普通／访客 · 单体攻击逐项", "captures/c1a-regular-actors.jpg"),
        ("C1A 精英 · 单体攻击逐项", "captures/c1a-elites-actors.jpg"),
        ("C0 九个普通及访客机", "captures/weapon/previous-regular.png"),
        ("C0 五种精英", "captures/weapon/previous-elite.png"),
        ("守卫者 A 发射时", "../art/evidence/new-a-core-fire.png"),
        ("守卫者 B 发射时", "../art/evidence/new-b-core-fire.png"),
        ("守卫者及三个 Boss 的阶段对照", "../art/evidence/world-boss-animation.jpg"),
        ("四个 Boss 的第二阶段", "captures/weapon/full-boss-phase-2.png"),
    ]),
    section("五大星域 · QA", [
        ("C0 环形站，30 敌", "../art/evidence/old-station-30-enemy.png"),
        ("C1A 环形站，30 敌", "../art/evidence/new-a-station-30-enemy.png"),
        ("引力区高密度", "../art/evidence/new-a-gravity-dense.png"),
        ("风暴区高密度", "../art/evidence/new-a-storm-dense.png"),
        ("全部星域普通及高密度原始运行拼图", "../art/evidence/world-scene-comparison.jpg"),
    ]),
    section("实机时间轴", [
        *((f"首轮 C3A · 普通新档 {seed} · {mark} 秒", f"captures/timeline/c3a-{seed}-{mark}.png")
          for seed in [413, 92, 38191] for mark in [10, 30, 60, 120, 180]),
        *((f"C3A · 普通新档 · {label} · {mark} 秒", f"captures/timeline/c3a-final-{run}-{mark}.png")
          for run, label in [("ion-413", "星舰壁垒取向"), ("blast-92", "爆裂刃环取向"), ("weak-38191", "首项无走位")]
          for mark in [30, 60, 120, 180, 300]),
        ("C3A 首项无走位 · 121 秒失败", "captures/timeline/c3a-final-weak-result.png"),
        *((f"C1A · 连续实机 · 预装 QA · {mark} 秒", f"captures/timeline/c1a-live-{mark}.png")
          for mark in [10, 30, 60, 180, 300, 600, 900]),
    ]),
]
videos = entries([
    ("F1 · 多编队普通开局 · 原声", "video/f1-wave-opening.mp4"),
    ("C0 · 普通开局 · 38191 · 原声", "video/c0-opening.mp4"),
    ("C1A · 普通开局 · 38191 · 原声", "video/c1a-opening.mp4"),
    ("C0 · 雷暴蜂群 · 同条件 QA · 原声", "video/c0-thunderhive.mp4"),
    ("C1A · 雷暴蜂群 · 同条件 QA · 原声", "video/c1a-thunderhive.mp4"),
    *((name + " · 基础至融合 · QA · 无声", "video/" + key + ".webm") for key, name in arms),
    ("四个 Boss · 实机动画 · QA · 无声", "../art/evidence/world-boss-motion.mp4"),
])
world = entries(
    [(name, f"../art/world/previews/r2_scene_{key}.png") for key, name in scenes]
    + [(name, f"../art/world/previews/r2_boss_{key}.png") for key, name in bosses]
)
known_asset_labels = {
    "r2_hull_armor": "V03 48×48 机体装甲与缝线", "r2_rail_turret": "等级炮塔",
    "r2_missile_rack": "导弹发射架", "r2_prism_socket": "棱镜挂件",
    "r2_drone_uplink": "无人机指挥模块", "r2_edge_drive": "旋刃挂件", "r2_exhaust": "八帧推进器",
    "r2_shield_fracture": "八帧护盾破裂", "r2_fusion": "八帧融合增压",
}

perf = []
for id in ["c0", "c1a", "c3a"]:
    report = data("../evidence/" + id + "-performance.json")
    if "performance" in report:
        perf.append({"label": id.upper(), "value": round(report["performance"]["p95"], 1)})

model_status = data("../growth/model-status.json")
model = model_status.get("exploration", {})
adaptive = model.get("adaptive", [])
expected_per_adaptive_arm = int(model.get("expectedPerArm", 150) * 3 / 5)
complete = [row for row in adaptive if row["starts"] == expected_per_adaptive_arm]
charts = [{"label": "1080p · 30 敌／30 秒 · 帧间隔 p95", "unit": " ms", "max": 25, "rows": perf}]
if complete:
    charts += [
        {"label": "探索 · 合理构筑 300 秒存活", "unit": "%", "max": 100,
         "rows": [{"label": row["arm"], "value": round(row["survived"] * 100 / row["starts"], 1)}
                  for row in complete]},
        {"label": "探索 · 300 秒存活样本的进化", "unit": "%", "max": 100,
         "rows": [{"label": row["arm"], "value": round(row["evolvedAmongSurvivors"] * 100 / max(1, row["survived"]), 1)}
                  for row in complete]},
    ]

holdout = model_status.get("validation", {})
if holdout.get("complete"):
    charts.extend([
        {"label": "独立验证 · 300 秒存活率", "unit": "%", "max": 100,
         "rows": [{"label": row["arm"], "value": round(row["survived"] * 100 / row["starts"], 1)}
                  for row in holdout["adaptive"]]},
        {"label": "独立验证 · 存活样本进化率（目标 60%）", "unit": "%", "max": 100,
         "rows": [{"label": row["arm"], "value": round(row["evolvedAmongSurvivors"] * 100 / row["survived"], 1)}
                  for row in holdout["adaptive"]]},
    ])

for field, name in [("endurance", "P3"), ("enduranceDiagnostic", "P4")]:
    sample = model_status.get(field, {})
    rows = {row["group"]: row for row in sample.get("metrics", [])}
    if sample.get("complete"):
        charts.append({
            "label": name + " · 900 秒定向融合 · 每路线 10 次",
            "unit": " / 10", "max": 10,
            "rows": [{"label": label, "value": rows[f"{name}/{id}"]["targetFused"]} for id, label in arms],
        })

gate_rows = [
    ("a00", "A00 · 原稿", "PASS", "A", "四张 PNG 本地和 GitHub 下载均核对 SHA-256、Git blob 与尺寸。"),
    ("a01", "A01 · 主舰", "PASS", "B", "48×48、两喷口、前向与碰撞通过；满级机身仍可补充更多武装特征。"),
    ("a02", "A02 · 敌方", "PASS", "B", "9 个普通／访客独立材质，5 个精英采用上一版分层；密集场合仍依赖外缘和弹色辨识。"),
    ("a03", "A03 · 精英和 Boss", "PASS", "B", "4 个 Boss 与两种守卫者实机动作已覆盖，精英仍可补强单独的出场与解体。"),
    ("a04", "A04 · 五大星域", "PASS", "B", "五个星域已按相同编队对照高密度画面，建议人工复核风暴场景对比度。"),
    ("a05", "A05 · 首页", "PASS", "B", "A/B 方案均能操作，视窗重叠和跨引擎通过。选型及插画细节待审。"),
    ("a06", "A06 · HUD", "PASS", "B", "已测盾状态、装填和 Boss 阶段。两行长载荷的阅读效率待盲测。"),
    ("a07", "A07 · 升级与融合卡", "PASS", "B", "1、2、3 张卡居中，显示真实等级和搭档。静态图标可继续细化。"),
    ("a08", "A08 · 结算与整备", "PASS", "B", "胜、负、返航及实际整备数据可复核。持久化图鉴解锁尚缺。"),
    ("a09", "A09 · 武器", "PASS", "B", "四条融合真命中，伤害、位置、弹数逐项相同。密集时的人眼辨识待人工。"),
    ("a10", "A10 · 原声", "待人工审核", None, "两组同条件原声，Chromium 与 WebKit 38 个音频检查通过。待试听。"),
    ("b01", "B00–B08 · 成长", "FAIL", None, "早期默认主炮节奏保留。P3 仍有低火力路线，配方杀敌和进化门槛未达，继续标为实验。"),
    ("device", "真实设备与盲测", "待人工审核", None, "真实手机、低配置和高刷新率尚待实机。两名评审、十名新玩家尚待安排。"),
    ("comp", "15 款核心竞品", "BLOCKED", None, "页面访问与实际开局分别登记，13 款进入实机（含 1 款开发者 Demo），有两款未取得可确认对局。"),
    ("release", "平台交付", "待人工审核", None, "审阅 ZIP 已冻结。最终封面与发行素材待主创审核。"),
]

report_links = [
    ("出怪编队、冲锋及新旧档验证", "../formations/README.md"),
    ("实施记录及复现", "../README.md"), ("武器、碰撞、锚点实机对照", "../evidence/weapon-collision-comparison.json"),
    ("14 个普通、访客和精英逐个攻击、受击和死亡", "../evidence/actor-states.json"),
    ("敌方、Boss、星域和高密度性能", "../art/WORLD.md"), ("开始页、选卡和整备实测", "../interface/README.md"),
    ("跨浏览器及两种竖屏尺寸", "../evidence/browser-entry.json"), ("原生 Safari 正常开局、暂停和续档", "../evidence/safari-desktop.json"),
    ("原生 Microsoft Edge 测试", "../evidence/edge-desktop.json"),
    ("普通实机结算、永久强化与起始预约", "../evidence/wallet-browser.json"),
    ("P7A 与冻结 C3A 的浏览器首卡", "../evidence/p7-browser.json"),
    ("成长实验规程、存档、失败样本与模型文件", "../growth/README.md"), ("模型数量与分组指标", "../growth/model-status.json"),
    ("持续 900 秒实机 QA 帧率", "../evidence/qa-realtime-endurance.json"), ("竞品实玩与阻塞记录", "../evidence/COMPETITORS.md"),
    ("真实录音浏览器音频检查", "../evidence/audio-browser.json"),
    ("技术报告及复现边界", "../evidence/TECHNICAL.md"),
    ("C0 帧时间原始数据", "../evidence/c0-performance.json"),
    ("C1A 帧时间原始数据", "../evidence/c1a-performance.json"),
    ("C3A 帧时间原始数据", "../evidence/c3a-performance.json"),
]
result = {
    "sourceCommit": packages["sourceCommit"],
    "builds": [{"label": label, "scope": scope, "url": f"http://127.0.0.1:{port}/"} for port, label, scope in builds],
    "captures": capture_groups, "videos": videos, "world": world, "assetLabels": known_asset_labels, "charts": charts,
    "reports": [{"label": label, "href": source} for label, source in report_links if exists(source)],
    "packages": [
        {"label": row["id"], "href": "../" + directory + "/" + row["file"], **row}
        for directory, document in [("packages", packages), ("formations", data("../formations/package.json"))]
        for row in document.get("packages", [])
    ],
    "gates": [{"id": id, "label": label, "status": status, "grade": grade, "evidence": evidence}
              for id, label, status, grade, evidence in gate_rows],
}
(HERE / "evidence.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
