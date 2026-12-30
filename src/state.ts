import { isModelKind, type ModelKind } from './modelCatalog';
import type { RetailListing, WorkshopState } from './systems/production';
import type { QuestProgress } from './systems/quests';
import { recordQuest } from './systems/quests';
import type { OrdersProgress } from './systems/orders';
import type { HelperContract } from './systems/helpers';
export type CropId = 'carrot' | 'corn' | 'sunflower' | 'watermelon' | 'strawberry';
export type PlotStatus = 'empty' | 'growing' | 'ready';
export type StructureId = 'coop' | 'barn' | 'sheep' | 'bakery' | 'dairy' | 'stand' | 'hostel' | 'restaurant' | 'fast_food';

export type ZoneId = 'center' | 'west_bank' | 'north_orchard' | 'south_dock' | 'west_meadow' | 'east_hills' | 'south_meadow' | 'north_highlands';
export type ObstacleKind = 'tree_wild' | 'rock' | 'bush';
export interface Obstacle { id: string; x: number; y: number; kind: ObstacleKind; }
export interface ModelDecoration { id:string; kind:ModelKind; x:number; y:number; rotation:number; visualScale?:number; }
export type HouseKind = 'large' | 'small' | 'wooden';
export interface House { id:string; kind:HouseKind; x:number; y:number; rotation:number; visualScale?:number; }
export const HOUSE_TYPES:Record<HouseKind,{name:string;cost:number}> = {large:{name:'Nhà lớn',cost:1500},small:{name:'Nhà nhỏ',cost:700},wooden:{name:'Nhà gỗ',cost:450}};
export type WaterFacilityKind = 'well' | 'water_tank';
export interface WaterFacility { id: string; kind: WaterFacilityKind; x: number; y: number; }
export const WATER_FACILITIES: Record<WaterFacilityKind, {cost:number;capacity:number}> = {well:{cost:250,capacity:5},water_tank:{cost:900,capacity:20}};
export type BridgeKind = 'wood' | 'wide';
export interface Bridge { id: string; y: number; kind: BridgeKind; }
export const BRIDGE_COSTS: Record<BridgeKind, number> = { wood: 500, wide: 1100 };
export interface Decoration { id: number; x: number; y: number; kind: 'path' | 'fence'; rotation: number; }
export const ZONES: Record<ZoneId, { name: string; level: number; cost: number; x: number; y: number }> = { center: {name:'Khu Trung Tâm',level:1,cost:0,x:4,y:4}, west_bank: {name:'Bờ Tây Qua Sông',level:4,cost:800,x:-6,y:4}, north_orchard: {name:'Vườn Đồi Phía Bắc',level:8,cost:1800,x:4,y:-6}, south_dock: {name:'Bến Sông Giao Thương',level:12,cost:3500,x:4,y:14}, west_meadow: {name:'Đồng Cỏ Phía Tây',level:10,cost:3000,x:-15,y:4}, east_hills: {name:'Đồi Du Lịch Phía Đông',level:12,cost:4500,x:14,y:4}, south_meadow: {name:'Thảo Nguyên Phía Nam',level:14,cost:6000,x:4,y:20}, north_highlands: {name:'Cao Nguyên Phía Bắc',level:16,cost:7500,x:4,y:-12} };
export interface Plot { id: number; x: number; y: number; unlocked: boolean; crop?: CropId; plantedAt?: number; watered: boolean; }
export interface Structure { id: StructureId; x: number; y: number; unlocked: boolean; level: number; timer: number; rotation?: number; visualScale?:number; }
export interface Order { id: number; title: string; needs: Partial<Record<CropId | 'egg' | 'milk' | 'wool' | 'cake' | 'cheese' | 'baked_goods', number>>; reward: number; xp: number; }
export type WorkerRole = 'farm' | 'livestock' | 'bakery' | 'dairy';
export const WORKER_DAY_MS = 24 * 60 * 60 * 1000;
export const WORKER_DAILY_COST = 50;
export const WORKER_ROLES: WorkerRole[] = ['farm', 'livestock', 'bakery', 'dairy'];
export interface Sprinkler { id: number; x: number; y: number; }
export interface BoatOrder { needs: Order['needs']; reward: number; xp: number; expiresAt: number; }
export interface GameState {
  countrysideLayoutVersion?: number;
  utility?: { energy:number; water:number; lastAt:number };
  tourism?: { visits:number; revenue:number };
  unlockedDistrictLots: string[];
  townIncomeAt: number;
  helper?: HelperContract;
  ordersProgress?: OrdersProgress;
  questProgress?: QuestProgress;
  workshops?: Record<string,WorkshopState>;
  retail?: RetailListing[];
  village?: { trainClaimedCycle:number; artisan:{recipe:string;readyAt:number}[]; questDay:string; questsClaimed:string[] };
  buildingLevels: { well: number; storage: number }; sprinklers: Sprinkler[]; workers: WorkerRole[]; workerCrop: CropId; workerContracts: Partial<Record<WorkerRole, number>>; boatOrder: BoatOrder | null; nextBoatAt: number; weather: { effects: boolean }; productionQueues: Partial<Record<'bakery'|'dairy', number[]>>;
  unlockedZones: ZoneId[]; obstacles: Obstacle[]; resources: { wood: number; stone: number }; decorations: Decoration[]; bridges: Bridge[]; waterFacilities: WaterFacility[]; houses: House[]; modelDecorations: ModelDecoration[];
  money: number; xp: number; level: number; water: number; maxWater: number; storage: number; maxStorage: number;
  inventory: Record<string, number>; plots: Plot[]; structures: Structure[]; unlockedPads: string[];
  orders: Order[]; hired: boolean; farmerLevel: number; speedLevel: number; sound: boolean; lastSaved: number; tutorial: number;
}

