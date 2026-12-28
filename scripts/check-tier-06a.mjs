import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try {
  const { TIERS, tierForLevel, tierProgress, xpAtLevel }=await vite.ssrLoadModule('/src/tier.ts');
  const { newGame, normalizeGame, addXp }=await vite.ssrLoadModule('/src/state.ts');
  assert.equal(TIERS.length,10);
  for(let i=0;i<TIERS.length;i++){
    const tier=TIERS[i];assert.equal(tierForLevel(tier.minLevel).tier,i+1);
    if(i)assert.equal(tierForLevel(tier.minLevel-1).tier,i);
    assert.equal(xpAtLevel(tier.minLevel),50*tier.minLevel*(tier.minLevel-1));
    assert.ok(tier.unlocks.length>0);
  }
  assert.equal(tierProgress(6,0).percent,0);
  assert.ok(Math.abs(tierProgress(7,350).percent-(950/1300*100))<1e-9);
  assert.equal(tierProgress(16,0).percent,100);
  const original=newGame();original.money=2345;original.xp=75;original.level=7;original.inventory.carrot=9;
  const before=JSON.stringify(original);tierProgress(original.level,original.xp);assert.equal(JSON.stringify(original),before);
  const restored=normalizeGame(JSON.parse(before));
  for(const key of ['money','xp','level','inventory','plots','structures'])assert.deepEqual(restored[key],original[key]);
  const test=newGame();addXp(test,300);assert.equal(test.level,3);assert.equal(test.xp,0);
  console.log('Tier boundaries, XP progress and legacy-state preservation checks passed.');
} finally {await vite.close();}
