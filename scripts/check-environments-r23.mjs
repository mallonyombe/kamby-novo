// Offline checks for the two build targets. No request to the hosted API.
import {readFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const hostedDir=resolve(process.argv[2]||join(root,'dist-fixture'));
const localDir=resolve(process.argv[3]||join(root,'dist-local'));
const source=(await import('../frontend/catalogue-config.js')).catalogueConfig;
const expected='sb_publishable_fixture';
const checks=[];
async function check(name,fn){try{await fn();checks.push({name,pass:true});}catch{checks.push({name,pass:false});}}
const config=async dir=>(await import(pathToFileURL(join(dir,'catalogue-config.js')).href)).catalogueConfig;
const read=async(dir,p)=>readFile(join(dir,p),'utf8');
const paths=async dir=>(await readdir(dir,{recursive:true,withFileTypes:true})).filter(x=>x.isFile()).map(x=>join(x.parentPath,x.name).slice(dir.length+1));
const hostedFiles=await paths(hostedDir),localFiles=await paths(localDir);
const local=await config(localDir),hosted=await config(hostedDir);
await check('different output directories',()=>assert.notEqual(hostedDir,localDir));
await check('fixture config is isolated and source has no origin',()=>{assert.equal(source.supabaseUrl,null);assert.equal(source.publishableKey,null);assert.equal(hosted.supabaseUrl,'https://kamby-fixture.invalid');});
await check('local fixture only and loopback',()=>{assert.equal(local.supabaseUrl,'http://127.0.0.1:54321');assert.equal(local.publishableKey,expected);});
await check('marker matches local config',async()=>assert.deepEqual(JSON.parse(await read(localDir,'LOCAL-ONLY.json')),{supabaseOrigin:local.supabaseUrl}));
await check('fixture output has a fixture marker and no local marker',async()=>{assert(!hostedFiles.includes('LOCAL-ONLY.json'));assert.equal(JSON.parse(await read(hostedDir,'BUILD-TARGET.json')).target,'fixture');});
await check('local JS and HTML contain no hosted origin or hosted public key',async()=>{for(const f of localFiles.filter(f=>/\.(js|html)$/.test(f))){const s=await read(localDir,f);assert(!s.includes(hosted.supabaseUrl));assert(!s.includes(hosted.publishableKey));}});
await check('hosted JS and HTML contain no fixture key',async()=>{for(const f of hostedFiles.filter(f=>/\.(js|html)$/.test(f)))assert(!(await read(hostedDir,f)).includes(expected));});
await check('worker cache versions differ between build targets',async()=>{const v=async d=>(await read(d,'sw.js')).match(/^const BUILD_VERSION = (.+);$/m)?.[1];const a=await v(hostedDir),b=await v(localDir);assert(a&&b&&a!==b);});
await check('approved UI shell unchanged between targets',async()=>assert.equal(await read(hostedDir,'index.html'),await read(localDir,'index.html')));
await check('deployment uses hosted output and never local fixture',async()=>{const v=JSON.parse(await read(root,'vercel.json'));assert.equal(v.outputDirectory,'dist');assert.equal(v.buildCommand,'npm run build && npm run verify:production');});
console.log(JSON.stringify({checks},null,2));
if(checks.some(x=>!x.pass))process.exitCode=1;
