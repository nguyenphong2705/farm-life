import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
  const {newGame,giveItem,takeItems,totalInventory,settleWorkerWages,WORKER_DAY_MS,activeEvents,addXp}=await vite.ssrLoadModule('/src/state.ts');
  const {applySwipeAction}=await vite.ssrLoadModule('/src/systems/swipeFarming.ts');
  const {queueRecipe,collectProduct}=await vite.ssrLoadModule('/src/systems/production.ts');
  const {recordQuest,claimDaily,claimAchievement}=await vite.ssrLoadModule('/src/systems/quests.ts');
  const {loadTrainCargo}=await vite.ssrLoadModule('/src/systems/orders.ts');
  const s=newGame(),now=1_000_000,p=s.plots[0];
  assert.equal(applySwipeAction(s,p,'plant','carrot',now)?.action,'plant');assert.equal(applySwipeAction(s,p,'water','carrot',now+1000)?.action,'water');
  assert.equal(applySwipeAction(s,p,'harvest','carrot',now+10_000)?.action,'harvest');assert.equal(s.inventory.carrot,1);
  s.maxStorage=1;giveItem(s,'milk');assert.equal(totalInventory(s),1);assert.equal(takeItems(s,{carrot:2}),false);assert.equal(s.inventory.carrot,1);s.maxStorage=30;
  s.inventory.milk=2;assert.equal(queueRecipe(s,'factory-test','factory','milk_carton',now),true);assert.equal(collectProduct(s,'factory-test',now),null);assert.equal(collectProduct(s,'factory-test',now+35_000),'milk_carton');assert.equal(collectProduct(s,'factory-test',now+35_000),null);
  recordQuest(s,'harvest',10,now);assert.equal(claimDaily(s,'harvest',now),true);const afterDaily=s.money;assert.equal(claimDaily(s,'harvest',now),false);assert.equal(s.money,afterDaily);
  recordQuest(s,'revenue',1000,now);assert.equal(claimAchievement(s,'revenue',0,now),true);const afterAchievement=s.money;assert.equal(claimAchievement(s,'revenue',0,now),false);assert.equal(s.money,afterAchievement);
  s.workers=['farm'];s.workerContracts={farm:now};s.money=60;assert.equal(settleWorkerWages(s,now),true);assert.equal(s.money,10);assert.equal(s.workerContracts.farm,now+WORKER_DAY_MS);assert.equal(settleWorkerWages(s,now+WORKER_DAY_MS),true);assert.equal(s.workers.length,0);
  const eventFarm=newGame();activeEvents.doubleXp=true;addXp(eventFarm,10);assert.equal(eventFarm.xp,20);activeEvents.doubleXp=false;
  const train=newGame();train.inventory={carrot:8,corn:6,milk:3};train.maxStorage=100;assert.equal(loadTrainCargo(train,0,60_000),true);assert.equal(loadTrainCargo(train,0,60_000),false);assert.equal(loadTrainCargo(train,1,60_000),true);assert.equal(loadTrainCargo(train,2,60_000),true);const paid=train.money;assert.equal(loadTrainCargo(train,2,60_000),false);assert.equal(train.money,paid);
  console.log('Synthetic farming, storage, production, wages, local duplicate claims and train cargo checks passed.');
}finally{await vite.close();}
