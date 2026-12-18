import {test} from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
// Frames chosen to cover 2D (archive/title), a 3D scene, a word-triggered effect scene, captions and a scene boundary.
const FRAMES='0,179,180,450,800,1500,1799';
const hash=()=>{const r=spawnSync(process.execPath,['--experimental-strip-types','workers/hashframes.ts','--project','projects/apollo11.json','--frames',FRAMES],{encoding:'utf8',maxBuffer:1<<26});
  assert.equal(r.status,0,r.stderr.split('\n').filter(l=>!/Memory|Detected|docker|lower amount/.test(l)).join('\n'));
  return JSON.parse(r.stdout.trim().split('\n').at(-1)!) as {frames:Record<string,string>}};
test('repeat renders of fixed inputs give identical frames (same environment)',{timeout:600000},()=>{
  const a=hash(),b=hash();assert.deepEqual(a.frames,b.frames);
  assert.equal(new Set(Object.values(a.frames)).size,FRAMES.split(',').length,'sampled frames should all differ from each other');
});
