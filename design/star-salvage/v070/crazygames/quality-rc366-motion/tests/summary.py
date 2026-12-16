from pathlib import Path
import json
def read(folder,k):
 r=json.loads(next(Path(folder).glob(k+'-*.json')).read_text())
 print(k,r['errors'],len(r['trials']))
 assert not r['errors'] and len(r['trials'])==46
 return r['trials']
old=read('baseline','old')
report={}
for k,f in [('cg','audit'),('sdk','audit'),('cn','tap'),('en','narrow')]:
 d=read(f,k)
 for t,v in d.items():
  s=v['state']
  assert sum(s['damage'].values())>0 or s['blocks'] or s['repaired'],t
  if f=='audit':
   assert v['stateHash']==old[t]['stateHash'] and v['eventHash']==old[t]['eventHash'],(k,t)
 changed=[t for t,v in d.items() if v['renderHash']!=old[t]['renderHash']] if f=='audit' else None
 print(k,changed)
 screens={}
 for size in ['shots','small']:
  u=json.loads(Path(k+'-'+size+'/log.json').read_text())
  assert not u['errors'] and all(not x.get('overflowX') and not x.get('error') for x in u['log'])
  screens[size]=[x['name'] for x in u['log']]
 report[k]=dict(screens=screens,comparedToRC365=changed,trials={t:[v['stateHash'],v['eventHash']] for t,v in d.items()})
Path('matrix.json').write_text(json.dumps(report,indent=2)+'\n')
