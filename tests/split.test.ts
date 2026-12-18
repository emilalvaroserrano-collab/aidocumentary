import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {parseProject,splitScene,sceneTime,sceneSpan,eventTime,frames,activeScenes} from '../packages/timeline/index.ts';
const p=parseProject(JSON.parse(readFileSync('projects/apollo11.json','utf8')));

test('split keeps one continuous scene clock across both halves',()=>{
  const q=splitScene(p,'scene-05',27);const [a,b]=[q.scenes.find(s=>s.id==='scene-05')!,q.scenes.find(s=>s.id==='scene-05-b')!];
  const orig=p.scenes.find(s=>s.id==='scene-05')!;
  // For every global frame in the original scene, the effective scene time is identical before and after the split.
  for(let f=frames(24,30);f<frames(30,30);f++){
    const owner=activeScenes(q,f);assert.equal(owner.length,1);
    const s=owner[0];const before=sceneTime(f-frames(orig.start,30),30,orig),after=sceneTime(f-frames(s.start,30),30,s);
    assert.ok(Math.abs(before-after)<1e-9,`frame ${f}: ${before} vs ${after}`);
  }
  assert.equal(a.duration+b.duration,orig.duration);assert.equal(b.start,a.start+a.duration);
  assert.equal(sceneSpan(a),orig.duration);assert.equal(sceneSpan(b),orig.duration);assert.equal(b.transition,'cut');
});

test('splitting twice yields unique ids and preserves total coverage',()=>{
  let q=splitScene(p,'scene-01',4);q=splitScene(q,'scene-01',2);assert.ok(q.scenes.some(s=>s.id==='scene-01-b2'));
  assert.equal(new Set(q.scenes.map(s=>s.id)).size,q.scenes.length);
  for(let f=0;f<frames(60,30);f++)assert.equal(activeScenes(q,f).length,1);
  assert.equal(q.scenes.reduce((n,s)=>n+s.duration,0),60);
});

test('narration text is divided by spoken words instead of duplicated',()=>{
  const q=splitScene(p,'scene-02',9);const a=q.scenes.find(s=>s.id==='scene-02')!,b=q.scenes.find(s=>s.id==='scene-02-b')!;
  assert.notEqual(a.narration,b.narration);assert.ok(a.narration.length>0&&b.narration.length>0);
  assert.equal(p.words.filter(w=>w.start>=6&&w.start<12).map(w=>w.text).join(' '),(a.narration+' '+b.narration).trim());
});

test('word-triggered events keep the same absolute time after a split',()=>{
  const o=p.scenes[8],e=o.events[0],orig=o.start+eventTime(p,o,e);
  const q=splitScene(p,o.id,o.start+4.5);const h=q.scenes.find(s=>s.id===o.id+'-b')!;
  assert.ok(Math.abs(h.start-h.offset+eventTime(q,h,h.events[0])-orig)<1e-9);
});

test('timed events straddling the cut survive in both halves',()=>{
  const base=parseProject({...p,scenes:p.scenes.map((s,i)=>i===0?{...s,events:[{at:2.5,effect:'fog',duration:1.5}]}:s)});
  const q=splitScene(base,'scene-01',3);
  assert.equal(q.scenes[0].events.length,1);assert.equal(q.scenes[1].events.length,1);assert.equal(q.scenes[1].events[0].at,2.5);
});
