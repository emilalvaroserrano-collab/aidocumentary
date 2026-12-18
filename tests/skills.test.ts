import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs';import {join,dirname,resolve} from 'node:path';
const walk=(d:string):string[]=>readdirSync(d).flatMap(f=>statSync(join(d,f)).isDirectory()?walk(join(d,f)):f.endsWith('.md')?[join(d,f)]:[]);
const files=[...walk('skills'),'AGENTS.md','.claude/skills/documentary-engine/SKILL.md'];const text=(f:string)=>readFileSync(f,'utf8');
const scripts=Object.keys(JSON.parse(readFileSync('package.json','utf8')).scripts);
const mcpTools=[...readFileSync('apps/api/mcp.ts','utf8').matchAll(/name: '([a-z_]+)'/g)].map(m=>m[1]);
test('every relative markdown link in the skills resolves',()=>{
  for(const f of files)for(const m of text(f).matchAll(/\]\((?!https?:|#)([^)#]+)(#[^)]*)?\)/g))assert.ok(existsSync(resolve(dirname(f),m[1])),`${f}: broken link ${m[1]}`);
});
test('every `npm run <script>` named in the skills exists in package.json',()=>{
  for(const f of files)for(const m of text(f).matchAll(/npm run (?:-s )?([a-z0-9:-]+)/g))assert.ok(scripts.includes(m[1]),`${f}: unknown npm script "${m[1]}"`);
});
test('every MCP tool named in the skills is implemented',()=>{
  const known=new Set(mcpTools);const mentioned=new Set<string>();
  for(const f of files)for(const m of text(f).matchAll(/`((?:component_registry|list_projects|get_project|validate_project|save_project|update_scene|project_versions|restore_version|render_[a-z]+|cancel_render))`/g))mentioned.add(m[1]);
  for(const t of mentioned)assert.ok(known.has(t),`skills mention MCP tool ${t} which mcp.ts does not define`);assert.ok(mentioned.size>=5);
});
test('the skills index routes to every stage skill',()=>{
  const index=text('skills/INDEX.md');for(const f of walk('skills/pipeline').concat(walk('skills/interop')))assert.ok(index.includes(f.replace('skills/','')),`INDEX.md does not link ${f}`);
});
test('the Claude Code entry skill has valid frontmatter',()=>{const t=text('.claude/skills/documentary-engine/SKILL.md');assert.match(t,/^---\nname: documentary-engine\ndescription: .+\n---\n/)});
