const FOG_KEY = 'sunnybrook-distant-fog';
const FOG_EVENT = 'farm-fog-change';
let fallback = false;

export function isDistantFogEnabled(): boolean {
  try { return localStorage.getItem(FOG_KEY) === '1'; } catch { return fallback; }
}

export function setDistantFogEnabled(enabled: boolean): void {
  fallback = enabled;
  try { localStorage.setItem(FOG_KEY, enabled ? '1' : '0'); } catch { /* Settings may be unavailable in private mode. */ }
  window.dispatchEvent(new CustomEvent(FOG_EVENT, { detail: enabled }));
}

export function onDistantFogChange(callback: (enabled: boolean) => void): () => void {
  const listener = (event: Event) => callback((event as CustomEvent<boolean>).detail);
  window.addEventListener(FOG_EVENT, listener);
  return () => window.removeEventListener(FOG_EVENT, listener);
}
