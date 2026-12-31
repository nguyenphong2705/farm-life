import './styles.css';
import { Renderer, type Camera } from './renderer';
import { createCamera, orbitCamera, panCamera, zoomCamera } from './camera';
import { CROPS, STRUCTURES, PAD_COSTS, ZONES, BRIDGE_COSTS, WATER_FACILITIES, HOUSE_TYPES, activeEvents, addXp, giveItem, settleWorkerWages, WORKER_DAY_MS, WORKER_DAILY_COST, loadGame, newGame, saveGame, statusOf, takeItems, totalInventory, type CropId, type GameState, type StructureId, type ZoneId, type ObstacleKind, type WorkerRole, type BridgeKind, type WaterFacilityKind, type HouseKind } from './state';
import { beep, trainHorn } from './audio';
import { useFarmSync } from './hooks/useFarmSync';
import { googleAuth, initializeAuth, getOrCreateSession, isCloud, supabase } from './supabaseClient';
import type { User } from '@supabase/supabase-js';
import { openAdmin } from './components/admin';
import { createLanguageSwitcher, startTranslations, tr } from './i18n';
import { bridgeStatus, cellStatus, zoneAt, selectionFootprint, footprintCells, SINGLE_CELL, type Selection, type Footprint } from './placement';
import { MODEL_CATALOG, MODEL_GROUPS, HOUSE_MODEL_KINDS, STRUCTURE_MODEL_KINDS, WATER_MODEL_KINDS, modelFootprint, newModelScale, isModelKind, type ModelKind, type ModelGroup, type ModelCatalogItem } from './modelCatalog';
import { editableItems, selectionKey, selectBetween, lineCells, groupPositions, validateGroup } from './batchEdit';
import { applyConstructionChange, type ConstructionChange } from './constructionHistory';
import { ARTISAN_RECIPES, trainVisit, villageState, villageAppeal, type ArtisanRecipe } from './village';
import type { CameraMode } from './graphics/CinematicCameraController';
import { isDistantFogEnabled, setDistantFogEnabled } from './graphics/fogSettings';
import { getLightingMood, setLightingMood, MOODS } from './graphics/moodSettings';
import { isDayNightEnabled, setDayNightEnabled } from './graphics/dayNightCycle';
import { actionForPlot, applySwipeAction, type SwipeAction, type SwipeResult } from './systems/swipeFarming';
import { RECIPES, itemAmount, itemPrice, workshop, queueRecipe, collectProduct, listRetail, claimRetail, type WorkshopKind } from './systems/production';
import { ACHIEVEMENTS, DAILY_QUESTS, achievementValue, claimAchievement, claimDaily, questBadge, quests, recordQuest } from './systems/quests';
import { cancelBoard, claimComboChest, createBoatOrder, deliverBoard, loadTrainCargo, orders, trainCargo } from './systems/orders';
import { helperActive, helperIsFull } from './systems/helpers';
import { DISTRICTS, TOWN_LOTS, settleTownIncome, unlockTownLot, type DistrictLot, type DistrictId } from './systems/townDistricts';
import { applyTownMoves, planTownArrangement, type TownMove } from './systems/townArrange';
import { markTownBuild } from './systems/townBuildFx';
import { prepareRusticLayout } from './systems/rusticLayout';
import { GRID_MIN_Z, GRID_MAX_Z } from './mapBounds';
import { trafficEnabled, setTrafficEnabled } from './systems/traffic';
import { createTourismSession, settleTourism, touristCount } from './systems/tourists';
import { tourismDashboard } from './systems/tourismDashboard';
import { UTILITY_KINDS, isUtilityModel, utilitySummary, settleUtilities, checkpointUtilities, utilityLayoutChanged, drawUtilityWater } from './systems/utilities';
import { ACTIVE_GRAPHICS_PRESET, GRAPHICS_CHOICES, getGraphicsChoice, getEffectiveGraphicsPreset, onGraphicsChange, setGraphicsChoice, type GraphicsChoice } from './graphics/graphicsSettings';
import { TIERS, tierProgress } from './tier';

