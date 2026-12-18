import {clamp,smooth} from '../timeline/index.ts';
export function kenBurns(t:number,duration:number,reverse=false){const p=smooth(clamp(t/duration),'easeInOut');return {scale:1.02+.12*(reverse?1-p:p),x:(p-.5)*3,y:(.5-p)*1.5}}
export function orbit(t:number,speed=.2,radius=6){return [Math.cos(t*speed)*radius,2+Math.sin(t*.15)*.35,Math.sin(t*speed)*radius] as [number,number,number]}
