"""Build the RC report from engine output. The old evidence stays immutable."""

from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
from statistics import median
import gzip
import json
import sys

HERE = Path(__file__).resolve().parent
OLD = HERE.parent / 'quality-round5/evidence/g4-endless.ndjson.gz'
STAGES = (900, 1200, 1800, 2400, 3600)
MATRICES = {'paired': 480, 'forensic': 35, 'limits': 8, 'holdout': 120, 'standard': 24}
ROUTES = {'thunderhive': '雷暴蜂群', 'blastwheel': '爆裂刃环', 'eventhorizon': '星环奇点', 'ionbastion': '星舰壁垒'}
SOURCES = {'collision': '接触碰撞', 'ordinaryProjectile': '普通敌弹', 'elite': '精英攻击', 'boss': 'Boss 攻击',
           'mine': '地雷', 'otherHazard': '危险区域'}


def rows(file):
    if not file.is_file():
        return []
    reader = gzip.open if file.suffix == '.gz' else open
    with reader(file, 'rt') as stream:
        return [json.loads(line) for line in stream if line.endswith('\n')]


def med(values):
    return round(median(values), 2) if values else None


def groups(items, classifier):
    result = defaultdict(list)
    for item in items:
        result[classifier(item)].append(item)
    return dict(result)


def reached(row, time):
    return row['end'] >= time - 1e-6 and (row['hp'] > 0 or row['end'] > time + 1e-6)


def stats(items):
    return [len(items), *(sum(reached(row, stage) for row in items) for stage in STAGES),
            med([row['end'] for row in items]), sum(row.get('censored', reached(row, row['cap'])) for row in items)]


def kit(row):
    return row['finalBuild']


def active(row, field):
    return kit(row)['active'].get(field, 0)


def level(row):
    return sum((row.get('endless') or {}).get('upgrades', {}).values())


def formation(row):
    return min(3, len(kit(row)['fused']))


def protection(row):
    shield = '壁垒' if 'ionbastion' in kit(row)['fused'] else str(active(row, 'shield'))
    return f"修理{active(row,'repairpod')} / 盾{shield} / 装甲{kit(row)['passive'].get('armor',0)}"


def table(headers, data):
    return ['| ' + ' | '.join(headers) + ' |', '| ' + ' | '.join('---' for _ in headers) + ' |',
            *['| ' + ' | '.join('—' if entry is None else str(entry) for entry in row) + ' |' for row in data]]


def per_minute(series, start, end, index):
    selected = [x for x in series if start <= x[0] <= end]
    if len(selected) < 2:
        return None
    a, b = selected[0], selected[-1]
    return round(60 * (b[index] - a[index]) / (b[0] - a[0]), 2)


def outflow(rows):
    result = []
    for stage in STAGES:
        amounts = [row['milestones'][str(stage)]['credits'] for row in rows
                   if reached(row, stage) and str(stage) in row['milestones']]
        result.append([stage, len(amounts), med(amounts), sum(amount >= 6250 for amount in amounts),
                       sum(amount >= 42700 for amount in amounts)])
    return result


def growth_summary(items):
    offers = [o for row in items for o in row['offers']]
    drafted = [o for o in offers if o['offered']]
    picks = [o for o in drafted if o['chosen'] in o['offered']]
    times, changes = [], []
    for row in items:
        first = next((o['time'] for o in row['offers'] if o['chosen'] in o['offered']), None)
        if first is not None:
            times.append(first)
            pre = per_minute(row['timeline'], first - 60, first, 5)
            post = per_minute(row['timeline'], first, first + 60, 5)
            if pre is not None and post is not None:
                changes.append((pre, post))
    return [sum(bool(level(row)) for row in items), len(offers), sum(bool(o['legal']) for o in offers),
            len(drafted), len(picks), med(times), med([a for a, b in changes]), med([b for a, b in changes]),
            sum(o['advanced'] for o in offers), sum(o['near'] and bool(o['offered']) for o in offers)]


def publish(root, directory, name, data):
    manifest_file = root / (name+'.manifest.json')
    manifest = json.loads(manifest_file.read_text())
    key = lambda row, fields: json.dumps({k: row[k] for k in fields if k in row}, sort_keys=True)
    fields = {k for job in manifest['jobs'] for k in job}
    planned = {key(job, fields) for job in manifest['jobs']}
    observed = {key(job, fields) for job in data}
    assert len(data) == len(planned) == len(observed) and planned == observed, name
    (directory / manifest_file.name).write_bytes(manifest_file.read_bytes())
    with (directory/(name+'.ndjson.gz')).open('wb') as handle:
        with gzip.GzipFile(filename='', fileobj=handle, mode='wb', mtime=0, compresslevel=4) as stream:
            for row in data:
                stream.write((json.dumps(row, ensure_ascii=False, separators=(',', ':'))+'\n').encode())


