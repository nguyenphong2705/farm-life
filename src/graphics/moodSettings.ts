import type { CinematicMood } from './CinematicAtmosphere';
import { setDayNightEnabled } from './dayNightCycle';

export const MOODS = ['alpineDay', 'dawn', 'goldenHour', 'sunset', 'moonlight'] as const satisfies readonly CinematicMood[];
const key = 'farm-lighting-mood';
const eventName = 'farm-lighting-mood-change';
let currentMood: CinematicMood = 'alpineDay';

export function getLightingMood(): CinematicMood {
  try {
    const value = localStorage.getItem(key);
    if (MOODS.some(mood => mood === value)) currentMood = value as CinematicMood;
  } catch { /* Use daylight if storage is unavailable. */ }
  return currentMood;
}
export function setLightingMood(mood: CinematicMood): void {
  currentMood = mood;
  try { localStorage.setItem(key, mood); } catch { /* The current session still updates. */ }
  setDayNightEnabled(false);
  window.dispatchEvent(new CustomEvent<CinematicMood>(eventName, { detail: mood }));
}
export function onLightingMoodChange(callback: (mood: CinematicMood) => void): () => void {
  const handler = (event: Event) => callback((event as CustomEvent<CinematicMood>).detail);
  window.addEventListener(eventName, handler);
  return () => window.removeEventListener(eventName, handler);
}
