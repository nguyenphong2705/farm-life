import './styles.css';
import { Renderer, type Camera } from './renderer';
import { createCamera, orbitCamera, panCamera, zoomCamera } from './camera';
import { CROPS, STRUCTURES, PAD_COSTS, ZONES, BRIDGE_COSTS, WATER_FACILITIES, HOUSE_TYPES, activeEvents, addXp, giveItem, settleWorkerWages, WORKER_DAY_MS, WORKER_DAILY_COST, loadGame, newGame, saveGame, statusOf, takeItems, totalInventory, type CropId, type GameState, type StructureId, type ZoneId, type ObstacleKind, type WorkerRole, type BridgeKind, type WaterFacilityKind, type HouseKind } from './state';
import { beep } from './audio';
import { useFarmSync } from './hooks/useFarmSync';
import { googleAuth, initializeAuth, getOrCreateSession, isCloud, supabase } from './supabaseClient';
import type { User } from '@supabase/supabase-js';
import { openAdmin } from './components/admin';
import { createLanguageSwitcher, startTranslations, tr } from './i18n';
import { bridgeStatus, cellStatus, zoneAt, type Selection } from './placement';
import { MODEL_CATALOG, MODEL_GROUPS, isModelKind, type ModelKind, type ModelGroup, type ModelCatalogItem } from './modelCatalog';
import { editableItems, selectionKey, selectBetween, lineCells, groupPositions, validateGroup } from './batchEdit';
import { ARTISAN_RECIPES, trainVisit, villageState, villageAppeal, type ArtisanRecipe } from './village';
import type { CameraMode } from './graphics/CinematicCameraController';

