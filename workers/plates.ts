import {spawn} from 'node:child_process';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {frames,type Project} from '../packages/timeline/index.ts';

export function planPlates(p:Project, range?:[number,number]){
 if(p.hiddenTracks?.includes('three'))return [];
 return p.scenes.flatMap(s=>{
  if(s.component!=='three'||s.direction?.backend!=='blender')return [];
  const start=frames(s.start,p.fps);
  const first=Math.max(start,range?.[0]??0)-start;
  const last=Math.min(frames(s.start+s.duration,p.fps)-1,range?.[1]??Infinity)-start;
  if(first>last)return [];
  if(s.params.modelAsset)throw Error('Custom glTF scenes require the Three.js backend: '+s.id);
  return [{id:s.id,mode:s.params.mode==='surface'?'surface':'orbit',flame:s.params.flame===true,
    light:s.direction.light??1,lens:s.direction.lens??42,offset:s.offset,first,last,width:p.width,height:p.height,fps:p.fps}];
 });
}
export async function renderPlates(root:string,jobs:ReturnType<typeof planPlates>,signal:AbortSignal,progress:(fraction:number)=>void){
 const mac='/Applications/Blender.app/Contents/MacOS/Blender';
 const blender=process.env.BLENDER_BIN||(existsSync(mac)?mac:'blender');
 const total=jobs.reduce((sum,j)=>sum+j.last-j.first+1,0);
 let count=0;
 for(const job of jobs){
  signal.throwIfAborted();
  const dir=resolve(root,'public','plates',job.id);
  mkdirSync(dir,{recursive:true});
  const file=resolve(dir,'job.json');
  writeFileSync(file,JSON.stringify(job));
  await new Promise<void>((accept,reject)=>{
   const child=spawn(blender,['-b','--factory-startup','--disable-autoexec','-t','4','--python-exit-code','1','-P',resolve('workers/blender.py'),'--',file],{signal});
   let tail='';
   const record=(line:string)=>{tail=(tail+line+'\n').slice(-1500)};
   createInterface({input:child.stdout}).on('line',line=>{
    if(/^PLATE \d+$/.test(line))progress(++count/total);
    else record(line);
   });
   child.stderr.on('data',d=>record(String(d)));
   child.once('error',err=>reject(Error('Blender unavailable or cancelled. Check BLENDER_BIN. '+err)));
   child.once('close',code=>code===0?accept():reject(Error('Blender failed for '+job.id+'\n'+tail)));
  });
  for(let i=job.first;i<=job.last;i++)if(!existsSync(resolve(dir,i+'.png')))throw Error('Missing Blender frame '+job.id+' / '+i);
 }
 return Object.fromEntries(jobs.map(j=>[j.id,'plates/'+j.id])) as Record<string,string>;
}
