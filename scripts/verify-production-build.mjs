import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {hostedBuildConfig} from './hosted-build-config.mjs';
const expected=hostedBuildConfig(process.env);
const root=new URL('../dist/',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const marker=JSON.parse(await read('BUILD-TARGET.json'));
assert.equal(marker.target,'hosted');assert.equal(marker.supabaseOrigin,expected.supabaseUrl);
const config=(await import(new URL('catalogue-config.js',root))).catalogueConfig;
assert.deepEqual(config,expected);
for(const file of await readdir(root,{recursive:true})){
 if(!/\.(js|html)$/.test(file))continue;
 const source=await read(file);
 assert(!source.includes('wbjhhkjriqeloiinvbii')&&!source.includes('kamby-fixture.invalid')&&!/sb_secret_[A-Za-z0-9_-]+/.test(source),'Forbidden backend or secret in '+file);
 assert(!source.includes('www.googletagmanager.com/gtag/js'),'Tracking enabled in '+file);
}
const sw=await read('sw.js');assert(sw.includes('const BUILD_VERSION = '+JSON.stringify(marker.buildVersion)));
console.log('PRODUCTION_ARTIFACT_OK '+expected.supabaseUrl+' build='+marker.buildVersion+' index_sha256='+createHash('sha256').update(await read('index.html')).digest('hex'));
