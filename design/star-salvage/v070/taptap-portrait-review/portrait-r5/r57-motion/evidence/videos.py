import cv2,glob,hashlib,json
files=glob.glob('site/cn/assets/rc3/preview/*.mp4')+glob.glob('site/cn/assets/r3-preview/*.mp4')
assert len(files)==21
report={}
for f in files:
 cap=cv2.VideoCapture(f)
 n=0; seen=set()
 while True:
  ok,img=cap.read()
  if not ok:break
  n+=1;seen.add(hashlib.sha256(cv2.resize(img,(120,72),interpolation=cv2.INTER_AREA)).digest())
 assert n==int(cap.get(7)) and len(seen)>12,f
 report[f.split('/')[-1]]=[n,len(seen)]
 cap.release()
print(report)
json.dump(report,open('videos.json','w'),indent=2)
