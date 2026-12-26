import os;os.makedirs('a',exist_ok=True)
import json,numpy as np,subprocess
from kokoro_onnx import Kokoro
k=Kokoro('kokoro-v1.0.int8.onnx','voices-v1.0.bin');SR=24000
L=json.load(open('lines.json'))
S="d4 e5 e3 e4 Nc3 d5 Bb5+ c6 Be2 Nf6 Bd2 Bb4 a3 Bxc3 Bxc3 O-O Qd2 Be6 O-O-O Nbd7 Nh3 Ng4 Bxg4 Bxg4 Rde1 f5 Nf4 Rf6 h3 h5 hxg4 hxg4 Rh5 g6 Rg5 Nf8 Rh1 Nh7 Nxg6 Kg7 Nf4+ Kf7 Rxh7+ Bxb4 Rxd8 Nf4+ Kxd8".split()
rng=np.random.default_rng(1)
def knock(hz,at,ln,bell=False):
  t=np.arange(int(ln*SR))/SR;e=np.exp(-5*t/ln);w=2*np.pi*hz*t
  a=e*(.5*np.sin(w)+.15*np.sin(2*w)) if bell else e*(.5*np.sin(w)+.3*np.sin(2.4*w)+.6*rng.uniform(-1,1,len(t))*(t<.012))
  return int(at*SR),a
def sfx(s):
  q=[knock(720,0,.16)]
  if 'x' in s:q.append(knock(1100,.07,.2))
  if s[0]=='O':q.append(knock(720,.14,.16))
  if '+' in s:q.append(knock(1320,.12,.35,True))
  o=np.zeros(max(a+len(b) for a,b in q))
  for a,b in q:o[a:a+len(b)]+=b
  return o/abs(o).max()*.75
def save(a,n):
  a=np.clip(a,-1,1).astype('<f4')
  subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','64k',f'a/{n}.mp3'],input=a.tobytes(),check=True)
tot=0
for n,(l,s) in enumerate(zip(L,S),1):
  p=l.split('|');v=[]
  for j,x in enumerate(p):
    a,_=k.create(x,voice='am_puck',speed=.62 if j==1 else 1.12,lang='en-us');v+=[a,np.zeros(int(.12*SR))]
  v=np.concatenate(v);v=v/abs(v).max()*.95;f=sfx(s);d=int(.3*SR)
  o=np.zeros(d+len(v));o[:len(f)][:]+=f[:len(o)];o[d:]+=v
  save(o,n);tot+=len(o)/SR;print(n,round(len(o)/SR,1),end=' ')
for n,s in dict(m='d4',x='Bxc3',c='Rh8+',o='O-O',y='Rxf7+').items():save(sfx(s),n)
print('\ntotal',tot)
# Pack every clip into the single file the prototype page loads.
import base64,glob
json.dump({os.path.basename(f)[:-4]:base64.b64encode(open(f,'rb').read()).decode() for f in sorted(glob.glob('a/*.mp3'))},open('../audio.json','w'),indent=0)
