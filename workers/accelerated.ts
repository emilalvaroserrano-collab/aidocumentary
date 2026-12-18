/** Sample deterministic composition frames at a lower temporal rate and produce a
 * full-resolution 30fps presentation using FFmpeg frame interpolation.
 * This is a draft/export mode, NOT native full-frame Remotion rendering. */
import os from 'node:os';import {syncBuiltinESMExports} from 'node:module';import {bundle} from '@remotion/bundler';import {selectComposition,renderFrames} from '@remotion/renderer';import {resolve,dirname} from 'node:path';import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {parseProject,frames} from '../packages/timeline/index.ts';import {captionGroups,subtitleText} from '../packages/subtitles/index.ts';
try{os.networkInterfaces()}catch{os.networkInterfaces=()=>({lo:[{address:'127.0.0.1',netmask:'255.0.0.0',family:'IPv4',mac:'00:00:00:00:00:00',internal:true,cidr:'127.0.0.1/8'}]});syncBuiltinESMExports()}
const src=resolve(process.argv[2]||'projects/apollo11.json'),p=parseProject(JSON.parse(readFileSync(src,'utf8'))),output=resolve(process.argv[3]||'exports/Apollo-11-Documentary.mp4');const rate=Number(process.argv[4]||3);if(!Number.isInteger(rate)||rate<1||p.fps%rate!==0)throw Error('Sample rate must divide FPS');const stride=p.fps/rate;const dir=resolve(dirname(output),'accelerated-cache');mkdirSync(dir,{recursive:true});
const browser=process.env.CHROME_BIN||(process.platform==='linux'?(existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':await (await import('@sparticuz/chromium')).default.executablePath()):existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':null);
const props={project:{...p,captions:{...p.captions,enabled:false},audio:[]}};
const serveUrl=await bundle({entryPoint:resolve('packages/renderer/Root.tsx'),publicDir:resolve('public')});const chromiumOptions={gl:(process.platform==='linux'?'swangle':'angle') as 'swangle'|'angle'};const composition=await selectComposition({serveUrl,id:'Documentary',inputProps:props,browserExecutable:browser,chromiumOptions});
const bounds=[...new Set([0,...p.scenes.map(s=>frames(s.start,p.fps)),frames(p.duration,p.fps)])].sort((a,b)=>a-b);
const wanted:number[]=[];for(let i=0;i<bounds.length-1;i++)for(let f=bounds[i];f<bounds[i+1];f+=stride)wanted.push(f);
let done=0;let last=0;const name=(f:number)=>resolve(dir,'frame-'+String(f).padStart(6,'0')+'.jpg');const missing=process.argv.includes('--reuse-cache')?wanted.filter(f=>!existsSync(name(f))):wanted;done=wanted.length-missing.length;
if(missing.length)await renderFrames({composition,serveUrl,inputProps:props,browserExecutable:browser,chromiumOptions,frames:missing,outputDir:null,imageFormat:'jpeg',jpegQuality:92,concurrency:5,timeoutInMilliseconds:90000,muted:true,onStart:()=>console.log('Rendering '+missing.length+' of '+wanted.length+' sampled frames at '+rate+'fps'),onFrameUpdate:(n)=>{if(n>=last+9){last=n;console.log('SAMPLES '+(n+wanted.length-missing.length)+'/'+wanted.length)}},onFrameBuffer:(buffer,frame)=>{writeFileSync(name(frame),buffer);done++}});
if(done!==wanted.length)throw Error('Missing sampled frames: '+done+'/'+wanted.length);
const ff=(args:string[])=>{let r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});if(r.status!==0)throw Error('FFmpeg failed: '+args.join(' '))};
const clips:string[]=[];
for(let i=0;i<bounds.length-1;i++){
 const start=bounds[i],end=bounds[i+1],duration=(end-start)/p.fps,seq=resolve(dir,'clip-'+i+'.txt');const samples=wanted.filter(f=>f>=start&&f<end);
 // ffconcat sequence explicitly preserves timing at scene boundaries.
 writeFileSync(seq,samples.map(f=>"file '"+name(f)+"'\nduration "+(1/rate)).join('\n')+"\nfile '"+name(samples.at(-1)!)+"'\n");
 const clip=resolve(dir,'clip-'+i+'.mp4');ff(['-f','concat','-safe','0','-i',seq,'-vf',`framerate=fps=${p.fps}:interp_start=0:interp_end=255:scene=100,tpad=stop_mode=clone:stop_duration=1,trim=duration=${duration},format=yuv420p`,'-t',String(duration),'-c:v','libx264','-preset','veryfast','-crf','19','-threads','3','-an',clip]);clips.push(clip);console.log('Encoded scene '+(i+1));
}
const list=resolve(dir,'clips.txt');writeFileSync(list,clips.map(f=>"file '"+f+"'").join('\n'));const merged=resolve(dir,'merged.mp4');ff(['-f','concat','-safe','0','-i',list,'-c','copy',merged]);
function assTime(n:number){let cs=Math.round(n*100);return Math.floor(cs/360000)+':'+String(Math.floor(cs/6000)%60).padStart(2,'0')+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0')}
const escape=(v:string)=>v.replaceAll('\\','').replaceAll('{','').replaceAll('}','').replaceAll('\n',' ');
const captions=resolve(dir,'captions.ass');const groups=captionGroups(p.words,p.captions.maxWords);
const events:string[]=[];for(const g of groups){for(let i=0;i<g.length;i++){const a=g[i].start,b=i+1<g.length?g[i+1].start:g[i].end;let line=g.map((w,j)=>j===i?'{\\c&H007DC8F9&}'+escape(w.text)+'{\\c&H00EEF7FA&}':escape(w.text)).join(' ');events.push('Dialogue: 0,'+assTime(a)+','+assTime(b)+',Default,,0,0,0,,{\\an2}'+line)}}
writeFileSync(captions,`[Script Info]
ScriptType: v4.00+
PlayResX: ${p.width}
PlayResY: ${p.height}
WrapStyle: 0
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,${p.captions.fontSize},&H00EEF7FA,&H007DC8F9,&H84070B10,&H84070B10,-1,0,0,0,100,100,0,0,3,7,0,2,110,110,45,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`+events.join('\n')+'\n');
const mixed=p.assets.find(a=>a.id===p.audio.find(t=>t.role==='mix')?.asset);if(!mixed)throw Error('Accelerated export requires a premixed audio track with role=mix; run the audio mix helper and reference its output.');const audioPath=resolve('public',mixed.path);
ff(['-i',merged,'-i',audioPath,'-vf',"ass="+captions,'-c:v','libx264','-crf','19','-preset','veryfast','-threads','4','-c:a','aac','-b:a','192k','-ar','48000','-r',String(p.fps),'-t',String(p.duration),'-movflags','+faststart',output]);
for(const fmt of ['srt','vtt','ass'] as const)writeFileSync(output.replace(/\.[^.]+$/,'.'+fmt),subtitleText(p,fmt));
writeFileSync(output+'.render.json',JSON.stringify({status:'complete',mode:'accelerated',sampleFps:rate,outputFps:p.fps,sampleFrames:done,fullResolution:[p.width,p.height],note:'Temporal frame interpolation; not native 30fps Remotion rendering. Captions burned at output rate.'},null,2));
console.log('Complete: '+output);
