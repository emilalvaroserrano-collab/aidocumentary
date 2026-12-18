import {planPlates,renderPlates} from './plates.ts';
import os from 'node:os';import {syncBuiltinESMExports} from 'node:module';
import {bundle} from '@remotion/bundler';import {renderMedia,selectComposition,renderStill,makeCancelSignal} from '@remotion/renderer';import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,statSync} from 'node:fs';import {resolve,dirname,basename} from 'node:path';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import {parseProject,frames} from '../packages/timeline/index.ts';import {subtitleText} from '../packages/subtitles/index.ts';
// Some restricted hosts expose loopback but deny enumeration. Use a conservative localhost description.
try{os.networkInterfaces()}catch{os.networkInterfaces=()=>({lo:[{address:'127.0.0.1',netmask:'255.0.0.0',family:'IPv4',mac:'00:00:00:00:00:00',internal:true,cidr:'127.0.0.1/8'}]});syncBuiltinESMExports()}
const args=process.argv.slice(2);const flag=(n:string,d?:string)=>args[args.indexOf(n)+1]&&args.includes(n)?args[args.indexOf(n)+1]:d;
const projectFile=resolve(flag('--project','projects/apollo11.json')!);let project=parseProject(JSON.parse(readFileSync(projectFile,'utf8')));
if(args.includes('--preview'))project=parseProject({...project,width:Math.round(project.width*2/3/2)*2,height:Math.round(project.height*2/3/2)*2});
if(flag('--width'))project=parseProject({...project,width:+flag('--width')!,height:+flag('--height',String(project.height))!});
const codec=flag('--codec','h264') as 'h264'|'h265'|'prores';const ext=codec==='prores'?'mov':'mp4';const scene=flag('--scene');const s=scene?project.scenes.find(x=>x.id===scene):undefined;if(scene&&!s)throw Error('Unknown scene: '+scene);
const out=resolve(flag('--out',`exports/${project.id}${s?'-'+s.id:''}${args.includes('--preview')?'-preview':''}.${ext}`)!);mkdirSync(dirname(out),{recursive:true});const temporary=out.replace(/\.[^.]+$/,'.partial.'+ext);
const key=createHash('sha256').update(JSON.stringify(project)).update(JSON.stringify({codec,scene,range:flag('--range'),engineVersion:'0.1.0'}));for(const a of project.assets){const path=resolve('public',a.path);if(!/^https?:/.test(a.path)){if(!path.startsWith(resolve('public')+'/'))throw Error('Unsafe asset path: '+a.path);if(!existsSync(path))throw Error('Missing local asset: '+a.path);key.update(readFileSync(path))}};for(const dir of ['packages/timeline','packages/renderer','packages/graphics-2d','packages/graphics-3d','packages/effects','packages/shaders','packages/subtitles','packages/camera','packages/transitions']){for(const fn of (await import('node:fs')).readdirSync(dir).sort()){if(/\.tsx?$/.test(fn))key.update(readFileSync(resolve(dir,fn)))}}key.update(readFileSync('workers/blender.py')).update(readFileSync('workers/plates.ts')).update(String(args.includes('--preview')));const hash=key.digest('hex');
const state=out+'.render.json';const log=(obj:unknown)=>console.log(JSON.stringify(obj));
if(args.includes('--cache')&&existsSync(out)&&existsSync(state)&&JSON.parse(readFileSync(state,'utf8')).hash===hash){log({status:'cached',output:out});process.exit(0)}
const abort=new AbortController();const cancel=makeCancelSignal();
// Cancellation must work in every phase: bundling and composition selection do not observe the cancel signal,
// so after asking Remotion to stop we guarantee exit within a grace period and record the state.
const onStop=(sig:string)=>{abort.abort();cancel.cancel();try{writeFileSync(state,JSON.stringify({status:'cancelled',hash,signal:sig},null,2))}catch{}setTimeout(()=>process.exit(143),3000).unref()};process.on('SIGTERM',()=>onStop('SIGTERM'));process.on('SIGINT',()=>onStop('SIGINT'));
const browser=process.env.CHROME_BIN||(process.platform==='linux'?(existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':await (await import('@sparticuz/chromium')).default.executablePath()):(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)||null));
const chromiumOptions={gl:(process.platform==='linux'?'swangle':'angle') as 'swangle'|'angle'};const serveUrl=await bundle({entryPoint:resolve('packages/renderer/Root.tsx'),publicDir:resolve('public'),onProgress:p=>{if(p===100)log({status:'bundled',progress:.03})}});
const range=s?[frames(s.start,project.fps),frames(s.start+s.duration,project.fps)-1] as [number,number]:undefined;
const frameRange=flag('--range')?flag('--range')!.split(':').map(Number) as [number,number]:range;
const stillFrame=Number(flag('--frame','0'));
const jobs=args.includes('--preview')?[]:planPlates(project,args.includes('--still')?[stillFrame,stillFrame]:frameRange);
const weight=jobs.length ? 0.65 : 0;
const plates=await renderPlates(serveUrl,jobs,abort.signal,f=>log({status:'rendering',phase:'blender',progress:weight*f}));
const inputProps={project,plates};
const comp=await selectComposition({serveUrl,id:'Documentary',inputProps,browserExecutable:browser,chromiumOptions});
if(args.includes('--still')){const file=resolve(flag('--out','exports/frame.png')!);await renderStill({composition:comp,serveUrl,inputProps,frame:Number(flag('--frame','0')),output:file,browserExecutable:browser,chromiumOptions});log({status:'complete',output:file});process.exit(0)}
let last=-1;const started=Date.now();writeFileSync(state,JSON.stringify({status:'rendering',hash,started,output:out,frameRange},null,2));
try{
 await renderMedia({composition:comp,serveUrl,inputProps,codec,outputLocation:temporary,browserExecutable:browser,chromiumOptions,frameRange,concurrency:Number(flag('--concurrency','3')),imageFormat:'jpeg',jpegQuality:88,crf:codec==='prores'?undefined:20,timeoutInMilliseconds:90000,pixelFormat:codec==='prores'?'yuv422p10le':'yuv420p',cancelSignal:cancel.cancelSignal,hardwareAcceleration:args.includes('--hardware')?'if-possible':'disable',overwrite:true,logLevel:'warn',onProgress:({progress,renderedFrames,encodedFrames})=>{const n=Math.floor(progress*100);if(n>=last+5){last=n;log({status:'rendering',progress:Number((weight+(1-weight)*progress).toFixed(3)),renderedFrames,encodedFrames})}}});
 renameSync(temporary,out);const outFrames=frameRange?frameRange[1]-frameRange[0]+1:frames(project.duration,project.fps);writeFileSync(state,JSON.stringify({status:'complete',hash,started,elapsedSeconds:(Date.now()-started)/1000,output:out,bytes:statSync(out).size,mode:'native',expected:{width:project.width,height:project.height,fps:project.fps,frames:outFrames,durationSeconds:outFrames/project.fps,codec,projectId:project.id,fullTimeline:!frameRange,frameRange:frameRange??null}},null,2));
 if(!s&&!frameRange)for(const format of ['srt','vtt','ass'] as const)writeFileSync(out.replace(/\.[^.]+$/,'.'+format),subtitleText(project,format));
 log({status:'complete',output:out,elapsedSeconds:(Date.now()-started)/1000,bytes:statSync(out).size});
}catch(e){writeFileSync(state,JSON.stringify({status:'failed',hash,started,error:String(e)},null,2));throw e;}
