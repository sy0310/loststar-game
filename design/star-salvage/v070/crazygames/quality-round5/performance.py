"""Summarize browser frame intervals and retain their timeline context."""
import json
from pathlib import Path
import sys

ROOT = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent / "evidence/performance.md"
RUNS = {
    "final-pressure": "1920×1080 实时预装长测，采样期间并行运行模型及普通局",
    "isolated-fps": "1920×1080 固定负载段，暂停本次批量模型",
    "isolated-throttled": "1920×1080 固定负载段，原生 Chrome 模拟 4 倍 CPU 节流",
    "cold-no-video": "最终固定包冷开局，真实音频，关闭录屏",
    "cold-video": "最终固定包冷开局，真实音频，同时录屏",
    "voice-burst": "三个融合同时开火的声部上限检查，含预装武器的提示音和实际战斗",
    "ordinary-30": "普通零改装，自动操作，规则 L7C2 / E3 / EG2",
    "ordinary-30-retry": "普通零改装，自动操作，第二颗种子",
    "ordinary-r2": "背景对齐固定包，普通零改装，自动操作",
    "ordinary-blastwheel": "最终固定包，爆裂刃环普通零改装，自动操作",
    "e3-ordinary-live": "E3 预筛选普通局，附失败样本",
}


def table(headers, rows):
    return ["| " + " | ".join(headers) + " |",
            "| " + " | ".join("---" for _ in headers) + " |",
            *("| " + " | ".join(map(str, row)) + " |" for row in rows)]


def seconds(row):
    return round(row.get("time", 0), 2)


def milliseconds(row, field):
    return "—" if field not in row else round(row[field], 2)


def sample_summary(run):
    rows = []
    previous = None
    for row in run.get("rows", []):
        profile = row.get("profile", {})
        metrics = profile.get("timers", {})
        stats = row.get("entities", {})
        memory = metrics.get("JSHeapUsedSize", row.get("memory", 0) or 0)
        processes = {x["id"]: x for x in profile.get("processes", [])}
        gpu = renderer = "—"
        if previous:
            period = row["wall"] - previous["wall"]
            if period > 0:
                old = {x["id"]: x["cpuTime"] for x in previous.get("profile", {}).get("processes", [])}
                for target in ("GPU", "renderer"):
                    total = sum(x["cpuTime"] - old[x["id"]] for x in processes.values()
                                if x["type"].lower() == target.lower() and x["id"] in old)
                    if target == "GPU":
                        gpu = round(100 * total / period, 1)
                    else:
                        renderer = round(100 * total / period, 1)
        rows.append([seconds(row), round(row.get("wall", 0), 2), row.get("tier", 0),
                     " / ".join(str(stats.get(key, "—")) for key in ("enemies", "shots", "hostile", "particles", "pickups", "metrics")),
                     round(memory / 1048576, 2), gpu, renderer, row.get("credits", "—")])
        previous = row
    return rows


def gaps_by_stage(end):
    last_time = end.get("time", 0)
    chunks = [0, 900, 1200, 1500, 1800, 2400, 3600, last_time + .01]
    rows = []
    for start, finish in zip(chunks, chunks[1:]):
        if start > last_time or finish <= start:
            break
        samples = [x["gap"] for x in end.get("gaps", []) if start <= (x.get("time") or 0) < finish]
        rows.append([start, round(min(finish, last_time), 2), len(samples), sum(x > 100 for x in samples),
                     sum(x > 250 for x in samples), round(max(samples), 2) if samples else "—"])
    return rows


def event_rows(end):
    rows = []
    engine_events = end.get("events", [])
    for gap in sorted(end.get("gaps", []), key=lambda r: -r["gap"])[:12]:
        wall = gap["wall"] * 1000
        offset = end.get("navigationOffset")
        aligned_wall = wall + offset if offset is not None else None
        spans = "—" if aligned_wall is None else sum(start + duration >= aligned_wall - gap["gap"] and start <= aligned_wall
                                                     for start, duration in end.get("tasks", []))
        modes = [e[1] for e in engine_events if abs(e[2] - wall) < 190]
        rows.append([seconds(gap), round(gap["wall"], 2), round(gap["gap"], 1),
                     ", ".join(modes) or "无邻近模式切换", spans])
    return rows


