import type { GameState } from './state';

const configuredUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const isCloud = Boolean(configuredUrl);
const base = configuredUrl?.replace(/\/$/, '') ?? 'http://localhost:3000';
const rest = isCloud ? `${base}/rest/v1` : base;
const sessionKey = 'sunnybrook-supabase-session';
type Session = { access_token: string; refresh_token: string; expires_at: number; user: { id: string } };
let sessionPromise: Promise<Session> | undefined;

async function session(): Promise<Session> {
  if (!sessionPromise) sessionPromise = (async () => {
    if (!key) throw new Error('Missing VITE_SUPABASE_ANON_KEY');
    let saved: Session | null = null;
    try { saved = JSON.parse(localStorage.getItem(sessionKey) || 'null') as Session | null; } catch { /* invalid cache */ }
    if (saved && saved.expires_at > Date.now() / 1000 + 60) return saved;
    const refresh = Boolean(saved?.refresh_token);
    const response = await fetch(`${base}/auth/v1/${refresh ? 'token?grant_type=refresh_token' : 'signup'}`, {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify(refresh ? { refresh_token: saved!.refresh_token } : {}),
    });
    if (!response.ok) throw new Error(`Supabase auth: ${response.status}`);
    const result = await response.json() as Session & { expires_in?: number };
    result.expires_at ||= Math.floor(Date.now() / 1000) + (result.expires_in ?? 3600);
    localStorage.setItem(sessionKey, JSON.stringify(result));
    return result;
  })().finally(() => { sessionPromise = undefined; });
  return sessionPromise;
}
function localId(): string {
  const storageKey = 'sunnybrook-player-id';
  let id = localStorage.getItem(storageKey);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(storageKey, id); }
  return id;
}
async function identity() {
  if (!isCloud) return { id: localId(), headers: {} as Record<string, string> };
  const auth = await session();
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
  } catch { /* Use the HTTP Date header if exposed. */ }
  return rows[0] ? { ...rows[0], serverTime: Number.isFinite(date) ? date : null } : null;
}
export async function saveFarm(state: GameState, keepalive = false): Promise<void> {
  const { id, headers } = await identity();
  const response = await fetch(`${rest}/farm_saves`, { method: 'POST', keepalive,
    headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ player_id: id, state }) });
  if (!response.ok) throw new Error(`Save failed: ${response.status}`);
}