export const CROPS: Record<CropId, { name: string; icon: string; seed: number; grow: number; sell: number; xp: number; unlock: number; color: string }> = {
  carrot: { name: 'Cà rốt', icon: '🥕', seed: 4, grow: 18, sell: 12, xp: 8, unlock: 1, color: '#f59e0b' },
  corn: { name: 'Ngô vàng', icon: '🌽', seed: 9, grow: 32, sell: 27, xp: 14, unlock: 2, color: '#facc15' },
  sunflower: { name: 'Hướng dương', icon: '🌻', seed: 15, grow: 45, sell: 48, xp: 20, unlock: 3, color: '#fbbf24' },
  watermelon: { name: 'Dưa hấu', icon: '🍉', seed: 28, grow: 65, sell: 95, xp: 32, unlock: 4, color: '#fb7185' },
  strawberry: { name: 'Dâu tây', icon: '🍓', seed: 42, grow: 90, sell: 150, xp: 48, unlock: 5, color: '#f43f5e' }
};
export const PAD_COSTS: Record<string, number> = { east: 220, north: 460, barnyard: 900, market: 1500 };
export const STRUCTURES: Record<StructureId, { name: string; icon: string; cost: number; unlock: number; cycle: number; output?: string }> = {
  coop: { name: 'Chuồng gà', icon: '🐔', cost: 260, unlock: 2, cycle: 22, output: 'egg' }, barn: { name: 'Chuồng bò', icon: '🐄', cost: 520, unlock: 3, cycle: 30, output: 'milk' },
  sheep: { name: 'Chuồng cừu', icon: '🐑', cost: 760, unlock: 4, cycle: 38, output: 'wool' }, bakery: { name: 'Lò bánh mì', icon: '🥐', cost: 900, unlock: 4, cycle: 35, output: 'cake' },
  dairy: { name: 'Xưởng sữa', icon: '🧀', cost: 1100, unlock: 5, cycle: 42, output: 'cheese' }, stand: { name: 'Sạp nông sản', icon: '🛒', cost: 700, unlock: 3, cycle: 10 }, hostel: { name: 'Hostel', icon: '🏡', cost: 2500, unlock: 8, cycle: 60 }, restaurant: { name: 'Nhà hàng', icon: '🍽️', cost: 3500, unlock: 10, cycle: 60 }, fast_food: { name: 'Quầy đồ ăn nhanh', icon: '🍔', cost: 1800, unlock: 6, cycle: 60 }
};

