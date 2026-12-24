import './styles.css';
import { createClient } from '@supabase/supabase-js';
import { openAdmin } from './components/admin';
import { startTranslations } from './i18n';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const message = document.querySelector<HTMLElement>('#admin-loading')!;
startTranslations();

if (!url || !key) {
  message.textContent = 'Chưa cấu hình Supabase cho trang quản trị.';
} else {
  // Keep the admin login separate from the player's game session.
  const adminClient = createClient(url, key, { auth: { storageKey: 'sunnybrook-admin-session', detectSessionInUrl: false } });
  void openAdmin(async (email, password) => {
    const { error } = await adminClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    window.location.reload();
  }, adminClient, () => { window.location.href = '/'; }).catch(() => {
    message.textContent = 'Không thể mở trang quản trị. Vui lòng tải lại trang.';
  });
}
