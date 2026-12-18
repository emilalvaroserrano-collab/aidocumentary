import {directionSchema,sceneSchema,type Scene} from './index.ts';

export const shotSchema=directionSchema.omit({backend:true}).extend({
 effect:sceneSchema.shape.effect.removeDefault().optional(),
 transition:sceneSchema.shape.transition.removeDefault().optional()
}).strict().refine(v=>Object.keys(v).length>0,'Provide at least one shot setting');

export function shotPrompt(s:Scene,request:string){
 return [
  'Direct one documentary shot. Return only a flat JSON object. Include only the settings you want to change.',
  'move: static, push, pull, pan-left or pan-right. strength: 0 to 0.6. light: 0.1 to 3.',
  ...(s.component==='three'?['lens: vertical field of view in degrees, 22 to 80.']:[]),
  'effect: none, grain, fire, fog, dust, glitch, rain, snow or water. transition: cut, fade or wipe.',
  JSON.stringify({shot:s.title,visual:s.component,duration:s.duration,current:s.direction,request})
 ].join('\n');
}
export function applyShot(s:Scene,input:unknown):Partial<Scene>{
 const {effect,transition,...direction}=shotSchema.parse(input);
 if(s.component!=='three'&&direction.lens!==undefined)throw Error('Field of view requires a 3D shot.');
 return {direction:{...s.direction,...direction},effect:effect??s.effect,transition:transition??s.transition};
}
