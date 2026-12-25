export type ModelGroup = 'buildings' | 'animals' | 'plants' | 'products' | 'landscape' | 'vehicles';
export const MODEL_GROUPS: Record<ModelGroup,string> = {
  vehicles:'Xe nông nghiệp', buildings:'Nhà & công trình', animals:'Vật nuôi & nhân vật', plants:'Cây trồng & cây cối', products:'Nông sản & thực phẩm', landscape:'Cầu, bến & cảnh quan'
};
export interface ModelCatalogItem { name:string; file:string; group:ModelGroup; cost:number; width:number; height:number; animate?:boolean; scaleY?:number; }
// These are placeable decorative copies. Functional farms and structures use their own menus.
export const MODEL_CATALOG = {
  forge:{name:'Lò rèn',file:'forge.glb',group:'buildings',cost:240,width:1.4,height:1.6},
  purple_flowers:{name:'Bụi hoa tím nhỏ',file:'flower-purple.glb',group:'plants',cost:35,width:.75,height:.65},
  yellow_flowers:{name:'Bụi hoa vàng nhỏ',file:'flower-yellow.glb',group:'plants',cost:35,width:.75,height:.65},
  pink_flowers:{name:'Bụi hoa hồng nhỏ',file:'flower-pink.glb',group:'plants',cost:35,width:.75,height:.65},
  tractor:{name:'Máy cày',file:'tractor.glb',group:'vehicles',cost:300,width:1.35,height:1.1},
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
  carrot_plant:{name:'Cây cà rốt',file:'crop-carrot.glb',group:'plants',cost:40,width:.7,height:.85},
  corn_plant:{name:'Cây bắp',file:'crop-corn.glb',group:'plants',cost:40,width:.7,height:.85},
  sunflower:{name:'Cây hướng dương',file:'crop-sunflower.glb',group:'plants',cost:45,width:.7,height:.85},
  clover:{name:'Cây dâu minh họa',file:'crop-strawberry.glb',group:'plants',cost:40,width:.7,height:.85},
  small_plant:{name:'Cây dưa minh họa',file:'crop-watermelon.glb',group:'plants',cost:40,width:.7,height:.85},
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
} as const satisfies Record<string,ModelCatalogItem>;
export type ModelKind = keyof typeof MODEL_CATALOG;
export function isModelKind(value:unknown):value is ModelKind {return typeof value==='string' && Object.prototype.hasOwnProperty.call(MODEL_CATALOG,value);}
