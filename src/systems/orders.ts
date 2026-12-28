import { CROPS, addXp, giveItem, takeItems, totalInventory, type CropId, type GameState, type Order } from '../state';
import { itemPrice } from './production';
import { recordQuest } from './quests';
import { trainVisit, villageState } from '../village';

export interface BoardSlot { order:Order|null; refillAt:number }
export interface OrdersProgress { board:BoardSlot[]; combo:number; chests:number; trainCycle:number; trainLoaded:boolean[]; trainDepartedAt:number }
const CARGO=[{carrot:8},{corn:6},{milk:3}] as const;

function makeBoardOrder(level:number):Order {
  const crops=(Object.keys(CROPS) as CropId[]).filter(id=>CROPS[id].unlock<=level);
  const crop=crops[Math.floor(Math.random()*crops.length)]||'carrot';
  const count=2+Math.min(5,Math.floor(level/8))+Math.floor(Math.random()*3);
  return {id:Date.now()*1000+Math.floor(Math.random()*1000),title:'Đơn nông sản',needs:{[crop]:count},reward:Math.ceil(CROPS[crop].sell*count*1.4),xp:20+count*5};
}
export function orders(state:GameState,now=Date.now()):OrdersProgress {
  if(!state.ordersProgress){
    const existing=Array.isArray(state.orders)?state.orders.slice(0,5):[];
    state.ordersProgress={board:existing.map(order=>({order,refillAt:0})),combo:0,chests:0,trainCycle:trainVisit(now).cycle,trainLoaded:[false,false,false],trainDepartedAt:0};
    while(state.ordersProgress.board.length<5)state.ordersProgress.board.push({order:makeBoardOrder(state.level),refillAt:0});
  }
  const o=state.ordersProgress;
  for(const slot of o.board)if(!slot.order&&slot.refillAt<=now){slot.order=makeBoardOrder(state.level);slot.refillAt=0;}
  const current=trainVisit(now).cycle;
  if(current!==o.trainCycle && (o.trainLoaded.every(v=>!v)||o.trainLoaded.every(Boolean))){o.trainCycle=current;o.trainLoaded=[false,false,false];}
  return o;
}
export function deliverBoard(state:GameState,index:number,now=Date.now()):boolean {
  const o=orders(state,now),slot=o.board[index],order=slot?.order;
  if(!order||!takeItems(state,order.needs))return false;
  state.money+=order.reward;addXp(state,order.xp);recordQuest(state,'orders',1,now);recordQuest(state,'revenue',order.reward,now);
  o.combo++;if(o.combo>=5){o.combo=0;o.chests++;}
  slot.order=makeBoardOrder(state.level);return true;
}
export function cancelBoard(state:GameState,index:number,now=Date.now()):boolean {
  const o=orders(state,now),slot=o.board[index];if(!slot?.order)return false;
  slot.order=null;slot.refillAt=now+60000;o.combo=0;return true;
}
export function claimComboChest(state:GameState,now=Date.now()):boolean {
  const o=orders(state,now);if(o.chests<1||totalInventory(state)+2>state.maxStorage)return false;
  o.chests--;state.money+=500;giveItem(state,'iron_nails',2);return true;
}
export function trainCargo(index:number){return CARGO[index];}
export function loadTrainCargo(state:GameState,index:number,now=Date.now()):boolean {
  const o=orders(state,now),visit=trainVisit(now),village=villageState(state),needs=CARGO[index];
  if(!needs||!visit.atStation||village.trainClaimedCycle===visit.cycle||o.trainLoaded[index])return false;
  const isLast=o.trainLoaded.filter(v=>!v).length===1,freed=Object.values(needs).reduce((sum,n)=>sum+n,0);
  if(isLast&&totalInventory(state)-freed+2>state.maxStorage)return false;
  if(!takeItems(state,needs))return false;
  o.trainLoaded[index]=true;
  if(o.trainLoaded.every(Boolean)){
    state.money+=2000;addXp(state,250);giveItem(state,'reinforced_planks',2);o.trainCycle=visit.cycle;o.trainDepartedAt=now;
    village.trainClaimedCycle=visit.cycle;recordQuest(state,'trains',1,now);recordQuest(state,'orders',1,now);recordQuest(state,'revenue',2000,now);
  }
  return true;
}
export function createBoatOrder(state:GameState,now:number) {
  const canProcess=state.structures.some(s=>s.unlocked&&(s.id==='bakery'||s.id==='dairy'))||state.modelDecorations.some(m=>m.kind==='factory');
  const needs:Order['needs']=canProcess?{carrot:5,baked_goods:1}:{carrot:8,corn:6,milk:3};
  const base=Object.entries(needs).reduce((sum,[id,n])=>sum+itemPrice(id)*(n||0),0);
  return {needs,reward:Math.ceil(base*1.5),xp:150,expiresAt:now+1800000};
}
