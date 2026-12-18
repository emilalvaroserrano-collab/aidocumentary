/** Minimal MCP server (JSON-RPC over stdio) that exposes the documentary engine's local API to agents.
 *  Start the API first (`npm run api`), then `npm run mcp`. */
import {createInterface} from 'node:readline';
import {registry} from '../../packages/timeline/index.ts';

const base = process.env.DOC_ENGINE_API || 'http://localhost:4174/api';
const obj = (properties: Record<string, unknown>, required: string[] = []) => ({type: 'object', properties, required});
const str = {type: 'string'}, bool = {type: 'boolean'};
const project = {type: 'object', description: 'Complete project JSON (see schema/project.schema.json)'};

async function api(path: string, method = 'GET', body?: unknown) {
  const res = await fetch(base + path, {method, headers: {'Content-Type': 'application/json'}, body: body === undefined ? undefined : JSON.stringify(body)});
  const text = await res.text();
  let data: unknown;
  try { data = JSON.parse(text); } catch { data = {raw: text}; }
  if (!res.ok) throw Error(`API ${res.status}: ${typeof data === 'object' && data && 'error' in data ? (data as {error: string}).error : text.slice(0, 300)}`);
  return data;
}

type Tool = {name: string; description: string; inputSchema: unknown; run: (a: any) => Promise<unknown> | unknown};
const tools: Tool[] = [
  {name: 'component_registry', description: 'List scene components with their parameters, asset requirements and usage notes. Call this before composing a timeline.', inputSchema: obj({}), run: () => registry},
  {name: 'list_projects', description: 'List saved projects (id, title, duration, scene count).', inputSchema: obj({}), run: () => api('/projects')},
  {name: 'get_project', description: 'Read a saved project by id.', inputSchema: obj({projectId: str}, ['projectId']), run: a => api('/projects/' + encodeURIComponent(a.projectId))},
  {name: 'validate_project', description: 'Validate a project (schema, asset files, component requirements, provenance, timing). Returns errors and warnings with fixes. Run before saving or rendering.', inputSchema: obj({project}, ['project']), run: a => api('/validate', 'POST', {project: a.project})},
  {name: 'save_project', description: 'Validate and save a project; the previous version is kept in revision history.', inputSchema: obj({project}, ['project']), run: a => api('/projects', 'POST', a.project)},
  {name: 'update_scene', description: 'Replace or append one scene in a saved project.', inputSchema: obj({projectId: str, scene: {type: 'object'}}, ['projectId', 'scene']), run: a => api('/scenes', 'POST', {projectId: a.projectId, scene: a.scene})},
  {name: 'project_versions', description: 'List revision history for a project.', inputSchema: obj({projectId: str}, ['projectId']), run: a => api(`/projects/${encodeURIComponent(a.projectId)}/versions`)},
  {name: 'restore_version', description: 'Restore a project revision returned by project_versions.', inputSchema: obj({projectId: str, version: str}, ['projectId', 'version']), run: a => api(`/projects/${encodeURIComponent(a.projectId)}/restore`, 'POST', {version: a.version})},
  {name: 'render_documentary', description: 'Queue a render by saved project id. preview=true renders a smaller native draft; accelerated=true samples frames and interpolates (draft only, not native).', inputSchema: obj({projectId: str, preview: bool, accelerated: bool}, ['projectId']), run: a => api(a.accelerated ? '/render/accelerated' : a.preview ? '/render/preview' : '/render', 'POST', {projectId: a.projectId})},
  {name: 'render_scene', description: 'Queue a native render of a single scene (for review or selective regeneration).', inputSchema: obj({projectId: str, sceneId: str}, ['projectId', 'sceneId']), run: a => api('/render/scene', 'POST', {projectId: a.projectId, sceneId: a.sceneId})},
  {name: 'render_status', description: 'Check a render job (status, progress, output URL, error).', inputSchema: obj({id: str}, ['id']), run: a => api('/render/status?id=' + encodeURIComponent(a.id))},
  {name: 'cancel_render', description: 'Cancel a queued or running render job.', inputSchema: obj({id: str}, ['id']), run: a => api('/render/cancel', 'POST', {id: a.id})},
];

const reply = (id: unknown, result: unknown) => console.log(JSON.stringify({jsonrpc: '2.0', id, result}));
const fail = (id: unknown, message: string, code = -32603) => console.log(JSON.stringify({jsonrpc: '2.0', id, error: {code, message}}));

for await (const line of createInterface({input: process.stdin})) {
  let q: any;
  try {
    q = JSON.parse(line);
    if (q.id === undefined) continue; // notifications need no reply
    if (q.method === 'initialize') reply(q.id, {protocolVersion: q.params?.protocolVersion || '2024-11-05', capabilities: {tools: {}}, serverInfo: {name: 'documentary-engine', version: '0.1.0'}});
    else if (q.method === 'tools/list') reply(q.id, {tools: tools.map(({run, ...t}) => t)});
    else if (q.method === 'ping') reply(q.id, {});
    else if (q.method === 'tools/call') {
      const tool = tools.find(t => t.name === q.params?.name);
      if (!tool) { fail(q.id, 'Unknown tool: ' + q.params?.name, -32602); continue; }
      try {
        const value = await tool.run(q.params.arguments || {});
        reply(q.id, {content: [{type: 'text', text: JSON.stringify(value)}]});
      } catch (e) {
        // Tool failures are reported in-band so the agent can read and fix them.
        reply(q.id, {isError: true, content: [{type: 'text', text: e instanceof Error ? e.message : String(e)}]});
      }
    } else fail(q.id, 'Unsupported method: ' + q.method, -32601);
  } catch (e) { fail(q?.id ?? null, String(e)); }
}
