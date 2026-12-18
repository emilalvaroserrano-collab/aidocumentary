/** Render selected frames natively and print the SHA-256 of each decoded PNG.
 *  Used to verify that the same project, assets and engine produce identical frames on repeat renders.
 *  Usage: node --experimental-strip-types workers/hashframes.ts --project projects/apollo11.json --frames 0,450,800 */
import {bundle} from '@remotion/bundler';import {renderStill,selectComposition} from '@remotion/renderer';
import {existsSync,readFileSync} from 'node:fs';import {resolve} from 'node:path';import {createHash} from 'node:crypto';
import {parseProject} from '../packages/timeline/index.ts';
import os from 'node:os';
import {syncBuiltinESMExports} from 'node:module';
import {planPlates,renderPlates} from './plates.ts';
// Match the native worker on hosts that restrict network enumeration.
try{os.networkInterfaces()}catch{os.networkInterfaces=()=>({lo:[{address:'127.0.0.1',netmask:'255.0.0.0',family:'IPv4',mac:'00:00:00:00:00:00',internal:true,cidr:'127.0.0.1/8'}]});syncBuiltinESMExports()}
const args=process.argv.slice(2);const flag=(n:string,d:string)=>args.includes(n)?args[args.indexOf(n)+1]:d;
const project=parseProject(JSON.parse(readFileSync(resolve(flag('--project','projects/apollo11.json')),'utf8')));
const wanted=flag('--frames','0').split(',').map(Number);
const browser=process.env.CHROME_BIN||(process.platform==='linux'?(existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':await (await import('@sparticuz/chromium')).default.executablePath()):(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)||null));
const chromiumOptions={gl:(process.platform==='linux'?'swangle':'angle') as 'swangle'|'angle'};
const serveUrl=await bundle({entryPoint:resolve('packages/renderer/Root.tsx'),publicDir:resolve('public')});
const jobs=wanted.flatMap(f=>planPlates(project,[f,f]));
const plates=await renderPlates(serveUrl,jobs,new AbortController().signal,()=>{});
const inputProps={project,plates};
const composition=await selectComposition({serveUrl,id:'Documentary',inputProps,browserExecutable:browser,chromiumOptions});
const hashes:Record<string,string>={};
for(const frame of wanted){const {buffer}=await renderStill({composition,serveUrl,inputProps,frame,browserExecutable:browser,chromiumOptions,imageFormat:'png'});if(!buffer)throw Error('No buffer for frame '+frame);hashes[frame]=createHash('sha256').update(buffer).digest('hex')}
console.log(JSON.stringify({engine:'0.1.0',platform:process.platform+'-'+process.arch,node:process.version,frames:hashes}));