const KEY = 'sunnybrook-farm-save-v1';
const freshPlots = (): Plot[] => Array.from({ length: 12 }, (_, i) => ({ id: i, x: i % 4, y: Math.floor(i / 4), unlocked: i < 2, watered: false }));
const freshStructures = (): Structure[] => (Object.keys(STRUCTURES) as StructureId[]).map((id, i) => ({ id, x: 4 + (i % 3) * 1.25, y: 1 + Math.floor(i / 3) * 1.35, unlocked: id === 'stand', level: 1, timer: 0 }));
export const newGame = (): GameState => ({ unlockedDistrictLots: [], townIncomeAt: Date.now(), helper:undefined, ordersProgress:undefined, questProgress:undefined, workshops:{}, retail:[], buildingLevels: {well:1,storage:1}, sprinklers: [], workers: [], workerCrop: 'carrot', workerContracts: {}, boatOrder: null, nextBoatAt: 0, weather: {effects:true}, productionQueues: {}, unlockedZones: ['center'], obstacles: [], resources: {wood:0,stone:0}, decorations: [], bridges: [], waterFacilities: [], houses: [], modelDecorations: [], money: 180, xp: 0, level: 1, water: 10, maxWater: 10, storage: 0, maxStorage: 30, inventory: {}, plots: freshPlots(), structures: freshStructures(), unlockedPads: [], orders: makeOrders(), hired: false, farmerLevel: 1, speedLevel: 1, sound: true, lastSaved: Date.now(), tutorial: 0 });