def main(root):
    old = rows(OLD)
    assert len(old) == 120
    matrix = {name: rows(root/(name+'.ndjson')) for name in MATRICES}
    frozen = {(r['seed'], r['route']): r for r in old}
    proof = HERE / 'evidence'
    proof.mkdir(exist_ok=True)
    live = {}
    for name in ('rc-prepared-60','ordinary-blastwheel','ordinary-loss','thunderhive','blastwheel','eventhorizon','ionbastion',
                 'isolated-fps','isolated-throttled'):
        file = root/name/'live.json'
        if file.is_file():
            run = json.loads(file.read_text())
            live[name] = run
    out = ['# RC 无尽、成长和经济验证', '',
           f'基线 120 局证据 SHA-256 `{sha256(OLD.read_bytes()).hexdigest()}`。第五阶段原始文件保持原位。', '',
           '## 基线按实际终局构筑复盘', '']
    common = ['样本', '15 分钟', '20 分钟', '30 分钟', '40 分钟', '60 分钟', '存活中位秒', '右截尾']
    for name, classifier in [('实际融合数量，3 表示三件及以上', formation), ('强化总级数', level),
                             ('实际防具级别', protection), ('初始目标路线', lambda r: ROUTES[r['route']]),
                             ('实际包含爆裂刃环 × 实际融合数量', lambda r: (bool(kit(r)['fused'].get('blastwheel')), formation(r)))]:
        out.extend([f'### {name}', '', *table(['分组', *common], [[key,*stats(rs)] for key,rs in sorted(groups(old,classifier).items())]), ''])
    existing = [row for row in old if reached(row,1800) and '1800' in row['builds']]
    alive_at30 = groups(existing, lambda r: (bool(r['builds']['1800']['fused'].get('blastwheel')),len(r['builds']['1800']['fused'])))
    out.extend(['### 固定 30 分钟观察武装', '', *table(['已有刃环与融合数', '30 分钟存活', '之后到 40 分钟', '之后到 60 分钟'],
            [[key,len(rs),sum(reached(r,2400) for r in rs),sum(reached(r,3600) for r in rs)] for key,rs in sorted(alive_at30.items())]), '',
            '终局分类容易偏向活得久、已多拿装备的样本。30 分钟时点可减少这种偏差。现有记录中的刃环击退、蜂群近身拦截和奇点减速来自不同计数器，原始单位分别保留。', '',
            '## 30–40 分钟失守重放', ''])
    death_rows=[]
    for route, items in sorted(groups(matrix['forensic'], lambda r:r['route']).items()):
        fatal=Counter()
        lost=Counter()
        equality=0
        for row in items:
            reference=frozen[(row['seed'],row['route'])]
            equality += all(row[key]==reference[key] for key in ('end','kills','hp','finalBuild'))
            events=row['damageAudit']['events']
            fatal.update(SOURCES.get(e.get('source'),'未知') for e in events if e.get('fatal'))
            for event in events:
                if event['kind']=='hit' and event['time']>=1800:
                    lost[SOURCES.get(event.get('source'),'未知')]+=event['lost']
        death_rows.append([ROUTES[route],len(items),equality,' / '.join(f'{k} {v}' for k,v in fatal.most_common()),
            ' / '.join(f'{k} {v:.0f}' for k,v in lost.most_common()),
            *[med([n for row in items if (n:=per_minute(row['timeline'],1800,row['end'],idx)) is not None]) for idx in (5,6,7)],
            med([active(row,'repairpod') for row in items]),med([level(row) for row in items])])
    out.extend(table(['路线','重放','完全一致','致命来源','30分钟后实际扣航体','输出/分','受伤/分','修复/分','修理舱中位','强化中位'], death_rows))
    out.extend(['', '## 强化可达性和配对对照',''])
    for cohort in ('paired','holdout'):
        out.extend([f'### {cohort}', '', *table(['规则','路线',*common,'取得强化的局','普通升级','合法候选可用','实际出现','实际选取',
                                          '首次取得中位秒','前一分钟输出','后一分钟输出','出现进化或融合','临界配方与强化同屏'],
            [[key[0], ROUTES[key[1]], *stats(rs), *growth_summary(rs)]
             for key,rs in sorted(groups(matrix[cohort],lambda r:(r['growth'],r['route'])).items())]), ''])
    out.extend(['成长前后的一分钟为配对观察窗口，敌潮阶段、其它升级和成功存活也会改变输出。所有原始选项与选择按实际记录。', '',
                '## 长局检查与零件','',*table(['规则','种子','预装','压力船体','挂机','测试上限','实际结束','右截尾','末尾强化','零件','最后威胁'],
                    [[r['growth'],r['seed'],len(r['preset']),r['stress'],r['stationary'],r['cap'],round(r['end'],1),r['censored'],level(r),r['credits'],r['endless']['tier']]
                      for r in matrix['limits']]), ''])
    for label,current in [('第五阶段普通零改装', old),('RC 返修配对', [row for row in matrix['paired'] if row['growth']=='EG2R']),
                          ('RC 独立样本', [row for row in matrix['holdout'] if row['growth']=='EG2R'])]:
        out.extend([f'### {label}', '', *table(['游戏秒','达到阶段样本','累计零件中位','足够基础强满','足够全部强满'],outflow(current)), ''])
    out.extend(['船体和主炮的全部永久等级共 6,250 零件。工程强化全部等级再需 36,450 零件。阶段中累计零件未入账，返航或失守的重复结算用浏览器回归。', '',
                '## 实机记录', ''])
    for name, run in live.items():
        last=run.get('end') or (run['rows'] or [{}])[-1]
        out.append(f"- `{name}` · {run.get('status','运行中')} · {last.get('time',0):.2f} 秒 · 击落 {last.get('kills',0)} · 累计零件 {last.get('credits',0)}")
        if '--archive' in sys.argv:
            (proof/(name+'.json')).write_bytes((root/name/'live.json').read_bytes())
    (proof/'report.md').write_text('\n'.join(out)+'\n')
    if '--archive' in sys.argv:
        for name, data in matrix.items():
            if len(data)==MATRICES[name]:
                publish(root,proof,name,data)
    print({name:len(data) for name,data in matrix.items()})


if __name__=='__main__':
    main(Path(sys.argv[1]))
