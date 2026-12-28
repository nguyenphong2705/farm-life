import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'vite';

const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try {
  const { MODEL_CATALOG, isModelKind, modelFootprint }=await vite.ssrLoadModule('/src/modelCatalog.ts');
  const { newGame, normalizeGame }=await vite.ssrLoadModule('/src/state.ts');
  const { cellStatus }=await vite.ssrLoadModule('/src/placement.ts');
  const { villageAppeal }=await vite.ssrLoadModule('/src/village.ts');
  const kinds=['cherry_tree','maple_tree','willow_tree','apple_tree','ancient_tree','snow_pine','tulip_bed','lavender_bed','rose_bush','garden_bush','wildflower_bed','garden_rock','fish_pond'];
  for(const [key,item] of Object.entries(MODEL_CATALOG)) {
    assert.ok(existsSync(`public/models/${item.file}`),`missing model for ${key}`);
    assert.ok(item.cost>0 && item.sellPrice>=0 && item.thumbnail.startsWith('data:image/svg+xml,'));
  }
  for(const kind of kinds){
    assert.ok(isModelKind(kind));assert.ok(MODEL_CATALOG[kind].procedural);
    const state=newGame(), before=villageAppeal(state), footprint=modelFootprint(kind);
    const places=[];for(let x=0;x<10;x++)for(let y=0;y<9;y++)if(cellStatus(state,x,y,null,footprint)==='free')places.push({x,y});
    assert.ok(places.length,`${kind}: no free placement`);
    const item={id:`test:${kind}`,kind,...places[0],rotation:0};state.modelDecorations.push(item);
    assert.equal(villageAppeal(state),before,`${kind} changes tourism`);
    assert.equal(cellStatus(state,item.x,item.y,null),'occupied');
    assert.equal(cellStatus(state,item.x,item.y,{kind:'modelDecoration',id:item.id},footprint,1),'free');
    item.rotation=1;
    const loaded=normalizeGame(JSON.parse(JSON.stringify(state)));
    assert.deepEqual(loaded.modelDecorations[0],item);
    assert.equal(MODEL_CATALOG[kind].sellPrice,MODEL_CATALOG[kind].cost/2);
  }
  console.log(`Milestone 04A: ${kinds.length} kinds, ${Object.keys(MODEL_CATALOG).length} total; assets, placement, rotation, save and tourism isolation passed.`);
} finally {await vite.close();}