const app=document.querySelector('#app')!; app.innerHTML=`<main class="shell"><header><div class="brand"><div class="logo">☀️</div><div><h1>Thung lũng <span>Lauterbrunnen</span></h1><p>GOD VALLEY · THUNG LŨNG LAUTERBRUNEN</p></div></div><div class="topStats"><div><small>TIỀN MẶT</small><b id="money">$180</b></div><div><small>CẤP ĐỘ</small><b id="level">LV. 1</b><em id="xp">0 / 100 XP</em></div><div><small>KHO HÀNG</small><b id="storage">0 / 30</b></div><button id="sound" class="iconBtn">🔊</button></div></header><section class="game"><canvas id="gameCanvas"></canvas><div class="toast" id="toast"></div><div class="tip" id="tip"><strong>🌱 Chào mừng, nông dân!</strong><br>Nhấn vào giếng nước rồi nhấn vào ô đất để trồng trọt.</div><div class="cameraHelp">↑↓←→ Xoay góc nhìn · Giữ Space + kéo chuột</div><div class="zoom"><button id="zoomIn" title="Phóng to" aria-label="Phóng to">＋</button><button id="zoomOut" title="Thu nhỏ" aria-label="Thu nhỏ">−</button><button id="resetView" title="Đặt lại góc nhìn" aria-label="Đặt lại góc nhìn">⌖</button></div></section><footer><div class="actionGroup"><button class="primary" id="shop">🛍 Cửa hàng</button><button id="build">🔨 Xây dựng</button><button id="decorate">🌿 Trang trí</button><button id="orders">📋 Đơn hàng <i>3</i></button></div><div class="actionGroup"><button id="hire">👩‍🌾 Thuê nông dân</button><button id="pan">⛶ Toàn cảnh</button><button id="weather">☀ Thời tiết</button></div></footer><aside class="panel" id="panel"></aside></main>`;
const header=document.querySelector('header')!; new ResizeObserver(()=>document.querySelector<HTMLElement>('.shell')!.style.setProperty('--header-height', `${header.getBoundingClientRect().height}px`)).observe(header);
const state=loadGame(), canvas=document.querySelector('#gameCanvas') as HTMLCanvasElement, renderer=new Renderer(canvas); let cam:Camera=createCamera(); let panelMode='shop'; let selectedCrop:CropId=state.workerCrop; let heldWater=false; let dragging=false,orbiting=false,spaceHeld=false,lastPointer={x:0,y:0};
canvas.tabIndex=0;canvas.setAttribute('aria-label','Bản đồ nông trại');
const cameraModes=document.createElement('div');
cameraModes.className='cameraModes';
cameraModes.setAttribute('aria-label',tr('Chế độ máy ảnh'));
const cameraModeNames:Record<CameraMode,string>={cinematic:'Điện ảnh',topDown:'Xây dựng (nhìn từ trên)',follow:'Theo sát',photo:'Chế độ chụp ảnh'};
function setCameraMode(mode:CameraMode){
  renderer.cameraMode=mode;
  if(mode==='photo'){arranging=false;selectedObject=null;renderer.preview=null;updateArrange();}
  if(mode==='cinematic') cam=createCamera();
  else if(mode==='topDown') {cam=createCamera();cam.pitch=1.52;cam.zoom=.24;}
  else if(mode==='follow') {cam=createCamera();cam.pitch=.7;cam.zoom=.6;}
  else {cam.pitch=.65;cam.zoom=Math.max(cam.zoom,.2);}
  document.body.classList.toggle('photoMode',mode==='photo');
  cameraModes.querySelectorAll<HTMLButtonElement>('button').forEach(button=>{
    const active=button.dataset.mode===mode;
    button.setAttribute('aria-pressed',String(active));
    if(button.dataset.mode==='photo')button.textContent=tr(active?'Thoát chế độ chụp ảnh':cameraModeNames.photo);
  });
}
for(const mode of Object.keys(cameraModeNames) as CameraMode[]){
  const button=document.createElement('button');button.type='button';button.dataset.mode=mode;
  button.textContent=tr(cameraModeNames[mode]);button.setAttribute('aria-pressed',String(mode==='cinematic'));
  button.onclick=()=>setCameraMode(mode==='photo'&&renderer.cameraMode==='photo'?'cinematic':mode);
  cameraModes.append(button);
}
document.querySelector('.game')!.append(cameraModes);
window.addEventListener('keydown',event=>{if(event.key==='Escape'&&renderer.cameraMode==='photo'){event.preventDefault();setCameraMode('cinematic');}});
const sync = useFarmSync(state, () => { selectedCrop=state.workerCrop; updateHud(false); updateGuide(); });
const authButton = document.createElement('button');
authButton.className = 'authButton';
authButton.textContent = 'Đăng nhập Google';
authButton.disabled = true;
document.querySelector('.topStats')!.append(authButton);
document.querySelector('.topStats')!.append(createLanguageSwitcher());
const accountDialog = document.createElement('dialog');
accountDialog.className = 'accountDialog';
accountDialog.setAttribute('aria-labelledby', 'accountTitle');
accountDialog.innerHTML = `<div class="accountHeader"><span class="accountIcon" aria-hidden="true">🌱</span><button class="accountClose" aria-label="Đóng">×</button></div><p class="accountEyebrow">THUNG LŨNG LAUTERBRUNNEN</p><h2 id="accountTitle">Kết nối nông trại</h2><p class="accountDescription"></p><div class="accountInfo" hidden><span class="accountStatus">● Đã đăng nhập</span><strong class="accountName"></strong><span class="accountEmail"></span><div class="gameId"><span><small>ID GAME</small><code></code></span><button class="copyGameId">Sao chép</button></div></div><form class="promoForm" hidden><label for="promoCode">Mã khuyến mãi</label><div><input id="promoCode" maxlength="32" placeholder="Nhập mã của bạn" required><button>Nhận quà</button></div><small class="promoMessage" role="status"></small></form><div class="accountChoices"><button class="accountPrimary" data-auth="link"><strong>Liên kết với Google</strong><small>Giữ nông trại khách hiện tại</small></button><button class="accountSecondary" data-auth="signin"><strong>Đăng nhập tài khoản đã có</strong><small>Mở nông trại đã liên kết với Google</small></button></div><p class="accountError" role="alert" hidden></p><button class="accountDone" hidden>Hoàn tất</button><button class="openAdmin">Quản trị</button>`;
document.body.append(accountDialog);
const accountDescription = accountDialog.querySelector<HTMLElement>('.accountDescription')!;
const accountInfo = accountDialog.querySelector<HTMLElement>('.accountInfo')!;
const accountName = accountDialog.querySelector<HTMLElement>('.accountName')!;
const accountEmail = accountDialog.querySelector<HTMLElement>('.accountEmail')!;
const accountChoices = accountDialog.querySelector<HTMLElement>('.accountChoices')!;
const accountError = accountDialog.querySelector<HTMLElement>('.accountError')!;
const accountDone = accountDialog.querySelector<HTMLButtonElement>('.accountDone')!;
let signedInUser: User | null = null;
let redeeming = false;
function showAccount(user: User | null) {
  const google = user?.identities?.some(identity => identity.provider === 'google') || user?.app_metadata?.provider === 'google' || user?.app_metadata?.providers?.includes('google');
  signedInUser = user && (google || user.is_anonymous === false) ? user : null;
  authButton.classList.toggle('signedIn', !!signedInUser);
  const identity = signedInUser?.identities?.find(item => item.provider === 'google');
  const displayName = identity?.identity_data?.full_name || identity?.identity_data?.name || signedInUser?.user_metadata?.full_name || signedInUser?.user_metadata?.name || signedInUser?.email || 'Nông dân';
  authButton.textContent = signedInUser ? `● ${displayName}` : 'Đăng nhập Google';
  authButton.setAttribute('aria-label', signedInUser ? 'Xem tài khoản đã đăng nhập' : 'Đăng nhập Google');
  accountDialog.querySelector<HTMLElement>('#accountTitle')!.textContent = signedInUser ? 'Tài khoản của bạn' : 'Kết nối nông trại';
  accountDescription.textContent = signedInUser ? 'Nông trại của bạn đã được kết nối với tài khoản này.' : 'Lưu tiến trình và trở lại nông trại trên thiết bị khác.';
  accountInfo.hidden = !signedInUser;
  accountChoices.hidden = !!signedInUser;
  accountDone.hidden = !signedInUser;
  accountName.textContent = displayName;
  accountEmail.textContent = signedInUser?.email || '';
  accountDialog.querySelector<HTMLElement>('.gameId code')!.textContent = signedInUser?.id || '';
  accountDialog.querySelector<HTMLFormElement>('.promoForm')!.hidden = !signedInUser;
}
accountDialog.querySelector<HTMLButtonElement>('.accountClose')!.onclick = () => { if (!redeeming) accountDialog.close(); };
accountDone.onclick = () => { if (!redeeming) accountDialog.close(); };
accountDialog.addEventListener('cancel', event => { if (redeeming) event.preventDefault(); });
accountDialog.addEventListener('click', event => { if (!redeeming && event.target === accountDialog) accountDialog.close(); });
accountDialog.querySelector<HTMLButtonElement>('.copyGameId')!.onclick = async () => {
  if (!signedInUser) return;
  const button = accountDialog.querySelector<HTMLButtonElement>('.copyGameId')!;
  try { await navigator.clipboard.writeText(signedInUser.id); button.textContent = 'Đã sao chép'; }
  catch { button.textContent = 'Chọn ID để sao chép'; }
};
accountDialog.querySelector<HTMLFormElement>('.promoForm')!.onsubmit = async event => {
  event.preventDefault();
  if (!supabase || redeeming) return;
  const form = event.currentTarget as HTMLFormElement;
  const button = form.querySelector('button')!;
  const message = form.querySelector<HTMLElement>('.promoMessage')!;
  const input = form.querySelector<HTMLInputElement>('input')!;
  redeeming = true; button.disabled = true; message.textContent = 'Đang đồng bộ nông trại…';
  let uncertain = false;
  try {
    if (!await sync.flush()) throw new Error('Không thể đồng bộ nông trại. Hãy kiểm tra kết nối và thử lại.');
    const { data, error } = await supabase.rpc('farm_redeem_code', { p_code: input.value.trim() });
    if (error) {
      if (!error.code) { uncertain = true; throw new Error('Chưa xác định được kết quả. Hãy tải lại trang khi có mạng để đồng bộ trước khi tiếp tục.'); }
      throw new Error(error.message);
    }
    state.money += Number(data);
    sync.changed(); updateHud(false); input.value = '';
    message.textContent = `Nhận thành công $${Number(data).toLocaleString('vi-VN')}!`;
  } catch (error) { message.textContent = error instanceof Error ? error.message : 'Không thể nhận quà.'; }
  finally { if (!uncertain) { redeeming = false; button.disabled = false; } }
};
accountDialog.querySelector<HTMLButtonElement>('.openAdmin')!.onclick = () => {
  if (redeeming) return;
  accountDialog.close();
  void openAdmin(async (email, password) => {
    if (!supabase) throw new Error('Supabase unavailable');
    redeeming = true;
    try {
      const current = await getOrCreateSession();
      if (!await sync.flush()) throw new Error('Không thể đồng bộ nông trại trước khi chuyển tài khoản.');
      saveGame(state);
      localStorage.setItem('sunnybrook-before-google-switch', JSON.stringify(state));
      sessionStorage.setItem('sunnybrook-google-switch-from', current.user.id);
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { sessionStorage.removeItem('sunnybrook-google-switch-from'); throw error; }
      window.location.reload();
    } catch (error) { redeeming = false; throw error; }
  }).catch(() => toast('Không thể mở quản trị.'));
};
let authReady = false;
canvas.style.pointerEvents = 'none';
document.querySelector<HTMLElement>('footer')!.style.pointerEvents = 'none';
const el=(id:string)=>document.querySelector('#'+id)! as HTMLElement; const toast=(msg:string)=>{el('toast').textContent=msg;el('toast').classList.add('show');setTimeout(()=>el('toast').classList.remove('show'),2400)}; const money=(n:number)=>'$'+Math.floor(n).toLocaleString('en-US');
function updateHud(changed=true){if(changed)sync.changed();el('money').textContent=money(state.money);el('level').textContent='LV. '+state.level;el('xp').textContent=`${state.xp} / ${state.level*100} XP`;el('storage').textContent=`${totalInventory(state)} / ${state.maxStorage}`;el('sound').textContent=state.sound?'🔊':'🔇';}
function openPanel(mode:string){panelMode=mode;const p=el('panel');p.classList.add('open'); if(mode==='shop'){p.innerHTML=`<div class="panelHead"><div><small>THỊ TRẤN LAUTERBRUNNEN</small><h2>Cửa hàng hạt giống</h2></div><button class="close">×</button></div><div class="seedGrid">${(Object.entries(CROPS) as [CropId,typeof CROPS[CropId]][]).map(([id,c])=>`<button class="seed ${selectedCrop===id?'selected':''}" data-crop="${id}" ${c.unlock>state.level?'disabled':''}><span>${c.icon}</span><b>${c.name}</b><small>⏱ ${c.grow}s · bán ${money(c.sell)}</small><strong>🌰 ${c.seed}</strong>${c.unlock>state.level?`<em>🔒 Cấp ${c.unlock}</em>`:''}</button>`).join('')}</div><div class="hint">Mẹo: Tưới nước giúp cây lớn nhanh gấp đôi.</div>`;} else if(mode==='decorate'){p.innerHTML=`<div class="panelHead"><div><small>THUNG LŨNG LAUTERBRUNNEN</small><h2>Trang trí</h2></div><button class="close">×</button></div><div class="padBlock"><b>🛤 Đường và hàng rào</b><button class="padBuy" data-place="path">Đường thẳng <strong>$25</strong></button><button class="padBuy" data-place="fence">Hàng rào gỗ <strong>$35</strong></button></div><div class="padBlock"><b>🧩 Bộ sưu tập mô hình</b><p>Bản trang trí. Công trình hoạt động, hạt giống và nhân công có ở mục riêng.</p>${(Object.entries(MODEL_GROUPS) as [ModelGroup,string][]).map(([group,name])=>`<details class="modelCatalogGroup" ${group==='vehicles'?'open':''}><summary>${name}</summary>${(Object.entries(MODEL_CATALOG) as [ModelKind,ModelCatalogItem][]).filter(([,item])=>item.group===group).map(([id,item])=>`<button class="padBuy" data-model="${id}">${item.name} <strong>${money(item.cost)}</strong></button>`).join('')}</details>`).join('')}</div>`;} else if(mode==='build'){p.innerHTML=`<div class="panelHead"><div><small>XƯỞNG & CÔNG TRÌNH</small><h2>Phát triển trang trại</h2></div><button class="close">×</button></div><div class="buildList">${(Object.entries(STRUCTURES) as [StructureId,typeof STRUCTURES[StructureId]][]).map(([id,s])=>`<button class="buildCard" data-build="${id}" ${s.unlock>state.level||state.structures.find(x=>x.id===id)?.unlocked?'disabled':''}><span>${s.icon}</span><div><b>${s.name}</b><small>${s.output?`Tạo ${({egg:'Trứng',milk:'Sữa',wool:'Len',cake:'Bánh',cheese:'Phô mai'} as Record<string,string>)[s.output] || s.output} mỗi ${s.cycle}s`:id==='hostel'?'Đón khách du lịch · thu $120 mỗi 60s':id==='restaurant'?'Phục vụ du khách · thu $180 mỗi 60s':id==='fast_food'?'Bán đồ ăn nhanh · thu $90 mỗi 60s':'Tự động bán nông sản'}</small></div><strong>${money(s.cost)}</strong></button>`).join('')}</div><div class="padBlock"><b>🌳 Phân khu</b>${(Object.entries(ZONES) as [ZoneId,typeof ZONES[ZoneId]][]).filter(([id])=>id!=='center').map(([id,z])=>`<button class="padBuy" data-zone="${id}" ${state.unlockedZones.includes(id)?'disabled':''}>${z.name} · LV. ${z.level}<strong>${state.unlockedZones.includes(id)?'ĐÃ MỞ':money(z.cost)}</strong></button>`).join('')}</div><div class="padBlock"><b>🏠 Nhà ở</b><p>Nhà trang trí cho thung lũng.</p><button class="padBuy" data-house="large">Nhà lớn <strong>$1,500</strong></button><button class="padBuy" data-house="small">Nhà nhỏ <strong>$700</strong></button><button class="padBuy" data-house="wooden">Nhà gỗ <strong>$450</strong></button></div><div class="padBlock"><b>💧 Công trình nước</b><button class="padBuy" data-water="well">Giếng nước nhỏ · +5 dung tích <strong>$250</strong></button><button class="padBuy" data-water="water_tank">Bồn chứa nước lớn · +20 dung tích <strong>$900</strong></button></div><div class="padBlock"><b>🌉 Xây cầu qua sông</b><p>Chọn một vị trí trên sông giữa hai bờ đã mở.</p><button class="padBuy" data-bridge="wood">Cầu gỗ <strong>$500</strong></button><button class="padBuy" data-bridge="wide">Cầu đường lớn <strong>$1,100</strong></button></div><div class="padBlock"><b>🌱 Ô ruộng & Trang trí</b><button class="padBuy" data-place="sprinkler">Vòi phun nước <strong>$300</strong></button><button class="padBuy" data-place="plot">Mua ô ruộng <strong>${money(plotCost())}</strong></button><button class="padBuy" data-place="path">Đường thẳng <strong>$25</strong></button><button class="padBuy" data-place="fence">Hàng rào gỗ <strong>$35</strong></button><p>🪵 Gỗ: ${state.resources.wood} · 🪨 Đá: ${state.resources.stone}</p></div><div class="padBlock"><b>⚡ Bệ mở rộng</b>${Object.entries(PAD_COSTS).map(([id,cost])=>`<button class="padBuy" data-pad="${id}" ${state.unlockedPads.includes(id)?'disabled':''}>${({east:'MỞ RỘNG',north:'KHU MỚI',barnyard:'CHĂN NUÔI',market:'CHỢ'} as Record<string,string>)[id] || id} <strong>${state.unlockedPads.includes(id)?'ĐÃ MỞ':money(cost)}</strong></button>`).join('')}</div>`;} else {p.innerHTML=`${state.boatOrder?`<div class="padBlock"><b>🚢 Thuyền VIP</b><p>${Object.entries(state.boatOrder.needs).map(([k,n])=>`${k} ×${n}`).join(' · ')}</p><p>${money(state.boatOrder.reward)} · ${state.boatOrder.xp} XP · ${Math.max(0,Math.ceil((state.boatOrder.expiresAt-Date.now())/60000))} phút</p><button id="claimBoat">Giao thuyền VIP</button></div>`:''}<div class="panelHead"><div><small>HỘI ĐỒNG THƯƠNG NHÂN</small><h2>Đơn hàng hôm nay</h2></div><button class="close">×</button></div><div class="orders">${state.orders.map(o=>`<div class="order"><div class="orderTitle"><b>${o.title}</b><strong>${money(o.reward)}</strong></div><div class="need">${Object.entries(o.needs).map(([k,n])=>`<span>${CROPS[k as CropId]?.icon||({egg:'🥚',milk:'🥛',wool:'🧶',cake:'🧁',cheese:'🧀'} as Record<string,string>)[k]} ×${n}</span>`).join('')}</div><button class="claim" data-order="${o.id}">Giao hàng +${o.xp} XP</button></div>`).join('')}</div>`;} attachPanelEvents();}
function plotCost(){return 100 + state.plots.length*25;}
let pendingPlace: 'plot'|'path'|'fence'|'sprinkler'|null=null;
let pendingDecorationRotation=0;
let pendingBuilding: StructureId | null=null;
let pendingBridge: BridgeKind | null=null;
let pendingWater: WaterFacilityKind | null=null;
let pendingHouse: HouseKind | null=null;
let pendingModel: ModelKind | null=null;
function unlockZone(id:ZoneId){const z=ZONES[id]; if(state.unlockedZones.includes(id))return; if(state.level<z.level)return toast('Chưa đủ cấp để mở khu này.'); if(state.money<z.cost)return toast('Chưa đủ tiền để mở khu này.'); if(!confirm(tr(`Mở ${z.name} với giá ${money(z.cost)}?`)))return; state.money-=z.cost;state.unlockedZones.push(id);const cells:{x:number;y:number}[]=[];for(let y=-20;y<=28;y++)for(let x=-24;x<=23;x++)if(zoneAt(x,y)===id && cellStatus(state,x,y,null)==='free')cells.push({x,y});for(let i=0;i<8&&cells.length;i++){const c=cells.splice(Math.floor(Math.random()*cells.length),1)[0];const kinds:ObstacleKind[]=['tree_wild','rock','bush'];state.obstacles.push({...c,id:crypto.randomUUID(),kind:kinds[Math.floor(Math.random()*kinds.length)]});} updateHud();openPanel('build');toast('Khu đất mới đã được mở khóa!');}
function attachPanelEvents(){el('panel').querySelectorAll<HTMLElement>('[data-model]').forEach(b=>b.addEventListener('click',()=>{const kind=b.dataset.model;if(!isModelKind(kind))return;pendingModel=kind;pendingHouse=null;pendingWater=null;pendingBridge=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=true;updateArrange();el('panel').classList.remove('open');toast('Chọn ô trống để đặt mô hình trang trí.');}));el('panel').querySelectorAll<HTMLElement>('[data-house]').forEach(b=>b.addEventListener('click',()=>{pendingHouse=b.dataset.house as HouseKind;pendingModel=null;pendingWater=null;pendingBridge=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=true;updateArrange();el('panel').classList.remove('open');toast('Chọn ô trống để xây nhà.');}));el('panel').querySelectorAll<HTMLElement>('[data-water]').forEach(b=>b.addEventListener('click',()=>{pendingWater=b.dataset.water as WaterFacilityKind;pendingModel=null;pendingHouse=null;pendingBridge=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=true;updateArrange();el('panel').classList.remove('open');toast('Chọn ô trống để đặt công trình nước.');}));el('panel').querySelectorAll<HTMLElement>('[data-bridge]').forEach(b=>b.addEventListener('click',()=>{pendingBridge=b.dataset.bridge as BridgeKind;pendingModel=null;pendingHouse=null;pendingWater=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=true;updateArrange();el('panel').classList.remove('open');toast('Chọn vị trí trên sông để xây cầu.');}));el('panel').querySelector('#claimBoat')?.addEventListener('click',()=>{const boat=state.boatOrder;if(!boat||boat.expiresAt<=Date.now())return toast('Thuyền đã rời bến.');if(!takeItems(state,boat.needs))return toast('Kho chưa đủ nông sản cho đơn này.');state.money+=boat.reward;addXp(state,boat.xp);state.resources.wood+=5;state.resources.stone+=5;state.boatOrder=null;state.nextBoatAt=Date.now()+300000;updateHud();openPanel('orders');toast('Đã giao đơn thuyền VIP!');});el('panel').querySelectorAll('[data-zone]').forEach(b=>b.addEventListener('click',()=>unlockZone((b as HTMLElement).dataset.zone as ZoneId)));el('panel').querySelectorAll('[data-place]').forEach(b=>b.addEventListener('click',()=>{pendingPlace=(b as HTMLElement).dataset.place as typeof pendingPlace;pendingDecorationRotation=0;pendingBuilding=null;pendingBridge=null;pendingWater=null;pendingHouse=null;pendingModel=null;arranging=true;selectedObject=null;updateArrange();el('panel').classList.remove('open');toast('Chọn ô trống để đặt.');}));el('panel').querySelector('.close')?.addEventListener('click',()=>el('panel').classList.remove('open'));el('panel').querySelectorAll('[data-crop]').forEach(b=>b.addEventListener('click',()=>{selectedCrop=(b as HTMLElement).dataset.crop as CropId;state.workerCrop=selectedCrop;sync.changed();heldWater=false;movingStructure=null;pendingModel=null;pendingHouse=null;pendingWater=null;pendingBridge=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=false;renderer.preview=null;updateArrange();updateGuide();el('panel').classList.remove('open')}));el('panel').querySelectorAll('[data-build]').forEach(b=>b.addEventListener('click',()=>build((b as HTMLElement).dataset.build as StructureId)));el('panel').querySelectorAll('[data-pad]').forEach(b=>b.addEventListener('click',()=>unlock((b as HTMLElement).dataset.pad!)));el('panel').querySelectorAll('[data-order]').forEach(b=>b.addEventListener('click',()=>claim(Number((b as HTMLElement).dataset.order))));}
function build(id:StructureId){const s=STRUCTURES[id];if(state.money<s.cost)return toast('Chưa đủ tiền để xây công trình này.');pendingModel=null;if(id==='hostel'||id==='restaurant'||id==='fast_food'){pendingBuilding=id;pendingPlace=null;pendingBridge=null;pendingWater=null;pendingHouse=null;pendingModel=null;arranging=true;selectedObject=null;updateArrange();el('panel').classList.remove('open');toast('Chọn ô trống để xây công trình.');return;}const target=state.structures.find(x=>x.id===id)!;state.money-=s.cost;target.unlocked=true;addXp(state,45);beep('unlock');toast(`${s.icon} ${s.name} đã sẵn sàng!`);openPanel('build');updateHud();}
function unlock(id:string){const cost=PAD_COSTS[id];if(state.money<cost)return toast('Bệ này cần thêm vốn đầu tư.');state.money-=cost;state.unlockedPads.push(id);state.plots.filter(p=>!p.unlocked).slice(0,id==='east'?2:4).forEach(p=>p.unlocked=true);beep('unlock');toast('✨ Khu đất mới đã được mở khóa!');openPanel('build');updateHud();}
function buildingPanel(id:StructureId|'well'|'storage'){
 const building=id==='well'||id==='storage'?null:state.structures.find(s=>s.id===id);if(!building && id!=='well' && id!=='storage')return;
 const level=building?.level || state.buildingLevels[id as 'well'|'storage'];const price=Math.ceil(level*200*(activeEvents.upgradeDiscount?.75:1));const name=id==='well'?'Giếng nước':id==='storage'?'Kho hàng':STRUCTURES[id].name;
 const p=el('panel');p.classList.add('open');p.innerHTML=`<div class="panelHead"><div><small>CÔNG TRÌNH</small><h2>${name} · Lv. ${level}</h2></div><button class="close">×</button></div><p>${id==='well'?'Dung tích +5':id==='storage'?'Sức chứa +15':(id==='hostel'||id==='restaurant'||id==='fast_food'?'Thu nhập tăng và thời gian phục vụ giảm mỗi cấp':'Thời gian chu kỳ giảm 15% mỗi cấp')}</p><button id="upgradeBuilding" ${level>=5?'disabled':''}>${level>=5?'Đã đạt cấp tối đa':`Nâng cấp: ${money(price)}`}</button>${id==='bakery'||id==='dairy'?`<p>Hàng chờ: ${(state.productionQueues[id]||[]).length}/5</p><button id="queueProduction">Thêm vào hàng chờ</button>`:''}`;
 p.querySelector('.close')?.addEventListener('click',()=>p.classList.remove('open'));p.querySelector('#upgradeBuilding')?.addEventListener('click',()=>{if(level>=5)return;if(state.money<price)return toast('Chưa đủ tiền.');state.money-=price;if(building)building.level++;else {state.buildingLevels[id as 'well'|'storage']++;if(id==='well')state.maxWater+=5;else state.maxStorage+=15;}updateHud();buildingPanel(id);});
 p.querySelector('#queueProduction')?.addEventListener('click',()=>{if(id!=='bakery'&&id!=='dairy')return;const q=state.productionQueues[id] ||= [];if(q.length>=5)return toast('Hàng chờ đã đầy.');const start=Math.max(Date.now(),q[q.length-1]||0);q.push(start+STRUCTURES[id].cycle*1000*Math.pow(.85,level-1));updateHud();buildingPanel(id);});
}
function workersPanel(){
 const p=el('panel');p.classList.add('open');
 const roles:[WorkerRole,string,string][]=[['farm','Nông dân trồng trọt','Gieo hạt, lấy nước, tưới và thu hoạch'],['livestock','Công nhân chăn nuôi','Chăm sóc chuồng gà, bò, cừu · thêm sản phẩm'],['bakery','Công nhân lò bánh mì','Tự xếp hàng chờ bánh mì'],['dairy','Công nhân xưởng sữa','Tự xếp hàng chờ phô mai']];
 const unlocked=state.level>=5;
 p.innerHTML=`<div class="panelHead"><div><small>TỰ ĐỘNG HÓA · LV. 5</small><h2>Thuê nhân công</h2></div><button class="close">×</button></div><p>Phí $50/người/ngày (24 giờ thực), trả trước và tự gia hạn. Khi không đủ tiền, nhân công sẽ dừng làm việc. Tự động ngoại tuyến tối đa 24 giờ; sau đó nhân công dừng khi hết hạn đã trả.</p>${!unlocked?'<p>Đạt cấp 5 để mở tính năng tự động.</p>':''}${roles.map(([id,name,description])=>{const active=state.workers.includes(id);const until=state.workerContracts[id];return `<div class="workerCard"><b>${name}</b><small>${description}</small>${active&&until?`<small>Đã trả đến: ${new Date(until).toLocaleString()}</small>`:''}<button class="padBuy" data-worker="${id}" ${!unlocked?'disabled':''}>${active?'Ngừng thuê':'Thuê · $50/ngày'}</button></div>`}).join('')}<button id="workerSpeed" ${!unlocked?'disabled':''}>Tốc độ Lv. ${state.speedLevel} · ${money(state.speedLevel*300)}</button>`;
 p.querySelector('.close')?.addEventListener('click',()=>p.classList.remove('open'));
 p.querySelectorAll<HTMLElement>('[data-worker]').forEach(button=>button.onclick=()=>{if(state.level<5)return;const role=button.dataset.worker as WorkerRole;if(state.workers.includes(role)){state.workers=state.workers.filter(item=>item!==role);delete state.workerContracts[role];}else{if(state.money<WORKER_DAILY_COST)return toast('Cần $50 để thuê nhân công.');state.money-=WORKER_DAILY_COST;state.workers.push(role);state.workerContracts[role]=Date.now()+WORKER_DAY_MS;}updateHud();workersPanel();});
 p.querySelector<HTMLButtonElement>('#workerSpeed')!.onclick=()=>{if(state.level<5)return;const cost=state.speedLevel*300;if(state.money<cost)return toast('Chưa đủ tiền.');state.money-=cost;state.speedLevel++;updateHud();workersPanel();};
}
function claim(id:number){const o=state.orders.find(x=>x.id===id);if(!o||!takeItems(state,o.needs))return toast('Kho chưa đủ nông sản cho đơn này.');state.money+=o.reward;addXp(state,o.xp);state.orders=state.orders.filter(x=>x.id!==id);toast(`Đơn hàng hoàn thành! +${money(o.reward)}`);beep('coin');openPanel('orders');updateHud();}
let movingStructure: StructureId | null = null;
let arranging = false;
let selectedObject: Selection | null = null;
let dragCandidate: Selection | null = null;
let dragStart: {x:number;y:number}|null = null;
let dragMoved = false;
let suppressClick = false;
const arrangeControls = document.createElement('div');
arrangeControls.className = 'arrangeControls';
arrangeControls.innerHTML = `<button type="button" class="arrangeToggle" aria-pressed="false">↔ Sắp xếp</button><div class="arrangeHelp" hidden><strong>Sắp xếp nông trại</strong><p class="arrangeStep"></p><div class="legend"><span><i class="free"></i>Trống · đặt được</span><span><i class="locked"></i>Chưa mở khóa</span><span><i class="occupied"></i>Đã chiếm · không đặt được</span></div><button type="button" class="arrangeRotate">↻ Xoay (R)</button><button type="button" class="arrangeCancel">Đóng sắp xếp</button></div>`;
document.querySelector('.game')!.append(arrangeControls);
function updateArrange() {
  renderer.arranging=arranging; renderer.selection=selectedObject ?? (pendingBuilding ? {kind:'structure',id:pendingBuilding} : null); renderer.bridgeMode=arranging?pendingBridge:null;
  const toggle=arrangeControls.querySelector<HTMLButtonElement>('.arrangeToggle')!;
  toggle.setAttribute('aria-pressed',String(arranging));
  arrangeControls.querySelector<HTMLElement>('.arrangeHelp')!.hidden=!arranging;
  arrangeControls.querySelector<HTMLElement>('.arrangeStep')!.textContent=pendingBridge ? 'Chọn ô xanh trên sông để xây cầu.' : selectedObject ? 'Nhấn R để xoay, kéo hoặc nhấn ô xanh để đặt.' : 'Chọn hoặc kéo vật thể, đường, hàng rào; nhấn R để xoay.';
}
arrangeControls.querySelector<HTMLButtonElement>('.arrangeToggle')!.onclick=()=>{arranging=!arranging;selectedObject=null;pendingBridge=null;pendingWater=null;pendingHouse=null;pendingModel=null;pendingPlace=null;pendingBuilding=null;renderer.preview=null;movingStructure=null;heldWater=false;updateArrange();updateGuide();};
arrangeControls.querySelector<HTMLButtonElement>('.arrangeRotate')!.onclick=rotateSelected;
function rotateSelected(){if(pendingPlace==='path'||pendingPlace==='fence'){pendingDecorationRotation=(pendingDecorationRotation+1)%4;toast(pendingPlace==='path'?'Đã xoay hướng đường.':'Đã xoay hướng hàng rào.');return;}const item=selectedObject?.kind==='structure'?state.structures.find(s=>s.id===selectedObject!.id):selectedObject?.kind==='house'?state.houses.find(h=>h.id===selectedObject!.id):selectedObject?.kind==='modelDecoration'?state.modelDecorations.find(d=>d.id===selectedObject!.id):selectedObject?.kind==='decoration'?state.decorations.find(d=>d.id===selectedObject!.id):undefined;if(item){item.rotation=((item.rotation||0)+1)%4;sync.changed();}}
arrangeControls.querySelector<HTMLButtonElement>('.arrangeCancel')!.onclick=()=>{arranging=false;selectedObject=null;pendingPlace=null;pendingBuilding=null;pendingBridge=null;pendingWater=null;pendingHouse=null;pendingModel=null;renderer.preview=null;updateArrange();};
function updateGuide() {
  const tip = el('tip');
  tip.replaceChildren();
  const title = document.createElement('strong');
  title.textContent = movingStructure ? `📦 Di chuyển ${STRUCTURES[movingStructure].name}` : `🌱 Hạt đang chọn: ${CROPS[selectedCrop].name}`;
  const details = document.createElement('div');
  details.textContent = movingStructure ? 'Nhấn vào ô đất trống để đặt công trình.' : heldWater ? '💧 Nhấn vào cây chưa tưới. Nhấn giếng để lấy đầy nước.' : 'Chọn hạt trong Cửa hàng → nhấn ô đất trống để gieo. Nhấn giếng rồi nhấn cây để tưới. Nhấn cây chín để thu hoạch. Nhấn công trình để di chuyển.';
  tip.append(title, details);
  if (movingStructure) {
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.textContent = 'Hủy di chuyển';
    cancel.onclick = cancelMove; tip.append(cancel);
  }
}
function cancelMove() { movingStructure = null; updateGuide(); toast('Đã hủy di chuyển.'); }
window.addEventListener('keydown', e => {
  const target=e.target as HTMLElement | null;
  if(target?.closest('input,textarea,select,[contenteditable="true"]') || document.querySelector('dialog[open]'))return;
  if(e.code==='Space'){e.preventDefault();spaceHeld=true;return;}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='ArrowUp'||e.key==='ArrowDown'){
    e.preventDefault();orbitCamera(cam,e.key==='ArrowLeft'?-.08:e.key==='ArrowRight'?.08:0,e.key==='ArrowUp'?.06:e.key==='ArrowDown'?-.06:0);return;
  }
  if(e.key==='+'||e.key==='='){e.preventDefault();zoomCamera(cam,1.25);return;}
  if(e.key==='-'||e.key==='_'){e.preventDefault();zoomCamera(cam,1/1.25);return;}
  if(e.key.toLowerCase()==='r'&&arranging)rotateSelected();
  else if(e.key==='Escape'&&arranging){arranging=false;selectedObject=null;pendingBridge=null;pendingWater=null;pendingHouse=null;pendingModel=null;pendingPlace=null;pendingBuilding=null;renderer.preview=null;updateArrange();}
  else if(e.key==='Escape'&&movingStructure)cancelMove();
});
window.addEventListener('keyup',e=>{if(e.code==='Space')spaceHeld=false;});
window.addEventListener('blur',()=>{spaceHeld=false;});
function clickGame(e:MouseEvent){if(renderer.cameraMode==='photo')return;if(suppressClick){suppressClick=false;return;} const r=canvas.getBoundingClientRect();
  if (arranging) {
    const hit=renderer.hit(e.clientX-r.left,e.clientY-r.top,cam,state);
    const point=renderer.ground(e.clientX-r.left,e.clientY-r.top,cam);
    if (!point) return;
    const x=Math.round(point.x), y=Math.round(point.y);
    const status=cellStatus(state,x,y,selectedObject ?? (pendingBuilding ? {kind:'structure',id:pendingBuilding} : null));
    if(pendingModel){if(status!=='free')return toast('Ô này không thể đặt vật thể.');const kind=pendingModel,info:ModelCatalogItem=MODEL_CATALOG[kind];if(state.money<info.cost)return toast('Chưa đủ tiền.');state.money-=info.cost;state.modelDecorations.push({id:crypto.randomUUID(),kind,x,y,rotation:0});pendingModel=null;renderer.preview=null;updateArrange();updateHud();toast('Đã đặt mô hình trang trí.');return;}
    if(pendingHouse){if(status!=='free')return toast('Ô này không thể đặt vật thể.');const kind=pendingHouse,info=HOUSE_TYPES[kind];if(state.money<info.cost)return toast('Chưa đủ tiền.');state.money-=info.cost;state.houses.push({id:crypto.randomUUID(),kind,x,y,rotation:0});pendingHouse=null;renderer.preview=null;updateArrange();updateHud();toast('Đã xây nhà thành công.');return;}
    if(pendingWater){if(status!=='free')return toast('Ô này không thể đặt vật thể.');const kind=pendingWater,info=WATER_FACILITIES[kind];if(state.money<info.cost)return toast('Chưa đủ tiền.');state.money-=info.cost;state.waterFacilities.push({id:crypto.randomUUID(),kind,x,y});state.maxWater+=info.capacity;pendingWater=null;renderer.preview=null;updateArrange();updateHud();toast('Đã xây công trình nước.');return;}
    if(pendingBridge){const status=bridgeStatus(state,x,y,pendingBridge);if(status!=='free')return toast(status==='locked'?'Cần mở khóa cả hai bờ sông.':'Không thể xây cầu tại vị trí này.');const cost=BRIDGE_COSTS[pendingBridge];if(state.money<cost)return toast('Chưa đủ tiền.');state.money-=cost;state.bridges.push({id:crypto.randomUUID(),y,kind:pendingBridge});pendingBridge=null;renderer.preview=null;updateArrange();updateHud();toast('Đã xây cầu thành công.');return;}
    if(pendingBuilding){if(status!=='free')return toast('Ô này không thể đặt vật thể.');const id=pendingBuilding,info=STRUCTURES[id],target=state.structures.find(s=>s.id===id);if(!target||target.unlocked)return;if(state.money<info.cost)return toast('Chưa đủ tiền để xây công trình này.');state.money-=info.cost;target.x=x;target.y=y;target.unlocked=true;pendingBuilding=null;renderer.preview=null;updateArrange();addXp(state,45);updateHud();toast(`${info.name} đã sẵn sàng!`);return;}
    if(pendingPlace){if(status!=='free')return toast('Ô này không thể đặt vật thể.');const cost=pendingPlace==='plot'?plotCost():pendingPlace==='path'?25:pendingPlace==='sprinkler'?300:35;if(state.money<cost)return toast('Chưa đủ tiền.');state.money-=cost;if(pendingPlace==='plot')state.plots.push({id:Math.max(-1,...state.plots.map(p=>p.id))+1,x,y,unlocked:true,watered:false});else if(pendingPlace==='sprinkler')state.sprinklers.push({id:Date.now(),x,y});else state.decorations.push({id:Date.now(),x,y,kind:pendingPlace,rotation:pendingDecorationRotation});if(pendingPlace!=='path'&&pendingPlace!=='fence')pendingPlace=null;updateHud();toast('Đã đặt thành công.');return;}
    if (selectedObject && status==='free') {
      const object=selectedObject.kind==='plot' ? state.plots.find(p=>p.id===selectedObject!.id) : selectedObject.kind==='structure' ? state.structures.find(s=>s.id===selectedObject!.id) : selectedObject.kind==='waterFacility' ? state.waterFacilities.find(f=>f.id===selectedObject!.id) : selectedObject.kind==='house' ? state.houses.find(h=>h.id===selectedObject!.id) : selectedObject.kind==='modelDecoration' ? state.modelDecorations.find(d=>d.id===selectedObject!.id) : state.decorations.find(d=>d.id===selectedObject!.id);
      if (object) { object.x=x; object.y=y; sync.changed(); toast('Đã di chuyển thành công.'); }
      selectedObject=null; updateArrange(); return;
    }
    if (hit?.kind==='plot') {
      const plot=state.plots.find(p=>p.id===Number(hit.id));
      if (!plot?.unlocked) { toast('Ô ruộng này chưa mở khóa.'); return; }
      selectedObject={kind:'plot',id:plot.id}; updateArrange(); return;
    }
    if (hit?.kind==='structure') { selectedObject={kind:'structure',id:hit.id as StructureId}; updateArrange(); return; }
    if (hit?.kind==='waterFacility') { selectedObject={kind:'waterFacility',id:String(hit.id)}; updateArrange(); return; }
    if (hit?.kind==='house') { selectedObject={kind:'house',id:String(hit.id)}; updateArrange(); return; }
    if (hit?.kind==='modelDecoration') { selectedObject={kind:'modelDecoration',id:String(hit.id)}; updateArrange(); return; }
    if (hit?.kind==='decoration') { selectedObject={kind:'decoration',id:Number(hit.id)}; updateArrange(); return; }
    toast(status==='locked'?'Ô này chưa mở khóa.':'Ô này không thể đặt vật thể.'); return;
  }
  if (movingStructure) {
    const point=renderer.ground(e.clientX-r.left,e.clientY-r.top,cam);
    if(!point)return;
    const x=Math.round(point.x), y=Math.round(point.y);
    const occupied=state.plots.some(p=>Math.hypot(p.x-x,p.y-y)<1) || state.structures.some(s=>s.id!==movingStructure && Math.hypot(s.x-x,s.y-y)<1.2) || Math.hypot(x-.2,y-4.6)<1.2 || ([['east',3.7,3.7],['north',5.7,.2],['barnyard',7.8,2.5]] as [string,number,number][]).some(([id,px,py])=>!state.unlockedPads.includes(id)&&Math.hypot(x-px,y-py)<1.2);
    if(x<0||x>9||y<0||y>8||occupied){toast('Vị trí này không trống hoặc nằm ngoài khu đất. Chọn ô khác.');return;}
    const building=state.structures.find(s=>s.id===movingStructure && s.unlocked);
    if(building){building.x=x;building.y=y;sync.changed();toast(`Đã di chuyển ${STRUCTURES[building.id].name}.`);} movingStructure=null;updateGuide();return;
  }
  const hit=renderer.hit(e.clientX-r.left,e.clientY-r.top,cam,state);if(!hit)return; if(hit.kind==='zone'){unlockZone(hit.id as ZoneId);return;} if(hit.kind==='obstacle'){const obstacle=state.obstacles.find(o=>o.id===hit.id);if(!obstacle)return;if(!confirm(tr('D\u1ecdn ch\u01b0\u1edbng ng\u1ea1i v\u1eadt \u0111\u1ec3 nh\u1eadn th\u01b0\u1edfng?')))return;const resource=obstacle.kind==='rock'?'stone':'wood';state.resources[resource]+=2;const reward=obstacle.kind==='rock'?40:obstacle.kind==='bush'?25:20;state.money+=reward;state.obstacles=state.obstacles.filter(o=>o.id!==obstacle.id);addXp(state,15);updateHud();toast(`+ $${reward} / +15 XP`);return;} if(hit.kind==='modelDecoration'){const model=state.modelDecorations.find(d=>d.id===hit.id);if(!model)return;const panel=el('panel');panel.classList.add('open');panel.innerHTML=`<div class="panelHead"><div><small>MÔ HÌNH TRANG TRÍ</small><h2>${MODEL_CATALOG[model.kind].name}</h2></div><button class="close">×</button></div><p>Mô hình trang trí, không tạo tài nguyên hoặc thu nhập.</p>`;panel.querySelector('.close')?.addEventListener('click',()=>panel.classList.remove('open'));return;} if(hit.kind==='house'){const house=state.houses.find(h=>h.id===hit.id);if(!house)return;const panel=el('panel');panel.classList.add('open');panel.innerHTML=`<div class="panelHead"><div><small>NHÀ Ở</small><h2>${HOUSE_TYPES[house.kind].name}</h2></div><button class="close">×</button></div><p>Nhà trang trí cho thung lũng.</p>`;panel.querySelector('.close')?.addEventListener('click',()=>panel.classList.remove('open'));return;} if(hit.kind==='waterFacility'){const facility=state.waterFacilities.find(f=>f.id===hit.id);if(!facility)return;if(facility.kind==='well'){state.water=state.maxWater;heldWater=true;updateGuide();beep('water');updateHud();toast('Đã lấy đầy nước.');}else toast(`💧 ${state.water} / ${state.maxWater}`);return;} if(hit.kind==='structure'){buildingPanel(hit.id as StructureId);return;} if(hit.kind==='pad'){unlock(hit.id as string);return;} if(hit.kind==='well'){state.water=state.maxWater;heldWater=true;updateGuide();buildingPanel('well');beep('water');updateHud();return;} if(hit.kind==='plot'){const plot=state.plots.find(p=>p.id===Number(hit.id));if(!plot)return;if(!plot.unlocked){toast('Ô đất chưa mở. Vào Xây dựng để mở rộng.');return;}renderer.moveTo(plot.x,plot.y);const status=statusOf(plot,Date.now());if(status==='ready'){const crop=CROPS[plot.crop!];giveItem(state,plot.crop!,1);state.money+=crop.sell;addXp(state,crop.xp);plot.crop=undefined;plot.watered=false;toast(`${crop.icon} Thu hoạch thành công! +${money(crop.sell)}`);beep('harvest');}else if(!plot.crop){if(!selectedCrop)return;if(state.money<CROPS[selectedCrop].seed)return toast('Không đủ tiền mua hạt giống.');state.money-=CROPS[selectedCrop].seed;plot.crop=selectedCrop;plot.plantedAt=Date.now();plot.watered=false;toast(`Đã gieo ${CROPS[selectedCrop].name}.`);}else if(heldWater&&!plot.watered){plot.watered=true;state.water--;heldWater=false;updateGuide();toast('💧 Tưới nước — cây lớn nhanh gấp đôi!');beep('water');}else toast('Cây đang lớn, hãy tưới nước để tăng tốc.'); updateHud();}}
