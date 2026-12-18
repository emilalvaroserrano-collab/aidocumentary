import {z} from 'zod';
const num = z.number().finite();
export const wordSchema = z.object({text:z.string(),start:num.min(0),end:num.min(0)}).refine(w=>w.end>w.start,'Word end must exceed start');
export const assetSchema=z.object({id:z.string(),path:z.string(),kind:z.enum(['image','video','audio','gltf']),title:z.string().optional(),source:z.string().url().optional(),credit:z.string().optional(),date:z.string().optional(),license:z.string().optional(),illustrative:z.boolean().default(false)});
export const components=['title','archive','newspaper','board','map','chart','stickman','three','video','quote','endcard'] as const;
const ease=z.enum(['linear','easeIn','easeOut','easeInOut']);
export const keySchema=z.object({at:num.min(0),value:num,ease:ease.default('linear')});
const windowSchema=z.object({from:num.min(0),to:num.positive()}).refine(w=>w.to>w.from,'Out must follow in');
export const directionSchema=z.object({
 move:z.enum(['static','push','pull','pan-left','pan-right']).optional(),
 strength:num.min(0).max(.6).optional(),
 light:num.min(.1).max(3).optional(),
 lens:num.min(22).max(80).optional(),
 backend:z.enum(['three','blender']).optional()
});
const layerSchema=z.object({window:windowSchema.optional(),type:z.enum(['image','video','text','shape']),asset:z.string().optional(),text:z.string().optional(),x:num.default(.5),y:num.default(.5),width:num.default(.8),height:num.default(.8),opacity:num.min(0).max(1).default(1),rotation:num.default(0),keyframes:z.record(z.string(),z.array(keySchema)).default({})});
const eventSchema=z.object({at:num.min(0).optional(),word:z.string().optional(),effect:z.enum(['fire','flash','fog','dust','impact','glitch','rain','snow','water']),duration:num.positive().default(1.5)}).refine(e=>e.at!==undefined||e.word,'Event requires at or word');
export const sceneSchema=z.object({
 direction:directionSchema.optional(),
 titles:windowSchema.optional(),fx:windowSchema.optional(),id:z.string().regex(/^[a-zA-Z0-9_-]+$/),start:num.min(0),duration:num.positive(),offset:num.min(0).default(0),span:num.positive().optional(),component:z.enum(components),title:z.string().default(''),eyebrow:z.string().default(''),description:z.string().default(''),narration:z.string().default(''),asset:z.string().optional(),assets:z.array(z.string()).default([]),credit:z.string().optional(),palette:z.enum(['amber','blue','gray','green']).default('amber'),transition:z.enum(['cut','fade','wipe']).default('fade'),transitionSeconds:num.min(0).max(3).default(.35),effect:z.enum(['none','grain','fire','fog','dust','glitch','rain','snow','water']).default('grain'),layers:z.array(layerSchema).default([]),events:z.array(eventSchema).default([]),params:z.record(z.string(),z.unknown()).default({})});
