import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const source=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const workspace=path.resolve(source,'../..');
const target=path.join(workspace,'exports/kachi-investor');
const layout=JSON.parse(fs.readFileSync(path.join(workspace,'harness/kits/schemas/package-layout.json'),'utf8'));
const shippedPatterns=[...layout.bodyPatterns,...Object.values(layout.projectStylePaths)].map(pattern=>new RegExp(pattern));
fs.mkdirSync(target,{recursive:true});
const files=['ga.json','requirements.json','RUN.md','env-card.md','LICENSE','THIRD_PARTY_NOTICES.md'];
for(const f of files)fs.copyFileSync(path.join(source,f),path.join(target,f));
for(const dir of ['game','agents','design']){
 const dest=path.join(target,dir);fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(dest,{recursive:true});
 const walk=(relative='')=>{for(const e of fs.readdirSync(path.join(source,dir,relative),{withFileTypes:true})){
  const rel=path.join(relative,e.name),from=path.join(source,dir,rel),to=path.join(dest,rel);
  if(!e.isDirectory()&&!shippedPatterns.some(pattern=>pattern.test((dir+'/'+rel).split(path.sep).join('/'))))continue;
  if(e.isDirectory()){fs.mkdirSync(to,{recursive:true});walk(rel);}else fs.copyFileSync(from,to);
 }};walk();
}
console.log('Standalone game exported to '+target);