canvas.addEventListener('click',clickGame);
// Batch interactions run in capture phase, before the single-object editor.
type BatchItem=ReturnType<typeof editableItems>[number];
let batch:BatchItem[]=[], batchMove=false, batchTurn=0, batchPointer:{x:number;y:number}|null=null;
let batchBuildAnchor:{x:number;y:number;kind:'plot'|'path'|'fence'}|null=null;
let batchGesture:{start:{x:number;y:number};clientX:number;clientY:number;mode:'select'|'build';moved:boolean}|null=null, batchSkipClick=false;
type BatchSnapshot={plots:GameState['plots'];decorations:GameState['decorations'];structures:GameState['structures'];houses:GameState['houses'];modelDecorations:GameState['modelDecorations'];waterFacilities:GameState['waterFacilities'];money:number;maxWater:number};
const batchHistory:{before:BatchSnapshot;after:BatchSnapshot|null}[]=[];
const batchBar=document.createElement('div');batchBar.className='batchBar';batchBar.hidden=true;
batchBar.innerHTML='<span class="batchCount"></span><button data-action="move">Di chuyển cụm</button><button data-action="rotate">Xoay cụm (R)</button><button data-action="remove">Tháo/Bán</button><button data-action="undo">Hoàn tác</button><button data-action="clear">Bỏ chọn (Esc)</button><span class="batchInfo"></span>';
document.querySelector('.game')!.append(batchBar);
function captureBatch():BatchSnapshot{return structuredClone({plots:state.plots,decorations:state.decorations,structures:state.structures,houses:state.houses,modelDecorations:state.modelDecorations,waterFacilities:state.waterFacilities,money:state.money,maxWater:state.maxWater});}
function batchSnapshot(){batchHistory.push({before:captureBatch(),after:null});if(batchHistory.length>10)batchHistory.shift();}
function batchCommit(){const entry=batchHistory[batchHistory.length-1];if(entry)entry.after=captureBatch();}
function batchUndo(){const entry=batchHistory[batchHistory.length-1];if(!entry?.after)return toast('Không có thao tác để hoàn tác.');
  const keys=['plots','decorations','structures','houses','modelDecorations','waterFacilities'] as const;
  const changes:{key:typeof keys[number];id:string|number;before:unknown;after:unknown}[]=[];
  for(const key of keys){const before=new Map(entry.before[key].map(v=>[v.id,v])),after=new Map(entry.after[key].map(v=>[v.id,v]));for(const id of new Set([...before.keys(),...after.keys()])){const a=before.get(id as never),b=after.get(id as never);if(JSON.stringify(a)!==JSON.stringify(b))changes.push({key,id,before:a,after:b});}}
  if(state.money+entry.before.money-entry.after.money<0)return toast('Không đủ tiền để hoàn tác giao dịch này.');
  for(const change of changes){const current=(state[change.key] as {id:string|number}[]).find(v=>v.id===change.id);if(JSON.stringify(current)!==JSON.stringify(change.after))return toast('Không thể hoàn tác vì vật thể đã thay đổi.');}
  for(const change of changes){const list=state[change.key] as {id:string|number}[],index=list.findIndex(v=>v.id===change.id);if(index>=0)list.splice(index,1);if(change.before)list.push(structuredClone(change.before) as {id:string|number});}
  state.money+=entry.before.money-entry.after.money;state.maxWater+=entry.before.maxWater-entry.after.maxWater;batchHistory.pop();batch=[];batchMove=false;batchRender();updateHud();toast('Đã hoàn tác.');}
