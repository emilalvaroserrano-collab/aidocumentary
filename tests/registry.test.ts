import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {registry,components} from '../packages/timeline/index.ts';
test('registry documents every component exactly once',()=>{assert.deepEqual(registry.map(r=>r.id).sort(),[...components].sort())});
test('every documented param is actually read by the renderer',()=>{
  const src=['packages/graphics-2d/index.tsx','packages/graphics-3d/index.tsx','packages/renderer/Documentary.tsx'].map(f=>readFileSync(f,'utf8')).join('\n');
  for(const c of registry)for(const k of Object.keys(c.params))assert.ok(new RegExp('params\\.'+k+'\\b').test(src),`${c.id}.${k} is documented but never read`);
});
test('every param the renderer reads is documented',()=>{
  const src=['packages/graphics-2d/index.tsx','packages/graphics-3d/index.tsx','packages/renderer/Documentary.tsx'].map(f=>readFileSync(f,'utf8')).join('\n');
  const documented=new Set(registry.flatMap(c=>Object.keys(c.params)));
  for(const m of src.matchAll(/params\.([a-zA-Z]+)/g))assert.ok(documented.has(m[1]),`undocumented param ${m[1]}`);
});
