import { CROPS, giveItem, totalInventory, type GameState } from '../state';
import { recordQuest } from './quests';

export type WorkshopKind = 'factory' | 'restaurant' | 'fast_food' | 'forge';
export interface Recipe { name:string; icon:string; kind:WorkshopKind; inputs:Record<string,number>; output:string; seconds:number; price:number }
export const RECIPES:Record<string,Recipe> = {
  milk_carton:{name:'Sữa đóng hộp',icon:'🥛',kind:'factory',inputs:{milk:2},output:'milk_carton',seconds:35,price:130},
  baked_goods:{name:'Bánh nướng',icon:'🥐',kind:'factory',inputs:{corn:2,egg:1},output:'baked_goods',seconds:45,price:180},
  strawberry_juice:{name:'Nước ép dâu',icon:'🍓',kind:'factory',inputs:{strawberry:2},output:'strawberry_juice',seconds:40,price:350},
  watermelon_juice:{name:'Nước ép dưa hấu',icon:'🍉',kind:'factory',inputs:{watermelon:2},output:'watermelon_juice',seconds:40,price:230},
  restaurant_meal:{name:'Món ăn nhà hàng',icon:'🍽️',kind:'restaurant',inputs:{carrot:2,baked_goods:1},output:'restaurant_meal',seconds:60,price:330},
  fast_meal:{name:'Suất ăn nhanh',icon:'🍔',kind:'fast_food',inputs:{corn:2,baked_goods:1},output:'fast_meal',seconds:45,price:300},
  tool_kit:{name:'Bộ công cụ',icon:'🧰',kind:'forge',inputs:{wood:3,stone:3},output:'tool_kit',seconds:50,price:200},
  iron_nails:{name:'Đinh sắt',icon:'🔩',kind:'forge',inputs:{stone:3},output:'iron_nails',seconds:30,price:90},
  reinforced_planks:{name:'Ván gia cố',icon:'🪵',kind:'forge',inputs:{wood:3,iron_nails:1},output:'reinforced_planks',seconds:40,price:160},
};
export interface ProductionJob { recipe:string; startsAt:number; readyAt:number }
export interface WorkshopState { slots:number; jobs:ProductionJob[] }
export interface RetailListing { id:string; item:string; quantity:number; revenue:number; readyAt:number }

export function itemAmount(state:GameState,item:string):number {return item==='wood'||item==='stone'?state.resources[item]:(state.inventory[item]||0);}
export function itemPrice(item:string):number {return CROPS[item as keyof typeof CROPS]?.sell ?? Object.values(RECIPES).find(r=>r.output===item)?.price ?? ({egg:24,milk:40,wool:50,cake:100,cheese:120,wood:15,stone:15} as Record<string,number>)[item] ?? 0;}
export function workshop(state:GameState,key:string):WorkshopState {
  state.workshops ||= {};
  const saved=state.workshops[key];
  if(!saved||!Array.isArray(saved.jobs))return state.workshops[key]={slots:3,jobs:[]};
  saved.slots=Math.max(3,Math.min(6,Math.floor(Number(saved.slots)||3)));
  return saved;
}
export function queueRecipe(state:GameState,key:string,kind:WorkshopKind,recipeId:string,now:number):boolean {
  const recipe=RECIPES[recipeId],queue=workshop(state,key);
  if(!recipe||recipe.kind!==kind||queue.jobs.length>=queue.slots||Object.entries(recipe.inputs).some(([item,n])=>itemAmount(state,item)<n))return false;
  for(const [item,n] of Object.entries(recipe.inputs)){if(item==='wood'||item==='stone')state.resources[item]-=n;else state.inventory[item]-=n;}
  const startsAt=Math.max(now,queue.jobs[queue.jobs.length-1]?.readyAt||now);
  queue.jobs.push({recipe:recipeId,startsAt,readyAt:startsAt+recipe.seconds*1000});return true;
}
export function collectProduct(state:GameState,key:string,now:number):string|null {
  const queue=workshop(state,key),job=queue.jobs[0],recipe=job&&RECIPES[job.recipe];
  if(!recipe||job.readyAt>now||totalInventory(state)>=state.maxStorage)return null;
  giveItem(state,recipe.output);queue.jobs.shift();recordQuest(state,'produce',1,now);return recipe.output;
}
export function listRetail(state:GameState,item:string,quantity:number,now:number):boolean {
  if(!Number.isSafeInteger(quantity)||quantity<1||item==='wood'||item==='stone'||!itemPrice(item)||(state.inventory[item]||0)<quantity)return false;
  state.retail ||= [];
  if(state.retail.length>=6)return false;
  state.inventory[item]-=quantity;
  const starts=Math.max(now,state.retail[state.retail.length-1]?.readyAt||now);
  state.retail.push({id:crypto.randomUUID(),item,quantity,revenue:Math.floor(itemPrice(item)*quantity*1.2),readyAt:starts+15000+Math.floor(Math.random()*15001)});
  return true;
}
export function claimRetail(state:GameState,id:string,now:number):number {
  const index=state.retail?.findIndex(item=>item.id===id)??-1;
  if(index<0||!state.retail||state.retail[index].readyAt>now)return 0;
  const [listing]=state.retail.splice(index,1);state.money+=listing.revenue;recordQuest(state,'sales',1,now);recordQuest(state,'revenue',listing.revenue,now);return listing.revenue;
}
