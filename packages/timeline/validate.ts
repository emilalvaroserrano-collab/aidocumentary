import {projectSchema,registry,frames,sceneSpan} from './index.ts';import type {Project} from './index.ts';
export type Finding={severity:'error'|'warning';path:string;message:string;fix?:string};
export type ValidationReport={ok:boolean;errors:Finding[];warnings:Finding[];stats?:{scenes:number;words:number;durationSeconds:number;frames:number}};
const kindFor:Record<string,string>={archive:'image',title:'image',endcard:'image',video:'video'};
/** Structured validation for agents: schema errors with paths, then semantic checks the schema cannot express.
 *  `exists` decides whether a local asset path is present (kept injectable so this module has no fs dependency). */
export function validateProject(raw:unknown,exists:(path:string)=>boolean=()=>true):ValidationReport{
 const parsed=projectSchema.safeParse(raw);
 if(!parsed.success)return {ok:false,errors:parsed.error.issues.map(i=>({severity:'error' as const,path:i.path.join('.')||'(root)',message:i.message})),warnings:[]};
 const p:Project=parsed.data,errors:Finding[]=[],warnings:Finding[]=[];const e=(path:string,message:string,fix?:string)=>errors.push({severity:'error',path,message,fix}),w=(path:string,message:string,fix?:string)=>warnings.push({severity:'warning',path,message,fix});
 const asset=new Map(p.assets.map(a=>[a.id,a]));
 p.assets.forEach((a,i)=>{
  if(!/^https?:/.test(a.path)&&(a.path.startsWith('/')||a.path.includes('..')||a.path.includes('\\')))e(`assets.${i}.path`,'Unsafe asset path: '+a.path,'Use a path relative to public/, without ".."');
  else if(!/^https?:/.test(a.path)&&!exists(a.path))e(`assets.${i}.path`,'Missing file: public/'+a.path,'Copy the file into public/ or fix the path');
  if((a.kind==='image'||a.kind==='video')&&!a.illustrative){if(!a.credit)w(`assets.${i}.credit`,`Archival asset "${a.id}" has no credit`,'Add credit, or set illustrative:true if it is a recreation');if(!a.source)w(`assets.${i}.source`,`Archival asset "${a.id}" has no source URL`,'Add the source URL for the provenance manifest');if(!a.license)w(`assets.${i}.license`,`Archival asset "${a.id}" has no license note`)}
 });
 const covered=new Uint8Array(frames(p.duration,p.fps));
 p.scenes.forEach((s,i)=>{
  const at=`scenes.${i}`,info=registry.find(r=>r.id===s.component)!;
  for(let f=frames(s.start,p.fps);f<Math.min(covered.length,frames(s.start+s.duration,p.fps));f++)covered[f]++;
  if(info.asset==='required'&&!s.asset&&!(s.assets.length))e(`${at}.asset`,`Component "${s.component}" requires an asset`,'Set scene.asset to an asset id');
  if(s.component==='board'&&s.assets.length===0)e(`${at}.assets`,'Board needs 1-3 image asset ids in scene.assets');
  const want=kindFor[s.component],a=s.asset?asset.get(s.asset):undefined;if(want&&a&&a.kind!==want)e(`${at}.asset`,`Component "${s.component}" needs a ${want} asset but "${a.id}" is ${a.kind}`);
  for(const k of Object.keys(s.params))if(!(k in info.params))w(`${at}.params.${k}`,`Parameter "${k}" is not read by component "${s.component}"`,'Documented params: '+(Object.keys(info.params).join(', ')||'none'));
  if(s.component==='chart'){const v=s.params.values,l=s.params.labels;if(Array.isArray(v)&&Array.isArray(l)&&v.length!==l.length)e(`${at}.params`,'chart values and labels differ in length')}
  if(s.component==='three'&&typeof s.params.modelAsset==='string'&&asset.get(s.params.modelAsset)?.kind!=='gltf')e(`${at}.params.modelAsset`,'modelAsset must reference an asset of kind "gltf"');
  if(s.offset>0&&s.span!==undefined&&s.offset+s.duration>sceneSpan(s)+1e-6)w(`${at}.span`,'offset+duration exceeds span; scene-local animation will run past its intended length');
  const spoken=p.words.filter(x=>x.start>=s.start&&x.start<s.start+s.duration);
  if(s.narration&&p.words.length&&!spoken.length)w(`${at}.narration`,'Scene has narration text but no timed words fall inside it','Regenerate word timings (npm run align) or clear the narration');
  if(spoken.length){const sec=Math.min(s.duration,spoken.at(-1)!.end-spoken[0].start||s.duration),rate=spoken.length/Math.max(.5,sec);if(rate>3.6)w(`${at}.narration`,`Speech rate ${rate.toFixed(1)} words/s is faster than natural narration (~2.5-3)`,'Shorten the narration or lengthen the scene')}
  if(s.component!=='newspaper'&&s.title.length>46&&!s.title.includes('\n'))w(`${at}.title`,'Long single-line title may overflow','Break it with \\n or shorten')
 });
 const gaps=[...covered].filter(c=>c===0).length,overlaps=[...covered].filter(c=>c>1).length;
 if(gaps)w('scenes',`${gaps} frames (${(gaps/p.fps).toFixed(2)}s) are not covered by any scene and will render as background`,'Adjust scene start/duration so scenes are contiguous');
 if(overlaps)w('scenes',`${overlaps} frames overlap between scenes (intentional cross-fades only)`);
 if(p.audio.length===0)w('audio','No audio tracks: the render will be silent');
 if(p.words.length===0&&p.captions.enabled)w('words','Captions are enabled but there are no word timings');
 if(p.words.length&&p.alignment!=='verified')w('alignment',`Word timings are "${p.alignment}", not forced-aligned to the voice track`,p.alignment==='refined'?'Run WhisperX (packages/audio/adapters.py) and set alignment:"verified" for word-accurate captions':'Run npm run align for a measured improvement, or WhisperX for verified timestamps');
 return {ok:errors.length===0,errors,warnings,stats:{scenes:p.scenes.length,words:p.words.length,durationSeconds:p.duration,frames:covered.length}};
}
