from pathlib import Path
import re,hashlib,json,subprocess
for variant in ['cn','en','cg','sdk']:
 directory=Path('web')/variant
 m=json.loads((directory/'round5-manifest.json').read_text())
 files={str(f.relative_to(directory)):hashlib.sha256(f.read_bytes()).hexdigest() for f in directory.rglob('*') if f.is_file() and f.name!='round5-manifest.json'}
 assert files==m['files'],(variant,set(files)^set(m['files']))
 html=(directory/'index.html').read_text()
 build=json.loads(re.search(r'window\.SurvivorBuild = (\{[^\n]+\});',html)[1])
 assert m['version']==build['version'] and m['difficultyConfig']==build['difficultyConfig']
 assert ('rc362-sdk.js' in html)==(variant=='sdk')
 print(variant,build['version'],len(files),'verified')
 for f in directory.rglob('*.mp4'):
  subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(f),'-f','null','-'],check=True)
 print('decoded',len(list(directory.rglob('*.mp4'))))
