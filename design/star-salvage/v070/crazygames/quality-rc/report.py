"""Build the RC report from engine output. The old evidence stays immutable."""

from collections import Counter, defaultdict
from hashlib import sha256
from math import ceil
from pathlib import Path
from statistics import median
import gzip
import json
import sys

HERE = Path(__file__).resolve().parent
OLD = HERE.parent / 'quality-round5/evidence/g4-endless.ndjson.gz'
STAGES = (900, 1200, 1800, 2400, 3600)
MATRICES = {'paired': 480, 'forensic': 35, 'limits': 8, 'holdout': 120, 'standard': 24, 'mechanisms': 28,
            'contact': 64, 'economy': 16, 'choice-policy': 64}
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
        typical = med(amounts)
        result.append([stage, len(amounts), typical, sum(amount >= 6250 for amount in amounts),
                       sum(amount >= 42700 for amount in amounts),
                       ceil(6250/typical) if typical else None, ceil(42700/typical) if typical else None])
    return result


def growth_summary(items):
    offers = [o for row in items for o in row['offers']]
    drafted = [o for o in offers if o['offered']]
    picks = [o for o in drafted if o['chosen'] in o['offered']]
    times, changes = [], []
    later = 0
    for row in items:
        first = next((o['time'] for o in row['offers'] if o['chosen'] in o['offered']), None)
        if first is not None:
            times.append(first)
            later += reached(row, first+60)
            pre = [per_minute(row['timeline'], first-60, first, index) for index in (5, 6, 7)]
            post = [per_minute(row['timeline'], first, first+60, index) for index in (5, 6, 7)]
            if reached(row, first+60) and None not in pre+post:
                changes.append((pre, post))
    around = [[med([pair[side][i] for pair in changes]) for i in range(3)] for side in range(2)]
    legal = sum(bool(o['legal']) for o in offers)
    return [sum(bool(level(row)) for row in items), len(offers), legal, len(drafted),
            round(100*len(drafted)/legal,1) if legal else None, len(picks),
            round(100*len(picks)/len(drafted),1) if drafted else None, med(times), f'{later}/{len(times)}',
            *(' / '.join('—' if value is None else str(value) for value in group) for group in around),
            sum(o['advanced'] for o in offers), sum(o['near'] and bool(o['offered']) for o in offers)]


def pair_results(items, reference):
    result = []
    lookup = {(r['route'], r['seed']): r for r in items if r['growth'] == reference}
    for (rule, route), entries in sorted(groups(items, lambda r: (r['growth'], r['route'])).items()):
        if rule == reference:
            continue
        pairs = [(row, lookup[(route,row['seed'])]) for row in entries if (route,row['seed']) in lookup]
        improvements = [row['end']-old['end'] for row,old in pairs]
        result.append([rule,ROUTES[route],len(pairs),sum(value>10 for value in improvements),
                       sum(abs(value)<=10 for value in improvements),sum(value<-10 for value in improvements),med(improvements),
                       sum(reached(row,2400) and not reached(old,2400) for row,old in pairs),
                       sum(reached(old,2400) and not reached(row,2400) for row,old in pairs)])
    return result


def rate(items, index, start=1800):
    return med([n for row in items if (n:=per_minute(row['timeline'], start, row['end'], index)) is not None])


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