export const trackSchema=z.object({trim:num.min(0).optional(),asset:z.string(),start:num.min(0).default(0),end:num.positive().optional(),volume:num.min(0).max(2).default(1),role:z.enum(['narration','music','sfx','mix']).default('mix'),fadeIn:num.min(0).default(0),fadeOut:num.min(0).default(0),pan:num.min(-1).max(1).default(0)});
export const projectSchema=z.object({hiddenTracks:z.array(z.string()).optional(),id:z.string().regex(/^[A-Za-z0-9_-]+$/),title:z.string(),width:z.number().int().min(240).max(7680),height:z.number().int().min(240).max(7680),fps:z.union([z.literal(24),z.literal(25),z.literal(30),z.literal(60)]),duration:num.positive().max(7200),scenes:z.array(sceneSchema).min(1),assets:z.array(assetSchema).default([]),words:z.array(wordSchema).default([]),audio:z.array(trackSchema).default([]),captions:z.object({enabled:z.boolean().default(true),fontSize:num.positive().default(40),color:z.string().default('#f8ecce'),highlight:z.string().default('#ffcc6f'),maxWords:z.number().int().min(1).max(15).default(7)}).default({enabled:true,fontSize:40,color:'#f8ecce',highlight:'#ffcc6f',maxWords:7}),badge:z.string().default(''),alignment:z.enum(['verified','refined','estimated','none']).default('none'),notes:z.array(z.string()).default([])}).superRefine((p,ctx)=>{
 const ids=new Set<string>(),a=new Set(p.assets.map(x=>x.id));
 if(a.size!==p.assets.length)ctx.addIssue({code:'custom',path:['assets'],message:'Duplicate asset IDs'});
 for(const s of p.scenes){
  if(ids.has(s.id))ctx.addIssue({code:'custom',path:['scenes'],message:'Duplicate scene ID: '+s.id});ids.add(s.id);
  if(s.start+s.duration>p.duration+.001)ctx.addIssue({code:'custom',path:['scenes'],message:'Scene outside duration: '+s.id});
  for(const id of [s.asset,...s.assets,...s.layers.map(l=>l.asset)].filter(Boolean))if(!a.has(id!))ctx.addIssue({code:'custom',path:['scenes'],message:'Missing asset reference: '+id});
 }
 for(const t of p.audio)if(!a.has(t.asset)||t.start>=p.duration||(t.end!==undefined&&t.end<=t.start))ctx.addIssue({code:'custom',path:['audio'],message:'Invalid audio track: '+t.asset});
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
export const sceneTime=(frame:number,fps:number,s:Scene)=>frame/fps+s.offset;
export const sceneSpan=(s:Scene)=>s.span??s.duration;
/** Split a scene at absolute time `at`. Both halves share one continuous scene clock (offset/span), so camera,
 *  keyframes, Ken Burns and word/time events are unchanged by the split; only the fade-in is dropped on the second half. */
export function splitScene(p:Project,id:string,at:number):Project{
 const s=p.scenes.find(s=>s.id===id);if(!s||at<=s.start||at>=s.start+s.duration)throw Error('Split must be inside scene');
 const cut=at-s.start,end=s.start+s.duration;let newId=id+'-b';for(let n=2;p.scenes.some(x=>x.id===newId);n++)newId=id+'-b'+n;
 const words=(a:number,b:number)=>p.words.filter(w=>w.start>=a&&w.start<b).map(w=>w.text).join(' ');const timed=p.words.some(w=>w.start>=s.start&&w.start<end);
 const first={...s,duration:cut,span:sceneSpan(s),narration:timed?words(s.start,at):s.narration,events:s.events.filter(e=>e.at===undefined||e.at<s.offset+cut)};
 const second={...s,id:newId,start:at,duration:s.duration-cut,offset:s.offset+cut,span:sceneSpan(s),transition:'cut' as const,narration:timed?words(at,end):'',events:s.events.filter(e=>e.at===undefined||e.at+e.duration>s.offset+cut)};
 return parseProject({...p,scenes:p.scenes.flatMap(x=>x.id!==id?[x]:[first,second])});
}
export const activeScenes=(p:Project,frame:number)=>p.scenes.filter(s=>frame>=frames(s.start,p.fps)&&frame<frames(s.start+s.duration,p.fps));
export function eventTime(p:Project,s:Scene,e:Scene['events'][number]){if(e.at!==undefined)return e.at;const word=e.word?.toLowerCase().replace(/[^a-z0-9]/g,'');const origin=s.start-s.offset,w=p.words.find(w=>w.start>=origin&&w.start<origin+sceneSpan(s)&&w.text.toLowerCase().replace(/[^a-z0-9]/g,'')===word);return w?w.start-s.start+s.offset:Infinity}
export type ParamInfo={type:'string'|'number'|'string[]'|'number[]'|'boolean';description:string;default?:unknown};
export type ComponentInfo={id:typeof components[number];description:string;bestFor:string;asset:'required'|'optional'|'none';assets?:string;params:Record<string,ParamInfo>;notes?:string};
/** Agent-facing catalogue. Every parameter listed here is actually read by the renderer (see tests/registry.test.ts). */
export const registry:ComponentInfo[]=[
 {id:'title',description:'Opening title card: large serif title over a Ken Burns archival backdrop (star field if no asset).',bestFor:'Film opening, chapter openers',asset:'optional',params:{position:{type:'string',description:'CSS object-position of the backdrop image',default:'center'}}},
 {id:'archive',description:'Full-bleed archival photo with slow Ken Burns motion and a framed inset of the same photo.',bestFor:'Real historical photographs with attribution',asset:'required',params:{position:{type:'string',description:'CSS object-position of the backdrop image',default:'center'}},notes:'Credit/date are printed automatically from the asset; set asset.illustrative=true for recreations.'},
 {id:'newspaper',description:'Illustrative newspaper/document layout with typewriter headline and highlighted body.',bestFor:'Headlines, announcements, documents',asset:'none',params:{masthead:{type:'string',description:'Top-left masthead text',default:'NEWS REPORT'},date:{type:'string',description:'Top-right date text',default:''}},notes:'Always labelled "ILLUSTRATIVE DOCUMENT · NOT AN ORIGINAL RECORD"; do not use to imply an authentic record.'},
 {id:'board',description:'Investigation board: up to three pinned photos with captions and string.',bestFor:'People, evidence, relationships',asset:'none',assets:'scene.assets: 1-3 image asset IDs (title/credit shown on each card)',params:{}},
 {id:'map',description:'Animated route between two bodies/places with a moving marker.',bestFor:'Journeys and trajectories (schematic)',asset:'none',params:{fromLabel:{type:'string',description:'Label under the origin',default:'ORIGIN'},toLabel:{type:'string',description:'Label under the destination',default:'DESTINATION'},caption:{type:'string',description:'Top caption',default:'ILLUSTRATIVE ROUTE · NOT TO SCALE'}},notes:'Geometry is a fixed schematic arc (origin left, destination right), not geographic data.'},
 {id:'chart',description:'Animated bar chart with value and label per bar.',bestFor:'Simple comparisons and counts',asset:'none',params:{values:{type:'number[]',description:'Bar values (positive)',default:[16,20,24]},labels:{type:'string[]',description:'One label per bar',default:['Launch','Landing','Return']}}},
 {id:'stickman',description:'Minimal 2D walking figure on a ground line.',bestFor:'Simple illustrative action beats',asset:'none',params:{}},
 {id:'three',description:'Procedural Three.js scene: Earth-Moon style orbit or a lunar-surface walk, optional GLB model.',bestFor:'Illustrative 3D reconstructions',asset:'none',params:{mode:{type:'string',description:"'orbit' or 'surface'",default:'orbit'},modelAsset:{type:'string',description:"ID of a kind:'gltf' asset to show instead of the built-in craft"},flame:{type:'boolean',description:'Reserved: engine flame on the built-in craft'}},notes:'Always labelled "ILLUSTRATIVE 3D SCHEMATIC · NOT TO SCALE". Slowest component to render.'},
 {id:'video',description:'Muted source footage, full frame, played once from its start (no looping).',bestFor:'Licensed or authorised footage',asset:'required',assets:'asset.kind must be video',params:{}},
 {id:'quote',description:'Large serif quote/text card over the star field.',bestFor:'Quotations, statements',asset:'none',params:{},notes:'Put the quote in scene.title and attribution in scene.description.'},
 {id:'endcard',description:'Closing title over a full-bleed backdrop (no inset).',bestFor:'Final statement and credits line',asset:'optional',params:{position:{type:'string',description:'CSS object-position of the backdrop image',default:'center'}}},
];

