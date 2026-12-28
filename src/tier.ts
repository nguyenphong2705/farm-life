/** Tier is derived from the existing level; it is not persisted separately. */
export interface TierDefinition { tier:number; name:string; minLevel:number; unlocks:readonly string[] }
export const TIERS:readonly TierDefinition[] = [
  {tier:1,name:'Nông trại sơ khai',minLevel:1,unlocks:['Cà rốt','Ô đất ban đầu']},
  {tier:2,name:'Làng nông nghiệp',minLevel:2,unlocks:['Ngô vàng','Chuồng gà']},
  {tier:3,name:'Làng thung lũng',minLevel:3,unlocks:['Hướng dương','Chuồng bò','Sạp nông sản']},
  {tier:4,name:'Thị trấn phát triển',minLevel:4,unlocks:['Dưa hấu','Chuồng cừu','Lò bánh mì']},
  {tier:5,name:'Trung tâm kinh tế',minLevel:5,unlocks:['Dâu tây','Xưởng sữa','Nông dân thuê']},
  {tier:6,name:'Thành phố du lịch',minLevel:6,unlocks:['Quầy đồ ăn nhanh']},
  {tier:7,name:'Thành phố Alpine',minLevel:8,unlocks:['Hostel','Vườn Đồi Phía Bắc']},
  {tier:8,name:'Thành phố công nghệ',minLevel:10,unlocks:['Nhà hàng','Đồng Cỏ Phía Tây']},
  {tier:9,name:'Siêu đô thị thung lũng',minLevel:12,unlocks:['Bến Sông Giao Thương','Đồi Du Lịch Phía Đông']},
  {tier:10,name:'God Valley huyền thoại',minLevel:16,unlocks:['Cao Nguyên Phía Bắc']},
];

export function tierForLevel(level:number):TierDefinition {
  const safe=Number.isFinite(level)?Math.max(1,Math.floor(level)):1;
  return [...TIERS].reverse().find(tier=>safe>=tier.minLevel) ?? TIERS[0];
}
/** Total XP needed to reach a level under the current unchanged XP formula. */
export function xpAtLevel(level:number):number {const n=Math.max(1,Math.floor(level));return 50*n*(n-1);}
export function tierProgress(level:number,xp:number) {
  const safe=Number.isFinite(level)?Math.max(1,Math.floor(level)):1;
  const current=tierForLevel(safe), next=TIERS[current.tier];
  const earned=xpAtLevel(safe)+Math.max(0,Number.isFinite(xp)?Math.min(xp,safe*100):0);
  const start=xpAtLevel(current.minLevel), end=next?xpAtLevel(next.minLevel):start;
  return {current,next,percent:next?Math.max(0,Math.min(100,(earned-start)/(end-start)*100)):100};
}
