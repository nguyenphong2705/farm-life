import { supabase } from '../supabaseClient';

import { createLanguageSwitcher } from '../i18n';

type Code = { code: string; reward: number; max_uses: number; uses: number; enabled: boolean; expires_at: string | null };
type Player = { player_id: string; email: string | null; display_name: string; level: number | null; money: number | null };
function cell(row: HTMLTableRowElement, value: unknown) { const td = row.insertCell(); td.textContent = String(value ?? '—'); }
export async function openAdmin(onLogin: (email: string, password: string) => Promise<void>, client = supabase, onClose?: () => void) {
  const supabase = client;
  if (!supabase) throw new Error('Cần cấu hình Supabase Cloud.');
  const dialog = document.createElement('dialog');
  dialog.className = 'accountDialog adminDialog';
  dialog.setAttribute('aria-labelledby', 'adminTitle');
  dialog.innerHTML = `<div class="accountHeader"><span class="accountIcon">🌾</span><button class="accountClose" aria-label="Đóng">×</button></div><p class="accountEyebrow">THUNG LŨNG LAUTERBRUNNEN</p><h2 id="adminTitle">Quản trị nông trại</h2><p class="adminMessage" role="status"></p><div class="adminBody"></div>`;
  document.body.append(dialog);
  dialog.querySelector('.accountHeader')!.insertBefore(createLanguageSwitcher(), dialog.querySelector('.accountClose'));
  dialog.addEventListener('close', () => { dialog.remove(); onClose?.(); });
  dialog.querySelector<HTMLButtonElement>('.accountClose')!.onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  const body = dialog.querySelector<HTMLElement>('.adminBody')!;
  const message = dialog.querySelector<HTMLElement>('.adminMessage')!;
  dialog.showModal();
  message.textContent = 'Đang kiểm tra quyền truy cập…';
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) { message.textContent = 'Không thể kiểm tra phiên đăng nhập. Vui lòng tải lại trang.'; return; }
  const check = sessionData.session ? await supabase.rpc('farm_is_admin') : { data: false, error: null };
  if (!dialog.isConnected) return;
  if (check.error) { message.textContent = 'Không kiểm tra được quyền quản trị. Hãy kiểm tra migration, kết nối và cấu hình Supabase trên Vercel.'; return; }
  if (!check.data) {
    message.textContent = sessionData.session
      ? 'Tài khoản đã đăng nhập nhưng chưa được cấp quyền quản trị. Hãy cấp quyền trong Supabase hoặc đăng nhập tài khoản khác.'
      : 'Đăng nhập bằng email và mật khẩu đã tạo trong Supabase Authentication.';
    body.innerHTML = `<form class="adminLogin"><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Mật khẩu<input name="password" type="password" autocomplete="current-password" required></label><button class="accountPrimary">Đăng nhập quản trị</button></form>`;
    body.querySelector<HTMLFormElement>('form')!.onsubmit = async e => {
      e.preventDefault();
      const form = e.currentTarget as HTMLFormElement;
      const fields = new FormData(form);
      const button = form.querySelector('button')!;
      button.disabled = true;
      try { await onLogin(String(fields.get('email')).trim(), String(fields.get('password'))); }
      catch (error) {
        const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
        if (code === 'invalid_credentials') message.textContent = 'Email hoặc mật khẩu không đúng. Tài khoản cần được tạo trong Supabase Authentication.';
        else if (code === 'email_not_confirmed') message.textContent = 'Email chưa được xác nhận trong Supabase Authentication.';
        else if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit') message.textContent = 'Đã thử quá nhiều lần. Vui lòng đợi rồi thử lại.';
        else message.textContent = 'Không thể đăng nhập. Kiểm tra kết nối và cấu hình Supabase, rồi thử lại.';
        button.disabled = false;
      }
    };
    return;
  }
  message.textContent = 'Quản lý mã khuyến mãi và xem thông tin người chơi.';
  body.innerHTML = `<nav class="adminTabs"><button data-tab="codes" class="active">Mã khuyến mãi</button><button data-tab="players">Người chơi</button><button data-tab="events">Sự kiện</button></nav><section class="adminContent"></section>`;
  const content = body.querySelector<HTMLElement>('.adminContent')!;
  async function render(tab: string) {
    body.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    content.textContent = 'Đang tải…';
    if (tab === 'events') {
      const {data,error}=await supabase!.rpc('farm_get_events');if(error){content.textContent='Không thể tải sự kiện. Hãy cài migration sự kiện.';return;}
      content.innerHTML='<form class="codeForm"><label><input type="checkbox" name="xp"> Nhân đôi XP</label><label><input type="checkbox" name="discount"> Giảm 25% giá nâng cấp</label><button class="accountPrimary">Lưu sự kiện</button></form>';
      const form=content.querySelector<HTMLFormElement>('form')!;form.querySelector<HTMLInputElement>('[name=xp]')!.checked=!!data?.[0]?.double_xp;form.querySelector<HTMLInputElement>('[name=discount]')!.checked=!!data?.[0]?.upgrade_discount;
      form.onsubmit=async e=>{e.preventDefault();const result=await supabase!.rpc('farm_admin_set_events',{p_double_xp:form.querySelector<HTMLInputElement>('[name=xp]')!.checked,p_upgrade_discount:form.querySelector<HTMLInputElement>('[name=discount]')!.checked});message.textContent=result.error?'Không thể cập nhật sự kiện.':'Đã cập nhật sự kiện.';};
    } else if (tab === 'players') {
      const { data, error } = await supabase!.rpc('farm_admin_players');
      if (error) { content.textContent = 'Không thể tải danh sách người chơi.'; return; }
      content.innerHTML = `<div class="adminTableWrap"><table><thead><tr><th>Tên</th><th>Email</th><th>ID game</th><th>Cấp</th><th>Tiền</th></tr></thead><tbody></tbody></table></div>`;
      const tbody = content.querySelector('tbody')!;
      (data as Player[]).forEach(p => { const row = tbody.insertRow(); cell(row,p.display_name || '—'); cell(row,p.email); cell(row,p.player_id); cell(row,p.level); cell(row,p.money); });
    } else {
      const { data, error } = await supabase!.rpc('farm_admin_codes');
      if (error) { content.textContent = 'Không thể tải mã khuyến mãi.'; return; }
      content.innerHTML = `<form class="codeForm"><label>Mã<input name="code" maxlength="32" pattern="[A-Za-z0-9_-]{3,32}" required></label><label>Tiền thưởng<input name="reward" type="number" min="1" max="1000000" required></label><label>Số lượt<input name="limit" type="number" min="1" max="1000000" required></label><button class="accountPrimary">Tạo mã</button></form><div class="adminTableWrap"><table><thead><tr><th>Mã</th><th>Thưởng</th><th>Đã dùng</th><th>Trạng thái</th></tr></thead><tbody></tbody></table></div>`;
      content.querySelector<HTMLFormElement>('form')!.onsubmit = async e => { e.preventDefault(); const f = new FormData(e.currentTarget as HTMLFormElement); const result = await supabase!.rpc('farm_admin_create_code', { p_code: String(f.get('code')).toUpperCase(), p_reward: Number(f.get('reward')), p_max_uses: Number(f.get('limit')) }); if (result.error) { message.textContent = 'Không tạo được mã. Kiểm tra mã trùng hoặc dữ liệu nhập.'; return; } message.textContent = 'Đã tạo mã khuyến mãi.'; await render('codes'); };
      const tbody = content.querySelector('tbody')!;
      (data as Code[]).forEach(p => { const row = tbody.insertRow(); cell(row,p.code); cell(row,p.reward); cell(row,`${p.uses}/${p.max_uses}`); const td = row.insertCell(); const button = document.createElement('button'); button.className = 'adminToggle'; button.textContent = p.enabled ? 'Đang bật · Tắt' : 'Đã tắt · Bật'; button.onclick = async () => { button.disabled = true; const result = await supabase!.rpc('farm_admin_toggle_code', { p_code:p.code, p_enabled:!p.enabled }); if (result.error) { message.textContent = 'Không thể cập nhật mã.'; button.disabled = false; } else await render('codes'); }; td.append(button); });
    }
  }
  body.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b => b.onclick = () => void render(b.dataset.tab!));
  await render('codes');
}
