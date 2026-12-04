"""Record actual browser stage evidence and bound long-frame interpretation."""
from pathlib import Path
import json
import sys

HERE=Path(__file__).resolve().parent
RUNS={
    't1-ordinary-long':'RC2 普通刃环并行录屏',
    't1-wall-late':'RC2 普通壁垒并行录屏',
    'quiet-rc1':'RC1 预装隔离窗口',
    'quiet-t1':'RC2 预装隔离窗口',
    'throttle-t1':'RC2 同预装 4 倍渲染节流',
}


def table(head,rows):
    return ['| '+' | '.join(head)+' |','| '+' | '.join('---' for _ in head)+' |',
            *['| '+' | '.join(str(x) for x in row)+' |' for row in rows]]


def main(root):
    rows=[]
    gaps=[]
    results=[]
    for name,scope in RUNS.items():
        path=root/name/'live.json'
        data=json.loads(path.read_text())
        end=data['end']
        (HERE/'evidence'/f'{name}.json').write_bytes(path.read_bytes())
        values=[round(end[k],2) for k in ('p95','p99','max','over50','over100','over250')]
        rows.append([scope,round(end['time'],2),*values,f'[事件与原始数据]({name}.json)'])
        for item in end['gaps']:
            if item['gap']<=250:
                continue
            wall=item['wall']*1000+end['navigationOffset']
            tasks=[round(length,1) for begin,length in end['tasks']
                   if begin<=wall and begin+length>=wall-item['gap']]
            gaps.append([scope,round(item['time'],2),round(item['wall'],2),round(item['gap'],1),
                         ', '.join(mode[1] for mode in item['near']) or '无',
                         ', '.join(map(str,tasks)) or '无'])
        if not data['prepared']:
            voyage=data['after']['result']['voyage']
            assert data['after']['profile']['credits']==end['credits']
            results.append([scope,f"{end['time']:.2f}",end['kills'],end['credits'],
                            '主动返航' if voyage['endless']['reason']=='returned' else '自然失守',
                            voyage['conditions']['rule']])
    lines=['# RC2 后段实际入口及帧间隔', '',
           '普通实跑从空档启动，真实刷新率、同局原声、脚本输入。两场普通录像有本轮并行浏览器和模型活动。隔离样本为同种子、预装三融合、相同大小视口的 1500–1560 秒窗口，保留系统后台。4 倍渲染节流是模拟。','',
           *table(['实机','实际游戏秒','击杀','一次结算零件','终局','无尽组'],results),'',
           *table(['样本','采样截止游戏秒','p95 ms','p99 ms','最长 ms','>50','>100','>250','证据'],rows),'',
           *table(['样本','游戏秒','录制墙钟秒','帧 ms','附近模式切换','同窗 LongTask ms'],gaps),'',
           '两条普通实跑的 >250 ms 事件落在标准阶段的 820–851 秒，T1 尚未启用。模式切换和长任务按浏览器时间轴对齐。数据未定位共同原因。','',
           '[完整刃环返航录像](../review/media/t1-ordinary-long.mp4) · [壁垒失守前最后一分钟](../review/media/t1-wall-late.mp4)']
    (HERE/'evidence/native-late.md').write_text('\n'.join(lines)+'\n')


if __name__=='__main__':
    main(Path(sys.argv[1]))
