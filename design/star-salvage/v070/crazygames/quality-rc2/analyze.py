"""Summarize exact engine telemetry and archive complete registered RC2 cohorts."""
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median
import gzip
import json
import sys

HERE=Path(__file__).resolve().parent
COHORTS={'screen':288,'precise':144,'kits':48,'nonblade':9,'growth':48,'holdout':240}
ROUTES={'thunderhive':'雷暴蜂群','blastwheel':'爆裂刃环','eventhorizon':'星环奇点','ionbastion':'星舰壁垒'}
STAGES=(900,1200,1800,2400,3600)
SOURCE={'collision':'接触','ordinaryProjectile':'普通弹','elite':'精英','boss':'Boss','mine':'地雷','otherHazard':'危险区域'}


def rows(path):
    if not path.is_file():
        return []
    with path.open() as stream:
        return [json.loads(line) for line in stream if line.endswith('\n')]


def read(path):
    return json.loads(path.read_text())


def med(values):
    return round(median(values),2) if values else '—'


def reached(row,t):
    return row['end'] > t+1e-6 or row['end'] >= t-1e-6 and row['hp']>0


def make_groups(items,fn):
    grouped=defaultdict(list)
    for row in items:
        grouped[fn(row)].append(row)
    return grouped


def table(header,data):
    return ['| '+' | '.join(header)+' |','| '+' | '.join('---' for _ in header)+' |',
            *['| '+' | '.join(str(x) for x in row)+' |' for row in data]]


def arm(row):
    return '+'.join(row['arms']) or 'RC1'


def deaths(row):
    return next((event for event in reversed(row['damageAudit']['events']) if event.get('fatal')),None)


def configs(data):
    for (pilot,rule,route),records in sorted(make_groups(data,lambda r:(r['pilot'],arm(r),r['route'])).items()):
        sources=Counter((death or {}).get('source','未发生致死' if r['censored'] else '未记录')
                        for r in records if (death:=deaths(r)) or not r['censored'])
        yield [pilot,rule,ROUTES[route],len(records),
               *(sum(reached(r,t) for r in records) if any(r['cap']>=t for r in records) else '—' for t in STAGES),
               med([r['end'] for r in records]),sum(r['censored'] for r in records),
               ' / '.join(f'{SOURCE.get(s,s)} {n}' for s,n in sources.most_common()) or '—']


def delta_metrics(row,start,finish):
    positions=[m for m in row['timeline'] if start<=m[0]<=finish]
    if len(positions)<2:
        return None
    first,last=positions[0],positions[-1]
    span=last[0]-first[0]
    per_minute=lambda index: 60*(last[index]-first[index])/span
    events=[e for e in row['damageAudit']['events'] if first[0]<=e['time']<=last[0]]
    hit=sum(e['lost'] for e in events if e['kind']=='hit')*60/span
    heal=(sum(e['amount'] for e in events if e['kind']=='heal' and e['source']=='card')*60/span)+per_minute(6)
    contact=sum(m['episodes'] for minute,m in row['contacts'].items() if start<=int(minute)*60<finish)
    immune=sum(m['immuneAttempts'] for minute,m in row['contacts'].items() if start<=int(minute)*60<finish)
    return [hit,heal,per_minute(4),contact,immune,med([x[10] for x in positions]),
            med([x[11] for x in positions]),med([x[12] for x in positions]),100*last[1]/last[2]]


def stage_lines(items):
    for (pilot,rule,route),records in sorted(make_groups(items,lambda r:(r['pilot'],arm(r),r['route'])).items()):
        for start,finish in zip((0,*STAGES),STAGES):
            if not any(r['cap']>=finish for r in records):
                continue
            eligible=[r for r in records if r['end']>start+15]
            samples=[m for r in eligible if (m:=delta_metrics(r,start,finish)) is not None]
            if not samples:
                continue
            yield [pilot,rule,ROUTES[route],f'{start//60}–{finish//60}',len(samples),
                   *[med([row[i] for row in samples]) for i in range(len(samples[0]))]]


