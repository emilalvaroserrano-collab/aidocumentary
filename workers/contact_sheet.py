from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import subprocess,sys,json,tempfile
video=Path(sys.argv[1]);project=json.loads(Path(sys.argv[2] if len(sys.argv)>2 else 'projects/apollo11.json').read_text());out=Path(sys.argv[3]) if len(sys.argv)>3 else video.with_suffix('.contact-sheet.jpg');n=len(project['scenes']);cols=2;tw,th=640,360;pad=18;label=46;canvas=Image.new('RGB',(cols*(tw+pad)+pad,((n+cols-1)//cols)*(th+label+pad)+pad),'#10151c');d=ImageDraw.Draw(canvas)
try:f=ImageFont.truetype('DejaVuSans.ttf',18);b=ImageFont.truetype('DejaVuSans-Bold.ttf',19)
except:f=b=ImageFont.load_default()
with tempfile.TemporaryDirectory() as td:
 for i,s in enumerate(project['scenes']):
  t=s['start']+s['duration']*.55;png=Path(td)/f'{i}.png'
  subprocess.run(['ffmpeg','-v','error','-ss',str(t),'-i',str(video),'-frames:v','1','-vf','scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2','-y',str(png)],check=True)
  row,col=divmod(i,cols);x=pad+col*(tw+pad);y=pad+row*(th+label+pad)
  canvas.paste(Image.open(png).convert('RGB'),(x,y));d.text((x,y+th+8),f'{i+1:02d}  {s["title"].replace(chr(10)," ")}',fill='#e8e6de',font=b);d.text((x+tw-130,y+th+8),f'{s["start"]:04.1f} – {s["start"]+s["duration"]:04.1f}',fill='#adbbc8',font=f)
canvas.save(out,quality=92);print(out)
