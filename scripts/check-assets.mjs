import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

async function files(dir){const result=[];for(const item of await readdir(dir,{withFileTypes:true})){const path=join(dir,item.name);if(item.isDirectory())result.push(...await files(path));else result.push(path);}return result;}
const source=(await files('src')).filter(path=>/\.(ts|tsx|css)$/.test(path));
const assets=new Set();
for(const path of source){const content=await readFile(path,'utf8');for(const match of content.matchAll(/['"`](\/(?:models|images)\/[^'"`$]+\.(?:glb|gltf|png|jpe?g|webp))['"`]/gi))assets.add(match[1]);}
for(const asset of assets){const path=join('public',asset.slice(1));assert.ok((await stat(path)).isFile(),`Missing ${asset}`);}
const glbs=(await readdir('public/models')).filter(name=>name.endsWith('.glb'));
for(const name of glbs){
  const data=await readFile(join('public/models',name));assert.ok(data.length>=20,name);assert.equal(data.toString('ascii',0,4),'glTF',name);assert.equal(data.readUInt32LE(4),2,`${name}: GLB version`);assert.equal(data.readUInt32LE(8),data.length,`${name}: GLB length`);
  const jsonLength=data.readUInt32LE(12);assert.equal(data.toString('ascii',16,20),'JSON',`${name}: first chunk`);assert.ok(jsonLength<=data.length-20,`${name}: JSON chunk length`);
  const json=JSON.parse(data.subarray(20,20+jsonLength).toString('utf8').trim());
  for(const resource of [...(json.buffers??[]),...(json.images??[])])if(resource.uri)assert.ok(resource.uri.startsWith('data:'),`${name}: external resource URI requires manual review`);
}
console.log(`${assets.size} literal asset paths exist; ${glbs.length} GLB headers, JSON chunks and embedded resources are valid.`);
