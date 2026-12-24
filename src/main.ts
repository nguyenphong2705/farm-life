import './styles.css';
import { Renderer, type Camera } from './renderer';
import { CROPS, STRUCTURES, PAD_COSTS, addXp, giveItem, loadGame, newGame, saveGame, statusOf, takeItems, totalInventory, type CropId, type GameState, type StructureId } from './state';
import { beep } from './audio';
import { useFarmSync } from './hooks/useFarmSync';
import { googleAuth, initializeAuth, getOrCreateSession, isCloud, supabase } from './supabaseClient';
import type { User } from '@supabase/supabase-js';
import { openAdmin } from './components/admin';
import { createLanguageSwitcher, startTranslations } from './i18n';
import { cellStatus, type Selection } from './placement';

const app=document.querySelector('#app')!; app.innerHTML=`<main class="shell"><header><div class="brand"><div class="logo">☀️</div><div><h1>Sunnybrook <span>Farm</span></h1><p>TYCOON VALLEY · VÙNG ĐẤT MÙA HÈ</p></div></div><div class="topStats"><div><small>TIỀN MẶT</small><b id="money">$180</b></div><div><small>CẤP ĐỘ</small><b id="level">LV. 1</b><em id="xp">0 / 100 XP</em></div><div><small>KHO HÀNG</small><b id="storage">0 / 30</b></div><button id="sound" class="iconBtn">🔊</button></div></header><section class="game"><canvas id="gameCanvas"></canvas><div class="toast" id="toast"></div><div class="tip" id="tip"><strong>🌱 Chào mừng, nông dân!</strong><br>Nhấn vào giếng nước rồi nhấn vào ô đất để trồng trọt.</div><div class="zoom"><button id="zoomIn">＋</button><button id="zoomOut">−</button><button id="resetView">⌖</button></div></section><footer><div class="actionGroup"><button class="primary" id="shop">🛍 Cửa hàng</button><button id="build">🔨 Xây dựng</button><button id="orders">📋 Đơn hàng <i>3</i></button></div><div class="actionGroup"><button id="hire">👩‍🌾 Thuê nông dân</button><button id="pan">⛶ Toàn cảnh</button></div></footer><aside class="panel" id="panel"></aside></main>`;
const header=document.querySelector('header')!; new ResizeObserver(()=>document.querySelector<HTMLElement>('.shell')!.style.setProperty('--header-height', `${header.getBoundingClientRect().height}px`)).observe(header);
const state=loadGame(), canvas=document.querySelector('#gameCanvas') as HTMLCanvasElement, renderer=new Renderer(canvas); let cam:Camera={x:0,y:0,zoom:1}; let panelMode='shop'; let selectedCrop:CropId='carrot'; let heldWater=false; let dragging=false,lastPointer={x:0,y:0};
const sync = useFarmSync(state, () => { updateHud(false); });
const authButton = document.createElement('button');
authButton.className = 'authButton';
authButton.textContent = 'Đăng nhập Google';
authButton.disabled = true;
document.querySelector('.topStats')!.append(authButton);
document.querySelector('.topStats')!.append(createLanguageSwitcher());
const accountDialog = document.createElement('dialog');
accountDialog.className = 'accountDialog';
accountDialog.setAttribute('aria-labelledby', 'accountTitle');
accountDialog.innerHTML = `<div class="accountHeader"><span class="accountIcon" aria-hidden="true">🌱</span><button class="accountClose" aria-label="Đóng">×</button></div><p class="accountEyebrow">SUNNYBROOK FARM</p><h2 id="accountTitle">Kết nối nông trại</h2><p class="accountDescription"></p><div class="accountInfo" hidden><span class="accountStatus">● Đã đăng nhập</span><strong class="accountName"></strong><span class="accountEmail"></span><div class="gameId"><span><small>ID GAME</small><code></code></span><button class="copyGameId">Sao chép</button></div></div><form class="promoForm" hidden><label for="promoCode">Mã khuyến mãi</label><div><input id="promoCode" maxlength="32" placeholder="Nhập mã của bạn" required><button>Nhận quà</button></div><small class="promoMessage" role="status"></small></form><div class="accountChoices"><button class="accountPrimary" data-auth="link"><strong>Liên kết với Google</strong><small>Giữ nông trại khách hiện tại</small></button><button class="accountSecondary" data-auth="signin"><strong>Đăng nhập tài khoản đã có</strong><small>Mở nông trại đã liên kết với Google</small></button></div><p class="accountError" role="alert" hidden></p><button class="accountDone" hidden>Hoàn tất</button><button class="openAdmin">Quản trị</button>`;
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
function openPanel(mode:string){panelMode=mode;const p=el('panel');p.classList.add('open'); if(mode==='shop'){p.innerHTML=`<div class="panelHead"><div><small>THỊ TRẤN SUNNYBROOK</small><h2>Cửa hàng hạt giống</h2></div><button class="close">×</button></div><div class="seedGrid">${(Object.entries(CROPS) as [CropId,typeof CROPS[CropId]][]).map(([id,c])=>`<button class="seed ${selectedCrop===id?'selected':''}" data-crop="${id}" ${c.unlock>state.level?'disabled':''}><span>${c.icon}</span><b>${c.name}</b><small>⏱ ${c.grow}s · bán ${money(c.sell)}</small><strong>🌰 ${c.seed}</strong>${c.unlock>state.level?`<em>🔒 Cấp ${c.unlock}</em>`:''}</button>`).join('')}</div><div class="hint">Mẹo: Tưới nước giúp cây lớn nhanh gấp đôi.</div>`;} else if(mode==='build'){p.innerHTML=`<div class="panelHead"><div><small>XƯỞNG & CÔNG TRÌNH</small><h2>Phát triển trang trại</h2></div><button class="close">×</button></div><div class="buildList">${(Object.entries(STRUCTURES) as [StructureId,typeof STRUCTURES[StructureId]][]).map(([id,s])=>`<button class="buildCard" data-build="${id}" ${s.unlock>state.level||state.structures.find(x=>x.id===id)?.unlocked?'disabled':''}><span>${s.icon}</span><div><b>${s.name}</b><small>${s.output?`Tạo ${({egg:'Trứng',milk:'Sữa',wool:'Len',cake:'Bánh',cheese:'Phô mai'} as Record<string,string>)[s.output] || s.output} mỗi ${s.cycle}s`:'Tự động bán nông sản'}</small></div><strong>${money(s.cost)}</strong></button>`).join('')}</div><div class="padBlock"><b>⚡ Bệ mở rộng</b>${Object.entries(PAD_COSTS).map(([id,cost])=>`<button class="padBuy" data-pad="${id}" ${state.unlockedPads.includes(id)?'disabled':''}>${({east:'MỞ RỘNG',north:'KHU MỚI',barnyard:'CHĂN NUÔI',market:'CHỢ'} as Record<string,string>)[id] || id} <strong>${state.unlockedPads.includes(id)?'ĐÃ MỞ':money(cost)}</strong></button>`).join('')}</div>`;} else {p.innerHTML=`<div class="panelHead"><div><small>HỘI ĐỒNG THƯƠNG NHÂN</small><h2>Đơn hàng hôm nay</h2></div><button class="close">×</button></div><div class="orders">${state.orders.map(o=>`<div class="order"><div class="orderTitle"><b>${o.title}</b><strong>${money(o.reward)}</strong></div><div class="need">${Object.entries(o.needs).map(([k,n])=>`<span>${CROPS[k as CropId]?.icon||({egg:'🥚',milk:'🥛',wool:'🧶',cake:'🧁',cheese:'🧀'} as Record<string,string>)[k]} ×${n}</span>`).join('')}</div><button class="claim" data-order="${o.id}">Giao hàng +${o.xp} XP</button></div>`).join('')}</div>`;} attachPanelEvents();}
function attachPanelEvents(){el('panel').querySelector('.close')?.addEventListener('click',()=>el('panel').classList.remove('open'));el('panel').querySelectorAll('[data-crop]').forEach(b=>b.addEventListener('click',()=>{selectedCrop=(b as HTMLElement).dataset.crop as CropId;heldWater=false;movingStructure=null;updateGuide();el('panel').classList.remove('open')}));el('panel').querySelectorAll('[data-build]').forEach(b=>b.addEventListener('click',()=>build((b as HTMLElement).dataset.build as StructureId)));el('panel').querySelectorAll('[data-pad]').forEach(b=>b.addEventListener('click',()=>unlock((b as HTMLElement).dataset.pad!)));el('panel').querySelectorAll('[data-order]').forEach(b=>b.addEventListener('click',()=>claim(Number((b as HTMLElement).dataset.order))));}
function build(id:StructureId){const s=STRUCTURES[id];if(state.money<s.cost)return toast('Chưa đủ tiền để xây công trình này.');const target=state.structures.find(x=>x.id===id)!;state.money-=s.cost;target.unlocked=true;addXp(state,45);beep('unlock');toast(`${s.icon} ${s.name} đã sẵn sàng!`);openPanel('build');updateHud();}
function unlock(id:string){const cost=PAD_COSTS[id];if(state.money<cost)return toast('Bệ này cần thêm vốn đầu tư.');state.money-=cost;state.unlockedPads.push(id);state.plots.filter(p=>!p.unlocked).slice(0,id==='east'?2:4).forEach(p=>p.unlocked=true);beep('unlock');toast('✨ Khu đất mới đã được mở khóa!');openPanel('build');updateHud();}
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
arrangeControls.innerHTML = `<button type="button" class="arrangeToggle" aria-pressed="false">↔ Sắp xếp</button><div class="arrangeHelp" hidden><strong>Sắp xếp nông trại</strong><p class="arrangeStep"></p><div class="legend"><span><i class="free"></i>Trống · đặt được</span><span><i class="locked"></i>Chưa mở khóa</span><span><i class="occupied"></i>Đã chiếm · không đặt được</span></div><button type="button" class="arrangeCancel">Đóng sắp xếp</button></div>`;
document.querySelector('.game')!.append(arrangeControls);
function updateArrange() {
  renderer.arranging=arranging; renderer.selection=selectedObject;
  const toggle=arrangeControls.querySelector<HTMLButtonElement>('.arrangeToggle')!;
  toggle.setAttribute('aria-pressed',String(arranging));
  arrangeControls.querySelector<HTMLElement>('.arrangeHelp')!.hidden=!arranging;
  arrangeControls.querySelector<HTMLElement>('.arrangeStep')!.textContent=selectedObject ? 'Kéo đến ô xanh rồi thả, hoặc nhấn ô xanh để đặt.' : 'Giữ và kéo chuồng, công trình hoặc ô ruộng đã mở đến ô xanh.';
}
arrangeControls.querySelector<HTMLButtonElement>('.arrangeToggle')!.onclick=()=>{arranging=!arranging;selectedObject=null;movingStructure=null;heldWater=false;updateArrange();updateGuide();};
arrangeControls.querySelector<HTMLButtonElement>('.arrangeCancel')!.onclick=()=>{arranging=false;selectedObject=null;updateArrange();};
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
window.addEventListener('keydown', e => { if (e.key === 'Escape' && arranging) { arranging=false; selectedObject=null; updateArrange(); } else if (e.key === 'Escape' && movingStructure) cancelMove(); });
function clickGame(e:MouseEvent){if(suppressClick){suppressClick=false;return;} const r=canvas.getBoundingClientRect();
  if (arranging) {
    const hit=renderer.hit(e.clientX-r.left,e.clientY-r.top,cam,state);
    const point=renderer.ground(e.clientX-r.left,e.clientY-r.top,cam);
    if (!point) return;
    const x=Math.round(point.x), y=Math.round(point.y);
    const status=cellStatus(state,x,y,selectedObject);
    if (selectedObject && status==='free') {
      const object=selectedObject.kind==='plot' ? state.plots.find(p=>p.id===selectedObject!.id) : state.structures.find(s=>s.id===selectedObject!.id);
      if (object) { object.x=x; object.y=y; sync.changed(); toast('Đã di chuyển thành công.'); }
      selectedObject=null; updateArrange(); return;
    }
    if (hit?.kind==='plot') {
      const plot=state.plots.find(p=>p.id===Number(hit.id));
      if (!plot?.unlocked) { toast('Ô ruộng này chưa mở khóa.'); return; }
      selectedObject={kind:'plot',id:plot.id}; updateArrange(); return;
    }
    if (hit?.kind==='structure') { selectedObject={kind:'structure',id:hit.id as StructureId}; updateArrange(); return; }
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
  const hit=renderer.hit(e.clientX-r.left,e.clientY-r.top,cam,state);if(!hit)return; if(hit.kind==='structure'){return;} if(hit.kind==='pad'){unlock(hit.id as string);return;} if(hit.kind==='well'){state.water=state.maxWater;heldWater=true;updateGuide();toast('💧 Đã lấy đầy nước — chọn một ô cây để tưới.');beep('water');updateHud();return;} if(hit.kind==='plot'){const plot=state.plots[Number(hit.id)];if(!plot.unlocked){toast('Ô đất chưa mở. Vào Xây dựng để mở rộng.');return;}renderer.moveTo(plot.x,plot.y);const status=statusOf(plot,Date.now());if(status==='ready'){const crop=CROPS[plot.crop!];giveItem(state,plot.crop!,1);state.money+=crop.sell;addXp(state,crop.xp);plot.crop=undefined;plot.watered=false;toast(`${crop.icon} Thu hoạch thành công! +${money(crop.sell)}`);beep('harvest');}else if(!plot.crop){if(!selectedCrop)return;if(state.money<CROPS[selectedCrop].seed)return toast('Không đủ tiền mua hạt giống.');state.money-=CROPS[selectedCrop].seed;plot.crop=selectedCrop;plot.plantedAt=Date.now();plot.watered=false;toast(`Đã gieo ${CROPS[selectedCrop].name}.`);}else if(heldWater&&!plot.watered){plot.watered=true;state.water--;heldWater=false;updateGuide();toast('💧 Tưới nước — cây lớn nhanh gấp đôi!');beep('water');}else toast('Cây đang lớn, hãy tưới nước để tăng tốc.'); updateHud();}}
canvas.addEventListener('click',clickGame);
canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0)return;
  lastPointer={x:e.clientX,y:e.clientY}; dragStart={x:e.clientX,y:e.clientY}; dragMoved=false; dragCandidate=null;
  if(arranging){const r=canvas.getBoundingClientRect(),hit=renderer.hit(e.clientX-r.left,e.clientY-r.top,cam,state);
    if(hit?.kind==='plot'){const plot=state.plots.find(p=>p.id===Number(hit.id));if(plot?.unlocked)dragCandidate={kind:'plot',id:plot.id};}
    if(hit?.kind==='structure')dragCandidate={kind:'structure',id:hit.id as StructureId};
  } else dragging=true;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(arranging && dragCandidate && dragStart){
    if(Math.hypot(e.clientX-dragStart.x,e.clientY-dragStart.y)>6){dragMoved=true;selectedObject=dragCandidate;updateArrange();const r=canvas.getBoundingClientRect(),p=renderer.ground(e.clientX-r.left,e.clientY-r.top,cam);renderer.preview=p?{x:Math.round(p.x),y:Math.round(p.y)}:null;}
  } else if(dragging){cam.x+=e.clientX-lastPointer.x;cam.y+=e.clientY-lastPointer.y;lastPointer={x:e.clientX,y:e.clientY};}
});
canvas.addEventListener('pointerup',e=>{
  dragging=false;
  if(arranging && dragMoved && dragCandidate && selectedObject){const r=canvas.getBoundingClientRect(),p=renderer.ground(e.clientX-r.left,e.clientY-r.top,cam);if(p){const x=Math.round(p.x),y=Math.round(p.y),status=cellStatus(state,x,y,selectedObject);if(status==='free'){const item=selectedObject.kind==='plot'?state.plots.find(v=>v.id===selectedObject!.id):state.structures.find(v=>v.id===selectedObject!.id);if(item){item.x=x;item.y=y;sync.changed();toast('\u0110\u00e3 di chuy\u1ec3n th\u00e0nh c\u00f4ng.');}}else toast(status==='locked'?'\u00d4 n\u00e0y ch\u01b0a m\u1edf kh\u00f3a.':'Kh\u00f4ng th\u1ec3 \u0111\u1eb7t v\u1eadt th\u1ec3 t\u1ea1i \u0111\u00e2y.');}suppressClick=true;selectedObject=null;updateArrange();}
  renderer.preview=null;dragCandidate=null;dragStart=null;dragMoved=false;
});
canvas.addEventListener('pointercancel',()=>{dragging=false;dragCandidate=null;dragStart=null;dragMoved=false;renderer.preview=null;selectedObject=null;updateArrange();});
el('zoomIn').onclick=()=>cam.zoom=Math.min(1.5,cam.zoom+.1);el('zoomOut').onclick=()=>cam.zoom=Math.max(.7,cam.zoom-.1);el('resetView').onclick=()=>cam={x:0,y:0,zoom:1};el('shop').onclick=()=>openPanel('shop');el('build').onclick=()=>openPanel('build');el('orders').onclick=()=>openPanel('orders');el('sound').onclick=()=>{state.sound=!state.sound;updateHud()};el('pan').onclick=()=>{cam.zoom=cam.zoom<1.2?1.35:1;toast('Dùng kéo chuột để xem toàn cảnh.');};el('hire').onclick=()=>{if(state.hired)return toast('Nông dân đang làm việc hết mình!');if(state.money<480)return toast('Thuê nông dân cần $480.');state.money-=480;state.hired=true;toast('👩‍🌾 Nông dân AI đã gia nhập đội!');updateHud();};
let last=performance.now();function loop(t:number){const dt=Math.min(1,(t-last)/1000);last=t; const wallNow=Date.now(); if(!redeeming){if(state.hired){state.plots.forEach(p=>{if(p.crop&&p.watered===false&&state.water>0&&Math.random()<dt*.03){p.watered=true;state.water--;}});state.plots.forEach(p=>{if(p.crop&&statusOf(p,wallNow)==='ready'){const crop=CROPS[p.crop];giveItem(state,p.crop,1);state.money+=crop.sell;addXp(state,crop.xp);p.crop=undefined;p.watered=false;}})} state.structures.filter(s=>s.unlocked).forEach(s=>{const info=STRUCTURES[s.id];s.timer+=dt;if(s.timer>=info.cycle){s.timer=0;if(info.output&&s.id!=='stand')giveItem(state,info.output,1);if(s.id==='stand'){const keys=Object.keys(state.inventory);keys.forEach(k=>{if(state.inventory[k]>0){state.inventory[k]--;state.money+=(CROPS[k as CropId]?.sell||36)*.8;}})}}});}renderer.draw(state,cam,wallNow);requestAnimationFrame(loop)}
setInterval(()=>{if(authReady&&!redeeming)updateHud()},5000);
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
updateHud(false);updateGuide();openPanel('shop');startTranslations();void startGame();requestAnimationFrame(loop);