def write_review(matrix, live, exact_standard):
    def asset(label, file, note=None):
        return {'label':label,'path':'../'+file,'note':note} if (HERE/file).is_file() else None

    def links(*entries):
        return [entry for entry in entries if entry]

    rc = [row for row in matrix['holdout'] if row['growth']=='EG2R']
    baseline = [row for row in matrix['holdout'] if row['growth']=='EG2']
    long = [row for row in rc if reached(row,1800)]
    short = [row for row in rc if reached(row,900)]
    base = [
        ('第五阶段无尽复查','120 局'),
        ('30–40 分钟失败逐局重放',f"{len(matrix['forensic'])}/35"),
        ('已知配对实验',f"{len(matrix['paired'])}/480 局"),
        ('独立复验',f"{len(matrix['holdout'])}/120 局"),
        ('标准段完全一致',f'{exact_standard}/12 组'),
    ]
    for title,samples in [('独立 RC 强化取得',rc),('独立 EG2 强化取得',baseline)]:
        if samples:
            base.append((title,f'{sum(bool(level(r)) for r in samples)}/{len(samples)} 局'))
    mature = []
    for name,label,filename in [
        ('ordinary-blastwheel','普通零改装继续无尽','ordinary-full.mp4'),
        ('ordinary-loss','普通零改装失守证据','ordinary-loss.mp4'),
        ('rc-prepared-60','1920×1080 视口预装长测，画布原声录制','prepared-full.mp4'),
    ]:
        end = live.get(name,{}).get('end')
        if end:
            info = f"{end['time']/60:.2f} 分钟，累计 {end['credits']} 零件"
            mature.extend(links(asset(label,f'media/{filename}',info) or asset(label,f'evidence/{name}.json',info)))
    data = {
        'metrics':[{'label':label,'value':value} for label,value in base],
        'live':links(asset('普通新档突破封锁前后页面与原声','media/ordinary-gate.mp4'),
                     asset('八种进化实战合辑','media/evolutions.mp4'),*mature,
                     asset('压力局第 60 分钟实战片段','media/prepared-minute60.mp4'),
                     asset('刷新后同一局截图','media/prepared-full-restored-3600.png')),
        'performance':links(asset('性能、长帧与负载分组','evidence/performance.md'),
                           asset('六把预约武器、图鉴与旧档','evidence/starter-regression.json')),
        'release':links(asset('横版封面','release/cover-landscape.png'),asset('竖版封面','release/cover-portrait.png'),
                        asset('方版封面','release/cover-square.png'),asset('横版预览','release/preview-landscape.mp4'),
                        asset('竖版预览','release/preview-portrait.mp4')),
        'economy':f"独立 RC 存活样本，15 分钟累计零件中位 {outflow(short)[0][2]}，30 分钟累计零件中位 {outflow(long)[2][2]}。"
                  if short and long else '基础永久强化累计需 6,250 零件。无尽成长与累计零件按实际达到时点统计。',
    }
    (HERE/'review/results.js').write_text('window.RCReview = '+json.dumps(data,ensure_ascii=False,indent=2)+';\n')


