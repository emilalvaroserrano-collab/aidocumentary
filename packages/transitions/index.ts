import {clamp,smooth} from '../timeline/index.ts';import type {Scene} from '../timeline/index.ts';
export function transitionStyle(s:Scene,t:number){if(s.transition==='cut'||!s.transitionSeconds)return {opacity:1};const p=smooth(clamp(t/s.transitionSeconds),'easeInOut');return s.transition==='wipe'?{opacity:1,clipPath:'inset(0 '+((1-p)*100)+'% 0 0)'}:{opacity:p};}
