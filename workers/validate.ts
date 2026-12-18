/** Validate a project file and print a structured report (exit 1 on errors).
 *  Usage: npm run validate -- projects/apollo11.json */
import {readFileSync,existsSync} from 'node:fs';import {resolve} from 'node:path';import {validateProject} from '../packages/timeline/validate.ts';
const file=process.argv[2];if(!file){console.error('Usage: npm run validate -- <project.json>');process.exit(2)}
const report=validateProject(JSON.parse(readFileSync(resolve(file),'utf8')),path=>existsSync(resolve('public',path)));
console.log(JSON.stringify(report,null,2));process.exit(report.ok?0:1);
