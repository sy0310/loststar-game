from pathlib import Path
import json
def get(folder,name):
 d=json.loads(next(Path(folder).glob(name+'-*.json')).read_text())
 assert not d['errors'],d['errors']
 return d['trials']
def compare(a,b):
 assert a.keys()==b.keys()
 for k,x in a.items():
  y=b[k]
  assert x['stateHash']==y['stateHash'] and x['eventHash']==y['eventHash'],k
 print(len(a),'trials same state/events; rendering changed:',[k for k in a if a[k]['renderHash']!=b[k]['renderHash']])
def table(folder,name):
 t=get(folder,name)
 assert len(t)==46
 rows={}
 for k,r in t.items():
  s=r['state']
  assert sum(s['damage'].values())>0 or s['blocks'] or s['repaired'],k
  rows[k]=dict(damage=s['damage'],blocks=s['blocks'],repaired=s['repaired'],frames=len(set(r['visualFrames'])),calls=list(r['atlasDraws']))
 Path(folder+'/summary.json').write_text(json.dumps(rows,indent=1))
 print(folder,len(rows),'verified')
table('audit','cn')
compare(get('baseline','old'),get('audit','cn'))
if Path('quiet/cn-390-844-1-chromium-local-violet.json').exists():compare(get('quiet','old'),get('quiet','cn'))
table('narrow','en')