def main():
    text = ["# 第五阶段 · 实时战斗性能", "",
            "浏览器以原生刷新节奏运行。游戏钟只计入运行时实际累计的战斗推进。录制脚本读取 Canvas 与原音频输出，自动选卡和走位。预装压力档单列。", ""]
    for label, policy in RUNS.items():
        source = ROOT / label / "live.json"
        if not source.is_file():
            continue
        run = json.loads(source.read_text())
        end = run.get("end") or (run.get("rows", []) or [{}])[-1]
        text.extend([f"## {label}", "", policy + "。", "",
                     f"浏览器 {run.get('browser','—')}，记录至 {seconds(end)} 游戏秒。脚本状态 {run.get('status','运行中')}。", ""])
        if run.get("end") and "frames" in end:
            text.extend(table(["帧数", "平均 FPS", "p50 ms", "p95 ms", "p99 ms", "最长 ms", ">50 ms", ">100 ms", ">250 ms"],
                              [[milliseconds(end, field) for field in ("frames", "fps", "p50", "p95", "p99", "max", "over50", "over100", "over250")]]))
            text.extend(["", *table(["起始游戏秒", "结束游戏秒", ">50 ms", ">100 ms", ">250 ms", "本段超过50ms的最长帧"], gaps_by_stage(end)), ""])
            text.extend(table(["游戏秒", "实时时刻秒", "帧间隔 ms", "邻近状态切换", "同窗长任务"], event_rows(end)))
            text.extend(["", "长帧和模式切换为时间相关证据。原始日志保留导航时钟上的长任务及录制起点后的帧间隔。", ""])
        text.extend(table(["游戏秒", "墙钟秒", "威胁", "敌人 / 友弹 / 敌弹 / 粒子 / 掉落 / 事件", "JS 堆 MiB",
                           "GPU 核占用近似 %", "渲染进程核占用近似 %", "未结算零件"], sample_summary(run)))
        if saved := run.get("longSave"):
            text.extend(["", f"暂停并保存 {saved['pauseMs']} ms，刷新及继续 {saved['resumeMs']} ms。恢复时 {saved['time']:.2f} 秒，存档 {saved['bytes']} 字节，同一对局 ID。"])
        if label=="voice-burst" and (sound:=end.get("sound",{})).get("limits"):
            text.extend(["", f"峰值 SFX {sound['maxSfx']}/{sound['limits']['sfx']}，峰值总声部 {sound['maxTotalVoices']}/{sound['limits']['voices']}。限额触发 {sound['voiceDrops']} 次。人工听感另行验收。"])
        text.extend(["", f"[原始浏览器数据]({label}.json)", ""])
    text.extend(["## 宿主与真机范围", "", "真实低配置设备与手机待实测。宿主特征与所有浏览器运行状态按原始资料归档。",
                 "长局宿主为 Apple M2 Pro、10 逻辑核、16 GiB、macOS 27.2.1。空闲对照排除本轮的批量模型及其它实跑浏览器，系统后台仍照常运行。",
                 "历史 1516.6 ms 宿主并行长帧与历史低配置约 300 ms 长帧保留在第四阶段。实跑的 r2 普通局在游戏时间 1.38 秒、录制墙钟 3.26 秒出现 3216.5 ms 帧间隔。该截点周围未观察到选卡、阶段切换或存档恢复，现有时钟无法定位单一原因。",
                 "最终 r3 普通实跑最长帧 216.6 ms。空闲对照、合成 CPU 节流调试及两次冷启动的最长帧均为约 33.4 ms。复测未出现同类秒级长帧。"])
    OUT.write_text("\n".join(text) + "\n")


if __name__ == "__main__":
    main()
