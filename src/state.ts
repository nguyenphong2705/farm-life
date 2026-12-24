export type CropId = 'carrot' | 'corn' | 'sunflower' | 'watermelon' | 'strawberry';
export type PlotStatus = 'empty' | 'growing' | 'ready';
export type StructureId = 'coop' | 'barn' | 'sheep' | 'bakery' | 'dairy' | 'stand';

export type ZoneId = 'center' | 'west_bank' | 'north_orchard' | 'south_dock';
export type ObstacleKind = 'tree_wild' | 'rock' | 'bush';
export interface Obstacle { id: string; x: number; y: number; kind: ObstacleKind; }
export interface Decoration { id: number; x: number; y: number; kind: 'path' | 'fence'; rotation: number; }
export const ZONES: Record<ZoneId, { name: string; level: number; cost: number; x: number; y: number }> = { center: {name:'Khu Trung Tâm',level:1,cost:0,x:4,y:4}, west_bank: {name:'Bờ Tây Qua Sông',level:4,cost:800,x:-6,y:4}, north_orchard: {name:'Vườn Đồi Phía Bắc',level:8,cost:1800,x:4,y:-6}, south_dock: {name:'Bến Sông Giao Thương',level:12,cost:3500,x:4,y:14} };
export interface Plot { id: number; x: number; y: number; unlocked: boolean; crop?: CropId; plantedAt?: number; watered: boolean; }
export interface Structure { id: StructureId; x: number; y: number; unlocked: boolean; level: number; timer: number; rotation?: number; }
export interface Order { id: number; title: string; needs: Partial<Record<CropId | 'egg' | 'milk' | 'wool' | 'cake' | 'cheese', number>>; reward: number; xp: number; }
export type WorkerRole = 'plant' | 'harvest' | 'manage';
export interface Sprinkler { id: number; x: number; y: number; }
export interface BoatOrder { needs: Order['needs']; reward: number; xp: number; expiresAt: number; }
export interface GameState {
  buildingLevels: { well: number; storage: number }; sprinklers: Sprinkler[]; workers: WorkerRole[]; boatOrder: BoatOrder | null; nextBoatAt: number; weather: { effects: boolean }; productionQueues: Partial<Record<'bakery'|'dairy', number[]>>;
  unlockedZones: ZoneId[]; obstacles: Obstacle[]; resources: { wood: number; stone: number }; decorations: Decoration[];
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
  dairy: { name: 'Xưởng sữa', icon: '🧀', cost: 1100, unlock: 5, cycle: 42, output: 'cheese' }, stand: { name: 'Sạp nông sản', icon: '🛒', cost: 700, unlock: 3, cycle: 10 }
};

const KEY = 'sunnybrook-farm-save-v1';
const freshPlots = (): Plot[] => Array.from({ length: 12 }, (_, i) => ({ id: i, x: i % 4, y: Math.floor(i / 4), unlocked: i < 2, watered: false }));
const freshStructures = (): Structure[] => (Object.keys(STRUCTURES) as StructureId[]).map((id, i) => ({ id, x: 4 + (i % 3) * 1.25, y: 1 + Math.floor(i / 3) * 1.35, unlocked: id === 'stand', level: 1, timer: 0 }));
export const newGame = (): GameState => ({ buildingLevels: {well:1,storage:1}, sprinklers: [], workers: [], boatOrder: null, nextBoatAt: 0, weather: {effects:true}, productionQueues: {}, unlockedZones: ['center'], obstacles: [], resources: {wood:0,stone:0}, decorations: [], money: 180, xp: 0, level: 1, water: 10, maxWater: 10, storage: 0, maxStorage: 30, inventory: {}, plots: freshPlots(), structures: freshStructures(), unlockedPads: [], orders: makeOrders(), hired: false, farmerLevel: 1, speedLevel: 1, sound: true, lastSaved: Date.now(), tutorial: 0 });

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
  return { ...base, ...value, buildingLevels: { ...base.buildingLevels, ...value.buildingLevels }, sprinklers: Array.isArray(value.sprinklers) ? value.sprinklers : [], workers: Array.isArray(value.workers) ? value.workers : (value.hired ? ['harvest'] : []), boatOrder: value.boatOrder || null, nextBoatAt: value.nextBoatAt || 0, weather: { ...base.weather, ...value.weather }, productionQueues: value.productionQueues || {}, unlockedZones: Array.isArray(value.unlockedZones) ? Array.from(new Set<ZoneId>(['center', ...value.unlockedZones.filter(z => z in ZONES)])) : ['center'], obstacles: Array.isArray(value.obstacles) ? value.obstacles : [], resources: { wood: Number(value.resources?.wood) || 0, stone: Number(value.resources?.stone) || 0 }, decorations: Array.isArray(value.decorations) ? value.decorations : [] };
}
export function loadGame(): GameState {
  try { const raw = localStorage.getItem(KEY); if (!raw) return newGame(); const s = normalizeGame(JSON.parse(raw)); const offline = Math.min(86400, (Date.now() - s.lastSaved) / 1000); const standCount = s.structures.filter(x => x.id === 'stand' && x.unlocked).length; if (offline > 10 && standCount) s.money += Math.floor(offline / 10) * 8; s.lastSaved = Date.now(); return s; } catch { return newGame(); }
}
export function saveGame(state: GameState) { state.lastSaved = Date.now(); localStorage.setItem(KEY, JSON.stringify(state)); }
export const activeEvents = { doubleXp: false, upgradeDiscount: false };
export function addXp(s: GameState, amount: number) { s.xp += amount * (activeEvents.doubleXp ? 2 : 1); while (s.xp >= s.level * 100) { s.xp -= s.level * 100; s.level++; s.maxWater += 2; s.maxStorage += 8; s.water = s.maxWater; } }
export function totalInventory(s: GameState) { return Object.values(s.inventory).reduce((a, b) => a + b, 0); }
export function giveItem(s: GameState, item: string, count = 1) { if (totalInventory(s) + count <= s.maxStorage) s.inventory[item] = (s.inventory[item] || 0) + count; }
export function takeItems(s: GameState, needs: Order['needs']) { for (const [key, n] of Object.entries(needs)) if ((s.inventory[key] || 0) < n!) return false; for (const [key, n] of Object.entries(needs)) s.inventory[key] -= n!; return true; }
export const statusOf = (plot: Plot, now: number): PlotStatus => !plot.crop ? 'empty' : (now - (plot.plantedAt || now)) / 1000 >= CROPS[plot.crop].grow / (plot.watered ? 2 : 1) ? 'ready' : 'growing';
