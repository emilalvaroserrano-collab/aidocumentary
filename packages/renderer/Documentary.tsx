import React from 'react';import {AbsoluteFill,Audio,Img,Sequence,useCurrentFrame,useVideoConfig,interpolate,staticFile} from 'remotion';
import {parseProject,frames,clamp,eventTime,sceneTime} from '../timeline/index.ts';import type {Project,Scene} from '../timeline/index.ts';import {Archive,Paper,Board,MapGraphic,ChartGraphic,Stickman,VideoLayer,Layers,Stars,assetUrl,accent} from '../graphics-2d/index.tsx';import {ThreeScene} from '../graphics-3d/index.tsx';import {Effects} from '../effects/index.tsx';import {transitionStyle} from '../transitions/index.ts';import {captionGroups} from '../subtitles/index.ts';
export type DocumentaryProps={project:Project;plates?:Record<string,string>};
const sharedFont='Arial, Helvetica, sans-serif';
function SceneView({scene:s,project:p,plate}:{scene:Scene,project:Project,plate?:string}){
 const frame=useCurrentFrame(),{fps,width,height}=useVideoConfig(),t=sceneTime(frame,fps,s);
 const unit=Math.min(width/1920,height/1080),portrait=height>width,archive=s.component==='archive'||s.component==='title'||s.component==='endcard';
 const hidden=p.hiddenTracks??[], d=s.direction;
 const show=(key:string,w?:{from:number,to:number})=>!hidden.includes(key)&&(!w||(t>=w.from&&t<w.to));
 const titles=show('titles',s.titles);
 const progress=clamp(t/(s.span??s.duration)),amount=d?.strength??.16;
 const move=hidden.includes('camera')?'static':d?.move;
 const scale=move==='push'?1+progress*amount:move==='pull'?1+(1-progress)*amount:move?.startsWith('pan')?1+amount:1;
 const x=move?.startsWith('pan')?(move==='pan-left'?1:-1)*(progress-.5)*amount*100:0;
 let a=p.assets.find(a=>a.id===s.asset);const titleVisible=s.component!=='newspaper';const showLarge=['title','archive','quote','endcard'].includes(s.component);const color=accent(s);const reveal=clamp(t*1.8);
 return <AbsoluteFill style={{fontFamily:sharedFont,color:'#fbfaf4',background:'#070a10',...transitionStyle(s,t)}}>
 {show(s.component==='three'?'three':'picture')&&<AbsoluteFill style={{transform:'translateX('+x+'%) scale('+scale+')',filter:s.component!=='three'&&d?.light!==undefined?'brightness('+d.light+')':undefined}}>
 {plate?<Img src={staticFile(plate+'/'+frame+'.png')} style={{width:'100%',height:'100%'}}/>:archive?<Archive s={s} p={p} t={t}/>:s.component==='newspaper'?<Paper s={titles?s:{...s,title:'',description:''}} t={t}/>:s.component==='board'?<Board s={s} p={p} t={t}/>:s.component==='map'?<MapGraphic s={s} t={t}/>:s.component==='chart'?<ChartGraphic s={s} t={t}/>:s.component==='stickman'?<Stickman t={t}/>:s.component==='three'?<ThreeScene scene={s} project={p}/>:s.component==='video'?<VideoLayer s={s} p={p}/>:<Stars/>}
 </AbsoluteFill>}
 <Layers s={s} p={p} t={t}/>
 {show('fx',s.fx)&&<><Effects kind={s.effect} time={t} progress={clamp(t/2)}/>
 {s.events.map((e,i)=>{const at=eventTime(p,s,e),progress=(t-at)/e.duration;return progress>=0&&progress<=1?<Effects key={i} kind={e.effect==='flash'?'glitch':e.effect==='impact'?'dust':e.effect} time={t-at} progress={clamp(progress*4)}/>:null})}</>}
 <AbsoluteFill style={{pointerEvents:'none',background:'linear-gradient(0deg,rgba(5,7,11,.85),transparent 22%),linear-gradient(180deg,rgba(3,5,9,.55),transparent 18%)'}}/>
 {titles&&<><div style={{position:'absolute',left:'5.6%',top:'5%',display:'flex',alignItems:'center',gap:15*unit,fontSize:23*unit,letterSpacing:4*unit,color:'#e0e4e9',fontWeight:500}}><span style={{width:12*unit,height:12*unit,background:color,borderRadius:'50%'}}/> {s.eyebrow||'DOCUMENTARY'} <span style={{color:'#84919b'}}> / {String(p.scenes.indexOf(s)+1).padStart(2,'0')}</span></div>
 {p.badge&&<div style={{position:'absolute',right:'5.6%',top:'5%',fontSize:19*unit,letterSpacing:3*unit,color:'#c0c6cf',fontWeight:600}}>{p.badge}</div>}
 {titleVisible&&s.title&&<div style={{position:'absolute',left:'5.6%',right:showLarge&&!portrait?'40%':'5.8%',top:showLarge?'29%':undefined,bottom:showLarge?undefined:'18%',transform:`translateY(${(1-reveal)*22*unit}px)`,opacity:reveal}}>
 <div style={{height:4*unit,width:88*unit,background:color,marginBottom:18*unit}}/>
 <div style={{fontFamily:showLarge?'Georgia, Times New Roman, serif':sharedFont,fontSize:(showLarge?108:58)*unit,letterSpacing:showLarge?-3*unit:0,fontWeight:showLarge?500:700,lineHeight:1.02,textShadow:'0 3px 24px #0009',whiteSpace:'pre-line'}}>{s.title}</div>
 {s.description&&<div style={{fontSize:29*unit,lineHeight:1.45,color:'#e0e0df',marginTop:23*unit,maxWidth:740*unit,textShadow:'0 2px 15px #000'}}>{s.description}</div>}
 </div>}
 </>}
 <div style={{position:'absolute',bottom:'16.5%',right:'5.6%',fontSize:17*unit,color:'#c0c7cd',letterSpacing:1.4*unit,textAlign:'right',maxWidth:'40%',textShadow:'0 1px 7px #000'}}>{s.component==='newspaper'?'':s.credit|| (a?(a.illustrative?'ILLUSTRATIVE · ':'ARCHIVE · ')+(a.credit||'')+(a.date?' · '+a.date:'') : s.component==='three'?'ILLUSTRATIVE 3D SCHEMATIC · NOT TO SCALE':s.component==='map'?'ILLUSTRATIVE GRAPHIC':s.component==='board'?'NASA ARCHIVAL PHOTOGRAPHS':'')}</div>
 </AbsoluteFill>
}
function Captions({p}:{p:Project}){let frame=useCurrentFrame(),{fps,width,height}=useVideoConfig(),t=frame/fps,scale=Math.min(width/1920,height/1080);if(!p.captions.enabled)return null;const group=captionGroups(p.words,p.captions.maxWords).find(g=>t>=g[0].start&&t<g.at(-1)!.end+.08);if(!group)return null;return <AbsoluteFill style={{pointerEvents:'none',justifyContent:'flex-end',alignItems:'center',paddingBottom:'4.2%'}}><div style={{fontFamily:sharedFont,fontWeight:700,fontSize:p.captions.fontSize*scale,background:'rgba(5,8,12,.84)',borderRadius:9*scale,padding:`${12*scale}px ${20*scale}px`,maxWidth:'84%',lineHeight:1.22,textAlign:'center',boxShadow:'0 6px 25px #0005'}}>{group.map((w,i)=><span key={i} style={{color:t>=w.start&&t<w.end?p.captions.highlight:p.captions.color}}>{w.text}{i<group.length-1?' ':''}</span>)}</div></AbsoluteFill>}
export function Documentary({project,plates}:DocumentaryProps){let p=project;const frame=useCurrentFrame();return <AbsoluteFill style={{backgroundColor:'#080c14'}}>
 {p.scenes.map(s=><Sequence key={s.id} from={frames(s.start,p.fps)} durationInFrames={Math.max(1,frames(s.start+s.duration,p.fps)-frames(s.start,p.fps))} premountFor={Math.min(10,frames(s.duration,p.fps))} ><SceneView plate={Object.hasOwn(plates??{},s.id)?plates?.[s.id]:undefined} scene={s} project={p}/></Sequence>)}
 {p.audio.map((a,i)=>{if(p.hiddenTracks?.includes('audio-'+i))return null;let asset=p.assets.find(x=>x.id===a.asset);if(!asset)return null;let d=Math.max(1,frames((a.end??p.duration)-a.start,p.fps));return <Sequence key={i} from={frames(a.start,p.fps)} durationInFrames={d}><Audio trimBefore={frames(a.trim??0,p.fps)} src={assetUrl(asset)} volume={f=>{let t=f/p.fps;let fade=Math.min(a.fadeIn?clamp(t/a.fadeIn):1,a.fadeOut?clamp((d/p.fps-t)/a.fadeOut):1);let duck=a.role==='music'&&p.words.some(w=>t+a.start>=w.start&&t+a.start<w.end)?.36:1;return a.volume*fade*duck}}/></Sequence>})}
 <Captions p={p}/>
 <div style={{position:'absolute',bottom:0,left:0,height:3,width:100*frame/frames(p.duration,p.fps)+'%',background:'#d4b173',opacity:.8}}/>
 </AbsoluteFill>}
