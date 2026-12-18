"""Deterministic media QA; run: python workers/qa.py exports/apollo11.mp4 projects/apollo11.json"""
import sys, json, subprocess, re, pathlib, math
p=pathlib.Path(sys.argv[1]); project=json.loads(pathlib.Path(sys.argv[2] if len(sys.argv)>2 else 'projects/apollo11.json').read_text())
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(p)]))
v=next(s for s in probe['streams'] if s['codec_type']=='video');a=next((s for s in probe['streams'] if s['codec_type']=='audio'),None)
sec=float(probe['format']['duration']);expected=project['duration'];n,d=map(int,v['r_frame_rate'].split('/'));fps=n/d
def proc(args):return subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
result=proc(['ffmpeg','-hide_banner','-i',str(p),'-vf','blackdetect=d=0.25:pix_th=0.06','-af','volumedetect','-f','null','-'])
black=re.findall(r'black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)',result.stderr)
peak=re.findall(r'max_volume: ([\d.-]+) dB',result.stderr);mean=re.findall(r'mean_volume: ([\d.-]+) dB',result.stderr)
missing=[x['path'] for x in project['assets'] if not x['path'].startswith('http') and not pathlib.Path('public',x['path']).exists()]
words=project.get('words',[]);bad=sum(w['start']<0 or w['end']<=w['start'] or w['end']>expected for w in words)
issues=[]
if (v['width'],v['height'])!=(project['width'],project['height']):issues.append('Resolution differs from project')
if abs(fps-project['fps'])>.001:issues.append('FPS mismatch')
if abs(sec-expected)>.1:issues.append('Duration mismatch')
if not a:issues.append('Audio missing')
if result.returncode:issues.append('Decode failed')
if black:issues.append('Black segment detected')
if peak and float(peak[0])>=-.1:issues.append('Peak near clipping')
if missing:issues.append('Missing assets')
if bad:issues.append('Invalid word times')
if a and abs(float(a.get('duration',sec))-sec)>.15:issues.append('Audio/video stream duration mismatch')
report={'file':p.name,'status':'PASS' if not issues else 'REVIEW','duration_seconds':sec,'width':v['width'],'height':v['height'],'fps':fps,'video_codec':v['codec_name'],'frames':v.get('nb_frames'),'audio_codec':a.get('codec_name') if a else None,'audio_sample_rate':a.get('sample_rate') if a else None,'peak_db':float(peak[0]) if peak else None,'mean_db':float(mean[0]) if mean else None,'black_segments':black,'missing_assets':missing,'invalid_caption_times':bad,'alignment':project.get('alignment'),'issues':issues,'limitations':['Automated media integrity checks do not prove historical accuracy, word-perfect synchronization or visual aesthetics.','Word timing quality must be verified with forced alignment or manual review.']}
p.with_suffix('.qa.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
