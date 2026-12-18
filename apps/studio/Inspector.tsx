import React,{useEffect,useState} from 'react';
import type {Project,Scene} from '../../packages/timeline/index.ts';
import {applyShot,shotPrompt} from '../../packages/timeline/director.ts';
import {captionGroups} from '../../packages/subtitles/index.ts';

type Props={s:Scene,p:Project,time:number,track:string,update:(x:Partial<Scene>)=>void,change:(x:Project)=>void,focus:(id:string)=>void};
export function Inspector({s,p,time,track,update,change,focus}:Props){
 const d=s.direction;
 const direct=(v:Scene['direction'])=>update({direction:{...d,...v}});
 const index=Number(track.split('-')[1]);
 const layer=s.layers[index],a=p.audio[index];
 const range=(label:string,val:number,min:number,max:number,set:(n:number)=>void,step=.01)=>
  <label>{label} · {Number(val.toFixed(2))}<input type="range" min={min} max={max} step={step} value={val} onChange={e=>set(+e.target.value)}/></label>;
 if(track.startsWith('audio')&&a){
  const patch=(x:Partial<typeof a>)=>change({...p,audio:p.audio.map(t=>t===a?{...a,...x}:t)});
  return <><div className="scene-badge">{a.role} · {a.asset}</div>
   {range('Volume %',a.volume*100,0,200,x=>patch({volume:x/100}),1)}
   {range('Fade in (s)',a.fadeIn,0,Math.min(15,(a.end??p.duration)-a.start),x=>patch({fadeIn:x}),.1)}
   {range('Fade out (s)',a.fadeOut,0,Math.min(15,(a.end??p.duration)-a.start),x=>patch({fadeOut:x}),.1)}
   <small>{a.start.toFixed(2)} – {(a.end??p.duration).toFixed(2)} s · Source offset {(a.trim??0).toFixed(2)} s</small></>;
 }
 if(track.startsWith('overlay')&&layer){
  const patch=(x:Partial<typeof layer>)=>update({layers:s.layers.map(l=>l===layer?{...l,...x}:l)});
  const reorder=(delta:number)=>{
   const list=[...s.layers];list.splice(index,1);list.splice(index+delta,0,layer);update({layers:list});focus('overlay-'+(index+delta));
  };
  return <><div className="scene-badge">Layer {index+1} · {s.id}</div>
   <label>Source<select value={layer.asset?'asset:'+layer.asset:layer.type} onChange={e=>{
    const v=e.target.value,asset=p.assets.find(a=>'asset:'+a.id===v);
    patch({type:asset?asset.kind as 'image'|'video':v as 'text'|'shape',asset:asset?.id,text:v==='text'?'New text':undefined});
   }}><option value="text">Text</option><option value="shape">Rectangle</option>{p.assets.filter(a=>['image','video'].includes(a.kind)).map(a=><option value={'asset:'+a.id} key={a.id}>{a.title||a.id}</option>)}</select></label>
   {layer.type==='text'&&<label>Layer text<input value={layer.text??''} onChange={e=>patch({text:e.target.value})}/></label>}
   {(['opacity','x','y','width','height','rotation'] as const).map(k=><React.Fragment key={k}>{range(k,layer[k],k==='rotation'?-180:0,k==='rotation'?180:1,v=>patch({[k]:v}),k==='rotation'?1:.01)}</React.Fragment>)}
   <div className="two"><button disabled={index===s.layers.length-1} onClick={()=>reorder(1)}>Raise</button><button disabled={!index} onClick={()=>reorder(-1)}>Lower</button></div>
   <button onClick={()=>{update({layers:s.layers.filter(l=>l!==layer)});focus('picture')}}>Remove layer</button></>;
 }
 if(track==='captions'){
  const groups=captionGroups(p.words,p.captions.maxWords);
  const group=groups.find(g=>g.at(-1)!.end>time)??groups.at(-1);
  return <><div className="scene-badge">Captions · {p.alignment}</div>
   {range('Font size',p.captions.fontSize,16,120,v=>change({...p,captions:{...p.captions,fontSize:v}}),1)}
   {range('Words per line',p.captions.maxWords,1,15,v=>change({...p,captions:{...p.captions,maxWords:v}}),1)}
   {group?.map((w,i)=><label key={i}>{w.start.toFixed(2)} s<input value={w.text} onChange={e=>change({...p,words:p.words.map(word=>w===word?{...w,text:e.target.value}:word)})}/></label>)}</>;
 }
 return <><div className="scene-badge">{track==='picture'?s.component:track} · {s.id}</div>
  {s.component==='three'&&<><label>3D reconstruction<select value={String(s.params.mode??'orbit')} onChange={e=>update({params:{...s.params,mode:e.target.value}})}><option value="orbit">Lunar orbit</option><option value="surface">Lunar surface</option></select></label>
  <label>Final 3D renderer<select value={d?.backend??'three'} onChange={e=>direct({backend:e.target.value as 'three'|'blender'})}><option value="blender">Blender Python · Cycles</option><option value="three">Three.js</option></select><small>Three.js preview · Remotion composition</small></label>
  {range('Vertical FOV (°)',d?.lens??42,22,80,lens=>direct({lens}),1)}</>}
  {(track==='camera'||s.component==='three')&&<><label>Camera move<select value={d?.move??'static'} onChange={e=>direct({move:e.target.value as NonNullable<typeof d>['move']})}>{['static','push','pull','pan-left','pan-right'].map(x=><option key={x}>{x}</option>)}</select></label>
   {range('Move strength',d?.strength??.16,0,.6,strength=>direct({strength}))}
   {range('Light',d?.light??1,.1,3,light=>direct({light}))}</>}
  {track==='fx'&&<><label>Visual effect<select value={s.effect} onChange={e=>update({effect:e.target.value as Scene['effect']})}>{['none','grain','fire','fog','dust','glitch','rain','snow','water'].map(x=><option key={x}>{x}</option>)}</select></label>
   {s.events.map((ev,i)=><small key={i}>{ev.effect} · {ev.word||ev.at+' s'} · {ev.duration}s</small>)}</>}
 </>;
}
export function Director({s,api,update,close}:{s:Scene,api:boolean,update:Props['update'],close:()=>void}){
 const [request,setRequest]=useState('Slow push toward the subject with subtle film grain and a fade in.');
 const [json,setJson]=useState('{"move":"push","strength":0.12,"effect":"grain","transition":"fade"}');
 const [models,list]=useState<string[]>([]),[model,choose]=useState(''),[msg,say]=useState(''),[busy,wait]=useState(false);
 useEffect(()=>{if(api)fetch('/api/direct/models').then(r=>r.json()).then(m=>{if(Array.isArray(m)&&m.length){list(m);choose(m[0])}}).catch(()=>{})},[api]);
 const run=async()=>{
  wait(true);say('Directing shot…');
  try{
   const r=await fetch('/api/direct',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scene:s,request,model})});
   const result=await r.json();if(!r.ok)throw Error(result.error);
   applyShot(s,result);setJson(JSON.stringify(result,null,2));say('Review the proposed settings before applying.');
  }catch(e){say(String(e).slice(0,180))}finally{wait(false)}
 };
 return <div className="modal-back"><div className="modal director" role="dialog" aria-label="Shot director">
  <div className="panel-heading">Shot director · {s.id}<button onClick={close}>×</button></div>
  <div className="fields">
   <label>Direction<textarea value={request} onChange={e=>{setRequest(e.target.value);setJson('');say('')}}/></label>
   {model?<div className="two"><select value={model} onChange={e=>choose(e.target.value)}>{models.map(m=><option key={m}>{m}</option>)}</select><button disabled={busy} onClick={run}>Ask local LLM</button></div>:
   <small>Copy the shot prompt to your LLM and paste its JSON below. Local studio can connect directly to Ollama.</small>}
   <button onClick={async()=>{try{await navigator.clipboard.writeText(shotPrompt(s,request));say('Shot prompt copied.')}catch{window.prompt('Copy the prompt',shotPrompt(s,request))}}}>Copy shot prompt</button>
   <label>Shot settings · editable JSON<textarea value={json} placeholder="Paste shot JSON" onChange={e=>setJson(e.target.value)}/></label>
   <small>Only camera, light, transition and effect settings can change. All frames are rendered by the graphics engine.</small>
  </div>
  <div className="modal-actions"><span>{msg}</span><button disabled={busy||!json} className="primary" onClick={()=>{try{update(applyShot(s,JSON.parse(json)));close()}catch(e){say(String(e).slice(0,160))}}}>Apply to scene</button></div>
 </div></div>;
}
