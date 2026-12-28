import { useSyncExternalStore } from 'react';
import { GRAPHICS_PRESETS, type GraphicsPreset } from './CinematicPostFX';

export type GraphicsChoice = 'auto' | GraphicsPreset;
export const GRAPHICS_CHOICES: GraphicsChoice[] = ['auto', 'performance', 'medium', 'high', 'ultra', 'cinematic'];
const KEY = 'farm-graphics-preset';
let choice: GraphicsChoice = 'auto';
try { const stored = localStorage.getItem(KEY); if (GRAPHICS_CHOICES.includes(stored as GraphicsChoice)) choice = stored as GraphicsChoice; } catch { /* Storage is optional. */ }
let effective: GraphicsPreset = choice === 'auto' ? 'medium' : choice;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());
export function getGraphicsChoice() { return choice; }
export function getEffectiveGraphicsPreset() { return effective; }
export function setGraphicsChoice(next: GraphicsChoice) {
  if (!GRAPHICS_CHOICES.includes(next)) return;
  choice = next; effective = next === 'auto' ? 'medium' : next;
  resetAutoGraphics();
  try { localStorage.setItem(KEY, next); } catch { /* Keep the session setting. */ }
  notify();
}
export function onGraphicsChange(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function useGraphicsPreset(): GraphicsPreset { return useSyncExternalStore(onGraphicsChange, getEffectiveGraphicsPreset, (): GraphicsPreset => 'medium'); }

// Kept for gameplay calculations; graphics quality must not alter rewards.
export const ACTIVE_GRAPHICS_PRESET: GraphicsPreset = 'high';
export const ACTIVE_GRAPHICS_CONFIG = GRAPHICS_PRESETS[ACTIVE_GRAPHICS_PRESET];
const levels: GraphicsPreset[] = ['performance', 'medium', 'high', 'ultra'];
let elapsed = 0, frames = 0, slow = 0, fast = 0, cooldown = 0;
export function resetAutoGraphics() { elapsed = frames = slow = fast = cooldown = 0; }
export function sampleGraphicsFrame(delta: number) {
  if (choice !== 'auto') return;
  // Ignore background-tab pauses and startup stalls rather than treating them as FPS.
  if (!Number.isFinite(delta) || delta <= 0 || delta > 1 || (typeof document !== 'undefined' && document.hidden)) { elapsed = frames = slow = fast = 0; return; }
  elapsed += delta; frames++; cooldown += delta;
  if (elapsed < 5) return;
  const fps = frames / elapsed;
  elapsed = frames = 0;
  slow = fps < 32 ? slow + 1 : 0;
  fast = fps > 55 ? fast + 1 : 0;
  if (cooldown < 20) return;
  const index = levels.indexOf(effective);
  const next = slow >= 2 ? levels[Math.max(0, index - 1)] : fast >= 3 ? levels[Math.min(levels.length - 1, index + 1)] : effective;
  if (next !== effective) { effective = next; cooldown = slow = fast = 0; notify(); }
}