def comparison(screen,precise,min_time=1350):
    lookup={(row['seed'],row['route'],row['pilot']):row for row in screen if not row['arms']}
    source=screen+precise
    for (pilot,rule,route),entries in sorted(make_groups([r for r in source if r['arms']],
                                                        lambda r:(r['pilot'],arm(r),r['route'])).items()):
        paired=[(lookup[(r['seed'],route,pilot)],r) for r in entries if (r['seed'],route,pilot) in lookup]
        exposed=[(a,b) for a,b in paired if reached(a,min_time) and reached(b,min_time)]
        ordinary=[a for a,b in exposed]
        revised=[b for a,b in exposed]
        stages=(1800,2400)
        changes=[b['end']-a['end'] for a,b in exposed]
        rates=lambda items,i: med([m[i] for r in items if (m:=delta_metrics(r,min_time,r['end'])) is not None])
        yield [pilot,rule,ROUTES[route],len(paired),len(exposed),med(changes),
               *[f"{sum(reached(r,t) for r in ordinary)}→{sum(reached(r,t) for r in revised)}" for t in stages],
               f'{rates(ordinary,0)}→{rates(revised,0)}',f'{rates(ordinary,3)}→{rates(revised,3)}',
               f'{rates(ordinary,6)}→{rates(revised,6)}']


def opportunity(items):
    for (grow,priority,route),data in sorted(make_groups(items,lambda r:(r['growth'],r['growthAware'],r['route'])).items()):
        levels=sum(bool(row['endless']['upgrades']) for row in data)
        multis=sum(len(row['finalBuild']['fused'])>1 for row in data)
        offers=sum(any(o[1]=='r5Growth' for o in entry['opts']) for row in data for entry in row['offers'])
        compete=sum(any(o[1]=='r5Growth' for o in e['opts']) and any(o[1] in ('evo','fusion') or o[0] in ('shield','armor','repair','repairpod') for o in e['opts'])
                    for row in data for e in row['offers'])
        defenses=sum(e['picked'] in ('shield','armor','repair','repairpod') for row in data for e in row['offers'])
        yield [grow,'强化优先' if priority else '动态',ROUTES[route],len(data),levels,offers,compete,multis,defenses,
               med([row['end'] for row in data])]


def defense_kit(row):
    kit=row['finalBuild']
    shield='壁垒' if 'ionbastion' in kit['fused'] else kit['active'].get('shield',0)
    return f"{kit['active'].get('repairpod',0)} / {shield} / {kit['passive'].get('armor',0)}"


def opening(row):
    return row['milestones'].get('900'),row['builds'].get('900'),[d for d in row['decisions'] if d['time']<900]


def publish(file,manifest,name,data):
    entries=read(manifest)
    fields={key for job in entries['jobs'] for key in job}
    identity=lambda r: json.dumps({k:r[k] for k in fields if k in r},sort_keys=True)
    actual={identity(row):row for row in data}
    expected={identity(row) for row in entries['jobs']}
    assert len(actual)==len(data)==len(expected) and actual.keys()==expected
    (HERE/'evidence'/f'{name}.manifest.json').write_bytes(manifest.read_bytes())
    with file.open('wb') as handle:
        with gzip.GzipFile(fileobj=handle,filename='',mode='wb',mtime=0,compresslevel=4) as stream:
            for job in entries['jobs']:
                stream.write((json.dumps(actual[identity(job)],separators=(',',':'))+'\n').encode())


