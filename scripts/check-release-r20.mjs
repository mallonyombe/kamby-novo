// Offline release gate: validates the compiled shell, not hosted behaviour.
import {readFile,readdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const directory=resolve(process.argv[2]||join(root,'dist'));
const checks=[];
const check=(name,pass)=>checks.push({name,pass:Boolean(pass)});
const read=path=>readFile(join(directory,path),'utf8');
try {
 const files=(await readdir(directory,{recursive:true,withFileTypes:true})).filter(e=>e.isFile()).map(e=>join(e.parentPath,e.name).slice(directory.length+1)).sort();
 const sw=await read('sw.js');
 const parse=name=>JSON.parse(sw.match(new RegExp('^const '+name+' = (.+);$','m'))[1]);
 const version=parse('BUILD_VERSION'),assets=parse('BUILD_ASSETS'),precache=parse('BUILD_PRECACHE_ASSETS');
 const validPath=p=>typeof p==='string'&&/^(?:[a-z0-9_.-]+\/)*[a-z0-9_.-]+\.(?:html|js|css|png|jpg|webp|svg|webmanifest)$/i.test(p)&&!p.split('/').some(s=>s==='.'||s==='..');
 const noPrivate=p=>! /^(?:admin(?:[./-]|$)|(?:api|auth|rest|storage|functions|graphql|realtime)(?:\/|$))/i.test(p);
 check('no QA fixtures in dist',!files.some(p=>/(?:^|\/)(?:roadmap|tests|fixtures)(?:\/|$)|(?:^|[-_])qa(?:[.\/-]|$)/i.test(p)));
 check('valid unique public asset inventory',assets.length>0&&new Set(assets).size===assets.length&&assets.every(p=>validPath(p)&&noPrivate(p)&&files.includes(p)));
 check('precache subset unique and shell present',new Set(precache).size===precache.length&&precache.every(p=>assets.includes(p))&&precache.includes('index.html'));
 check('private admin and worker excluded',!assets.some(p=>!noPrivate(p)||p==='sw.js'));
 const manifest=JSON.parse(await read('manifest.webmanifest'));
 check('manifest icons exist in precache',Array.isArray(manifest.icons)&&manifest.icons.length>0&&manifest.icons.every(i=>precache.includes(i.src)&&files.includes(i.src)));
 const source=await readFile(join(root,'frontend/sw.js'),'utf8');
 const hash=createHash('sha256').update(source);
 for(const p of assets)hash.update(p).update(await readFile(join(directory,p)));
 hash.update(JSON.stringify(precache));
 check('worker version matches compiled assets',version===hash.digest('hex').slice(0,16));
 check('worker body matches audited source',sw.split('\n').slice(3).join('\n')===source);
 const html=await read('index.html');
 check('original account entry and no duplicate login',html.includes('id="profileLoginForm"')&&html.includes('id="viewSettingsSubscreen"')&&!html.includes('id="viewLogin"'));
 const config=JSON.parse(await readFile(join(root,'vercel.json'),'utf8'));
 const global=config.headers.find(x=>x.source==='/(.*)')?.headers||[];
 check('global defensive CSP and nosniff',global.some(x=>x.key==='Content-Security-Policy'&&x.value.includes("base-uri 'none'")&&x.value.includes("object-src 'none'"))&&global.some(x=>x.key==='X-Content-Type-Options'&&x.value==='nosniff'));
 for(const path of ['/admin','/admin.html']){const h=config.headers.find(x=>x.source===path)?.headers||[];check(path+' private response configuration',h.some(x=>x.key==='Cache-Control'&&x.value.includes('no-store'))&&h.some(x=>x.key==='X-Frame-Options'&&x.value==='DENY'));}
 const bytes=(await Promise.all(precache.map(p=>stat(join(directory,p))))).reduce((a,b)=>a+b.size,0);
 console.log(JSON.stringify({directory,version,precache:precache.length,bytes,checks},null,2));
} catch(error){check('read and validate compiled artifacts',false);console.log(JSON.stringify({directory,checks,error:error.message},null,2));}
if(checks.some(x=>!x.pass))process.exitCode=1;