const app=document.querySelector('#app')!; app.innerHTML=`<main class="shell"><header><div class="brand"><div class="logo">☀️</div><div><h1>Thung lũng <span>Lauterbrunnen</span></h1><p>GOD VALLEY · THUNG LŨNG LAUTERBRUNEN</p></div></div><div class="topStats"><div><small>TIỀN MẶT</small><b id="money">$180</b></div><div><small>CẤP ĐỘ</small><b id="level">LV. 1</b><em id="xp">0 / 100 XP</em></div><div><small>KHO HÀNG</small><b id="storage">0 / 30</b></div><button id="sound" type="button"></button></div></header><section class="game"><canvas id="gameCanvas"></canvas><div class="toast" id="toast"></div><div class="tip" id="tip"><strong>🌱 Chào mừng, nông dân!</strong><br>Nhấn vào giếng nước rồi nhấn vào ô đất để trồng trọt.</div><div class="cameraHelp"><button type="button" class="cameraHelpButton" aria-expanded="false" aria-controls="cameraHelpPopover">⌨ Điều khiển</button><div id="cameraHelpPopover" class="cameraHelpPopover">↑↓←→ Xoay góc nhìn · Kéo chuột phải hoặc giữ Space + kéo</div></div><div class="zoom"><button id="zoomIn" title="Phóng to" aria-label="Phóng to">＋</button><button id="zoomOut" title="Thu nhỏ" aria-label="Thu nhỏ">−</button><button id="resetView" title="Đặt lại góc nhìn" aria-label="Đặt lại góc nhìn">⌖</button></div></section><footer><div class="actionGroup"><button class="primary" id="shop">🛍 Cửa hàng</button><button id="build">🔨 Xây dựng</button><button id="decorate">🌿 Trang trí</button><button id="orders">📋 Đơn hàng <i>3</i></button></div><div class="actionGroup"><button id="hire">👩‍🌾 Thuê nông dân</button><button id="pan">⛶ Toàn cảnh</button><button id="weather">☀ Thời tiết</button></div></footer><aside class="panel" id="panel"></aside></main>`;
const header=document.querySelector('header')!,footer=document.querySelector('footer')!,shell=document.querySelector<HTMLElement>('.shell')!;
const measureChrome=()=>{shell.style.setProperty('--header-height',`${header.getBoundingClientRect().height}px`);shell.style.setProperty('--footer-height',`${footer.getBoundingClientRect().height}px`);};
const chromeObserver=new ResizeObserver(measureChrome);chromeObserver.observe(header);chromeObserver.observe(footer);
const cameraHelpButton = document.querySelector<HTMLButtonElement>('.cameraHelpButton')!;
cameraHelpButton.addEventListener('click', () => cameraHelpButton.setAttribute('aria-expanded', String(cameraHelpButton.getAttribute('aria-expanded') !== 'true')));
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
renderer.helperChanged=()=>sync.changed();
const authButton = document.createElement('button');
authButton.className = 'authButton';
authButton.textContent = 'Đăng nhập Google';
authButton.disabled = true;
const topActions = document.createElement('span');
topActions.className = 'topActions';
const soundButton = document.querySelector<HTMLButtonElement>('#sound')!;
soundButton.className = 'soundButton';
soundButton.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><g class="soundOn"><path d="M15 9a4 4 0 0 1 0 6"/><path d="M18 6a8 8 0 0 1 0 12"/></g><path class="soundOff" d="M3 3l18 18"/></svg>`;
topActions.append(soundButton, authButton, createLanguageSwitcher());
document.querySelector('.topStats')!.append(topActions);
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
const tierButton=document.createElement('button');tierButton.className='tierButton';tierButton.type='button';el('level').parentElement!.append(tierButton);
const xpBar=document.createElement('progress');xpBar.className='hudXp';xpBar.setAttribute('aria-label',tr('Tiến trình XP'));el('xp').after(xpBar);
const appealStat=document.createElement('div');appealStat.className='appealStat';const appealLabel=document.createElement('small');appealLabel.textContent=tr('Điểm cảnh quan');const appealValue=document.createElement('b');appealStat.append(appealLabel,appealValue);document.querySelector('.topStats')!.insertBefore(appealStat,topActions);
function updateTierHud(){const progress=tierProgress(state.level,state.xp);tierButton.replaceChildren();const label=document.createElement('span');label.textContent=`Tier ${progress.current.tier} · ${tr(progress.current.name)}`;const bar=document.createElement('progress');bar.max=100;bar.value=progress.percent;bar.setAttribute('aria-label',tr('Tiến trình thung lũng'));tierButton.append(label,bar);tierButton.title=progress.next?`${tr('Tiếp theo')}: Tier ${progress.next.tier} · LV. ${progress.next.minLevel}`:tr('Đã đạt Tier cao nhất');}
function openTierPanel(){const panel=el('panel'),progress=tierProgress(state.level,state.xp);panel.classList.add('open');panel.replaceChildren();const head=document.createElement('div');head.className='panelHead';const title=document.createElement('h2');title.textContent=tr('Tiến trình thung lũng');const close=document.createElement('button');close.className='close';close.textContent='×';close.setAttribute('aria-label',tr('Đóng'));close.onclick=()=>panel.classList.remove('open');head.append(title,close);panel.append(head);const note=document.createElement('p');note.textContent=tr('Công trình và khu đất vẫn cần được mua hoặc mở riêng.');panel.append(note);for(const tier of TIERS){const row=document.createElement('div');row.className='tierRow';const label=document.createElement('strong');label.textContent=`Tier ${tier.tier} · ${tr(tier.name)}`;const detail=document.createElement('small');detail.textContent=`LV. ${tier.minLevel} · ${tier.tier<=progress.current.tier?tr('Đủ cấp'):tr('Chưa đủ cấp')}`;const unlocks=document.createElement('p');unlocks.textContent=tier.unlocks.map(tr).join(' · ');row.append(label,detail,unlocks);panel.append(row);}}
tierButton.onclick=openTierPanel;
function updateHud(changed=true){if(changed)sync.changed();el('money').textContent=money(state.money);el('level').textContent='LV. '+state.level;el('xp').textContent=`${state.xp} / ${state.level*100} XP`;xpBar.max=state.level*100;xpBar.value=state.xp;appealValue.textContent=String(villageAppeal(state));el('storage').textContent=`${totalInventory(state)} / ${state.maxStorage}`;updateTierHud();soundButton.setAttribute('aria-pressed',String(state.sound));soundButton.setAttribute('aria-label',tr(state.sound?'Tắt âm thanh':'Bật âm thanh'));soundButton.title=tr(state.sound?'Tắt âm thanh':'Bật âm thanh');}
function unlockLot(lot:DistrictLot){
  if(!authReady||redeeming||!sync.isReady()){toast('Đang đồng bộ nông trại.');return false;}
  const result=unlockTownLot(state,lot);
  if(result!=='ok'){toast(({level:'Chưa đủ cấp.',money:'Chưa đủ tiền.',opened:'Lô đã mở.',space:'Không đủ chỗ trống cho công trình.'} as const)[result]);return false;}
  markTownBuild(lot);if(state.sound)beep('unlock');updateHud();return true;
}
function openTownPlan(){
  const panel=el('panel');panel.classList.add('open');
  const opened=state.unlockedDistrictLots.filter(id=>TOWN_LOTS.some(lot=>lot.id===id)).length;
  panel.innerHTML=`<div class="panelHead"><div><small>${tr('QUY HOẠCH THUNG LŨNG')}</small><h2>${tr('Quy hoạch')}</h2></div><button class="close" aria-label="${tr('Đóng')}">×</button></div><p>${tr('Đã mở')} ${opened} / ${TOWN_LOTS.length} ${tr('lô')}</p><progress max="${TOWN_LOTS.length}" value="${opened}"></progress><button class="claim" id="townUnlockAll">${tr('Mở khóa nhanh các lô đủ điều kiện')}</button><div class="townDistricts"></div>`;
  const list=panel.querySelector<HTMLElement>('.townDistricts')!;
  for(const district of Object.keys(DISTRICTS) as DistrictId[]){
    const section=document.createElement('section');section.className='townDistrict';
    const title=document.createElement('h3');title.textContent=tr(DISTRICTS[district]);section.append(title);
    for(const lot of TOWN_LOTS.filter(item=>item.districtId===district)){
      const row=document.createElement('div');row.className='townLot';
      const info=document.createElement('div');const name=document.createElement('strong');name.textContent=tr(lot.nameKey);
      const detail=document.createElement('small');detail.textContent=`Lv.${lot.requiredLevel} · ${money(lot.cost)} · +${money(lot.passiveIncomePerMin)}/${tr('phút')}`;info.append(name,detail);
      const actions=document.createElement('div');actions.className='townLotActions';
      const focus=document.createElement('button');focus.textContent=tr('Đi tới');focus.onclick=()=>{cam.x=lot.x;cam.y=lot.y;panel.classList.remove('open');};
      const unlock=document.createElement('button');const isOpen=state.unlockedDistrictLots.includes(lot.id);
      unlock.textContent=tr(isOpen?'Đã mở':'Mở khóa');unlock.disabled=isOpen||state.level<lot.requiredLevel||state.money<lot.cost||!authReady||!sync.isReady();
      unlock.onclick=()=>{if(unlockLot(lot)){toast('Đã mở lô quy hoạch.');openTownPlan();}};
      actions.append(focus,unlock);row.append(info,actions);section.append(row);
    }list.append(section);
  }
  panel.querySelector('.close')?.addEventListener('click',()=>panel.classList.remove('open'));
  panel.querySelector('#townUnlockAll')?.addEventListener('click',()=>{let count=0;for(const lot of TOWN_LOTS)if(!state.unlockedDistrictLots.includes(lot.id)&&state.level>=lot.requiredLevel&&state.money>=lot.cost&&authReady&&!redeeming&&sync.isReady()&&unlockTownLot(state,lot)==='ok'){markTownBuild(lot);count++;}if(count){if(state.sound)beep('unlock');updateHud();}toast(count?`${tr('Đã mở')} ${count} ${tr('lô')}`:tr('Không có lô phù hợp để mở.'));openTownPlan();});
}
const townButton=document.createElement('button');townButton.id='townPlan';townButton.textContent=tr('🏘 Quy hoạch');townButton.onclick=openTownPlan;el('build').after(townButton);
const graphicsNames:Record<GraphicsChoice,string>={auto:'Tự động',performance:'Hiệu năng',medium:'Trung bình',high:'Cao',ultra:'Ultra',cinematic:'Điện ảnh'};
onGraphicsChange(()=>{const current=document.getElementById('graphicsEffective');if(current)current.textContent=`${tr('Đang sử dụng')}: ${tr(graphicsNames[getEffectiveGraphicsPreset()])}`;});
function weatherPanel(){
  const panel=el('panel'), fog=isDistantFogEnabled();
  panel.classList.add('open');
  panel.innerHTML=`<div class="panelHead"><div><small>${tr('CÀI ĐẶT')}</small><h2>${tr('Thời tiết')}</h2></div><button class="close" aria-label="${tr('Đóng')}">×</button></div><div class="padBlock"><b>${tr('Hiệu ứng thời tiết')}</b><button class="padBuy" id="weatherEffects" aria-pressed="${state.weather.effects}">${tr(state.weather.effects?'Đang bật':'Đang tắt')}</button></div><div class="padBlock"><b>${tr('Sương mù xa')}</b><p>${tr('Chỉ làm mờ nhẹ cảnh vật rất xa.')}</p><button class="padBuy" id="distantFog" aria-pressed="${fog}">${tr(fog?'Đang bật':'Đang tắt')}</button></div>`;
  const traffic=document.createElement('div');traffic.className='padBlock';
  const graphics=document.createElement('div');graphics.className='padBlock graphicsSettings';
  const graphicsLabel=document.createElement('label');graphicsLabel.htmlFor='graphicsPreset';graphicsLabel.textContent=tr('Chất lượng đồ họa');
  const graphicsSelect=document.createElement('select');graphicsSelect.id='graphicsPreset';
  for(const option of GRAPHICS_CHOICES){const item=document.createElement('option');item.value=option;item.textContent=tr(graphicsNames[option]);graphicsSelect.append(item);}
  graphicsSelect.value=getGraphicsChoice();
  const effective=document.createElement('p');effective.id='graphicsEffective';effective.textContent=`${tr('Đang sử dụng')}: ${tr(graphicsNames[getEffectiveGraphicsPreset()])}`;
  graphicsSelect.onchange=()=>{setGraphicsChoice(graphicsSelect.value as GraphicsChoice);weatherPanel();};
  graphics.append(graphicsLabel,graphicsSelect,effective);panel.append(graphics);
  const trafficTitle=document.createElement('b');trafficTitle.textContent=tr('Giao thông xe cộ');
  const trafficToggle=document.createElement('button');trafficToggle.className='padBuy';trafficToggle.setAttribute('aria-pressed',String(trafficEnabled()));trafficToggle.textContent=tr(trafficEnabled()?'Đang bật':'Đang tắt');trafficToggle.onclick=()=>{setTrafficEnabled(!trafficEnabled());weatherPanel();};const trafficHelp=document.createElement('p');trafficHelp.textContent=tr('Chỉ ẩn hoặc hiện xe; du khách và doanh thu vẫn hoạt động.');traffic.append(trafficTitle,trafficToggle,trafficHelp);panel.append(traffic);
  const names = { alpineDay:'Nắng trong Alps', dawn:'Bình minh', goldenHour:'Giờ vàng', sunset:'Hoàng hôn', moonlight:'Đêm trăng' } as const;
  const lighting = document.createElement('div'); lighting.className = 'padBlock';
  const label = document.createElement('b'); label.textContent = tr('Ánh sáng'); lighting.append(label);
  const cycle=document.createElement('button');cycle.className='padBuy';cycle.textContent=tr('Chu kỳ ngày đêm tự động');cycle.setAttribute('aria-pressed',String(isDayNightEnabled()));cycle.onclick=()=>{setDayNightEnabled(!isDayNightEnabled());weatherPanel();};lighting.append(cycle);
  for(const mood of MOODS){const button=document.createElement('button');button.className='padBuy';button.textContent=tr(names[mood]);button.setAttribute('aria-pressed',String(!isDayNightEnabled()&&getLightingMood()===mood));button.onclick=()=>{setLightingMood(mood);weatherPanel();};lighting.append(button);}
  panel.append(lighting);
  panel.querySelector('.close')?.addEventListener('click',()=>panel.classList.remove('open'));
  panel.querySelector('#weatherEffects')?.addEventListener('click',()=>{state.weather.effects=!state.weather.effects;updateHud();weatherPanel();});
  panel.querySelector('#distantFog')?.addEventListener('click',()=>{setDistantFogEnabled(!isDistantFogEnabled());weatherPanel();});
}
const safeText=(text:string)=>text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
function itemName(id:string){return CROPS[id as CropId]?.name||Object.values(RECIPES).find(recipe=>recipe.output===id)?.name||({egg:'Trứng',milk:'Sữa',wool:'Len',cake:'Bánh',cheese:'Phô mai',wood:'Gỗ',stone:'Đá'} as Record<string,string>)[id]||id;}
function openWorkshop(key:string,kind:WorkshopKind,name:string){
  const panel=el('panel'),queue=workshop(state,key);panel.classList.add('open');panel.dataset.commerce='workshop';
  panel.innerHTML=`<div class="panelHead"><div><small>${tr('Hàng đợi sản xuất')}</small><h2>${safeText(tr(name))}</h2></div><button class="close" aria-label="${tr('Đóng')}">×</button></div><p>${tr('Hàng chờ')}: ${queue.jobs.length}/${queue.slots}</p>${Array.from({length:queue.slots},(_,i)=>{const job=queue.jobs[i];if(!job)return `<div class="padBlock">${tr('Ô trống')}</div>`;const recipe=RECIPES[job.recipe];return `<div class="padBlock">${recipe?.icon||'📦'} ${safeText(tr(recipe?.name||job.recipe))} · <span data-timer="${Number(job.readyAt)||0}"></span>${i===0?` <button data-collect>${tr('Thu hoạch')}</button> <button data-speed>${tr('Tăng tốc')}</button>`:''}</div>`}).join('')}<button class="padBuy" data-unlock ${queue.slots>=6?'disabled':''}>${tr('Mở thêm ô')} · $${queue.slots*200}</button><div class="padBlock"><b>${tr('Công thức')}</b>${Object.entries(RECIPES).filter(([,r])=>r.kind===kind).map(([id,r])=>`<button class="padBuy" data-recipe-id="${id}"><span>${r.icon} ${tr(r.name)}<br><small>${Object.entries(r.inputs).map(([item,n])=>`${safeText(tr(itemName(item)))} ${itemAmount(state,item)}/${n}`).join(' · ')} · ${r.seconds}s · ${tr('Lợi nhuận')}: $${r.price-Object.entries(r.inputs).reduce((sum,[id,n])=>sum+itemPrice(id)*n,0)}</small></span></button>`).join('')}</div>`;
  panel.querySelector<HTMLButtonElement>('.close')!.onclick=()=>{panel.classList.remove('open');delete panel.dataset.commerce;};
  const structure=key.startsWith('s:')?state.structures.find(item=>item.id===key.slice(2)):undefined;
  if(structure){const upgrade=document.createElement('button');upgrade.className='padBuy';upgrade.textContent=tr('Nâng cấp công trình');upgrade.onclick=()=>buildingPanel(structure.id);panel.append(upgrade);}
  panel.querySelector<HTMLButtonElement>('[data-unlock]')!.onclick=()=>{const q=workshop(state,key),cost=q.slots*200;if(q.slots>=6||state.money<cost)return toast('Không đủ tiền.');state.money-=cost;q.slots++;updateHud();openWorkshop(key,kind,name);};
  panel.querySelectorAll<HTMLButtonElement>('[data-recipe-id]').forEach(button=>button.onclick=()=>{if(!queueRecipe(state,key,kind,button.dataset.recipeId!,Date.now()))return toast('Không đủ nguyên liệu hoặc hàng chờ đã đầy.');updateHud();openWorkshop(key,kind,name);});
  panel.querySelector<HTMLButtonElement>('[data-collect]')?.addEventListener('click',()=>{if(!collectProduct(state,key,Date.now()))return toast('Sản phẩm chưa xong hoặc kho đã đầy.');updateHud();openWorkshop(key,kind,name);});
  panel.querySelector<HTMLButtonElement>('[data-speed]')?.addEventListener('click',()=>{const q=workshop(state,key),job=q.jobs[0],now=Date.now();if(!job||job.readyAt<=now)return;const cut=Math.min(10000,job.readyAt-now),cost=Math.ceil(cut/1000);if(state.money<cost)return toast('Không đủ tiền.');state.money-=cost;job.readyAt-=cut;for(const next of q.jobs.slice(1)){next.startsAt-=cut;next.readyAt-=cut;}updateHud();openWorkshop(key,kind,name);});
  updateCommerceTimers();
}
let storageDialog:HTMLDialogElement|undefined;
function openStorage(){
  if(!storageDialog){storageDialog=document.createElement('dialog');storageDialog.className='storageDialog';document.body.append(storageDialog);}
  const panel=storageDialog;if(!panel.open)panel.showModal();
  const cost=state.buildingLevels.storage*250;
  panel.innerHTML=`<div class="panelHead"><div><small>${tr('Nông trại')}</small><h2>${tr('Kho hàng')} · ${totalInventory(state)}/${state.maxStorage}</h2></div><button class="close" aria-label="${tr('Đóng')}">×</button></div><button class="padBuy" data-expand>${tr('Mở rộng kho (+100 sức chứa)')} · $${cost} · 🔩 3 · 🪵 2</button><div class="padBlock"><b>${tr('Vật phẩm trong kho')}</b>${Object.entries(state.inventory).filter(([,n])=>n>0).map(([id,n])=>`<div class="padBlock">${safeText(tr(itemName(id)))} ×${n} <input type="number" min="1" max="${n}" value="1" data-amount="${safeText(id)}" aria-label="${tr('Số lượng')}"/><button data-sell="${safeText(id)}" ${itemPrice(id)?'':'disabled'}>${tr('Bán nhanh')}</button></div>`).join('')}</div>`;
  panel.querySelector<HTMLButtonElement>('.close')!.onclick=()=>panel.close();
  panel.querySelector<HTMLButtonElement>('[data-expand]')!.onclick=()=>{if(state.money<cost||itemAmount(state,'iron_nails')<3||itemAmount(state,'reinforced_planks')<2)return toast('Không đủ tiền hoặc nguyên liệu.');state.money-=cost;state.inventory.iron_nails-=3;state.inventory.reinforced_planks-=2;state.maxStorage+=100;state.buildingLevels.storage++;updateHud();openStorage();};
  panel.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach(button=>button.onclick=()=>{const id=button.dataset.sell!,input=[...panel.querySelectorAll<HTMLInputElement>('[data-amount]')].find(v=>v.dataset.amount===id),n=Number(input?.value);if(!Number.isSafeInteger(n)||n<1||n>(state.inventory[id]||0)||!itemPrice(id))return;state.inventory[id]-=n;state.money+=n*itemPrice(id);recordQuest(state,'revenue',n*itemPrice(id));updateHud();openStorage();});
}
function openRetail(){
  const panel=el('panel');panel.classList.add('open');panel.dataset.commerce='retail';const slots=state.retail||[];
  panel.innerHTML=`<div class="panelHead"><div><small>${tr('Sạp Bán Lẻ')}</small><h2>${tr('Chợ nông sản')} · ${slots.length}/6</h2></div><button class="close" aria-label="${tr('Đóng')}">×</button></div>${Array.from({length:6},(_,i)=>{const item=slots[i];return item?`<div class="padBlock">${safeText(tr(itemName(item.item)))} ×${item.quantity} · $${item.revenue} · <span data-timer="${item.readyAt}"></span><button data-claim="${safeText(item.id)}">${tr('Nhận doanh thu')}</button></div>`:`<div class="padBlock">${tr('Ô trống')}</div>`;}).join('')}<div class="padBlock"><b>${tr('Đăng bán')}</b>${Object.entries(state.inventory).filter(([id,n])=>n>0&&itemPrice(id)>0).map(([id,n])=>`<div class="padBlock">${safeText(tr(itemName(id)))} ×${n} <input type="number" min="1" max="${n}" value="1" data-list-amount="${safeText(id)}" aria-label="${tr('Số lượng')}"/><button data-list="${safeText(id)}">${tr('Đăng bán')}</button></div>`).join('')}</div>`;
  panel.querySelector<HTMLButtonElement>('.close')!.onclick=()=>{panel.classList.remove('open');delete panel.dataset.commerce;};
  panel.querySelectorAll<HTMLButtonElement>('[data-list]').forEach(button=>button.onclick=()=>{const id=button.dataset.list!,input=[...panel.querySelectorAll<HTMLInputElement>('[data-list-amount]')].find(v=>v.dataset.listAmount===id);if(!listRetail(state,id,Number(input?.value),Date.now()))return toast('Không thể đăng bán.');updateHud();openRetail();});
  panel.querySelectorAll<HTMLButtonElement>('[data-claim]').forEach(button=>button.onclick=()=>{const id=button.dataset.claim!;if(!claimRetail(state,id,Date.now()))return toast('Khách chưa mua hàng.');notifiedSales.delete(id);updateHud();openRetail();});updateCommerceTimers();
}
function updateCommerceTimers(){el('panel').querySelectorAll<HTMLElement>('[data-timer]').forEach(node=>{const remaining=Math.max(0,Math.ceil((Number(node.dataset.timer)-Date.now())/1000));node.textContent=remaining?`${remaining}s`:tr('Sẵn sàng');});}
const notifiedSales=new Set<string>();
setInterval(()=>{if(el('panel').classList.contains('open'))updateCommerceTimers();for(const sale of state.retail||[])if(sale.readyAt<=Date.now()&&!notifiedSales.has(sale.id)){notifiedSales.add(sale.id);toast('Khách đã mua hàng; nhận doanh thu tại chợ.');}},1000);
function openProductionOrCollect(key:string,kind:WorkshopKind,name:string){const job=state.workshops?.[key]?.jobs?.[0];if(job&&job.readyAt<=Date.now()){if(!collectProduct(state,key,Date.now()))return toast('Kho đã đầy.');updateHud();toast('Đã thu hoạch thành phẩm.');return;}openWorkshop(key,kind,name);}
function plotCost(){return 100 + state.plots.length*25;}
function openDecorationShop(){
  panelMode='decorate';const panel=el('panel');panel.classList.add('open');
  panel.innerHTML=`<div class="panelHead"><div><small>LAUTERBRUNNEN</small><h2>${tr('Trang trí')}</h2></div><button class="close" aria-label="${tr('Đóng')}">×</button></div><div class="decorFilters"><input type="search" id="decorSearch" placeholder="${tr('Tìm vật thể')}" aria-label="${tr('Tìm vật thể')}"><select id="decorCategory" aria-label="${tr('Danh mục')}"><option value="all">${tr('Tất cả danh mục')}</option>${(Object.entries(MODEL_GROUPS) as [ModelGroup,string][]).filter(([id])=>id!=='utilities').map(([id,name])=>`<option value="${id}">${tr(name)}</option>`).join('')}</select><label><input id="decorAvailable" type="checkbox"> ${tr('Chỉ hiện vật thể đủ cấp')}</label></div><p class="decorHint">${tr('Chọn vật thể để xem trước trên bản đồ trước khi mua.')}</p><div class="decorQuick"><button class="padBuy" data-place="path">${tr('Đường thẳng')} <strong>$25</strong></button><button class="padBuy" data-place="fence">${tr('Hàng rào gỗ')} <strong>$35</strong></button></div><div id="decorResults" class="decorResults"></div>`;
  const search=panel.querySelector<HTMLInputElement>('#decorSearch')!,category=panel.querySelector<HTMLSelectElement>('#decorCategory')!,available=panel.querySelector<HTMLInputElement>('#decorAvailable')!,results=panel.querySelector<HTMLElement>('#decorResults')!;
  const render=()=>{const query=search.value.trim().toLocaleLowerCase(),tier=tierProgress(state.level,state.xp).current.tier;results.replaceChildren();for(const [kind,item] of Object.entries(MODEL_CATALOG) as [ModelKind,ModelCatalogItem][]){if(item.utility)continue;const unlocked=state.level>=item.unlockLevel&&tier>=item.unlockTier;if(category.value!=='all'&&item.group!==category.value)continue;if(available.checked&&!unlocked)continue;if(query&&!`${item.name} ${tr(item.name)}`.toLocaleLowerCase().includes(query))continue;const button=document.createElement('button');button.type='button';button.className='decorCard';button.disabled=!unlocked;const img=document.createElement('img');img.src=item.thumbnail;img.alt='';const content=document.createElement('span');const name=document.createElement('strong');name.textContent=tr(item.name);const detail=document.createElement('small');detail.textContent=`LV. ${item.unlockLevel} · Tier ${item.unlockTier} · ${tr('Cảnh quan tham khảo')}: ${item.appeal}`;const cost=document.createElement('b');cost.textContent=money(item.cost);content.append(name,detail,cost);button.append(img,content);button.onclick=()=>{pendingModel=kind;pendingHouse=null;pendingWater=null;pendingBridge=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=true;updateArrange();panel.classList.remove('open');toast(tr('Chọn ô trống để đặt mô hình trang trí.'));};results.append(button);}if(!results.childElementCount){const empty=document.createElement('p');empty.textContent=tr('Không tìm thấy vật thể.');results.append(empty);}};
  search.addEventListener('input',render);category.addEventListener('change',render);available.addEventListener('change',render);attachPanelEvents();render();
}
function openPanel(mode:string){
  if(mode==='decorate'){openDecorationShop();return;}
  panelMode=mode;const p=el('panel');p.classList.add('open');
  if(mode==='shop'){
    p.innerHTML=`<div class="panelHead"><div><small>LAUTERBRUNNEN</small><h2>${tr('Cửa hàng hạt giống')}</h2></div><button class="close">×</button></div><div class="seedGrid">${(Object.entries(CROPS) as [CropId,typeof CROPS[CropId]][]).map(([id,c])=>`<button class="seed ${selectedCrop===id?'selected':''}" data-crop="${id}" ${c.unlock>state.level?'disabled':''}><span>${c.icon}</span><b>${tr(c.name)}</b><small>⏱ ${c.grow}s · ${tr('bán')} ${money(c.sell)}</small><strong>🌰 ${c.seed}</strong>${c.unlock>state.level?`<em>🔒 LV. ${c.unlock}</em>`:''}</button>`).join('')}</div><div class="hint">${tr('Mẹo: Tưới nước giúp cây lớn nhanh gấp đôi.')}</div>`;
  }else if(mode==='build'){
    p.innerHTML=`<div class="panelHead"><div><small>LAUTERBRUNNEN</small><h2>${tr('Phát triển trang trại')}</h2></div><button class="close">×</button></div><div class="buildList">${(Object.entries(STRUCTURES) as [StructureId,typeof STRUCTURES[StructureId]][]).map(([id,s])=>`<button class="buildCard" data-build="${id}" ${s.unlock>state.level||state.structures.find(x=>x.id===id)?.unlocked?'disabled':''}><span>${s.icon}</span><div><b>${tr(s.name)}</b><small>LV. ${s.unlock} · ${s.cycle}s</small></div><strong>${money(s.cost)}</strong></button>`).join('')}</div><div class="padBlock"><b>${tr('Phân khu')}</b>${(Object.entries(ZONES) as [ZoneId,typeof ZONES[ZoneId]][]).filter(([id])=>id!=='center').map(([id,z])=>`<button class="padBuy" data-zone="${id}" ${state.unlockedZones.includes(id)?'disabled':''}>${tr(z.name)} · LV. ${z.level}<strong>${state.unlockedZones.includes(id)?tr('ĐÃ MỞ'):money(z.cost)}</strong></button>`).join('')}</div><div class="padBlock"><b>${tr('Nhà ở')}</b><button class="padBuy" data-house="large">${tr('Nhà lớn')} <strong>$1,500</strong></button><button class="padBuy" data-house="small">${tr('Nhà nhỏ')} <strong>$700</strong></button><button class="padBuy" data-house="wooden">${tr('Nhà gỗ')} <strong>$450</strong></button></div><div class="padBlock countryHomes"><div class="countryHomesIntro"><b>Cối xay gió tạo điện</b><p>Mỗi cối xay tạo 3 điện/phút.</p></div>${(['windmill_tower','windmill_mill','windmill_country','windmill_valley'] as ModelKind[]).map(kind=>{const item=MODEL_CATALOG[kind];return `<button class="countryHomeCard" data-model="${kind}"><span><b>${tr(item.name)}</b><small>2 x 2 ô · +3 điện/phút</small></span><strong>${money(item.cost)}</strong></button>`;}).join('')}</div><div class="padBlock countryHomes"><div class="countryHomesIntro"><div><b>Nhà gỗ đồng quê</b><p>Những mái nhà mộc mạc cho thung lũng của bạn.</p></div></div>${(['prairie_shed','pixel_cottage','fantasy_inn','log_cabin','country_cabin'] as ModelKind[]).map(kind=>{const item=MODEL_CATALOG[kind];return `<button class="countryHomeCard" data-model="${kind}"><span><b>${tr(item.name)}</b><small>${item.footprint.w} x ${item.footprint.h} ô · Trang trí</small></span><strong>${money(item.cost)}</strong></button>`;}).join('')}</div><div class="padBlock"><b>${tr('Công trình nước')}</b><button class="padBuy" data-water="well">${tr('Giếng nước nhỏ')} <strong>$250</strong></button><button class="padBuy" data-water="water_tank">${tr('Bồn chứa nước lớn')} <strong>$900</strong></button></div><div class="padBlock"><b>${tr('Xây cầu qua sông')}</b><button class="padBuy" data-bridge="wood">${tr('Cầu gỗ')} <strong>$500</strong></button><button class="padBuy" data-bridge="wide">${tr('Cầu đường lớn')} <strong>$1,100</strong></button></div><div class="padBlock"><b>${tr('Ô ruộng & Trang trí')}</b><button class="padBuy" data-place="sprinkler">${tr('Vòi phun nước')} <strong>$300</strong></button><button class="padBuy" data-place="plot">${tr('Mua ô ruộng')} <strong>${money(plotCost())}</strong></button><button class="padBuy" data-place="path">${tr('Đường thẳng')} <strong>$25</strong></button><button class="padBuy" data-place="fence">${tr('Hàng rào gỗ')} <strong>$35</strong></button><p>🪵 ${state.resources.wood} · 🪨 ${state.resources.stone}</p></div><div class="padBlock"><b>${tr('Bệ mở rộng')}</b>${Object.entries(PAD_COSTS).map(([id,cost])=>`<button class="padBuy" data-pad="${id}" ${state.unlockedPads.includes(id)?'disabled':''}>${tr(({east:'MỞ RỘNG',north:'KHU MỚI',barnyard:'CHĂN NUÔI',market:'CHỢ'} as Record<string,string>)[id]||id)} <strong>${state.unlockedPads.includes(id)?tr('ĐÃ MỞ'):money(cost)}</strong></button>`).join('')}</div>`;
  }else{
    p.innerHTML=`${state.boatOrder?`<div class="padBlock"><b>${tr('Thuyền VIP')}</b><p>${Object.entries(state.boatOrder.needs).map(([k,n])=>`${safeText(k)} ×${n}`).join(' · ')}</p><p>${money(state.boatOrder.reward)} · ${state.boatOrder.xp} XP · ${Math.max(0,Math.ceil((state.boatOrder.expiresAt-Date.now())/60000))} ${tr('phút')}</p><button id="claimBoat">${tr('Giao thuyền VIP')}</button></div>`:''}<div class="panelHead"><div><small>${tr('Đơn hàng')}</small><h2>${tr('Đơn hàng hôm nay')}</h2></div><button class="close">×</button></div><div class="orders">${state.orders.map(o=>`<div class="order"><div class="orderTitle"><b>${safeText(tr(o.title))}</b><strong>${money(o.reward)}</strong></div><div class="need">${Object.entries(o.needs).map(([k,n])=>`<span>${safeText(tr(itemName(k)))} ×${n}</span>`).join('')}</div><button class="claim" data-order="${o.id}">${tr('Giao hàng')} +${o.xp} XP</button></div>`).join('')}</div>`;
  }
  attachPanelEvents();
}
let pendingPlace: 'plot'|'path'|'fence'|'sprinkler'|null=null;
let pendingDecorationRotation=0;
let pendingBuilding: StructureId | null=null;
let pendingBridge: BridgeKind | null=null;
let pendingWater: WaterFacilityKind | null=null;
let pendingHouse: HouseKind | null=null;
let pendingModel: ModelKind | null=null;
function openUtilityPanel(){
  if(authReady&&!redeeming&&sync.isReady()&&settleUtilities(state,Date.now()))updateHud();
  const panel=el('panel'),info=utilitySummary(state),store=state.utility;panel.classList.add('open');
  panel.innerHTML=`<div class="panelHead"><div><small>LAUTERBRUNNEN</small><h2>${tr('Năng lượng và thủy lợi')}</h2></div><button class="close" aria-label="${tr('Đóng')}">×</button></div><div class="utilityStats"><p>${tr('Điện dự trữ')}: <strong>${store?.energy??0}/${info.energyCapacity}</strong></p><p>${tr('Sản xuất điện')}: <strong>${info.generation}/${tr('phút')}</strong></p><p>${tr('Nước hồ chứa')}: <strong>${store?.water??0}/${info.waterCapacity}</strong></p><p>${tr('Trạm bơm')}: <strong>${info.pumps}</strong></p><button class="padBuy" id="utilityDraw" ${!store?.water||state.water>=state.maxWater?'disabled':''}>${tr('Chuyển nước vào bình tưới')}</button></div><p>${tr('Vòi phun hiện có vẫn tự tưới như trước và không cần điện.')}</p><div class="padBlock"><b>${tr('Xây tiện ích')}</b>${([...UTILITY_KINDS,...(['windmill_tower','windmill_mill','windmill_country','windmill_valley'] as ModelKind[])] as ModelKind[]).map(kind=>{const item=MODEL_CATALOG[kind];return `<button class="padBuy" data-utility="${kind}">${tr(item.name)} · ${state.modelDecorations.filter(model=>model.kind===kind).length} <strong>${money(item.cost)}</strong></button>`;}).join('')}</div><p>${tr('Mỗi phút: gió +3, mặt trời +2, thủy điện +5 điện; mỗi bơm dùng 1 điện tạo 2 nước nếu còn chỗ.')}</p><p>${tr('Trạm lưu trữ thêm 80 điện; hồ chứa thêm 40 nước. Tính ngoại tuyến tối đa 4 giờ.')}</p>`;
  panel.querySelector<HTMLButtonElement>('.close')!.onclick=()=>panel.classList.remove('open');
  panel.querySelector<HTMLButtonElement>('#utilityDraw')!.onclick=()=>{if(!authReady||redeeming||!sync.isReady())return toast(tr('Đang đồng bộ nông trại.'));const changed=settleUtilities(state,Date.now());const amount=drawUtilityWater(state);if(amount||changed)updateHud();if(amount)openUtilityPanel();else toast(tr('Không có nước để chuyển.'));};
  panel.querySelectorAll<HTMLButtonElement>('[data-utility]').forEach(button=>button.onclick=()=>{const kind=button.dataset.utility;if(!kind||!isModelKind(kind)||!isUtilityModel(kind)||!authReady||redeeming||!sync.isReady())return;pendingModel=kind;pendingHouse=null;pendingWater=null;pendingBridge=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=true;updateArrange();panel.classList.remove('open');toast(tr('Chọn ô trống để đặt mô hình trang trí.'));});
}
const utilityButton=document.createElement('button');utilityButton.type='button';utilityButton.textContent=tr('Năng lượng');utilityButton.onclick=openUtilityPanel;document.querySelector('footer .actionGroup:last-child')?.append(utilityButton);
function unlockZone(id:ZoneId){const z=ZONES[id]; if(state.unlockedZones.includes(id))return; if(state.level<z.level)return toast('Chưa đủ cấp để mở khu này.'); if(state.money<z.cost)return toast('Chưa đủ tiền để mở khu này.'); if(!confirm(tr(`Mở ${z.name} với giá ${money(z.cost)}?`)))return; state.money-=z.cost;state.unlockedZones.push(id);const cells:{x:number;y:number}[]=[];for(let y=GRID_MIN_Z;y<=GRID_MAX_Z;y++)for(let x=-24;x<=23;x++)if(zoneAt(x,y)===id && cellStatus(state,x,y,null)==='free')cells.push({x,y});for(let i=0;i<8&&cells.length;i++){const c=cells.splice(Math.floor(Math.random()*cells.length),1)[0];const kinds:ObstacleKind[]=['tree_wild','rock','bush'];state.obstacles.push({...c,id:crypto.randomUUID(),kind:kinds[Math.floor(Math.random()*kinds.length)]});} updateHud();openPanel('build');toast('Khu đất mới đã được mở khóa!');}
function attachPanelEvents(){el('panel').querySelectorAll<HTMLElement>('[data-model]').forEach(b=>b.addEventListener('click',()=>{const kind=b.dataset.model;if(!isModelKind(kind))return;if(state.level<MODEL_CATALOG[kind].unlockLevel)return toast('Chưa đủ cấp.');pendingModel=kind;pendingHouse=null;pendingWater=null;pendingBridge=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=true;updateArrange();el('panel').classList.remove('open');toast('Chọn ô trống để đặt mô hình trang trí.');}));el('panel').querySelectorAll<HTMLElement>('[data-house]').forEach(b=>b.addEventListener('click',()=>{pendingHouse=b.dataset.house as HouseKind;pendingModel=null;pendingWater=null;pendingBridge=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=true;updateArrange();el('panel').classList.remove('open');toast('Chọn ô trống để xây nhà.');}));el('panel').querySelectorAll<HTMLElement>('[data-water]').forEach(b=>b.addEventListener('click',()=>{pendingWater=b.dataset.water as WaterFacilityKind;pendingModel=null;pendingHouse=null;pendingBridge=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=true;updateArrange();el('panel').classList.remove('open');toast('Chọn ô trống để đặt công trình nước.');}));el('panel').querySelectorAll<HTMLElement>('[data-bridge]').forEach(b=>b.addEventListener('click',()=>{pendingBridge=b.dataset.bridge as BridgeKind;pendingModel=null;pendingHouse=null;pendingWater=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=true;updateArrange();el('panel').classList.remove('open');toast('Chọn vị trí trên sông để xây cầu.');}));el('panel').querySelector('#claimBoat')?.addEventListener('click',()=>{const boat=state.boatOrder;if(!boat||boat.expiresAt<=Date.now())return toast('Thuyền đã rời bến.');if(!takeItems(state,boat.needs))return toast('Kho chưa đủ nông sản cho đơn này.');state.money+=boat.reward;addXp(state,boat.xp);recordQuest(state,'orders');recordQuest(state,'revenue',boat.reward);state.resources.wood+=5;state.resources.stone+=5;state.boatOrder=null;state.nextBoatAt=Date.now()+300000;updateHud();openPanel('orders');toast('Đã giao đơn thuyền VIP!');});el('panel').querySelectorAll('[data-zone]').forEach(b=>b.addEventListener('click',()=>unlockZone((b as HTMLElement).dataset.zone as ZoneId)));el('panel').querySelectorAll('[data-place]').forEach(b=>b.addEventListener('click',()=>{pendingPlace=(b as HTMLElement).dataset.place as typeof pendingPlace;pendingDecorationRotation=0;pendingBuilding=null;pendingBridge=null;pendingWater=null;pendingHouse=null;pendingModel=null;arranging=true;selectedObject=null;updateArrange();el('panel').classList.remove('open');toast('Chọn ô trống để đặt.');}));el('panel').querySelector('.close')?.addEventListener('click',()=>el('panel').classList.remove('open'));el('panel').querySelectorAll('[data-crop]').forEach(b=>b.addEventListener('click',()=>{selectedCrop=(b as HTMLElement).dataset.crop as CropId;state.workerCrop=selectedCrop;sync.changed();heldWater=false;movingStructure=null;pendingModel=null;pendingHouse=null;pendingWater=null;pendingBridge=null;pendingBuilding=null;pendingPlace=null;selectedObject=null;arranging=false;renderer.preview=null;updateArrange();updateGuide();el('panel').classList.remove('open')}));el('panel').querySelectorAll('[data-build]').forEach(b=>b.addEventListener('click',()=>build((b as HTMLElement).dataset.build as StructureId)));el('panel').querySelectorAll('[data-pad]').forEach(b=>b.addEventListener('click',()=>unlock((b as HTMLElement).dataset.pad!)));el('panel').querySelectorAll('[data-order]').forEach(b=>b.addEventListener('click',()=>claim(Number((b as HTMLElement).dataset.order))));}
function build(id:StructureId){const info=STRUCTURES[id];if(state.money<info.cost)return toast('Chưa đủ tiền để xây công trình này.');const target=state.structures.find(item=>item.id===id);if(!target||target.unlocked)return;pendingBuilding=id;pendingPlace=null;pendingBridge=null;pendingWater=null;pendingHouse=null;pendingModel=null;arranging=true;selectedObject=null;updateArrange();el('panel').classList.remove('open');toast('Chọn ô trống để xây công trình.');}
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
function claim(id:number){const o=state.orders.find(x=>x.id===id);if(!o||!takeItems(state,o.needs))return toast('Kho chưa đủ nông sản cho đơn này.');state.money+=o.reward;addXp(state,o.xp);recordQuest(state,'orders');recordQuest(state,'revenue',o.reward);state.orders=state.orders.filter(x=>x.id!==id);toast(`Đơn hàng hoàn thành! +${money(o.reward)}`);beep('coin');openPanel('orders');updateHud();}
let ordersDialog:HTMLDialogElement|undefined;
let ordersTab:'board'|'train'|'boat'='board';
function openOrders(tab:typeof ordersTab=ordersTab){
  ordersTab=tab;if(!ordersDialog){ordersDialog=document.createElement('dialog');ordersDialog.className='storageDialog';document.body.append(ordersDialog);}
  const dialog=ordersDialog,now=Date.now(),before=JSON.stringify(state.ordersProgress),data=orders(state,now);if(before!==JSON.stringify(state.ordersProgress))sync.changed();
  if(!dialog.open)dialog.showModal();
  const needsText=(needs:Record<string,number|undefined>)=>Object.entries(needs).map(([id,n])=>`${safeText(tr(itemName(id)))} ${state.inventory[id]||0}/${n}`).join(' · ');
  const visit=trainVisit(now),boat=state.boatOrder;
  dialog.innerHTML=`<div class="panelHead"><div><small>${tr('HỘI ĐỒNG THƯƠNG NHÂN')}</small><h2>${tr('Đơn hàng')}</h2></div><button class="close" aria-label="${tr('Đóng')}">×</button></div><div class="journalTabs"><button data-tab="board">${tr('Đơn Làng')}</button><button data-tab="train">${tr('Tàu Hỏa')}</button><button data-tab="boat">${tr('Cảng Thuyền Buồm')}</button></div>${tab==='board'?`<p>${tr('Chuỗi Combo')}: ${data.combo}/5 · ${tr('Rương thưởng')}: ${data.chests}</p><progress max="5" value="${data.combo}"></progress><button data-chest ${data.chests<1?'disabled':''}>${tr('Nhận rương')}</button>${data.board.map((slot,i)=>slot.order?`<div class="padBlock"><b>${safeText(tr(slot.order.title))}</b><p>${needsText(slot.order.needs)} · $${slot.order.reward} · ${slot.order.xp} XP</p><button data-deliver="${i}">${tr('Giao hàng')}</button> <button data-cancel="${i}">${tr('Hủy đơn')}</button></div>`:`<div class="padBlock">${tr('Đơn mới sau')}: ${Math.max(0,Math.ceil((slot.refillAt-now)/1000))}s</div>`).join('')}`:tab==='train'?`<p>${tr(visit.atStation?'Tàu đang ở ga':'Tàu đang trên đường')}</p>${data.trainLoaded.map((loaded,i)=>`<div class="padBlock"><b>${tr('Toa hàng')} ${i+1}</b><p>${needsText(trainCargo(i))}</p><button data-cargo="${i}" ${loaded||!visit.atStation?'disabled':''}>${tr(loaded?'Đã chất hàng':'Chất hàng')}</button></div>`).join('')}<p>$2000 · 250 XP · 🪵 2</p>`:boat?`<div class="padBlock"><p>${needsText(boat.needs)}</p><p>$${boat.reward} · ${boat.xp} XP · ${Math.max(0,Math.ceil((boat.expiresAt-now)/1000))}s</p><button data-boat ${boat.expiresAt<=now?'disabled':''}>${tr('Giao thuyền VIP')}</button></div>`:`<p>${tr('Chưa có thuyền tại cảng.')}</p>`}`;
  dialog.querySelector<HTMLButtonElement>('.close')!.onclick=()=>dialog.close();
  dialog.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(button=>button.onclick=()=>openOrders(button.dataset.tab as typeof ordersTab));
  dialog.querySelectorAll<HTMLButtonElement>('[data-deliver]').forEach(button=>button.onclick=()=>{if(!deliverBoard(state,Number(button.dataset.deliver)))return toast('Kho chưa đủ nông sản cho đơn này.');updateHud();openOrders('board');});
  dialog.querySelectorAll<HTMLButtonElement>('[data-cancel]').forEach(button=>button.onclick=()=>{if(cancelBoard(state,Number(button.dataset.cancel))){updateHud();openOrders('board');}});
  dialog.querySelector<HTMLButtonElement>('[data-chest]')?.addEventListener('click',()=>{if(!claimComboChest(state))return toast('Kho đã đầy hoặc chưa có rương.');updateHud();openOrders('board');});
  dialog.querySelectorAll<HTMLButtonElement>('[data-cargo]').forEach(button=>button.onclick=()=>{if(!loadTrainCargo(state,Number(button.dataset.cargo)))return toast('Không đủ hàng, kho đầy hoặc tàu chưa ở ga.');if(orders(state).trainLoaded.every(Boolean)&&state.sound)trainHorn();updateHud();openOrders('train');});
  dialog.querySelector<HTMLButtonElement>('[data-boat]')?.addEventListener('click',()=>{const current=state.boatOrder;if(!current||current.expiresAt<=Date.now()||!takeItems(state,current.needs))return toast('Kho chưa đủ nông sản cho đơn này.');state.money+=current.reward;addXp(state,current.xp);recordQuest(state,'orders');recordQuest(state,'revenue',current.reward);state.boatOrder=null;state.nextBoatAt=Date.now()+300000;updateHud();openOrders('boat');});
}
setInterval(()=>{if(ordersDialog?.open)openOrders(ordersTab);},1000);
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
let townUndo:TownMove[]|null=null;
const autoArrange=document.createElement('button');autoArrange.type='button';autoArrange.className='arrangeCancel';autoArrange.textContent=tr('Tự động sắp xếp gọn đẹp');
const undoArrange=document.createElement('button');undoArrange.type='button';undoArrange.className='arrangeCancel';undoArrange.textContent=tr('Hoàn tác sắp xếp');undoArrange.disabled=true;
arrangeControls.querySelector('.arrangeHelp')!.append(autoArrange,undoArrange);
autoArrange.onclick=()=>{
  if(!authReady||redeeming||!sync.isReady())return toast('Đang đồng bộ nông trại.');
  const moves=planTownArrangement(state);if(!moves.length)return toast('Không có công trình phù hợp để sắp xếp.');
  if(!confirm(`${tr('Sắp xếp tự động')} ${moves.length} ${tr('công trình?')}`))return;
  if(!applyTownMoves(state,moves))return toast('Bố cục đã thay đổi, hãy thử lại.');
  townUndo=moves;undoArrange.disabled=false;batchClear();updateHud();toast('Đã sắp xếp công trình.');
};
undoArrange.onclick=()=>{
  if(!townUndo||!authReady||redeeming||!sync.isReady())return;
  if(!applyTownMoves(state,townUndo,true))return toast('Không thể hoàn tác vì vị trí hoặc công trình đã thay đổi.');
  townUndo=null;undoArrange.disabled=true;batchClear();updateHud();toast('Đã hoàn tác.');
};
function currentFootprint():Footprint {
  if(pendingModel)return modelFootprint(pendingModel,newModelScale(pendingModel));
  if(pendingHouse){const kind=HOUSE_MODEL_KINDS[pendingHouse];return modelFootprint(kind,newModelScale(kind));}
  if(pendingWater)return MODEL_CATALOG[WATER_MODEL_KINDS[pendingWater]].footprint;
  if(pendingBuilding){const kind=STRUCTURE_MODEL_KINDS[pendingBuilding];return modelFootprint(kind,newModelScale(kind));}
  return selectionFootprint(state,selectedObject??(pendingBuilding?{kind:'structure',id:pendingBuilding}:null))??SINGLE_CELL;
}
function updateArrange() {
  renderer.arranging=arranging; renderer.selection=selectedObject ?? (pendingBuilding ? {kind:'structure',id:pendingBuilding} : null); renderer.bridgeMode=arranging?pendingBridge:null;
  renderer.placementFootprint=currentFootprint();
  renderer.previewModel=arranging?(pendingModel??(pendingHouse?HOUSE_MODEL_KINDS[pendingHouse]:pendingBuilding?STRUCTURE_MODEL_KINDS[pendingBuilding]:pendingWater?WATER_MODEL_KINDS[pendingWater]:null)):null;
  const toggle=arrangeControls.querySelector<HTMLButtonElement>('.arrangeToggle')!;
  toggle.setAttribute('aria-pressed',String(arranging));
  arrangeControls.querySelector<HTMLElement>('.arrangeHelp')!.hidden=!arranging;
  arrangeControls.querySelector<HTMLElement>('.arrangeStep')!.textContent=pendingBridge ? 'Chọn ô xanh trên sông để xây cầu.' : selectedObject ? 'Nhấn R để xoay, kéo hoặc nhấn ô xanh để đặt.' : 'Chọn hoặc kéo vật thể, đường, hàng rào; nhấn R để xoay.';
}
arrangeControls.querySelector<HTMLButtonElement>('.arrangeToggle')!.onclick=()=>{arranging=!arranging;selectedObject=null;pendingBridge=null;pendingWater=null;pendingHouse=null;pendingModel=null;pendingPlace=null;pendingBuilding=null;renderer.preview=null;movingStructure=null;heldWater=false;updateArrange();updateGuide();};
arrangeControls.querySelector<HTMLButtonElement>('.arrangeRotate')!.onclick=rotateSelected;
function rotateSelected(){if(pendingPlace==='path'||pendingPlace==='fence'){pendingDecorationRotation=(pendingDecorationRotation+1)%4;toast(pendingPlace==='path'?'Đã xoay hướng đường.':'Đã xoay hướng hàng rào.');return;}const item=selectedObject?.kind==='structure'?state.structures.find(s=>s.id===selectedObject!.id):selectedObject?.kind==='house'?state.houses.find(h=>h.id===selectedObject!.id):selectedObject?.kind==='modelDecoration'?state.modelDecorations.find(d=>d.id===selectedObject!.id):selectedObject?.kind==='decoration'?state.decorations.find(d=>d.id===selectedObject!.id):undefined;if(item&&selectedObject){const next=((item.rotation||0)+1)%4;if(cellStatus(state,item.x,item.y,selectedObject,selectionFootprint(state,selectedObject),next)!=='free')return toast('Ô này không thể đặt vật thể.');batchSnapshot();item.rotation=next;batchCommit();sync.changed();updateArrange();}}
arrangeControls.querySelector<HTMLButtonElement>('.arrangeCancel')!.onclick=()=>{arranging=false;selectedObject=null;pendingPlace=null;pendingBuilding=null;pendingBridge=null;pendingWater=null;pendingHouse=null;pendingModel=null;renderer.preview=null;updateArrange();};
const tipStorageKey = 'farm-seed-guide-collapsed';
let tipCollapsed = false;
try { tipCollapsed = localStorage.getItem(tipStorageKey) === '1'; } catch { /* Storage is optional. */ }
function updateGuide() {
  const tip = el('tip');
  tip.replaceChildren();
  tip.classList.toggle('collapsed', tipCollapsed);
  const header = document.createElement('div');
  header.className = 'tipHeader';
  const title = document.createElement('strong');
  title.textContent = movingStructure ? `📦 Di chuyển ${STRUCTURES[movingStructure].name}` : `🌱 Hạt đang chọn: ${CROPS[selectedCrop].name}`;
  const details = document.createElement('div');
  details.id = 'seedGuideDetails'; details.className = 'tipDetails'; details.inert = tipCollapsed;
  details.textContent = movingStructure ? 'Nhấn vào ô đất trống để đặt công trình.' : heldWater ? '💧 Nhấn vào cây chưa tưới. Nhấn giếng để lấy đầy nước.' : 'Chọn hạt trong Cửa hàng → nhấn ô đất trống để gieo. Nhấn giếng rồi nhấn cây để tưới. Nhấn cây chín để thu hoạch. Nhấn công trình để di chuyển.';
  if (!movingStructure && tipCollapsed) title.textContent = `🌱 ${CROPS[selectedCrop].name}`;
  const toggle = document.createElement('button');
  toggle.type = 'button'; toggle.className = 'tipToggle';
  toggle.setAttribute('aria-expanded', String(!tipCollapsed));
  toggle.setAttribute('aria-controls', details.id);
  toggle.setAttribute('aria-label', tr(tipCollapsed ? 'Mở rộng hướng dẫn' : 'Thu gọn hướng dẫn'));
  toggle.title = tr(tipCollapsed ? 'Mở rộng hướng dẫn' : 'Thu gọn hướng dẫn');
  toggle.textContent = tipCollapsed ? '+' : '−';
  toggle.onclick = () => {
    tipCollapsed = !tipCollapsed;
    try { localStorage.setItem(tipStorageKey, tipCollapsed ? '1' : '0'); } catch { /* Storage is optional. */ }
    tip.classList.toggle('collapsed', tipCollapsed);
    details.inert = tipCollapsed;
    if (!movingStructure) title.textContent = tipCollapsed ? `🌱 ${CROPS[selectedCrop].name}` : `🌱 Hạt đang chọn: ${CROPS[selectedCrop].name}`;
    toggle.setAttribute('aria-expanded', String(!tipCollapsed));
    toggle.setAttribute('aria-label', tr(tipCollapsed ? 'Mở rộng hướng dẫn' : 'Thu gọn hướng dẫn'));
    toggle.title = tr(tipCollapsed ? 'Mở rộng hướng dẫn' : 'Thu gọn hướng dẫn');
    toggle.textContent = tipCollapsed ? '+' : '−';
  };
  header.append(title, toggle);
  tip.append(header, details);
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
  if(e.code==='Space'){if(target?.closest('button,summary,a'))return;e.preventDefault();spaceHeld=true;return;}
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
    const status=cellStatus(state,x,y,selectedObject ?? (pendingBuilding ? {kind:'structure',id:pendingBuilding} : null),currentFootprint());
    if(pendingModel){if(status!=='free')return toast('Ô này không thể đặt vật thể.');const kind=pendingModel,info:ModelCatalogItem=MODEL_CATALOG[kind];if(state.level<info.unlockLevel||tierProgress(state.level,state.xp).current.tier<info.unlockTier)return toast('Chưa đủ cấp.');if(state.money<info.cost)return toast('Chưa đủ tiền.');const now=Date.now();if(info.utility)checkpointUtilities(state,now);batchSnapshot();state.money-=info.cost;state.modelDecorations.push({id:crypto.randomUUID(),kind,x,y,rotation:0,visualScale:newModelScale(kind)});if(info.utility)checkpointUtilities(state,now);batchCommit();pendingModel=null;renderer.preview=null;updateArrange();updateHud();toast(info.utility?'Đã xây tiện ích.':'Đã đặt mô hình trang trí.');return;}
    if(pendingHouse){if(status!=='free')return toast('Ô này không thể đặt vật thể.');const kind=pendingHouse,info=HOUSE_TYPES[kind];if(state.money<info.cost)return toast('Chưa đủ tiền.');batchSnapshot();state.money-=info.cost;state.houses.push({id:crypto.randomUUID(),kind,x,y,rotation:0,visualScale:newModelScale(HOUSE_MODEL_KINDS[kind])});batchCommit();pendingHouse=null;renderer.preview=null;updateArrange();updateHud();toast('Đã xây nhà thành công.');return;}
    if(pendingWater){if(status!=='free')return toast('Ô này không thể đặt vật thể.');const kind=pendingWater,info=WATER_FACILITIES[kind];if(state.money<info.cost)return toast('Chưa đủ tiền.');state.money-=info.cost;state.waterFacilities.push({id:crypto.randomUUID(),kind,x,y});state.maxWater+=info.capacity;pendingWater=null;renderer.preview=null;updateArrange();updateHud();toast('Đã xây công trình nước.');return;}
    if(pendingBridge){const status=bridgeStatus(state,x,y,pendingBridge);if(status!=='free')return toast(status==='locked'?'Cần mở khóa cả hai bờ sông.':'Không thể xây cầu tại vị trí này.');const cost=BRIDGE_COSTS[pendingBridge];if(state.money<cost)return toast('Chưa đủ tiền.');state.money-=cost;state.bridges.push({id:crypto.randomUUID(),y,kind:pendingBridge});pendingBridge=null;renderer.preview=null;updateArrange();updateHud();toast('Đã xây cầu thành công.');return;}
    if(pendingBuilding){if(status!=='free')return toast('Ô này không thể đặt vật thể.');const id=pendingBuilding,info=STRUCTURES[id],target=state.structures.find(s=>s.id===id);if(!target||target.unlocked)return;if(state.money<info.cost)return toast('Chưa đủ tiền để xây công trình này.');state.money-=info.cost;target.x=x;target.y=y;target.visualScale=newModelScale(STRUCTURE_MODEL_KINDS[id]);target.unlocked=true;pendingBuilding=null;renderer.preview=null;updateArrange();addXp(state,45);updateHud();toast(`${info.name} đã sẵn sàng!`);return;}
    if(pendingPlace){if(status!=='free')return toast('Ô này không thể đặt vật thể.');const cost=pendingPlace==='plot'?plotCost():pendingPlace==='path'?25:pendingPlace==='sprinkler'?300:35;if(state.money<cost)return toast('Chưa đủ tiền.');state.money-=cost;if(pendingPlace==='plot')state.plots.push({id:Math.max(-1,...state.plots.map(p=>p.id))+1,x,y,unlocked:true,watered:false});else if(pendingPlace==='sprinkler')state.sprinklers.push({id:Date.now(),x,y});else state.decorations.push({id:Date.now(),x,y,kind:pendingPlace,rotation:pendingDecorationRotation});if(pendingPlace!=='path'&&pendingPlace!=='fence')pendingPlace=null;updateHud();toast('Đã đặt thành công.');return;}
    if (selectedObject && status==='free') {
      const object=selectedObject.kind==='plot' ? state.plots.find(p=>p.id===selectedObject!.id) : selectedObject.kind==='structure' ? state.structures.find(s=>s.id===selectedObject!.id) : selectedObject.kind==='waterFacility' ? state.waterFacilities.find(f=>f.id===selectedObject!.id) : selectedObject.kind==='house' ? state.houses.find(h=>h.id===selectedObject!.id) : selectedObject.kind==='modelDecoration' ? state.modelDecorations.find(d=>d.id===selectedObject!.id) : state.decorations.find(d=>d.id===selectedObject!.id);
      if (object) { batchSnapshot();object.x=x; object.y=y;batchCommit(); sync.changed(); toast('Đã di chuyển thành công.'); }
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
    if(cellStatus(state,x,y,{kind:'structure',id:movingStructure})!=='free'){toast('Vị trí này không trống hoặc nằm ngoài khu đất. Chọn ô khác.');return;}
    const building=state.structures.find(s=>s.id===movingStructure && s.unlocked);
    if(building){building.x=x;building.y=y;sync.changed();toast(`Đã di chuyển ${STRUCTURES[building.id].name}.`);} movingStructure=null;updateGuide();return;
  }
  const hit=renderer.hit(e.clientX-r.left,e.clientY-r.top,cam,state);if(!hit)return; if(hit.kind==='townLot'){openTownPlan();return;} if(hit.kind==='zone'){unlockZone(hit.id as ZoneId);return;} if(hit.kind==='obstacle'){const obstacle=state.obstacles.find(o=>o.id===hit.id);if(!obstacle)return;if(!confirm(tr('D\u1ecdn ch\u01b0\u1edbng ng\u1ea1i v\u1eadt \u0111\u1ec3 nh\u1eadn th\u01b0\u1edfng?')))return;const resource=obstacle.kind==='rock'?'stone':'wood';state.resources[resource]+=2;const reward=obstacle.kind==='rock'?40:obstacle.kind==='bush'?25:20;state.money+=reward;state.obstacles=state.obstacles.filter(o=>o.id!==obstacle.id);addXp(state,15);updateHud();toast(`+ $${reward} / +15 XP`);return;} if(hit.kind==='modelDecoration'){const model=state.modelDecorations.find(d=>d.id===hit.id);if(!model)return;if(isUtilityModel(model.kind)){openUtilityPanel();return;}if(model.kind==='market'){openRetail();return;}if(model.kind==='factory'||model.kind==='forge'||model.kind==='restaurant'||model.kind==='fast_food'){openProductionOrCollect('m:'+model.id,model.kind,MODEL_CATALOG[model.kind].name);return;}const panel=el('panel');panel.classList.add('open');panel.innerHTML=`<div class="panelHead"><div><small>MÔ HÌNH TRANG TRÍ</small><h2>${MODEL_CATALOG[model.kind].name}</h2></div><button class="close">×</button></div><p>Mô hình trang trí, không tạo tài nguyên hoặc thu nhập.</p>`;panel.querySelector('.close')?.addEventListener('click',()=>panel.classList.remove('open'));return;} if(hit.kind==='house'){const house=state.houses.find(h=>h.id===hit.id);if(!house)return;const panel=el('panel');panel.classList.add('open');panel.innerHTML=`<div class="panelHead"><div><small>NHÀ Ở</small><h2>${HOUSE_TYPES[house.kind].name}</h2></div><button class="close">×</button></div><p>Nhà trang trí cho thung lũng.</p>`;panel.querySelector('.close')?.addEventListener('click',()=>panel.classList.remove('open'));return;} if(hit.kind==='waterFacility'){const facility=state.waterFacilities.find(f=>f.id===hit.id);if(!facility)return;if(facility.kind==='well'){state.water=state.maxWater;heldWater=true;updateGuide();beep('water');updateHud();toast('Đã lấy đầy nước.');}else toast(`💧 ${state.water} / ${state.maxWater}`);return;} if(hit.kind==='structure'){const id=hit.id as StructureId;if(id==='stand'){openRetail();return;}if(id==='bakery'||id==='dairy'||id==='restaurant'||id==='fast_food'){openProductionOrCollect('s:'+id,id==='bakery'||id==='dairy'?'factory':id,STRUCTURES[id].name);return;}buildingPanel(id);return;} if(hit.kind==='pad'){unlock(hit.id as string);return;} if(hit.kind==='well'){state.water=state.maxWater;heldWater=true;updateGuide();buildingPanel('well');beep('water');updateHud();return;} if(hit.kind==='plot'){const plot=state.plots.find(p=>p.id===Number(hit.id));if(!plot)return;if(!plot.unlocked){toast('Ô đất chưa mở. Vào Xây dựng để mở rộng.');return;}renderer.moveTo(plot.x,plot.y);const status=statusOf(plot,Date.now());if(status==='ready'){if(totalInventory(state)>=state.maxStorage)return toast('Kho đã đầy.');const crop=CROPS[plot.crop!];giveItem(state,plot.crop!,1);state.money+=crop.sell;addXp(state,crop.xp);recordQuest(state,'harvest');recordQuest(state,'revenue',crop.sell);plot.crop=undefined;plot.watered=false;toast(`${crop.icon} Thu hoạch thành công! +${money(crop.sell)}`);beep('harvest');}else if(!plot.crop){if(!selectedCrop)return;if(state.money<CROPS[selectedCrop].seed)return toast('Không đủ tiền mua hạt giống.');state.money-=CROPS[selectedCrop].seed;plot.crop=selectedCrop;plot.plantedAt=Date.now();plot.watered=false;toast(`Đã gieo ${CROPS[selectedCrop].name}.`);}else if(heldWater&&!plot.watered){if(state.water<=0){heldWater=false;updateGuide();return toast('Đã hết nước.');}plot.watered=true;state.water--;heldWater=false;updateGuide();toast('💧 Tưới nước — cây lớn nhanh gấp đôi!');beep('water');}else toast('Cây đang lớn, hãy tưới nước để tăng tốc.'); updateHud();}}
canvas.addEventListener('click',clickGame);
// Batch interactions run in capture phase, before the single-object editor.
type BatchItem=ReturnType<typeof editableItems>[number];
let batch:BatchItem[]=[], batchMove=false, batchTurn=0, batchPointer:{x:number;y:number}|null=null;
let batchBuildAnchor:{x:number;y:number;kind:'plot'|'path'|'fence'}|null=null;
let batchGesture:{start:{x:number;y:number};clientX:number;clientY:number;mode:'select'|'build';moved:boolean}|null=null, batchSkipClick=false;
type BatchSnapshot={plots:GameState['plots'];decorations:GameState['decorations'];structures:GameState['structures'];houses:GameState['houses'];modelDecorations:GameState['modelDecorations'];waterFacilities:GameState['waterFacilities'];money:number;maxWater:number};
const batchHistory:{before:BatchSnapshot;after:BatchSnapshot|null}[]=[];
const batchRedoHistory:ConstructionChange[]=[];
const batchBar=document.createElement('div');batchBar.className='batchBar';batchBar.hidden=true;
batchBar.innerHTML='<span class="batchCount"></span><button data-action="copy">Sao chép</button><button data-action="move">Di chuyển cụm</button><button data-action="rotate">Xoay cụm (R)</button><button data-action="remove">Tháo/Bán</button><button data-action="undo">Hoàn tác</button><button data-action="redo">Làm lại</button><button data-action="clear">Bỏ chọn (Esc)</button><span class="batchInfo"></span>';
document.querySelector('.game')!.append(batchBar);
function captureBatch():BatchSnapshot{return structuredClone({plots:state.plots,decorations:state.decorations,structures:state.structures,houses:state.houses,modelDecorations:state.modelDecorations,waterFacilities:state.waterFacilities,money:state.money,maxWater:state.maxWater});}
function batchSnapshot(){batchRedoHistory.length=0;batchHistory.push({before:captureBatch(),after:null});if(batchHistory.length>10)batchHistory.shift();}
function batchCommit(){const entry=batchHistory[batchHistory.length-1];if(entry)entry.after=captureBatch();}
// Apply this requested one-off arrangement after the matching farm is loaded.
const rusticCheck=setInterval(()=>{
  if(!sync.isReady())return;
  if(localStorage.getItem('rustic-layout-applied-v1')==='1'){clearInterval(rusticCheck);return;}
  const matches=state.modelDecorations.some(v=>v.id==='town:industry_1:0')&&state.waterFacilities.some(v=>v.id==='7ebc1298-d007-413b-8ded-8a33bcf48761');
  if(!matches||state.modelDecorations.some(v=>v.id==='rustic-layout:0')){clearInterval(rusticCheck);return;}
  const draft=prepareRusticLayout(state);
  if(!draft){clearInterval(rusticCheck);toast('Không thể sắp xếp: thiếu công trình hoặc không đủ chỗ trống.');return;}
  const now=Date.now();checkpointUtilities(state,now);
  batchSnapshot();
  state.modelDecorations=draft.modelDecorations;state.structures=draft.structures;state.waterFacilities=draft.waterFacilities;
  checkpointUtilities(state,now);batchCommit();updateHud();localStorage.setItem('rustic-layout-applied-v1','1');clearInterval(rusticCheck);
  toast('Đã chuyển công trình và tạo làng gỗ. Có thể hoàn tác trong chế độ Sắp xếp.');
},1000);
function batchUndo(){const entry=batchHistory[batchHistory.length-1];if(!entry?.after)return toast('Không có thao tác để hoàn tác.');const change={before:entry.before,after:entry.after},now=Date.now(),utilities=utilityLayoutChanged(change.before,change.after),changed=utilities&&checkpointUtilities(state,now);if(!applyConstructionChange(state,change,'undo')){if(changed)sync.changed();return toast('Không thể hoàn tác: dữ liệu, vị trí hoặc số dư đã thay đổi.');}if(utilities)checkpointUtilities(state,now);batchHistory.pop();batchRedoHistory.push(change);batchClear();updateHud();toast('Đã hoàn tác.');}
function batchRedo(){const change=batchRedoHistory[batchRedoHistory.length-1];if(!change)return toast('Không có thao tác để làm lại.');const now=Date.now(),utilities=utilityLayoutChanged(change.before,change.after),changed=utilities&&checkpointUtilities(state,now);if(!applyConstructionChange(state,change,'redo')){if(changed)sync.changed();return toast('Không thể làm lại: dữ liệu, vị trí hoặc số dư đã thay đổi.');}if(utilities)checkpointUtilities(state,now);batchRedoHistory.pop();batchHistory.push(change);batchClear();updateHud();toast('Đã làm lại.');}
function batchRender(){batchBar.hidden=!arranging||(!batch.length&&!batchGesture&&!batchHistory.length&&!batchRedoHistory.length);batchBar.querySelector('.batchCount')!.textContent=`Đã chọn ${batch.length}`;renderer.batchCells=batch.map(p=>({x:p.x,y:p.y,valid:true,selected:true}));if(batchMove&&batchPointer&&batch.length){const positions=groupPositions(batch,batch[0],batchPointer,batchTurn),valid=validateGroup(state,batch,positions,batchTurn);renderer.batchCells=positions.flatMap((p,i)=>footprintCells(p.x,p.y,selectionFootprint(state,p.item.selection),(p.item.rotation||0)+batchTurn).map(cell=>({...cell,valid:valid[i]})));batchBar.querySelector('.batchInfo')!.textContent=valid.every(Boolean)?'Chọn ô để đặt':'Có ô bị chặn';}else batchBar.querySelector('.batchInfo')!.textContent='';}
function batchItemAt(e:MouseEvent){const rect=canvas.getBoundingClientRect(),hit=renderer.hit(e.clientX-rect.left,e.clientY-rect.top,cam,state);return hit?editableItems(state).find(v=>v.selection.kind===hit.kind&&String(v.selection.id)===String(hit.id)):undefined;}
function batchGround(e:MouseEvent){const rect=canvas.getBoundingClientRect(),p=renderer.ground(e.clientX-rect.left,e.clientY-rect.top,cam);return p?{x:Math.round(p.x),y:Math.round(p.y)}:null;}
function batchClear(){batch=[];batchMove=false;batchTurn=0;batchPointer=null;renderer.batchCells=[];batchRender();}
function batchBuild(start:{x:number;y:number},end:{x:number;y:number}){const kind=pendingPlace;if(kind!=='plot'&&kind!=='path'&&kind!=='fence')return;const cells=lineCells(start,end),cost=cells.reduce((sum,_,i)=>sum+(kind==='plot'?plotCost()+i*25:kind==='path'?25:35),0);if(cells.some(p=>cellStatus(state,p.x,p.y,null)!=='free')||state.money<cost){batchRender();toast('Có ô bị chặn hoặc chưa đủ tiền.');return;}batchSnapshot();state.money-=cost;let id=Math.max(Date.now(),...state.decorations.map(d=>d.id))+1,plotId=Math.max(-1,...state.plots.map(p=>p.id))+1;cells.forEach((p,i)=>{if(kind==='plot')state.plots.push({id:plotId++,...p,unlocked:true,watered:false});else{const next=cells[i+1]??cells[i-1],rotation=next&&next.y!==p.y?1:0;state.decorations.push({id:id++,...p,kind,rotation});}});batchCommit();renderer.batchCells=[];batchRender();updateHud();toast(`Đã xây ${cells.length} ô · $${cost}`);}
arrangeControls.querySelectorAll<HTMLButtonElement>('.arrangeToggle,.arrangeCancel').forEach(button=>button.addEventListener('click',()=>{batchClear();if(arranging){const details=el('tip').querySelector('.tipDetails');if(details)details.textContent='Shift + nhấn để chọn tuyến · Shift + kéo để chọn cụm · R xoay · Ctrl + Z hoàn tác.';}}));
function batchPlace(){if(!batchPointer||!batch.length)return;const positions=groupPositions(batch,batch[0],batchPointer,batchTurn),valid=validateGroup(state,batch,positions,batchTurn);if(!valid.every(Boolean))return toast('Không thể đặt: có ô bị chặn hoặc chưa mở khóa.');const all=editableItems(state);if(batch.some(item=>{const current=all.find(v=>selectionKey(v.selection)===selectionKey(item.selection));return !current||current.x!==item.x||current.y!==item.y||current.rotation!==item.rotation;}))return toast('Vật thể đã thay đổi; hãy chọn lại.');batchSnapshot();for(const p of positions){const target=all.find(v=>selectionKey(v.selection)===selectionKey(p.item.selection));if(!target)continue;const sel=target.selection;const object=sel.kind==='plot'?state.plots.find(v=>v.id===sel.id):sel.kind==='decoration'?state.decorations.find(v=>v.id===sel.id):sel.kind==='structure'?state.structures.find(v=>v.id===sel.id):sel.kind==='house'?state.houses.find(v=>v.id===sel.id):sel.kind==='modelDecoration'?state.modelDecorations.find(v=>v.id===sel.id):state.waterFacilities.find(v=>v.id===sel.id);if(object){object.x=p.x;object.y=p.y;if('rotation' in object)object.rotation=((object.rotation||0)+batchTurn)%4;}}batchCommit();batchClear();updateHud();toast('Đã di chuyển cụm.');}
batchBar.onclick=e=>{const action=(e.target as HTMLElement).dataset.action;if(action==='copy'&&batch.length===1){const item=batch[0],selection=item.selection;if(selection.kind==='modelDecoration'){const original=state.modelDecorations.find(v=>v.id===selection.id);if(!original)return;pendingModel=original.kind;pendingHouse=null;}else if(selection.kind==='house'){const original=state.houses.find(v=>v.id===selection.id);if(!original)return;pendingHouse=original.kind;pendingModel=null;}else return toast('Ch\u1ec9 sao ch\u00e9p nh\u00e0 v\u00e0 m\u00f4 h\u00ecnh trang tr\u00ed.');pendingPlace=null;pendingBuilding=null;pendingWater=null;pendingBridge=null;selectedObject=null;batchClear();updateArrange();toast('Ch\u1ecdn v\u1ecb tr\u00ed \u0111\u1ec3 mua b\u1ea3n sao.');}else if(action==='move'&&batch.length){batchMove=true;batchTurn=0;batchPointer={x:batch[0].x,y:batch[0].y};batchRender();}else if(action==='rotate'&&batch.length){batchMove=true;batchPointer??={x:batch[0].x,y:batch[0].y};batchTurn=(batchTurn+1)%4;batchRender();}else if(action==='clear')batchClear();else if(action==='undo')batchUndo();else if(action==='redo')batchRedo();else if(action==='remove'&&batch.length){
  const removable=batch.filter(p=>p.selection.kind!=='plot'||!state.plots.find(plot=>plot.id===p.selection.id)?.crop);
  if(removable.some(p=>{const sel=p.selection,key=sel.kind==='structure'?`s:${sel.id}`:sel.kind==='modelDecoration'?`m:${sel.id}`:'';return !!key&&(state.workshops?.[key]?.jobs?.length||0)>0;}))return toast('Hãy thu hoạch hàng đợi trước khi tháo xưởng.');
  if(removable.some(p=>p.selection.kind==='structure'&&(p.selection.id==='bakery'||p.selection.id==='dairy')&&((state.productionQueues[p.selection.id]||[]).length||villageState(state).artisan.some(q=>ARTISAN_RECIPES[q.recipe as ArtisanRecipe]?.building===p.selection.id))))return toast('H?y thu ho?ch h?ng ??i tr??c khi th?o x??ng.');
  if(!removable.length)return toast('H?y thu ho?ch c?y tr??c khi th?o ? ru?ng.');
  const refund=removable.reduce((sum,p)=>sum+(p.selection.kind==='decoration'?(p.kind==='fence'?35:25):p.selection.kind==='house'?HOUSE_TYPES[p.kind as HouseKind].cost:p.selection.kind==='modelDecoration'?MODEL_CATALOG[p.kind as ModelKind].sellPrice*2:p.selection.kind==='structure'?STRUCTURES[p.selection.id].cost:p.selection.kind==='waterFacility'?WATER_FACILITIES[p.kind as WaterFacilityKind].cost:0)*.5,0);
  if(!confirm(`Th?o ${removable.length} v?t th?, ho?n $${refund}? ? ru?ng ?ang tr?ng ???c gi? l?i; ? ru?ng c? kh?ng c? gi? mua l?u s?n n?n kh?ng ho?n ti?n.`))return;
  const utilitySale=removable.some(p=>p.selection.kind==='modelDecoration'&&!!p.kind&&isUtilityModel(p.kind)),utilityNow=Date.now();if(utilitySale)checkpointUtilities(state,utilityNow);
  batchSnapshot();const keys=new Set(removable.map(p=>selectionKey(p.selection)));
  state.decorations=state.decorations.filter(p=>!keys.has(`decoration:${p.id}`));state.houses=state.houses.filter(p=>!keys.has(`house:${p.id}`));state.modelDecorations=state.modelDecorations.filter(p=>!keys.has(`modelDecoration:${p.id}`));state.plots=state.plots.filter(p=>!keys.has(`plot:${p.id}`));
  state.structures.forEach(p=>{if(keys.has(`structure:${p.id}`))p.unlocked=false;});
  state.waterFacilities=state.waterFacilities.filter(p=>{if(!keys.has(`waterFacility:${p.id}`))return true;state.maxWater-=WATER_FACILITIES[p.kind].capacity;return false;});state.water=Math.min(state.water,state.maxWater);state.money+=refund;if(utilitySale)checkpointUtilities(state,utilityNow);batchCommit();batchClear();updateHud();}};
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!((e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable="true"]'))){e.preventDefault();e.stopImmediatePropagation();if(e.shiftKey)batchRedo();else batchUndo();}else if(arranging&&batch.length&&e.key.toLowerCase()==='r'){e.preventDefault();e.stopImmediatePropagation();batchMove=true;batchPointer??={x:batch[0].x,y:batch[0].y};batchTurn=(batchTurn+1)%4;batchRender();}else if(arranging&&batch.length&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();batchClear();}},true);
canvas.addEventListener('contextmenu',e=>{e.preventDefault();if(batchMove||batchBuildAnchor){batchMove=false;batchBuildAnchor=null;batchRender();}});
canvas.addEventListener('click',e=>{if(!arranging)return;if(batchSkipClick){batchSkipClick=false;e.stopImmediatePropagation();return;}if(batchMove){e.stopImmediatePropagation();batchPointer=batchGround(e);batchPlace();return;}if((pendingPlace==='plot'||pendingPlace==='path'||pendingPlace==='fence')&&(e.shiftKey||batchBuildAnchor)){e.stopImmediatePropagation();const point=batchGround(e);if(!point)return;if(!batchBuildAnchor||batchBuildAnchor.kind!==pendingPlace){batchBuildAnchor={...point,kind:pendingPlace};toast('?? ch?n ?i?m ??u; nh?n ?i?m cu?i.');}else{batchBuild(batchBuildAnchor,point);batchBuildAnchor=null;}return;}if(pendingPlace||pendingBuilding||pendingBridge||pendingHouse||pendingWater||pendingModel)return;const item=batchItemAt(e);if(!item){batchClear();return;}e.stopImmediatePropagation();if(e.shiftKey&&batch.length)batch=selectBetween(editableItems(state),batch[0],item);else if(e.ctrlKey||e.metaKey){const key=selectionKey(item.selection);batch=batch.some(v=>selectionKey(v.selection)===key)?batch.filter(v=>selectionKey(v.selection)!==key):[...batch,item];}else batch=[item];selectedObject=null;renderer.selection=null;batchRender();},true);
canvas.addEventListener('pointerdown',e=>{if(!arranging||e.button!==0||batchMove)return;const isBuild=pendingPlace==='plot'||pendingPlace==='path'||pendingPlace==='fence';if(!e.shiftKey&&!isBuild)return;const point=batchGround(e);if(!point)return;batchGesture={start:point,clientX:e.clientX,clientY:e.clientY,mode:isBuild?'build':'select',moved:false};canvas.setPointerCapture(e.pointerId);e.stopImmediatePropagation();},true);
canvas.addEventListener('pointermove',e=>{if(batchMove){batchPointer=batchGround(e);batchRender();}if(batchBuildAnchor&&!batchGesture){const p=batchGround(e);if(p&&pendingPlace===batchBuildAnchor.kind){const cells=lineCells(batchBuildAnchor,p),cost=cells.reduce((sum,_,i)=>sum+(pendingPlace==='plot'?plotCost()+i*25:pendingPlace==='path'?25:35),0);renderer.batchCells=cells.map(c=>({...c,valid:cellStatus(state,c.x,c.y,null)==='free'}));batchBar.hidden=false;batchBar.querySelector('.batchInfo')!.textContent=`${cells.length} ? ? ${cost}`;}}if(!batchGesture)return;const point=batchGround(e);if(!point)return;batchGesture.moved||=Math.hypot(e.clientX-batchGesture.clientX,e.clientY-batchGesture.clientY)>6;if(batchGesture.moved&&batchGesture.mode==='build'){const cells=lineCells(batchGesture.start,point),cost=cells.reduce((sum,_,i)=>sum+(pendingPlace==='plot'?plotCost()+i*25:pendingPlace==='path'?25:35),0);renderer.batchCells=cells.map(p=>({...p,valid:cellStatus(state,p.x,p.y,null)==='free'}));batchBar.hidden=false;batchBar.querySelector('.batchInfo')!.textContent=`${cells.length} ô · $${cost}`;}e.stopImmediatePropagation();},true);
canvas.addEventListener('pointerup',e=>{if(!batchGesture)return;const gesture=batchGesture;batchGesture=null;const point=batchGround(e);if(!point)return;if(gesture.moved){batchSkipClick=true;if(gesture.mode==='select'){batch=editableItems(state).filter(p=>p.x>=Math.min(gesture.start.x,point.x)&&p.x<=Math.max(gesture.start.x,point.x)&&p.y>=Math.min(gesture.start.y,point.y)&&p.y<=Math.max(gesture.start.y,point.y));batchRender();}else {batchBuild(gesture.start,point);batchBuildAnchor=null;}}e.stopImmediatePropagation();},true);
type FarmSwipe = {pointerId:number; x:number; y:number; firstId:number; action:SwipeAction; active:boolean; visited:Set<number>; combo:number};
let farmSwipe:FarmSwipe|null=null;
function plotAtPointer(x:number,y:number){const rect=canvas.getBoundingClientRect(),hit=renderer.hit(x-rect.left,y-rect.top,cam,state);return hit?.kind==='plot'?state.plots.find(plot=>plot.id===Number(hit.id)):undefined;}
function farmFeedback(x:number,y:number,result:SwipeResult){
  const rect=document.querySelector('.game')!.getBoundingClientRect(),effect=document.createElement('div');
  effect.className='farmFeedback';effect.style.left=`${x-rect.left}px`;effect.style.top=`${y-rect.top}px`;
  effect.dataset.action=result.action;
  const text=document.createElement('span');text.textContent=result.action==='harvest'?`+$${result.money} · +${result.xp} XP`:result.action==='water'?'💧':'🌱';effect.append(text);
  for(let i=0;i<4;i++){const particle=document.createElement('i');particle.style.setProperty('--index',String(i));effect.append(particle);}
  document.querySelector('.game')!.append(effect);setTimeout(()=>effect.remove(),900);
}
function swipePlot(plot:GameState['plots'][number]|undefined,x:number,y:number){
  const swipe=farmSwipe;if(!swipe||!plot||swipe.visited.has(plot.id))return;
  swipe.visited.add(plot.id);const result=applySwipeAction(state,plot,swipe.action,selectedCrop,Date.now());if(!result)return;
  renderer.moveTo(plot.x,plot.y);swipe.combo++;if(state.sound)beep(result.action==='harvest'?'harvest':result.action==='water'?'water':'unlock',swipe.combo-1);
  farmFeedback(x,y,result);if(result.action==='water'&&state.water<=0){heldWater=false;updateGuide();}updateHud();
}
canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||arranging||spaceHeld||movingStructure||redeeming||renderer.cameraMode==='photo')return;
  const plot=plotAtPointer(e.clientX,e.clientY);if(!plot)return;
  const action=actionForPlot(plot,Date.now(),heldWater);if(!action)return;
  farmSwipe={pointerId:e.pointerId,x:e.clientX,y:e.clientY,firstId:plot.id,action,active:false,visited:new Set(),combo:0};
},true);
canvas.addEventListener('pointermove',e=>{
  const swipe=farmSwipe;if(!swipe||swipe.pointerId!==e.pointerId)return;
  if(!swipe.active&&Math.hypot(e.clientX-swipe.x,e.clientY-swipe.y)>4){swipe.active=true;dragging=false;swipePlot(state.plots.find(plot=>plot.id===swipe.firstId),swipe.x,swipe.y);}
  if(!swipe.active)return;
  for(const point of [...(e.getCoalescedEvents?.()||[]),e])swipePlot(plotAtPointer(point.clientX,point.clientY),point.clientX,point.clientY);
  e.stopImmediatePropagation();
},true);
canvas.addEventListener('pointerup',e=>{if(!farmSwipe||farmSwipe.pointerId!==e.pointerId)return;if(farmSwipe.active){dragging=false;suppressClick=true;e.stopImmediatePropagation();}farmSwipe=null;},true);
canvas.addEventListener('pointercancel',()=>{farmSwipe=null;},true);
canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || (e.button!==0&&e.button!==2))return;
  suppressClick=false;canvas.focus({preventScroll:true});
  lastPointer={x:e.clientX,y:e.clientY}; dragStart={x:e.clientX,y:e.clientY}; dragMoved=false; dragCandidate=null;
  if(spaceHeld||e.button===2){orbiting=true;dragging=false;renderer.preview=null;canvas.setPointerCapture(e.pointerId);return;}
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
  if(arranging && dragMoved && dragCandidate && selectedObject){const r=canvas.getBoundingClientRect(),p=renderer.ground(e.clientX-r.left,e.clientY-r.top,cam);if(p){const x=Math.round(p.x),y=Math.round(p.y),status=cellStatus(state,x,y,selectedObject);if(status==='free'){const item=selectedObject.kind==='plot'?state.plots.find(v=>v.id===selectedObject!.id):selectedObject.kind==='structure'?state.structures.find(v=>v.id===selectedObject!.id):selectedObject.kind==='waterFacility'?state.waterFacilities.find(v=>v.id===selectedObject!.id):selectedObject.kind==='house'?state.houses.find(v=>v.id===selectedObject!.id):selectedObject.kind==='modelDecoration'?state.modelDecorations.find(v=>v.id===selectedObject!.id):state.decorations.find(v=>v.id===selectedObject!.id);if(item){batchSnapshot();item.x=x;item.y=y;batchCommit();sync.changed();toast('\u0110\u00e3 di chuy\u1ec3n th\u00e0nh c\u00f4ng.');}}else toast(status==='locked'?'\u00d4 n\u00e0y ch\u01b0a m\u1edf kh\u00f3a.':'Kh\u00f4ng th\u1ec3 \u0111\u1eb7t v\u1eadt th\u1ec3 t\u1ea1i \u0111\u00e2y.');}suppressClick=true;selectedObject=null;updateArrange();}
  renderer.preview=null;dragCandidate=null;dragStart=null;dragMoved=false;
});
canvas.addEventListener('pointercancel',()=>{orbiting=false;dragging=false;dragCandidate=null;dragStart=null;dragMoved=false;renderer.preview=null;selectedObject=null;updateArrange();});
canvas.addEventListener('wheel',e=>{if(e.deltaY===0)return;e.preventDefault();zoomCamera(cam,e.deltaY<0?1.15:1/1.15);},{passive:false});
el('zoomIn').onclick=()=>zoomCamera(cam,1.25);el('zoomOut').onclick=()=>zoomCamera(cam,1/1.25);el('resetView').onclick=()=>cam=createCamera();el('shop').onclick=()=>openPanel('shop');el('build').onclick=()=>openPanel('build');el('decorate').onclick=()=>openPanel('decorate');el('orders').onclick=()=>openOrders('board');el('sound').onclick=()=>{state.sound=!state.sound;updateHud()};el('pan').onclick=()=>{if(cam.zoom>.2){cam=createCamera();}else{cam.zoom=1;}toast('Dùng kéo chuột để xem toàn cảnh.');};el('hire').onclick=workersPanel;el('weather').onclick=weatherPanel;document.querySelector('.topStats div:nth-child(3)')?.addEventListener('click',()=>openStorage());
let automationElapsed=0;let last=performance.now();function loop(t:number){const dt=Math.min(1,(t-last)/1000);last=t; const wallNow=Date.now(); if(!redeeming&&sync.isReady()){automationElapsed+=dt;if(automationElapsed>=Math.max(1,5/state.speedLevel)){automationElapsed=0;let changed=sync.isReady() && settleWorkerWages(state,wallNow);for(const id of ['bakery','dairy'] as const){const q=state.productionQueues[id]||[];while(q.length && q[0]<=wallNow && totalInventory(state)<state.maxStorage){giveItem(state,STRUCTURES[id].output!,1);q.shift();changed=true;}}if(state.level>=6||state.unlockedZones.includes('south_dock')){if(state.boatOrder&&state.boatOrder.expiresAt<=wallNow){state.boatOrder=null;state.nextBoatAt=wallNow+300000;changed=true;}if(!state.boatOrder&&wallNow>=state.nextBoatAt){state.boatOrder=createBoatOrder(state,wallNow);changed=true;}}if(sync.isReady()&&state.level>=5)for(const id of ['bakery','dairy'] as const){if(!state.workers.includes(id))continue;const building=state.structures.find(v=>v.id===id&&v.unlocked);if(!building)continue;const q=state.productionQueues[id] ||= [];if(q.length<5){q.push(Math.max(wallNow,q[q.length-1]||0)+STRUCTURES[id].cycle*1000*Math.pow(.85,building.level-1));changed=true;}}const raining=Math.floor(wallNow/180000)%3===1;for(const p of state.plots){if(p.unlocked&&p.crop&&!p.watered&&(raining||state.sprinklers.some(s=>Math.abs(s.x-p.x)<=1&&Math.abs(s.y-p.y)<=1))){p.watered=true;changed=true;}if(sync.isReady()&&state.level>=5&&state.workers.includes('farm')&&p.unlocked){if(p.crop&&!p.watered&&state.water<=0){state.water=state.maxWater;changed=true;}if(p.crop&&!p.watered&&state.water>0){p.watered=true;state.water--;changed=true;}else if(!p.crop&&state.money>=CROPS[selectedCrop].seed){state.money-=CROPS[selectedCrop].seed;p.crop=selectedCrop;p.plantedAt=wallNow;p.watered=false;changed=true;}}}if(changed)updateHud();}if(sync.isReady()&&state.level>=5&&state.workers.includes('farm')){state.plots.forEach(p=>{if(p.crop&&p.watered===false&&state.water>0&&Math.random()<dt*.03){p.watered=true;state.water--;}});state.plots.forEach(p=>{if(p.crop&&statusOf(p,wallNow)==='ready'&&totalInventory(state)<state.maxStorage){const crop=CROPS[p.crop];giveItem(state,p.crop,1);state.money+=crop.sell;addXp(state,crop.xp);recordQuest(state,'harvest');recordQuest(state,'revenue',crop.sell);p.crop=undefined;p.watered=false;sync.changed();}})} state.structures.filter(s=>s.unlocked&&s.id!=='stand').forEach(s=>{const info=STRUCTURES[s.id];if(s.id==='bakery'||s.id==='dairy')return;s.timer+=dt;if(s.timer>=info.cycle*Math.pow(.85,Math.max(0,s.level-1))){s.timer=0;if(s.id==='hostel'||s.id==='restaurant'||s.id==='fast_food')state.money+=(s.id==='hostel'?120:s.id==='restaurant'?180:90)*Math.max(1,s.level)*(1+Math.min(.5,villageAppeal(state)*.01))*((s.id==='hostel'||s.id==='restaurant')&&Math.floor(wallNow/180000)%3===0?1.25:1);if(info.output&&s.id!=='stand'){giveItem(state,info.output,1);if(sync.isReady()&&state.level>=5&&state.workers.includes('livestock')&&['coop','barn','sheep'].includes(s.id))giveItem(state,info.output,1);}sync.changed();}});}renderer.helperEnabled=authReady&&!redeeming&&sync.isReady();renderer.draw(state,cam,wallNow);requestAnimationFrame(loop)}
setInterval(()=>{if(authReady&&!redeeming)updateHud(false)},5000);
setInterval(()=>{if(authReady&&!redeeming&&sync.isReady()&&settleUtilities(state,Date.now()))updateHud();},15000);
setInterval(()=>{if(authReady&&!redeeming&&sync.isReady()&&settleTownIncome(state,Date.now()))updateHud();},5000);
const tourismSession=createTourismSession(Date.now());
setInterval(()=>{const now=Date.now();if(!authReady||redeeming||!sync.isReady()){tourismSession.lastAt=now;tourismSession.signature='';return;}if(settleTourism(state,tourismSession,now,ACTIVE_GRAPHICS_PRESET))updateHud();},5000);
const villageButton=document.createElement('button');villageButton.textContent='🚂 Nhật ký thôn làng';document.querySelector('footer .actionGroup:last-child')?.append(villageButton);
const journalBadge=document.createElement('i');journalBadge.className='rewardBadge';journalBadge.hidden=true;villageButton.append(' ',journalBadge);
let journalDialog:HTMLDialogElement|undefined;
function openJournal(tab:'daily'|'achievements'='daily'){
  if(!journalDialog){journalDialog=document.createElement('dialog');journalDialog.className='storageDialog';document.body.append(journalDialog);}
  const dialog=journalDialog,q=quests(state);if(!dialog.open)dialog.showModal();
  const tierNames=['Hạng Đồng','Hạng Bạc','Hạng Vàng'];
  dialog.innerHTML=`<div class="panelHead"><div><small>${tr('Nhật ký thôn làng')}</small><h2>${tr(tab==='daily'?'Nhiệm vụ hôm nay':'Thành tựu')}</h2></div><button class="close" aria-label="${tr('Đóng')}">×</button></div><div class="journalTabs"><button data-tab="daily">${tr('Nhiệm vụ hôm nay')}</button><button data-tab="achievements">${tr('Thành tựu')}</button><button data-old>${tr('Hoạt động thôn làng')}</button></div>${tab==='daily'?`<p>${tr('Làm mới mỗi ngày theo UTC.')}</p>${DAILY_QUESTS.map(task=>{const value=Math.min(q.daily[task.metric],task.target),claimed=q.dailyClaimed.includes(task.id);return `<div class="padBlock"><b>${tr(task.name)}</b><p>${value}/${task.target}</p><progress max="${task.target}" value="${value}"></progress><button data-daily="${task.id}" ${claimed||value<task.target?'disabled':''}>${tr(claimed?'Đã nhận':'Nhận thưởng')} · $200 · 60 XP</button></div>`}).join('')}`:ACHIEVEMENTS.map(a=>{const value=achievementValue(state,a.id);return `<div class="padBlock"><b>${tr(a.name)} · ${value}</b>${a.thresholds.map((threshold,i)=>{const claimed=q.achievementClaimed.includes(`${a.id}:${i}`);return `<div>${tr(tierNames[i])}: ${Math.min(value,threshold)}/${threshold} <button data-achievement="${a.id}" data-tier="${i}" ${claimed||value<threshold?'disabled':''}>${tr(claimed?'Đã nhận':'Nhận thưởng')} · $${500*(i+1)}</button></div>`}).join('')}</div>`}).join('')}`;
  dialog.querySelector<HTMLButtonElement>('.close')!.onclick=()=>dialog.close();
  dialog.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(button=>button.onclick=()=>openJournal(button.dataset.tab as 'daily'|'achievements'));
  dialog.querySelector<HTMLButtonElement>('[data-old]')!.onclick=()=>{dialog.close();villagePanel();};
  dialog.querySelectorAll<HTMLButtonElement>('[data-daily]').forEach(button=>button.onclick=()=>{if(claimDaily(state,button.dataset.daily!)){updateHud();openJournal('daily');}});
  dialog.querySelectorAll<HTMLButtonElement>('[data-achievement]').forEach(button=>button.onclick=()=>{if(claimAchievement(state,button.dataset.achievement!,Number(button.dataset.tier))){updateHud();openJournal('achievements');}});
}
function refreshRewardBadges(){
  if(!authReady)return;
  const count=questBadge(state);journalBadge.hidden=count===0;journalBadge.textContent=String(count);
  const board=state.ordersProgress?.board.map(slot=>slot.order).filter((order):order is NonNullable<typeof order>=>!!order)??state.orders;
  const ready=board.filter(order=>Object.entries(order.needs).every(([id,n])=>(state.inventory[id]||0)>=(n||0))).length+(state.ordersProgress?.chests||0)+(state.boatOrder&&state.boatOrder.expiresAt>Date.now()&&Object.entries(state.boatOrder.needs).every(([id,n])=>(state.inventory[id]||0)>=(n||0))?1:0);
  const badge=el('orders').querySelector('i');if(badge){badge.textContent=String(ready);badge.hidden=ready===0;}
}
setInterval(refreshRewardBadges,3000);
const dailyTasks=[{id:'farm',name:'Giao 3 cà rốt',needs:{carrot:3}},{id:'orchard',name:'Giao 2 dâu tây',needs:{strawberry:2}},{id:'dairy',name:'Giao 1 sữa',needs:{milk:1}}] as const;
function villagePanel(){
  const village=villageState(state),visit=trainVisit(Date.now()),panel=el('panel');panel.classList.add('open');
  const appeal=villageAppeal(state);
  panel.innerHTML=`<div class="panelHead"><div><small>LAUTERBRUNNEN</small><h2>Nhật ký thôn làng</h2></div><button class="close">×</button></div><p>Độ hấp dẫn: ${appeal} · ${visit.atStation?'🚂 Tàu đang ở ga':'🚂 Tàu đang trên đường'}</p><div class="padBlock"><b>Đơn hàng tàu</b><p>8 cà rốt · 6 bắp · 3 sữa → $2,000, 250 XP, 5 gỗ và 5 đá</p><button id="trainExport" ${!visit.atStation||village.trainClaimedCycle===visit.cycle?'disabled':''}>Giao hàng lên tàu</button></div><div class="padBlock"><b>Đặc sản thủ công</b><p>Hàng đợi: ${village.artisan.length}/5. Công thức dùng bắp thay cho nguyên liệu bột chưa có trong game.</p>${(Object.entries(ARTISAN_RECIPES) as [ArtisanRecipe,typeof ARTISAN_RECIPES[ArtisanRecipe]][]).map(([id,r])=>`<button class="padBuy" data-recipe="${id}">${r.name} <small>${Object.entries(r.needs).map(([k,n])=>`${k} ×${n}`).join(' · ')} · ${r.seconds}s</small></button>`).join('')}${village.artisan.map((item,i)=>`<button class="padBuy" data-collect="${i}" ${item.readyAt>Date.now()?'disabled':''}>${ARTISAN_RECIPES[item.recipe as ArtisanRecipe]?.name||'Sản phẩm'} · ${item.readyAt>Date.now()?`${Math.ceil((item.readyAt-Date.now())/1000)}s`:'Thu hoạch'}</button>`).join('')}</div><div class="padBlock"><b>Nhiệm vụ mỗi ngày (UTC)</b>${dailyTasks.map(q=>`<button class="padBuy" data-quest="${q.id}" ${village.questsClaimed.includes(q.id)?'disabled':''}>${q.name} <strong>${village.questsClaimed.includes(q.id)?'Đã nhận':'$150 · 50 XP'}</strong></button>`).join('')}</div>`;
  panel.querySelector<HTMLButtonElement>('.close')!.onclick=()=>panel.classList.remove('open');
  const tourismInfo=document.createElement('p');tourismInfo.textContent=`${tr('Khách du lịch đang tham quan')}: ${touristCount(state,ACTIVE_GRAPHICS_PRESET)} · ${tr('Doanh thu du lịch')}: ${money(state.tourism?.revenue||0)}`;panel.querySelector('.panelHead')?.after(tourismInfo);
  panel.querySelector<HTMLButtonElement>('#trainExport')!.onclick=()=>{const current=trainVisit(Date.now()),v=villageState(state);if(!sync.isReady()||!current.atStation||v.trainClaimedCycle===current.cycle)return toast('Tàu chưa ở ga hoặc đã nhận đơn.');if(!takeItems(state,{carrot:8,corn:6,milk:3}))return toast('Kho chưa đủ hàng.');v.trainClaimedCycle=current.cycle;state.money+=2000;recordQuest(state,'trains');recordQuest(state,'orders');recordQuest(state,'revenue',2000);state.resources.wood+=5;state.resources.stone+=5;addXp(state,250);updateHud();villagePanel();};
  panel.querySelectorAll<HTMLButtonElement>('[data-recipe]').forEach(button=>button.onclick=()=>{if(!sync.isReady())return toast('Đang đồng bộ nông trại.');const id=button.dataset.recipe as ArtisanRecipe,r=ARTISAN_RECIPES[id],v=villageState(state);if(!state.structures.some(s=>s.id===r.building&&s.unlocked))return toast('Cần mở xưởng phù hợp trước.');if(v.artisan.length>=5)return toast('Hàng đợi đã đầy.');if(!takeItems(state,r.needs))return toast('Kho chưa đủ nguyên liệu.');v.artisan.push({recipe:id,readyAt:Date.now()+r.seconds*1000});updateHud();villagePanel();});
  panel.querySelectorAll<HTMLButtonElement>('[data-collect]').forEach(button=>button.onclick=()=>{const v=villageState(state),i=Number(button.dataset.collect),item=v.artisan[i];if(!sync.isReady()||!item||item.readyAt>Date.now())return;if(totalInventory(state)>=state.maxStorage)return toast('Kho đã đầy.');giveItem(state,item.recipe);recordQuest(state,'produce');v.artisan.splice(i,1);updateHud();villagePanel();});
  panel.querySelectorAll<HTMLButtonElement>('[data-quest]').forEach(button=>button.onclick=()=>{const quest=dailyTasks.find(q=>q.id===button.dataset.quest),v=villageState(state);if(!sync.isReady()||!quest||v.questsClaimed.includes(quest.id))return;if(!takeItems(state,quest.needs))return toast('Kho chưa đủ hàng.');v.questsClaimed.push(quest.id);state.money+=150;addXp(state,50);updateHud();villagePanel();});
}
villageButton.onclick=()=>openJournal();
let eventsLoaded=false;
const dashboard=document.createElement('nav');dashboard.className='alpineDashboard';dashboard.style.pointerEvents='none';dashboard.setAttribute('aria-label',tr('Bảng điều khiển'));
const dashboardActions:[string,()=>void][]=[
  ['Nhiệm vụ',()=>openJournal('daily')],['Thành tựu',()=>openJournal('achievements')],
  ['Sự kiện',()=>{const panel=el('panel');panel.classList.add('open');panel.innerHTML=`<div class="panelHead"><h2>${tr('Sự kiện')}</h2><button class="close" aria-label="${tr('Đóng')}">×</button></div>${eventsLoaded?`<div class="padBlock">${tr('Nhân đôi XP')}: ${tr(activeEvents.doubleXp?'Đang bật':'Đang tắt')}</div><div class="padBlock">${tr('Giảm 25% giá nâng cấp')}: ${tr(activeEvents.upgradeDiscount?'Đang bật':'Đang tắt')}</div>`:`<p>${tr('Chưa tải được trạng thái sự kiện.')}</p>`}`;panel.querySelector('.close')?.addEventListener('click',()=>panel.classList.remove('open'));}],
  ['Thời tiết',weatherPanel],['Nhật ký thôn làng',villagePanel],['Cài đặt đồ họa',weatherPanel],
];
for(const [label,handler] of dashboardActions){const button=document.createElement('button');button.type='button';button.disabled=true;button.textContent=tr(label);button.onclick=handler;dashboard.append(button);}
document.querySelector('.game')!.append(dashboard);
const trafficShortcut=document.createElement('button');trafficShortcut.type='button';trafficShortcut.textContent=tr('Giao thông');trafficShortcut.onclick=weatherPanel;document.querySelector('footer .actionGroup:last-child')?.append(trafficShortcut);
function openTourismDashboard(){
  const panel=el('panel'),data=tourismDashboard(state);panel.classList.add('open');
  panel.innerHTML=`<div class="panelHead"><div><small>LAUTERBRUNNEN</small><h2>${tr('Du lịch')}</h2></div><button class="close" aria-label="${tr('Đóng')}">×</button></div><p class="tourismNote">${tr('Điểm tham khảo, chưa dùng để tính doanh thu.')}</p><div class="tourismGrid"><div><small>${tr('Điểm hấp dẫn tham khảo')}</small><strong>${data.score}/100</strong></div><div><small>${tr('Điểm hiện tại của trò chơi')}</small><strong>${data.legacyScore}</strong></div><div><small>${tr('Khách mô phỏng')}</small><strong>${data.simulatedTourists}</strong></div><div><small>${tr('Lượt đã ghi nhận')}</small><strong>${data.recordedVisits}</strong></div></div><div class="padBlock"><b>${tr('Thành phần điểm tham khảo')}</b>${([['Thiên nhiên',data.breakdown.nature],['Trang trí',data.breakdown.decorations],['Ẩm thực',data.breakdown.food],['Lưu trú',data.breakdown.lodging],['Giao thông',data.breakdown.transport],['Phát triển',data.breakdown.development]] as [string,number][]).map(([name,value])=>`<p>${tr(name)}: ${value.toFixed(1)}</p>`).join('')}</div><div class="padBlock"><b>${tr('Công trình đang hoạt động')}</b><p>${tr('Hostel')}: ${data.hotelCount} · ${tr('Nhà hàng và quầy ăn')}: ${data.restaurantCount}</p><p>${tr('Mô hình trang trí không được tính là khách sạn chức năng.')}</p></div><div class="padBlock"><b>${tr('Doanh thu lượt khách đã ghi nhận')}</b><p>${money(data.recordedVisitRevenue)}</p><p>${tr('Không bao gồm thu nhập công trình và các nguồn khác.')}</p></div><div class="padBlock"><b>${tr('Thông tin chưa có')}</b><p>${tr('Công suất, sự hài lòng, giá vé và chi phí vận hành chưa được áp dụng.')}</p></div><button class="padBuy" id="tourismVillage">${tr('Nhật ký thôn làng')}</button>`;
  panel.querySelector<HTMLButtonElement>('.close')!.onclick=()=>panel.classList.remove('open');panel.querySelector<HTMLButtonElement>('#tourismVillage')!.onclick=villagePanel;
}
const tourismShortcut=document.createElement('button');tourismShortcut.type='button';tourismShortcut.textContent=tr('Du lịch');tourismShortcut.onclick=openTourismDashboard;document.querySelector('footer .actionGroup:last-child')?.append(tourismShortcut);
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
    dashboard.style.pointerEvents = '';
    dashboard.querySelectorAll<HTMLButtonElement>('button').forEach(button=>{button.disabled=false;});
    await sync.start();
    if(sync.isReady()&&state.countrysideLayoutVersion!==1){
      const moves=planTownArrangement(state);
      if(!moves.length||applyTownMoves(state,moves)){
        state.countrysideLayoutVersion=1;
        if(moves.length){townUndo=moves;undoArrange.disabled=false;updateHud(false);toast(`Đã sắp xếp ${moves.length} công trình theo hai bờ sông.`);}
        sync.changed();
      }
    }
    if (supabase && current) {
      const { data, error } = await supabase.auth.getUser();
      if (!error) showAccount(data.user);
    }
  } catch {
    toast('Không thể khôi phục phiên đăng nhập. Dữ liệu trên máy vẫn được giữ.');
  }
}
async function refreshEvents(){if(!supabase)return;const {data,error}=await supabase.rpc('farm_get_events');if(!error&&data?.[0]){activeEvents.doubleXp=!!data[0].double_xp;activeEvents.upgradeDiscount=!!data[0].upgrade_discount;eventsLoaded=true;}}
setInterval(()=>void refreshEvents(),60000);void refreshEvents();
updateHud(false);updateGuide();openPanel('shop');startTranslations();void startGame();requestAnimationFrame(loop);

const namesButton=document.createElement('button');namesButton.textContent='Hi\u1ec7n t\u00ean';namesButton.onclick=()=>{const show=document.body.dataset.showNames!=='true';document.body.dataset.showNames=String(show);namesButton.textContent=show?'\u1ea8n t\u00ean':'Hi\u1ec7n t\u00ean';window.dispatchEvent(new Event('farm-labels'));};document.querySelector('footer .actionGroup:last-child')?.appendChild(namesButton);