def main(root):
    runs={name:rows(root/(name+'.ndjson')) for name in COHORTS}
    screen=runs['screen']
    lookup={(r['seed'],r['route']):r for r in screen if r['pilot']=='V0' and not r['arms']}
    exact=0
    total=0
    for row in screen+runs['precise']:
        base=lookup.get((row['seed'],row['route']))
        if base is None or row is base:
            continue
        exact+=opening(row)==opening(base)
        total+=1
    final=runs['holdout']
    baseline={(r['seed'],r['route'],r['pilot']):r for r in final if not r['arms']}
    matched=[(r,baseline[(r['seed'],r['route'],r['pilot'])]) for r in final
             if r['arms'] and (r['seed'],r['route'],r['pilot']) in baseline]
    confirm=sum(opening(a)==opening(b) for a,b in matched)
    lines=['# RC2 后期专项实证','',
           f'标准模式完全同条件对照 {exact}/{total}，比较 900 秒状态、武装和完整选卡。记录从原始固定 RC1/EG2 运行时推进。','',
           'V0 为原有预测；V1 约 0.45 秒实际决策节奏，按真实追击倍率、冲锋、预警、减速与恢复预测；V2 在相同更新时钟下约 0.90 秒决策，缩短预测并量化位置。它们是自动测试控制器。','',
           '数值显示真实轨迹中途仍可因新生成敌人、开火、预警结束、其它武器命中而改变。V1 的相邻帧对照另外验证普通运动与当前已激活状态。','']
    header=['控制器','规则','目标路线','局数','15分钟','20分钟','30分钟','40分钟','60分钟','存活中位秒','右截尾','致死来源']
    for name,group in [('已知配对筛选',screen),('V1 下后段单变量',runs['precise']),('新种子独立验证',runs['holdout'])]:
        lines.extend(['## '+name,'',*table(header,configs(group)),''])
    lines.extend([f'独立验证标准段完全一致 {confirm}/{len(matched)} 组。', '',
        *table(['飞行','试验','路线','配对','双臂活到22:30','结束秒差中位','到30分','到40分','实际扣血/分','接触次数','预测走廊'],
               comparison(final,[])), ''])
    lines.extend(['## 后段试验同种子配对','',
                  *table(['飞行','试验','路线','配对','双臂活到22:30','结束秒差中位','到30分','到40分','实际扣血/分','接触次数','预测走廊'],
                         comparison(screen,runs['precise'])),''])
    lines.extend(['## 防具及实际单双融合控制','',
        *table(['路线','实际预装','目标防具阶','实配修理/盾/装甲','固定强化总级','样本','到30分','到40分','结束中位秒'],
            [[ROUTES[k[0]],' + '.join(ROUTES[id] for id in k[1]),k[2],k[3],k[4],len(items),
              sum(reached(r,1800) for r in items),sum(reached(r,2400) for r in items),med([r['end'] for r in items])]
             for k,items in sorted(make_groups(runs['kits']+runs['nonblade'],lambda r:
                 (r['route'],tuple(r['kit']),r['defense'],defense_kit(r),sum(r['upgrades'].values()))).items())]),'',
        '预装采用合法装备或进化配方，锁定后段武装与指定强化。壁垒使用固有盾，合成留下的实际装甲如表所示。双融合另有不含刃环的同种子三组对照。对照使用普通船体，独立普通新档另报。','',
        '## 自愿强化及装备竞争','',
        *table(['规则','选卡','路线','局数','取得强化的局','强化出现','与进化/融合/防御同屏','最终多融合局','防御实际选取','存活中位秒'],
               opportunity([r for r in screen if r['pilot']=='V2' and not r['arms']]+runs['growth'])),''])
    lines.extend(['## 独立验证阶段实伤、修复与空间','',
        *table(['飞行','规则','路线','分钟段','可量测局','实际扣血/分','实际修复/分','输出/分','接触事件','免伤期间碰撞帧','重叠对','预测可走方向/8','最快追击/航速','段末船体%'],
               stage_lines(runs['holdout'])),'',
        '每段扣血只统计实际损失，修复区分连续回船体、拾取和补给。接触事件按同一敌机间隔超过 120 ms 去重，免伤碰撞帧单列。重叠与走廊为固定节奏样本，8 个方向沿 0.2 / 0.45 秒预测外推，衡量空间而不假定后续出生。达到模型上限且船体为正记右截尾。',''])
    (HERE/'evidence/report.md').write_text('\n'.join(lines))
    for name,items in runs.items():
        if len(items)==COHORTS[name] and '--archive' in sys.argv:
            publish(HERE/'evidence'/f'{name}.ndjson.gz',root/f'{name}.manifest.json',name,items)
    print({name:len(items) for name,items in runs.items()})


if __name__=='__main__':
    main(Path(sys.argv[1]))
