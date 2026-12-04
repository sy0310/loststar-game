"""Summarize native RAF evidence and align browser LongTask windows to frame gaps."""

from pathlib import Path
import json
import sys

HERE = Path(__file__).resolve().parent
CASES = {
    'ordinary-blastwheel': '普通新档，Chrome 自动走位和选卡，有声录屏',
    'ordinary-loss': '普通新档，Chrome 保留实际终局，无尽强化由普通动态策略选择',
    'rc-prepared-60': '1920×1080 完整预装压力档，三种融合和超额船体，有声，全新局时钟',
    'isolated-fps': '1920×1080 预装 E3 25–26 分钟，暂停本轮其它测项，保留系统后台',
    'isolated-host-load': '1920×1080 同种子与载荷，另起四个独立 CPU 工作进程',
    'isolated-throttled': '1920×1080 同种子与载荷，Chrome 渲染线程 4 倍节流',
    'cold-no-video': '原声音量启用的 75 秒普通冷启动，关闭录屏',
    'cold-video': '同种子和普通冷启动，启动 Canvas 与原声同步录制',
}


def table(headers, rows):
    return ['| ' + ' | '.join(headers) + ' |', '| ' + ' | '.join('---' for _ in headers) + ' |',
            *['| ' + ' | '.join(str(x) for x in row) + ' |' for row in rows]]


def stat(obj, key):
    return round(obj[key],2) if obj.get(key) is not None else '—'


def near_tasks(end, gap):
    clock = gap['wall'] * 1000 + end['navigationOffset']
    return [round(duration,1) for start,duration in end['tasks'] if start <= clock and
            start+duration >= clock-gap['gap']]


def aligned(end):
    gaps = sorted(end.get('gaps',[]),key=lambda item: item['gap'],reverse=True)
    chosen = [gap for index,gap in enumerate(gaps) if index < 10 or gap['gap'] > 250]
    return [[stat(gap,'time'),stat(gap,'wall'),stat(gap,'gap'),', '.join(t[1] for t in gap['near']) or '—',
             ', '.join(map(str,near_tasks(end,gap))) or '—'] for gap in chosen]


def segment_counts(end, began):
    markers = sorted({began,900,1200,1500,1560,1800,2400,3000,3600,end['time']+.01})
    lines = []
    for start,finish in zip(markers, markers[1:]):
        if start < began or start > end['time']:
            continue
        values = [g['gap'] for g in end['gaps'] if g.get('time') is not None and start <= g['time'] < finish]
        lines.append([start,round(min(finish,end['time']),2),len(values),sum(x>100 for x in values),
                      sum(x>250 for x in values),round(max(values),2) if values else '—'])
    return lines


def core(root):
    log = ['# RC1 实机性能与长帧', '',
           '本报告使用实际 Chrome 帧间隔与音频。阈值按严格大于计数。运行时只统计战斗状态，录屏、打开选卡及保存会影响墙钟。预装使用三种合法融合及 50,000 船体压力余量，普通档从零开始。', '',
           '主机为 Apple M2 Pro、10 逻辑核、16 GiB、macOS 27.2.1。浏览器节流是渲染压力模拟。独立低配实体设备和实体手机待取得。', '']
    for name,label in CASES.items():
        input_path = root / name / 'live.json'
        if not input_path.is_file():
            continue
        run = json.loads(input_path.read_text())
        log.extend([f'## {name}', '', label+'。', ''])
        if not (end:=run.get('end')):
            log.extend(['实跑正在记录或由脚本报错，暂未产生完整样本。',''])
            continue
        log.extend([f"采样至 {end['time']:.2f} 游戏秒，记录段墙钟 {end['wall']:.2f} 秒。", '',
                    *table(['采样帧','FPS','p50 ms','p95 ms','p99 ms','最长 ms','>50ms','>100ms','>250ms'],
                           [[stat(end,key) for key in ('frames','fps','p50','p95','p99','max','over50','over100','over250')]]), '',
                    *table(['段起点','段终点','>50ms','>100ms','>250ms','该段最大帧间隔 ms'],
                           segment_counts(end,run.get('preparedFrom',0))), ''])
        if end.get('gaps'):
            log.extend(table(['游戏秒','墙钟秒','帧间隔 ms','相邻界面状态','同窗 LongTask ms'],aligned(end)))
            log.append('')
        batches = []
        for point in run['rows']:
            profile = point.get('profile',{})
            heap = profile.get('timers',{}).get('JSHeapUsedSize')
            if heap is None:
                continue
            batches.append([stat(point,'time'),round(heap/1048576,2),
                            ' / '.join(str(point['entities'][x]) for x in ('enemies','shots','hostile','pickups','particles')),
                            ' / '.join(f'{value:.2f}' for value in profile['host']['load'])])
        log.extend([*table(['游戏秒','JS堆 MiB','敌人 / 友弹 / 敌弹 / 拾取 / 粒子','宿主 1/5/15 分钟负载'],batches), ''])
        if lf:=run.get('longSave'):
            log.extend([f"同一局刷新恢复到 {lf['time']:.2f} 秒，暂停保存 {lf['pauseMs']} ms，刷新继续 {lf['resumeMs']} ms，存档 {lf['bytes']} 字节。",''])
        damages = {weapon:round(end.get('damage',{}).get(weapon,0),1) for weapon in end['fused']}
        if any(damages.values()):
            values=' / '.join(f'{weapon} {amount:,.1f}' for weapon,amount in damages.items())
            log.extend([f'同期装载的融合攻击日志 {values}。', ''])
        log.extend([f'[原始性能及事件数据]({name}.json)', ''])
    log.extend(['## 历史长帧', '',
                '当前记录的相邻模式及 LongTask 用于时间对齐。没有浏览器栈和可重复条件时，原因留作未定位。[633.4 ms 历史取证限制](../../quality-round3/evidence/performance.md) · [3216.5 ms 历史实机](../../quality-round5/evidence/performance.md)'])
    (HERE/'evidence/performance.md').write_text('\n'.join(log)+'\n')


if __name__ == '__main__':
    core(Path(sys.argv[1]))
