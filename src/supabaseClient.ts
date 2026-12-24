import { createClient, type Session } from '@supabase/supabase-js';
import type { GameState } from './state';

const configuredUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const isCloud = Boolean(configuredUrl && key);
const base = configuredUrl?.replace(/\/$/, '') ?? 'http://localhost:3000';
const rest = configuredUrl ? `${base}/rest/v1` : base;
const legacyKey = 'sunnybrook-supabase-session';
export const supabase = isCloud ? createClient(base, key!, { auth: { flowType: 'pkce', detectSessionInUrl: true } }) : null;
let initialized: Promise<Session | null> | undefined;

export function initializeAuth(): Promise<Session | null> {
  if (!supabase) return Promise.resolve(null);
  if (!initialized) initialized = (async () => {
    // Let the SDK finish the OAuth redirect before considering the old session.
    const { data, error } = await supabase!.auth.getSession();
    if (error) throw error;
    if (data.session) return data.session;
    const raw = localStorage.getItem(legacyKey);
    if (!raw) return null;
    try {
      const old = JSON.parse(raw) as { access_token?: string; refresh_token?: string };
      if (!old.access_token || !old.refresh_token) return null;
      const migrated = await supabase!.auth.setSession({ access_token: old.access_token, refresh_token: old.refresh_token });
      if (migrated.error) throw migrated.error;
      localStorage.removeItem(legacyKey);
      return migrated.data.session;
    } catch { throw new Error('Không thể khôi phục phiên cũ. Dữ liệu trên máy vẫn được giữ lại.'); }
  })();
  return initialized;
}
export async function getOrCreateSession(): Promise<Session> {
  if (!supabase) throw new Error('Cần cấu hình Supabase Cloud trước khi đăng nhập.');
  await initializeAuth();
  const { data: current, error: currentError } = await supabase.auth.getSession();
  if (currentError) throw currentError;
  if (current.session) return current.session;
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.session) throw error ?? new Error('Không thể tạo phiên khách.');
  return data.session;
}
export async function googleAuth(link: boolean) {
  if (!supabase) throw new Error('Cần cấu hình Supabase Cloud trước khi đăng nhập.');
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  if (link) {
    await getOrCreateSession();
    const { error } = await supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo } });
    if (error) throw error;
  } else {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw error;
  }
}
function localId(): string {
  const storageKey = 'sunnybrook-player-id';
  let id = localStorage.getItem(storageKey);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(storageKey, id); }
  return id;
}
async function identity() {
  if (!configuredUrl) return { id: localId(), headers: {} as Record<string, string> };
  const auth = await getOrCreateSession();
  return { id: auth.user.id, headers: { apikey: key!, Authorization: `Bearer ${auth.access_token}` } };
}
export interface CloudSave { state: GameState; updated_at: string; serverTime: number | null }
export async function loadFarm(): Promise<CloudSave | null> {
  const { id, headers } = await identity();
  const response = await fetch(`${rest}/farm_saves?player_id=eq.${encodeURIComponent(id)}&select=state,updated_at`, { headers, cache: 'no-store' });
  if (!response.ok) throw new Error(`Load failed: ${response.status}`);
  const rows = await response.json() as Array<{state: GameState; updated_at: string}>;
  let date = Date.parse(response.headers.get('date') || '');
  try {
    const clock = await fetch(`${rest}/rpc/farm_server_time`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}' });
    if (clock.ok) date = Date.parse(await clock.json() as string);
  } catch { /* HTTP Date is an optional fallback. */ }
  return rows[0] ? { ...rows[0], serverTime: Number.isFinite(date) ? date : null } : null;
}
export async function saveFarm(state: GameState, keepalive = false): Promise<void> {
  const { id, headers } = await identity();
  const response = await fetch(`${rest}/farm_saves`, { method: 'POST', keepalive,
    headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ player_id: id, state }) });
  if (!response.ok) throw new Error(`Save failed: ${response.status}`);
}
