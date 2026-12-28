import { addXp, type GameState } from '../state';

export type QuestMetric='harvest'|'produce'|'orders'|'sales'|'revenue'|'trains';
type Counters=Record<QuestMetric,number>;
export interface QuestProgress {day:string;daily:Counters;totals:Counters;dailyClaimed:string[];achievementClaimed:string[]}
const empty=():Counters=>({harvest:0,produce:0,orders:0,sales:0,revenue:0,trains:0});
export const DAILY_QUESTS=[
  {id:'harvest',name:'Thu hoạch nông sản',metric:'harvest',target:10},
  {id:'produce',name:'Thu thành phẩm',metric:'produce',target:3},
  {id:'orders',name:'Hoàn thành đơn hàng',metric:'orders',target:2},
  {id:'sales',name:'Bán hàng tại chợ',metric:'sales',target:2},
  {id:'revenue',name:'Kiếm tiền từ bán hàng',metric:'revenue',target:500},
] as const;
export const ACHIEVEMENTS=[
  {id:'revenue',name:'Doanh thu',metric:'revenue',thresholds:[1000,10000,100000]},
  {id:'trains',name:'Chuyến tàu xuất khẩu',metric:'trains',thresholds:[1,10,50]},
  {id:'plots',name:'Diện tích canh tác',metric:'plots',thresholds:[10,30,80]},
  {id:'buildings',name:'Công trình đã xây',metric:'buildings',thresholds:[3,8,20]},
] as const;
export function quests(state:GameState,now=Date.now()):QuestProgress {
  const day=new Date(now).toISOString().slice(0,10);
  if(!state.questProgress)state.questProgress={day,daily:empty(),totals:empty(),dailyClaimed:[],achievementClaimed:[]};
  const q=state.questProgress;
  q.daily={...empty(),...q.daily};q.totals={...empty(),...q.totals};
  if(!Array.isArray(q.dailyClaimed))q.dailyClaimed=[];if(!Array.isArray(q.achievementClaimed))q.achievementClaimed=[];
  if(q.day!==day){q.day=day;q.daily=empty();q.dailyClaimed=[];}
  return q;
}
export function recordQuest(state:GameState,metric:QuestMetric,amount=1,now=Date.now()){
  if(!Number.isFinite(amount)||amount<=0)return;const q=quests(state,now);q.daily[metric]+=amount;q.totals[metric]+=amount;
}
export function achievementValue(state:GameState,id:string,now=Date.now()):number {
  const q=quests(state,now);if(id==='plots')return state.plots.filter(p=>p.unlocked).length;
  if(id==='buildings')return state.structures.filter(s=>s.unlocked).length+state.houses.length+state.modelDecorations.filter(m=>['factory','forge','market','restaurant','fast_food','hotel'].includes(m.kind)).length;
  return q.totals[id as QuestMetric]||0;
}
export function claimDaily(state:GameState,id:string,now=Date.now()):boolean {
  const q=quests(state,now),task=DAILY_QUESTS.find(t=>t.id===id);
  if(!task||q.dailyClaimed.includes(id)||q.daily[task.metric]<task.target)return false;
  q.dailyClaimed.push(id);state.money+=200;addXp(state,60);return true;
}
export function claimAchievement(state:GameState,id:string,tier:number,now=Date.now()):boolean {
  const q=quests(state,now),a=ACHIEVEMENTS.find(item=>item.id===id),key=`${id}:${tier}`;
  if(!a||!Number.isInteger(tier)||tier<0||tier>2||q.achievementClaimed.includes(key)||achievementValue(state,id,now)<a.thresholds[tier])return false;
  q.achievementClaimed.push(key);state.money+=500*(tier+1);addXp(state,100*(tier+1));return true;
}
export function questBadge(state:GameState,now=Date.now()):number {
  const q=quests(state,now);
  return DAILY_QUESTS.filter(t=>q.daily[t.metric]>=t.target&&!q.dailyClaimed.includes(t.id)).length+
    ACHIEVEMENTS.reduce((sum,a)=>sum+a.thresholds.filter((target,i)=>achievementValue(state,a.id,now)>=target&&!q.achievementClaimed.includes(`${a.id}:${i}`)).length,0);
}
