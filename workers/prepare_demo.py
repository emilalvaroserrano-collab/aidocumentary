"""Offline demonstrator. Generates original music/SFX and scene-length narration with FFmpeg flite.
Word timings use proportional estimation; replace with WhisperX alignment in production."""
from pathlib import Path
import subprocess, json, math, wave, re, tempfile
import numpy as np
ROOT=Path(__file__).resolve().parents[1]; A=ROOT/'public/assets'; A.mkdir(parents=True,exist_ok=True)
SR=48000
lines=[
("title","THE MOON\nWITHIN REACH","JULY 1969","Apollo 11", "launch","For centuries, the Moon was a distant world. In July nineteen sixty-nine, that changed."),
("board","THREE ASTRONAUTS","THE CREW","Armstrong. Aldrin. Collins.",None,"Three astronauts prepared for the journey: Neil Armstrong, Buzz Aldrin, and Michael Collins."),
("archive","LIFTOFF","16 JULY 1969","Kennedy Space Center, Florida","launch","On July sixteenth, the Saturn five launched Apollo eleven from Florida."),
("map","ACROSS THE VOID","THE JOURNEY","Earth to lunar orbit",None,"The spacecraft crossed the vast distance between Earth and the Moon."),
("three","LUNAR ORBIT","THE SEPARATION","Columbia and Eagle",None,"Collins remained in orbit while Armstrong and Aldrin descended aboard Eagle."),
("archive","TRANQUILITY","20 JULY 1969","The lunar module Eagle on the surface.","module","On July twentieth, Eagle touched down in the Sea of Tranquility."),
("archive","A FIRST STEP","THE MOONWALK","The first human exploration of another world.","ladder","Armstrong stepped onto the lunar surface. Aldrin followed him onto the Moon."),
("archive","A HUMAN TRACE","20 JULY 1969","A footprint recorded in lunar soil.","boot","Aldrin photographed a bootprint, leaving a record of humanity's first lunar visit."),
("newspaper","THE RETURN","24 JULY 1969","Three astronauts returned safely to Earth on July 24, 1969.",None,"Four days after the landing, the crew returned safely to Earth."),
("endcard","A NEW\nHORIZON","APOLLO 11","1969 · An extraordinary human achievement","earth","The mission ended, but the view of our place in the universe changed forever.")
]
assets=[
("launch","s69-39525.jpg","Saturn V at liftoff","16 Jul 1969","s69-39525","https://www.nasa.gov/image-article/apollo-11-lifts-off-3/"),
("crew","crew.jpg","Apollo 11 crew portrait","1969","S69-31739","https://www.nasa.gov/specials/apollo50th/missions.html"),
("walkout","S69-39956.jpg","Apollo 11 crew walkout","1969","S69-39956","https://www.nasa.gov/specials/apollo50th/missions.html"),
("aldrin","aldrin2.jpg","Buzz Aldrin on the Moon","20 Jul 1969","as11-40-5903","https://eol.jsc.nasa.gov/SearchPhotos/photo.pl?frame=5903&mission=AS11&roll=40"),
("module","as11-40-5927.jpg","Eagle lunar module","20 Jul 1969","as11-40-5927","https://www.nasa.gov/specials/apollo50th/missions.html"),
("ladder","as11-40-5868.jpg","Astronaut on Eagle ladder","20 Jul 1969","as11-40-5868","https://www.nasa.gov/specials/apollo50th/missions.html"),
("boot","as11-40-5878.jpg","Buzz Aldrin's bootprint","20 Jul 1969","as11-40-5878","https://science.nasa.gov/resource/apollo-11-bootprint/"),
("earth","as11-44-6549.jpg","Earth above lunar horizon","1969","as11-44-6549","https://www.nasa.gov/specials/apollo50th/missions.html")]
def run(args):subprocess.run(args,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
def wav(path,data):
 data=np.int16(np.clip(data,-1,1)*32767)
 with wave.open(str(path),'wb') as w:w.setnchannels(1 if data.ndim==1 else data.shape[1]);w.setsampwidth(2);w.setframerate(SR);w.writeframes(data.tobytes())
def synth(text,output):
 with tempfile.TemporaryDirectory() as td:
  f=Path(td)/'script.txt';f.write_text(text);raw=Path(td)/'raw.wav'
  run(['ffmpeg','-v','error','-y','-f','lavfi','-i',f'flite=textfile={f}:voice=rms','-ar',str(SR),'-ac','1',str(raw)])
  with wave.open(str(raw),'rb') as w: length=w.getnframes()/w.getframerate()
  tempo=max(1,length/5.24);run(['ffmpeg','-v','error','-y','-i',str(raw),'-af',f'atempo={tempo:.5f},highpass=f=80,lowpass=f=7200,acompressor=threshold=0.09:ratio=3:attack=6:release=80','-ar',str(SR),'-ac','1',str(output)])
  with wave.open(str(output),'rb') as w:return np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(np.float32)/32768
def main():
 rng=np.random.default_rng(1969); voice=np.zeros(60*SR,dtype=np.float32);mask=np.zeros(len(voice),dtype=np.float32); words=[];scenes=[]
 for i,(component,title,eyebrow,desc,asset,script) in enumerate(lines):
  st=i*6; aud=synth(script,A/f'voice-{i:02d}.wav');offset=int((st+.31)*SR);aud=aud[:int(5.55*SR)];voice[offset:offset+len(aud)]=aud;mask[max(0,offset-int(.12*SR)):min(len(mask),offset+len(aud)+int(.18*SR))]=1
  toks=script.split(); lengths=np.array([max(2,len(re.sub(r'[^\w]','',w)))+.65 for w in toks]);dt=len(aud)/SR*.94;starts=np.r_[0,np.cumsum(lengths[:-1]/lengths.sum()*dt)];durs=lengths/lengths.sum()*dt
  words += [{'text':w,'start':round(st+.39+float(a),3),'end':round(st+.39+float(a+b)*.999,3)} for w,a,b in zip(toks,starts,durs)]
  scene={'id':f'scene-{i+1:02d}','start':st,'duration':6,'component':component,'title':title,'eyebrow':eyebrow,'description':desc,'narration':script,'palette':'blue' if i in [3,4,9] else 'amber','transition':'fade' if i==0 else 'cut','transitionSeconds':.35,'effect':'grain','params':{}}
  if asset:scene['asset']=asset
  if i==1:scene['assets']=['crew','walkout','aldrin']
  if i==3:scene['params']={'fromLabel':'EARTH','toLabel':'MOON','caption':'ILLUSTRATIVE TRAJECTORY · NOT TO SCALE'}
  if i==8:scene['params']={'masthead':'MISSION BRIEF','date':'JULY 1969'}
  if i==4:scene['params']={'mode':'orbit','flame':True};scene['effect']='dust'
  if i==8:scene['events']=[{'word':'Earth.','effect':'fire','duration':2.0}];scene['credit']='ILLUSTRATIVE MOTION EFFECT · NOT A HISTORICAL EVENT'
  scenes.append(scene)
 # Original synthesized ambience, not library music: gentle evolving chord tones with dynamics.
 t=np.arange(len(voice))/SR;music=np.zeros_like(voice);chords=[(55,82.41,110),(49,73.42,98),(58.27,87.31,116.54),(55,82.41,110)]
 for i,ch in enumerate(chords):
  env=np.exp(-((t-(i*16+8))/9)**4)
  for j,hz in enumerate(ch):
   music+=env*(np.sin(2*np.pi*hz*t+.35*np.sin(t*.3+j))+.18*np.sin(4*np.pi*hz*t))*.012
 music+=np.sin(t*.19)*.003
 # Crossfade the narration side-chain envelope.
 kernel=np.ones(1001,dtype=np.float32)/1001
 mask=np.convolve(mask,kernel,'same');music*=1-.73*mask
 sfx=np.zeros_like(voice)
 for i in range(10):
  st=i*6; n=int(1.3*SR);tt=np.arange(n)/SR
  effect=(np.sin(2*np.pi*(60*tt-8*tt*tt))*np.exp(-tt*5)*.07+rng.normal(0,.012,n)*np.exp(-tt*3))
  sfx[st*SR:st*SR+n]+=effect
 # Launch low rumble and short cinematic rise; no original historic audio is implied.
 idx=12*SR; n=3*SR; bass=np.sin(np.arange(n)/SR*2*np.pi*36)*np.sin(np.linspace(0,np.pi,n))*.04;sfx[idx:idx+n]+=bass
 mix=.82*voice+music+sfx;fade=np.minimum(1,np.minimum(t/.7,(60-t)/.7));mix*=fade;mix*=.88/max(.88,np.max(np.abs(mix)))
 wav(A/'narration.wav',voice);wav(A/'score.wav',music);wav(A/'sfx.wav',sfx);wav(A/'mix-raw.wav',np.column_stack([mix,mix]));run(['ffmpeg','-v','error','-y','-i',str(A/'mix-raw.wav'),'-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar',str(SR),str(A/'mix.wav')]);(A/'mix-raw.wav').unlink()
 for p in A.glob('voice-*.wav'):p.unlink()
 records=[{'id':id,'path':'assets/'+file,'kind':'image','title':title,'date':date,'credit':'NASA','source':src,'license':'NASA media usage guidelines; NASA credit; not endorsement','illustrative':False} for id,file,title,date,nid,src in assets]
 records += [{'id':'mix','path':'assets/mix.wav','kind':'audio','title':'Original procedural score, offline synthetic voice and SFX','illustrative':True}]
 project={'id':'apollo11','title':'Apollo 11 — The Moon Within Reach','width':1920,'height':1080,'fps':30,'duration':60,'scenes':scenes,'assets':records,'words':words,'alignment':'estimated','badge':'FIELD NOTES','captions':{'enabled':True,'fontSize':40,'color':'#faf7ee','highlight':'#f9c87d','maxWords':7},'audio':[{'asset':'mix','start':0,'end':60,'role':'mix','volume':1}],'notes':['Narration is generated locally using FFmpeg flite; word timings are estimated, not forced aligned.','NASA archival photographs are credited on screen. All maps, 3D reconstructions and newspaper graphics are illustrative.','Original score and sound effects synthesized in code. No image/video generation API.']}
 (ROOT/'projects/apollo11.json').write_text(json.dumps(project,indent=2))
 (ROOT/'assets/SOURCES.json').write_text(json.dumps({'sources':[{'id':id,'nasa_id':nid,'download':f'https://images-assets.nasa.gov/image/{nid}/{nid}~medium.jpg','title':title,'date':date,'credit':'NASA','reference':src} for id,file,title,date,nid,src in assets],'usage':'https://www.nasa.gov/nasa-brand-center/images-and-media/'},indent=2))
 print(f'Prepared {len(scenes)} scenes, {len(words)} words, {len(assets)} archival assets, 60-second mix.')
if __name__=='__main__':main()
