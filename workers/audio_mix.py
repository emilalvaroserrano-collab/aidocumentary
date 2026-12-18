"""Mix timeline audio files at 48kHz into one master track. Supports WAV, AAC, MP3, pan, fades, ducking and normalization."""
from pathlib import Path
import subprocess,sys,json,numpy as np,wave
p=json.loads(Path(sys.argv[1]).read_text());out=Path(sys.argv[2]) if len(sys.argv)>2 else Path('public/assets/master.wav');sr=48000;n=round(p['duration']*sr);mix=np.zeros((n,2),np.float32);mask=np.zeros(n,np.float32)
for w in p['words']: mask[max(0,round((w['start']-.05)*sr)):min(n,round((w['end']+.1)*sr))]=1
assets={a['id']:a for a in p['assets']}
for a in p['audio']:
 path=assets[a['asset']]['path']; path=path if path.startswith('https://') else str(Path('public',path))
 raw=subprocess.check_output(['ffmpeg','-v','error','-i',path,'-f','f32le','-ac','2','-ar',str(sr),'-'])
 data=np.frombuffer(raw,dtype=np.float32).reshape((-1,2)).copy();st=round(a.get('start',0)*sr);end=min(n,round(a.get('end',p['duration'])*sr));data=data[:max(0,end-st)];length=len(data)
 if not length:continue
 volume=a.get('volume',1);pan=a.get('pan',0);data[:,0]*=volume*np.sqrt((1-pan)/2)*1.414;data[:,1]*=volume*np.sqrt((1+pan)/2)*1.414
 fi=min(length,round(a.get('fadeIn',0)*sr));fo=min(length,round(a.get('fadeOut',0)*sr))
 if fi:data[:fi]*=np.linspace(0,1,fi)[:,None]
 if fo:data[-fo:]*=np.linspace(1,0,fo)[:,None]
 if a.get('role')=='music':data*= (1-.68*mask[st:st+length])[:,None]
 mix[st:st+length]+=data
peak=np.max(np.abs(mix));mix*=.891/max(.891,peak);out.parent.mkdir(parents=True,exist_ok=True)
with wave.open(str(out),'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(sr);f.writeframes((np.clip(mix,-1,1)*32767).astype(np.int16).tobytes())
print(json.dumps({'output':str(out),'peak_before_normalization':float(peak),'duration':n/sr}))
