import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {validateProject} from '../packages/timeline/validate.ts';
const raw=JSON.parse(readFileSync('projects/apollo11.json','utf8'));const clone=()=>structuredClone(raw);
test('the bundled project validates with no errors',()=>{const r=validateProject(raw);assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(r.stats!.frames,1800)});
test('schema failures come back as paths, not exceptions',()=>{const p=clone();p.scenes[0].duration=-1;const r=validateProject(p);assert.equal(r.ok,false);assert.ok(r.errors.some(e=>e.path.startsWith('scenes.0.duration')))});
test('missing files, unsafe paths and wrong asset kinds are errors',()=>{
  const p=clone();p.assets[0].path='../secret.jpg';const r=validateProject(p);assert.ok(r.errors.some(e=>/Unsafe/.test(e.message)));
  const q=clone();assert.ok(validateProject(q,()=>false).errors.some(e=>/Missing file/.test(e.message)));
  const w=clone();w.scenes[2].asset='mix';assert.ok(validateProject(w).errors.some(e=>/needs a image asset/.test(e.message)));
});
test('required assets, chart shape and gltf references are enforced',()=>{
  const p=clone();delete p.scenes[2].asset;assert.ok(validateProject(p).errors.some(e=>/requires an asset/.test(e.message)));
  const c=clone();c.scenes[3].component='chart';c.scenes[3].params={values:[1,2,3],labels:['a']};assert.ok(validateProject(c).errors.some(e=>/differ in length/.test(e.message)));
  const t=clone();t.scenes[4].params={modelAsset:'crew'};assert.ok(validateProject(t).errors.some(e=>/gltf/.test(e.message)));
});
test('warnings: provenance, unknown params, gaps, unrealistic speech rate',()=>{
  const p=clone();delete p.assets[0].credit;p.scenes[1].params={bogus:1};p.scenes[9].duration=3;
  const r=validateProject(p);const m=r.warnings.map(x=>x.message).join('|');
  assert.match(m,/no credit/);assert.match(m,/"bogus" is not read/);assert.match(m,/not covered by any scene/);
  const f=clone();for(const w of f.words)if(w.start>=6&&w.start<12){w.start=6+(w.start-6)/3;w.end=6+(w.end-6)/3}assert.match(validateProject(f).warnings.map(x=>x.message).join('|'),/words\/s/);
});