function makeOrders(): Order[] {
  const pool = [
    { title: 'Bữa sáng đồng quê', needs: { carrot: 2, egg: 1 }, reward: 110, xp: 35 },
    { title: 'Giỏ rau hội chợ', needs: { corn: 2, sunflower: 1 }, reward: 220, xp: 65 },
    { title: 'Tiệc dâu mùa hè', needs: { strawberry: 2, watermelon: 1 }, reward: 420, xp: 100 },
    { title: 'Bếp trưởng gọi món', needs: { cake: 1, cheese: 1 }, reward: 520, xp: 130 },
  ];
  return pool.sort(() => Math.random() - .5).slice(0, 3).map((o, i) => ({ ...o, id: Date.now() + i }));
}
export function normalizeGame(value: Partial<GameState>): GameState {
  const base = newGame();
  const structures = Array.isArray(value.structures) ? [...value.structures] : base.structures;
  for (const item of base.structures) if (!structures.some(s => s.id === item.id)) structures.push(item);
  const legacyWorkers = Array.isArray(value.workers) ? value.workers as string[] : [];
  const roles = new Set<WorkerRole>();
  for (const role of legacyWorkers) {
    if (WORKER_ROLES.includes(role as WorkerRole)) roles.add(role as WorkerRole);
    else if (role === 'plant' || role === 'harvest') roles.add('farm');
    else if (role === 'manage') { roles.add('livestock'); roles.add('bakery'); roles.add('dairy'); }
  }
  if (value.hired) roles.add('farm');
  const workerContracts: Partial<Record<WorkerRole, number>> = {};
  for (const role of roles) { const until = value.workerContracts?.[role]; workerContracts[role] = typeof until === 'number' && Number.isFinite(until) ? until : Date.now() + WORKER_DAY_MS; }
  const tourism=value.tourism&&Number.isFinite(value.tourism.visits)&&Number.isFinite(value.tourism.revenue)?{visits:Math.max(0,value.tourism.visits),revenue:Math.max(0,value.tourism.revenue)}:undefined;
  const utility=value.utility&&Number.isFinite(value.utility.energy)&&Number.isFinite(value.utility.water)&&Number.isFinite(value.utility.lastAt)?{energy:Math.max(0,Math.floor(value.utility.energy)),water:Math.max(0,Math.floor(value.utility.water)),lastAt:Math.max(0,value.utility.lastAt)}:undefined;
  return { ...base, ...value, tourism, utility, unlockedDistrictLots: Array.isArray(value.unlockedDistrictLots) ? [...new Set(value.unlockedDistrictLots.filter((id): id is string => typeof id === 'string'))] : [], townIncomeAt: typeof value.townIncomeAt === 'number' && Number.isFinite(value.townIncomeAt) ? value.townIncomeAt : Date.now(), structures, hired: false, workers: [...roles], workerCrop: value.workerCrop && value.workerCrop in CROPS ? value.workerCrop : 'carrot', workerContracts, buildingLevels: { ...base.buildingLevels, ...value.buildingLevels }, sprinklers: Array.isArray(value.sprinklers) ? value.sprinklers : [], boatOrder: value.boatOrder || null, nextBoatAt: value.nextBoatAt || 0, weather: { ...base.weather, ...value.weather }, productionQueues: value.productionQueues || {}, unlockedZones: Array.isArray(value.unlockedZones) ? Array.from(new Set<ZoneId>(['center', ...value.unlockedZones.filter(z => z in ZONES)])) : ['center'], obstacles: Array.isArray(value.obstacles) ? value.obstacles : [], resources: { wood: Number(value.resources?.wood) || 0, stone: Number(value.resources?.stone) || 0 }, decorations: Array.isArray(value.decorations) ? value.decorations : [], modelDecorations: Array.isArray(value.modelDecorations) ? value.modelDecorations.filter(d=>d && typeof d.id==='string' && Number.isFinite(d.x) && Number.isFinite(d.y) && isModelKind(d.kind)).map(d=>({...d,rotation:Number.isInteger(d.rotation)?d.rotation:0})) : [], houses: Array.isArray(value.houses) ? value.houses.filter(h=>h && typeof h.id==='string' && Number.isFinite(h.x) && Number.isFinite(h.y) && (h.kind==='large'||h.kind==='small'||h.kind==='wooden')).map(h=>({...h,rotation:Number.isInteger(h.rotation)?h.rotation:0})) : [], waterFacilities: Array.isArray(value.waterFacilities) ? value.waterFacilities.filter(f=>f && typeof f.id==='string' && Number.isFinite(f.x) && Number.isFinite(f.y) && (f.kind==='well'||f.kind==='water_tank')) : [], bridges: Array.isArray(value.bridges) ? value.bridges.filter(b=>b && typeof b.id==='string' && Number.isInteger(b.y) && (b.kind==='wood'||b.kind==='wide')) : [] };
}
// Simulate up to 24 hours of worker tasks on return. Deadlines and crop times
// must already be translated to the same clock as start/end.
export function advanceOfflineWorkers(state: GameState, start: number, end: number): boolean {
  if (state.level < 5 || !state.workers.length || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) return false;
  const limit = Math.min(end, start + WORKER_DAY_MS);
  let changed = false;
  for (let now = start + 5000; now <= limit; now += 5000) {
    if (settleWorkerWages(state, now)) changed = true;
    if (!state.workers.length) break;
    for (const id of ['bakery','dairy'] as const) {
      const q = state.productionQueues[id] ||= [];
      while (q.length && q[0] <= now && totalInventory(state) < state.maxStorage) { giveItem(state, STRUCTURES[id].output!, 1); q.shift(); changed = true; }
      const building = state.structures.find(s => s.id === id && s.unlocked);
      if (state.workers.includes(id) && building && q.length < 5) { q.push(Math.max(now, q[q.length - 1] || 0) + STRUCTURES[id].cycle * 1000 * Math.pow(.85, building.level - 1)); changed = true; }
    }
    if (state.workers.includes('farm')) for (const plot of state.plots) {
      if (!plot.unlocked) continue;
      if (plot.crop && statusOf(plot, now) === 'ready' && totalInventory(state)<state.maxStorage) { const crop = CROPS[plot.crop]; giveItem(state, plot.crop, 1); state.money += crop.sell; addXp(state, crop.xp); recordQuest(state,'harvest',1,now);recordQuest(state,'revenue',crop.sell,now);plot.crop = undefined; plot.watered = false; changed = true; }
      if (!plot.crop && state.money >= CROPS[state.workerCrop].seed) { state.money -= CROPS[state.workerCrop].seed; plot.crop = state.workerCrop; plot.plantedAt = now; plot.watered = false; changed = true; }
      if (plot.crop && !plot.watered) { if (state.water <= 0) state.water = state.maxWater; if (state.water > 0) { state.water--; plot.watered = true; changed = true; } }
    }
    if (state.workers.includes('livestock')) for (const building of state.structures) {
      if (!building.unlocked || !(['coop','barn','sheep'] as StructureId[]).includes(building.id)) continue;
      building.timer += 5; const cycle = STRUCTURES[building.id].cycle * Math.pow(.85, Math.max(0, building.level - 1));
      while (building.timer >= cycle) { building.timer -= cycle; giveItem(state, STRUCTURES[building.id].output!, 2); changed = true; }
    }
  }
  if (end > limit) {
    for (const role of [...state.workers]) if ((state.workerContracts[role] ?? 0) <= end) { state.workers = state.workers.filter(item => item !== role); delete state.workerContracts[role]; changed = true; }
  } else if (settleWorkerWages(state, end)) changed = true;
  return changed;
}
export function loadGame(): GameState {
  try { const raw = localStorage.getItem(KEY); if (!raw) return newGame(); const s = normalizeGame(JSON.parse(raw)); const now = Date.now(); const savedAt = s.lastSaved; advanceOfflineWorkers(s, savedAt, now); s.lastSaved = Date.now(); return s; } catch { return newGame(); }
}
// Contracts are paid in advance; a failed renewal stops that worker without debt.
export function settleWorkerWages(state: GameState, now: number): boolean {
  let changed = false;
  for (;;) {
    let next: WorkerRole | undefined;
    for (const role of state.workers) {
      const due = state.workerContracts[role];
      if (due !== undefined && due <= now && (!next || due < state.workerContracts[next]!)) next = role;
    }
    if (!next) break;
    changed = true;
    if (state.money >= WORKER_DAILY_COST) {
      state.money -= WORKER_DAILY_COST;
      state.workerContracts[next]! += WORKER_DAY_MS;
    } else {
      state.workers = state.workers.filter(role => role !== next);
      delete state.workerContracts[next];
    }
  }
  return changed;
}
export function saveGame(state: GameState) { state.lastSaved = Date.now(); localStorage.setItem(KEY, JSON.stringify(state)); }
export const activeEvents = { doubleXp: false, upgradeDiscount: false };
export function addXp(s: GameState, amount: number) { s.xp += amount * (activeEvents.doubleXp ? 2 : 1); while (s.xp >= s.level * 100) { s.xp -= s.level * 100; s.level++; s.maxWater += 2; s.maxStorage += 8; s.water = s.maxWater; } }
export function totalInventory(s: GameState) { return Object.values(s.inventory).reduce((a, b) => a + b, 0); }
export function giveItem(s: GameState, item: string, count = 1) { if (totalInventory(s) + count <= s.maxStorage) s.inventory[item] = (s.inventory[item] || 0) + count; }
export function takeItems(s: GameState, needs: Order['needs']) { for (const [key, n] of Object.entries(needs)) if ((s.inventory[key] || 0) < n!) return false; for (const [key, n] of Object.entries(needs)) s.inventory[key] -= n!; return true; }
export const statusOf = (plot: Plot, now: number): PlotStatus => !plot.crop ? 'empty' : (now - (plot.plantedAt || now)) / 1000 >= CROPS[plot.crop].grow / (plot.watered ? 2 : 1) ? 'ready' : 'growing';
