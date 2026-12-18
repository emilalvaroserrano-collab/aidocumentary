import React from 'react';
import {AbsoluteFill} from 'remotion';
import {clamp} from '../timeline/index.ts';
export function seeded(n:number){return ((Math.sin(n*127.1+311.7)*43758.5453)%1+1)%1}
export function Effects({kind,time,progress=0}:{kind:string,time:number,progress?:number}){
if(kind==='none')return null;
if(kind==='fire')return <AbsoluteFill style={{pointerEvents:'none'}}><div style={{position:'absolute',left:'4%',right:'4%',bottom:'0%',height:'24%',background:'linear-gradient(0deg,#1b0802 3%,#a22b08 20%,#ff7b19 25%,#ffda8b 28%,transparent 60%)',clipPath:'polygon(0 100%,0 50%,'+Array.from({length:28},(_,i)=>`${i*100/27}% ${35+20*Math.sin(i*1.5+time*10)+13*seeded(i)}%`).join(',')+',100% 100%)',opacity:Math.min(1,progress*2)}}/>{Array.from({length:45},(_,i)=>{const y=(seeded(i+19)*80+time*(18+seeded(i)*20))%105;return <div key={i} style={{position:'absolute',bottom:y+'%',left:(seeded(i+123)*100+2*Math.sin(time*2+i))+'%',width:2+seeded(i+1)*5,height:2+seeded(i+2)*6,borderRadius:'50%',background:i%2?'#ffd885':'#ff7822',boxShadow:'0 0 12px #ff7327',opacity:clamp(1-y/95)*progress}}/>})}</AbsoluteFill>;
if(kind==='grain')return <AbsoluteFill style={{pointerEvents:'none',backgroundImage:'repeating-linear-gradient(0deg,transparent 0px,transparent 4px,rgba(255,255,255,.018) 5px)',opacity:.55}}/>;
if(kind==='fog')return <AbsoluteFill style={{pointerEvents:'none',background:`radial-gradient(ellipse at ${40+20*Math.sin(time*.5)}% 85%,rgba(155,186,211,.25), transparent 60%),linear-gradient(0deg,rgba(110,145,161,.16),transparent 55%)`}}/>;
if(kind==='glitch')return <AbsoluteFill style={{pointerEvents:'none',background:Math.floor(time*13)%5===0?'repeating-linear-gradient(0deg, transparent 0 45px,#3ff3 46px 49px)':'transparent',mixBlendMode:'screen'}}/>;
if(kind==='water')return <AbsoluteFill style={{pointerEvents:'none',background:`repeating-radial-gradient(ellipse at 50% ${80+6*Math.sin(time*2)}%,transparent 0 35px,rgba(122,211,237,.09) 36px 39px)`}}/>;
return <AbsoluteFill style={{pointerEvents:'none'}}>{Array.from({length:kind==='rain'?70:38},(_,i)=>{const y=(seeded(i+8)*110+time*(kind==='rain'?35:3+seeded(i)*6))%110;return <div key={i} style={{position:'absolute',left:(seeded(i)*100+2*Math.sin(time+i))+'%',top:y+'%',width:kind==='rain'?1:2+3*seeded(i+4),height:kind==='rain'?24:2+3*seeded(i+4),borderRadius:'50%',background:kind==='dust'?'#ebcd9a':'#cfe3ef',opacity:.1+.28*seeded(i+3)}}/>})}</AbsoluteFill>;
}
