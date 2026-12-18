import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {spawn,type ChildProcess} from 'node:child_process';import {readFileSync,rmSync,readdirSync} from 'node:fs';import {createInterface} from 'node:readline';
const PORT=String(4800+(process.pid%150)),API=`http://127.0.0.1:${PORT}/api`,ID='zz-e2e-'+process.pid;
const base=JSON.parse(readFileSync('projects/apollo11.json','utf8'));const proj=(patch:object={})=>({...base,id:ID,...patch});
let server:ChildProcess;
const call=async(path:string,method='GET',body?:unknown)=>{const r=await fetch(API+path,{method,headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,body:await r.json().catch(()=>null) as any}};
const until=async(fn:()=>Promise<boolean>,ms:number,what:string)=>{const t=Date.now();while(Date.now()-t<ms){if(await fn())return;await new Promise(r=>setTimeout(r,250))}throw Error('Timed out: '+what)};
before(async()=>{server=spawn(process.execPath,['--experimental-strip-types','apps/api/server.ts'],{env:{...process.env,API_PORT:PORT},stdio:'ignore'});await until(async()=>{try{return (await fetch(API+'/health')).ok}catch{return false}},15000,'server start')});
after(()=>{server?.kill('SIGTERM');for(const dir of ['projects','projects/versions'])for(const f of readdirSync(dir))if(f.startsWith(ID))rmSync(dir+'/'+f,{force:true});for(const f of readdirSync('exports'))if(f.startsWith(ID))rmSync('exports/'+f,{recursive:true,force:true})});

test('health and the agent-facing component registry',async()=>{
  assert.equal((await call('/health')).body.ok,true);const {body}=await call('/components');
  assert.ok(body.find((c:any)=>c.id==='chart').params.values);assert.ok(body.every((c:any)=>typeof c.description==='string'&&c.params));
});
test('validation endpoint returns structured findings',async()=>{
  assert.equal((await call('/validate','POST',{project:proj()})).body.ok,true);
  const bad=proj({scenes:base.scenes.map((s:any,i:number)=>i?s:{...s,asset:'nope'})});const r=await call('/validate','POST',{project:bad});
  assert.equal(r.body.ok,false);assert.ok(r.body.errors[0].message);
});
test('invalid or unsafe projects are rejected with 400',async()=>{
  assert.equal((await call('/projects','POST',{id:'x'})).status,400);
  const unsafe=proj({assets:base.assets.map((a:any,i:number)=>i?a:{...a,path:'../../etc/passwd'})});
  assert.equal((await call('/projects','POST',unsafe)).status,400);
  assert.equal((await call('/projects/..%2Fpackage')).status,400);
  assert.equal((await call('/projects/'+ID+'/restore','POST',{version:'../../package.json'})).status,400);
});
test('save, update scene, revision history and restore',async()=>{
  assert.equal((await call('/projects','POST',proj())).status,200);
  const scene={...base.scenes[0],title:'CHANGED TITLE'};assert.equal((await call('/scenes','POST',{projectId:ID,scene})).body.scenes[0].title,'CHANGED TITLE');
  const versions=(await call(`/projects/${ID}/versions`)).body;assert.ok(versions.length>=1);
  const restored=await call(`/projects/${ID}/restore`,'POST',{version:versions.at(-1)});assert.equal(restored.status,200);
  assert.equal(restored.body.scenes[0].title,base.scenes[0].title);
  assert.equal((await call('/scenes','POST',{projectId:ID,scene:{...scene,duration:999}})).status,400);
});
test('cancelling a running render hands the worker to the next queued job within 5s',{timeout:120000},async()=>{
  assert.equal((await call('/projects','POST',proj())).status,200);
  const a=(await call('/render/preview','POST',{projectId:ID})).body,b=(await call('/render/preview','POST',{projectId:ID})).body;
  assert.ok(['queued','running'].includes(a.status));assert.equal(b.status,'queued');await until(async()=>(await call('/render/status?id='+a.id)).body.status==='running',10000,'job A running');
  assert.equal((await call('/render/status?id='+b.id)).body.status,'queued');
  await new Promise(r=>setTimeout(r,2500)); // let the worker install its handlers and enter the bundling phase
  assert.equal((await call('/render/cancel','POST',{id:a.id})).body.status,'cancelled');const t0=Date.now();
  await until(async()=>(await call('/render/status?id='+b.id)).body.status==='running',15000,'job B to start after A was cancelled');assert.ok(Date.now()-t0<5000,'worker should be released within 5s of cancel');
  assert.equal((await call('/render/cancel','POST',{id:b.id})).body.status,'cancelled');
  assert.equal((await call('/render/cancel','POST',{id:'does-not-exist'})).status,404);
  await new Promise(r=>setTimeout(r,3500));
});
test('MCP server exposes the full agent loop over stdio',{timeout:60000},async()=>{
  const mcp=spawn(process.execPath,['--experimental-strip-types','apps/api/mcp.ts'],{env:{...process.env,DOC_ENGINE_API:API},stdio:['pipe','pipe','ignore']});
  const rl=createInterface({input:mcp.stdout!});const pending=new Map<number,(v:any)=>void>();rl.on('line',l=>{const m=JSON.parse(l);pending.get(m.id)?.(m)});
  let n=0;const rpc=(method:string,params?:unknown)=>new Promise<any>(res=>{const id=++n;pending.set(id,res);mcp.stdin!.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')});
  try{
    assert.equal((await rpc('initialize',{protocolVersion:'2024-11-05'})).result.serverInfo.name,'documentary-engine');
    const names=(await rpc('tools/list')).result.tools.map((t:any)=>t.name);
    for(const t of ['component_registry','validate_project','save_project','render_documentary','render_scene','cancel_render','render_status'])assert.ok(names.includes(t),'missing tool '+t);
    const v=await rpc('tools/call',{name:'validate_project',arguments:{project:proj()}});assert.equal(JSON.parse(v.result.content[0].text).ok,true);
    const bad=await rpc('tools/call',{name:'get_project',arguments:{projectId:'does-not-exist'}});assert.equal(bad.result.isError,true);
    assert.ok((await rpc('tools/call',{name:'nope'})).error);
  }finally{mcp.kill()}
});
