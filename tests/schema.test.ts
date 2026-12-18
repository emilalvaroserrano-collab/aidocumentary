import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {jsonSchema} from '../workers/schema.ts';
test('schema/project.schema.json matches the Zod schema (run `npm run schema` after changing it)',()=>{assert.equal(readFileSync('schema/project.schema.json','utf8'),jsonSchema())});
test('generated schema documents the scene clock and badge fields',()=>{const s=JSON.parse(jsonSchema());assert.ok(s.properties.badge);assert.ok(s.properties.scenes.items.properties.offset)});
