import React,{useState,useRef,useMemo,useEffect} from 'react';
import {activeScenes,clamp,frames,splitScene,eventTime,type Project,type Scene} from '../../packages/timeline/index.ts';
import {captionGroups} from '../../packages/subtitles/index.ts';

const icons={
 previous:'M5 5v14M19 5L8 12l11 7z',next:'M19 5v14M5 5l11 7-11 7z',
 layers:'M2 8l10-5 10 5-10 5z M2 12l10 5 10-5M2 16l10 5 10-5',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 off:'M3 3l18 18M2 12q2-3 4-4m4-3q7-1 12 7l-3 4m-4 2Q8 21 2 12',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
 undo:'M8 5l-5 5 5 5M4 10h10q7 0 7 9',redo:'M16 5l5 5-5 5M20 10H10q-7 0-7 9',
 cut:'M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 8l13 12M8 16L21 4',
 camera:'M2 6h13v12H2zM15 10l7-4v12l-7-4z',cube:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',
 text:'M4 8V4h16v4M12 5v15M8 20h8',picture:'M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M16 8h1',
 fx:'M10 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM19 2v6m-3-3h6',
 cc:'M2 5h20v14H2zM10 10q-5-3-5 2t5 2M19 10q-5-3-5 2t5 2',
 wave:'M3 9v6M7 5v14M12 2v20M17 7v10M21 10v4',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 fit:'M4 4v16M20 4v16M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3',
 director:'M3 9h18v12H3zM3 9L2 5l18-3 1 4zM7 5l3 3M13 4l3 3M10 13l5 2-5 3z'
};
export function Icon({name}:{name:keyof typeof icons}){
 return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={icons[name]}/></svg>;
}
export const tc=(frame:number,fps:number)=>[Math.floor(frame/fps/60),Math.floor(frame/fps)%60,frame%fps].map(n=>String(n).padStart(2,'0')).join(':');
const pct=(v:number)=>v*100+'%';
const Wave=React.memo(function Wave({src,trim,len}:{src:string,trim:number,len:number}){
 const [data,set]=useState<AudioBuffer>();
 useEffect(()=>{
  if(!src||!window.AudioContext)return;
  let alive=true;
  const ctx=new AudioContext();
  fetch(src).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>{if(alive)set(b)}).catch(()=>{}).finally(()=>ctx.close());
  return ()=>{alive=false};
 },[src]);
 const path=useMemo(()=>{
  if(!data)return '';
  const x=data.getChannelData(0),rate=data.sampleRate,n=680;
  return Array.from({length:n},(_,i)=>{
   let peak=0;
   const end=Math.min(x.length,(trim+len*(i+1)/n)*rate);
   for(let k=Math.floor((trim+len*i/n)*rate);k<end;k+=Math.max(1,Math.floor(len*rate/n/250)))peak=Math.max(peak,Math.abs(x[k]));
   const h=Math.ceil(Math.sqrt(peak)*48);
   return 'M'+i+' '+(50-h)+'v'+(h*2);
  }).join('');
 },[data,trim,len]);
 return <svg className="peaks" viewBox="0 0 680 100" preserveAspectRatio="none"><path d={path} stroke="currentColor" strokeWidth=".74"/></svg>;
});
type Props={p:Project,scene:Scene,frame:number,track:string,change:(p:Project)=>void,seek:(f:number)=>void,
 focus:(id:string,s?:Scene)=>void,history:(d:number)=>void,undo:boolean,redo:boolean,notice:(msg:string)=>void,asset:(path:string)=>string};
