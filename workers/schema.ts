/** Regenerate schema/project.schema.json from the Zod schema (the single source of truth). Usage: npm run schema */
import {writeFileSync} from 'node:fs';import {z} from 'zod';import {projectSchema} from '../packages/timeline/index.ts';
export const jsonSchema=()=>JSON.stringify(z.toJSONSchema(projectSchema,{io:'input',unrepresentable:'any'}),null,2)+'\n';
if(process.argv[1]?.endsWith('schema.ts'))writeFileSync('schema/project.schema.json',jsonSchema());
