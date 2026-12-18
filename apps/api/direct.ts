import {z} from 'zod';
import type {Express} from 'express';
import {sceneSchema} from '../../packages/timeline/index.ts';
import {shotPrompt,shotSchema} from '../../packages/timeline/director.ts';

const endpoint=process.env.OLLAMA_URL||'http://127.0.0.1:11434';
async function ollama(path:string,data?:unknown){
 const response=await fetch(endpoint+'/api/'+path,{signal:AbortSignal.timeout(data?120000:3500),
  ...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
 if(!response.ok)throw Error('Ollama returned '+response.status);
 return response.json();
}
export function registerDirector(app:Express){
 app.get('/api/direct/models',async (_q,r)=>{
  try{const result=await ollama('tags');r.json(result.models.map((x:{name:string})=>x.name))}
  catch{r.status(503).json({error:'Local Ollama unavailable'})}
 });
 app.post('/api/direct',async(q,r)=>{
  const {model,scene,request}=z.object({model:z.string().min(1).max(160),scene:sceneSchema,request:z.string().trim().min(1).max(4000)}).parse(q.body);
  const result=await ollama('chat',{model,stream:false,format:'json',options:{temperature:0},
   messages:[{role:'user',content:shotPrompt(scene,request)}]});
  r.json(shotSchema.parse(JSON.parse(result.message.content)));
 });
}