type Clip={start:number,end:number,label:string,scene?:Scene,src?:string,body?:React.ReactNode};
type Lane={id:string,name:string,icon:keyof typeof icons,color:string,clips:Clip[]};
export function Timeline({p,scene,frame,track,change,seek,focus,history,undo,redo,notice,asset}:Props){
 const [zoom,setZoom]=useState(1),[locks,lock]=useState<string[]>([]);
 const view=useRef<HTMLDivElement>(null),ruler=useRef<HTMLDivElement>(null);
 const total=frames(p.duration,p.fps);
 const rows=useMemo(()=>{
  const rows:Lane[]=[];
  const add=(id:string,name:string,icon:Lane['icon'],color:string,clips:Clip[])=>rows.push({id,name,icon,color,clips});
  const sceneClips=(label:(s:Scene)=>string,id:string,filter=(s:Scene)=>true)=>p.scenes.filter(filter).flatMap(s=>{
   const window=id==='titles'?s.titles:id==='fx'?s.fx:id.startsWith('overlay')?s.layers[+id.slice(8)]?.window:undefined;
   const start=s.start+Math.max(0,(window?.from??0)-s.offset);
   const end=s.start+Math.min(s.duration,(window?.to??Infinity)-s.offset);
   if(start>=end)return [];
   const photo=p.assets.find(a=>a.id===(s.asset||s.assets[0])&&a.kind==='image');
   return [{scene:s,start,end,label:label(s),src:id==='picture'&&photo?asset(photo.path):undefined,
    body:id==='fx'?s.events.map((e,i)=>{
     const pos=(s.start+eventTime(p,s,e)-s.offset-start)/(end-start);
     return pos>=0&&pos<1?<i key={i} className="event" style={{left:pct(pos)}} title={e.effect}/>:null;
    }):null}];
  });
  add('captions','Captions','cc','#b098f6',captionGroups(p.words,p.captions.maxWords).map(g=>({start:g[0].start,end:g.at(-1)!.end,label:g.map(w=>w.text).join(' ')})));
  add('titles','Titles','text','#f0b75f',sceneClips(s=>s.title||s.eyebrow,'titles'));
  add('fx','Effects','fx','#e488be',sceneClips(s=>s.effect+(s.events.length?'  +'+s.events.length:''),'fx'));
  for(let i=Math.max(...p.scenes.map(s=>s.layers.length))-1;i>=0;i--){
   const id='overlay-'+i;
   add(id,'Layer '+(i+1),'layers','#f2956e',sceneClips(s=>s.layers[i].text||s.layers[i].asset||s.layers[i].type,id,s=>!!s.layers[i]));
  }
  add('camera','Camera','camera','#66c7d3',sceneClips(s=>s.direction?.move&&s.direction.move!=='static'?s.direction.move:s.component==='three'?'3D rig':['archive','title','endcard'].includes(s.component)?'Ken Burns':'Static','camera'));
  add('three','3D scenes','cube','#60d6ba',sceneClips(s=>(s.direction?.backend==='blender'?'Blender':'Three.js')+' · '+(s.params.mode==='surface'?'Surface':'Orbit'),'three',s=>s.component==='three'));
  add('picture','Picture','picture','#729fe9',sceneClips(s=>s.component,'picture',s=>s.component!=='three'));
  p.audio.forEach((a,i)=>{
   const src=p.assets.find(x=>x.id===a.asset)?.path;
   const end=Math.min(a.end??p.duration,p.duration);
   add('audio-'+i,a.role==='mix'?'Master mix':a.role,'wave','#66d69a',[{start:a.start,end,label:a.asset,body:src?<Wave src={asset(src)} trim={a.trim??0} len={end-a.start}/>:null}]);
  });
  return rows;
 },[p,asset]);
 const off=(id:string)=>id==='captions'?!p.captions.enabled:p.hiddenTracks?.includes(id);
 const toggle=(id:string)=>change(id==='captions'?{...p,captions:{...p.captions,enabled:!p.captions.enabled}}:
  {...p,hiddenTracks:off(id)?p.hiddenTracks?.filter(x=>x!==id):[...p.hiddenTracks??[],id]});
 function position(x:number){
  const r=ruler.current!.getBoundingClientRect();
  return clamp(Math.round((x-r.left)/r.width*total),0,total-1);
 }
 function scrub(e:React.PointerEvent){
  if(e.button!==0)return;
  seek(position(e.clientX));
  const move=(ev:PointerEvent)=>seek(position(ev.clientX));
  const stop=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);window.removeEventListener('pointercancel',stop)};
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop);
 }
 function drag(e:React.PointerEvent<HTMLButtonElement>,id:string,c:Clip){
  e.stopPropagation();
  if(e.button!==0)return;
  const el=e.currentTarget,s=c.scene,edge=(e.target as HTMLElement).dataset.edge;
  const start=frames(c.start,p.fps),end=frames(c.end,p.fps),width=ruler.current!.getBoundingClientRect().width;
  const base=id==='picture'||id==='three',audio=id.startsWith('audio-'),i=Number(id.split('-')[1]);
  const min=base||audio?0:frames(s?.start??0,p.fps),max=base||audio?total:frames(s?s.start+s.duration:p.duration,p.fps);
  const trim=frames(audio?p.audio[i].trim??0:s?.offset??0,p.fps);
  let a=start,b=end,dragged=false;
  seek(clamp(position(e.clientX),start,Math.max(end-1,start)));focus(id,s);
  if(locks.includes(id)||id==='captions'||id==='camera')return;
  const move=(ev:PointerEvent)=>{
   if(Math.abs(ev.clientX-e.clientX)<3&&!dragged)return;
   dragged=true;
   const d=Math.round((ev.clientX-e.clientX)/width*total);
   if(edge==='in')a=clamp(start+d,base||audio?Math.max(0,start-trim):min,end-1);
   else if(edge==='out')b=clamp(end+d,start+1,max);
   else {a=clamp(start+d,min,max-(end-start));b=a+end-start}
   el.style.left=pct(a/total);el.style.width=pct((b-a)/total);
   notice(tc(a,p.fps)+' – '+tc(b,p.fps)+'  ·  '+(b-a)+' frames');
  };
  const stop=(ev:PointerEvent)=>{
   window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);window.removeEventListener('pointercancel',stop);
   el.style.left=pct(c.start/p.duration);el.style.width=pct((c.end-c.start)/p.duration);
   if(ev.type==='pointercancel'||(a===start&&b===end))return;
   const offset=(trim+(edge==='in'?a-start:0))/p.fps;
   if(audio)change({...p,audio:p.audio.map((t,n)=>n===i?{...t,start:a/p.fps,end:b/p.fps,trim:offset}:t)});
   else if(s){
    const w={from:Math.max(0,a/p.fps-s.start+s.offset),to:b/p.fps-s.start+s.offset};
    const patch=base?{start:a/p.fps,duration:(b-a)/p.fps,offset,span:s.span??s.duration}:
      id.startsWith('overlay')?{layers:s.layers.map((l,n)=>n===i?{...l,window:w}:l)}:{[id]:w};
    change({...p,scenes:p.scenes.map(x=>x===s?{...s,...patch}:x)});
   }
   seek(edge==='out'?b-1:a);focus(id,s);
  };
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop);
 }
 function split(){
  const s=activeScenes(p,frame).at(-1);
  if(!s||locks.includes(s.component==='three'?'three':'picture'))return notice('Select an unlocked shot at the playhead.');
  try{const next=splitScene(p,s.id,frame/p.fps);change(next);focus(s.component==='three'?'three':'picture',activeScenes(next,frame).at(-1))}
  catch{notice('Place the playhead inside a scene to split it.')}
 }
 function overlay(){
  const id='overlay-'+scene.layers.length;
  const layer:Scene['layers'][number]={type:'text',text:'New text',x:.5,y:.68,width:.8,height:.2,opacity:1,rotation:0,keyframes:{}};
  change({...p,scenes:p.scenes.map(x=>x===scene?{...x,layers:[...x.layers,layer]}:x)});
  if(!activeScenes(p,frame).includes(scene))seek(frames(scene.start,p.fps));
  focus(id,scene);
 }
 const ticks=Math.min(160,Math.max(1,Math.round(10*zoom)));
 useEffect(()=>{
  const v=view.current,r=ruler.current;if(!v||!r)return;
  const x=frame/total*r.offsetWidth,visible=v.clientWidth-r.offsetLeft;
  if(x<v.scrollLeft||x>v.scrollLeft+visible)v.scrollLeft=Math.max(0,x-visible*.25);
 },[frame,zoom,total]);
 return <section className="timeline" aria-label="Multitrack timeline">
  <div className="tools"><b><Icon name="layers"/> Timeline</b>
   <button title="Undo" disabled={!undo} onClick={()=>history(-1)}><Icon name="undo"/></button>
   <button title="Redo" disabled={!redo} onClick={()=>history(1)}><Icon name="redo"/></button>
   <button title="Split at playhead" onClick={split}><Icon name="cut"/><span>Split</span></button>
   <button title="Add layer" onClick={overlay}><Icon name="plus"/>Layer</button>
   <small>Drag clips or trim their edges</small>
   <button title="Zoom out" disabled={zoom<=1} onClick={()=>setZoom(zoom/2)}><Icon name="minus"/></button>
   <output>{zoom}×</output>
   <button title="Zoom in" disabled={zoom>=16} onClick={()=>setZoom(zoom*2)}><Icon name="plus"/></button>
   <button title="Fit timeline" onClick={()=>{setZoom(1);view.current!.scrollLeft=0}}><Icon name="fit"/></button>
  </div>
  <div className="lanes" ref={view}>
   <div className="sheet" style={{width:'calc(var(--labels) + (100% - var(--labels)) * '+zoom+')',minWidth:zoom*710}}>
    <div className="lane scale"><div className="laneName">{tc(frame,p.fps)}</div>
     <div className="rail" ref={ruler} onPointerDown={scrub} title="Scrub timeline">
      {Array.from({length:ticks},(_,i)=><span key={i} style={{left:pct(i/ticks),width:pct(1/ticks)}}>{tc(Math.round(total*i/ticks),p.fps).slice(0,p.duration<ticks?8:5)}</span>)}
     </div>
    </div>
    {rows.map(({id,name,color,icon,clips})=>{
     const audio=id.startsWith('audio-'),hidden=off(id),editable=id!=='camera'&&id!=='captions'&&!locks.includes(id);
     const action=audio?hidden?'Unmute':'Mute':hidden?'Show':'Hide';
     return <div key={id} className={'lane '+id+(hidden?' hidden':'')+(track===id?' focused':'')} style={{'--tint':color} as React.CSSProperties}>
      <div className="laneName"><Icon name={icon}/><span>{name}</span>
       {id!=='camera'&&id!=='captions'&&<button title={(locks.includes(id)?'Unlock ':'Lock ')+name+' timing'} aria-pressed={locks.includes(id)} onClick={()=>lock(locks.includes(id)?locks.filter(x=>x!==id):[...locks,id])}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="10" width="14" height="11" rx="2"/><path d={locks.includes(id)?'M8 10V7a4 4 0 0 1 8 0v3':'M8 10V7a4 4 0 0 1 8 0'}/></svg></button>}
       <button title={action+' '+name} onClick={()=>toggle(id)}><Icon name={audio?hidden?'mute':'sound':hidden?'off':'eye'}/></button>
      </div>
      <div className="rail" onPointerDown={scrub}>
       {clips.map((c,i)=>{
        const selected=track===id&&(c.scene?c.scene===scene:frame>=c.start*p.fps&&frame<c.end*p.fps);
        return <button key={c.scene?.id??i} className={'clip'+(editable?' editable':'')+(selected?' picked':'')+(c.src?' photo':'')}
         title={name+' · '+c.label+' · '+c.start.toFixed(2)+'–'+c.end.toFixed(2)+'s'}
         style={{left:pct(c.start/p.duration),width:pct((c.end-c.start)/p.duration),backgroundImage:c.src?'linear-gradient(0deg,#040a15cf,transparent 90%),url("'+c.src+'")':undefined}}
         onPointerDown={e=>drag(e,id,c)} onClick={e=>{if(e.detail===0){seek(frames(c.start,p.fps));focus(id,c.scene)}}}>
         {editable&&<i data-edge="in"/>}{c.body}{!audio&&<span>{id==='picture'?String(p.scenes.indexOf(c.scene!)+1).padStart(2,'0')+'  ':''}{c.label}</span>}{editable&&<i data-edge="out"/>}
        </button>;
       })}
      </div>
     </div>
    })}
    <div className="cursorBox"><div style={{left:pct(frame/total)}}><i title="Drag playhead" onPointerDown={scrub}/></div></div>
   </div>
  </div>
 </section>;
}
