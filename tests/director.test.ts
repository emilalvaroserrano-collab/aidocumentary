import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseProject,splitScene} from '../packages/timeline/index.ts';
import {applyShot,shotSchema} from '../packages/timeline/director.ts';
import {planPlates} from '../workers/plates.ts';

const project=parseProject({id:'edit',title:'Edit',duration:6,width:640,height:360,fps:30,scenes:[
 {id:'a',component:'three',direction:{backend:'blender'},start:1,duration:4,
  titles:{from:.1,to:3},layers:[{type:'text',text:'Orbit',window:{from:1,to:3}}]}
]});
test('shot direction cannot replace the renderer, load files or run code',()=>{
 const patch=applyShot(project.scenes[0],{move:'pull',lens:38,light:.8,effect:'dust'});
 assert.equal(patch.direction?.backend,'blender');
 assert.equal(patch.direction?.lens,38);
 assert.equal(patch.effect,'dust');
 for(const input of [{},{code:'arbitrary'},{asset:'abc'},{backend:'three'},{light:9},{move:'fly'},{lens:0}]){
  assert.equal(shotSchema.safeParse(input).success,false);
 }
});
test('plate requests intersect the inclusive render range and preserve the original animation clock',()=>{
 const p=splitScene(project,'a',3);
 assert.deepEqual(planPlates(p,[87,91]).map(({id,first,last,offset})=>[id,first,last,offset]),[['a',57,59,0],['a-b',0,1,2]]);
 assert.deepEqual(p.scenes[1].layers[0].window,{from:1,to:3});
 assert.deepEqual(planPlates(p,[150,179]),[]);
 assert.deepEqual(planPlates({...p,hiddenTracks:['three']}),[]);
 assert.deepEqual(planPlates({...p,scenes:p.scenes.map(s=>({...s,direction:undefined}))}),[]);
});
test('reject invalid trim windows and avoid silently replacing glTF models',()=>{
 assert.throws(()=>parseProject({...project,scenes:[{...project.scenes[0],titles:{from:3,to:2}}]}));
 assert.throws(()=>planPlates({...project,scenes:[{...project.scenes[0],params:{modelAsset:'vehicle'}}]}),/glTF/);
});