function batchRender(){batchBar.hidden=!arranging||(!batch.length&&!batchGesture);batchBar.querySelector('.batchCount')!.textContent=`Đã chọn ${batch.length}`;renderer.batchCells=batch.map(p=>({x:p.x,y:p.y,valid:true,selected:true}));if(batchMove&&batchPointer&&batch.length){const positions=groupPositions(batch,batch[0],batchPointer,batchTurn),valid=validateGroup(state,batch,positions);renderer.batchCells=positions.map((p,i)=>({x:p.x,y:p.y,valid:valid[i]}));batchBar.querySelector('.batchInfo')!.textContent=valid.every(Boolean)?'Chọn ô để đặt':'Có ô bị chặn';}else batchBar.querySelector('.batchInfo')!.textContent='';}
function batchItemAt(e:MouseEvent){const rect=canvas.getBoundingClientRect(),hit=renderer.hit(e.clientX-rect.left,e.clientY-rect.top,cam,state);return hit?editableItems(state).find(v=>v.selection.kind===hit.kind&&String(v.selection.id)===String(hit.id)):undefined;}
function batchGround(e:MouseEvent){const rect=canvas.getBoundingClientRect(),p=renderer.ground(e.clientX-rect.left,e.clientY-rect.top,cam);return p?{x:Math.round(p.x),y:Math.round(p.y)}:null;}
function batchClear(){batch=[];batchMove=false;batchTurn=0;batchPointer=null;renderer.batchCells=[];batchRender();}
function batchBuild(start:{x:number;y:number},end:{x:number;y:number}){const kind=pendingPlace;if(kind!=='plot'&&kind!=='path'&&kind!=='fence')return;const cells=lineCells(start,end),cost=cells.reduce((sum,_,i)=>sum+(kind==='plot'?plotCost()+i*25:kind==='path'?25:35),0);if(cells.some(p=>cellStatus(state,p.x,p.y,null)!=='free')||state.money<cost){batchRender();toast('Có ô bị chặn hoặc chưa đủ tiền.');return;}batchSnapshot();state.money-=cost;let id=Math.max(Date.now(),...state.decorations.map(d=>d.id))+1,plotId=Math.max(-1,...state.plots.map(p=>p.id))+1;cells.forEach((p,i)=>{if(kind==='plot')state.plots.push({id:plotId++,...p,unlocked:true,watered:false});else{const next=cells[i+1]??cells[i-1],rotation=next&&next.y!==p.y?1:0;state.decorations.push({id:id++,...p,kind,rotation});}});batchCommit();renderer.batchCells=[];batchRender();updateHud();toast(`Đã xây ${cells.length} ô · $${cost}`);}
arrangeControls.querySelectorAll<HTMLButtonElement>('.arrangeToggle,.arrangeCancel').forEach(button=>button.addEventListener('click',()=>{batchClear();if(arranging){const details=el('tip').querySelector('div');if(details)details.textContent='Shift + nhấn để chọn tuyến · Shift + kéo để chọn cụm · R xoay · Ctrl + Z hoàn tác.';}}));
function batchPlace(){if(!batchPointer||!batch.length)return;const positions=groupPositions(batch,batch[0],batchPointer,batchTurn),valid=validateGroup(state,batch,positions);if(!valid.every(Boolean))return toast('Không thể đặt: có ô bị chặn hoặc chưa mở khóa.');batchSnapshot();const all=editableItems(state);for(const p of positions){const target=all.find(v=>selectionKey(v.selection)===selectionKey(p.item.selection));if(!target)continue;const sel=target.selection;const object=sel.kind==='plot'?state.plots.find(v=>v.id===sel.id):sel.kind==='decoration'?state.decorations.find(v=>v.id===sel.id):sel.kind==='structure'?state.structures.find(v=>v.id===sel.id):sel.kind==='house'?state.houses.find(v=>v.id===sel.id):sel.kind==='modelDecoration'?state.modelDecorations.find(v=>v.id===sel.id):state.waterFacilities.find(v=>v.id===sel.id);if(object){object.x=p.x;object.y=p.y;if('rotation' in object)object.rotation=((object.rotation||0)+batchTurn)%4;}}batchClear();updateHud();toast('Đã di chuyển cụm.');}
batchBar.onclick=e=>{const action=(e.target as HTMLElement).dataset.action;if(action==='move'&&batch.length){batchMove=true;batchTurn=0;batchPointer={x:batch[0].x,y:batch[0].y};batchRender();}else if(action==='rotate'&&batch.length){batchMove=true;batchPointer??={x:batch[0].x,y:batch[0].y};batchTurn=(batchTurn+1)%4;batchRender();}else if(action==='clear')batchClear();else if(action==='undo')batchUndo();else if(action==='remove'&&batch.length){
  const removable=batch.filter(p=>p.selection.kind!=='plot'||!state.plots.find(plot=>plot.id===p.selection.id)?.crop);
  if(removable.some(p=>p.selection.kind==='structure'&&(p.selection.id==='bakery'||p.selection.id==='dairy')&&((state.productionQueues[p.selection.id]||[]).length||villageState(state).artisan.some(q=>ARTISAN_RECIPES[q.recipe as ArtisanRecipe]?.building===p.selection.id))))return toast('H?y thu ho?ch h?ng ??i tr??c khi th?o x??ng.');
  if(!removable.length)return toast('H?y thu ho?ch c?y tr??c khi th?o ? ru?ng.');
  const refund=removable.reduce((sum,p)=>sum+(p.selection.kind==='decoration'?(p.kind==='fence'?35:25):p.selection.kind==='house'?HOUSE_TYPES[p.kind as HouseKind].cost:p.selection.kind==='modelDecoration'?MODEL_CATALOG[p.kind as ModelKind].cost:p.selection.kind==='structure'?STRUCTURES[p.selection.id].cost:p.selection.kind==='waterFacility'?WATER_FACILITIES[p.kind as WaterFacilityKind].cost:0)*.5,0);
  if(!confirm(`Th?o ${removable.length} v?t th?, ho?n $${refund}? ? ru?ng ?ang tr?ng ???c gi? l?i; ? ru?ng c? kh?ng c? gi? mua l?u s?n n?n kh?ng ho?n ti?n.`))return;
  batchSnapshot();const keys=new Set(removable.map(p=>selectionKey(p.selection)));
  state.decorations=state.decorations.filter(p=>!keys.has(`decoration:${p.id}`));state.houses=state.houses.filter(p=>!keys.has(`house:${p.id}`));state.modelDecorations=state.modelDecorations.filter(p=>!keys.has(`modelDecoration:${p.id}`));state.plots=state.plots.filter(p=>!keys.has(`plot:${p.id}`));
  state.structures.forEach(p=>{if(keys.has(`structure:${p.id}`))p.unlocked=false;});
  state.waterFacilities=state.waterFacilities.filter(p=>{if(!keys.has(`waterFacility:${p.id}`))return true;state.maxWater-=WATER_FACILITIES[p.kind].capacity;return false;});state.water=Math.min(state.water,state.maxWater);state.money+=refund;batchCommit();batchClear();updateHud();}};
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!((e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable="true"]'))){e.preventDefault();e.stopImmediatePropagation();batchUndo();}else if(arranging&&batch.length&&e.key.toLowerCase()==='r'){e.preventDefault();e.stopImmediatePropagation();batchMove=true;batchPointer??={x:batch[0].x,y:batch[0].y};batchTurn=(batchTurn+1)%4;batchRender();}else if(arranging&&batch.length&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();batchClear();}},true);
canvas.addEventListener('contextmenu',e=>{if(batchMove||batchBuildAnchor){e.preventDefault();batchMove=false;batchBuildAnchor=null;batchRender();}});
canvas.addEventListener('click',e=>{if(!arranging)return;if(batchSkipClick){batchSkipClick=false;e.stopImmediatePropagation();return;}if(batchMove){e.stopImmediatePropagation();batchPointer=batchGround(e);batchPlace();return;}if((pendingPlace==='plot'||pendingPlace==='path'||pendingPlace==='fence')&&(e.shiftKey||batchBuildAnchor)){e.stopImmediatePropagation();const point=batchGround(e);if(!point)return;if(!batchBuildAnchor||batchBuildAnchor.kind!==pendingPlace){batchBuildAnchor={...point,kind:pendingPlace};toast('?? ch?n ?i?m ??u; nh?n ?i?m cu?i.');}else{batchBuild(batchBuildAnchor,point);batchBuildAnchor=null;}return;}if(pendingPlace||pendingBuilding||pendingBridge||pendingHouse||pendingWater||pendingModel)return;const item=batchItemAt(e);if(!item){batchClear();return;}e.stopImmediatePropagation();if(e.shiftKey&&batch.length)batch=selectBetween(editableItems(state),batch[0],item);else if(e.ctrlKey||e.metaKey){const key=selectionKey(item.selection);batch=batch.some(v=>selectionKey(v.selection)===key)?batch.filter(v=>selectionKey(v.selection)!==key):[...batch,item];}else batch=[item];selectedObject=null;renderer.selection=null;batchRender();},true);
canvas.addEventListener('pointerdown',e=>{if(!arranging||e.button!==0||batchMove)return;const isBuild=pendingPlace==='plot'||pendingPlace==='path'||pendingPlace==='fence';if(!e.shiftKey&&!isBuild)return;const point=batchGround(e);if(!point)return;batchGesture={start:point,clientX:e.clientX,clientY:e.clientY,mode:isBuild?'build':'select',moved:false};canvas.setPointerCapture(e.pointerId);e.stopImmediatePropagation();},true);
canvas.addEventListener('pointermove',e=>{if(batchMove){batchPointer=batchGround(e);batchRender();}if(batchBuildAnchor&&!batchGesture){const p=batchGround(e);if(p&&pendingPlace===batchBuildAnchor.kind){const cells=lineCells(batchBuildAnchor,p),cost=cells.reduce((sum,_,i)=>sum+(pendingPlace==='plot'?plotCost()+i*25:pendingPlace==='path'?25:35),0);renderer.batchCells=cells.map(c=>({...c,valid:cellStatus(state,c.x,c.y,null)==='free'}));batchBar.hidden=false;batchBar.querySelector('.batchInfo')!.textContent=`${cells.length} ? ? ${cost}`;}}if(!batchGesture)return;const point=batchGround(e);if(!point)return;batchGesture.moved||=Math.hypot(e.clientX-batchGesture.clientX,e.clientY-batchGesture.clientY)>6;if(batchGesture.moved&&batchGesture.mode==='build'){const cells=lineCells(batchGesture.start,point),cost=cells.reduce((sum,_,i)=>sum+(pendingPlace==='plot'?plotCost()+i*25:pendingPlace==='path'?25:35),0);renderer.batchCells=cells.map(p=>({...p,valid:cellStatus(state,p.x,p.y,null)==='free'}));batchBar.hidden=false;batchBar.querySelector('.batchInfo')!.textContent=`${cells.length} ô · $${cost}`;}e.stopImmediatePropagation();},true);
canvas.addEventListener('pointerup',e=>{if(!batchGesture)return;const gesture=batchGesture;batchGesture=null;const point=batchGround(e);if(!point)return;if(gesture.moved){batchSkipClick=true;if(gesture.mode==='select'){batch=editableItems(state).filter(p=>p.x>=Math.min(gesture.start.x,point.x)&&p.x<=Math.max(gesture.start.x,point.x)&&p.y>=Math.min(gesture.start.y,point.y)&&p.y<=Math.max(gesture.start.y,point.y));batchRender();}else {batchBuild(gesture.start,point);batchBuildAnchor=null;}}e.stopImmediatePropagation();},true);
canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0)return;
  suppressClick=false;canvas.focus({preventScroll:true});
  lastPointer={x:e.clientX,y:e.clientY}; dragStart={x:e.clientX,y:e.clientY}; dragMoved=false; dragCandidate=null;
  if(spaceHeld){orbiting=true;dragging=false;renderer.preview=null;canvas.setPointerCapture(e.pointerId);return;}
  if(arranging){const r=canvas.getBoundingClientRect(),hit=renderer.hit(e.clientX-r.left,e.clientY-r.top,cam,state);
    if(hit?.kind==='plot'){const plot=state.plots.find(p=>p.id===Number(hit.id));if(plot?.unlocked)dragCandidate={kind:'plot',id:plot.id};}
    if(hit?.kind==='structure')dragCandidate={kind:'structure',id:hit.id as StructureId};
    if(hit?.kind==='waterFacility')dragCandidate={kind:'waterFacility',id:String(hit.id)};
    if(hit?.kind==='house')dragCandidate={kind:'house',id:String(hit.id)};
    if(hit?.kind==='modelDecoration')dragCandidate={kind:'modelDecoration',id:String(hit.id)};
    if(hit?.kind==='decoration')dragCandidate={kind:'decoration',id:Number(hit.id)};
  } else dragging=true;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(orbiting){const dx=e.clientX-lastPointer.x,dy=e.clientY-lastPointer.y;orbitCamera(cam,-dx*.006,dy*.004);lastPointer={x:e.clientX,y:e.clientY};return;}
  if(arranging && dragCandidate && dragStart){
    if(Math.hypot(e.clientX-dragStart.x,e.clientY-dragStart.y)>6){dragMoved=true;selectedObject=dragCandidate;updateArrange();const r=canvas.getBoundingClientRect(),p=renderer.ground(e.clientX-r.left,e.clientY-r.top,cam);renderer.preview=p?{x:Math.round(p.x),y:Math.round(p.y)}:null;}
  } else if(arranging && (selectedObject || pendingPlace || pendingBuilding || pendingBridge || pendingWater || pendingHouse || pendingModel)){const r=canvas.getBoundingClientRect(),p=renderer.ground(e.clientX-r.left,e.clientY-r.top,cam);renderer.preview=p?{x:Math.round(p.x),y:Math.round(p.y)}:null;
  } else if(dragging){if(dragStart&&Math.hypot(e.clientX-dragStart.x,e.clientY-dragStart.y)>4)dragMoved=true;if(dragMoved){panCamera(cam,e.clientX-lastPointer.x,e.clientY-lastPointer.y);lastPointer={x:e.clientX,y:e.clientY};}}
});
canvas.addEventListener('pointerup',e=>{
  if(orbiting){orbiting=false;suppressClick=true;dragCandidate=null;dragStart=null;dragMoved=false;renderer.preview=null;return;}
  if(dragging&&dragMoved)suppressClick=true;
  dragging=false;
  if(arranging && dragMoved && dragCandidate && selectedObject){const r=canvas.getBoundingClientRect(),p=renderer.ground(e.clientX-r.left,e.clientY-r.top,cam);if(p){const x=Math.round(p.x),y=Math.round(p.y),status=cellStatus(state,x,y,selectedObject);if(status==='free'){const item=selectedObject.kind==='plot'?state.plots.find(v=>v.id===selectedObject!.id):selectedObject.kind==='structure'?state.structures.find(v=>v.id===selectedObject!.id):selectedObject.kind==='waterFacility'?state.waterFacilities.find(v=>v.id===selectedObject!.id):selectedObject.kind==='house'?state.houses.find(v=>v.id===selectedObject!.id):selectedObject.kind==='modelDecoration'?state.modelDecorations.find(v=>v.id===selectedObject!.id):state.decorations.find(v=>v.id===selectedObject!.id);if(item){item.x=x;item.y=y;sync.changed();toast('\u0110\u00e3 di chuy\u1ec3n th\u00e0nh c\u00f4ng.');}}else toast(status==='locked'?'\u00d4 n\u00e0y ch\u01b0a m\u1edf kh\u00f3a.':'Kh\u00f4ng th\u1ec3 \u0111\u1eb7t v\u1eadt th\u1ec3 t\u1ea1i \u0111\u00e2y.');}suppressClick=true;selectedObject=null;updateArrange();}
  renderer.preview=null;dragCandidate=null;dragStart=null;dragMoved=false;
});
canvas.addEventListener('pointercancel',()=>{orbiting=false;dragging=false;dragCandidate=null;dragStart=null;dragMoved=false;renderer.preview=null;selectedObject=null;updateArrange();});
canvas.addEventListener('wheel',e=>{if(e.deltaY===0)return;e.preventDefault();zoomCamera(cam,e.deltaY<0?1.15:1/1.15);},{passive:false});
el('zoomIn').onclick=()=>zoomCamera(cam,1.25);el('zoomOut').onclick=()=>zoomCamera(cam,1/1.25);el('resetView').onclick=()=>cam=createCamera();el('shop').onclick=()=>openPanel('shop');el('build').onclick=()=>openPanel('build');el('decorate').onclick=()=>openPanel('decorate');el('orders').onclick=()=>openPanel('orders');el('sound').onclick=()=>{state.sound=!state.sound;updateHud()};el('pan').onclick=()=>{if(cam.zoom>.2){cam=createCamera();}else{cam.zoom=1;}toast('Dùng kéo chuột để xem toàn cảnh.');};el('hire').onclick=workersPanel;el('weather').onclick=()=>{state.weather.effects=!state.weather.effects;updateHud();toast(state.weather.effects?'Đã bật hiệu ứng thời tiết.':'Đã tắt hiệu ứng thời tiết.');};document.querySelector('.topStats div:nth-child(3)')?.addEventListener('click',()=>buildingPanel('storage'));
let automationElapsed=0;let last=performance.now();function loop(t:number){const dt=Math.min(1,(t-last)/1000);last=t; const wallNow=Date.now(); if(!redeeming&&sync.isReady()){automationElapsed+=dt;if(automationElapsed>=Math.max(1,5/state.speedLevel)){automationElapsed=0;let changed=sync.isReady() && settleWorkerWages(state,wallNow);for(const id of ['bakery','dairy'] as const){const q=state.productionQueues[id]||[];while(q.length && q[0]<=wallNow && totalInventory(state)<state.maxStorage){giveItem(state,STRUCTURES[id].output!,1);q.shift();changed=true;}}if(state.level>=6||state.unlockedZones.includes('south_dock')){if(state.boatOrder&&state.boatOrder.expiresAt<=wallNow){state.boatOrder=null;state.nextBoatAt=wallNow+300000;changed=true;}if(!state.boatOrder&&wallNow>=state.nextBoatAt){state.boatOrder={needs:{carrot:8,corn:6,egg:4,milk:3},reward:1800,xp:250,expiresAt:wallNow+1800000};changed=true;}}if(sync.isReady()&&state.level>=5)for(const id of ['bakery','dairy'] as const){if(!state.workers.includes(id))continue;const building=state.structures.find(v=>v.id===id&&v.unlocked);if(!building)continue;const q=state.productionQueues[id] ||= [];if(q.length<5){q.push(Math.max(wallNow,q[q.length-1]||0)+STRUCTURES[id].cycle*1000*Math.pow(.85,building.level-1));changed=true;}}const raining=Math.floor(wallNow/180000)%3===1;for(const p of state.plots){if(p.unlocked&&p.crop&&!p.watered&&(raining||state.sprinklers.some(s=>Math.abs(s.x-p.x)<=1&&Math.abs(s.y-p.y)<=1))){p.watered=true;changed=true;}if(sync.isReady()&&state.level>=5&&state.workers.includes('farm')&&p.unlocked){if(p.crop&&!p.watered&&state.water<=0){state.water=state.maxWater;changed=true;}if(p.crop&&!p.watered&&state.water>0){p.watered=true;state.water--;changed=true;}else if(!p.crop&&state.money>=CROPS[selectedCrop].seed){state.money-=CROPS[selectedCrop].seed;p.crop=selectedCrop;p.plantedAt=wallNow;p.watered=false;changed=true;}}}if(changed)updateHud();}if(sync.isReady()&&state.level>=5&&state.workers.includes('farm')){state.plots.forEach(p=>{if(p.crop&&p.watered===false&&state.water>0&&Math.random()<dt*.03){p.watered=true;state.water--;}});state.plots.forEach(p=>{if(p.crop&&statusOf(p,wallNow)==='ready'&&totalInventory(state)<state.maxStorage){const crop=CROPS[p.crop];giveItem(state,p.crop,1);state.money+=crop.sell;addXp(state,crop.xp);p.crop=undefined;p.watered=false;sync.changed();}})} state.structures.filter(s=>s.unlocked).forEach(s=>{const info=STRUCTURES[s.id];if(s.id==='bakery'||s.id==='dairy')return;s.timer+=dt;if(s.timer>=info.cycle*Math.pow(.85,Math.max(0,s.level-1))){s.timer=0;if(s.id==='hostel'||s.id==='restaurant'||s.id==='fast_food')state.money+=(s.id==='hostel'?120:s.id==='restaurant'?180:90)*Math.max(1,s.level)*(1+Math.min(.5,villageAppeal(state)*.01))*((s.id==='hostel'||s.id==='restaurant')&&Math.floor(wallNow/180000)%3===0?1.25:1);if(info.output&&s.id!=='stand'){giveItem(state,info.output,1);if(sync.isReady()&&state.level>=5&&state.workers.includes('livestock')&&['coop','barn','sheep'].includes(s.id))giveItem(state,info.output,1);}if(s.id==='stand'){const keys=Object.keys(state.inventory);keys.forEach(k=>{if(state.inventory[k]>0){state.inventory[k]--;state.money+=(CROPS[k as CropId]?.sell||36)*.8;}})}sync.changed();}});}renderer.draw(state,cam,wallNow);requestAnimationFrame(loop)}
setInterval(()=>{if(authReady&&!redeeming)updateHud(false)},5000);
const villageButton=document.createElement('button');villageButton.textContent='🚂 Nhật ký thôn làng';document.querySelector('footer .actionGroup:last-child')?.append(villageButton);
const dailyTasks=[{id:'farm',name:'Giao 3 cà rốt',needs:{carrot:3}},{id:'orchard',name:'Giao 2 dâu tây',needs:{strawberry:2}},{id:'dairy',name:'Giao 1 sữa',needs:{milk:1}}] as const;
function villagePanel(){
  const village=villageState(state),visit=trainVisit(Date.now()),panel=el('panel');panel.classList.add('open');
  const appeal=villageAppeal(state);
  panel.innerHTML=`<div class="panelHead"><div><small>LAUTERBRUNNEN</small><h2>Nhật ký thôn làng</h2></div><button class="close">×</button></div><p>Độ hấp dẫn: ${appeal} · ${visit.atStation?'🚂 Tàu đang ở ga':'🚂 Tàu đang trên đường'}</p><div class="padBlock"><b>Đơn hàng tàu</b><p>8 cà rốt · 6 bắp · 3 sữa → $2,000, 250 XP, 5 gỗ và 5 đá</p><button id="trainExport" ${!visit.atStation||village.trainClaimedCycle===visit.cycle?'disabled':''}>Giao hàng lên tàu</button></div><div class="padBlock"><b>Đặc sản thủ công</b><p>Hàng đợi: ${village.artisan.length}/5. Công thức dùng bắp thay cho nguyên liệu bột chưa có trong game.</p>${(Object.entries(ARTISAN_RECIPES) as [ArtisanRecipe,typeof ARTISAN_RECIPES[ArtisanRecipe]][]).map(([id,r])=>`<button class="padBuy" data-recipe="${id}">${r.name} <small>${Object.entries(r.needs).map(([k,n])=>`${k} ×${n}`).join(' · ')} · ${r.seconds}s</small></button>`).join('')}${village.artisan.map((item,i)=>`<button class="padBuy" data-collect="${i}" ${item.readyAt>Date.now()?'disabled':''}>${ARTISAN_RECIPES[item.recipe as ArtisanRecipe]?.name||'Sản phẩm'} · ${item.readyAt>Date.now()?`${Math.ceil((item.readyAt-Date.now())/1000)}s`:'Thu hoạch'}</button>`).join('')}</div><div class="padBlock"><b>Nhiệm vụ mỗi ngày (UTC)</b>${dailyTasks.map(q=>`<button class="padBuy" data-quest="${q.id}" ${village.questsClaimed.includes(q.id)?'disabled':''}>${q.name} <strong>${village.questsClaimed.includes(q.id)?'Đã nhận':'$150 · 50 XP'}</strong></button>`).join('')}</div>`;
  panel.querySelector<HTMLButtonElement>('.close')!.onclick=()=>panel.classList.remove('open');
  panel.querySelector<HTMLButtonElement>('#trainExport')!.onclick=()=>{const current=trainVisit(Date.now()),v=villageState(state);if(!sync.isReady()||!current.atStation||v.trainClaimedCycle===current.cycle)return toast('Tàu chưa ở ga hoặc đã nhận đơn.');if(!takeItems(state,{carrot:8,corn:6,milk:3}))return toast('Kho chưa đủ hàng.');v.trainClaimedCycle=current.cycle;state.money+=2000;state.resources.wood+=5;state.resources.stone+=5;addXp(state,250);updateHud();villagePanel();};
  panel.querySelectorAll<HTMLButtonElement>('[data-recipe]').forEach(button=>button.onclick=()=>{if(!sync.isReady())return toast('Đang đồng bộ nông trại.');const id=button.dataset.recipe as ArtisanRecipe,r=ARTISAN_RECIPES[id],v=villageState(state);if(!state.structures.some(s=>s.id===r.building&&s.unlocked))return toast('Cần mở xưởng phù hợp trước.');if(v.artisan.length>=5)return toast('Hàng đợi đã đầy.');if(!takeItems(state,r.needs))return toast('Kho chưa đủ nguyên liệu.');v.artisan.push({recipe:id,readyAt:Date.now()+r.seconds*1000});updateHud();villagePanel();});
  panel.querySelectorAll<HTMLButtonElement>('[data-collect]').forEach(button=>button.onclick=()=>{const v=villageState(state),i=Number(button.dataset.collect),item=v.artisan[i];if(!sync.isReady()||!item||item.readyAt>Date.now())return;if(totalInventory(state)>=state.maxStorage)return toast('Kho đã đầy.');giveItem(state,item.recipe);v.artisan.splice(i,1);updateHud();villagePanel();});
  panel.querySelectorAll<HTMLButtonElement>('[data-quest]').forEach(button=>button.onclick=()=>{const quest=dailyTasks.find(q=>q.id===button.dataset.quest),v=villageState(state);if(!sync.isReady()||!quest||v.questsClaimed.includes(quest.id))return;if(!takeItems(state,quest.needs))return toast('Kho chưa đủ hàng.');v.questsClaimed.push(quest.id);state.money+=150;addXp(state,50);updateHud();villagePanel();});
}
villageButton.onclick=villagePanel;
authButton.onclick = () => {
  accountError.hidden = true;
  if (!isCloud) {
    accountError.textContent = 'Cần cấu hình Supabase Cloud để đăng nhập Google.';
    accountError.hidden = false;
  }
  accountDialog.showModal();
};
accountChoices.addEventListener('click', async event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-auth]');
  if (!button || !isCloud) return;
  const choice = button.dataset.auth === 'link';
  const buttons = accountChoices.querySelectorAll<HTMLButtonElement>('button');
  buttons.forEach(item => item.disabled = true);
  accountError.hidden = true;
  try {
    const current = await getOrCreateSession();
    if (!choice) {
      // Keep a recoverable copy; a different Google user must never inherit this save.
      saveGame(state);
      localStorage.setItem('sunnybrook-before-google-switch', JSON.stringify(state));
      sessionStorage.setItem('sunnybrook-google-switch-from', current.user.id);
    } else {
      await sync.flush();
    }
    await googleAuth(choice);
  } catch (error) {
    sessionStorage.removeItem('sunnybrook-google-switch-from');
    accountError.textContent = error instanceof Error ? error.message : 'Không thể đăng nhập Google. Vui lòng thử lại.';
    accountError.hidden = false;
    buttons.forEach(item => item.disabled = false);
  }
});
supabase?.auth.onAuthStateChange((_event, session) => {
  // The SDK may update the session after returning from the OAuth provider.
  showAccount(session?.user ?? null);
});
async function startGame() {
  try {
    const current = await initializeAuth();
    const previous = sessionStorage.getItem('sunnybrook-google-switch-from');
    if (previous && current && previous !== current.user.id) {
      localStorage.removeItem('sunnybrook-sync-pending-v1');
      Object.assign(state, newGame());
      saveGame(state);
      updateHud(false);
    }
    sessionStorage.removeItem('sunnybrook-google-switch-from');
    showAccount(current?.user ?? null);
    authReady = true;
    authButton.disabled = false;
    canvas.style.pointerEvents = '';
    document.querySelector<HTMLElement>('footer')!.style.pointerEvents = '';
    await sync.start();
    if (supabase && current) {
      const { data, error } = await supabase.auth.getUser();
      if (!error) showAccount(data.user);
    }
  } catch {
    toast('Không thể khôi phục phiên đăng nhập. Dữ liệu trên máy vẫn được giữ.');
  }
}
async function refreshEvents(){if(!supabase)return;const {data,error}=await supabase.rpc('farm_get_events');if(!error&&data?.[0]){activeEvents.doubleXp=!!data[0].double_xp;activeEvents.upgradeDiscount=!!data[0].upgrade_discount;}}
setInterval(()=>void refreshEvents(),60000);void refreshEvents();
updateHud(false);updateGuide();openPanel('shop');startTranslations();void startGame();requestAnimationFrame(loop);

const namesButton=document.createElement('button');namesButton.textContent='Hi\u1ec7n t\u00ean';namesButton.onclick=()=>{const show=document.body.dataset.showNames!=='true';document.body.dataset.showNames=String(show);namesButton.textContent=show?'\u1ea8n t\u00ean':'Hi\u1ec7n t\u00ean';window.dispatchEvent(new Event('farm-labels'));};document.querySelector('footer .actionGroup:last-child')?.appendChild(namesButton);