def main(root):
    old = rows(OLD)
    assert len(old) == 120
    matrix = {name: rows(root/(name+'.ndjson')) for name in MATRICES}
    frozen = {(r['seed'], r['route']): r for r in old}
    proof = HERE / 'evidence'
    proof.mkdir(exist_ok=True)
    live = {}
    for name in ('rc-prepared-60','ordinary-blastwheel','ordinary-loss','thunderhive','blastwheel','eventhorizon','ionbastion',
                 'isolated-fps','isolated-host-load','isolated-throttled','cold-no-video','cold-video'):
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
        final_blocks=[]
        equality=0
        for row in items:
            reference=frozen[(row['seed'],row['route'])]
            equality += all(row[key]==reference[key] for key in ('end','kills','hp','finalBuild'))
            events=row['damageAudit']['events']
            fatal.update(SOURCES.get(e.get('source'),'未知') for e in events if e.get('fatal'))
            final_blocks.append(sum(e['kind']=='block' and e['time']>=row['end']-30 for e in events))
            for event in events:
                if event['kind']=='hit' and event['time']>=1800:
                    lost[SOURCES.get(event.get('source'),'未知')]+=event['lost']
        death_rows.append([ROUTES[route],len(items),equality,' / '.join(f'{k} {v}' for k,v in fatal.most_common()),
            ' / '.join(f'{k} {v:.0f}' for k,v in lost.most_common()),
            *[rate(items,index) for index in (5,6,7)], med(final_blocks),
            med([active(row,'repairpod') for row in items]),med([kit(row)['passive'].get('armor',0) for row in items]),
            med([level(row) for row in items])])
    out.extend(table(['路线','重放','完全一致','致命来源','30分钟后实际扣航体','输出/分','受伤/分','修复/分','末30秒盾挡中位',
                      '修理舱中位','装甲中位','强化中位'], death_rows))
    out.extend(['', '### 刃环击退、额外融合与强化拆分', '',
                '从 15 分钟开始使用合法预装构筑，对照臂共享同种子、飞行控制和基础修理/装甲设置。壁垒使用自身的盾。双融合增加的武装及护盾仍会改变对照段，单独关闭刃环击退的两臂可观察该机制。', '',
                *table(['初始融合','刃环击退','规则','样本','中位秒','到40分','输出/分','受伤/分','修复/分','击退中位','拦截中位','减速累计秒'],
                       [[key[0], '关' if key[1] else '开',key[2],len(items),med([row['end'] for row in items]),
                         sum(reached(row,2400) for row in items),*[rate(items,i,1200) for i in (5,6,7)],
                         *[med([row['effects'][item] for row in items]) for item in ('blade','hive','well')]]
                        for key,items in sorted(groups(matrix['mechanisms'],
                            lambda r: (' + '.join(ROUTES[x] for x in r['preset']),r.get('noPush',False),r['growth'])).items())])])
    out.extend(['', '## 强化可达性和配对对照',''])
    for cohort in ('paired','holdout'):
        out.extend([f'### {cohort}', '', *table(['规则','路线',*common,'取得强化的局','普通升级','合法候选可用','实际出现','出现/合法 %','实际选取','选取/出现 %',
                                          '首次取得中位秒','取得后存活60秒','前1分钟输出/受伤/修复','后1分钟输出/受伤/修复',
                                          '出现进化或融合','已持近成型配方且出现强化'],
            [[key[0], ROUTES[key[1]], *stats(rs), *growth_summary(rs)]
             for key,rs in sorted(groups(matrix[cohort],lambda r:(r['growth'],r['route'])).items())]), '',
            *table(['规则 vs EG2','路线','配对数','+10秒以上','±10秒内','−10秒以上','结束时间差中位秒','新增到40分','少到40分'],
                   pair_results(matrix[cohort],'EG2')), ''])
    lookup = {(r['seed'],r['route']):r for r in matrix['paired'] if r['growth']=='EG2R'}
    trials = []
    for route, items in sorted(groups(matrix['contact'],lambda r:r['route']).items()):
        samples = [(r,lookup[(r['seed'],route)]) for r in items if (r['seed'],route) in lookup]
        left,right = [[pair[side] for pair in samples] for side in (0,1)]
        trials.append([ROUTES[route],items[0]['contactPatch'],len(samples),
                       med([a['end']-b['end'] for a,b in samples]),
                       sum(reached(r,2400) for r in right),sum(reached(r,2400) for r in left),
                       rate(right,6,1500),rate(left,6,1500),
                       sum(a['end']>b['end']+10 for a,b in samples),sum(a['end']<b['end']-10 for a,b in samples)])
    out.extend(['### 30–40 分钟接触控制筛选', '',
                '对照为同种子 EG2R。三项分别只针对一条路线，从 25 分钟开始且仅单融合时有效。蜂群延长非精英近身拦截的停顿。奇点内高速冲锋受引力拖慢。壁垒延长原有盾破反制对非 Boss 的停顿。刃环臂使用原规则作一致性对照。', '',
                *table(['路线','试验','配对','结束差中位秒','EG2R 到40分','试验到40分','EG2R 受伤/分','试验受伤/分','增加10秒以上','少10秒以上'],
                       trials), ''])
    choices = []
    for route, items in sorted(groups(matrix['choice-policy'],lambda r:r['route']).items()):
        samples = [(r,lookup[(r['seed'],route)]) for r in items if (r['seed'],route) in lookup]
        left,right = [[pair[side] for pair in samples] for side in (0,1)]
        choices.append([ROUTES[route],len(samples),med([a['end']-b['end'] for a,b in samples]),
                        sum(reached(r,2400) for r in right),sum(reached(r,2400) for r in left),
                        sum(bool(level(r)) for r in right),sum(bool(level(r)) for r in left)])
    out.extend(['### 自愿选择策略敏感度', '',
                '仅关闭自动优先选择强化的行为，玩家规则、合法牌池与飞行策略相同。对照可识别结果对选取偏好的敏感度。', '',
                *table(['路线','配对','结束差中位秒','优选强化到40分','动态选卡到40分','优选取得强化的局','动态取得强化的局'],choices), ''])
    out.extend(['成长前后的一分钟为配对观察窗口，样本需活满后 60 秒。敌潮阶段、其它升级也会影响表现。到达 40 分钟上限的两臂记录为截尾结束时间差。近成型列只看已持武装与配件，普通池当次是否能出配件受装备槽及合法性限制。选取比例反映模型策略，需用真实试玩校准。', '',
                '## 长局检查与零件','',*table(['规则','种子','预装','压力船体','挂机','测试上限','实际结束','右截尾','末尾强化','零件','最后威胁'],
                    [[r['growth'],r['seed'],len(r['preset']),r['stress'],r['stationary'],r['cap'],round(r['end'],1),r['censored'],level(r),r['credits'],r['endless']['tier']]
                      for r in matrix['limits']]), '',
                *table(['规则','60分钟后观测到的压力状态','最大在场敌人','友军弹','敌弹','拾取物','粒子','事件日志','免伤占比'],
                    [[r['growth'],len({p[19] for p in timeline}),*[max(p[i] for p in timeline) for i in (4,13,14,15,16,17)],
                      round(100*sum(p[18]>1e-6 for p in timeline)/len(timeline),1)]
                     for r in matrix['limits'] if (timeline:=[p for p in r['timeline'] if p[0]>=3600]) and r['stress']]), ''])
    lookup = {(r['seed'],r['route']):r for r in matrix['standard'] if r['growth']=='EG2'}
    standard = [(r,lookup[(r['seed'],r['route'])]) for r in matrix['standard']
                if r['growth']=='EG2R' and (r['seed'],r['route']) in lookup]
    identical = sum(all(r[k]==old[k] for k in ('end','hp','kills','finalBuild','decisions')) for r,old in standard)
    out.extend(['## 标准模式回归','',
                f'配对 {len(standard)} 组。结束时间、血量、击杀、武装及选卡顺序完全一致 {identical} 组。', ''])
    for label,current in [('第五阶段普通零改装', old),('RC 返修配对', [row for row in matrix['paired'] if row['growth']=='EG2R']),
                          ('RC 独立样本', [row for row in matrix['holdout'] if row['growth']=='EG2R']),
                          ('RC 60 分钟定向经济复验', [row for row in matrix['economy'] if row['growth']=='EG2R']),
                          ('EG2 60 分钟定向经济对照', [row for row in matrix['economy'] if row['growth']=='EG2'])]:
        out.extend([f'### {label}', '', *table(['游戏秒','达到阶段样本','累计零件中位','足够基础强满','足够全部强满',
                                                     '等价局数基础','等价局数全强化'],outflow(current)), ''])
    out.extend(['船体和主炮的全部永久等级共 6,250 零件。工程强化全部等级再需 36,450 零件。等价局数按已达到该时点且安全拿回中位收入计算。60 分钟定向复验选择既有最长存活样本，单独统计。阶段中累计零件未入账，返航或失守的重复结算用浏览器回归。', '',
                '## 实机记录', ''])
    for name, run in live.items():
        last=run.get('end') or (run['rows'] or [{}])[-1]
        out.append(f"- `{name}` · {run.get('status','运行中')} · {last.get('time',0):.2f} 秒 · 击落 {last.get('kills',0)} · 累计零件 {last.get('credits',0)}")
        receipt=run.get('after',{}).get('result') or {}
        voyage=(receipt.get('voyage') or {}).get('endless') or {}
        if name=='ordinary-loss' and voyage.get('reason')=='lost':
            out.append('  - 该次驱动目标为存活 40 分钟，经历标准突破后自然失守。测试日志及失败录像原样归档。')
        if '--archive' in sys.argv and run.get('end'):
            (proof/(name+'.json')).write_bytes((root/name/'live.json').read_bytes())
    (proof/'report.md').write_text('\n'.join(out)+'\n')
    if '--archive' in sys.argv:
        for name, data in matrix.items():
            if len(data)==MATRICES[name]:
                publish(root,proof,name,data)
    write_review(matrix,live,identical)
    print({name:len(data) for name,data in matrix.items()})


if __name__=='__main__':
    main(Path(sys.argv[1]))
