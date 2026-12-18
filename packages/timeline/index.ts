import {z} from 'zod';
const num = z.number().finite();
export const wordSchema = z.object({text:z.string(),start:num.min(0),end:num.min(0)}).refine(w=>w.end>w.start,'Word end must exceed start');
export const assetSchema=z.object({id:z.string(),path:z.string(),kind:z.enum(['image','video','audio','gltf']),title:z.string().optional(),source:z.string().url().optional(),credit:z.string().optional(),date:z.string().optional(),license:z.string().optional(),illustrative:z.boolean().default(false)});
export const components=['title','archive','newspaper','board','map','chart','stickman','three','video','quote','endcard'] as const;
const ease=z.enum(['linear','easeIn','easeOut','easeInOut']);
export const keySchema=z.object({at:num.min(0),value:num,ease:ease.default('linear')});
const layerSchema=z.object({type:z.enum(['image','video','text','shape']),asset:z.string().optional(),text:z.string().optional(),x:num.default(.5),y:num.default(.5),width:num.default(.8),height:num.default(.8),opacity:num.min(0).max(1).default(1),rotation:num.default(0),keyframes:z.record(z.string(),z.array(keySchema)).default({})});
const eventSchema=z.object({at:num.min(0).optional(),word:z.string().optional(),effect:z.enum(['fire','flash','fog','dust','impact','glitch','rain','snow','water']),duration:num.positive().default(1.5)}).refine(e=>e.at!==undefined||e.word,'Event requires at or word');
export const sceneSchema=z.object({id:z.string().regex(/^[a-zA-Z0-9_-]+$/),start:num.min(0),duration:num.positive(),component:z.enum(components),title:z.string().default(''),eyebrow:z.string().default(''),description:z.string().default(''),narration:z.string().default(''),asset:z.string().optional(),assets:z.array(z.string()).default([]),credit:z.string().optional(),palette:z.enum(['amber','blue','gray','green']).default('amber'),transition:z.enum(['cut','fade','wipe']).default('fade'),transitionSeconds:num.min(0).max(3).default(.35),effect:z.enum(['none','grain','fire','fog','dust','glitch','rain','snow','water']).default('grain'),layers:z.array(layerSchema).default([]),events:z.array(eventSchema).default([]),params:z.record(z.string(),z.unknown()).default({})});
export const trackSchema=z.object({asset:z.string(),start:num.min(0).default(0),end:num.positive().optional(),volume:num.min(0).max(2).default(1),role:z.enum(['narration','music','sfx','mix']).default('mix'),fadeIn:num.min(0).default(0),fadeOut:num.min(0).default(0),pan:num.min(-1).max(1).default(0)});
export const projectSchema=z.object({id:z.string().regex(/^[A-Za-z0-9_-]+$/),title:z.string(),width:z.number().int().min(240).max(7680),height:z.number().int().min(240).max(7680),fps:z.union([z.literal(24),z.literal(25),z.literal(30),z.literal(60)]),duration:num.positive().max(7200),scenes:z.array(sceneSchema).min(1),assets:z.array(assetSchema).default([]),words:z.array(wordSchema).default([]),audio:z.array(trackSchema).default([]),captions:z.object({enabled:z.boolean().default(true),fontSize:num.positive().default(40),color:z.string().default('#f8ecce'),highlight:z.string().default('#ffcc6f'),maxWords:z.number().int().min(1).max(15).default(7)}).default({enabled:true,fontSize:40,color:'#f8ecce',highlight:'#ffcc6f',maxWords:7}),alignment:z.enum(['verified','estimated','none']).default('none'),notes:z.array(z.string()).default([])}).superRefine((p,ctx)=>{
 const ids=new Set<string>(),a=new Set(p.assets.map(x=>x.id));
 if(a.size!==p.assets.length)ctx.addIssue({code:'custom',path:['assets'],message:'Duplicate asset IDs'});
 for(const s of p.scenes){
  if(ids.has(s.id))ctx.addIssue({code:'custom',path:['scenes'],message:'Duplicate scene ID: '+s.id});ids.add(s.id);
  if(s.start+s.duration>p.duration+.001)ctx.addIssue({code:'custom',path:['scenes'],message:'Scene outside duration: '+s.id});
  for(const id of [s.asset,...s.assets,...s.layers.map(l=>l.asset)].filter(Boolean))if(!a.has(id!))ctx.addIssue({code:'custom',path:['scenes'],message:'Missing asset reference: '+id});
 }
 for(const t of p.audio)if(!a.has(t.asset)||t.start>=p.duration)ctx.addIssue({code:'custom',path:['audio'],message:'Invalid audio track: '+t.asset});
 for(let i=0;i<p.words.length;i++)if(p.words[i].end>p.duration+.001||(i&&p.words[i].start<p.words[i-1].start))ctx.addIssue({code:'custom',path:['words',i],message:'Unsorted or outside timeline'});
});
export type Project=z.infer<typeof projectSchema>;export type Scene=z.infer<typeof sceneSchema>;export type Asset=z.infer<typeof assetSchema>;export type Word=z.infer<typeof wordSchema>;export type Keyframe=z.infer<typeof keySchema>;
export const parseProject=(v:unknown)=>projectSchema.parse(v);
export const frames=(seconds:number,fps:number)=>Math.round(seconds*fps);
export const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export const smooth=(t:number,mode:string)=>mode==='easeIn'?t*t:mode==='easeOut'?1-(1-t)**2:mode==='easeInOut'?t*t*(3-2*t):t;
export function interpolateKeys(keys:Keyframe[],time:number,fallback=0){
 if(!keys.length)return fallback;const sorted=[...keys].sort((a,b)=>a.at-b.at);
 if(time<=sorted[0].at)return sorted[0].value;
 for(let i=1;i<sorted.length;i++){let a=sorted[i-1],b=sorted[i];if(time<=b.at)return lerp(a.value,b.value,smooth(clamp((time-a.at)/(b.at-a.at||1)),b.ease));}
 return sorted.at(-1)!.value;
}
export function splitScene(p:Project,id:string,at:number):Project{
 const s=p.scenes.find(s=>s.id===id);if(!s||at<=s.start||at>=s.start+s.duration)throw Error('Split must be inside scene');
 const cut=at-s.start;return parseProject({...p,scenes:p.scenes.flatMap(x=>x.id!==id?[x]:[{...x,duration:cut,events:x.events.filter(e=>e.at===undefined||e.at<cut)},{...x,id:id+'-b',start:at,duration:x.duration-cut,events:x.events.filter(e=>e.at===undefined||e.at>=cut).map(e=>({...e,at:e.at===undefined?undefined:e.at-cut}))}])});
}
export const activeScenes=(p:Project,frame:number)=>p.scenes.filter(s=>frame>=frames(s.start,p.fps)&&frame<frames(s.start+s.duration,p.fps));
export function eventTime(p:Project,s:Scene,e:Scene['events'][number]){if(e.at!==undefined)return e.at;const word=e.word?.toLowerCase().replace(/[^a-z0-9]/g,'');const w=p.words.find(w=>w.start>=s.start&&w.start<s.start+s.duration&&w.text.toLowerCase().replace(/[^a-z0-9]/g,'')===word);return w?w.start-s.start:Infinity}
export const registry=components.map(id=>({id,description:id.replaceAll('-',' ')}));
