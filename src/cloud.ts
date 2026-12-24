import type { GameState } from './state';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const REST_URL = supabaseUrl ? `${supabaseUrl.replace(/\/$/, '')}/rest/v1` : 'http://localhost:3000';
const apiKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const authHeaders: Record<string, string> = apiKey ? { apikey: apiKey, Authorization: `Bearer ${apiKey}` } : {};
const PLAYER_KEY = 'sunnybrook-player-id';
const playerId = localStorage.getItem(PLAYER_KEY) || (() => {
  const id = crypto.randomUUID();
  localStorage.setItem(PLAYER_KEY, id);
  return id;
})();

export async function loadCloud(): Promise<GameState | null> {
  try {
    const response = await fetch(`${REST_URL}/farm_saves?player_id=eq.${encodeURIComponent(playerId)}&select=state`, { headers: { Accept: 'application/json', ...authHeaders } });
    if (!response.ok) return null;
    const rows = await response.json() as Array<{ state: GameState }>;
    return rows[0]?.state || null;
  } catch {
    return null;
  }
}

export async function saveCloud(state: GameState): Promise<boolean> {
  try {
    const response = await fetch(`${REST_URL}/farm_saves`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ player_id: playerId, state, updated_at: new Date().toISOString() })
    });
    return response.ok;
  } catch {
    return false;
  }
}
