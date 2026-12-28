export type ModelGroup = 'buildings' | 'animals' | 'plants' | 'products' | 'landscape' | 'vehicles' | 'utilities';
export const MODEL_GROUPS: Record<ModelGroup,string> = {
  vehicles:'Xe nông nghiệp', buildings:'Nhà & công trình', animals:'Vật nuôi & nhân vật', plants:'Cây trồng & cây cối', products:'Nông sản & thực phẩm', landscape:'Cầu, bến & cảnh quan', utilities:'Năng lượng & thủy lợi'
};
export type NatureVariant = 'cherry'|'maple'|'willow'|'apple'|'ancient'|'snow_pine'|'tulip'|'lavender'|'rose'|'bush'|'flower_bed'|'garden_rock'|'fish_pond';
export type UtilityKind='wind_generator'|'solar_array'|'hydro_plant'|'energy_storage'|'water_pump'|'water_reservoir';
export interface ModelCatalogItem { name:string; file:string; group:ModelGroup; cost:number; width:number; height:number; footprint:{w:number;h:number}; targetHeight:number; animate?:boolean; scaleY?:number; procedural?:NatureVariant; utility?:UtilityKind; unlockLevel:number; unlockTier:number; appeal:number; sellPrice:number; thumbnail:string; animationType:'none'|'sway'; }
// Most catalog entries are decorative copies. Utilities are explicitly marked
// and use their own menu and simulation; legacy functional structures stay separate.
const MODEL_BASE = {
  wind_generator:{name:'Tuabin gió',file:'water-tank.glb',group:'utilities',cost:850,width:1.6,height:2.3,utility:'wind_generator'},
  solar_array:{name:'Pin năng lượng mặt trời',file:'water-tank.glb',group:'utilities',cost:650,width:1.6,height:1,utility:'solar_array'},
  hydro_plant:{name:'Nhà máy thủy điện',file:'processing-factory.glb',group:'utilities',cost:1500,width:2.4,height:1.5,utility:'hydro_plant'},
  energy_storage:{name:'Trạm lưu trữ năng lượng',file:'water-tank.glb',group:'utilities',cost:700,width:1.6,height:1.2,utility:'energy_storage'},
  water_pump:{name:'Trạm bơm',file:'well.glb',group:'utilities',cost:500,width:1.6,height:1,utility:'water_pump'},
  water_reservoir:{name:'Hồ chứa nước',file:'water-tank.glb',group:'utilities',cost:750,width:1.8,height:.7,utility:'water_reservoir'},
  cherry_tree:{name:'Cây anh đào',file:'pine.glb',group:'plants',cost:240,width:1.5,height:2.1,procedural:'cherry'},
  maple_tree:{name:'Cây phong đỏ',file:'pine.glb',group:'plants',cost:220,width:1.4,height:2,procedural:'maple'},
  willow_tree:{name:'Cây liễu',file:'pine.glb',group:'plants',cost:220,width:1.4,height:2,procedural:'willow'},
  apple_tree:{name:'Cây táo cảnh',file:'pine.glb',group:'plants',cost:180,width:1.2,height:1.7,procedural:'apple'},
  ancient_tree:{name:'Cây cổ thụ',file:'pine.glb',group:'plants',cost:360,width:1.8,height:2.5,procedural:'ancient'},
  snow_pine:{name:'Cây thông tuyết',file:'pine.glb',group:'plants',cost:150,width:1,height:2,procedural:'snow_pine'},
  tulip_bed:{name:'Khóm hoa tulip',file:'flower-pink.glb',group:'plants',cost:70,width:.85,height:.65,procedural:'tulip'},
  lavender_bed:{name:'Khóm hoa lavender',file:'flower-purple.glb',group:'plants',cost:70,width:.85,height:.6,procedural:'lavender'},
  rose_bush:{name:'Bụi hoa hồng',file:'flower-pink.glb',group:'plants',cost:85,width:.85,height:.7,procedural:'rose'},
  garden_bush:{name:'Bụi cây xanh',file:'tall-grass.glb',group:'plants',cost:45,width:.85,height:.6,procedural:'bush'},
  wildflower_bed:{name:'Thảm hoa dại',file:'flower-yellow.glb',group:'plants',cost:90,width:.9,height:.35,procedural:'flower_bed'},
  garden_rock:{name:'Đá cảnh',file:'rock-medium.glb',group:'plants',cost:60,width:.85,height:.6,procedural:'garden_rock'},
  fish_pond:{name:'Hồ cá cảnh',file:'rock-medium.glb',group:'plants',cost:320,width:1.7,height:.3,procedural:'fish_pond'},
  forge:{name:'Lò rèn',file:'forge.glb',group:'buildings',cost:240,width:1.4,height:1.6},
  purple_flowers:{name:'Bụi hoa tím nhỏ',file:'flower-purple.glb',group:'plants',cost:35,width:.75,height:.65},
  yellow_flowers:{name:'Bụi hoa vàng nhỏ',file:'flower-yellow.glb',group:'plants',cost:35,width:.75,height:.65},
  pink_flowers:{name:'Bụi hoa hồng nhỏ',file:'flower-pink.glb',group:'plants',cost:35,width:.75,height:.65},
  tractor:{name:'Máy cày',file:'tractor.glb',group:'vehicles',cost:300,width:.9,height:.8},
  hotel:{name:'Khách sạn Hostel',file:'hotel.glb',group:'buildings',cost:350,width:1.7,height:1.2},
  town_house:{name:'Nhà phố',file:'town-house.glb',group:'buildings',cost:180,width:1.2,height:1.5},
  large_house:{name:'Nhà lớn',file:'house-large.glb',group:'buildings',cost:240,width:1.45,height:1.7},
  small_house:{name:'Nhà nhỏ',file:'house-small.glb',group:'buildings',cost:160,width:1.2,height:1.35},
  wooden_house:{name:'Nhà gỗ',file:'house-wooden.glb',group:'buildings',cost:150,width:1.2,height:1.35},
  restaurant:{name:'Nhà hàng',file:'restaurant.glb',group:'buildings',cost:250,width:1.3,height:1.7},
  fast_food:{name:'Quầy đồ ăn nhanh',file:'fast-food-stall.glb',group:'buildings',cost:220,width:1.3,height:1.7},
  market:{name:'Chợ nông sản',file:'market.glb',group:'buildings',cost:220,width:1.3,height:1.4},
  farm:{name:'Nhà nông trại',file:'farm.glb',group:'buildings',cost:180,width:1.3,height:1.5},
  factory:{name:'Nhà máy chế biến',file:'processing-factory.glb',group:'buildings',cost:240,width:1.3,height:1.7},
  stable:{name:'Chuồng trại',file:'fantasy-stable.glb',group:'buildings',cost:180,width:1.4,height:1.3},
  open_barn:{name:'Chuồng mở',file:'open-barn.glb',group:'buildings',cost:180,width:1.4,height:1.3},
  barn:{name:'Nhà kho',file:'barn.glb',group:'buildings',cost:180,width:1.4,height:1.3},
  well:{name:'Giếng nước',file:'well.glb',group:'buildings',cost:100,width:1,height:1.35},
  tank:{name:'Bồn chứa nước',file:'water-tank.glb',group:'buildings',cost:180,width:1.2,height:1.8},
  farmer:{name:'Nông dân',file:'farmer.glb',group:'animals',cost:100,width:.55,height:1.05,animate:true},
  chicken:{name:'Gà',file:'chicken.glb',group:'animals',cost:60,width:.5,height:.5,animate:true},
  cow:{name:'Bò',file:'cow.glb',group:'animals',cost:100,width:.7,height:.8,animate:true},
  cow_variant:{name:'Bò mẫu 2',file:'cow-variant.glb',group:'animals',cost:100,width:.7,height:.8,animate:true},
  sheep:{name:'Cừu',file:'sheep.glb',group:'animals',cost:90,width:.65,height:.75,animate:true},
  pine:{name:'Cây thông',file:'pine.glb',group:'plants',cost:75,width:1.1,height:2},
  carrot_plant:{name:'Cây cà rốt',file:'crop-carrot.glb',group:'plants',cost:40,width:.9,height:1.0625},
  corn_plant:{name:'Cây bắp',file:'crop-corn.glb',group:'plants',cost:40,width:.9,height:1.0625},
  sunflower:{name:'Cây hướng dương',file:'crop-sunflower.glb',group:'plants',cost:45,width:.9,height:1.0625},
  clover:{name:'Cây dâu minh họa',file:'crop-strawberry.glb',group:'plants',cost:40,width:.9,height:1.0625},
  small_plant:{name:'Cây dưa minh họa',file:'crop-watermelon.glb',group:'plants',cost:40,width:.9,height:1.0625},
  strawberry:{name:'Trái dâu tây',file:'fruit-strawberry.glb',group:'products',cost:30,width:.5,height:.5},
  watermelon:{name:'Trái dưa hấu',file:'fruit-watermelon.glb',group:'products',cost:30,width:.5,height:.5},
  cake:{name:'Bánh ngọt',file:'bakery-product.glb',group:'products',cost:30,width:.5,height:.5},
  milk:{name:'Hộp sữa',file:'milk-carton.glb',group:'products',cost:30,width:.5,height:.5},
  table_food:{name:'Bàn đồ ăn',file:'restaurant-food.glb',group:'products',cost:60,width:.8,height:.8},
  wooden_bridge:{name:'Cầu gỗ',file:'wide-dock.glb',group:'landscape',cost:150,width:1.4,height:.8},
  wide_bridge:{name:'Cầu đường lớn',file:'wood-bridge.glb',group:'landscape',cost:180,width:1.4,height:.9},
  dock:{name:'Bến thuyền',file:'docks.glb',group:'landscape',cost:150,width:1.4,height:.9},
  sailboat:{name:'Thuyền buồm',file:'sail-ship.glb',group:'landscape',cost:200,width:1.4,height:1.4},
  mountain:{name:'Dãy núi',file:'mountains.glb',group:'landscape',cost:200,width:1.6,height:1.5},
  valley_terrain:{name:'Thung lũng núi',file:'valley-terrain.glb',group:'landscape',cost:300,width:1.6,height:1.5},
  waterfall:{name:'Thác nước',file:'waterfall.glb',group:'landscape',cost:200,width:1.4,height:1.2},
  straight_path:{name:'Đường thẳng',file:'path-straight.glb',group:'landscape',cost:25,width:.98,height:.2},
  fence:{name:'Hàng rào gỗ',file:'fence.glb',group:'landscape',cost:35,width:.98,height:.25,scaleY:2.2}
} as const satisfies Record<string,Omit<ModelCatalogItem,'footprint'|'targetHeight'|'unlockLevel'|'unlockTier'|'appeal'|'sellPrice'|'thumbnail'|'animationType'>>;
export type ModelKind = keyof typeof MODEL_BASE;
const FOOTPRINT_SIZE:Partial<Record<ModelKind,number>>={
  small_house:2,wooden_house:2,fast_food:2,well:2,tank:2,
  large_house:3,town_house:3,barn:3,open_barn:3,stable:3,market:3,restaurant:3,forge:3,
  factory:4,hotel:4,fish_pond:2,cherry_tree:2,maple_tree:2,willow_tree:2,apple_tree:2,ancient_tree:2,snow_pine:2,wind_generator:2,solar_array:2,hydro_plant:3,energy_storage:2,water_pump:2,water_reservoir:2,
};
export const MODEL_CATALOG = Object.fromEntries(Object.entries(MODEL_BASE).map(([key,item])=>{
  const side=FOOTPRINT_SIZE[key as ModelKind]??1;
  const multiplier=side===4?3.6:side===3?2.8:side===2?2.2:1;
  const nature='procedural' in item;
  const symbol=nature ? (item.procedural==='fish_pond'?'🐟':item.procedural==='garden_rock'?'🪨':['cherry','maple','willow','apple','ancient','snow_pine'].includes(item.procedural)?'🌳':['tulip','lavender','rose','flower_bed'].includes(item.procedural)?'🌸':'🌿') : '🌱';
  const thumbnail=`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="12" fill="#eaf3df"/><text x="32" y="46" text-anchor="middle" font-size="38">${symbol}</text></svg>`)}`;
  return [key,{...item,footprint:{w:side,h:side},targetHeight:item.height*multiplier,unlockLevel:1,unlockTier:1,appeal:nature?2:0,sellPrice:item.cost/2,thumbnail,animationType:nature&&['cherry','maple','willow','apple','ancient'].includes(item.procedural)?'sway':'none'}];
})) as Record<ModelKind,ModelCatalogItem>;
export const HOUSE_MODEL_KINDS = { large:'large_house', small:'small_house', wooden:'wooden_house' } as const;
export const STRUCTURE_MODEL_KINDS = { coop:'barn', barn:'open_barn', sheep:'stable', bakery:'factory', dairy:'factory', stand:'market', hostel:'hotel', restaurant:'restaurant', fast_food:'fast_food' } as const;
export const WATER_MODEL_KINDS = { well:'well', water_tank:'tank' } as const;
const LARGER_BUILDINGS = new Set<ModelKind>(['wooden_house','small_house','large_house','town_house','market','fast_food','restaurant','hotel','barn','open_barn','stable','factory','forge']);
export function newModelScale(kind:ModelKind):number {return LARGER_BUILDINGS.has(kind)?1.5:1;}
// Only explicitly versioned new placements use the larger footprint. Legacy
// saves retain their original geometry and collision cells.
export function modelFootprint(kind:ModelKind,visualScale?:number) {
  const scale=visualScale===1.5?1.5:1, fp=MODEL_CATALOG[kind].footprint;
  return {w:Math.ceil(fp.w*scale),h:Math.ceil(fp.h*scale)};
}
export function isModelKind(value:unknown):value is ModelKind {return typeof value==='string' && Object.prototype.hasOwnProperty.call(MODEL_CATALOG,value);}
